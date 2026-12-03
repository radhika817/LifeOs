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
  return (
    <div
      className={`bg-surface border border-white/[0.08] rounded-2xl shadow-card ${
        interactive ? 'transition-colors duration-200 hover:border-white/[0.16]' : ''
      } ${paddingMap[padding]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

