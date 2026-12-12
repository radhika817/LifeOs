import type { HTMLAttributes } from 'react';

export interface ProgressBarProps extends HTMLAttributes<HTMLDivElement> {
  value: number;
  max?: number;
  gradient?: 'blue-purple' | 'teal-mint' | 'coral-purple';
  size?: 'sm' | 'md';
}

const gradientClasses = {
  'blue-purple': 'from-accent-blue to-accent-purple',
  'teal-mint': 'from-accent-teal to-accent-mint',
  'coral-purple': 'from-accent-coral to-accent-purple',
};

const sizeClasses = {
  sm: 'h-1.5',
  md: 'h-2.5',
};

export function ProgressBar({
  value,
  max = 100,
  gradient = 'blue-purple',
  size = 'md',
  className = '',
  ...props
}: ProgressBarProps) {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));

  return (
    <div
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      className={`w-full overflow-hidden rounded-full bg-surface-elevated ${sizeClasses[size]} ${className}`}
      {...props}
    >
      <div
        className={`h-full rounded-full bg-gradient-to-r ${gradientClasses[gradient]} transition-all duration-300`}
        style={{ width: `${percentage}%` }}
      />
    </div>
  );
}
