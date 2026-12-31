export type ToolId =
  'merge' | 'split' | 'rotate' | 'compress' | 'ocr' | 'images-to-pdf' | 'pdf-to-png';

export interface ToolDef {
  id: ToolId;
  /** Route path under the hash router, e.g. "merge". */
  path: string;
  title: string;
  /** Short label for the navigation bar. */
  nav: string;
  /** Short one-liner for cards. */
  blurb: string;
}

/**
 * The single source of truth for the toolkit's features. The home page and
 * navigation derive from this list; the first three work on pages, the rest
 * change or convert a file. New tools are added here (see CLAUDE.md → "How to
 * add a new tool"). Icons live in components/ToolGlyph.tsx, keyed by id.
 */
export const TOOLS: ToolDef[] = [
  {
    id: 'merge',
    path: 'merge',
    title: 'Merge PDFs',
    nav: 'Merge',
    blurb: 'Combine files, then drag pages into order or delete them.',
  },
  {
    id: 'split',
    path: 'split',
    title: 'Split PDF',
    nav: 'Split',
    blurb: 'Pull page ranges out into one file or several.',
  },
  {
    id: 'rotate',
    path: 'rotate',
    title: 'Rotate pages',
    nav: 'Rotate',
    blurb: 'Turn one page or all of them in 90° steps.',
  },
  {
    id: 'compress',
    path: 'compress',
    title: 'Compress PDF',
    nav: 'Compress',
    blurb: 'Make scans and image-heavy files smaller.',
  },
  {
    id: 'ocr',
    path: 'ocr',
    title: 'Make searchable (OCR)',
    nav: 'OCR',
    blurb: 'Add selectable text to scanned pages.',
  },
  {
    id: 'images-to-pdf',
    path: 'images-to-pdf',
    title: 'Images to PDF',
    nav: 'Images to PDF',
    blurb: 'Put JPG and PNG images into one PDF.',
  },
  {
    id: 'pdf-to-png',
    path: 'pdf-to-png',
    title: 'PDF to PNG',
    nav: 'PDF to PNG',
    blurb: 'Save pages as PNG images.',
  },
];

export const getTool = (id: ToolId): ToolDef => TOOLS.find((t) => t.id === id)!;
