import Database from 'better-sqlite3';
import pg from 'pg';
import path from 'path';
import fs from 'fs';

const isPostgres = !!process.env.DATABASE_URL;

let sqliteDb: any;
let pgPool: any;

if (isPostgres) {
  pgPool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });
} else {
  const dbPath = path.resolve('finance.db');
  const dbDir = path.dirname(dbPath);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }
  sqliteDb = new Database(dbPath);
  sqliteDb.pragma('foreign_keys = ON');
}

// Helper to convert ? to $1, $2 for Postgres
function normalizeSql(sql: string): string {
  if (!isPostgres) return sql;
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

export const db = {
  exec: async (sql: string) => {
    if (isPostgres) {
      await pgPool.query(sql);
    } else {
      sqliteDb.exec(sql);
    }
  },
  
  run: async (sql: string, ...params: any[]) => {
    if (isPostgres) {
      const res = await pgPool.query(normalizeSql(sql), params);
      return { lastInsertRowid: res.rows[0]?.id }; // Approximate for UUIDs
    } else {
      return sqliteDb.prepare(sql).run(...params);
    }
  },

  get: async (sql: string, ...params: any[]) => {
    if (isPostgres) {
      const res = await pgPool.query(normalizeSql(sql), params);
      return res.rows[0];
    } else {
      return sqliteDb.prepare(sql).get(...params);
    }
  },

  all: async (sql: string, ...params: any[]) => {
    if (isPostgres) {
      const res = await pgPool.query(normalizeSql(sql), params);
      return res.rows;
    } else {
      return sqliteDb.prepare(sql).all(...params);
    }
  }
};

export async function initDb() {
  const textType = isPostgres ? 'TEXT' : 'TEXT';
  const jsonType = isPostgres ? 'JSONB' : 'JSON';
  const boolType = isPostgres ? 'BOOLEAN' : 'BOOLEAN'; // Postgres has native boolean, SQLite uses 0/1 but better-sqlite3 handles it if we are careful
  // Note: SQLite uses 0/1 for booleans. Postgres uses true/false.
  // We need to be careful with 'active BOOLEAN DEFAULT 1'. 
  // In Postgres 'DEFAULT 1' might fail for boolean. 'DEFAULT TRUE' is better.
  
  const trueVal = isPostgres ? 'TRUE' : '1';
  const falseVal = isPostgres ? 'FALSE' : '0';

  // Users table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      telegram_id TEXT PRIMARY KEY,
      name TEXT,
      settings ${jsonType} DEFAULT '{}'
    )
  `);

  // Accounts
  await db.exec(`
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      balance REAL DEFAULT 0
    )
  `);

  // Transactions
  await db.exec(`
    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      telegram_id TEXT NOT NULL,
      amount REAL NOT NULL,
      description TEXT,
      category TEXT,
      date TEXT NOT NULL,
      type TEXT NOT NULL,
      account_id TEXT,
      is_installment ${boolType} DEFAULT ${falseVal},
      installment_number INTEGER,
      total_installments INTEGER,
      parent_transaction_id TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
      ${isPostgres ? '' : ', FOREIGN KEY(telegram_id) REFERENCES users(telegram_id)'}
    )
  `);
  // Note: Postgres FKs usually added via ALTER TABLE or inline but need ensuring tables exist. 
  // For simplicity in this hybrid setup, we might skip strict FK enforcement in Postgres DDL string construction or do it carefully.
  // SQLite supports inline FKs.

  // Budgets
  await db.exec(`
    CREATE TABLE IF NOT EXISTS budgets (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL UNIQUE,
      monthly_limit REAL NOT NULL
    )
  `);

  // Goals
  await db.exec(`
    CREATE TABLE IF NOT EXISTS goals (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      target_amount REAL NOT NULL,
      current_amount REAL DEFAULT 0,
      deadline TEXT
    )
  `);

  // Recurring Incomes
  await db.exec(`
    CREATE TABLE IF NOT EXISTS recurring_incomes (
      id TEXT PRIMARY KEY,
      telegram_id TEXT NOT NULL,
      description TEXT NOT NULL,
      amount REAL NOT NULL,
      day_of_month INTEGER NOT NULL,
      active ${boolType} DEFAULT ${trueVal}
      ${isPostgres ? '' : ', FOREIGN KEY(telegram_id) REFERENCES users(telegram_id)'}
    )
  `);

  // Pending Interactions
  await db.exec(`
    CREATE TABLE IF NOT EXISTS pending_interactions (
      telegram_id TEXT PRIMARY KEY,
      state TEXT NOT NULL,
      data ${jsonType}
    )
  `);
  
  console.log('Database initialized');
}
