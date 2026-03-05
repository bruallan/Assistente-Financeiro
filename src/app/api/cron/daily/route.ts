import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { Telegraf } from 'telegraf';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const secret = searchParams.get('secret');
  const authHeader = req.headers.get('authorization');

  if (authHeader !== `Bearer ${process.env.CRON_SECRET}` && secret !== process.env.CRON_SECRET) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN!);

  const today = new Date().getDate();
  
  // 1. Check Recurring Items
  const { data: items } = await supabase
    .from('recurring_items')
    .select('*')
    .eq('day_of_month', today)
    .eq('active', true);

  if (items) {
      for (const item of items) {
          const typeLabel = item.type === 'income' ? 'receber' : 'pagar';
          
          // Send message with inline keyboard for confirmation
          await bot.telegram.sendMessage(item.user_id, 
            `📅 Hoje é dia de ${typeLabel}: ${item.description} (R$ ${item.amount}).\n\nO valor foi esse mesmo?`,
            {
                reply_markup: {
                    inline_keyboard: [
                        [{ text: "✅ Sim, confirmar", callback_data: `confirm_${item.id}_${item.amount}` }],
                        [{ text: "✏️ Não, editar valor", callback_data: `edit_${item.id}` }]
                    ]
                }
            }
          );
      }
  }

  return NextResponse.json({ processed: items?.length || 0 });
}
