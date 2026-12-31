import { useState } from 'react';
import FileDropzone from '../../components/FileDropzone';
import Button from '../../components/Button';
import FileBar from '../../components/FileBar';
import LoadingLine from '../../components/LoadingLine';
import Notice from '../../components/Notice';
import ProgressBar from '../../components/ProgressBar';
import ToolShell from '../../components/ToolShell';
import { rereadFile } from '../../lib/limits';
import { ocrToSearchablePdf, type OcrProgress } from '../../lib/ocr';
import { OCR_LANGUAGES } from '../../lib/ocrLanguages';
import { downloadBlob, addSuffix } from '../../lib/download';
import { plural } from '../../lib/format';
import { useJob } from '../useJob';
import { useOpenPdf } from '../useOpenPdf';

export default function OcrTool() {
  const [lang, setLang] = useState(OCR_LANGUAGES[0].code);
  const [progress, setProgress] = useState<OcrProgress | null>(null);
  const { doc, loading, error, setError, open, close } = useOpenPdf();
  const { busy, run } = useJob(setError);

  async function handleOcr() {
    if (!doc) return;
    const { file, pageCount } = doc;
    setProgress({ page: 1, total: pageCount, fraction: 0, stage: 'rendering' });
    await run(async (signal) => {
      const bytes = await ocrToSearchablePdf(await rereadFile(file), { lang }, setProgress, signal);
      signal.throwIfAborted();
      downloadBlob(bytes, addSuffix(file.name, '-searchable'));
    }, 'Text recognition failed on this PDF. It may be damaged.');
    setProgress(null);
  }

  return (
    <ToolShell toolId="ocr" narrow>
      {!doc && (
        <FileDropzone
          accept="application/pdf"
          multiple={false}
          onFiles={open}
          label="Drop a scanned PDF"
        />
      )}

      {loading && <LoadingLine>Opening PDF…</LoadingLine>}
      {error && <Notice tone="error">{error}</Notice>}

      {doc && (
        <div className="space-y-6 rounded-xl border border-line bg-surface p-4 sm:p-6">
          <FileBar name={doc.file.name} detail={plural(doc.pageCount, 'page')}>
            <Button variant="ghost" onClick={close} disabled={busy}>
              Choose another file
            </Button>
          </FileBar>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="ocr-lang" className="mb-2 block text-sm font-semibold">
                Document language
              </label>
              <select
                id="ocr-lang"
                value={lang}
                onChange={(e) => setLang(e.target.value)}
                disabled={busy}
                className="field min-w-44"
              >
                {OCR_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <Button onClick={handleOcr} busy={busy} disabled={busy}>
              Make searchable
            </Button>
          </div>

          {progress && (
            <ProgressBar
              label={`${progress.stage === 'rendering' ? 'Rendering' : 'Reading'} page ${progress.page} of ${progress.total}`}
              value={progress.fraction}
            />
          )}
        </div>
      )}

      <Notice tone="info">
        Text recognition runs on this device. Each page becomes an image with an invisible text
        layer on top, so this suits scans best. A PDF whose text you can already select does not
        need it.
      </Notice>
    </ToolShell>
  );
}
