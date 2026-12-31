import { useCallback, useEffect, useRef, useState } from 'react';
import FileDropzone from '../../components/FileDropzone';
import Button from '../../components/Button';
import Notice from '../../components/Notice';
import { SortableGrid } from '../../components/SortableGrid';
import Spinner from '../../components/Spinner';
import Toolbar from '../../components/Toolbar';
import ToolShell from '../../components/ToolShell';
import { mergePdfs } from '../../lib/merge';
import { loadPdf, type PDFDocumentProxy } from '../../lib/pdfjs';
import { downloadBlob } from '../../lib/download';
import { isPdf, plural } from '../../lib/format';
import {
  UserFacingError,
  assertCumulativeInputSize,
  assertCumulativePageCount,
  readPdfFile,
  rereadFile,
} from '../../lib/limits';
import { useJob } from '../useJob';
import SortablePage, { type MergePage, type Source } from './SortablePage';

const sourcesOf = (pages: MergePage[]) => [...new Set(pages.map((p) => p.source))];

/** What the open sources hold in memory. A deleted page frees nothing until its file goes too. */
function totals(pages: MergePage[]) {
  const sources = sourcesOf(pages);
  return {
    bytes: sources.reduce((sum, s) => sum + s.file.size, 0),
    pages: sources.reduce((sum, s) => sum + s.doc.numPages, 0),
  };
}

export default function MergeTool() {
  const [pages, setPages] = useState<MergePage[]>([]);
  // The same list for async code, which would otherwise see the pages of an old render.
  const pagesRef = useRef<MergePage[]>([]);
  const idCounter = useRef(0);
  // Bumped by reset and unmount. A load that resumes after either one has been
  // superseded and must release what it loaded instead of adding it.
  const disposed = useRef(false);
  const generation = useRef(0);

  // Counts in-flight addFiles calls: a second drop while the first is still
  // loading must not clear the loading state the first one is holding.
  const [pendingLoads, setPendingLoads] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const { busy: merging, run } = useJob(setError);
  const loading = pendingLoads > 0;

  const update = useCallback((next: MergePage[]) => {
    const kept = new Set(sourcesOf(next));
    for (const source of sourcesOf(pagesRef.current)) {
      if (!kept.has(source)) source.doc.loadingTask.destroy();
    }
    pagesRef.current = next;
    setPages(next);
  }, []);

  useEffect(() => {
    // StrictMode runs effects twice in development, so the flag is re-armed here.
    disposed.current = false;
    return () => {
      disposed.current = true;
      update([]);
    };
  }, [update]);

  async function addFiles(files: File[]) {
    const pdfs = files.filter(isPdf);
    if (pdfs.length === 0) {
      setError('Please choose PDF files.');
      return;
    }
    const current = generation.current;
    const isCurrent = () => !disposed.current && generation.current === current;
    const failures: string[] = [];
    setError(null);
    setPendingLoads((n) => n + 1);
    for (const file of pdfs) {
      let doc: PDFDocumentProxy | undefined;
      try {
        // Checked before reading, so a file that would blow the budget is never loaded.
        assertCumulativeInputSize(totals(pagesRef.current).bytes, file.size);
        const bytes = await readPdfFile(file);
        if (!isCurrent()) return;
        doc = await loadPdf(bytes, { editable: true });
        if (isCurrent()) {
          // Checked again: another drop may have added files in the meantime.
          const now = totals(pagesRef.current);
          assertCumulativeInputSize(now.bytes, file.size);
          assertCumulativePageCount(now.pages, doc.numPages);
        }
      } catch (e) {
        doc?.loadingTask.destroy();
        if (!isCurrent()) return;
        failures.push(
          e instanceof UserFacingError
            ? `${file.name}: ${e.message}`
            : `Could not open "${file.name}". Is it a valid, unencrypted PDF?`,
        );
        setError(failures.join('\n'));
        continue;
      }
      // Superseded while loading: this document was never added, so release it here.
      if (!isCurrent()) {
        doc.loadingTask.destroy();
        return;
      }

      const source: Source = { file, doc };
      const added = Array.from({ length: doc.numPages }, (_, pageIndex) => ({
        id: `page-${idCounter.current++}`,
        source,
        pageIndex,
      }));
      update([...pagesRef.current, ...added]);
    }
    // After reset the count was already zeroed, so a superseded call must not decrement it.
    if (isCurrent()) setPendingLoads((n) => n - 1);
  }

  const deletePage = useCallback(
    (id: string) => update(pagesRef.current.filter((p) => p.id !== id)),
    [update],
  );

  function reset() {
    generation.current++;
    setPendingLoads(0);
    update([]);
    setError(null);
  }

  function handleMerge() {
    const sources = sourcesOf(pages);
    const order = pages.map((p) => ({
      sourceIndex: sources.indexOf(p.source),
      pageIndex: p.pageIndex,
    }));
    return run(async (signal) => {
      // Read at merge time: holding raw bytes for the whole session would double the memory budget.
      const inputs: Uint8Array[] = [];
      for (const { file } of sources) {
        inputs.push(await rereadFile(file));
      }
      const bytes = await mergePdfs(inputs, order);
      signal.throwIfAborted();
      downloadBlob(bytes, 'merged.pdf');
    }, 'These PDFs could not be merged. One of them may be damaged.');
  }

  return (
    <ToolShell toolId="merge">
      <FileDropzone
        accept="application/pdf"
        onFiles={addFiles}
        label={pages.length > 0 ? 'Add more PDFs' : 'Drop PDFs here to merge'}
        hint={pages.length > 0 ? 'drop them here or click to browse' : 'or click to browse'}
        compact={pages.length > 0}
      />

      {error && <Notice tone="error">{error}</Notice>}

      {(pages.length > 0 || loading) && (
        <>
          <Toolbar>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-sm text-muted" aria-live="polite">
                {loading && <Spinner className="h-4 w-4 text-accent" />}
                <span>
                  {plural(pages.length, 'page')} from {plural(sourcesOf(pages).length, 'file')}
                  {loading ? ', opening more…' : '. Drag pages to reorder them.'}
                </span>
              </p>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={reset} disabled={merging || loading}>
                  Clear all
                </Button>
                <Button
                  onClick={handleMerge}
                  busy={merging}
                  disabled={merging || loading || pages.length === 0}
                >
                  {merging ? 'Merging…' : 'Merge & download'}
                </Button>
              </div>
            </div>
          </Toolbar>

          <SortableGrid
            items={pages}
            nameOf={(p) => `page ${p.pageIndex + 1} of ${p.source.file.name}`}
            onReorder={update}
          >
            {(page, position) => (
              <SortablePage key={page.id} page={page} position={position} onDelete={deletePage} />
            )}
          </SortableGrid>
        </>
      )}
    </ToolShell>
  );
}
