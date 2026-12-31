import { test, expect, type Download, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { pageCount } from './pdf-utils';

/** What the tools do to real files: page sizes, orientation, fonts, offline use. */

const FIXTURES = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');
const fixture = (name: string) => path.join(FIXTURES, name);

const bytesOf = async (download: Download) => readFile(await download.path());

async function downloadFrom(page: Page, button: string | RegExp): Promise<Buffer> {
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 60_000 }),
    page.getByRole('button', { name: button }).click(),
  ]);
  return bytesOf(download);
}

/** Waits for the tool itself: the previous one stays on screen until the next has loaded. */
async function openTool(page: Page, tool: string) {
  await page.goto(`/#/${tool}`);
  await expect(page.locator('nav [aria-current="page"]')).toHaveAttribute('href', `#/${tool}`);
}

test('split: neighbouring ranges become separate files', async ({ page }) => {
  await openTool(page, 'split');
  await page.locator('input[type=file]').setInputFiles(fixture('b.pdf'));
  await page.getByLabel('Pages to keep').fill('1, 2-3');
  await expect(page.getByText('Splitting gives 2 PDFs in a ZIP.')).toBeVisible();

  const zip = await JSZip.loadAsync(await downloadFrom(page, 'Split into separate PDFs'));
  expect(Object.keys(zip.files)).toEqual(['b-pages-1.pdf', 'b-pages-2-3.pdf']);
  expect(await pageCount(await zip.files['b-pages-2-3.pdf'].async('uint8array'))).toBe(2);
});

test('ocr: keeps the page size, and leaving the tool cancels the download', async ({ page }) => {
  await openTool(page, 'ocr');
  await page.locator('input[type=file]').setInputFiles(fixture('scan.pdf'));
  const out = await PDFDocument.load(await downloadFrom(page, 'Make searchable'));
  const { width, height } = out.getPage(0).getSize();
  expect(Math.abs(width - 1200)).toBeLessThan(2);
  expect(Math.abs(height - 320)).toBeLessThan(2);

  let downloads = 0;
  page.on('download', () => downloads++);
  await page.getByRole('button', { name: 'Make searchable' }).click();
  await expect(page.getByRole('progressbar')).toBeVisible();
  await page.getByRole('navigation').getByRole('link', { name: 'Merge' }).click();
  await expect(page.getByText('Drop PDFs here to merge')).toBeVisible();
  // The first run took less than this; nothing may arrive from the second.
  await page.waitForTimeout(5000);
  expect(downloads).toBe(0);
});

test('images to PDF: every EXIF orientation comes out the way the browser shows it', async ({
  page,
}) => {
  await openTool(page, 'images-to-pdf');
  // One JPEG with a different colour in each corner, tagged with each orientation.
  const jpegs = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 120;
    canvas.height = 80;
    const ctx = canvas.getContext('2d')!;
    [
      ['red', 0, 0],
      ['lime', 60, 0],
      ['blue', 0, 40],
      ['black', 60, 40],
    ].forEach(([colour, x, y]) => {
      ctx.fillStyle = colour as string;
      ctx.fillRect(x as number, y as number, 60, 40);
    });
    const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), 'image/jpeg', 0.95));
    const jpeg = [...new Uint8Array(await blob.arrayBuffer())];
    return Array.from({ length: 8 }, (_, i) => {
      const tiff = [0x4d, 0x4d, 0, 42, 0, 0, 0, 8];
      const entry = [0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, i + 1, 0, 0, 0, 0, 0, 0];
      const body = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff, ...entry];
      return [0xff, 0xd8, 0xff, 0xe1, 0, body.length + 2, ...body, ...jpeg.slice(2)];
    });
  });

  await page.locator('input[type=file]').setInputFiles(
    jpegs.map((bytes, i) => ({
      name: `${i + 1}.jpg`,
      mimeType: 'image/jpeg',
      buffer: Buffer.from(bytes),
    })),
  );
  const pdf = await downloadFrom(page, 'Create PDF');

  await openTool(page, 'pdf-to-png');
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'photos.pdf', mimeType: 'application/pdf', buffer: pdf });
  await page.getByLabel('Resolution').selectOption('1');
  const zip = await JSZip.loadAsync(await downloadFrom(page, 'Export PNG'));
  const pngs = await Promise.all(Object.values(zip.files).map((f) => f.async('array')));

  /** Size and nearest pure colour of each corner, as the browser displays the image. */
  const corners = (images: number[][]) =>
    page.evaluate(async (list) => {
      const out: string[] = [];
      for (const bytes of list) {
        const image = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
        const canvas = new OffscreenCanvas(image.width, image.height);
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(image, 0, 0);
        const colours = [0.25, 0.75].flatMap((y) =>
          [0.25, 0.75].map((x) =>
            [...ctx.getImageData(image.width * x, image.height * y, 1, 1).data]
              .map((v) => (v > 127 ? 1 : 0))
              .join(''),
          ),
        );
        out.push(`${image.width}x${image.height} ${colours.join(' ')}`);
      }
      return out;
    }, images);

  const expected = await corners(jpegs);
  expect(new Set(expected).size).toBe(8);
  expect(await corners(pngs)).toEqual(expected);
});

