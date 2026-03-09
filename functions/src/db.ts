import * as admin from "firebase-admin";
import { format, addMinutes, parseISO, isValid } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";

if (admin.apps.length === 0) {
  admin.initializeApp();
}

export const db = admin.firestore();

export function normalizePhone(raw: string): string {
  if (!raw) return "";
  // remove tudo que não for dígito
  let digits = String(raw).replace(/\D/g, "");

  // WHAPI às vezes manda algo como "5543..."; Meta também.
  // Mantemos somente dígitos. Se vier com 0 à esquerda ou etc, ajuste aqui se necessário.
  // (Sem inventar regra agressiva — só normalização)
  return digits;
}

function getTenantUtcOffset(tenantData: any): string {
  return (tenantData?.utcOffset && String(tenantData.utcOffset)) || "-03:00";
}

export function normalizeDatetimeForTenant(datetime: string, tenantData: any): string {
  if (!datetime) return datetime;
  const offset = getTenantUtcOffset(tenantData);

  const hasTZ = /([+-]\d{2}:\d{2}|Z)$/.test(datetime);
  if (!hasTZ) return `${datetime}${offset}`;

  if (datetime.endsWith("Z")) return datetime.replace(/Z$/, offset);
  if (datetime.endsWith("+00:00")) return datetime.replace(/\+00:00$/, offset);

  return datetime;
}

/**
 * Formata uma data para exibição no fuso horário do tenant.
 * Como o Cloud Functions roda em UTC, precisamos compensar o offset.
 */
export function formatInTenantTimezone(date: Date, formatStr: string, tenantData: any): string {
  const offset = getTenantUtcOffset(tenantData); // ex: "-03:00"
  const sign = offset[0] === "+" ? 1 : -1;
  const hours = parseInt(offset.substring(1, 3), 10);
  const minutes = parseInt(offset.substring(4, 6), 10);
  const totalOffsetMinutes = sign * (hours * 60 + minutes);

  // Ajusta a data para refletir o horário local do tenant
  const adjustedDate = addMinutes(date, totalOffsetMinutes + date.getTimezoneOffset());

  return format(adjustedDate, formatStr, { locale: ptBR });
}

/**
 * Busca ou cria um cliente baseado no número de telefone.
 * Boas práticas:
 * - usa phoneNormalized para garantir que WHAPI/Meta encontrem o mesmo registro.
 * - mantém campo phone "original" por compatibilidade.
 */
export async function getOrCreateCustomer(
  tenantId: string,
  phoneRaw: string,
  name: string
) {
  const col = db.collection(`tenants/${tenantId}/customers`);

  const phoneNormalized = normalizePhone(phoneRaw);

  // 1) tenta por phoneNormalized (preferencial)
  let q = await col.where("phoneNormalized", "==", phoneNormalized).limit(1).get();
  if (!q.empty) return { id: q.docs[0].id, ...q.docs[0].data() };

  // 2) fallback por phone antigo (compatibilidade com base existente)
  q = await col.where("phone", "==", phoneRaw).limit(1).get();
  if (!q.empty) {
    // migra incrementalmente
    await q.docs[0].ref.set({ phoneNormalized }, { merge: true });
    return { id: q.docs[0].id, ...q.docs[0].data(), phoneNormalized };
  }

  const docRef = await col.add({
    name,
    phone: phoneRaw,
    phoneNormalized,
    leadSource: "whatsapp",
    createdAt: admin.firestore.Timestamp.now(),
    totalAppointments: 0,
  });

  return { id: docRef.id, name, phone: phoneRaw, phoneNormalized };
}

export async function getChatHistory(
  tenantId: string,
  customerId: string,
  limit = 12
) {
  const historySnap = await db
    .collection(`tenants/${tenantId}/customers/${customerId}/messages`)
    .orderBy("timestamp", "desc")
    .limit(limit)
    .get();

  return historySnap.docs.reverse().map((d) => {
    const data = d.data();
    return { role: data.role, parts: [{ text: data.text }] };
  });
}

export async function saveChatMessage(
  tenantId: string,
  customerId: string,
  role: "user" | "model",
  text: string
) {
  await db
    .collection(`tenants/${tenantId}/customers/${customerId}/messages`)
    .add({
      role,
      text,
      timestamp: admin.firestore.Timestamp.now(),
    });
}

