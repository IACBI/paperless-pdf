import type { ReactNode } from 'react';
import { AlertIcon, InfoIcon } from './icons';

type Tone = 'error' | 'warning' | 'info';

const TONES: Record<Tone, string> = {
  error: 'bg-danger-soft text-danger',
  warning: 'bg-warn-soft text-warn',
  info: 'bg-accent-soft text-accent-ink',
};

/** An inline message. Errors are announced to screen readers as they appear. */
export default function Notice({ tone, children }: { tone: Tone; children: ReactNode }) {
  const Icon = tone === 'info' ? InfoIcon : AlertIcon;
  return (
    <div
      role={tone === 'error' ? 'alert' : undefined}
      className={`flex animate-appear gap-3 rounded-lg px-4 py-3 text-sm leading-relaxed ${TONES[tone]}`}
    >
      <Icon className="mt-px h-5 w-5" />
      <p className="min-w-0 whitespace-pre-line break-words">{children}</p>
    </div>
  );
}
