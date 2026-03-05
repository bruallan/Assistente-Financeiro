import { supabase } from '@/lib/supabase';

export const revalidate = 0; // Disable cache for real-time data

async function getData() {
  const { data: transactions } = await supabase.from('transactions').select('*');
  
  const income = transactions?.filter((t: any) => t.type === 'income').reduce((acc: number, t: any) => acc + t.amount, 0) || 0;
  const expense = transactions?.filter((t: any) => t.type === 'expense').reduce((acc: number, t: any) => acc + t.amount, 0) || 0;
  const balance = income - expense;

  return { income, expense, balance };
}

export default async function Home() {
  const { income, expense, balance } = await getData();

  return (
    <div className="min-h-screen bg-gray-900 text-white p-8">
      <h1 className="text-3xl font-bold mb-4">Painel Financeiro</h1>
      <p className="text-gray-400 mb-8">Dados em tempo real do seu assistente.</p>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gray-800 p-6 rounded-xl border border-gray-700">
            <h3 className="text-xl font-semibold text-gray-300">Saldo Atual</h3>
            <p className={`text-4xl font-bold mt-2 ${balance >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              R$ {balance.toFixed(2)}
            </p>
        </div>
        <div className="bg-gray-800 p-6 rounded-xl border border-gray-700">
            <h3 className="text-xl font-semibold text-gray-300">Receitas</h3>
            <p className="text-4xl font-bold text-blue-400 mt-2">R$ {income.toFixed(2)}</p>
        </div>
        <div className="bg-gray-800 p-6 rounded-xl border border-gray-700">
            <h3 className="text-xl font-semibold text-gray-300">Despesas</h3>
            <p className="text-4xl font-bold text-red-400 mt-2">R$ {expense.toFixed(2)}</p>
        </div>
      </div>
    </div>
  );
}
