import React from 'react';
import { cn } from '../../utils/cn';

// 'accent' es para las ventanillas oficiales (SINIIGA, Unión Ganadera, Juez):
// son una familia de roles, no un estado bueno/malo, y las otras variantes ya
// significan otra cosa — 'danger' era la única libre y se lee como error.
export type BadgeVariant = 'success' | 'danger' | 'warning' | 'info' | 'neutral' | 'primary' | 'accent';

interface BadgeProps {
  variant?: BadgeVariant;
  dot?: boolean;
  className?: string;
  children: React.ReactNode;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  success: 'bg-emerald-50 text-emerald-700',
  danger: 'bg-red-50 text-red-700',
  warning: 'bg-amber-50 text-amber-700',
  info: 'bg-blue-50 text-blue-700',
  neutral: 'bg-slate-100 text-slate-600',
  primary: 'bg-action text-white',
  accent: 'bg-indigo-50 text-indigo-700',
};

const Badge: React.FC<BadgeProps> = ({ variant = 'neutral', dot = false, className, children }) => {
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold', VARIANT_CLASSES[variant], className)}>
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />}
      {children}
    </span>
  );
};

export default Badge;