/** Numbers the objects from 1 and adds the cross-reference table. Object 1 is the catalog. */
function buildPdf(objects: string[], trailer = ''): Buffer {
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => {
    const at = pdf.length;
    pdf += `${i + 1} 0 obj${body}endobj\n`;
    return `${String(at).padStart(10, '0')} 00000 n \n`;
  });
  const xref = pdf.length;
  const size = objects.length + 1;
  pdf += `xref\n0 ${size}\n0000000000 65535 f \n${offsets.join('')}`;
  pdf += `trailer<</Size ${size}/Root 1 0 R${trailer}>>startxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf, 'latin1');
}

/** Japanese text in a font the PDF only names, as many Asian PDFs do. */
function japanesePdf(): Buffer {
  const text = 'BT /F1 40 Tf 20 30 Td <93FA967B8CEA> Tj ET';
  const objects = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 100]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    `<</Length ${text.length}>>stream\n${text}\nendstream`,
    '<</Type/Font/Subtype/Type0/BaseFont/HeiseiKakuGo-W5/Encoding/90ms-RKSJ-H/DescendantFonts[6 0 R]>>',
    '<</Type/Font/Subtype/CIDFontType0/BaseFont/HeiseiKakuGo-W5/CIDSystemInfo<</Registry(Adobe)/Ordering(Japan1)/Supplement 2>>/FontDescriptor 7 0 R>>',
    '<</Type/FontDescriptor/FontName/HeiseiKakuGo-W5/Flags 4/FontBBox[-100 -200 1000 900]/ItalicAngle 0/Ascent 800/Descent -200/CapHeight 700/StemV 80>>',
  ];
  return buildPdf(objects);
}

/** Visits the app once, lets the service worker fill its cache, then cuts the network. */
async function goOffline(page: Page) {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  // Activated is not yet in control: that needs clients.claim() to reach this page.
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await page.context().setOffline(true);
}

test('offline: a first visit is enough for rendering, Asian text and OCR', async ({ page }) => {
  await goOffline(page);

  await openTool(page, 'pdf-to-png');
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'ja.pdf', mimeType: 'application/pdf', buffer: japanesePdf() });
  const png = await downloadFrom(page, 'Export PNG');
  const darkPixels = await page.evaluate(
    async (bytes) => {
      const image = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
      const canvas = new OffscreenCanvas(image.width, image.height);
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(image, 0, 0);
      const { data } = ctx.getImageData(0, 0, image.width, image.height);
      let dark = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i] < 128) dark++;
      return dark;
    },
    [...png],
  );
  // Without the character maps the page renders blank.
  expect(darkPixels).toBeGreaterThan(200);

  await openTool(page, 'ocr');
  await page.locator('input[type=file]').setInputFiles(fixture('scan.pdf'));
  expect(await pageCount(await downloadFrom(page, 'Make searchable'))).toBe(1);
});

/** A fax image, a JPEG 2000 image and a CMYK fill side by side; pdf.js loads a file for each. */
function scannedPdf(): Buffer {
  // CCITT Group 4, 64x64, left half black. The first row is coded as a white run of 0
  // and a black run of 32; every later row repeats the one above it.
  const bits = `001${'00110101'}${'000001101010'}1${'111'.repeat(63)}${'000000000001'.repeat(2)}`;
  const fax = bits.match(/.{1,8}/g)!.map((byte) => parseInt(byte.padEnd(8, '0'), 2));
  // A 32x32 red square, encoded by OpenJPEG.
  const jpx = Buffer.from(
    '/0//UQAvAAAAAAAgAAAAIAAAAAAAAAAAAAAAIAAAACAAAAAAAAAAAAADBwEBBwEBBwEB/1IADAAAAAEAAAQEAAH/' +
      'XAAEQED/ZAAlAAFDcmVhdGVkIGJ5IE9wZW5KUEVHIHZlcnNpb24gMi41LjT/kAAKAAAAAAAvAAH/k8+0IBQAXK//' +
      'f+zn34BAEVBUr/9vj43fgEARUFSv/2+Pjf/Z',
    'base64',
  );
  const content =
    'q 100 0 0 100 0 0 cm /Fax Do Q q 100 0 0 100 100 0 cm /Jpx Do Q 0 1 1 0 k 200 0 100 100 re f';
  const stream = (dict: string, data: string) =>
    `<<${dict}/Length ${data.length}>>stream\n${data}\nendstream`;
  const image = '/Type/XObject/Subtype/Image';
  return buildPdf([
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 100]/Contents 4 0 R/Resources<</XObject<</Fax 5 0 R/Jpx 6 0 R>>>>>>',
    stream('', content),
    stream(
      `${image}/Width 64/Height 64/BitsPerComponent 1/ColorSpace/DeviceGray/Filter/CCITTFaxDecode/DecodeParms<</K -1/Columns 64/Rows 64>>`,
      Buffer.from(fax).toString('latin1'),
    ),
    stream(
      `${image}/Width 32/Height 32/BitsPerComponent 8/ColorSpace/DeviceRGB/Filter/JPXDecode`,
      jpx.toString('latin1'),
    ),
  ]);
}

test('offline: fax and JPEG 2000 scans and CMYK colours are drawn', async ({ page }) => {
  await goOffline(page);
  await openTool(page, 'pdf-to-png');
  // pdf.js reports a missing file only as a warning from its worker.
  const warnings: string[] = [];
  page.on('console', (message) => {
    if (message.text().startsWith('Warning:')) warnings.push(message.text());
  });
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'scan.pdf', mimeType: 'application/pdf', buffer: scannedPdf() });
  await page.getByLabel('Resolution').selectOption('1');
  const png = await downloadFrom(page, 'Export PNG');
  const colours = await page.evaluate(
    async (bytes) => {
      const image = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
      const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
      ctx.drawImage(image, 0, 0);
      return [25, 75, 150, 250].map((x) => [...ctx.getImageData(x, 50, 1, 1).data].slice(0, 3));
    },
    [...png],
  );
  expect(colours.slice(0, 3)).toEqual([
    [0, 0, 0],
    [255, 255, 255],
    [255, 0, 0],
  ]);
  // Red ink through the colour profile. The built-in conversion gives a brighter 255, 46, 23.
  expect(colours[3][0]).toBeLessThan(245);
  expect(warnings).toEqual([]);
});

/** One blank page, encrypted with an owner password only: anyone can open it, nobody may edit it. */
function restrictedPdf(): Buffer {
  const pad = Buffer.from(
    '28BF4E5E4E758A4164004E56FFFA01082E2E00B6D0683E802F0CA9FE6453697A',
    'hex',
  );
  const owner = Buffer.alloc(32, 7);
  const id = Buffer.alloc(16, 1);
  const permissions = Buffer.alloc(4);
  permissions.writeInt32LE(-64);
  const key = createHash('md5')
    .update(Buffer.concat([pad, owner, permissions, id]))
    .digest()
    .subarray(0, 5);
  // RC4, which the 40-bit PDF security handler uses and OpenSSL 3 no longer ships.
  const state = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 0, j = 0; i < 256; i++) {
    j = (j + state[i] + key[i % key.length]) & 255;
    [state[i], state[j]] = [state[j], state[i]];
  }
  let [i, j] = [0, 0];
  const user = pad.map((byte) => {
    i = (i + 1) & 255;
    j = (j + state[i]) & 255;
    [state[i], state[j]] = [state[j], state[i]];
    return byte ^ state[(state[i] + state[j]) & 255];
  });
  const hex = (bytes: Uint8Array) => `<${Buffer.from(bytes).toString('hex')}>`;
  return buildPdf(
    [
      '<</Type/Catalog/Pages 2 0 R>>',
      '<</Type/Pages/Kids[3 0 R]/Count 1>>',
      '<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 100]>>',
      `<</Filter/Standard/V 1/R 2/P -64/O${hex(owner)}/U${hex(user)}>>`,
    ],
    `/Encrypt 4 0 R/ID[${hex(id)}${hex(id)}]`,
  );
}

test('a protected PDF is refused for editing but can still be exported', async ({ page }) => {
  const file = { name: 'form.pdf', mimeType: 'application/pdf', buffer: restrictedPdf() };
  await openTool(page, 'split');
  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.getByRole('alert')).toContainText('protected against changes');

  await openTool(page, 'merge');
  await page
    .locator('input[type=file]')
    .setInputFiles([file, { ...file, name: 'a.pdf', buffer: await readFile(fixture('a.pdf')) }]);
  await expect(page.getByRole('alert')).toContainText('form.pdf: This PDF is protected');
  await expect(page.getByText(/2 pages from 1 file/)).toBeVisible();

  await openTool(page, 'pdf-to-png');
  await page.locator('input[type=file]').setInputFiles(file);
  expect((await downloadFrom(page, 'Export PNG')).subarray(1, 4).toString()).toBe('PNG');
});
