import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import FileDropzone from '../../components/FileDropzone';
import Button from '../../components/Button';
import FileBar from '../../components/FileBar';
import LoadingLine from '../../components/LoadingLine';
import Notice from '../../components/Notice';
import ProgressBar from '../../components/ProgressBar';
import ToolShell from '../../components/ToolShell';
import { rereadFile } from '../../lib/limits';
import { compressPdf } from '../../lib/compress';
import { downloadBlob, addSuffix } from '../../lib/download';
import { formatBytes, plural } from '../../lib/format';
import { useJob } from '../useJob';
import { useOpenPdf } from '../useOpenPdf';

interface Result {
  bytes: Uint8Array;
  filename: string;
  originalSize: number;
}

export default function CompressTool() {
  const [dpi, setDpi] = useState(150);
  const [quality, setQuality] = useState(0.7);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const { doc, loading, error, setError, open, close } = useOpenPdf({
    onOpen: () => setResult(null),
  });
  const { busy, run } = useJob(setError);

  async function handleCompress() {
    if (!doc) return;
    const { file, pageCount } = doc;
    setResult(null);
    setProgress({ done: 0, total: pageCount });
    await run(async (signal) => {
      const bytes = await compressPdf(
        await rereadFile(file),
        { dpi, quality },
        (done, total) => setProgress({ done, total }),
        signal,
      );
      signal.throwIfAborted();
      setResult({
        bytes,
        filename: addSuffix(file.name, '-compressed'),
        originalSize: file.size,
      });
    }, 'The PDF could not be compressed. It may be damaged.');
    setProgress(null);
  }

  const saved = result ? 1 - result.bytes.byteLength / result.originalSize : 0;

  return (
    <ToolShell toolId="compress" narrow>
      {!doc && (
        <FileDropzone
          accept="application/pdf"
          multiple={false}
          onFiles={open}
          label="Drop a PDF to compress"
        />
      )}

      {loading && <LoadingLine>Opening PDF…</LoadingLine>}
      {error && <Notice tone="error">{error}</Notice>}

      {doc && (
        <div className="space-y-6 rounded-xl border border-line bg-surface p-4 sm:p-6">
          <FileBar
            name={doc.file.name}
            detail={`${plural(doc.pageCount, 'page')}, ${formatBytes(doc.file.size)}`}
          >
            <Button variant="ghost" disabled={busy} onClick={close}>
              Choose another file
            </Button>
          </FileBar>

          <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
            <Slider
              id="dpi"
              label="Resolution"
              display={`${dpi} DPI`}
              help="Lower makes a smaller file with softer pages."
              min={72}
              max={300}
              step={6}
              value={dpi}
              disabled={busy}
              onChange={setDpi}
            />
            <Slider
              id="quality"
              label="JPEG quality"
              display={`${Math.round(quality * 100)}%`}
              help="Lower makes a smaller file with more artifacts."
              min={0.3}
              max={0.95}
              step={0.05}
              value={quality}
              disabled={busy}
              onChange={setQuality}
            />
          </div>

          <Button
            variant={result ? 'secondary' : 'primary'}
            onClick={handleCompress}
            busy={busy}
            disabled={busy}
          >
            {result ? 'Compress again' : 'Compress'}
          </Button>

          {progress && (
            <ProgressBar
              label={`Rendering page ${Math.min(progress.done + 1, progress.total)} of ${progress.total}`}
              value={progress.done / progress.total}
            />
          )}

          {result && (
            <div className="flex animate-appear flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
              <div role="status">
                <p className="text-lg font-semibold">
                  {formatBytes(result.originalSize)} to {formatBytes(result.bytes.byteLength)}
                </p>
                {saved > 0 ? (
                  <p className="text-sm text-ok">{Math.round(saved * 100)}% smaller</p>
                ) : (
                  <p className="text-sm text-warn">
                    Not smaller. Try a lower resolution or quality.
                  </p>
                )}
              </div>
              <Button onClick={() => downloadBlob(result.bytes, result.filename)}>
                Download compressed PDF
              </Button>
            </div>
          )}
        </div>
      )}

      <Notice tone="warning">
        Compressing turns each page into an image, so text can no longer be selected. To make it
        searchable again, run the result through the{' '}
        <Link to="/ocr" className="font-semibold underline underline-offset-4">
          OCR tool
        </Link>
        .
      </Notice>
    </ToolShell>
  );
}

interface SliderProps {
  id: string;
  label: string;
  display: string;
  help: string;
  min: number;
  max: number;
  step: number;
  value: number;
  disabled: boolean;
  onChange: (value: number) => void;
}

function Slider({ id, label, display, help, onChange, ...range }: SliderProps) {
  const fill = ((range.value - range.min) / (range.max - range.min)) * 100;
  return (
    <div>
      <div className="flex justify-between text-sm">
        <label htmlFor={id} className="font-semibold">
          {label}
        </label>
        <span className="tabular-nums text-muted">{display}</span>
      </div>
      <input
        id={id}
        type="range"
        {...range}
        aria-valuetext={display}
        aria-describedby={`${id}-help`}
        onChange={(e) => onChange(Number(e.target.value))}
        className="range"
        style={{ '--fill': `${fill}%` } as CSSProperties}
      />
      <p id={`${id}-help`} className="text-sm text-muted">
        {help}
      </p>
    </div>
  );
}
