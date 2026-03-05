import { Telegraf } from 'telegraf';
import { supabase } from '@/lib/supabase';
import { GoogleGenAI } from "@google/genai";
import { generatePieChart } from '@/lib/charts';

const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN!);
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// --- Helper Functions ---

async function getUser(telegramId: string) {
  const { data } = await supabase.from('users').select('*').eq('telegram_id', telegramId).single();
  return data;
}

async function updateUserState(telegramId: string, state: string | null, tempData: any = {}) {
  await supabase.from('users').update({ 
    conversation_state: state,
    temp_data: tempData 
  }).eq('telegram_id', telegramId);
}

// --- Intent Parsing ---

async function parseMessageIntent(text: string) {
  const prompt = `
    Analyze the financial text. Return JSON.
    Types: 'transaction', 'query', 'config_start', 'cancel'.
    
    'config_start': User wants to setup fixed expenses/incomes. Keywords: "configurar", "iniciar configuração", "setup".
    'query': Questions like "quanto gastei?", "meus gastos".
       - data: { queryType: 'category_total'|'balance'|'comparison', period: 'month' }
    'transaction': Expense/Income.
       - data: { type: 'expense'|'income', amount: number, description: string, category: string }
    
    Text: "${text}"
  `;
  
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt
    });
    const text = response.text || "{}";
    const cleanJson = text.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(cleanJson);
  } catch (e) {
    return null;
  }
}

// --- Bot Logic ---

export async function handleUpdate(update: any) {
  try {
    await bot.handleUpdate(update);
  } catch (e) {
    console.error("Bot update error:", e);
  }
}

bot.start(async (ctx) => {
  const userId = ctx.from.id.toString();
  const { error } = await supabase.from('users').upsert({ 
    telegram_id: userId, 
    name: ctx.from.first_name 
  }, { onConflict: 'telegram_id' });
  
  ctx.reply("Olá! Sou seu assistente financeiro 2.0.\n\nPosso gerar gráficos, controlar metas e te ajudar a configurar suas contas fixas.\n\nDigite 'Configurar' para iniciar o cadastro de receitas e despesas fixas.");
});

bot.on('text', async (ctx) => {
  const text = ctx.message.text;
  const userId = ctx.from.id.toString();
  const user = await getUser(userId);
  
  if (!user) {
      await supabase.from('users').insert({ telegram_id: userId, name: ctx.from.first_name });
      return ctx.reply("Perfil criado. Pode repetir?");
  }

  // --- State Machine for Configuration Wizard ---
  
  if (user.conversation_state === 'CONFIG_ASK_INCOMES') {
      if (text.toLowerCase() === 'fim') {
          await updateUserState(userId, 'CONFIG_ASK_EXPENSES');
          return ctx.reply("Ok! Agora vamos para as DESPESAS FIXAS (Aluguel, Internet, etc).\n\nDigite no formato: 'Aluguel 1200 dia 10'\nOu digite 'Fim' para terminar.");
      }
      
      // Parse income
      // Simple regex or AI? Let's use simple regex for speed/reliability in wizard
      // Format: "Name Amount Day"
      const parts = text.split(' ');
      if (parts.length >= 3) {
          const day = parseInt(parts.pop() || '1');
          const amount = parseFloat(parts.pop() || '0');
          const description = parts.join(' ');
          
          await supabase.from('recurring_items').insert({
              user_id: userId,
              description,
              amount,
              day_of_month: day,
              type: 'income'
          });
          return ctx.reply(`Receita adicionada: ${description} (R$ ${amount}, dia ${day}).\nMande a próxima ou digite 'Fim'.`);
      } else {
          return ctx.reply("Formato inválido. Tente: 'Salário 5000 dia 5'");
      }
  }

  if (user.conversation_state === 'CONFIG_ASK_EXPENSES') {
      if (text.toLowerCase() === 'fim') {
          await updateUserState(userId, null);
          return ctx.reply("Configuração finalizada! Vou te lembrar dessas contas nas datas combinadas.");
      }
      
      const parts = text.split(' ');
      if (parts.length >= 3) {
          const day = parseInt(parts.pop() || '1');
          const amount = parseFloat(parts.pop() || '0');
          const description = parts.join(' ');
          
          await supabase.from('recurring_items').insert({
              user_id: userId,
              description,
              amount,
              day_of_month: day,
              type: 'expense'
          });
          return ctx.reply(`Despesa adicionada: ${description} (R$ ${amount}, dia ${day}).\nMande a próxima ou digite 'Fim'.`);
      } else {
          return ctx.reply("Formato inválido. Tente: 'Internet 100 dia 10'");
      }
  }

  // --- General Intent Handling ---

  const intent = await parseMessageIntent(text);

  if (!intent) return ctx.reply("Não entendi.");

  if (intent.type === 'config_start' || text.toLowerCase().includes('configurar')) {
      await updateUserState(userId, 'CONFIG_ASK_INCOMES');
      return ctx.reply("Vamos configurar suas finanças!\n\nPrimeiro, me diga suas RECEITAS FIXAS (Salário, Aluguéis, etc).\nDigite uma por linha no formato: 'Nome Valor Dia'\n\nExemplo: 'Salário 5000 dia 5'\n\nQuando terminar, digite 'Fim'.");
  }

  if (intent.type === 'query') {
      if (intent.data.queryType === 'category_total') {
          // Generate Chart
          const { data: transactions } = await supabase
            .from('transactions')
            .select('category, amount')
            .eq('user_id', userId)
            .eq('type', 'expense'); // Filter by current month ideally
            
          if (!transactions || transactions.length === 0) return ctx.reply("Sem dados para gerar gráfico.");

          const totals: Record<string, number> = {};
          transactions.forEach((t: any) => {
              totals[t.category] = (totals[t.category] || 0) + t.amount;
          });

          const chartData = Object.keys(totals).map(key => ({ label: key, value: totals[key] }));
          const chartUrl = await generatePieChart(chartData, 'Gastos por Categoria');
          
          return ctx.replyWithPhoto(chartUrl, { caption: "Aqui está a distribuição dos seus gastos." });
      }
  }

  if (intent.type === 'transaction') {
      const { type, amount, description, category } = intent.data;
      await supabase.from('transactions').insert({
          user_id: userId,
          amount,
          description,
          category: category || 'Outros',
          type,
          date: new Date().toISOString()
      });
      ctx.reply(`Salvo: ${type === 'expense' ? 'Despesa' : 'Receita'} de R$ ${amount} (${description}).`);
  }
});
