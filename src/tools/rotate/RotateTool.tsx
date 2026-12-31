import { memo, useCallback, useState } from 'react';
import FileDropzone from '../../components/FileDropzone';
import Button from '../../components/Button';
import FileBar from '../../components/FileBar';
import LoadingLine from '../../components/LoadingLine';
import Notice from '../../components/Notice';
import PageThumbnail from '../../components/PageThumbnail';
import PageTile from '../../components/PageTile';
import Toolbar from '../../components/Toolbar';
import ToolShell from '../../components/ToolShell';
import { TurnLeftIcon, TurnRightIcon } from '../../components/icons';
import type { PDFDocumentProxy } from '../../lib/pdfjs';
import { rereadFile } from '../../lib/limits';
import { rotatePages, normalizeAngle } from '../../lib/rotate';
import { downloadBlob, addSuffix } from '../../lib/download';
import { plural } from '../../lib/format';
import { useJob } from '../useJob';
import { useOpenPdf } from '../useOpenPdf';

/**
 * Turn a 3:4 preview in place. On its side it is scaled to fit the tile's
 * width, so nothing is cropped.
 */
function previewTransform(angle: number): string {
  return `rotate(${angle}deg) scale(${angle % 180 === 0 ? 1 : 0.75})`;
}

interface RotatePageProps {
  pdf: PDFDocumentProxy;
  index: number;
  /** Running total in degrees, not normalized. */
  turned: number;
  disabled: boolean;
  onRotate: (index: number, delta: number) => void;
}

// Memoized so turning one page does not re-render a thousand others.
const RotatePage = memo(function RotatePage({
  pdf,
  index,
  turned,
  disabled,
  onRotate,
}: RotatePageProps) {
  const angle = normalizeAngle(turned);
  return (
    <PageTile
      preview={
        <div className="aspect-[3/4] overflow-hidden bg-raised p-2">
          <PageThumbnail
            doc={pdf}
            pageNumber={index + 1}
            scale={0.4}
            className="turn h-full w-full transition-transform duration-300 ease-settle"
            style={{ transform: previewTransform(turned) }}
          />
        </div>
      }
      caption={
        <span className="tabular-nums">
          <span className="font-semibold text-ink">{index + 1}</span>
          {angle !== 0 && <span className="ml-2 text-accent">{angle}°</span>}
        </span>
      }
      actions={
        <>
          <button
            type="button"
            onClick={() => onRotate(index, -90)}
            disabled={disabled}
            className="icon-button"
            aria-label={`Rotate page ${index + 1} left`}
          >
            <TurnLeftIcon />
          </button>
          <button
            type="button"
            onClick={() => onRotate(index, 90)}
            disabled={disabled}
            className="icon-button"
            aria-label={`Rotate page ${index + 1} right`}
          >
            <TurnRightIcon />
          </button>
        </>
      }
    />
  );
});

export default function RotateTool() {
  // Running totals, not normalized: 270° then right must turn on to 360°, not spin back to 0°.
  const [angles, setAngles] = useState<Record<number, number>>({});
  const { doc, loading, error, setError, open, close } = useOpenPdf({
    editable: true,
    onOpen: () => setAngles({}),
  });
  const { busy, run } = useJob(setError);

  const rotateOne = useCallback((index: number, delta: number) => {
    setAngles((prev) => ({ ...prev, [index]: (prev[index] ?? 0) + delta }));
  }, []);

  function rotateAllBy(delta: number) {
    if (!doc) return;
    setAngles((prev) =>
      Object.fromEntries(
        Array.from({ length: doc.pageCount }, (_, i) => [i, (prev[i] ?? 0) + delta]),
      ),
    );
  }

  const changed = Object.entries(angles).filter(([, angle]) => normalizeAngle(angle) !== 0);

  function handleApply() {
    if (!doc) return;
    const { file } = doc;
    const deltas = new Map(changed.map(([i, angle]) => [Number(i), normalizeAngle(angle)]));
    return run(async (signal) => {
      const bytes = await rotatePages(await rereadFile(file), deltas);
      signal.throwIfAborted();
      downloadBlob(bytes, addSuffix(file.name, '-rotated'));
    }, 'The pages could not be rotated. The PDF may be damaged.');
  }

  return (
    <ToolShell toolId="rotate">
      {!doc && (
        <FileDropzone
          accept="application/pdf"
          multiple={false}
          onFiles={open}
          label="Drop a PDF to rotate"
        />
      )}

      {loading && <LoadingLine>Opening PDF…</LoadingLine>}
      {error && <Notice tone="error">{error}</Notice>}

      {doc && (
        <>
          <Toolbar>
            <FileBar
              name={doc.file.name}
              detail={
                changed.length > 0
                  ? `${changed.length} of ${plural(doc.pageCount, 'page')} turned`
                  : plural(doc.pageCount, 'page')
              }
            >
              <Button variant="ghost" onClick={close} disabled={busy}>
                Choose another file
              </Button>
              <Button variant="secondary" onClick={() => rotateAllBy(-90)} disabled={busy}>
                <TurnLeftIcon /> All left
              </Button>
              <Button variant="secondary" onClick={() => rotateAllBy(90)} disabled={busy}>
                <TurnRightIcon /> All right
              </Button>
              <Button onClick={handleApply} busy={busy} disabled={busy || changed.length === 0}>
                Apply & download
              </Button>
            </FileBar>
          </Toolbar>

          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
            {Array.from({ length: doc.pageCount }, (_, i) => (
              <RotatePage
                key={i}
                pdf={doc.pdf}
                index={i}
                turned={angles[i] ?? 0}
                disabled={busy}
                onRotate={rotateOne}
              />
            ))}
          </ul>
        </>
      )}
    </ToolShell>
  );
}
