import { useMemo, useState } from 'react';
import FileDropzone from '../../components/FileDropzone';
import Button from '../../components/Button';
import FileBar from '../../components/FileBar';
import LoadingLine from '../../components/LoadingLine';
import Notice from '../../components/Notice';
import ProgressBar from '../../components/ProgressBar';
import ToolShell from '../../components/ToolShell';
import { rereadFile } from '../../lib/limits';
import { parseRanges, rangesToIndices, type PageRange } from '../../lib/split';
import { pdfPagesToPng } from '../../lib/pdfToPng';
import { downloadBlob } from '../../lib/download';
import { plural } from '../../lib/format';
import { zipFiles } from '../../lib/zip';
import { useJob } from '../useJob';
import { useOpenPdf } from '../useOpenPdf';

const SCALES = [
  { label: 'Screen (1×)', value: 1 },
  { label: 'High (2×)', value: 2 },
  { label: 'Print (3×)', value: 3 },
];

export default function PdfToPngTool() {
  const [rangeText, setRangeText] = useState('');
  const [scale, setScale] = useState(2);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const { doc, loading, error, setError, open, close } = useOpenPdf({
    onOpen: (pageCount) => setRangeText(`1-${pageCount}`),
  });
  const { busy, run } = useJob(setError);

  const parsed = useMemo<
    { ok: true; ranges: PageRange[]; indices: number[] } | { ok: false; message: string } | null
  >(() => {
    if (!doc || rangeText.trim() === '') return null;
    try {
      const ranges = parseRanges(rangeText, doc.pageCount);
      return { ok: true, ranges, indices: rangesToIndices(ranges) };
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : 'Invalid range.' };
    }
  }, [doc, rangeText]);

  async function handleExport() {
    if (!doc || !parsed?.ok) return;
    const { file } = doc;
    setProgress({ done: 0, total: parsed.indices.length });
    await run(async (signal) => {
      const rendered = await pdfPagesToPng(
        await rereadFile(file),
        parsed.indices,
        scale,
        (done, total) => setProgress({ done, total }),
        signal,
      );
      const base = file.name.replace(/\.pdf$/i, '');
      if (rendered.length === 1) {
        signal.throwIfAborted();
        downloadBlob(rendered[0].blob, `${base}-p${rendered[0].index + 1}.png`);
        return;
      }
      const zip = await zipFiles(
        rendered.map((r) => ({
          name: `${base}-p${String(r.index + 1).padStart(3, '0')}.png`,
          data: r.blob,
        })),
      );
      signal.throwIfAborted();
      downloadBlob(zip, `${base}-png.zip`);
    }, 'The pages could not be exported. The PDF may be damaged.');
    setProgress(null);
  }

  return (
    <ToolShell toolId="pdf-to-png" narrow>
      {!doc && (
        <FileDropzone
          accept="application/pdf"
          multiple={false}
          onFiles={open}
          label="Drop a PDF to export"
        />
      )}

      {loading && <LoadingLine>Opening PDF…</LoadingLine>}
      {error && <Notice tone="error">{error}</Notice>}

      {doc && (
        <div className="space-y-6 rounded-xl border border-line bg-surface p-4 sm:p-6">
          <FileBar name={doc.file.name} detail={plural(doc.pageCount, 'page')}>
            <Button variant="ghost" disabled={busy} onClick={close}>
              Choose another file
            </Button>
          </FileBar>

          <div>
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-full sm:w-auto sm:flex-1">
                <label htmlFor="png-ranges" className="mb-2 block text-sm font-semibold">
                  Pages
                </label>
                <input
                  id="png-ranges"
                  type="text"
                  value={rangeText}
                  onChange={(e) => setRangeText(e.target.value)}
                  placeholder="1-3, 5"
                  autoComplete="off"
                  disabled={busy}
                  aria-describedby="png-status"
                  aria-invalid={parsed?.ok === false}
                  className="field w-full"
                />
              </div>
              <div>
                <label htmlFor="png-scale" className="mb-2 block text-sm font-semibold">
                  Resolution
                </label>
                <select
                  id="png-scale"
                  value={scale}
                  onChange={(e) => setScale(Number(e.target.value))}
                  disabled={busy}
                  className="field"
                >
                  {SCALES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <Button onClick={handleExport} busy={busy} disabled={busy || !parsed?.ok}>
                Export PNG
              </Button>
            </div>
            <p
              id="png-status"
              role="status"
              className={`mt-3 min-h-5 text-sm ${parsed?.ok === false ? 'text-danger' : 'text-muted'}`}
            >
              {parsed?.ok === false && parsed.message}
              {parsed?.ok &&
                (parsed.indices.length === 1
                  ? '1 page, saved as a PNG.'
                  : `${parsed.indices.length} pages, saved as PNGs in a ZIP.`)}
            </p>
          </div>

          {progress && (
            <ProgressBar
              label={`Rendering page ${Math.min(progress.done + 1, progress.total)} of ${progress.total}`}
              value={progress.done / progress.total}
            />
          )}
        </div>
      )}
    </ToolShell>
  );
}
