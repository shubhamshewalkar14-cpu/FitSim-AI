import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg' | 'icon';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', type = 'button', ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary:
        'bg-accent text-zinc-950 font-semibold hover:bg-accent-hover active:scale-[0.99] shadow-sm',
      secondary:
        'bg-raised text-ink border border-line hover:bg-raised',
      outline:
        'border border-line bg-transparent text-ink hover:bg-raised/60',
      ghost: 'bg-transparent text-muted hover:text-ink hover:bg-raised/60',
      danger: 'bg-[#EF4444] text-white hover:bg-[#DC2626]',
    };

    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'min-h-11 px-3 py-2 text-xs rounded-lg',
      md: 'min-h-11 px-4 py-2 text-sm rounded-xl',
      lg: 'h-11 px-5 text-sm rounded-xl',
      icon: 'h-11 w-11 rounded-lg flex items-center justify-center',
    };

    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:pointer-events-none cursor-pointer',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
