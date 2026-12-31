import { useEffect, useRef, useState } from 'react';
import { loadPdf, type PDFDocumentProxy } from '../lib/pdfjs';
import { readPdfFile, userMessage } from '../lib/limits';
import { isPdf } from '../lib/format';

export interface OpenPdf {
  file: File;
  pageCount: number;
  pdf: PDFDocumentProxy;
}

interface Options {
  /** Refuse protected PDFs up front, for tools that edit the file with pdf-lib. */
  editable?: boolean;
  /** Set up the tool for a file that has just opened. */
  onOpen?: (pageCount: number) => void;
}

/**
 * The one open file of a single-file tool. The pdf.js document stays open for
 * thumbnails and is destroyed when the file is closed or the tool is left.
 */
export function useOpenPdf({ editable = false, onOpen }: Options = {}) {
  const [doc, setDoc] = useState<OpenPdf | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pdfRef = useRef<PDFDocumentProxy | null>(null);
  // A load that finishes after unmount, or after a newer one started, must
  // destroy its own document instead of adopting it.
  const disposed = useRef(false);
  const generation = useRef(0);

  function release() {
    pdfRef.current?.loadingTask.destroy();
    pdfRef.current = null;
  }

  useEffect(() => {
    // StrictMode runs effects twice in development, so the flag is re-armed here.
    disposed.current = false;
    return () => {
      disposed.current = true;
      release();
    };
  }, []);

  function close() {
    generation.current++;
    release();
    setDoc(null);
    setLoading(false);
    setError(null);
  }

  async function open(files: File[]) {
    const file = files.find(isPdf);
    if (!file) {
      setError('Please choose a PDF file.');
      return;
    }
    close();
    const current = generation.current;
    const isCurrent = () => !disposed.current && generation.current === current;
    setLoading(true);
    try {
      const bytes = await readPdfFile(file);
      if (!isCurrent()) return;
      const pdf = await loadPdf(bytes, { editable });
      if (!isCurrent()) {
        pdf.loadingTask.destroy();
        return;
      }
      pdfRef.current = pdf;
      setDoc({ file, pageCount: pdf.numPages, pdf });
      setError(null);
      onOpen?.(pdf.numPages);
    } catch (e) {
      if (isCurrent()) {
        setError(userMessage(e, 'Could not open that PDF. Is it valid and unencrypted?'));
      }
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }

  return { doc, loading, error, setError, open, close };
}
