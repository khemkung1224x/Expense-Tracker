import React from 'react';

interface SkeletonBlockProps {
  className?: string;
}

export const SkeletonBlock: React.FC<SkeletonBlockProps> = ({
  className = '',
}) => (
  <div
    className={`animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700/80 ${className}`}
    aria-hidden="true"
  />
);

export interface TransactionListSkeletonProps {
  count?: number;
  className?: string;
}

export const TransactionListSkeleton: React.FC<TransactionListSkeletonProps> = ({
  count = 5,
  className = '',
}) => {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="กำลังโหลดรายการธุรกรรม"
      className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-sm ${className}`}
    >
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="space-y-2">
          <SkeletonBlock className="h-4 w-36" />
          <SkeletonBlock className="h-3 w-24" />
        </div>
        <SkeletonBlock className="h-6 w-20 rounded-lg" />
      </div>

      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="py-3 flex items-center justify-between gap-3 px-2"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <SkeletonBlock className="w-9 h-9 rounded-xl flex-shrink-0" />
              <div className="space-y-2 flex-1 max-w-xs">
                <SkeletonBlock className="h-3.5 w-3/4" />
                <div className="flex items-center gap-2">
                  <SkeletonBlock className="h-3 w-16" />
                  <SkeletonBlock className="h-3 w-14 rounded-md" />
                  <SkeletonBlock className="h-3 w-12 rounded-md" />
                </div>
              </div>
            </div>
            <SkeletonBlock className="h-4 w-20 flex-shrink-0" />
          </div>
        ))}
      </div>
      <span className="sr-only">กำลังซิงก์ข้อมูล...</span>
    </div>
  );
};

export interface DashboardSkeletonProps {
  variant?: 'monthly' | 'annual' | 'entry';
  className?: string;
}

export const DashboardSkeleton: React.FC<DashboardSkeletonProps> = ({
  variant = 'monthly',
  className = '',
}) => {
  if (variant === 'entry') {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="กำลังโหลดข้อมูลหน้าบันทึกรายการ"
        className={`space-y-5 max-w-3xl mx-auto ${className}`}
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className={`bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 rounded-2xl shadow-sm space-y-2 ${
                i === 2 ? 'col-span-2 sm:col-span-1' : ''
              }`}
            >
              <SkeletonBlock className="h-3 w-20" />
              <SkeletonBlock className="h-6 w-28" />
            </div>
          ))}
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-7 shadow-sm space-y-4">
          <SkeletonBlock className="h-5 w-36" />
          <SkeletonBlock className="h-11 w-full rounded-xl" />
          <SkeletonBlock className="h-14 w-full rounded-xl" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <SkeletonBlock className="h-10 w-full rounded-xl" />
            <SkeletonBlock className="h-10 w-full rounded-xl" />
            <SkeletonBlock className="h-10 w-full rounded-xl" />
          </div>
          <SkeletonBlock className="h-12 w-full rounded-xl" />
        </div>

        <TransactionListSkeleton count={4} />
        <span className="sr-only">กำลังซิงก์ข้อมูล...</span>
      </div>
    );
  }

  const cardCount = variant === 'annual' ? 4 : 3;

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="กำลังโหลดข้อมูลแดชบอร์ด"
      className={`space-y-5 max-w-5xl mx-auto ${className}`}
    >
      {/* Header Bar Skeleton */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <SkeletonBlock className="w-9 h-9 rounded-xl" />
          <div className="space-y-2">
            <SkeletonBlock className="h-4 w-44" />
            <SkeletonBlock className="h-3 w-56" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <SkeletonBlock className="h-8 w-24 rounded-lg" />
          <SkeletonBlock className="h-8 w-20 rounded-lg" />
        </div>
      </div>

      {/* Summary KPI Cards Skeleton */}
      <div
        className={`grid gap-3.5 ${
          cardCount === 4
            ? 'grid-cols-2 lg:grid-cols-4'
            : 'grid-cols-1 sm:grid-cols-3'
        }`}
      >
        {Array.from({ length: cardCount }).map((_, idx) => (
          <div
            key={idx}
            className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between">
              <SkeletonBlock className="h-3 w-24" />
              <SkeletonBlock className="w-7 h-7 rounded-lg" />
            </div>
            <SkeletonBlock className="h-7 w-32" />
            <SkeletonBlock className="h-3 w-20" />
          </div>
        ))}
      </div>

      {/* Charts Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {[0, 1].map((i) => (
          <div
            key={i}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm space-y-4"
          >
            <SkeletonBlock className="h-4 w-40" />
            <div className="flex items-center justify-center py-6">
              <SkeletonBlock className="w-40 h-40 rounded-full" />
            </div>
            <div className="space-y-2">
              <SkeletonBlock className="h-3 w-full" />
              <SkeletonBlock className="h-3 w-4/5" />
            </div>
          </div>
        ))}
      </div>

      {/* List / Table Skeleton */}
      <TransactionListSkeleton count={4} />
      <span className="sr-only">กำลังซิงก์ข้อมูล...</span>
    </div>
  );
};

export interface SkeletonLoaderProps {
  variant?: 'monthly' | 'annual' | 'entry' | 'list';
  count?: number;
  className?: string;
}

export const SkeletonLoader: React.FC<SkeletonLoaderProps> = ({
  variant = 'monthly',
  count = 5,
  className = '',
}) => {
  if (variant === 'list') {
    return <TransactionListSkeleton count={count} className={className} />;
  }
  return <DashboardSkeleton variant={variant} className={className} />;
};
