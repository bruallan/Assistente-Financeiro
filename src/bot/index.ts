import { Telegraf, Context } from 'telegraf';
import { db } from '../db/index.js';
import { GoogleGenAI } from "@google/genai";
import { v4 as uuidv4 } from 'uuid';
import cron from 'node-cron';
import { format, subDays, startOfMonth, endOfMonth } from 'date-fns';

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

let bot: Telegraf;

// Helper to check if user is authorized
const isAuthorized = (ctx: Context) => {
  const userId = ctx.from?.id.toString();
  const allowedId = process.env.TELEGRAM_USER_ID;
  // If no ID is set in env, allow anyone (dev mode) - or better, auto-register first user
  if (!allowedId) return true; 
  return userId === allowedId;
};

export async function startTelegramBot() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("Bot token missing");

  bot = new Telegraf(token);

  // Middleware for auth
  bot.use(async (ctx, next) => {
    if (!isAuthorized(ctx)) {
      await ctx.reply("Unauthorized access.");
      return;
    }
    
    // Ensure user exists in DB
    const userId = ctx.from?.id.toString();
    if (userId) {
        const user = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(userId);
        if (!user) {
            db.prepare('INSERT INTO users (telegram_id, name) VALUES (?, ?)').run(userId, ctx.from?.first_name);
        }
    }
    
    await next();
  });

  bot.start((ctx) => ctx.reply('Olá! Sou seu assistente financeiro. Pode me mandar seus gastos, extratos ou perguntar sobre suas finanças.'));

  bot.help((ctx) => {
    ctx.reply(`Comandos:
/balance - Ver saldo atual
/today - Resumo do dia
/report - Relatório mensal
/add_budget [categoria] [valor] - Definir meta
/add_account [nome] [tipo] - Adicionar conta

Para começar, certifique-se de ter configurado seu token no .env e reiniciado o servidor.
`);
  });

  bot.on('document', async (ctx) => {
    try {
        const fileId = ctx.message.document.file_id;
        const fileLink = await ctx.telegram.getFileLink(fileId);
        
        // In a real scenario, we would download this file.
        // For this environment, we can try to pass the URL to Gemini if it supports it, 
        // or download it to a buffer.
        
        ctx.reply(`Recebi seu documento: ${ctx.message.document.file_name}. Vou analisar (Simulado).`);
        
        // TODO: Implement actual file processing logic here
        // 1. Download file
        // 2. Send to Gemini for parsing
        // 3. Insert transactions
        
    } catch (e) {
        console.error(e);
        ctx.reply("Erro ao processar documento.");
    }
  });

  bot.on('text', async (ctx) => {
    const text = ctx.message.text;
    const userId = ctx.from.id.toString();

    // Check for pending interactions (e.g. confirming a previous day)
    const pending = db.prepare('SELECT * FROM pending_interactions WHERE telegram_id = ?').get(userId) as any;
    
    if (pending) {
        if (pending.state === 'waiting_for_daily_confirmation') {
            if (text.toLowerCase() === 'ok') {
                db.prepare('DELETE FROM pending_interactions WHERE telegram_id = ?').run(userId);
                ctx.reply('Dia fechado com sucesso!');
                return;
            }
        } else if (pending.state === 'waiting_for_income_confirmation') {
             // Expecting "sim", "ok", or "não"
             if (['sim', 'ok', 'recebi'].includes(text.toLowerCase())) {
                 const incomeData = JSON.parse(pending.data);
                 const id = uuidv4();
                 db.prepare(`
                    INSERT INTO transactions (id, telegram_id, amount, description, category, date, type)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                 `).run(id, userId, incomeData.amount, incomeData.description, 'Income', new Date().toISOString(), 'income');
                 
                 db.prepare('DELETE FROM pending_interactions WHERE telegram_id = ?').run(userId);
                 ctx.reply(`Ótimo! Registrei a entrada de R$ ${incomeData.amount} (${incomeData.description}).`);
                 return;
             } else if (['não', 'nao'].includes(text.toLowerCase())) {
                 db.prepare('DELETE FROM pending_interactions WHERE telegram_id = ?').run(userId);
                 ctx.reply('Ok, não registrei. Me avise quando receber.');
                 return;
             }
        }
    }

    try {
      await ctx.sendChatAction('typing');
      
      // 1. Parse Intent with Gemini
      const intent = await parseMessageIntent(text);
      
      if (!intent) {
        ctx.reply("Não entendi. Pode reformular?");
        return;
      }

      // 2. Handle Intents
      if (intent.type === 'transaction') {
        const { amount, description, category, transactionType, date, isInstallment, installments } = intent.data;
        
        const id = uuidv4();
        const finalDate = date || new Date().toISOString();
        
        db.prepare(`
          INSERT INTO transactions (id, telegram_id, amount, description, category, date, type, is_installment, total_installments)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(id, userId, amount, description, category || 'Uncategorized', finalDate, transactionType, isInstallment ? 1 : 0, installments || 1);

        if (isInstallment && installments > 1) {
             // Logic to create future installment records could go here
             // For now, we just record the main one or we can expand it.
             // Let's keep it simple: Record the full purchase or the first installment?
             // User said: "Fiz uma compra de 300 reais... parcelada em 6x de 50".
             // We should probably record 6 transactions in the future.
             
             const installmentAmount = amount / installments; // Or use the explicit installment amount if parsed
             // For simplicity in this MVP, we'll just log the first one and maybe create future ones?
             // Let's stick to logging the single entry for now to avoid spamming the DB immediately, 
             // or better: generate the future transactions.
             
             for (let i = 1; i < installments; i++) {
                 const futureDate = new Date(finalDate);
                 futureDate.setMonth(futureDate.getMonth() + i);
                 const futureId = uuidv4();
                 db.prepare(`
                    INSERT INTO transactions (id, telegram_id, amount, description, category, date, type, is_installment, installment_number, total_installments, parent_transaction_id)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                 `).run(futureId, userId, installmentAmount, `${description} (${i+1}/${installments})`, category, futureDate.toISOString(), transactionType, 1, i+1, installments, id);
             }
             // Update the first one
             db.prepare('UPDATE transactions SET amount = ?, description = ?, installment_number = 1 WHERE id = ?')
               .run(installmentAmount, `${description} (1/${installments})`, id);
             
             ctx.reply(`Salvo: Compra parcelada em ${installments}x de R$ ${installmentAmount.toFixed(2)} (${category})`);
        } else {
            ctx.reply(`Salvo: ${transactionType === 'expense' ? 'Gasto' : 'Entrada'} de R$ ${amount} em ${category} (${description})`);
        }

      } else if (intent.type === 'recurring_income') {
        const { description, amount, day_of_month } = intent.data;
        const id = uuidv4();
        
        db.prepare(`
          INSERT INTO recurring_incomes (id, telegram_id, description, amount, day_of_month)
          VALUES (?, ?, ?, ?, ?)
        `).run(id, userId, description, amount, day_of_month);
        
        ctx.reply(`Configurado! Vou te lembrar todo dia ${day_of_month} sobre o recebimento de "${description}" (R$ ${amount}).`);

      } else if (intent.type === 'query') {
         // Handle queries like "Quanto gastei com mercado?"
         // ... existing query logic ...
         if (intent.data.queryType === 'category_total') {
             const { category, period } = intent.data;
             // Calculate start/end dates based on period
             const start = startOfMonth(new Date()).toISOString(); // Default to current month
             const result = db.prepare("SELECT SUM(amount) as total FROM transactions WHERE category LIKE ? AND date >= ? AND type = 'expense'")
                .get(`%${category}%`, start) as { total: number };
             
             ctx.reply(`Você gastou R$ ${result.total || 0} com ${category} este mês.`);
         } else {
             ctx.reply("Ainda não sei responder essa pergunta específica, mas estou aprendendo!");
         }
      }

    } catch (error) {
      console.error(error);
      ctx.reply("Tive um erro ao processar sua mensagem.");
    }
  });

  // Cron Jobs
  setupCronJobs(bot);

  bot.launch();
  console.log('Telegram bot started');

  // Enable graceful stop
  process.once('SIGINT', () => bot.stop('SIGINT'));
  process.once('SIGTERM', () => bot.stop('SIGTERM'));
}

async function parseMessageIntent(text: string) {
  const prompt = `
    Analyze the following Portuguese text and extract financial data.
    Return ONLY a JSON object.
    
    Text: "${text}"
    
    Possible types: 'transaction', 'query', 'correction', 'recurring_income'.
    
    If transaction:
    {
      "type": "transaction",
      "data": {
        "transactionType": "expense" | "income",
        "amount": number,
        "description": string,
        "category": string,
        "date": string | null,
        "isInstallment": boolean,
        "installments": number
      }
    }

    If recurring_income:
    {
      "type": "recurring_income",
      "data": {
        "description": string,
        "amount": number,
        "day_of_month": number
      }
    }
    
    If query:
    {
      "type": "query",
      "data": {
        "queryType": "category_total" | "balance" | "upcoming_bills",
        "category": string,
        "period": "month" | "day" | "week"
      }
    }

    Example: "Recebo salário de 5000 todo dia 5" -> {"type": "recurring_income", "data": {"description": "Salário", "amount": 5000, "day_of_month": 5}}
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt
    });
    
    const textResponse = response.text;
    // Clean markdown code blocks if present
    const cleanJson = textResponse.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(cleanJson);
  } catch (e) {
    console.error("Gemini parse error", e);
    return null;
  }
}

function setupCronJobs(bot: Telegraf) {
  // 09:00 Check for Recurring Income
  cron.schedule('0 9 * * *', () => {
      const todayDay = new Date().getDate();
      const incomes = db.prepare('SELECT * FROM recurring_incomes WHERE day_of_month = ? AND active = 1').all(todayDay) as any[];
      
      incomes.forEach(inc => {
          bot.telegram.sendMessage(inc.telegram_id, `Bom dia! Hoje é dia de receber: ${inc.description} (R$ ${inc.amount}).\nVocê recebeu este valor? (Responda 'Sim' ou 'Não')`);
          
          db.prepare(`
            INSERT OR REPLACE INTO pending_interactions (telegram_id, state, data) 
            VALUES (?, 'waiting_for_income_confirmation', ?)
          `).run(inc.telegram_id, JSON.stringify(inc));
      });
  });

  // 22:00 Daily Check-in
  cron.schedule('0 22 * * *', () => {
    const users = db.prepare('SELECT telegram_id FROM users').all() as { telegram_id: string }[];
    users.forEach(user => {
      bot.telegram.sendMessage(user.telegram_id, "Olá! O que você gastou hoje? (Se não houve gastos, responda 'nada')");
      // Set state to waiting
      db.prepare(`INSERT OR REPLACE INTO pending_interactions (telegram_id, state) VALUES (?, 'waiting_for_daily_confirmation')`).run(user.telegram_id);
    });
  });

  // 08:00 Daily Summary
  cron.schedule('0 8 * * *', () => {
    const users = db.prepare('SELECT telegram_id FROM users').all() as { telegram_id: string }[];
    users.forEach(user => {
      const summary = generateDailySummary(user.telegram_id);
      bot.telegram.sendMessage(user.telegram_id, summary);
    });
  });
}

function generateDailySummary(userId: string): string {
    // Deterministic logic for summary
    const today = new Date().toISOString().split('T')[0];
    const startOfMonthDate = startOfMonth(new Date()).toISOString();
    
    // 1. Upcoming bills (today)
    // For this MVP, we check transactions with future dates that match today? 
    // Or we need a separate 'bills' table. For now, let's look for transactions scheduled for today.
    // Since we generate future installments, this works.
    const billsToday = db.prepare("SELECT * FROM transactions WHERE date LIKE ? AND type = 'expense'").all(`${today}%`) as any[];
    
    // 2. Budget status
    // Mock logic for now as we might not have budgets set
    const spentMonth = db.prepare("SELECT SUM(amount) as total FROM transactions WHERE date >= ? AND type = 'expense'").get(startOfMonthDate) as { total: number };
    
    let message = "Bom dia!\n\n";
    
    if (billsToday.length > 0) {
        message += `Hoje você tem os seguintes gastos programados:\n`;
        billsToday.forEach(b => {
            message += `- ${b.description}: R$ ${b.amount.toFixed(2)}\n`;
        });
    } else {
        message += "Nada programado para hoje.\n";
    }
    
    message += `\nAté o momento, você gastou R$ ${(spentMonth.total || 0).toFixed(2)} este mês.`;
    
    return message;
}
