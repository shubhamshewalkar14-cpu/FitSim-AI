import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'accent' | 'outline' | 'warning' | 'danger';
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  const styles: Record<NonNullable<BadgeProps['variant']>, string> = {
    default: 'bg-raised text-ink border border-line',
    accent: 'bg-accent/15 text-accent border border-accent/30',
    outline: 'bg-transparent text-muted border border-line',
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
