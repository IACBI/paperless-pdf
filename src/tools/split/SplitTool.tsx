import { memo, useMemo, useState } from 'react';
import FileDropzone from '../../components/FileDropzone';
import Button from '../../components/Button';
import FileBar from '../../components/FileBar';
import LoadingLine from '../../components/LoadingLine';
import Notice from '../../components/Notice';
import PageThumbnail from '../../components/PageThumbnail';
import ToolShell from '../../components/ToolShell';
import type { PDFDocumentProxy } from '../../lib/pdfjs';
import { rereadFile } from '../../lib/limits';
import {
  parseRangeList,
  rangesToIndices,
  splitByRanges,
  extractPages,
  type PageRange,
} from '../../lib/split';
import { downloadBlob, addSuffix } from '../../lib/download';
import { plural } from '../../lib/format';
import { zipFiles } from '../../lib/zip';
import { useJob } from '../useJob';
import { useOpenPdf } from '../useOpenPdf';

interface SplitPageProps {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  selected: boolean;
}

// Memoized: every keystroke in the range field re-renders the grid, and only
// pages whose selection changed need work.
const SplitPage = memo(function SplitPage({ pdf, pageNumber, selected }: SplitPageProps) {
  return (
    <li
      className={[
        'overflow-hidden rounded-lg border-2 bg-surface text-center transition-[border-color,opacity] duration-200',
        selected ? 'border-accent' : 'border-line opacity-55',
      ].join(' ')}
    >
      <PageThumbnail
        doc={pdf}
        pageNumber={pageNumber}
        scale={0.35}
        className="aspect-[3/4] bg-raised p-1.5"
      />
      <span
        className={`block py-1 text-sm tabular-nums ${selected ? 'font-semibold text-accent' : 'text-muted'}`}
      >
        {pageNumber}
        <span className="sr-only">{selected ? ' selected' : ' not selected'}</span>
      </span>
    </li>
  );
});

export default function SplitTool() {
  const [rangeText, setRangeText] = useState('');
  const { doc, loading, error, setError, open, close } = useOpenPdf({
    editable: true,
    onOpen: (pageCount) => setRangeText(`1-${pageCount}`),
  });
  const { busy, running, run } = useJob(setError);

  // Live-parse the range input against the loaded page count.
  const parsed = useMemo<
    { ok: true; ranges: PageRange[]; selected: Set<number> } | { ok: false; message: string } | null
  >(() => {
    if (!doc || rangeText.trim() === '') return null;
    try {
      const ranges = parseRangeList(rangeText, doc.pageCount);
      return { ok: true, ranges, selected: new Set(rangesToIndices(ranges)) };
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : 'Invalid range.' };
    }
  }, [doc, rangeText]);

  function handleExtract() {
    if (!doc || !parsed?.ok) return;
    const { file } = doc;
    return run(
      async (signal) => {
        const bytes = await extractPages(await rereadFile(file), parsed.ranges);
        signal.throwIfAborted();
        downloadBlob(bytes, addSuffix(file.name, '-extract'));
      },
      'The pages could not be extracted. The PDF may be damaged.',
      'extract',
    );
  }

  function handleSplitZip() {
    if (!doc || !parsed?.ok) return;
    const { file } = doc;
    return run(
      async (signal) => {
        const outputs = await splitByRanges(await rereadFile(file), parsed.ranges);
        const base = file.name.replace(/\.pdf$/i, '');
        const entries = outputs.map((data, i) => {
          const r = parsed.ranges[i];
          const label = r.start === r.end ? `${r.start}` : `${r.start}-${r.end}`;
          return { name: `${base}-pages-${label}.pdf`, data };
        });
        const zip = await zipFiles(entries);
        signal.throwIfAborted();
        downloadBlob(zip, `${base}-split.zip`);
      },
      'The PDF could not be split. It may be damaged.',
      'split',
    );
  }

  const selectedCount = parsed?.ok ? parsed.selected.size : 0;

  return (
    <ToolShell toolId="split">
      {!doc && (
        <FileDropzone
          accept="application/pdf"
          multiple={false}
          onFiles={open}
          label="Drop a PDF to split"
          hint="or click to browse"
        />
      )}

      {loading && <LoadingLine>Opening PDF…</LoadingLine>}

      {error && <Notice tone="error">{error}</Notice>}

      {doc && (
        <>
          <FileBar name={doc.file.name} detail={plural(doc.pageCount, 'page')}>
            <Button variant="ghost" disabled={busy} onClick={close}>
              Choose another file
            </Button>
          </FileBar>

          <div className="rounded-xl border border-line bg-surface p-4 sm:p-5">
            <label htmlFor="ranges" className="block font-semibold">
              Pages to keep
            </label>
            <p id="ranges-help" className="mt-1 text-sm text-muted">
              Separate pages and ranges with commas.{' '}
              <span className="font-semibold text-ink">8-</span> means page 8 to the end.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input
                id="ranges"
                type="text"
                value={rangeText}
                onChange={(e) => setRangeText(e.target.value)}
                placeholder="1-3, 5, 8-"
                autoComplete="off"
                disabled={busy}
                className="field w-full min-w-0 sm:w-auto sm:flex-1"
                aria-describedby="ranges-help ranges-status"
                aria-invalid={parsed?.ok === false}
              />
              <Button
                onClick={handleExtract}
                busy={running === 'extract'}
                disabled={busy || !parsed?.ok}
              >
                Extract to one PDF
              </Button>
              <Button
                variant="secondary"
                onClick={handleSplitZip}
                busy={running === 'split'}
                disabled={busy || !parsed?.ok}
              >
                Split into separate PDFs
              </Button>
            </div>
            <p
              id="ranges-status"
              role="status"
              className={`mt-3 min-h-5 text-sm ${parsed?.ok === false ? 'text-danger' : 'text-muted'}`}
            >
              {parsed?.ok === false && parsed.message}
              {parsed?.ok &&
                `${plural(selectedCount, 'page')} selected. Splitting gives ${plural(parsed.ranges.length, 'PDF')} in a ZIP.`}
            </p>
          </div>

          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8">
            {Array.from({ length: doc.pageCount }, (_, i) => {
              const selected = parsed?.ok ? parsed.selected.has(i) : false;
              return <SplitPage key={i} pdf={doc.pdf} pageNumber={i + 1} selected={selected} />;
            })}
          </ul>
        </>
      )}
    </ToolShell>
  );
}
