import { useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { Activity, DollarSign, TrendingUp, TrendingDown, Calendar } from 'lucide-react';

interface Transaction {
  id: string;
  amount: number;
  description: string;
  category: string;
  date: string;
  type: 'income' | 'expense';
}

interface Summary {
  income: number;
  expense: number;
  balance: number;
}

import { BudgetManager } from './components/BudgetManager';
import { GoalManager } from './components/GoalManager';

export default function App() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [summary, setSummary] = useState<Summary>({ income: 0, expense: 0, balance: 0 });

  useEffect(() => {
    fetch('/api/transactions')
      .then(res => res.json())
      .then(setTransactions);
      
    fetch('/api/summary')
      .then(res => res.json())
      .then(setSummary);
  }, []);

  const formatCurrency = (val: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  return (
    <div className="min-h-screen bg-gray-50 p-8 font-sans">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Painel Financeiro</h1>
        <p className="text-gray-500">Visão geral das suas finanças</p>
      </header>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-gray-500 font-medium">Saldo Atual</h3>
            <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
              <DollarSign size={20} />
            </div>
          </div>
          <p className={`text-2xl font-bold ${summary.balance >= 0 ? 'text-gray-900' : 'text-red-600'}`}>
            {formatCurrency(summary.balance)}
          </p>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-gray-500 font-medium">Receitas (Mês)</h3>
            <div className="p-2 bg-green-50 rounded-lg text-green-600">
              <TrendingUp size={20} />
            </div>
          </div>
          <p className="text-2xl font-bold text-gray-900">{formatCurrency(summary.income)}</p>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-gray-500 font-medium">Despesas (Mês)</h3>
            <div className="p-2 bg-red-50 rounded-lg text-red-600">
              <TrendingDown size={20} />
            </div>
          </div>
          <p className="text-2xl font-bold text-gray-900">{formatCurrency(summary.expense)}</p>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Recent Transactions */}
        <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-6 border-b border-gray-100 flex justify-between items-center">
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <Activity size={18} />
              Transações Recentes
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 text-gray-500 font-medium">
                <tr>
                  <th className="px-6 py-3">Descrição</th>
                  <th className="px-6 py-3">Categoria</th>
                  <th className="px-6 py-3">Data</th>
                  <th className="px-6 py-3 text-right">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {transactions.map((t) => (
                  <tr key={t.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 font-medium text-gray-900">{t.description}</td>
                    <td className="px-6 py-4">
                      <span className="px-2 py-1 bg-gray-100 rounded-full text-xs text-gray-600">
                        {t.category}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-gray-500">
                      {new Date(t.date).toLocaleDateString('pt-BR')}
                    </td>
                    <td className={`px-6 py-4 text-right font-medium ${t.type === 'income' ? 'text-green-600' : 'text-red-600'}`}>
                      {t.type === 'income' ? '+' : '-'} {formatCurrency(t.amount)}
                    </td>
                  </tr>
                ))}
                {transactions.length === 0 && (
                   <tr>
                       <td colSpan={4} className="px-6 py-8 text-center text-gray-500">
                           Nenhuma transação encontrada. Comece a usar o bot no Telegram!
                       </td>
                   </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Charts / Insights */}
        <div className="space-y-6">
          <BudgetManager />
          <GoalManager />
          
          <div className="bg-indigo-900 text-white p-6 rounded-xl shadow-sm">
             <h3 className="font-semibold mb-2">Dica Financeira</h3>
             <p className="text-indigo-200 text-sm">
                 Seu saldo de lazer está positivo. Lembre-se de reservar 20% para investimentos de longo prazo.
             </p>
          </div>
        </div>
      </div>
    </div>
  );
}
