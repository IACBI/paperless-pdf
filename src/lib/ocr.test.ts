import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { UserFacingError } from './limits';

const { createWorker, loadPdf } = vi.hoisted(() => ({ createWorker: vi.fn(), loadPdf: vi.fn() }));

vi.mock('tesseract.js', () => ({ createWorker, default: { createWorker } }));
vi.mock('./pdfjs', () => ({
  loadPdf,
  renderPageToCanvas: async () => ({}),
  releaseCanvas: () => {},
}));

const { ocrToSearchablePdf } = await import('./ocr');

const src = { numPages: 3, loadingTask: { destroy: vi.fn() } };
const bytes = new Uint8Array([1]);

async function fakeWorker() {
  const doc = await PDFDocument.create();
  doc.addPage();
  const pdf = Array.from(await doc.save());
  return {
    setParameters: vi.fn(async () => {}),
    recognize: vi.fn(async () => ({ data: { pdf } })),
    terminate: vi.fn(async () => {}),
  };
}

beforeEach(() => {
  createWorker.mockReset();
  src.loadingTask.destroy.mockReset();
  loadPdf.mockResolvedValue(src);
});

describe('ocrToSearchablePdf', () => {
  it('fails instead of hanging when the language data cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    // tesseract.js never settles this promise; only errorHandler hears about it.
    createWorker.mockImplementation((_lang, _oem, options) => {
      options.errorHandler('Error: Network error');
      return new Promise(() => {});
    });
    await expect(ocrToSearchablePdf(bytes, { lang: 'eng' })).rejects.toBeInstanceOf(
      UserFacingError,
    );
    expect(src.loadingTask.destroy).toHaveBeenCalledTimes(1);
  });

  it('tells Tesseract the real resolution so pages keep their size', async () => {
    const worker = await fakeWorker();
    createWorker.mockResolvedValue(worker);
    const out = await ocrToSearchablePdf(bytes, { lang: 'eng', scale: 3 });
    expect(worker.setParameters).toHaveBeenCalledWith({ user_defined_dpi: '216' });
    expect((await PDFDocument.load(out)).getPageCount()).toBe(3);
    expect(worker.terminate).toHaveBeenCalledTimes(1);
  });

  it('stops after the current page when aborted, and cleans up', async () => {
    const worker = await fakeWorker();
    createWorker.mockResolvedValue(worker);
    const controller = new AbortController();
    worker.recognize.mockImplementationOnce(async () => {
      controller.abort();
      return (await fakeWorker()).recognize();
    });
    await expect(
      ocrToSearchablePdf(bytes, { lang: 'eng' }, undefined, controller.signal),
    ).rejects.toThrow();
    expect(worker.recognize).toHaveBeenCalledTimes(1);
    expect(worker.terminate).toHaveBeenCalledTimes(1);
    expect(src.loadingTask.destroy).toHaveBeenCalledTimes(1);
  });
});
