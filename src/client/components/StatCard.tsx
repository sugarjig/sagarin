import React from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  subValue?: string;
  icon?: React.ReactNode;
  trend?: 'up' | 'down' | 'neutral';
  badge?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  subValue,
  icon,
  badge,
}) => {
  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 flex items-center justify-between shadow-sm">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <p className="text-xs font-medium text-slate-400">{label}</p>
          {badge && (
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
              {badge}
            </span>
          )}
        </div>
        <div className="flex items-baseline gap-2">
          <p className="text-xl sm:text-2xl font-bold tracking-tight text-white">{value}</p>
          {subValue && (
            <span className="text-xs font-medium text-slate-400">{subValue}</span>
          )}
        </div>
      </div>
      {icon && (
        <div className="p-2.5 rounded-lg bg-slate-800/80 text-amber-400 border border-slate-700/50">
          {icon}
        </div>
      )}
    </div>
  );
};
