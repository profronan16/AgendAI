import express from "express";
import { createServer as createViteServer } from "vite";
import cors from "cors";
import bodyParser from "body-parser";
import * as admin from "firebase-admin";

// Importando a lógica do "Backend" (Firebase Functions)
// Isso garante que o servidor de desenvolvimento use a mesma lógica que as funções em produção
import { webhookHandler } from "./functions/src/index";

// Inicialização do Firebase Admin (se não estiver inicializado)
if (admin.apps.length === 0) {
  admin.initializeApp();
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(bodyParser.json());

  // --- API ROUTES ---

  /**
   * Webhook unificado (Meta/Whapi)
   * Agora delegamos a lógica para o handler que reside em /functions/src
   */
  app.all("/api/webhook*", async (req, res) => {
    // No ambiente de desenvolvimento, passamos os segredos via variáveis de ambiente
    const secrets = {
      WHATSAPP_TOKEN: process.env.WHATSAPP_TOKEN,
      PHONE_NUMBER_ID: process.env.PHONE_NUMBER_ID,
      GEMINI_API_KEY: process.env.GEMINI_API_KEY
    };
    return webhookHandler(req as any, res as any, secrets);
  });

  // Outras rotas de API podem ser adicionadas aqui
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", environment: process.env.NODE_ENV || "development" });
  });

  // --- VITE MIDDLEWARE (Frontend) ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
    app.get("*", (req, res) => {
      res.sendFile("dist/index.html", { root: "." });
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[AgendAÍ] Servidor rodando em http://localhost:${PORT}`);
    console.log(`[AgendAÍ] Webhook disponível em http://localhost:${PORT}/api/webhook`);
  });
}

startServer().catch(err => {
  console.error("Erro ao iniciar o servidor:", err);
});
