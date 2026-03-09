import * as admin from "firebase-admin";
import { onRequest, onCall, HttpsError } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { setGlobalOptions } from "firebase-functions/v2";
import { defineSecret } from "firebase-functions/params";

import {
  db,
  getOrCreateCustomer,
  getChatHistory,
  saveChatMessage,
  commitBooking,
  commitCancellation,
  commitRescheduling,
  getKnowledgeBase,
  getConversationState,
  patchConversationState,
  logClientAction,
  ConversationState,
} from "./db";
import { processWithAI } from "./ai";
import { sendWhapi, sendWhatsApp } from "./messaging";

setGlobalOptions({ region: "us-central1" });

const WHATSAPP_TOKEN = defineSecret("WHATSAPP_TOKEN");
const PHONE_NUMBER_ID = defineSecret("PHONE_NUMBER_ID");
const GEMINI_API_KEY = defineSecret("GEMINI_API_KEY");

// Mantém compatível com sua configuração atual
const VERIFY_TOKEN_LOCAL = "agendai_secure_token_123";

/** Normaliza telefone para dígitos apenas (evita “cliente duplicado”). */
function normalizePhoneDigits(raw: string): string {
  if (!raw) return "";
  return String(raw).replace(/\D/g, "");
}

/** Offset do tenant. Recomendado: tenants/{id}.utcOffset = "-03:00" */
function getTenantUtcOffset(tenantData: any): string {
  const off = tenantData?.utcOffset;
  if (typeof off === "string" && /^[-+]\d{2}:\d{2}$/.test(off.trim())) return off.trim();
  return "-03:00";
}

/**
 * Se a IA retornar datetime em UTC (Z/+00), isso causa “-3h” ao salvar.
 * Aqui nós “forçamos” o offset do tenant mantendo o horário local.
 *
 * Ex:
 *  - 2026-03-02T16:00:00Z      -> 2026-03-02T16:00:00-03:00
 *  - 2026-03-02T16:00:00+00:00 -> 2026-03-02T16:00:00-03:00
 *  - 2026-03-02T16:00:00       -> 2026-03-02T16:00:00-03:00
 */
function normalizeDatetimeForTenant(datetime: string, tenantUtcOffset: string): string {
  if (!datetime || typeof datetime !== "string") return datetime;
  const hasTZ = /([+-]\d{2}:\d{2}|Z)$/.test(datetime);
  if (!hasTZ) return `${datetime}${tenantUtcOffset}`;
  if (datetime.endsWith("Z")) return datetime.replace(/Z$/, tenantUtcOffset);
  if (datetime.endsWith("+00:00")) return datetime.replace(/\+00:00$/, tenantUtcOffset);
  return datetime;
}

function mergeState(base: ConversationState, patch?: ConversationState): ConversationState {
  if (!patch) return base || {};
  return {
    ...base,
    ...patch,
    slots: { ...(base?.slots || {}), ...(patch?.slots || {}) },
    awaiting: { ...(base?.awaiting || {}), ...(patch?.awaiting || {}) },
  };
}

function computeShouldGreet(history: any[], state: ConversationState): boolean {
  const hasHistory = Array.isArray(history) && history.length > 0;
  const hasSummary = !!(state?.summary && state.summary.trim().length > 0);
  const closed = state?.isClosed === true;
  // cumprimenta só se for 1º contato real ou se a conversa foi encerrada
  return closed || (!hasHistory && !hasSummary && !state?.lastBotMessageAt);
}

function buildTenantDatetimeISO(dateISO: string, time: string, utcOffset: string) {
  // "2026-03-02" + "16:00" + "-03:00" => "2026-03-02T16:00:00-03:00"
  return `${dateISO}T${time}:00${utcOffset}`;
}

function isExplicitYes(text: string) {
  const t = (text || "").trim().toLowerCase();
  return [
    "sim",
    "confirmo",
    "confirmado",
    "ok",
    "pode",
    "pode ser",
    "fechado",
    "isso mesmo",
    "isso",
    "claro",
  ].includes(t);
}

