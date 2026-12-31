// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { formatBytes, isPdf, plural } from './format';

describe('format helpers', () => {
  it('picks a readable size unit', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('2 KB');
    expect(formatBytes(3.5 * 1024 * 1024)).toBe('3.50 MB');
  });

  it('pluralises everything but one', () => {
    expect([0, 1, 2].map((n) => plural(n, 'page'))).toEqual(['0 pages', '1 page', '2 pages']);
  });

  it('accepts a PDF by type or by extension', () => {
    expect(isPdf(new File([], 'scan', { type: 'application/pdf' }))).toBe(true);
    expect(isPdf(new File([], 'SCAN.PDF'))).toBe(true);
    expect(isPdf(new File([], 'notes.txt', { type: 'text/plain' }))).toBe(false);
  });
});
