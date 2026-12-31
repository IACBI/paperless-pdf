import { PDFDocument, type PDFPage } from 'pdf-lib';
import { assertCumulativeInputSize, assertCumulativePageCount } from './limits';
import { loadForEditing } from './pdfLib';

/** A single page selected from a source document, used to build the merge order. */
export interface PageRef {
  /** Index into the `sources` array passed to {@link mergePdfs}. */
  sourceIndex: number;
  /** 0-based page index within that source document. */
  pageIndex: number;
}

/**
 * Merge pages from one or more source PDFs into a single document, in the
 * exact order given by `order`. Omitting a page from `order` deletes it;
 * repeating a page duplicates it; reordering entries reorders pages.
 *
 * Pure and runs entirely in-browser (pdf-lib). Returns the new PDF as bytes.
 *
 * @param sources Raw bytes of each input PDF.
 * @param order   The pages to include, in output order. Defaults to every
 *                page of every source, in source order.
 */
export async function mergePdfs(
  sources: Uint8Array[],
  order?: PageRef[],
): Promise<Uint8Array> {
  if (sources.length === 0) {
    throw new Error('mergePdfs: at least one source PDF is required');
  }

  // Sequential on purpose: each source is checked against the running totals
  // before the next one is parsed, so an oversized batch is refused early.
  const loaded: PDFDocument[] = [];
  let totalBytes = 0;
  let totalPages = 0;
  for (const bytes of sources) {
    assertCumulativeInputSize(totalBytes, bytes.byteLength);
    const doc = await loadForEditing(bytes);
    const pageCount = doc.getPageCount();
    assertCumulativePageCount(totalPages, pageCount);
    totalBytes += bytes.byteLength;
    totalPages += pageCount;
    loaded.push(doc);
  }

  const pages: PageRef[] =
    order ??
    loaded.flatMap((doc, sourceIndex) =>
      doc.getPageIndices().map((pageIndex) => ({ sourceIndex, pageIndex })),
    );

  const out = await PDFDocument.create();

  const wanted = new Map<number, Set<number>>();
  for (const { sourceIndex, pageIndex } of pages) {
    const src = loaded[sourceIndex];
    if (!src) {
      throw new Error(`mergePdfs: invalid sourceIndex ${sourceIndex}`);
    }
    if (pageIndex < 0 || pageIndex >= src.getPageCount()) {
      throw new Error(
        `mergePdfs: page ${pageIndex} out of range for source ${sourceIndex} ` +
          `(has ${src.getPageCount()} pages)`,
      );
    }
    const indices = wanted.get(sourceIndex) ?? new Set();
    wanted.set(sourceIndex, indices.add(pageIndex));
  }

  // One copyPages call per source: each call copies shared fonts and images
  // again, so copying page by page would multiply them in the output.
  const copies = new Map<string, PDFPage>();
  for (const [sourceIndex, set] of wanted) {
    const indices = [...set];
    const copied = await out.copyPages(loaded[sourceIndex], indices);
    copied.forEach((page, i) => copies.set(`${sourceIndex}:${indices[i]}`, page));
  }

  for (const { sourceIndex, pageIndex } of pages) {
    const key = `${sourceIndex}:${pageIndex}`;
    let page = copies.get(key);
    // A page object can be added once, so a repeated page needs its own copy.
    if (page) copies.delete(key);
    else [page] = await out.copyPages(loaded[sourceIndex], [pageIndex]);
    out.addPage(page);
  }

  if (out.getPageCount() === 0) {
    throw new Error('mergePdfs: resulting document has no pages');
  }

  return out.save();
}
