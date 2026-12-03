import type { HTMLAttributes, ReactNode } from 'react';

export type BadgeVariant = 'blue' | 'purple' | 'teal' | 'coral' | 'mint' | 'neutral';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  children: ReactNode;
  variant?: BadgeVariant;
}

const variantClasses: Record<BadgeVariant, string> = {
  blue: 'bg-accent-blue/15 text-accent-blue border-accent-blue/25',
  purple: 'bg-accent-purple/15 text-accent-purple border-accent-purple/25',
  teal: 'bg-accent-teal/15 text-accent-teal border-accent-teal/25',
  coral: 'bg-accent-coral/15 text-accent-coral border-accent-coral/30',
  mint: 'bg-accent-mint/15 text-accent-mint border-accent-mint/25',
  neutral: 'bg-white/[0.06] text-slate-300 border-white/[0.08]',
};

export function Badge({
  children,
  variant = 'neutral',
  className = '',
  ...props
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium rounded-full border ${variantClasses[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}

