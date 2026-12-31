import { useEffect, useReducer, useRef, useState } from 'react';
import {
  THEMES,
  getThemeChoice,
  onSystemThemeChange,
  resolveTheme,
  setThemeChoice,
  type ThemeChoice,
  type ThemeId,
} from '../lib/theme';
import { CheckIcon, ChevronIcon } from './icons';

/** A small sheet in the theme's own colours; `data-theme` scopes the tokens to it. */
function Swatch({ theme, className }: { theme: ThemeId; className: string }) {
  return (
    <span
      data-theme={theme}
      aria-hidden="true"
      className={`flex shrink-0 flex-col justify-end overflow-hidden rounded-md border border-line-strong bg-surface ${className}`}
    >
      <span className="h-2/5 bg-accent" />
    </span>
  );
}

const OPTIONS: { id: ThemeChoice; name: string; description: string }[] = [
  { id: 'system', name: 'System', description: 'Match this device' },
  ...THEMES,
];

export default function ThemePicker() {
  const [choice, setChoice] = useState(getThemeChoice);
  const [open, setOpen] = useState(false);
  // The "System" swatch shows the theme it resolves to, which the device can change.
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => onSystemThemeChange(refresh), []);

  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLInputElement>('input:checked')?.focus();

    function onPointerDown(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      setOpen(false);
      trigger.current?.focus();
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  function choose(next: ThemeChoice) {
    setChoice(next);
    setThemeChoice(next);
  }

  return (
    <div
      ref={root}
      className="relative"
      onBlur={(e) => {
        // relatedTarget is null when the window loses focus; keep the panel open then.
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-10 items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-muted transition-colors duration-150 hover:bg-raised hover:text-ink"
      >
        <Swatch theme={resolveTheme(choice)} className="h-5 w-4 rounded-sm" />
        Theme
        <ChevronIcon
          className={`h-4 w-4 transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <fieldset className="absolute right-0 top-full z-40 mt-2 w-68 animate-appear rounded-xl border border-line bg-surface p-1.5 shadow-lift">
          <legend className="sr-only">Theme</legend>
          {OPTIONS.map((option) => (
            <label
              key={option.id}
              className="flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 transition-colors duration-150 hover:bg-raised has-focus-visible:outline-2 has-focus-visible:outline-accent"
            >
              <input
                type="radio"
                name="theme"
                value={option.id}
                checked={choice === option.id}
                onChange={() => choose(option.id)}
                className="sr-only"
              />
              <Swatch theme={resolveTheme(option.id)} className="h-9 w-7" />
              <span className="flex-1">
                <span className="block text-sm font-semibold text-ink">{option.name}</span>
                <span className="block text-sm text-muted">{option.description}</span>
              </span>
              {choice === option.id && <CheckIcon className="h-5 w-5 text-accent" />}
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}
