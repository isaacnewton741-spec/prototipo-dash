import React from 'react';
import { KPICardProps } from '../types';
import { TrendingUp } from './Icons';

const MetricCard: React.FC<KPICardProps> = ({ 
  title, 
  value, 
  change, 
  prefix = '', 
  suffix = '', 
  icon,
  comparisonText = "vs período anterior",
  inverseColor = false
}) => {
  // Lógica de cor: 
  // Se inverseColor é false (padrão, ex: Vendas): Positivo = Verde, Negativo = Vermelho
  // Se inverseColor é true (ex: Custo por Lead): Positivo (Aumento de custo) = Vermelho, Negativo (Queda de custo) = Verde
  
  let colorClass = '';
  let iconRotation = '';

  // Se change for null, undefined ou não for um número válido, não mostramos a badge
  const showBadge = change !== null && change !== undefined && !isNaN(change);

  if (showBadge) {
    if (change > 0) {
        colorClass = inverseColor ? 'bg-red-50 text-red-700 ring-1 ring-red-600/10' : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10';
    } else if (change < 0) {
        colorClass = inverseColor ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10' : 'bg-red-50 text-red-700 ring-1 ring-red-600/10';
        iconRotation = 'rotate-180';
    } else {
        colorClass = 'bg-slate-50 text-slate-600 ring-1 ring-slate-400/10';
    }
  }

  return (
    <div className="bg-white p-6 rounded-xl shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-slate-100/60 hover:border-slate-200 transition-all duration-300 relative group">
        <div className="flex justify-between items-start mb-3">
            <div className="p-2 bg-indigo-50/50 rounded-lg text-indigo-600 group-hover:bg-indigo-100 transition-colors">
                {icon}
            </div>
            {showBadge && (
                <span className={`flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full ${colorClass}`}>
                    {change > 0 ? '+' : ''}{change}%
                    {change !== 0 && <TrendingUp className={`w-3 h-3 ml-1 ${iconRotation}`} />}
                </span>
            )}
        </div>
      
        <div>
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">{title}</p>
          <h3 className="text-2xl font-bold text-slate-800 tracking-tight">
            {prefix}{value}{suffix}
          </h3>
        </div>
      
        {showBadge && (
            <div className="mt-3 pt-3 border-t border-slate-50">
                <p className="text-xs text-slate-400 flex items-center">
                    {change > 0 ? <span className="text-emerald-500 mr-1">↑</span> : change < 0 ? <span className="text-red-500 mr-1">↓</span> : ''}
                    <span className="opacity-80">{comparisonText}</span>
                </p>
            </div>
        )}
    </div>
  );
};

export default MetricCard;