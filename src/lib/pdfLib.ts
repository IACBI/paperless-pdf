import { EncryptedPDFError, PDFDocument } from 'pdf-lib';
import {
  RESTRICTED_PDF_MESSAGE,
  UserFacingError,
  assertInputSize,
  assertPageCount,
} from './limits';

/**
 * Load a PDF for editing with pdf-lib. Every edit path goes through here, so
 * the size and page limits always apply. pdf-lib cannot decrypt, and its
 * `ignoreEncryption` option writes broken files, so protected PDFs are refused.
 */
export async function loadForEditing(bytes: Uint8Array): Promise<PDFDocument> {
  assertInputSize(bytes.byteLength);
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes);
  } catch (e) {
    if (e instanceof EncryptedPDFError) throw new UserFacingError(RESTRICTED_PDF_MESSAGE);
    throw e;
  }
  assertPageCount(doc.getPageCount());
  return doc;
}
