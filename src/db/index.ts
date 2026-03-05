import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const dbPath = process.env.DATABASE_URL || path.resolve('finance.db');
const db = new Database(dbPath);

// Ensure directory exists if using a custom path
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// Enable foreign keys
db.pragma('foreign_keys = ON');

export function initDb() {
  // Users table (mostly for storing settings/state)
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      telegram_id TEXT PRIMARY KEY,
      name TEXT,
      settings JSON DEFAULT '{}'
    )
  `);

  // Accounts (Bank accounts, Wallets)
  db.exec(`
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL, -- 'checking', 'savings', 'credit_card', 'cash'
      balance REAL DEFAULT 0
    )
  `);

  // Transactions
  db.exec(`
    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      telegram_id TEXT NOT NULL,
      amount REAL NOT NULL,
      description TEXT,
      category TEXT,
      date TEXT NOT NULL, -- ISO 8601 YYYY-MM-DD HH:mm:ss
      type TEXT NOT NULL, -- 'income', 'expense'
      account_id TEXT,
      is_installment BOOLEAN DEFAULT 0,
      installment_number INTEGER,
      total_installments INTEGER,
      parent_transaction_id TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(telegram_id) REFERENCES users(telegram_id),
      FOREIGN KEY(account_id) REFERENCES accounts(id)
    )
  `);

  // Budgets
  db.exec(`
    CREATE TABLE IF NOT EXISTS budgets (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL UNIQUE,
      monthly_limit REAL NOT NULL
    )
  `);

  // Goals
  db.exec(`
    CREATE TABLE IF NOT EXISTS goals (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      target_amount REAL NOT NULL,
      current_amount REAL DEFAULT 0,
      deadline TEXT
    )
  `);

  // Recurring Incomes
  db.exec(`
    CREATE TABLE IF NOT EXISTS recurring_incomes (
      id TEXT PRIMARY KEY,
      telegram_id TEXT NOT NULL,
      description TEXT NOT NULL,
      amount REAL NOT NULL,
      day_of_month INTEGER NOT NULL,
      active BOOLEAN DEFAULT 1,
      FOREIGN KEY(telegram_id) REFERENCES users(telegram_id)
    )
  `);

  // Pending Interactions (for conversation state)
  db.exec(`
    CREATE TABLE IF NOT EXISTS pending_interactions (
      telegram_id TEXT PRIMARY KEY,
      state TEXT NOT NULL, -- 'waiting_for_expense_check', 'waiting_for_category', 'waiting_for_income_confirmation', etc.
      data JSON
    )
  `);
  
  console.log('Database initialized');
}

export { db };
