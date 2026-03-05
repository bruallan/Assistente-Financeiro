import { Router } from 'express';
import { db } from '../db/index.js';
import { v4 as uuidv4 } from 'uuid';

export const apiRouter = Router();

apiRouter.get('/transactions', (req, res) => {
  const transactions = db.prepare('SELECT * FROM transactions ORDER BY date DESC LIMIT 100').all();
  res.json(transactions);
});

apiRouter.get('/summary', (req, res) => {
  const income = db.prepare("SELECT SUM(amount) as total FROM transactions WHERE type = 'income'").get() as { total: number };
  const expense = db.prepare("SELECT SUM(amount) as total FROM transactions WHERE type = 'expense'").get() as { total: number };
  
  res.json({
    income: income.total || 0,
    expense: expense.total || 0,
    balance: (income.total || 0) - (expense.total || 0)
  });
});

apiRouter.get('/budgets', (req, res) => {
  const budgets = db.prepare('SELECT * FROM budgets').all();
  res.json(budgets);
});

apiRouter.post('/budgets', (req, res) => {
  const { category, monthly_limit } = req.body;
  const id = uuidv4();
  try {
    db.prepare('INSERT INTO budgets (id, category, monthly_limit) VALUES (?, ?, ?)').run(id, category, monthly_limit);
    res.json({ success: true, id });
  } catch (e) {
    res.status(400).json({ error: 'Category likely exists' });
  }
});

apiRouter.get('/goals', (req, res) => {
  const goals = db.prepare('SELECT * FROM goals').all();
  res.json(goals);
});

apiRouter.post('/goals', (req, res) => {
  const { name, target_amount, deadline } = req.body;
  const id = uuidv4();
  db.prepare('INSERT INTO goals (id, name, target_amount, deadline) VALUES (?, ?, ?, ?)').run(id, name, target_amount, deadline);
  res.json({ success: true, id });
});

apiRouter.get('/export', (req, res) => {
  const transactions = db.prepare('SELECT * FROM transactions').all();
  const budgets = db.prepare('SELECT * FROM budgets').all();
  const goals = db.prepare('SELECT * FROM goals').all();
  const recurring = db.prepare('SELECT * FROM recurring_incomes').all();
  
  res.json({
    transactions,
    budgets,
    goals,
    recurring,
    exported_at: new Date().toISOString()
  });
});
