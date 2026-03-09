"use strict";
/**
 * functions/src/index.ts
 * Webhook WhatsApp + Gemini + Firestore (Gen2)
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.webhook = void 0;
const admin = __importStar(require("firebase-admin"));
const axios_1 = __importDefault(require("axios"));
const https_1 = require("firebase-functions/v2/https");
const v2_1 = require("firebase-functions/v2");
const params_1 = require("firebase-functions/params");
const genai_1 = require("@google/genai");
const date_fns_1 = require("date-fns");
const pt_BR_1 = require("date-fns/locale/pt-BR");
if (admin.apps.length === 0) {
    admin.initializeApp();
}
const db = admin.firestore();
(0, v2_1.setGlobalOptions)({ region: "us-central1" });
/* =======================
   SECRETS
======================= */
const WHATSAPP_TOKEN = (0, params_1.defineSecret)("WHATSAPP_TOKEN");
const PHONE_NUMBER_ID = (0, params_1.defineSecret)("PHONE_NUMBER_ID");
const GEMINI_API_KEY = (0, params_1.defineSecret)("GEMINI_API_KEY");
// Token fixo apenas para verificação da Meta
const VERIFY_TOKEN = "agendai_secure_token_123";
/* =======================
   WEBHOOK
======================= */
exports.webhook = (0, https_1.onRequest)({
    secrets: [WHATSAPP_TOKEN, PHONE_NUMBER_ID, GEMINI_API_KEY],
    timeoutSeconds: 60,
}, async (req, res) => {
    try {
        /* ===== VERIFICAÇÃO META ===== */
        if (req.method === "GET") {
            const mode = req.query["hub.mode"];
            const token = req.query["hub.verify_token"];
            const challenge = req.query["hub.challenge"];
            if (mode === "subscribe" && token === VERIFY_TOKEN) {
                res.status(200).send(challenge);
                return;
            }
            res.sendStatus(403);
            return;
        }
        /* ===== EVENTOS WHATSAPP ===== */
        if (req.method === "POST") {
            const entry = req.body?.entry?.[0];
            const change = entry?.changes?.[0];
            const value = change?.value;
            const message = value?.messages?.[0];
            if (!message || message.type !== "text") {
                res.sendStatus(200);
                return;
            }
            const from = message.from;
            const userText = message.text.body;
            const profileName = value.contacts?.[0]?.profile?.name || "Cliente";
            /* ===== TENANT ===== */
            const tenantSnap = await db
                .collection("tenants")
                .where("whatsappNumberId", "==", PHONE_NUMBER_ID.value())
                .limit(1)
                .get();
            if (tenantSnap.empty) {
                console.error("Tenant não encontrado");
                res.sendStatus(200);
                return;
            }
            const tenantDoc = tenantSnap.docs[0];
            const tenantId = tenantDoc.id;
            const tenantData = tenantDoc.data();
            /* ===== DADOS ===== */
            const [servicesSnap, appointmentsSnap] = await Promise.all([
                db
                    .collection(`tenants/${tenantId}/services`)
                    .where("active", "==", true)
                    .get(),
                db
                    .collection(`tenants/${tenantId}/appointments`)
                    .where("startTime", ">=", admin.firestore.Timestamp.now())
                    .orderBy("startTime", "asc")
                    .limit(20)
                    .get(),
            ]);
            const services = servicesSnap.docs.map((d) => ({
                id: d.id,
                ...d.data(),
            }));
            const appointments = appointmentsSnap.docs.map((d) => d.data());
            /* ===== CLIENTE ===== */
            const customer = await getOrCreateCustomer(tenantId, from, profileName);
            /* ===== GEMINI ===== */
            const aiResult = await processWithAI(userText, tenantData, services, appointments, customer, GEMINI_API_KEY.value());
            let reply = aiResult.naturalReply;
            /* ===== AGENDAMENTO ===== */
            if (aiResult.intent === "book_appointment" &&
                aiResult.datetime &&
                aiResult.serviceId) {
                const booking = await commitBooking(tenantId, customer, aiResult, services);
                if (booking.success) {
                    reply = booking.message;
                }
            }
            /* ===== RESPOSTA ===== */
            await sendWhatsApp(from, reply, WHATSAPP_TOKEN.value(), PHONE_NUMBER_ID.value());
            res.sendStatus(200);
            return;
        }
        res.sendStatus(405);
    }
    catch (err) {
        console.error("Erro fatal no webhook:", err);
        res.sendStatus(200); // evita retry infinito da Meta
    }
});
/* =======================
   HELPERS
======================= */
async function getOrCreateCustomer(tenantId, phone, name) {
    const col = db.collection(`tenants/${tenantId}/customers`);
    const snap = await col.where("phone", "==", phone).limit(1).get();
    if (!snap.empty) {
        return { id: snap.docs[0].id, ...snap.docs[0].data() };
    }
    const doc = await col.add({
        name,
        phone,
        createdAt: admin.firestore.Timestamp.now(),
        leadSource: "whatsapp",
        totalAppointments: 0,
    });
    return { id: doc.id, name, phone };
}
async function processWithAI(text, tenant, services, appointments, customer, apiKey) {
    const ai = new genai_1.GoogleGenAI({ apiKey });
    const servicesStr = services
        .map((s) => `${s.id}:${s.name}/R$${s.price}/${s.durationMinutes}min`)
        .join(" | ");
    const now = new Date();
    const response = await ai.models.generateContent({
        model: "gemini-1.5-flash",
        contents: text,
        config: {
            systemInstruction: `
Você é assistente virtual da empresa "${tenant.name}".
Hoje é ${(0, date_fns_1.format)(now, "eeee, dd/MM/yyyy HH:mm", {
                locale: pt_BR_1.ptBR,
            })}.

SERVIÇOS:
${servicesStr}

CLIENTE:
${customer.name}

Responda SEMPRE em JSON:
{
  "intent": "check_availability | book_appointment | general_query",
  "serviceId": "string | null",
  "datetime": "ISO string | null",
  "naturalReply": "string"
}
      `,
            responseMimeType: "application/json",
            responseSchema: {
                type: genai_1.Type.OBJECT,
                properties: {
                    intent: { type: genai_1.Type.STRING },
                    serviceId: { type: genai_1.Type.STRING },
                    datetime: { type: genai_1.Type.STRING },
                    naturalReply: { type: genai_1.Type.STRING },
                },
                required: ["intent", "naturalReply"],
            },
        },
    });
    const textResponse = response.candidates?.[0]?.content?.parts?.[0]?.text;
    return JSON.parse(textResponse || "{}");
}
async function commitBooking(tenantId, customer, aiResult, services) {
    const start = (0, date_fns_1.parseISO)(aiResult.datetime);
    const service = services.find((s) => s.id === aiResult.serviceId);
    if (!(0, date_fns_1.isValid)(start) || !service) {
        return { success: false, message: "" };
    }
    const end = (0, date_fns_1.addMinutes)(start, service.durationMinutes || 30);
    const overlap = await db
        .collection(`tenants/${tenantId}/appointments`)
        .where("startTime", "==", admin.firestore.Timestamp.fromDate(start))
        .get();
    if (!overlap.empty) {
        return {
            success: false,
            message: "Esse horário acabou de ser ocupado 😕 Vamos tentar outro?",
        };
    }
    await db
        .collection(`tenants/${tenantId}/appointments`)
        .add({
        customerId: customer.id,
        customerName: customer.name,
        serviceId: service.id,
        startTime: admin.firestore.Timestamp.fromDate(start),
        endTime: admin.firestore.Timestamp.fromDate(end),
        status: "confirmed",
        price: service.price,
        createdAt: admin.firestore.Timestamp.now(),
        leadSource: "whatsapp",
    });
    return {
        success: true,
        message: `Confirmado! ✅ Agendei ${service.name} para ${(0, date_fns_1.format)(start, "dd/MM 'às' HH:mm", { locale: pt_BR_1.ptBR })}.`,
    };
}
async function sendWhatsApp(to, message, token, phoneId) {
    await axios_1.default.post(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
        messaging_product: "whatsapp",
        to,
        text: { body: message },
    }, {
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
        },
    });
}
