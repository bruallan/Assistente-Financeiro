import express from "express";
import { createServer as createViteServer } from "vite";
import { initDb } from "./src/db/index.js";
import { startTelegramBot } from "./src/bot/index.js";
import { apiRouter } from "./src/api/routes.js";

async function startServer() {
  const app = express();
  const PORT = 3000;

  try {
    // Initialize Database
    await initDb();
    console.log("Database initialized successfully.");
  } catch (error) {
    console.error("Failed to initialize database:", error);
    // Continue starting server so it doesn't crash loop immediately, 
    // but API calls might fail.
  }

  // Middleware to parse JSON
  app.use(express.json());

  // API Routes
  app.use("/api", apiRouter);

  // Start Telegram Bot
  if (process.env.TELEGRAM_BOT_TOKEN) {
    startTelegramBot().catch(console.error);
  } else {
    console.warn("TELEGRAM_BOT_TOKEN not set. Bot will not start.");
  }

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Production static file serving would go here
    // app.use(express.static('dist'));
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