/**
 * Extrator determinístico mínimo (back-end) para reduzir “perda de contexto”.
 * - Detecta serviço (reunião / teste)
 * - Detecta hora (16:00 / 16h)
 * - Detecta “amanhã”
 * - Detecta online / google meet
 */
function extractSlotsFromText(text: string, services: any[], now = new Date()): ConversationState {
  const t = (text || "").toLowerCase();
  const patch: ConversationState = { slots: {} };

  // online / plataforma
  if (/\bonline\b/.test(t)) {
    patch.slots!.meetingMode = "online";
    patch.slots!.observations = "Online";
  }
  if (/\bgoogle\s*meet\b|\bmeet\b/.test(t)) {
    patch.slots!.meetingMode = "online";
    patch.slots!.meetingPlatform = "Google Meet";
    patch.slots!.observations = "Online via Google Meet";
  }

  // hora
  const mTime =
    t.match(/\b([01]?\d|2[0-3])\s*(?:h|:)\s*([0-5]\d)\b/) || t.match(/\b([01]?\d|2[0-3])\s*h\b/);
  if (mTime) {
    const hh = String(mTime[1]).padStart(2, "0");
    const mm = mTime[2] ? String(mTime[2]).padStart(2, "0") : "00";
    patch.slots!.time = `${hh}:${mm}`;
  }

  // amanhã
  if (/\bamanh[ãa]\b/.test(t)) {
    const d = new Date(now);
    d.setDate(d.getDate() + 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    patch.slots!.dateISO = `${yyyy}-${mm}-${dd}`;
  }

  // serviço por intenção
  const wantsMeeting = /\breuni[aã]o\b/.test(t);
  const wantsTest = /\bteste\b/.test(t);

  if (wantsMeeting) {
    const svc =
      services.find((s) => String(s.name || "").toLowerCase().includes("reuni")) ||
      services.find((s) => String(s.id || "").toLowerCase().includes("reuni"));
    if (svc) {
      patch.slots!.serviceId = svc.id;
      patch.slots!.serviceName = svc.name;
      patch.slots!.purpose = svc.name;
    }
  } else if (wantsTest) {
    const svc =
      services.find((s) => String(s.name || "").toLowerCase().includes("teste")) ||
      services.find((s) => String(s.id || "").toLowerCase().includes("teste"));
    if (svc) {
      patch.slots!.serviceId = svc.id;
      patch.slots!.serviceName = svc.name;
      patch.slots!.purpose = svc.name;
    }
  }

  return patch;
}

async function updateCustomerNameIfProvided(tenantId: string, customerId: string, name?: string) {
  if (!name) return;
  const trimmed = String(name).trim();
  if (trimmed.length < 2) return;
  await db.doc(`tenants/${tenantId}/customers/${customerId}`).set({ name: trimmed }, { merge: true });
}

function minutesAgoTs(minutes: number) {
  const d = new Date(Date.now() - minutes * 60 * 1000);
  return admin.firestore.Timestamp.fromDate(d);
}

export const webhookHandler = async (req: any, res: any, localSecrets?: any) => {
  try {
    // Validação webhook (Meta)
    if (req.method === "GET") {
      const mode = req.query["hub.mode"];
      const token = req.query["hub.verify_token"];
      const challenge = req.query["hub.challenge"];

      if (mode === "subscribe" && token === VERIFY_TOKEN_LOCAL) {
        res.status(200).send(challenge);
        return;
      }
      res.sendStatus(403);
      return;
    }

    if (req.method !== "POST") {
      res.sendStatus(405);
      return;
    }

    let phoneFromRaw = "";
    let userText = "";
    let profileName = "Cliente";
    let searchId = "";
    let isWhapi = false;

    const urlTenantId = req.params[0] || req.query.tenantId;

    // Meta WhatsApp API
    if (req.body.entry && req.body.entry[0].changes) {
      const value = req.body.entry[0].changes[0].value;
      const message = value.messages?.[0];

      if (!message || message.type !== "text") {
        res.sendStatus(200);
        return;
      }

      phoneFromRaw = message.from;
      userText = message.text.body;
      profileName = value.contacts?.[0]?.profile?.name || "Cliente";
      searchId = value.metadata?.phone_number_id || localSecrets?.PHONE_NUMBER_ID || PHONE_NUMBER_ID.value();
      isWhapi = false;
    }
    // Whapi.cloud
    else if (req.body.messages && Array.isArray(req.body.messages)) {
      const message = req.body.messages[0];
      if (message.from_me || message.type !== "text") {
        res.sendStatus(200);
        return;
      }

      phoneFromRaw = message.from.split("@")[0];
      userText = message.text?.body || "";
      profileName = message.contact_name || "Cliente";
      searchId = req.body.channel_id;
      isWhapi = true;
    }

    if (!phoneFromRaw || !userText) {
      res.sendStatus(200);
      return;
    }

    const phoneFrom = normalizePhoneDigits(phoneFromRaw);

    // ---------- TENANT ----------
    let tenantDoc: admin.firestore.DocumentSnapshot | undefined;

    if (urlTenantId) {
      const doc = await db.doc(`tenants/${urlTenantId}`).get();
      if (doc.exists) tenantDoc = doc;
    }

    if (!tenantDoc) {
      const tenantSnap = isWhapi
        ? await db.collection("tenants").where("whapiChannelId", "==", searchId).limit(1).get()
        : await db.collection("tenants").where("whatsappNumberId", "==", searchId).limit(1).get();

      if (!tenantSnap.empty) tenantDoc = tenantSnap.docs[0];
    }

    if (!tenantDoc) {
      console.error(`Tenant não encontrado para ${searchId || urlTenantId}`);
      res.sendStatus(200);
      return;
    }

    const tenantId = tenantDoc.id;
    const tenantData = tenantDoc.data() as any;
    const tenantUtcOffset = getTenantUtcOffset(tenantData);

    // ---------- CONTEXTO ----------
    const [servicesSnap, appointmentsSnap] = await Promise.all([
      db.collection(`tenants/${tenantId}/services`).where("active", "==", true).get(),
      db
        .collection(`tenants/${tenantId}/appointments`)
        .where("startTime", ">=", admin.firestore.Timestamp.now())
        .orderBy("startTime", "asc")
        .limit(30)
        .get(),
    ]);

    const services = servicesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const allAppointments = appointmentsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

    const customer = await getOrCreateCustomer(tenantId, phoneFrom, profileName);
    const customerAppointments = allAppointments.filter((a: any) => a.customerId === customer.id);

    // Persistir msg do usuário
    await saveChatMessage(tenantId, customer.id, "user", userText);

    // Estado + histórico + KB + PastAppointments
    const [history, knowledge, stateBefore, pastAppointmentsSnap] = await Promise.all([
      getChatHistory(tenantId, customer.id),
      getKnowledgeBase(tenantId),
      getConversationState(tenantId, customer.id),
      db.collection(`tenants/${tenantId}/appointments`)
        .where("customerId", "==", customer.id)
        .where("startTime", "<", admin.firestore.Timestamp.now())
        .orderBy("startTime", "desc")
        .limit(5)
        .get(),
      db.doc(`tenants/${tenantId}/customers/${customer.id}`).update({
        updatedAt: admin.firestore.Timestamp.now()
      })
    ]);

    const pastAppointments = pastAppointmentsSnap.docs.map(d => ({ id: d.id, ...d.data() }));

    // ---------- MODO MANUAL ----------
    if (stateBefore.manualMode === true) {
      console.log(`Modo Manual ativo para ${phoneFrom}. Ignorando IA.`);
      res.sendStatus(200);
      return;
    }

    // Slots determinísticos (reduz chance de “esquecer” 16:00/reunião/etc.)
    const deterministicPatch = extractSlotsFromText(userText, services, new Date());
    if (Object.keys(deterministicPatch.slots || {}).length > 0) {
      await patchConversationState(tenantId, customer.id, deterministicPatch);
    }

    // Patch de atividade (limpa inatividade quando usuário volta)
    const baseStatePatch: ConversationState = {
      lastUserMessageAt: admin.firestore.Timestamp.now(),
      isClosed: false,
      closedAt: null as any,
      inactivityPingedAt: null as any,
      timeoutWarnedAt: null as any,
    };
    await patchConversationState(tenantId, customer.id, baseStatePatch);

    const stateForPrompt = mergeState(mergeState(stateBefore, deterministicPatch), baseStatePatch);
    const shouldGreet = computeShouldGreet(history, stateForPrompt);

    const apiKey = localSecrets?.GEMINI_API_KEY || GEMINI_API_KEY.value();

    // ---------- IA ----------
    const aiResult = await processWithAI(
      userText,
      tenantData,
      services,
      allAppointments,
      customerAppointments,
      pastAppointments,
      customer,
      history,
      knowledge,
      apiKey,
      stateForPrompt,
      shouldGreet,
      tenantUtcOffset
    );

    // Se a IA pedir atendimento humano, ativa Modo Manual
    if (aiResult.intent === "talk_to_attendant") {
      await patchConversationState(tenantId, customer.id, {
        manualMode: true,
        manualModeReason: "Solicitado pelo cliente via WhatsApp"
      });
      await logClientAction(tenantId, customer.id, "profile_update", "Solicitou atendimento humano (Modo Manual Ativado)");
    }

    // Se houver memoryPatch, aplica
    if (aiResult.memoryPatch) {
      await patchConversationState(tenantId, customer.id, aiResult.memoryPatch as ConversationState);
    }

    // Atualiza nome do customer se capturado
    const extractedName = aiResult?.memoryPatch?.slots?.customerName;
    if (extractedName) {
      await updateCustomerNameIfProvided(tenantId, customer.id, extractedName);
      customer.name = extractedName;
    }

    // Estado final para decisões
    const effectiveState = mergeState(stateForPrompt, aiResult?.memoryPatch as ConversationState | undefined);

    let finalReply: string =
      aiResult?.naturalReply || (shouldGreet ? "Olá! Como posso ajudar?" : "Como posso ajudar?");

    // ---------- CONFIRMAÇÃO / COMMIT (robusto contra timezone) ----------
    const slots = effectiveState?.slots || {};
    const awaiting = effectiveState?.awaiting || {};

    const hasService = !!slots.serviceId;
    const hasDate = !!slots.dateISO;
    const hasTime = !!slots.time;

    // Se já temos tudo, mas ainda não pedimos confirmação, pede confirmação
    if (hasService && hasDate && hasTime && awaiting.confirmationToBook !== true) {
      const whenStr = `${slots.dateISO} às ${slots.time}`;
      const extra =
        slots.meetingMode === "online"
          ? ` (online${slots.meetingPlatform ? ` via ${slots.meetingPlatform}` : ""})`
          : "";
      finalReply =
        `Só confirmando: posso agendar **${slots.serviceName || "o serviço"}** para **${whenStr}**${extra}? ` +
        `Responda "sim" para confirmar.`;

      await patchConversationState(tenantId, customer.id, {
        awaiting: { ...(awaiting || {}), confirmationToBook: true },
      });
    }

    // Se estamos aguardando confirmação e o usuário confirmou, faz o booking determinístico
    if (
      awaiting.confirmationToBook === true &&
      isExplicitYes(userText) &&
      hasService &&
      hasDate &&
      hasTime
    ) {
      const deterministicDatetime = buildTenantDatetimeISO(slots.dateISO!, slots.time!, tenantUtcOffset);

      const booking = await commitBooking(
        tenantId,
        customer,
        {
          serviceId: slots.serviceId,
          datetime: deterministicDatetime,
          memoryPatch: { slots },
        },
        services,
        tenantData
      );

      if (booking.success) {
        finalReply = booking.message;
        // Limpa TUDO no slots após o sucesso para evitar re-commit acidental
        await patchConversationState(tenantId, customer.id, {
          awaiting: { confirmationToBook: false },
          slots: {} as any
        });
      } else if (booking.message) {
        finalReply = booking.message;
      }
    } else {
      // Caminho “normal” por intent (mantém compatibilidade)
      if (aiResult?.datetime) {
        aiResult.datetime = normalizeDatetimeForTenant(aiResult.datetime, tenantUtcOffset);
      }

      const isManualFlowActive = awaiting.confirmationToBook === true;

      if (aiResult?.intent === "book_appointment" && aiResult.datetime && aiResult.serviceId && !isManualFlowActive) {
        const booking = await commitBooking(tenantId, customer, aiResult, services, tenantData);
        if (booking.success) {
          finalReply = booking.message;
          await patchConversationState(tenantId, customer.id, { awaiting: { confirmationToBook: false } });
        } else if (booking.message) {
          finalReply = booking.message;
        }
      } else if (aiResult?.intent === "cancel_appointment") {
        const reason = aiResult?.memoryPatch?.slots?.observations || ""; // IA deve colocar o motivo aqui
        const cancellation = await commitCancellation(tenantId, customer, reason);
        if (cancellation.success) finalReply = cancellation.message;
      } else if (aiResult?.intent === "reschedule_appointment" && aiResult.datetime) {
        const rescheduling = await commitRescheduling(tenantId, customer, aiResult, services, tenantData);
        if (rescheduling.success) finalReply = rescheduling.message;
      }
    }

    // Persistir msg do bot e enviar
    await saveChatMessage(tenantId, customer.id, "model", finalReply);
    await patchConversationState(tenantId, customer.id, { lastBotMessageAt: admin.firestore.Timestamp.now() });

    if (tenantData.useWhapi) {
      const token = tenantData.whapiToken;
      if (token) await sendWhapi(phoneFrom, finalReply, token);
    } else {
      const token = tenantData.whatsappToken || localSecrets?.WHATSAPP_TOKEN || WHATSAPP_TOKEN.value();
      const phoneId = tenantData.whatsappNumberId || localSecrets?.PHONE_NUMBER_ID || PHONE_NUMBER_ID.value();
      await sendWhatsApp(phoneFrom, finalReply, token, phoneId);
    }

    res.sendStatus(200);
  } catch (err: any) {
    console.error("ERRO NO WEBHOOK:", err?.message || err);
    res.sendStatus(200);
  }
};


export const webhook = onRequest(
  {
    secrets: [WHATSAPP_TOKEN, PHONE_NUMBER_ID, GEMINI_API_KEY],
    timeoutSeconds: 60,
  },
  async (req: any, res: any) => {
    return webhookHandler(req, res);
  }
);

// Callable chat (web)
export const chat = onCall(
  {
    secrets: [GEMINI_API_KEY],
    timeoutSeconds: 60,
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "O usuário deve estar logado.");
    }

    const { message, history, tenantId } = request.data;
    if (!message || !tenantId) {
      throw new HttpsError("invalid-argument", "Mensagem e tenantId são obrigatórios.");
    }

    try {
      const tenantDoc = await db.doc(`tenants/${tenantId}`).get();
      if (!tenantDoc.exists) {
        throw new HttpsError("not-found", "Estabelecimento não encontrado.");
      }
      const tenantData = tenantDoc.data() as any;
      const tenantUtcOffset = getTenantUtcOffset(tenantData);

      const [servicesSnap, appointmentsSnap, knowledge] = await Promise.all([
        db.collection(`tenants/${tenantId}/services`).where("active", "==", true).get(),
        db
          .collection(`tenants/${tenantId}/appointments`)
          .where("startTime", ">=", admin.firestore.Timestamp.now())
          .orderBy("startTime", "asc")
          .limit(30)
          .get(),
        getKnowledgeBase(tenantId),
      ]);

      const services = servicesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const allAppointments = appointmentsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

      const customer = await getOrCreateCustomer(
        tenantId,
        normalizePhoneDigits(request.auth.token.phone_number || `web_${request.auth.uid}`),
        request.auth.token.name || "Cliente Web"
      );

      const customerAppointments = allAppointments.filter((a: any) => a.customerId === customer.id);
      const apiKey = GEMINI_API_KEY.value();

      const stateBefore = await getConversationState(tenantId, customer.id);
      const deterministicPatch = extractSlotsFromText(message, services, new Date());
      const stateForPrompt = mergeState(stateBefore, deterministicPatch);

      const shouldGreet = computeShouldGreet(history || [], stateForPrompt);

      const aiResult = await processWithAI(
        message,
        tenantData,
        services,
        allAppointments,
        customerAppointments,
        [], // web chat pode não precisar de pastAppointments agora ou podemos buscar se necessário
        customer,
        history || [],
        knowledge,
        apiKey,
        stateForPrompt,
        shouldGreet,
        tenantUtcOffset
      );

      if (aiResult?.datetime) {
        aiResult.datetime = normalizeDatetimeForTenant(aiResult.datetime, tenantUtcOffset);
      }

      return aiResult;
    } catch (err: any) {
      console.error("Erro no Chat Function:", err);
      throw new HttpsError("internal", err?.message || "Erro interno no servidor.");
    }
  }
);

