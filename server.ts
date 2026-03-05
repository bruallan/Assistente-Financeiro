import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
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

  console.log(`Starting server in ${process.env.NODE_ENV} mode`);

  // Middleware to parse JSON
  app.use(express.json());

  // API Routes
  app.use("/api", apiRouter);

  // Start Telegram Bot
  if (process.env.TELEGRAM_BOT_TOKEN) {
    // In production (Render), we might have multiple instances during deployment.
    // We can't easily prevent conflict with polling, but we can try to be robust.
    startTelegramBot().catch(err => {
        if (err.description && err.description.includes('conflict')) {
            console.warn("Telegram Bot Conflict: Another instance is running. This is expected during zero-downtime deployment.");
        } else {
            console.error("Telegram Bot Error:", err);
        }
    });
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
    // Production static file serving
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    
    // SPA fallback
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
