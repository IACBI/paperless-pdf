import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Themes, layout and input behaviour that only a real browser can check. */

const FIXTURES = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');
const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme);

test('a chosen theme applies at once and survives a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  expect(await theme(page)).toBe('daylight');

  await page.getByRole('button', { name: 'Theme' }).click();
  await page.getByRole('radio', { name: /Lamplight/ }).check({ force: true });
  await expect.poll(() => theme(page)).toBe('lamplight');

  await page.reload();
  expect(await theme(page)).toBe('lamplight');
});

test('the system theme follows the device while the app is open', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  expect(await theme(page)).toBe('midnight');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(() => theme(page)).toBe('daylight');
});

test('the theme menu works from the keyboard and closes with Escape', async ({ page }) => {
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Theme' });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('radio', { name: /System/ })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio', { name: /Daylight/ })).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('radio')).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test('no page scrolls sideways on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const route of ['', 'merge', 'split', 'rotate', 'compress', 'ocr', 'images-to-pdf']) {
    await page.goto(`/#/${route}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `/${route}`).toBeLessThanOrEqual(0);
  }
});

test('merge: pages can be reordered from the keyboard', async ({ page }) => {
  await page.goto('/#/merge');
  await page
    .locator('input[type=file]')
    .setInputFiles([path.join(FIXTURES, 'a.pdf'), path.join(FIXTURES, 'b.pdf')]);
  const tiles = page.getByRole('button', { name: /Drag to reorder/ });
  await expect(tiles).toHaveCount(5);
  await expect(tiles.nth(2)).toHaveAccessibleName(/Page 3 from b\.pdf/);

  await tiles.nth(2).focus();
  await page.keyboard.press('Space');
  // The announcements a screen reader hears, which also tell when each step is done.
  await expect(page.getByText('Picked up page 1 of b.pdf at position 3 of 5.')).toBeAttached();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByText('Moved to position 2 of 5.')).toBeAttached();
  await page.keyboard.press('Space');
  await expect(tiles.nth(1)).toHaveAccessibleName(/Page 2 from b\.pdf/);
});

test('opening a tool names the tab and moves focus to its page', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('navigation').getByRole('link', { name: 'Merge' }).click();
  await expect(page).toHaveTitle('Merge PDFs | paperless-pdf');
  await expect(page.locator('#main')).toBeFocused();
});

test('a file dropped outside a drop zone does not replace the app', async ({ page }) => {
  await page.goto('/#/merge');
  const prevented = await page.evaluate(() => {
    const data = new DataTransfer();
    data.items.add(new File(['x'], 'x.pdf', { type: 'application/pdf' }));
    const drop = new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true });
    document.querySelector('footer')!.dispatchEvent(drop);
    return drop.defaultPrevented;
  });
  expect(prevented).toBe(true);
});
