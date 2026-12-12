import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  interactive?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const paddingMap = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

export function Card({
  children,
  className = '',
  interactive = false,
  padding = 'md',
  ...props
}: CardProps) {
  const hasCustomBg = /\bbg-(?!gradient)/.test(className);

  return (
    <div
      className={`theme-transition ${
        hasCustomBg ? '' : 'bg-surface'
      } border border-border-subtle rounded-2xl shadow-card ${
        interactive ? 'transition-colors duration-200 hover:border-border-strong' : ''
      } ${paddingMap[padding]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
