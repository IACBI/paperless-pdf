import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SYSTEM_THEMES,
  THEMES,
  THEME_STORAGE_KEY,
  applyTheme,
  getThemeChoice,
  setThemeChoice,
} from './theme';
import css from '../index.css?raw';
import init from '../../public/theme-init.js?raw';

function tokens(id: string): Record<string, string> {
  const block = css.match(new RegExp(`\\[data-theme='${id}'\\]\\s*\\{([^}]*)\\}`))?.[1];
  if (!block) throw new Error(`No CSS block for theme "${id}"`);
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]),
  );
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// [foreground, background, WCAG AA minimum]
const PAIRS: [string, string, number][] = [
  ...['canvas', 'surface', 'raised'].flatMap((bg): [string, string, number][] => [
    ['ink', bg, 7],
    ['muted', bg, 4.5],
  ]),
  ['subtle', 'canvas', 4.5],
  ['subtle', 'surface', 4.5],
  ['accent', 'canvas', 4.5],
  ['accent', 'surface', 4.5],
  ['on-accent', 'accent', 4.5],
  ['on-accent', 'accent-hover', 4.5],
  ['accent-ink', 'accent-soft', 4.5],
  ['danger', 'surface', 4.5],
  ['danger', 'canvas', 4.5],
  ['danger', 'danger-soft', 4.5],
  ['warn', 'warn-soft', 4.5],
  ['warn', 'surface', 4.5],
  ['ok', 'surface', 4.5],
  // Control borders need 3:1 (WCAG 1.4.11).
  ['line-strong', 'surface', 3],
  ['line-strong', 'canvas', 3],
];

describe.each(THEMES.map((t) => t.id))('theme %s', (id) => {
  it('defines the same tokens as the default theme', () => {
    expect(Object.keys(tokens(id)).sort()).toEqual(Object.keys(tokens('daylight')).sort());
  });

  it.each(PAIRS)('%s on %s meets %d:1', (fg, bg, min) => {
    const t = tokens(id);
    expect(contrast(t[fg], t[bg])).toBeGreaterThanOrEqual(min);
  });
});

describe('theme-init.js', () => {
  it('uses the same storage key, themes and system mapping', () => {
    expect(init).toContain(`'${THEME_STORAGE_KEY}'`);
    expect(init).toContain(`[${THEMES.map((t) => `'${t.id}'`).join(', ')}]`);
    expect(init).toContain(`dark ? '${SYSTEM_THEMES.dark}' : '${SYSTEM_THEMES.light}'`);
  });
});

describe('theme choice', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('defaults to system, and ignores an unknown saved value', () => {
    expect(getThemeChoice()).toBe('system');
    localStorage.setItem(THEME_STORAGE_KEY, 'nope');
    expect(getThemeChoice()).toBe('system');
  });

  it('saves and applies a theme, and forgets it again for system', () => {
    setThemeChoice('sage');
    expect(getThemeChoice()).toBe('sage');
    expect(document.documentElement.dataset.theme).toBe('sage');

    setThemeChoice('system');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    expect(document.documentElement.dataset.theme).toBe('daylight');
  });

  it('follows a dark system setting', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    applyTheme('system');
    expect(document.documentElement.dataset.theme).toBe('midnight');
  });

  it('still applies a theme when storage is blocked', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });
    expect(getThemeChoice()).toBe('system');
    setThemeChoice('lamplight');
    expect(document.documentElement.dataset.theme).toBe('lamplight');
  });
});
