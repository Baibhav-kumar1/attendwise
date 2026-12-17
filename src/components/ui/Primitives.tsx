import React, { useEffect, useId, useRef, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';
import type { AttendanceStatus } from '../../types/attendance';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export const Card: React.FC<
  React.HTMLAttributes<HTMLDivElement> & { elevated?: boolean; padding?: 'none' | 'sm' | 'md' | 'lg' }
> = ({ className, elevated = false, padding = 'md', children, ...props }) => {
  const padMap = {
    none: '',
    sm: 'p-4',
    md: 'p-5 sm:p-6',
    lg: 'p-6 sm:p-7',
  };

  return (
    <div
      className={cn(
        'rounded-xl border transition-colors duration-150',
        'bg-[var(--bg-surface)] border-[var(--border-subtle)]',
        padMap[padding],
        className
      )}
      style={{
        boxShadow: elevated ? 'var(--shadow-elevated)' : 'var(--shadow-card)',
      }}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  children,
  ...props
}) => (
  <div className={cn('flex flex-wrap items-start justify-between gap-3 mb-4', className)} {...props}>
    {children}
  </div>
);

export const CardTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({
  className,
  children,
  ...props
}) => (
  <h2
    className={cn('text-base font-semibold tracking-tight text-[var(--text-primary)]', className)}
    {...props}
  >
    {children}
  </h2>
);

export const CardDescription: React.FC<React.HTMLAttributes<HTMLParagraphElement>> = ({
  className,
  children,
  ...props
}) => (
  <p className={cn('text-sm text-[var(--text-muted)] mt-0.5', className)} {...props}>
    {children}
  </p>
);

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  className,
  disabled,
  children,
  type = 'button',
  ...props
}) => {
  const variants: Record<ButtonVariant, string> = {
    primary:
      'bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-hover)] border border-transparent shadow-xs',
    secondary:
      'bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--border-subtle)] border border-[var(--border-subtle)]',
    outline:
      'bg-transparent text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] border border-[var(--border-strong)]',
    ghost:
      'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] border border-transparent',
    danger:
      'bg-[var(--status-danger-bg)] text-[var(--status-danger)] hover:opacity-90 border border-[var(--status-danger-border)]',
  };

  const sizes: Record<ButtonSize, string> = {
    sm: 'h-9 px-3 text-xs font-medium rounded-lg gap-1.5',
    md: 'h-10 px-4 text-sm font-medium rounded-lg gap-2',
    lg: 'h-11 px-5 text-sm font-semibold rounded-xl gap-2',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99]',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
};

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  rightElement?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  hint,
  rightElement,
  className,
  id,
  ...props
}) => {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)] mb-1.5"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        <input
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : hint ? hintId : undefined}
          className={cn(
            'w-full h-11 rounded-lg border px-3.5 text-sm transition-colors bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]',
            error
              ? 'border-[var(--status-danger)] focus:outline-none'
              : 'border-[var(--border-strong)] focus:border-[var(--accent-primary)]',
            rightElement ? 'pr-12' : '',
            className
          )}
          {...props}
        />
        {rightElement && (
          <div className="absolute right-3 flex items-center text-xs text-[var(--text-muted)]">
            {rightElement}
          </div>
        )}
      </div>
      {error ? (
        <p id={errorId} role="alert" className="mt-1.5 text-xs text-[var(--status-danger)]">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="mt-1.5 text-xs text-[var(--text-muted)]">
          {hint}
        </p>
      ) : null}
    </div>
  );
};

export type BadgeTone = 'success' | 'warning' | 'danger' | 'accent' | 'neutral';

export function statusToTone(status: AttendanceStatus): BadgeTone {
  switch (status) {
    case 'Excellent':
    case 'Good':
      return 'success';
    case 'Needs Attention':
      return 'warning';
    case 'Critical':
      return 'danger';
    default:
      return 'neutral';
  }
}

