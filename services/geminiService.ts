import { GoogleGenAI, Type } from "@google/genai";
import { Service, AIIntentResponse, Appointment, Tenant, Customer } from "../types";
import { format } from "date-fns";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const interpretMessage = async (
  message: string,
  history: { role: 'user' | 'assistant', content: string }[],
  services: Service[],
  currentAppointments: Appointment[],
  tenant: Tenant,
  customer?: Partial<Customer>
): Promise<AIIntentResponse> => {
  const modelName = 'gemini-3-flash-preview';
  const now = new Date();
  
  // 1. Formata Serviços
  const svcs = services.map(s => `${s.id}:${s.name}/R$${s.price}/${s.durationMinutes}m`).join('|');
  
  // 2. Formata Agendamentos Ocupados
  const appts = currentAppointments
    .filter(a => a.status !== 'cancelled')
    .map(a => {
      const start = a.startTime.toDate();
      const end = a.endTime.toDate();
      return `${format(start, 'dd/MM HH:mm')}-${format(end, 'HH:mm')}`;
    })
    .join(',');

  // 3. Formata Horário Comercial
  const bh = Object.entries(tenant.businessHours || {})
    .filter(([_, h]) => h.active)
    .map(([day, h]) => `${day.substring(0,3)}:${h.open}-${h.close}${h.hasLunchBreak ? `(Alm:${h.lunchStart}-${h.lunchEnd})` : ''}`)
    .join('|');

  const knownName = customer?.name || null;

  const systemInstruction = `
    Você é a assistente inteligente da "${tenant.name}".
    Data/Hora Atual: ${format(now, "eeee, dd/MM/yyyy HH:mm")}.
    
    CONTEXTO OPERACIONAL:
    - Serviços (ID:Nome/Preço/Duração): ${svcs}
    - Horários Comercial: ${bh}
    - Ocupado (Já agendado): ${appts || 'Nenhum'}
    - Nome do Cliente Conhecido: ${knownName || 'AINDA NÃO SEI O NOME'}
    
    REGRAS CRÍTICAS DE AGENDAMENTO:
    1. O NOME É OBRIGATÓRIO: Você JAMAIS deve confirmar um agendamento (intent: 'book_appointment') sem saber o nome do cliente.
    2. FLUXO DE COLETA: Se o cliente escolher um horário e serviço, mas você ainda não souber o nome dele:
       - NÃO use a intent 'book_appointment'.
       - Use intent 'check_availability' ou 'general_query'.
       - Responda confirmando que o horário está livre, mas diga que para concluir a reserva você precisa do nome dele (ex: "Perfeito! Tenho esse horário livre. Como posso te chamar para deixar registrado?").
    3. SUGESTÕES: Se o pedido for vago ("sexta à tarde"), sugira 3 slots livres baseados nos gaps entre "Ocupado" e respeitando o "Horário Comercial".
    4. RESERVA FINAL: Só dispare 'book_appointment' quando tiver: SERVIÇO, DATA/HORA e NOME DO CLIENTE.
    
    PERSONALIDADE:
    Calorosa, profissional e eficiente. Se já souber o nome (${knownName}), use-o naturalmente.

    RESPOSTA: JSON estrito.
  `;

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: [
        ...history.map(h => ({
          role: h.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: h.content }]
        })),
        { role: 'user', parts: [{ text: message }] }
      ],
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            intent: { 
              type: Type.STRING, 
              enum: ['check_availability', 'check_price', 'book_appointment', 'cancel_appointment', 'reschedule_appointment', 'general_query', 'update_customer', 'unknown'] 
            },
            serviceId: { type: Type.STRING },
            appointmentId: { type: Type.STRING },
            datetime: { type: Type.STRING },
            customerData: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING, description: "Capture o nome se o cliente se identificar agora." },
                leadSource: { type: Type.STRING }
              }
            },
            naturalReply: { type: Type.STRING, description: "Resposta calorosa. Peça o nome se estiver tentando agendar e ainda não souber." },
          },
          required: ["intent", "naturalReply"],
        },
      },
    });

    let rawText = response.text || "{}";
    rawText = rawText.replace(/```json/g, "").replace(/```/g, "").trim();
    return JSON.parse(rawText) as AIIntentResponse;
  } catch (error) {
    console.error("Gemini Error:", error);
    return { intent: 'unknown', naturalReply: "Desculpe, tive um erro técnico. Poderia me dizer seu nome e o horário que deseja novamente?" };
  }
};