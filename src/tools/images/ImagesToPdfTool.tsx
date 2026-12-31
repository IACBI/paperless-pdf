import { memo, useCallback, useEffect, useRef, useState } from 'react';
import FileDropzone from '../../components/FileDropzone';
import Button from '../../components/Button';
import LoadingLine from '../../components/LoadingLine';
import Notice from '../../components/Notice';
import { SortableGrid, SortableTile } from '../../components/SortableGrid';
import Toolbar from '../../components/Toolbar';
import ToolShell from '../../components/ToolShell';
import {
  detectFormat,
  imagesToPdf,
  inspectImage,
  type ImageFormat,
  type ImageInput,
  type PageLayout,
} from '../../lib/imagesToPdf';
import {
  UserFacingError,
  assertCumulativeInputSize,
  assertImageCount,
  assertImageSize,
  rereadFile,
} from '../../lib/limits';
import { downloadBlob } from '../../lib/download';
import { useJob } from '../useJob';

interface ImageItem {
  id: string;
  file: File;
  format: ImageFormat;
  url: string; // object URL for preview
}

interface SortableImageProps {
  item: ImageItem;
  position: number;
  onRemove: (id: string) => void;
}

const SortableImage = memo(function SortableImage({
  item,
  position,
  onRemove,
}: SortableImageProps) {
  const { name } = item.file;
  return (
    <SortableTile
      id={item.id}
      position={position}
      caption={name}
      handleLabel={name}
      aspect="aspect-square"
      removeLabel={`Remove ${name}`}
      onRemove={onRemove}
    >
      <img
        src={item.url}
        alt=""
        loading="lazy"
        decoding="async"
        className="page-image h-full w-full object-contain"
        draggable={false}
      />
    </SortableTile>
  );
});

export default function ImagesToPdfTool() {
  const [items, setItems] = useState<ImageItem[]>([]);
  // The same list for async code, which would otherwise see the items of an old render.
  const itemsRef = useRef<ImageItem[]>([]);
  const idCounter = useRef(0);
  // Bumped by reset and unmount, so files still being read are not added afterwards.
  const generation = useRef(0);
  // Drops are read one after another: the limits count what earlier drops added.
  const queue = useRef(Promise.resolve());

  const [layout, setLayout] = useState<PageLayout>('fit');
  const [pendingLoads, setPendingLoads] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useJob(setError);
  const loading = pendingLoads > 0;

  const update = useCallback((next: ImageItem[]) => {
    const kept = new Set(next);
    for (const item of itemsRef.current) {
      if (!kept.has(item)) URL.revokeObjectURL(item.url);
    }
    itemsRef.current = next;
    setItems(next);
  }, []);

  useEffect(
    () => () => {
      generation.current++;
      update([]);
    },
    [update],
  );

  async function addFiles(files: File[], isCurrent: () => boolean) {
    const accepted: { file: File; format: ImageFormat }[] = [];
    const failures: string[] = [];
    let totalBytes = itemsRef.current.reduce((sum, i) => sum + i.file.size, 0);
    for (const file of files) {
      try {
        // Refuse by declared size and count before reading the file into memory.
        assertImageSize(file.size);
        assertCumulativeInputSize(totalBytes, file.size);
        assertImageCount(itemsRef.current.length + accepted.length + 1);
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (!isCurrent()) return;
        const format = detectFormat(bytes);
        if (!format) throw new UserFacingError('Not a supported image. Use JPG or PNG.');
        // The preview decodes the whole image, so its pixel size is checked first.
        inspectImage(bytes, format);
        totalBytes += file.size;
        accepted.push({ file, format });
      } catch (e) {
        if (!isCurrent()) return;
        failures.push(
          `${file.name}: ${e instanceof UserFacingError ? e.message : 'Could not read this image.'}`,
        );
      }
    }
    if (failures.length > 0) setError(failures.join('\n'));
    update([
      ...itemsRef.current,
      ...accepted.map(({ file, format }) => ({
        id: `img-${idCounter.current++}`,
        file,
        format,
        url: URL.createObjectURL(file),
      })),
    ]);
  }

  function onFiles(files: File[]) {
    const current = generation.current;
    const isCurrent = () => generation.current === current;
    setError(null);
    setPendingLoads((n) => n + 1);
    queue.current = queue.current.then(async () => {
      if (!isCurrent()) return;
      await addFiles(files, isCurrent);
      // After reset the count was already zeroed, so a superseded call must not decrement it.
      if (isCurrent()) setPendingLoads((n) => n - 1);
    });
  }

  const removeItem = useCallback(
    (id: string) => update(itemsRef.current.filter((i) => i.id !== id)),
    [update],
  );

  function reset() {
    generation.current++;
    setPendingLoads(0);
    update([]);
    setError(null);
  }

  const handleConvert = () =>
    run(async (signal) => {
      const inputs: ImageInput[] = [];
      for (const { file, format } of items) {
        inputs.push({ bytes: await rereadFile(file), format, name: file.name });
      }
      const bytes = await imagesToPdf(inputs, { layout });
      signal.throwIfAborted();
      downloadBlob(bytes, 'images.pdf');
    }, 'The PDF could not be created. One of the images may be damaged.');

  return (
    <ToolShell toolId="images-to-pdf">
      <FileDropzone
        accept="image/jpeg,image/png"
        onFiles={onFiles}
        label={items.length > 0 ? 'Add more images' : 'Drop JPG or PNG images here'}
        hint={items.length > 0 ? 'drop them here or click to browse' : 'or click to browse'}
        compact={items.length > 0}
      />

      {loading && <LoadingLine>Reading images…</LoadingLine>}
      {error && <Notice tone="error">{error}</Notice>}

      {items.length > 0 && (
        <>
          <Toolbar>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-3 text-sm font-semibold">
                Page size
                <select
                  value={layout}
                  onChange={(e) => setLayout(e.target.value as PageLayout)}
                  disabled={busy}
                  className="field font-normal"
                >
                  <option value="fit">Same as each image</option>
                  <option value="a4">A4</option>
                  <option value="letter">Letter</option>
                </select>
              </label>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={reset} disabled={busy}>
                  Clear all
                </Button>
                <Button onClick={handleConvert} busy={busy} disabled={busy || loading}>
                  Create PDF
                </Button>
              </div>
            </div>
          </Toolbar>

          <SortableGrid items={items} nameOf={(i) => i.file.name} onReorder={update}>
            {(item, position) => (
              <SortableImage key={item.id} item={item} position={position} onRemove={removeItem} />
            )}
          </SortableGrid>
        </>
      )}
    </ToolShell>
  );
}
