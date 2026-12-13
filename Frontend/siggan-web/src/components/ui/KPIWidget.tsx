import React from 'react';
import { LucideIcon, TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '../../utils/cn';

export type KPIAccent = 'primary' | 'info' | 'warning' | 'danger' | 'neutral';

interface KPITrend {
  value: string;
  direction: 'up' | 'down';
}

interface KPIWidgetProps {
  label: string;
  value: React.ReactNode;
  icon: LucideIcon;
  trend?: KPITrend;
  accent?: KPIAccent;
  className?: string;
}

const ACCENTS: Record<KPIAccent, { bg: string; icon: string }> = {
  // El fondo tintado se reserva para lo que pide atención (aviso, peligro);
  // el resto va en gris neutro y solo el icono lleva color.
  primary: { bg: 'bg-slate-100', icon: 'text-emerald-700' },
  info: { bg: 'bg-slate-100', icon: 'text-blue-600' },
  warning: { bg: 'bg-amber-50', icon: 'text-amber-600' },
  danger: { bg: 'bg-red-50', icon: 'text-red-600' },
  neutral: { bg: 'bg-slate-100', icon: 'text-slate-600' },
};

const KPIWidget: React.FC<KPIWidgetProps> = ({ label, value, icon: Icon, trend, accent = 'primary', className }) => {
  const colors = ACCENTS[accent];

  return (
    <div className={cn('bg-white rounded-xl border border-slate-200 shadow-[var(--shadow-card)] p-4 hover-elevate', className)}>
      <div className="flex items-start justify-between">
        <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center', colors.bg)}>
          <Icon size={18} className={colors.icon} />
        </div>
        {trend && (
          <span className={cn('flex items-center gap-1 text-xs font-semibold', trend.direction === 'up' ? 'text-emerald-600' : 'text-red-600')}>
            {trend.direction === 'up' ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
            {trend.value}
          </span>
        )}
      </div>
      <p className="text-2xl font-bold text-slate-900 mt-3 tracking-tight tabular-nums">{value}</p>
      <p className="text-sm text-slate-500 mt-0.5">{label}</p>
    </div>
  );
};

export default KPIWidget;