/**
 * Alterna o modo manual (Intervenção Humana)
 */
export const toggleManualMode = onCall(async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Login necessário.");
  const { tenantId, customerId, active, reason } = request.data;
  if (!tenantId || !customerId) throw new HttpsError("invalid-argument", "Dados incompletos.");

  await patchConversationState(tenantId, customerId, {
    manualMode: active,
    manualModeReason: reason || "",
  });

  // Log no CRM
  await db.collection(`tenants/${tenantId}/customers/${customerId}/logs`).add({
    action: "manual_intervention",
    details: active ? `Modo Manual ATIVADO: ${reason || "Sem motivo"}` : "Modo Manual DESATIVADO (IA reassumiu)",
    timestamp: admin.firestore.Timestamp.now(),
  });

  return { success: true };
});

/**
 * Envia mensagem manual para o WhatsApp do cliente
 */
export const sendWhatsAppManual = onCall(
  { secrets: [WHATSAPP_TOKEN, PHONE_NUMBER_ID] },
  async (request) => {
    if (!request.auth) throw new HttpsError("unauthenticated", "Login necessário.");

    const { tenantId, customerId, text } = request.data;
    if (!tenantId || !customerId || !text) throw new HttpsError("invalid-argument", "Dados incompletos.");

    const [tenantDoc, customerDoc] = await Promise.all([
      db.doc(`tenants/${tenantId}`).get(),
      db.doc(`tenants/${tenantId}/customers/${customerId}`).get(),
    ]);

    if (!tenantDoc.exists || !customerDoc.exists) {
      throw new HttpsError("not-found", "Tenant ou Cliente não encontrado.");
    }

    const tenantData = tenantDoc.data() as any;
    const customerData = customerDoc.data() as any;
    const phone = customerData.phoneNormalized || customerData.phone;

    if (!phone) throw new HttpsError("failed-precondition", "Telefone do cliente não encontrado.");

    // Salva na história como assistant (ou admin se preferir diferenciar)
    await saveChatMessage(tenantId, customerId, "model", `[Admin]: ${text}`);

    // Envio real
    if (tenantData.whapiToken && tenantData.whapiChannelId) {
      await sendWhapi(phone, text, tenantData.whapiToken);
    } else {
      const token = WHATSAPP_TOKEN.value();
      const phoneId = PHONE_NUMBER_ID.value();
      await sendWhatsApp(phone, text, token, phoneId);
    }

    return { success: true };
  }
);