export const Badge: React.FC<{
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}> = ({ tone = 'neutral', children, className }) => {
  const tones: Record<BadgeTone, string> = {
    success:
      'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]',
    warning:
      'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)]',
    danger:
      'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]',
    accent:
      'bg-[var(--accent-soft)] text-[var(--accent-soft-text)] border-transparent',
    neutral:
      'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap',
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
};

export const ProgressBar: React.FC<{
  value: number;
  target?: number;
  tone?: BadgeTone;
  height?: 'sm' | 'md' | 'lg';
  ariaLabel?: string;
}> = ({ value, target, tone = 'accent', height = 'md', ariaLabel }) => {
  const clamped = Math.min(100, Math.max(0, value));
  const heights = { sm: 'h-1.5', md: 'h-2.5', lg: 'h-3.5' };
  const barColors: Record<BadgeTone, string> = {
    success: 'bg-[var(--status-success)]',
    warning: 'bg-[var(--status-warning)]',
    danger: 'bg-[var(--status-danger)]',
    accent: 'bg-[var(--accent-primary)]',
    neutral: 'bg-[var(--text-muted)]',
  };

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel ?? 'Attendance progress'}
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn(
        'relative w-full rounded-full overflow-hidden bg-[var(--bg-subtle)] border border-[var(--border-subtle)]',
        heights[height]
      )}
    >
      <div
        className={cn('h-full rounded-full transition-all duration-500 ease-out', barColors[tone])}
        style={{ width: `${clamped}%` }}
      />
      {target !== undefined && target > 0 && target <= 100 && (
        <div
          title={`Target: ${target}%`}
          className="absolute top-0 bottom-0 w-0.5 bg-[var(--text-primary)] opacity-55"
          style={{ left: `${target}%` }}
        />
      )}
    </div>
  );
};

export const AttendanceRing: React.FC<{
  value: number;
  target?: number;
  size?: number;
  strokeWidth?: number;
  tone?: BadgeTone;
  label?: string;
  sublabel?: string;
}> = ({
  value,
  target,
  size = 148,
  strokeWidth = 11,
  tone = 'accent',
  label,
  sublabel,
}) => {
  const clamped = Math.min(100, Math.max(0, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColors: Record<BadgeTone, string> = {
    success: 'var(--status-success)',
    warning: 'var(--status-warning)',
    danger: 'var(--status-danger)',
    accent: 'var(--accent-primary)',
    neutral: 'var(--text-muted)',
  };

  const targetAngle =
    target !== undefined && target > 0 && target <= 100
      ? ((target / 100) * 360 - 90) * (Math.PI / 180)
      : null;
  const cx = size / 2;
  const cy = size / 2;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${clamped.toFixed(1)}% attendance`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke="var(--bg-subtle)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke={strokeColors[tone]}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-500 ease-out"
        />
      </svg>

      {targetAngle !== null && (
        <span
          title={`Goal: ${target}%`}
          className="absolute w-2.5 h-2.5 rounded-full bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] pointer-events-none"
          style={{
            left: cx + radius * Math.cos(targetAngle) - 5,
            top: cy + radius * Math.sin(targetAngle) - 5,
          }}
        />
      )}

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
        <span className="font-mono-num text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] leading-none">
          {label ?? `${clamped.toFixed(1)}%`}
        </span>
        {sublabel && (
          <span className="mt-1 text-[11px] font-medium text-[var(--text-muted)]">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
};

export const AnimatedNumber: React.FC<{
  value: number;
  decimals?: number;
  suffix?: string;
  className?: string;
}> = ({ value, decimals = 0, suffix = '', className }) => {
  const [display, setDisplay] = useState<number>(value);
  const prevRef = useRef<number>(value);

  useEffect(() => {
    const start = prevRef.current;
    const end = value;
    if (start === end) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setDisplay(end);
      prevRef.current = end;
      return;
    }

    let rafId = 0;
    const duration = 280;
    const startTime = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(start + (end - start) * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        prevRef.current = end;
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString();

  return (
    <span className={cn('font-mono-num', className)}>
      {formatted}
      {suffix}
    </span>
  );
};

export const InfoTooltip: React.FC<{ text: string; label?: string }> = ({
  text,
  label = 'More info',
}) => {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        aria-label={label}
        onClick={() => setOpen((o) => !o)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onBlur={() => setOpen(false)}
        className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute z-40 bottom-full left-1/2 -translate-x-1/2 mb-2 w-60 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-secondary)] shadow-lg pointer-events-none"
        >
          {text}
        </span>
      )}
    </span>
  );
};

export const Dialog: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: string;
}> = ({ open, onClose, title, description, children, maxWidth = 'max-w-lg' }) => {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={cn(
          'w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-2xl max-h-[90vh] overflow-y-auto',
          maxWidth
        )}
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h3 id={titleId} className="text-lg font-semibold text-[var(--text-primary)]">
              {title}
            </h3>
            {description && (
              <p className="text-sm text-[var(--text-muted)] mt-1">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)]/40">
    <div className="w-12 h-12 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-soft-text)] flex items-center justify-center mb-4">
      {icon}
    </div>
    <h3 className="text-base font-semibold text-[var(--text-primary)]">{title}</h3>
    <p className="text-sm text-[var(--text-muted)] max-w-md mt-1.5 mb-5">{description}</p>
    {action}
  </div>
);