export async function logClientAction(
  tenantId: string,
  customerId: string,
  action: "booking" | "cancellation" | "rescheduling" | "profile_update",
  details: string,
  metadata?: any
) {
  await db
    .collection(`tenants/${tenantId}/customers/${customerId}/logs`)
    .add({
      action,
      details,
      metadata: metadata || {},
      timestamp: admin.firestore.Timestamp.now(),
    });
}

export async function getKnowledgeBase(tenantId: string) {
  const snap = await db
    .collection(`tenants/${tenantId}/knowledge_base`)
    .limit(20)
    .get();
  return snap.docs.map((d) => d.data().content).join("\n---\n");
}

function startOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

export async function commitBooking(
  tenantId: string,
  customer: any,
  aiResult: any,
  services: any[],
  tenantData: any,
  observations?: string
) {
  const normalized = normalizeDatetimeForTenant(aiResult.datetime, tenantData);
  const start = parseISO(normalized);

  const service = services.find((s) => s.id === aiResult.serviceId);
  if (!isValid(start) || !service) return { success: false, message: "" };

  const end = addMinutes(start, service.durationMinutes || 30);

  // conflito no dia
  const colRef = db.collection(`tenants/${tenantId}/appointments`);
  const snap = await colRef
    .where("startTime", ">=", admin.firestore.Timestamp.fromDate(startOfDay(start)))
    .where("startTime", "<=", admin.firestore.Timestamp.fromDate(endOfDay(start)))
    .get();

  const overlaps = snap.docs.some((d) => {
    const data = d.data();
    if (data.status === "cancelled") return false;
    return start < data.endTime.toDate() && end > data.startTime.toDate();
  });

  if (overlaps) {
    return {
      success: false,
      message: "Poxa, esse horário acabou de ser ocupado. Vamos tentar outro?",
    };
  }

  const effectiveCustomerName =
    aiResult?.memoryPatch?.slots?.customerName ||
    customer?.name ||
    "Cliente";

  const apptRef = await db.collection(`tenants/${tenantId}/appointments`).add({
    customerId: customer.id,
    customerName: effectiveCustomerName,
    customerPhoneNormalized: customer.phoneNormalized || normalizePhone(customer.phone),
    serviceId: service.id,
    startTime: admin.firestore.Timestamp.fromDate(start),
    endTime: admin.firestore.Timestamp.fromDate(end),
    status: "confirmed",
    price: service.price,
    leadSource: "whatsapp",
    observations: observations || aiResult?.memoryPatch?.slots?.observations || "",
    createdAt: admin.firestore.Timestamp.now(),
  });

  await logClientAction(tenantId, customer.id, "booking", `Agendado: ${service.name} para ${format(start, "dd/MM HH:mm")}`, { appointmentId: apptRef.id });

  return {
    success: true,
    message:
      `✅ Agendamento Confirmado!\n\n` +
      `Cliente: ${effectiveCustomerName}\n` +
      `Serviço: ${service.name}\n` +
      `Data: ${formatInTenantTimezone(start, "dd/MM 'às' HH:mm", tenantData)}\n\n` +
      `Estaremos te esperando!`,
  };
}

export async function commitCancellation(tenantId: string, customer: any, reason?: string) {
  const now = admin.firestore.Timestamp.now();
  const appointmentsSnap = await db
    .collection(`tenants/${tenantId}/appointments`)
    .where("customerId", "==", customer.id)
    .where("startTime", ">=", now)
    .where("status", "==", "confirmed")
    .orderBy("startTime", "asc")
    .limit(1)
    .get();

  if (appointmentsSnap.empty) {
    return {
      success: false,
      message: "Não encontrei nenhum agendamento futuro para cancelar.",
    };
  }

  const apptDoc = appointmentsSnap.docs[0];
  const apptData = apptDoc.data();
  await apptDoc.ref.update({ status: "cancelled", cancellationReason: reason || "" });

  await logClientAction(tenantId, customer.id, "cancellation", `Cancelado: Agendamento de ${format(apptData.startTime.toDate(), "dd/MM HH:mm")}. Motivo: ${reason || "Não informado"}`);

  return {
    success: true,
    message: "✅ Seu agendamento foi cancelado com sucesso.",
  };
}

