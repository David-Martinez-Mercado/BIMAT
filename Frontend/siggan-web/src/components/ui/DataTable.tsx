import React from 'react';
import { cn } from '../../utils/cn';
import { Skeleton, SkeletonCard } from './Skeleton';
import Pagination from './Pagination';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  className?: string;
}

interface DataTablePagination {
  page: number;
  totalPages: number;
  total?: number;
  itemLabel?: string;
  onPageChange: (page: number) => void;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  loading?: boolean;
  emptyState?: React.ReactNode;
  onRowClick?: (row: T) => void;
  keyExtractor: (row: T) => string;
  mobileCard?: (row: T) => React.ReactNode;
  pagination?: DataTablePagination;
  skeletonRows?: number;
}

function DataTable<T>({
  columns,
  data,
  loading = false,
  emptyState,
  onRowClick,
  keyExtractor,
  mobileCard,
  pagination,
  skeletonRows = 8,
}: DataTableProps<T>) {
  return (
    <div className="space-y-3">
      {/* Mobile cards */}
      {mobileCard && (
        <div className="md:hidden space-y-3">
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
          ) : data.length === 0 ? (
            emptyState
          ) : (
            data.map(row => <React.Fragment key={keyExtractor(row)}>{mobileCard(row)}</React.Fragment>)
          )}
        </div>
      )}

      {/* Desktop table */}
      <div className={cn('bg-white rounded-xl border border-slate-200 overflow-hidden', mobileCard && 'hidden md:block')}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="sticky top-0 bg-slate-50 border-b border-slate-100 z-10">
                {columns.map(col => (
                  <th key={col.key} className={cn('px-5 py-3.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide', col.className)}>
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                Array.from({ length: skeletonRows }).map((_, i) => (
                  <tr key={i}>
                    {columns.map(col => (
                      <td key={col.key} className="px-5 py-3.5">
                        <Skeleton className="h-4 w-full max-w-[140px]" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : data.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-5 py-14 text-center text-slate-400">
                    {emptyState || 'Sin resultados'}
                  </td>
                </tr>
              ) : (
                data.map((row, i) => (
                  <tr
                    key={keyExtractor(row)}
                    onClick={() => onRowClick?.(row)}
                    className={cn(
                      'transition-colors duration-150',
                      i % 2 === 1 && 'bg-slate-50/40',
                      onRowClick && 'hover:bg-emerald-50/40 cursor-pointer'
                    )}
                  >
                    {columns.map(col => (
                      <td key={col.key} className={cn('px-5 py-3.5 text-sm text-slate-700', col.className)}>
                        {col.render ? col.render(row) : String((row as any)[col.key] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {pagination && (
          <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50">
            <Pagination {...pagination} />
          </div>
        )}
      </div>

      {/* Mobile pagination */}
      {pagination && mobileCard && (
        <div className="md:hidden">
          <Pagination {...pagination} />
        </div>
      )}
    </div>
  );
}

export default DataTable;
