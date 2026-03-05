import { useState, useEffect } from 'react';
import { Plus, Trash2 } from 'lucide-react';

interface Budget {
  id: string;
  category: string;
  monthly_limit: number;
}

export function BudgetManager() {
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [newCategory, setNewCategory] = useState('');
  const [newLimit, setNewLimit] = useState('');

  useEffect(() => {
    fetch('/api/budgets').then(res => res.json()).then(setBudgets);
  }, []);

  const addBudget = async () => {
    if (!newCategory || !newLimit) return;
    
    const res = await fetch('/api/budgets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category: newCategory, monthly_limit: parseFloat(newLimit) })
    });
    
    if (res.ok) {
      setNewCategory('');
      setNewLimit('');
      fetch('/api/budgets').then(res => res.json()).then(setBudgets);
    }
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
      <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
        Metas de Gastos (Orçamento)
      </h3>
      
      <div className="space-y-4 mb-4">
        {budgets.map(b => (
          <div key={b.id} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
            <div>
              <p className="font-medium text-gray-900">{b.category}</p>
              <p className="text-sm text-gray-500">Limite: R$ {b.monthly_limit.toFixed(2)}</p>
            </div>
            {/* Delete button could go here */}
          </div>
        ))}
      </div>

      <div className="flex gap-2">
        <input 
          type="text" 
          placeholder="Categoria (ex: Lazer)" 
          className="flex-1 p-2 border rounded-lg text-sm"
          value={newCategory}
          onChange={e => setNewCategory(e.target.value)}
        />
        <input 
          type="number" 
          placeholder="Limite" 
          className="w-24 p-2 border rounded-lg text-sm"
          value={newLimit}
          onChange={e => setNewLimit(e.target.value)}
        />
        <button 
          onClick={addBudget}
          className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          <Plus size={20} />
        </button>
      </div>
    </div>
  );
}