export async function commitRescheduling(
  tenantId: string,
  customer: any,
  aiResult: any,
  services: any[],
  tenantData: any
) {
  const now = admin.firestore.Timestamp.now();

  const normalized = normalizeDatetimeForTenant(aiResult.datetime, tenantData);
  const newStart = parseISO(normalized);
  if (!isValid(newStart))
    return { success: false, message: "Data inválida para remarcação." };

  const appointmentsSnap = await db
    .collection(`tenants/${tenantId}/appointments`)
    .where("customerId", "==", customer.id)
    .where("startTime", ">=", now)
    .where("status", "==", "confirmed")
    .orderBy("startTime", "asc")
    .limit(1)
    .get();

  if (appointmentsSnap.empty) {
    return {
      success: false,
      message: "Não encontrei nenhum agendamento futuro para remarcar.",
    };
  }

  const apptDoc = appointmentsSnap.docs[0];
  const apptData = apptDoc.data();

  // TRAVA DE 1 HORA: Verifica se o agendamento atual está a menos de 1h do agendamento original
  const originalStart = apptData.startTime.toDate();
  const oneHourFromNow = new Date(Date.now() + 60 * 60 * 1000);
  if (originalStart < oneHourFromNow) {
    return {
      success: false,
      message: "Poxa, remarcações só podem ser feitas com no mínimo 1 hora de antecedência. Entre em contato conosco para casos excepcionais.",
    };
  }

  const service = services.find((s) => s.id === apptData.serviceId);
  if (!service)
    return { success: false, message: "Erro ao identificar o serviço." };

  const newEnd = addMinutes(newStart, service.durationMinutes || 30);

  await apptDoc.ref.update({
    startTime: admin.firestore.Timestamp.fromDate(newStart),
    endTime: admin.firestore.Timestamp.fromDate(newEnd),
    updatedAt: admin.firestore.Timestamp.now(),
  });

  await logClientAction(tenantId, customer.id, "rescheduling", `Remarcado: De ${format(originalStart, "dd/MM HH:mm")} para ${format(newStart, "dd/MM HH:mm")}`);

  return {
    success: true,
    message: `✅ Remarcado!\nNova data: ${formatInTenantTimezone(newStart, "dd/MM 'às' HH:mm", tenantData)}`,
  };
}

// =========================
// Memória persistente (State)
// =========================

export type ConversationState = {
  tenantId?: string;
  customerId?: string;

  summary?: string;
  slots?: {
    customerName?: string;
    purpose?: string;
    serviceId?: string;
    serviceName?: string;
    dateISO?: string; // YYYY-MM-DD
    time?: string; // HH:mm
    datetimeISO?: string; // ISO completo
    meetingMode?: "online" | "presencial";
    meetingPlatform?: string; // ex: "Google Meet"
    observations?: string;
  };
  awaiting?: {
    confirmationToBook?: boolean;
    confirmationToCancel?: boolean;
    confirmationToReschedule?: boolean;
  };

  lastUserMessageAt?: admin.firestore.Timestamp;
  lastBotMessageAt?: admin.firestore.Timestamp;
  inactivityPingedAt?: admin.firestore.Timestamp;
  timeoutWarnedAt?: admin.firestore.Timestamp;
  isClosed?: boolean;
  closedAt?: admin.firestore.Timestamp;

  manualMode?: boolean;
  manualModeReason?: string;

  updatedAt?: admin.firestore.Timestamp;
};

export async function getConversationState(
  tenantId: string,
  customerId: string
): Promise<ConversationState> {
  const ref = db.doc(`tenants/${tenantId}/customers/${customerId}/state/main`);
  const snap = await ref.get();
  if (!snap.exists) return {};
  return snap.data() as ConversationState;
}

export async function patchConversationState(
  tenantId: string,
  customerId: string,
  patch: ConversationState
) {
  const ref = db.doc(`tenants/${tenantId}/customers/${customerId}/state/main`);
  const toWrite: ConversationState = {
    tenantId,
    customerId,
    ...patch,
    updatedAt: admin.firestore.Timestamp.now(),
  };
  await ref.set(toWrite, { merge: true });
}