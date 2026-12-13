import React from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '../../utils/cn';
import { KPIAccent } from './KPIWidget';

interface StatCardProps {
  label: string;
  value: React.ReactNode;
  sublabel?: string;
  icon: LucideIcon;
  accent?: KPIAccent;
  size?: 'md' | 'lg';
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

const StatCard: React.FC<StatCardProps> = ({ label, value, sublabel, icon: Icon, accent = 'primary', size = 'lg', className }) => {
  const colors = ACCENTS[accent];

  return (
    <div className={cn('bg-white rounded-xl border border-slate-200 shadow-[var(--shadow-card)] p-5 hover-elevate', className)}>
      <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center', colors.bg)}>
        <Icon size={20} className={colors.icon} />
      </div>
      <p className={cn('font-bold text-slate-900 mt-4 tracking-tight tabular-nums', size === 'lg' ? 'text-3xl' : 'text-2xl')}>{value}</p>
      <p className="text-sm text-slate-500 mt-0.5">{label}</p>
      {sublabel && <p className="text-xs text-slate-400 mt-1">{sublabel}</p>}
    </div>
  );
};

export default StatCard;
