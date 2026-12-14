import * as React from 'react';
import { cn } from '@/lib/utils';

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'h-10 w-full rounded-xl border border-[#94A3B8]/20 bg-[#0B0F14] px-3.5 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/60 focus:border-[#B5F23D] focus:outline-none disabled:opacity-50',
      className
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'h-10 w-full rounded-xl border border-[#94A3B8]/20 bg-[#0B0F14] px-3 text-sm text-[#F8FAFC] focus:border-[#B5F23D] focus:outline-none disabled:opacity-50',
      className
    )}
    {...props}
  />
));
Select.displayName = 'Select';

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn('animate-pulse rounded-xl bg-[#1D2630]/80', className)}
      aria-hidden="true"
    />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#94A3B8]/25 bg-[#151B23]/60 px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#1D2630] text-[#B5F23D]">
        {icon}
      </div>
      <h3 className="font-heading text-base font-semibold text-[#F8FAFC]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[#94A3B8]">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