export const health = onRequest((req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

/**
 * Sweep de inatividade:
 * - 25min: “ainda está aí?”
 * - 30min: encerra conversa
 */
export const conversationTimeoutSweep = onSchedule(
  {
    schedule: "every 5 minutes",
    timeZone: "America/Sao_Paulo",
    secrets: [WHATSAPP_TOKEN, PHONE_NUMBER_ID],
    timeoutSeconds: 180,
  },
  async () => {
    const pingCutoff = minutesAgoTs(25);
    const closeCutoff = minutesAgoTs(30);

    const defaultMetaToken = WHATSAPP_TOKEN.value();
    const defaultPhoneId = PHONE_NUMBER_ID.value();

    const pingMsg =
      "Ei 🙂 você ainda está por aí?\n\n" +
      "Se quiser continuar, me manda uma mensagem e eu te ajudo.";

    const closeMsg =
      "Parece que você ficou offline 🙂\n\n" +
      "Vou encerrar esta conversa por enquanto. " +
      "Se quiser continuar depois, é só me mandar uma nova mensagem que eu te ajudo! ✅";

    // 25min ping
    const pingSnap = await db
      .collectionGroup("state")
      .where("lastUserMessageAt", "<=", pingCutoff)
      .where("inactivityPingedAt", "==", null)
      .where("isClosed", "!=", true)
      .limit(200)
      .get();

    await Promise.allSettled(
      pingSnap.docs.map(async (doc) => {
        const state = doc.data() as ConversationState;
        const tenantId = state.tenantId;
        const customerId = state.customerId;

        if (!tenantId || !customerId) {
          await doc.ref.set({ inactivityPingedAt: admin.firestore.Timestamp.now() }, { merge: true });
          return;
        }

        const [tenantDoc, customerDoc] = await Promise.all([
          db.doc(`tenants/${tenantId}`).get(),
          db.doc(`tenants/${tenantId}/customers/${customerId}`).get(),
        ]);

        if (!tenantDoc.exists || !customerDoc.exists) {
          await doc.ref.set({ inactivityPingedAt: admin.firestore.Timestamp.now() }, { merge: true });
          return;
        }

        const tenantData = tenantDoc.data() as any;
        const customer = customerDoc.data() as any;
        const phoneTo = customer.phoneNormalized || customer.phone;

        try {
          if (tenantData.useWhapi && tenantData.whapiToken) {
            await sendWhapi(phoneTo, pingMsg, tenantData.whapiToken);
          } else {
            const token = tenantData.whatsappToken || defaultMetaToken;
            const phoneId = tenantData.whatsappNumberId || defaultPhoneId;
            await sendWhatsApp(phoneTo, pingMsg, token, phoneId);
          }
          await saveChatMessage(tenantId, customerId, "model", pingMsg);
        } catch (e) {
          console.error("Erro ao enviar ping 25m:", tenantId, customerId, e);
        }

        await doc.ref.set({ inactivityPingedAt: admin.firestore.Timestamp.now() }, { merge: true });
      })
    );

    // 30min encerra
    const closeSnap = await db
      .collectionGroup("state")
      .where("lastUserMessageAt", "<=", closeCutoff)
      .where("timeoutWarnedAt", "==", null)
      .where("isClosed", "!=", true)
      .limit(200)
      .get();

    await Promise.allSettled(
      closeSnap.docs.map(async (doc) => {
        const state = doc.data() as ConversationState;
        const tenantId = state.tenantId;
        const customerId = state.customerId;

        const closePatch: ConversationState = {
          timeoutWarnedAt: admin.firestore.Timestamp.now(),
          isClosed: true,
          closedAt: admin.firestore.Timestamp.now(),
          awaiting: {
            confirmationToBook: false,
            confirmationToCancel: false,
            confirmationToReschedule: false,
          },
        };

        if (!tenantId || !customerId) {
          await doc.ref.set(closePatch, { merge: true });
          return;
        }

        const [tenantDoc, customerDoc] = await Promise.all([
          db.doc(`tenants/${tenantId}`).get(),
          db.doc(`tenants/${tenantId}/customers/${customerId}`).get(),
        ]);

        if (!tenantDoc.exists || !customerDoc.exists) {
          await doc.ref.set(closePatch, { merge: true });
          return;
        }

        const tenantData = tenantDoc.data() as any;
        const customer = customerDoc.data() as any;
        const phoneTo = customer.phoneNormalized || customer.phone;

        try {
          if (tenantData.useWhapi && tenantData.whapiToken) {
            await sendWhapi(phoneTo, closeMsg, tenantData.whapiToken);
          } else {
            const token = tenantData.whatsappToken || defaultMetaToken;
            const phoneId = tenantData.whatsappNumberId || defaultPhoneId;
            await sendWhatsApp(phoneTo, closeMsg, token, phoneId);
          }
          await saveChatMessage(tenantId, customerId, "model", closeMsg);
        } catch (e) {
          console.error("Erro ao enviar encerramento 30m:", tenantId, customerId, e);
        }

        await doc.ref.set(closePatch, { merge: true });
      })
    );
  }
);
