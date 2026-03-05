import { useState, useEffect } from 'react';
import { Target, Plus } from 'lucide-react';

interface Goal {
  id: string;
  name: string;
  target_amount: number;
  current_amount: number;
  deadline: string;
}

export function GoalManager() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [newName, setNewName] = useState('');
  const [newTarget, setNewTarget] = useState('');
  const [newDeadline, setNewDeadline] = useState('');

  useEffect(() => {
    fetch('/api/goals').then(res => res.json()).then(setGoals);
  }, []);

  const addGoal = async () => {
    if (!newName || !newTarget) return;
    
    const res = await fetch('/api/goals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        name: newName, 
        target_amount: parseFloat(newTarget),
        deadline: newDeadline 
      })
    });
    
    if (res.ok) {
      setNewName('');
      setNewTarget('');
      setNewDeadline('');
      fetch('/api/goals').then(res => res.json()).then(setGoals);
    }
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
      <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
        <Target size={18} />
        Objetivos Financeiros
      </h3>
      
      <div className="space-y-4 mb-4">
        {goals.map(g => (
          <div key={g.id} className="p-3 bg-gray-50 rounded-lg">
            <div className="flex justify-between mb-2">
              <span className="font-medium text-gray-900">{g.name}</span>
              <span className="text-sm text-gray-500">Meta: R$ {g.target_amount.toFixed(2)}</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2.5">
              <div 
                className="bg-green-600 h-2.5 rounded-full" 
                style={{ width: `${Math.min((g.current_amount / g.target_amount) * 100, 100)}%` }}
              ></div>
            </div>
            <p className="text-xs text-gray-400 mt-1">
              {g.deadline ? `Prazo: ${new Date(g.deadline).toLocaleDateString()}` : 'Sem prazo'}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <input 
          type="text" 
          placeholder="Objetivo (ex: Viagem)" 
          className="p-2 border rounded-lg text-sm"
          value={newName}
          onChange={e => setNewName(e.target.value)}
        />
        <div className="flex gap-2">
            <input 
            type="number" 
            placeholder="Valor Alvo" 
            className="flex-1 p-2 border rounded-lg text-sm"
            value={newTarget}
            onChange={e => setNewTarget(e.target.value)}
            />
            <input 
            type="date" 
            className="flex-1 p-2 border rounded-lg text-sm"
            value={newDeadline}
            onChange={e => setNewDeadline(e.target.value)}
            />
        </div>
        <button 
          onClick={addGoal}
          className="w-full p-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex justify-center items-center gap-2"
        >
          <Plus size={16} /> Adicionar Objetivo
        </button>
      </div>
    </div>
  );
}
