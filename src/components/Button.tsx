import type { ButtonHTMLAttributes, ReactNode } from 'react';
import Spinner from './Spinner';

type Variant = 'primary' | 'secondary' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  /** Shows a spinner before the label. Pass `disabled` as well to block clicks. */
  busy?: boolean;
  children: ReactNode;
}

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent enabled:hover:bg-accent-hover',
  secondary: 'border border-line-strong bg-surface text-ink enabled:hover:bg-raised',
  ghost: 'text-muted enabled:hover:bg-raised enabled:hover:text-ink',
};

export default function Button({
  variant = 'primary',
  busy = false,
  className = '',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      className={[
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold',
        'transition-[background-color,color,transform] duration-150 enabled:active:scale-[0.98]',
        'disabled:cursor-not-allowed disabled:opacity-55',
        VARIANTS[variant],
        className,
      ].join(' ')}
    >
      {busy && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
}
