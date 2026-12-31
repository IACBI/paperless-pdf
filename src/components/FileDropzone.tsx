import { useId, useState, type DragEvent } from 'react';
import { PlusIcon } from './icons';

interface FileDropzoneProps {
  /** Called with the chosen files. A drop is not filtered by `accept`, so callers check types. */
  onFiles: (files: File[]) => void;
  /** Accept attribute, e.g. "application/pdf" or "image/*". */
  accept?: string;
  multiple?: boolean;
  label: string;
  hint?: string;
  /** A single row for adding more files once some are open. */
  compact?: boolean;
}

/** Accessible drag-and-drop + click-to-browse file input. */
export default function FileDropzone({
  onFiles,
  accept,
  multiple = true,
  label,
  hint = 'or click to browse',
  compact = false,
}: FileDropzoneProps) {
  const [dragging, setDragging] = useState(false);
  const id = useId();

  function handleFiles(list: FileList | null) {
    if (!list || list.length === 0) return;
    onFiles(Array.from(list));
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer.files);
  }

  function onDragLeave(e: DragEvent) {
    // Crossing onto a child also fires dragleave; only leaving the zone counts.
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
  }

  return (
    <div
      data-dragging={dragging}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={[
        'dropzone rounded-2xl border-2 border-dashed transition-colors duration-200',
        'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent',
        dragging
          ? 'border-accent bg-accent-soft'
          : 'border-line-strong bg-surface hover:border-accent',
      ].join(' ')}
    >
      <label
        htmlFor={id}
        className={[
          'flex cursor-pointer items-center justify-center text-center',
          compact
            ? 'min-h-14 flex-wrap gap-x-3 px-4 py-2'
            : 'min-h-64 flex-col gap-1 px-6 py-10 sm:min-h-72',
        ].join(' ')}
      >
        {compact ? (
          <PlusIcon className="h-5 w-5 text-accent" />
        ) : (
          <svg
            viewBox="0 0 64 64"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="mb-3 h-16 w-16 overflow-visible text-accent"
            aria-hidden="true"
          >
            <g className="tray-arrow">
              <path
                d="M22 6h14l8 8v22a3 3 0 0 1-3 3H22a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z"
                className="fill-surface"
              />
              <path d="M36 6v8h8" />
              <path d="M31.5 18v12M26.5 25.5l5 5 5-5" />
            </g>
            <path
              d="M8 40h12l4 7h16l4-7h12v12a5 5 0 0 1-5 5H13a5 5 0 0 1-5-5z"
              className="fill-accent-soft"
            />
          </svg>
        )}
        <span className={compact ? 'font-semibold' : 'text-lg font-semibold'}>{label}</span>
        <span className="text-sm text-muted">{hint}</span>
      </label>
      <input
        id={id}
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = ''; // allow re-selecting the same file
        }}
      />
    </div>
  );
}
