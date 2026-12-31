// The legacy build carries polyfills. The default one calls methods such as
// Map.prototype.getOrInsertComputed that only the newest browsers have.
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
// Vite serves the worker from our own node_modules, same-origin. This keeps
// rendering fully local — no CDN, honoring the privacy invariant.
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  MAX_PDF_IMAGE_PIXELS,
  RESTRICTED_PDF_MESSAGE,
  UserFacingError,
  assertInputSize,
  assertPageCount,
  assertRenderSize,
} from './limits';

export type { PDFDocumentProxy };

/** Longest edge of a thumbnail in pixels; enough for a grid tile on a 2× screen. */
const THUMBNAIL_MAX_EDGE = 900;

const absolute = (path: string) => new URL(path, document.baseURI).href;

/**
 * A worker script loaded from the network takes its CSP from its own response
 * headers, and a static host sends none. A blob worker inherits the page's
 * policy, so the code that parses untrusted PDFs is held to connect-src 'self'.
 */
function startWorker(): Worker {
  const source = `import ${JSON.stringify(absolute(workerUrl))};`;
  const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  return new Worker(url, { type: 'module' });
}

/**
 * One worker for the whole session, owned here. If a loading task owned it,
 * destroying one document would make the next one fail to open until it finished.
 */
let sharedWorker: pdfjsLib.PDFWorker | undefined;
function getWorker(): pdfjsLib.PDFWorker {
  // pdf.js infers this option's type from its default, null.
  sharedWorker ??= new pdfjsLib.PDFWorker({ port: startWorker() as unknown as null });
  return sharedWorker;
}

export interface LoadOptions {
  /** Refuse PDFs with a password or restrictions, which pdf-lib cannot edit. */
  editable?: boolean;
}

/**
 * Load a PDF for rendering with pdf.js. Takes ownership of `bytes`: pdf.js moves
 * the buffer to its worker, so a large file is never in memory twice. Size and
 * page-count limits are enforced here because every rendering path goes through
 * this function.
 */
export async function loadPdf(
  bytes: Uint8Array,
  { editable = false }: LoadOptions = {},
): Promise<PDFDocumentProxy> {
  assertInputSize(bytes.byteLength);
  const task = pdfjsLib.getDocument({
    data: bytes,
    worker: getWorker(),
    maxImageSize: MAX_PDF_IMAGE_PIXELS,
    // Vendored by scripts/vendor-assets.mjs. Without them, text in fonts the PDF
    // does not embed (common in Chinese and Japanese files) is not drawn at all.
    cMapUrl: absolute(`${import.meta.env.BASE_URL}pdfjs/cmaps/`),
    standardFontDataUrl: absolute(`${import.meta.env.BASE_URL}pdfjs/standard_fonts/`),
    // The JBIG2, CCITT fax and JPEG 2000 decoders and the colour management. Without
    // them, many scans come out blank and pdf.js only logs a warning.
    wasmUrl: absolute(`${import.meta.env.BASE_URL}pdfjs/wasm/`),
    iccUrl: absolute(`${import.meta.env.BASE_URL}pdfjs/iccs/`),
  });
  try {
    const doc = await task.promise;
    assertPageCount(doc.numPages);
    if (doc.numPages === 0) throw new UserFacingError('This PDF has no pages.');
    // Permissions are null unless the file is encrypted.
    if (editable && (await doc.getPermissions())) {
      throw new UserFacingError(RESTRICTED_PDF_MESSAGE);
    }
    return doc;
  } catch (err) {
    // Also frees the bytes the worker holds for a file that never opened.
    await task.destroy();
    throw err;
  }
}

/**
 * Render one page of a loaded document to a canvas and return it. `scale`
 * controls resolution (1 ≈ 72dpi); `maxEdge` lowers it for pages that would
 * exceed that many pixels on their longest side. The caller releases the canvas
 * with {@link releaseCanvas}; on failure it is released before the error propagates.
 */
export async function renderPageToCanvas(
  doc: PDFDocumentProxy,
  pageNumber: number,
  scale: number,
  maxEdge = Infinity,
): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(pageNumber);
  let canvas: HTMLCanvasElement | null = null;
  let done = false;
  try {
    let viewport = page.getViewport({ scale });
    const edge = Math.max(viewport.width, viewport.height);
    if (edge > maxEdge) viewport = page.getViewport({ scale: (scale * maxEdge) / edge });
    const width = Math.ceil(viewport.width);
    const height = Math.ceil(viewport.height);
    // Checked before allocation: a hostile page box times the scale can request
    // a canvas large enough to exhaust memory.
    assertRenderSize(width, height);

    canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    if (!canvas.getContext('2d')) {
      throw new Error('renderPageToCanvas: 2D canvas context unavailable');
    }

    await page.render({ canvas, viewport }).promise;
    done = true;
    return canvas;
  } finally {
    // Runs on success and failure alike; a page left unreleased keeps its
    // internal resources until the whole document is destroyed.
    page.cleanup();
    if (!done) releaseCanvas(canvas);
  }
}

/** Zeroing the size frees the bitmap now instead of at garbage collection. */
export function releaseCanvas(canvas: HTMLCanvasElement | null): void {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
}

/** Promise wrapper around canvas.toBlob (rejects if the browser returns null). */
export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('canvas.toBlob returned null'))),
      type,
      quality,
    );
  });
}

/**
 * Render a page thumbnail to an encoded blob and release the canvas bitmap, so
 * rendered pixels do not pile up in memory. `scale` is for a 1× screen. The
 * caller turns the blob into an object URL and revokes it when done.
 */
export async function renderPageToBlob(
  doc: PDFDocumentProxy,
  pageNumber: number,
  scale: number,
  type = 'image/png',
): Promise<Blob> {
  const density = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = await renderPageToCanvas(doc, pageNumber, scale * density, THUMBNAIL_MAX_EDGE);
  try {
    return await canvasToBlob(canvas, type);
  } finally {
    releaseCanvas(canvas);
  }
}
