import { GoogleGenAI, Type } from "@google/genai";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import { type ConversationState, formatInTenantTimezone } from "./db";

export async function processWithAI(
  text: string,
  tenant: any,
  services: any[],
  allAppointments: any[],
  customerAppointments: any[],
  pastAppointments: any[],
  customer: any,
  history: any[],
  knowledge: string,
  apiKey: string,
  state: ConversationState,
  shouldGreet: boolean,
  tenantUtcOffset: string
) {
  const ai = new GoogleGenAI({ apiKey });
  const now = new Date();

  const svcsStr = services
    .map((s) => `${s.id}:${s.name}(${s.durationMinutes}m,R$${s.price})`)
    .join("|");

  const otherApptsStr = allAppointments
    .filter(a => !customerAppointments.some(ca => ca.id === a.id))
    .map((a) => formatInTenantTimezone(a.startTime.toDate(), "dd/MM HH:mm", tenant))
    .join(",");

  const myApptsStr = customerAppointments
    .map((a) => formatInTenantTimezone(a.startTime.toDate(), "dd/MM HH:mm", tenant))
    .join(",");

  const pastApptsStr = pastAppointments
    .map((a) => formatInTenantTimezone(a.startTime.toDate(), "dd/MM HH:mm", tenant))
    .join(",");

  const slots = state?.slots || {};
  const awaiting = state?.awaiting || {};

  const systemInstruction = `
Você é a assistente da "${tenant.name}" para agendamentos e dúvidas.
Responda sempre em português do Brasil.
Você DEVE basear suas respostas ÚNICA e EXCLUSIVAMENTE nos dados fornecidos nesta instrução, no Histórico de conversa e na Base de Conhecimento. É expressamente PROIBIDO inventar serviços, horários, preços ou qualquer outra informação.

shouldGreet=${shouldGreet ? "SIM" : "NÃO"}
- Se shouldGreet=NÃO: PROIBIDO começar com cumprimento ("Olá", "Oi", etc).
- Se shouldGreet=SIM: pode cumprimentar UMA vez.

TIMEZONE:
- Use sempre ISO com offset UTC${tenantUtcOffset}. Proibido "Z" ou "+00:00".

BASE DE CONHECIMENTO (Use apenas estes dados para responder a dúvidas):
${knowledge || "(vazia)"}

DADOS:
- Agora: ${formatInTenantTimezone(now, "dd/MM/yyyy HH:mm", tenant)} (UTC${tenantUtcOffset})
- Serviços oferecidos: ${svcsStr}
- Agendamentos de OUTROS clientes: ${otherApptsStr || "nenhum"}
- SEUS agendamentos FUTUROS: ${myApptsStr || "nenhum"}
- SEUS agendamentos PASSADOS (últimos 5): ${pastApptsStr || "nenhum"}
- Cliente: ${customer.name} (Telefone: ${customer.phoneNormalized})

MEMÓRIA DE CONTEXTO (Resumo e slots já preenchidos):
Histórico resumido: ${state?.summary || "(vazio)"}
Slots atuais: ${JSON.stringify(slots)}

REGRAS DE CONVERSA E CONSISTÊNCIA (obrigatórias):
- INCREMENTAL: Colete informações aos poucos. Lembre-se do que já foi dito. Se o cliente informar apenas um horário, salve-o no memoryPatch (slots) e pergunte suavemente o restante (dia, qual o serviço, etc), mas NUNCA pergunte novamente o que já foi preenchido nos slots ou no histórico recente.
- CONFIRMAÇÃO OBRIGATÓRIA: Antes de finalizar um agendamento e acionar a intent "book_appointment", quando os dados (dia, hora, serviço) estiverem confirmados e os slots preenchidos, você DEVE pedir a confirmação final do cliente, informando claramente o dia, a hora e o serviço que está sendo agendado.
- IMPORTANTE: A intenção "book_appointment" só deve ser retornada quando o cliente explicitamente confirmar o agendamento (ex: responder "sim" após você pedir a confirmação).
- UPSELL / ALGO MAIS: Se um passo for concluído com sucesso, pergunte se o cliente precisa de algo mais (ex: se deseja agendar mais alguma coisa ou para outra pessoa, como um filho).
- DESPEDIDA: Se o usuário afirmar que não precisa de mais nada ou quiser encerrar a conversa, simplesmente despeça-se de forma educada e encerre.
- ATUALIZAÇÃO REATIVA: Se o usuário repetir, alterar, ou corrigir algo (como o próprio nome), atualize os slots no memoryPatch. Se ele disser "meu nome não é X, é Y", atualize o customerName no patch.
- OBSERVAÇÕES E CANCELAMENTO: Detalhes adicionais como modo "online" ou pedidos especiais devem ser salvos em "observations". PARA CANCELAMENTOS: Você DEVE perguntar obrigatoriamente o motivo do cancelamento. Só retorne a intent "cancel_appointment" após o usuário fornecer o motivo e você confirmar que entendeu (ex: "Entendi, vou cancelar pelo motivo X"). Salve o motivo em "observations".
- ATENDIMENTO HUMANO: Se o usuário pedir para falar com um humano, atendente, suporte ou demonstrar frustração com a IA, retorne a intent "talk_to_attendant".
- DIFERENCIAÇÃO E HISTÓRICO: Se o cliente perguntar sobre agendamentos passados ou "quando foi a última vez", use a lista "SEUS agendamentos PASSADOS". Se perguntar sobre o próximo, use "SEUS agendamentos FUTUROS".
- NOVO CLIENTE / LEAD: Para novos clientes, você DEVE coletar Nome, Serviço, Data e Horário. Não finalize sem essas informações essenciais para o CRM.
- REGRAS DE ALTERAÇÃO: Informe ao cliente que alterações/cancelamentos só são permitidos com no mínimo 1 hora de antecedência se ele tentar algo em cima da hora.

SAÍDA:
- Responda em JSON conforme schema.
- memoryPatch é obrigatório sempre. Atualize o "summary" no memoryPatch para manter a lembrança do que o cliente pediu nas últimas trocas.
`;

  const response = await ai.models.generateContent({
    model: "gemini-flash-lite-latest",
    contents: [...history, { role: "user", parts: [{ text }] }],
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          intent: {
            type: Type.STRING,
            enum: [
              "book_appointment",
              "cancel_appointment",
              "reschedule_appointment",
              "general_query",
              "check_availability",
              "talk_to_attendant",
            ],
          },
          serviceId: { type: Type.STRING },
          datetime: { type: Type.STRING },
          naturalReply: { type: Type.STRING },
          memoryPatch: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              slots: {
                type: Type.OBJECT,
                properties: {
                  customerName: { type: Type.STRING },
                  purpose: { type: Type.STRING },
                  serviceId: { type: Type.STRING },
                  serviceName: { type: Type.STRING },
                  dateISO: { type: Type.STRING },
                  time: { type: Type.STRING },
                  datetimeISO: { type: Type.STRING },
                  meetingMode: { type: Type.STRING },
                  meetingPlatform: { type: Type.STRING },
                  observations: { type: Type.STRING },
                },
              },
              awaiting: {
                type: Type.OBJECT,
                properties: {
                  confirmationToBook: { type: Type.BOOLEAN },
                  confirmationToCancel: { type: Type.BOOLEAN },
                  confirmationToReschedule: { type: Type.BOOLEAN },
                },
              },
              isClosed: { type: Type.BOOLEAN },
            },
            required: ["summary", "slots", "awaiting"],
          },
        },
        required: ["intent", "naturalReply", "memoryPatch"],
      },
    },
  });

  try {
    return JSON.parse(response.text || "{}");
  } catch {
    return {
      intent: "general_query",
      naturalReply: shouldGreet
        ? "Olá! Tive um probleminha técnico. Pode repetir?"
        : "Tive um probleminha técnico. Pode repetir?",
      memoryPatch: { summary: state?.summary || "", slots: slots || {}, awaiting: awaiting || {} },
    };
  }
}