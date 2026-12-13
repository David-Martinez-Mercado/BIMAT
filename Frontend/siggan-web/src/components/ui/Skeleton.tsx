import React from 'react';
import { cn } from '../../utils/cn';

interface SkeletonProps {
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className }) => (
  <div className={cn('skeleton rounded', className)} />
);

export const SkeletonCard: React.FC<SkeletonProps> = ({ className }) => (
  <div className={cn('bg-white rounded-xl border border-slate-200 p-4 space-y-3', className)}>
    <Skeleton className="h-4 w-1/3" />
    <Skeleton className="h-3 w-2/3" />
    <Skeleton className="h-3 w-1/2" />
  </div>
);

export default Skeleton;
