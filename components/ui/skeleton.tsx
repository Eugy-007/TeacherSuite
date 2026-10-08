import React from "react";
import { cn } from "../../lib/utils";

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {}

/**
 * Base atomic Skeleton primitive with smooth pulse animation and dark/light mode tokens.
 */
export function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-xl bg-slate-200/80 dark:bg-slate-800/80",
        className
      )}
      {...props}
    />
  );
}

/**
 * Skeleton placeholder for a collection of cards (Public Library, Module Library, Resource Hub)
 */
export function CardGridSkeleton({
  count = 6,
  columns = "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
  className = "",
}: {
  count?: number;
  columns?: string;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-5 md:gap-6", columns, className)}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="p-5 sm:p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-[#111422]/70 shadow-sm flex flex-col justify-between gap-5 relative overflow-hidden"
        >
          {/* Subtle shimmer accent */}
          <div className="space-y-4">
            {/* Top Tag Pills */}
            <div className="flex items-center gap-2">
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-6 w-16 rounded-full" />
            </div>

            {/* Title & Description */}
            <div className="space-y-2.5">
              <Skeleton className="h-5 w-4/5 rounded-lg" />
              <Skeleton className="h-3.5 w-full rounded" />
              <Skeleton className="h-3.5 w-3/4 rounded" />
            </div>
          </div>

          {/* Footer Metadata & Action */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Skeleton className="w-8 h-8 rounded-full" />
              <div className="space-y-1">
                <Skeleton className="h-3 w-20 rounded" />
                <Skeleton className="h-2.5 w-14 rounded" />
              </div>
            </div>
            <Skeleton className="h-9 w-24 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Metric & KPI Stats Skeleton (Dashboard, Headteacher Portal, Analytics)
 */
export function DashboardStatsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-[#111422]/70 shadow-sm space-y-3"
        >
          <div className="flex items-center justify-between">
            <Skeleton className="w-9 h-9 rounded-xl" />
            <Skeleton className="w-12 h-5 rounded-full" />
          </div>
          <div className="space-y-1.5 pt-1">
            <Skeleton className="h-7 w-20 rounded-lg" />
            <Skeleton className="h-3.5 w-28 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Roster & Student Row Skeleton (Student Management, Class lists, Vetting Queue)
 */
export function RosterListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-[#111422]/70 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Skeleton className="w-10 h-10 rounded-full shrink-0" />
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-36 sm:w-48 rounded" />
              <Skeleton className="h-3 w-24 sm:w-32 rounded" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-7 w-16 sm:w-20 rounded-lg hidden xs:block" />
            <Skeleton className="h-8 w-8 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Timeline Observation Skeleton (Learner Behaviour Drawer, Activity feeds)
 */
export function TimelineSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/60 dark:bg-[#0a0f1d]/70 space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <Skeleton className="h-3.5 w-28 rounded" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <div className="space-y-1.5">
            <Skeleton className="h-3 w-full rounded" />
            <Skeleton className="h-3 w-4/5 rounded" />
          </div>
          <div className="flex items-center justify-between pt-1">
            <Skeleton className="h-3 w-20 rounded" />
            <Skeleton className="h-4 w-12 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Full Page Shell Skeleton for global tab transitions (React.Suspense fallback in App.tsx)
 */
export function SuspensePageSkeleton() {
  return (
    <div className="w-full h-full p-4 sm:p-6 md:p-8 space-y-6 overflow-y-auto custom-scrollbar">
      {/* Top Header / Breadcrumb Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200/60 dark:border-slate-800/60">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48 rounded-xl" />
          <Skeleton className="h-3.5 w-72 rounded" />
        </div>
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-9 w-24 rounded-xl" />
          <Skeleton className="h-9 w-32 rounded-xl" />
        </div>
      </div>

      {/* Top Metric Cards */}
      <DashboardStatsSkeleton count={4} />

      {/* Main Content Layout Skeleton (Two column or Grid) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
        <div className="lg:col-span-2 space-y-4">
          <div className="p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-[#111422]/70 space-y-4">
            <div className="flex items-center justify-between">
              <Skeleton className="h-5 w-40 rounded" />
              <Skeleton className="h-7 w-20 rounded-lg" />
            </div>
            <div className="space-y-3 pt-2">
              <Skeleton className="h-14 w-full rounded-2xl" />
              <Skeleton className="h-14 w-full rounded-2xl" />
              <Skeleton className="h-14 w-full rounded-2xl" />
            </div>
          </div>
        </div>
        <div className="space-y-4">
          <div className="p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-[#111422]/70 space-y-4">
            <Skeleton className="h-5 w-32 rounded" />
            <Skeleton className="h-36 w-full rounded-2xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}
