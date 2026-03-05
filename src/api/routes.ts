import { Router } from 'express';
import { db } from '../db/index.js';
import { v4 as uuidv4 } from 'uuid';

export const apiRouter = Router();

apiRouter.get('/transactions', async (req, res) => {
  const transactions = await db.all('SELECT * FROM transactions ORDER BY date DESC LIMIT 100');
  res.json(transactions);
});

apiRouter.get('/summary', async (req, res) => {
  const income = await db.get("SELECT SUM(amount) as total FROM transactions WHERE type = 'income'") as { total: number };
  const expense = await db.get("SELECT SUM(amount) as total FROM transactions WHERE type = 'expense'") as { total: number };
  
  res.json({
    income: income?.total || 0,
    expense: expense?.total || 0,
    balance: (income?.total || 0) - (expense?.total || 0)
  });
});

apiRouter.get('/budgets', async (req, res) => {
  const budgets = await db.all('SELECT * FROM budgets');
  res.json(budgets);
});

apiRouter.post('/budgets', async (req, res) => {
  const { category, monthly_limit } = req.body;
  const id = uuidv4();
  try {
    await db.run('INSERT INTO budgets (id, category, monthly_limit) VALUES (?, ?, ?)', id, category, monthly_limit);
    res.json({ success: true, id });
  } catch (e) {
    res.status(400).json({ error: 'Category likely exists' });
  }
});

apiRouter.get('/goals', async (req, res) => {
  const goals = await db.all('SELECT * FROM goals');
  res.json(goals);
});

apiRouter.post('/goals', async (req, res) => {
  const { name, target_amount, deadline } = req.body;
  const id = uuidv4();
  await db.run('INSERT INTO goals (id, name, target_amount, deadline) VALUES (?, ?, ?, ?)', id, name, target_amount, deadline);
  res.json({ success: true, id });
});

apiRouter.get('/export', async (req, res) => {
  const transactions = await db.all('SELECT * FROM transactions');
  const budgets = await db.all('SELECT * FROM budgets');
  const goals = await db.all('SELECT * FROM goals');
  const recurring = await db.all('SELECT * FROM recurring_incomes');
  
  res.json({
    transactions,
    budgets,
    goals,
    recurring,
    exported_at: new Date().toISOString()
  });
});
