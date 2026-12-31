import { memo } from 'react';
import PageThumbnail from '../../components/PageThumbnail';
import { SortableTile } from '../../components/SortableGrid';
import type { PDFDocumentProxy } from '../../lib/pdfjs';

/** An opened PDF. It is released once none of its pages are left in the grid. */
export interface Source {
  /**
   * The File, not its bytes. pdf.js keeps its own copy of each document for the
   * session; the raw bytes are re-read only when the user merges.
   */
  file: File;
  /** Kept open so thumbnails can render as tiles scroll into view. */
  doc: PDFDocumentProxy;
}

export interface MergePage {
  /** Stable unique id for dnd. */
  id: string;
  source: Source;
  pageIndex: number;
}

interface SortablePageProps {
  page: MergePage;
  position: number;
  onDelete: (id: string) => void;
}

export default memo(function SortablePage({ page, position, onDelete }: SortablePageProps) {
  const { name } = page.source.file;
  return (
    <SortableTile
      id={page.id}
      position={position}
      caption={name}
      handleLabel={`Page ${position} from ${name}`}
      aspect="aspect-[3/4]"
      removeLabel={`Delete page ${position} from ${name}`}
      onRemove={onDelete}
    >
      <PageThumbnail
        doc={page.source.doc}
        pageNumber={page.pageIndex + 1}
        scale={0.4}
        className="h-full w-full"
      />
    </SortableTile>
  );
});
