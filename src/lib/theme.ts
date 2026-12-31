/**
 * Colour themes. The palettes live in src/index.css as `[data-theme]` blocks;
 * this module picks one and remembers the choice in localStorage. The stored
 * value is a theme name only and never leaves the browser.
 *
 * public/theme-init.js applies the same choice before first paint. Keep its
 * storage key and system mapping in step with this file (theme.test.ts checks).
 */
export interface ThemeDef {
  id: string;
  name: string;
  description: string;
}

export const THEMES = [
  { id: 'daylight', name: 'Daylight', description: 'Clear white and petrol' },
  { id: 'sage', name: 'Sage', description: 'Soft green, low glare' },
  { id: 'lamplight', name: 'Lamplight', description: 'Warm dark for evenings' },
  { id: 'midnight', name: 'Midnight', description: 'Cool dark blue' },
] as const satisfies readonly ThemeDef[];

export type ThemeId = (typeof THEMES)[number]['id'];
export type ThemeChoice = ThemeId | 'system';

export const THEME_STORAGE_KEY = 'paperless-theme';
export const SYSTEM_THEMES: Record<'light' | 'dark', ThemeId> = {
  light: 'daylight',
  dark: 'midnight',
};

const DARK_QUERY = '(prefers-color-scheme: dark)';

function isThemeId(value: unknown): value is ThemeId {
  return THEMES.some((t) => t.id === value);
}

function prefersDark(): boolean {
  return typeof matchMedia === 'function' && matchMedia(DARK_QUERY).matches;
}

/** A choice that storage refused; it lasts until the tab closes. */
let unsaved: ThemeChoice | null = null;

/** The saved choice, or "system" when nothing valid is saved or storage is blocked. */
export function getThemeChoice(): ThemeChoice {
  if (unsaved) return unsaved;
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeId(stored) ? stored : 'system';
  } catch {
    return 'system';
  }
}

export function resolveTheme(choice: ThemeChoice): ThemeId {
  return choice === 'system' ? SYSTEM_THEMES[prefersDark() ? 'dark' : 'light'] : choice;
}

/** Put the theme on the document and match the browser's own chrome to it. */
export function applyTheme(choice: ThemeChoice): void {
  const root = document.documentElement;
  root.dataset.theme = resolveTheme(choice);
  const canvas = getComputedStyle(root).getPropertyValue('--canvas').trim();
  if (canvas) {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', canvas);
  }
}

/** Save and apply a choice, cross-fading where the browser supports it. */
export function setThemeChoice(choice: ThemeChoice): void {
  try {
    if (choice === 'system') localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, choice);
    unsaved = null;
  } catch {
    unsaved = choice;
  }
  if (typeof document.startViewTransition === 'function') {
    document.startViewTransition(() => applyTheme(choice));
  } else {
    applyTheme(choice);
  }
}

/** Call `listener` when the device switches between light and dark. Returns a stop function. */
export function onSystemThemeChange(listener: () => void): () => void {
  if (typeof matchMedia !== 'function') return () => {};
  const query = matchMedia(DARK_QUERY);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

/** Follow the system setting while the choice is "system". Returns a stop function. */
export function watchSystemTheme(): () => void {
  return onSystemThemeChange(() => {
    if (getThemeChoice() === 'system') applyTheme('system');
  });
}
