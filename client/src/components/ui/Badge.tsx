import type { HTMLAttributes, ReactNode } from 'react';

export type BadgeVariant = 'blue' | 'purple' | 'teal' | 'coral' | 'mint' | 'neutral';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  children: ReactNode;
  variant?: BadgeVariant;
}

const variantClasses: Record<BadgeVariant, string> = {
  blue: 'bg-accent-blue/15 text-accent-blue border-accent-blue/30',
  purple: 'bg-accent-purple/15 text-accent-purple border-accent-purple/30',
  teal: 'bg-accent-teal/15 text-accent-teal border-accent-teal/30',
  coral: 'bg-accent-coral/15 text-accent-coral border-accent-coral/30',
  mint: 'bg-accent-mint/15 text-accent-mint border-accent-mint/30',
  neutral: 'bg-surface-elevated text-ink-muted border-border-subtle',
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
