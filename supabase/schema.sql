-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Users table
create table users (
  telegram_id text primary key,
  name text,
  settings jsonb default '{}'::jsonb,
  conversation_state text, -- For the wizard flow
  temp_data jsonb default '{}'::jsonb, -- To store temporary data during wizard
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Accounts (Wallets, Banks)
create table accounts (
  id uuid default uuid_generate_v4() primary key,
  user_id text references users(telegram_id),
  name text not null,
  type text not null,
  balance numeric default 0
);

-- Transactions
create table transactions (
  id uuid default uuid_generate_v4() primary key,
  user_id text references users(telegram_id),
  amount numeric not null,
  description text,
  category text,
  date timestamp with time zone not null,
  type text not null, -- 'income', 'expense'
  is_installment boolean default false,
  installment_number integer,
  total_installments integer,
  parent_transaction_id uuid,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Recurring Items (Fixed Incomes and Expenses)
create table recurring_items (
  id uuid default uuid_generate_v4() primary key,
  user_id text references users(telegram_id),
  description text not null,
  amount numeric not null,
  type text not null, -- 'income', 'expense'
  day_of_month integer not null,
  active boolean default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Budgets
create table budgets (
  id uuid default uuid_generate_v4() primary key,
  user_id text references users(telegram_id),
  category text not null,
  monthly_limit numeric not null
);

-- Goals
create table goals (
  id uuid default uuid_generate_v4() primary key,
  user_id text references users(telegram_id),
  name text not null,
  target_amount numeric not null,
  current_amount numeric default 0,
  deadline date
);
