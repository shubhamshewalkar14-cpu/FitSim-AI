import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'accent' | 'outline' | 'warning' | 'danger';
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  const styles: Record<NonNullable<BadgeProps['variant']>, string> = {
    default: 'bg-[#1D2630] text-[#F8FAFC] border border-[#94A3B8]/20',
    accent: 'bg-[#B5F23D]/15 text-[#B5F23D] border border-[#B5F23D]/30',
    outline: 'bg-transparent text-[#94A3B8] border border-[#94A3B8]/25',
    warning: 'bg-amber-500/15 text-amber-300 border border-amber-400/30',
    danger: 'bg-[#EF4444]/15 text-[#FCA5A5] border border-[#EF4444]/30',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize',
        styles[variant],
        className
      )}
      {...props}
    />
  );
}
