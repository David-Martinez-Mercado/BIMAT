import React from 'react';
import { LucideIcon, Circle } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface TimelineItem {
  icon?: LucideIcon;
  title: string;
  description?: string;
  timestamp: string;
  badge?: React.ReactNode;
}

interface TimelineProps {
  items: TimelineItem[];
  className?: string;
}

const Timeline: React.FC<TimelineProps> = ({ items, className }) => {
  return (
    <div className={cn('relative', className)}>
      {items.length > 1 && <div className="absolute left-[15px] top-2 bottom-2 w-px bg-slate-200" />}
      <div className="space-y-4">
        {items.map((item, i) => {
          const Icon = item.icon || Circle;
          return (
            <div key={i} className="relative flex gap-3">
              <div className="relative z-10 w-8 h-8 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0">
                <Icon size={14} className="text-emerald-600" />
              </div>
              <div className="flex-1 min-w-0 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-slate-800 truncate">{item.title}</p>
                  {item.badge}
                </div>
                {item.description && <p className="text-sm text-slate-500 mt-0.5">{item.description}</p>}
                <p className="text-xs text-slate-400 mt-0.5">{item.timestamp}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Timeline;
