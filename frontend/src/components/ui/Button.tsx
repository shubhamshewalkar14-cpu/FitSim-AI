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
        'bg-[#B5F23D] text-[#0B0F14] font-semibold hover:bg-[#A3E02A] active:scale-[0.99] shadow-sm',
      secondary:
        'bg-[#1D2630] text-[#F8FAFC] border border-[#94A3B8]/20 hover:bg-[#25313E]',
      outline:
        'border border-[#94A3B8]/25 bg-transparent text-[#F8FAFC] hover:bg-[#1D2630]/60',
      ghost: 'bg-transparent text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1D2630]/60',
      danger: 'bg-[#EF4444] text-white hover:bg-[#DC2626]',
    };

    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'h-8 px-3 text-xs rounded-lg',
      md: 'h-10 px-4 text-sm rounded-xl',
      lg: 'h-11 px-5 text-sm rounded-xl',
      icon: 'h-9 w-9 rounded-lg flex items-center justify-center',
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
