# Assistente Financeiro 2.0 (Next.js + Supabase)

Este projeto foi refatorado para usar uma arquitetura profissional, escalável e gratuita.

## Tecnologias

- **Framework:** Next.js 14 (App Router)
- **Hospedagem:** Vercel (Recomendado)
- **Banco de Dados:** Supabase (PostgreSQL)
- **Bot:** Telegraf (Webhooks)
- **Gráficos:** QuickChart.io

## Passo 1: Configurar o Banco de Dados (Supabase)

1. Crie uma conta em [supabase.com](https://supabase.com).
2. Crie um novo projeto.
3. Vá em **SQL Editor** e cole o conteúdo do arquivo `supabase/schema.sql` deste repositório. Execute para criar as tabelas.
4. Vá em **Project Settings > API** e copie:
   - Project URL (`NEXT_PUBLIC_SUPABASE_URL`)
   - service_role secret (`SUPABASE_SERVICE_ROLE_KEY`) - **CUIDADO:** Não use a chave `anon` ou `public` para o bot.

## Passo 2: Deploy na Vercel

1. Crie uma conta em [vercel.com](https://vercel.com).
2. Importe este repositório do GitHub.
3. Nas configurações do projeto (Environment Variables), adicione:
   - `NEXT_PUBLIC_SUPABASE_URL`: (Sua URL do Supabase)
   - `SUPABASE_SERVICE_ROLE_KEY`: (Sua chave service_role)
   - `TELEGRAM_BOT_TOKEN`: (Seu token do BotFather)
   - `GEMINI_API_KEY`: (Sua chave do Google Gemini)
   - `CRON_SECRET`: (Crie uma senha qualquer para proteger a rota de cron)

## Passo 3: Configurar o Webhook do Telegram

Após o deploy na Vercel, você terá uma URL (ex: `https://seu-projeto.vercel.app`).
Você precisa avisar ao Telegram para enviar as mensagens para lá.

Abra seu navegador e acesse:
`https://api.telegram.org/bot<SEU_TOKEN>/setWebhook?url=https://<SUA_URL_VERCEL>/api/telegram`

Se der certo, aparecerá: `Webhook was set`.

## Passo 4: Configurar Tarefas Agendadas (Cron)

Para que o bot te lembre das contas:
1. Na Vercel, vá em **Settings > Cron Jobs**.
2. O Next.js já configurou isso via código, mas você pode verificar se a rota `/api/cron/daily` está sendo chamada.
3. Você pode testar manualmente acessando `https://<SUA_URL_VERCEL>/api/cron/daily` (precisa passar o header `Authorization: Bearer <CRON_SECRET>` se tiver configurado, ou remover a proteção para teste).

## Como usar o Bot

- **Configuração Inicial:** Digite "Configurar" para cadastrar suas receitas e despesas fixas.
- **Gráficos:** Pergunte "Quanto gastei com mercado?" ou "Meus gastos".
- **Transações:** "Gastei 50 no almoço", "Recebi 1000".
