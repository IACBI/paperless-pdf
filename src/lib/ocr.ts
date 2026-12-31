import { createWorker, type LoggerMessage } from 'tesseract.js';
import { PDFDocument } from 'pdf-lib';
import { UserFacingError } from './limits';
import { loadPdf, releaseCanvas, renderPageToCanvas } from './pdfjs';

// All Tesseract assets are self-hosted under public/ (see scripts/vendor-assets.mjs)
// and served same-origin. Nothing is fetched from a CDN — this is what keeps OCR
// fully offline and within the privacy invariant (CLAUDE.md).
const BASE = import.meta.env.BASE_URL;
const WORKER_PATH = `${BASE}tesseract/worker.min.js`;
const CORE_PATH = `${BASE}tesseract`;
const LANG_PATH = `${BASE}tessdata`;

export interface OcrProgress {
  /** 1-based page being processed. */
  page: number;
  total: number;
  /** Overall completion 0..1 across all pages. */
  fraction: number;
  stage: 'rendering' | 'recognizing';
}

export interface OcrOptions {
  /** Language code matching a vendored traineddata file, e.g. "eng". */
  lang: string;
  /** Render scale before OCR (2 ≈ 144dpi); higher is more accurate but slower. */
  scale?: number;
}

/**
 * Start a tesseract.js worker. createWorker only rejects when the engine script
 * fails; if the language data cannot be loaded its promise never settles, and
 * the failure reaches `errorHandler` alone. tesseract.js also rejects with
 * strings, so the details go to the console and the user gets a clear message.
 */
function startWorker(lang: string, logger: (m: LoggerMessage) => void) {
  return new Promise<Awaited<ReturnType<typeof createWorker>>>((resolve, reject) => {
    let started = false;
    const fail = (reason: unknown) => {
      // The handler also hears about later errors, which recognize() reports itself.
      if (started) return;
      console.error('OCR engine failed to start:', reason);
      reject(
        new UserFacingError(
          'The text recognition engine could not be loaded. Check your connection and try again.',
        ),
      );
    };
    createWorker(lang, 1, {
      workerPath: WORKER_PATH,
      corePath: CORE_PATH,
      langPath: LANG_PATH,
      logger,
      errorHandler: fail,
    }).then((worker) => {
      started = true;
      resolve(worker);
    }, fail);
  });
}

/**
 * OCR a (typically scanned) PDF and return a new PDF with an invisible,
 * selectable/searchable text layer over each page. Uses tesseract.js's
 * `{ pdf: true }` recognize output per page, then merges the per-page PDFs
 * with pdf-lib. Runs entirely in-browser; tesseract.js does the heavy work in
 * its own Web Worker. Aborting `signal` stops before the next page. `bytes` is
 * consumed (see loadPdf).
 */
export async function ocrToSearchablePdf(
  bytes: Uint8Array,
  options: OcrOptions,
  onProgress?: (p: OcrProgress) => void,
  signal?: AbortSignal,
): Promise<Uint8Array> {
  const { lang, scale = 2 } = options;
  const src = await loadPdf(bytes);
  let worker: Awaited<ReturnType<typeof startWorker>> | undefined;

  try {
    const total = src.numPages;
    let currentPage = 1;
    worker = await startWorker(lang, (m) => {
      if (m.status === 'recognizing text') {
        onProgress?.({
          page: currentPage,
          total,
          stage: 'recognizing',
          fraction: (currentPage - 1 + m.progress) / total,
        });
      }
    });
    // Tesseract sizes its PDF pages from the image resolution. A canvas carries
    // none, and the 70 dpi default would double the page size.
    await worker.setParameters({ user_defined_dpi: String(Math.round(72 * scale)) });

    const merged = await PDFDocument.create();
    for (let i = 0; i < total; i++) {
      signal?.throwIfAborted();
      currentPage = i + 1;
      onProgress?.({ page: currentPage, total, stage: 'rendering', fraction: i / total });

      const canvas = await renderPageToCanvas(src, currentPage, scale);
      let pdf: number[] | null;
      try {
        ({ pdf } = (await worker.recognize(canvas, {}, { pdf: true })).data);
      } finally {
        releaseCanvas(canvas);
      }
      if (!pdf) throw new Error('OCR did not return PDF output.');

      const pagePdf = await PDFDocument.load(new Uint8Array(pdf));
      const copied = await merged.copyPages(pagePdf, pagePdf.getPageIndices());
      copied.forEach((p) => merged.addPage(p));

      onProgress?.({ page: currentPage, total, stage: 'recognizing', fraction: (i + 1) / total });
    }
    return await merged.save();
  } finally {
    await worker?.terminate();
    src.loadingTask.destroy();
  }
}
