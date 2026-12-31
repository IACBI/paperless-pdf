import type { CSSProperties } from 'react';
import type { PDFDocumentProxy } from '../lib/pdfjs';
import { usePageThumbnail } from './usePageThumbnail';

interface PageThumbnailProps {
  doc: PDFDocumentProxy;
  /** 1-based page number within `doc`. */
  pageNumber: number;
  /** pdf.js scale; 1 is about 72 dpi. */
  scale: number;
  className?: string;
  style?: CSSProperties;
}

/**
 * A lazily rendered page preview. Decorative: the surrounding control carries
 * the accessible name, so the image has an empty alt.
 */
export default function PageThumbnail({
  doc,
  pageNumber,
  scale,
  className,
  style,
}: PageThumbnailProps) {
  const { ref, url, waiting } = usePageThumbnail(doc, pageNumber, scale);
  return (
    <div ref={ref} className={className} style={style}>
      {url ? (
        <img
          src={url}
          alt=""
          className="page-image h-full w-full animate-appear object-contain"
          draggable={false}
        />
      ) : (
        <div
          aria-hidden="true"
          className={`h-full w-full bg-line ${waiting ? 'animate-waiting' : ''}`}
        />
      )}
    </div>
  );
}
