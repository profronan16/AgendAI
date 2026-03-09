
import * as admin from "firebase-admin";
import axios from "axios";
import { GoogleGenAI, Type } from "@google/genai";
// Fix: Correctly import required date-fns members
import { format, parseISO, isValid, addMinutes } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
// Use v2 onRequest for better type support and consistency
import { onRequest } from "firebase-functions/v2/https";

if (admin.apps.length === 0) {
  admin.initializeApp();
}
const db = admin.firestore();

/**
 * CONFIGURAÇÕES - Devem ser configuradas no ambiente
 */
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN || "SEU_TOKEN";
const VERIFY_TOKEN = "agendai_secure_token_123";
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID || "SEU_ID";

// Use API key exclusively from environment variable
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Endpoint para verificação da Meta
 */
// Fix: Explicitly type req and res as any to resolve "Property 'query' does not exist on type 'Request'"
export const verifyWebhook = onRequest(async (req: any, res: any) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    res.status(200).send(challenge);
    return;
  }
  res.sendStatus(403);
});

/**
 * Webhook principal que processa mensagens e agendamentos
 */
// Fix: Explicitly type req and res as any to resolve "Property 'body' does not exist on type 'Request'"
export const webhook = onRequest(async (req: any, res: any) => {
  const entry = req.body.entry?.[0];
  const change = entry?.changes?.[0];
  const value = change?.value;
  const message = value?.messages?.[0];

  if (!message || message.type !== "text") {
    res.sendStatus(200);
    return;
  }

  const from = message.from;
  const text = message.text.body;
  const userName = value.contacts?.[0]?.profile?.name || "Cliente";

  try {
    // 1. Identifica o Estabelecimento (No MVP usamos um fixo ou mapeamos o número)
    const TENANT_ID = "ID_DO_TENANT_AQUI"; 
    
    // 2. Busca ou Cria Cliente
    const customer = await getOrCreateCustomer(TENANT_ID, from, userName);
    
    // 3. Carrega Dados do Estabelecimento para o Contexto da IA
    const context = await getBusinessContext(TENANT_ID);
    
    // 4. Interpreta com Gemini 3 Flash
    const aiResult = await interpretMessage(text, context, customer);
    
    let reply = aiResult.naturalReply;

    // 5. Executa Agendamento se a intenção for confirmada
    if (aiResult.intent === "book_appointment" && aiResult.datetime) {
      const success = await commitAppointment(TENANT_ID, customer, aiResult, context.services);
      if (success.ok) {
        reply = success.message;
      }
    }

    // 6. Envia Resposta
    await sendWhatsAppMessage(from, reply);
    res.sendStatus(200);
  } catch (error) {
    console.error("Erro no processamento:", error);
    res.sendStatus(500);
  }
});

async function getOrCreateCustomer(tenantId: string, phone: string, name: string) {
  const col = db.collection(`tenants/${tenantId}/customers`);
  const q = await col.where("phone", "==", phone).limit(1).get();
  
  if (!q.empty) return { id: q.docs[0].id, ...q.docs[0].data() };
  
  const doc = await col.add({
    name,
    phone,
    leadSource: "whatsapp",
    totalAppointments: 0,
    createdAt: admin.firestore.Timestamp.now()
  });
  return { id: doc.id, name, phone };
}

async function getBusinessContext(tenantId: string) {
  const [tSnap, sSnap, aSnap] = await Promise.all([
    db.doc(`tenants/${tenantId}`).get(),
    db.collection(`tenants/${tenantId}/services`).where("active", "==", true).get(),
    db.collection(`tenants/${tenantId}/appointments`)
      .where("startTime", ">=", admin.firestore.Timestamp.now())
      .limit(10).get()
  ]);

  return {
    tenant: tSnap.data(),
    services: sSnap.docs.map(d => ({ id: d.id, ...d.data() })),
    appointments: aSnap.docs.map(d => d.data())
  };
}

async function interpretMessage(text: string, context: any, customer: any) {
  const svcs = context.services.map((s: any) => `${s.id}:${s.name}/R$${s.price}`).join("|");
  const now = new Date();

  // Call generateContent with Gemini 3 model and correct API structure
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: text,
    config: {
      systemInstruction: `Você é o assistente da ${context.tenant.name}. 
      Hoje: ${format(now, "eeee, dd/MM HH:mm", { locale: ptBR })}.
      Serviços: ${svcs}. Cliente: ${customer.name}.
      Responda em JSON com intent, datetime (ISO), serviceId e naturalReply.`,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          intent: { type: Type.STRING },
          datetime: { type: Type.STRING },
          serviceId: { type: Type.STRING },
          naturalReply: { type: Type.STRING }
        },
        required: ["intent", "naturalReply"]
      }
    }
  });

  // Access text directly from property
  return JSON.parse(response.text || "{}");
}

async function commitAppointment(tenantId: string, customer: any, aiResult: any, services: any[]) {
  // Use named date-fns function
  const start = parseISO(aiResult.datetime);
  if (!isValid(start)) return { ok: false };
  
  const service = services.find(s => s.id === aiResult.serviceId);
  if (!service) return { ok: false };

  // Use named date-fns function
  const end = addMinutes(start, service.durationMinutes || 30);

  await db.collection(`tenants/${tenantId}/appointments`).add({
    customerId: customer.id,
    customerName: customer.name,
    serviceId: service.id,
    startTime: admin.firestore.Timestamp.fromDate(start),
    endTime: admin.firestore.Timestamp.fromDate(end),
    status: "confirmed",
    price: service.price,
    leadSource: "whatsapp"
  });

  return { 
    ok: true, 
    message: `Agendado! ✅ ${service.name} dia ${format(start, "dd/MM 'às' HH:mm", { locale: ptBR })}.` 
  };
}

async function sendWhatsAppMessage(to: string, text: string) {
  await axios.post(
    `https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`,
    {
      messaging_product: "whatsapp",
      to,
      text: { body: text }
    },
    {
      headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` }
    }
  );
}
