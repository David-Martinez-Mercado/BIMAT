import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../utils/cn';

interface PaginationProps {
  page: number;
  totalPages: number;
  total?: number;
  itemLabel?: string;
  onPageChange: (page: number) => void;
  className?: string;
}

const Pagination: React.FC<PaginationProps> = ({ page, totalPages, total, itemLabel = 'resultados', onPageChange, className }) => {
  if (totalPages <= 1) return null;

  return (
    <div className={cn('flex items-center justify-between gap-3', className)}>
      {typeof total === 'number' && (
        <p className="text-sm text-slate-500">
          Página {page} de {totalPages} · <span className="font-medium">{total}</span> {itemLabel}
        </p>
      )}
      <div className="flex items-center gap-1 ml-auto">
        <button
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page === 1}
          className="p-2 border border-slate-200 rounded-lg disabled:opacity-30 hover:bg-slate-50 hover:border-slate-300 transition-colors"
        >
          <ChevronLeft size={16} />
        </button>
        {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
          const n = Math.max(1, Math.min(totalPages - 4, page - 2)) + i;
          return (
            <button
              key={n}
              onClick={() => onPageChange(n)}
              className={cn(
                'w-8 h-8 rounded-lg text-sm font-medium transition-colors',
                n === page ? 'bg-slate-900 text-white' : 'border border-slate-200 hover:bg-slate-50 hover:border-slate-300 text-slate-600'
              )}
            >
              {n}
            </button>
          );
        })}
        <button
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page === totalPages}
          className="p-2 border border-slate-200 rounded-lg disabled:opacity-30 hover:bg-slate-50 hover:border-slate-300 transition-colors"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
};

export default Pagination;
