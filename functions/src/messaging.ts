import axios from "axios";

/**
 * Envia mensagem via Whapi.cloud
 */
export async function sendWhapi(to: string, body: string, token: string) {
  try {
    await axios.post(
      "https://gate.whapi.cloud/messages/text",
      { to: `${to}@s.whatsapp.net`, body },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    console.log(`Resposta enviada via Whapi para ${to}`);
  } catch (err: any) {
    console.error("ERRO AO ENVIAR WHAPI:", err?.response?.data || err.message);
  }
}

/**
 * Envia mensagem via Meta WhatsApp API
 */
export async function sendWhatsApp(to: string, message: string, token: string, phoneId: string) {
  try {
    await axios.post(
      `https://graph.facebook.com/v21.0/${phoneId}/messages`,
      {
        messaging_product: "whatsapp",
        to,
        text: { body: message }
      },
      {
        headers: { 
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        }
      }
    );
    console.log(`Resposta enviada via Meta para ${to}`);
  } catch (err: any) {
    console.error("ERRO AO ENVIAR WHATSAPP:", err?.response?.data || err.message);
    throw err;
  }
}
