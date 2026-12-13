import React from 'react';
import { CheckCircle, XCircle, Info, AlertTriangle, X } from 'lucide-react';
import { useToast, ToastType } from '../../context/ToastContext';

const ICONS: Record<ToastType, React.ElementType> = {
  success: CheckCircle,
  error: XCircle,
  info: Info,
  warning: AlertTriangle,
};

const STYLES: Record<ToastType, { border: string; icon: string }> = {
  success: { border: 'border-l-emerald-500', icon: 'text-emerald-600' },
  error: { border: 'border-l-red-500', icon: 'text-red-600' },
  info: { border: 'border-l-blue-500', icon: 'text-blue-600' },
  warning: { border: 'border-l-amber-500', icon: 'text-amber-600' },
};

const ToastContainer: React.FC = () => {
  const { toasts, dismiss } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 w-[calc(100%-2rem)] max-w-sm">
      {toasts.map(toast => {
        const Icon = ICONS[toast.type];
        const style = STYLES[toast.type];
        return (
          <div
            key={toast.id}
            className={`animate-toast-in flex items-start gap-3 bg-white rounded-xl border border-slate-200 border-l-4 ${style.border} shadow-[var(--shadow-elevated)] px-4 py-3`}
          >
            <Icon size={18} className={`${style.icon} shrink-0 mt-0.5`} />
            <p className="flex-1 text-sm text-slate-700">{toast.message}</p>
            <button
              onClick={() => dismiss(toast.id)}
              className="text-slate-400 hover:text-slate-600 transition-colors shrink-0"
            >
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export default ToastContainer;
