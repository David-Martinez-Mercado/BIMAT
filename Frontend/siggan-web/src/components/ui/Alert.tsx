import React from 'react';
import { CheckCircle, XCircle, AlertTriangle, Info, X } from 'lucide-react';
import { cn } from '../../utils/cn';

export type AlertVariant = 'success' | 'danger' | 'warning' | 'info';

interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  className?: string;
  onClose?: () => void;
  children: React.ReactNode;
}

const VARIANT_CONFIG: Record<AlertVariant, { classes: string; icon: React.ElementType; iconClass: string }> = {
  success: { classes: 'bg-emerald-50 border-emerald-200 text-emerald-700', icon: CheckCircle, iconClass: 'text-emerald-600' },
  danger: { classes: 'bg-red-50 border-red-200 text-red-700', icon: XCircle, iconClass: 'text-red-600' },
  warning: { classes: 'bg-amber-50 border-amber-200 text-amber-700', icon: AlertTriangle, iconClass: 'text-amber-600' },
  info: { classes: 'bg-blue-50 border-blue-200 text-blue-700', icon: Info, iconClass: 'text-blue-600' },
};

const Alert: React.FC<AlertProps> = ({ variant = 'info', title, className, onClose, children }) => {
  const config = VARIANT_CONFIG[variant];
  const Icon = config.icon;

  return (
    <div className={cn('flex items-start gap-3 px-4 py-3 rounded-lg border text-sm', config.classes, className)}>
      <Icon size={18} className={cn('shrink-0 mt-0.5', config.iconClass)} />
      <div className="flex-1 min-w-0">
        {title && <p className="font-semibold mb-0.5">{title}</p>}
        <div>{children}</div>
      </div>
      {onClose && (
        <button onClick={onClose} className="shrink-0 opacity-60 hover:opacity-100 transition-opacity">
          <X size={16} />
        </button>
      )}
    </div>
  );
};

export default Alert;
