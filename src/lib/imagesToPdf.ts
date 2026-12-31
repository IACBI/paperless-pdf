import {
  PDFDocument,
  concatTransformationMatrix,
  popGraphicsState,
  pushGraphicsState,
  type PDFImage,
  type PDFPage,
} from 'pdf-lib';
import {
  UserFacingError,
  assertCumulativeInputSize,
  assertImageCount,
  assertImagePixels,
  assertImageSize,
} from './limits';

export type ImageFormat = 'jpg' | 'png';

export interface ImageInput {
  bytes: Uint8Array;
  format: ImageFormat;
  /** Original filename, used only for error messages. */
  name?: string;
}

export type PageLayout = 'fit' | 'a4' | 'letter';

/** Page sizes in PDF points (1/72"). */
const PAGE_SIZES: Record<Exclude<PageLayout, 'fit'>, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
};

export interface ImagesToPdfOptions {
  /** "fit": each page matches its image. Otherwise images fit within a fixed page. */
  layout?: PageLayout;
  /** Margin in points for fixed page sizes. */
  margin?: number;
}

/** Detect jpg/png from the file's magic bytes; returns null if unsupported. */
export function detectFormat(bytes: Uint8Array): ImageFormat | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'jpg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'png';
  }
  return null;
}

/**
 * Width/height from a PNG's IHDR chunk, or null if the header is malformed.
 * Read before embedding because pdf-lib's embedPng decodes the full bitmap.
 */
export function pngDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.byteLength < 24) return null;
  const isIhdr =
    bytes[12] === 0x49 && bytes[13] === 0x48 && bytes[14] === 0x44 && bytes[15] === 0x52;
  if (!isIhdr) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

/** Animated PNGs carry an acTL chunk, which always comes before the image data. */
function isAnimatedPng(bytes: Uint8Array): boolean {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let at = 8; at + 8 <= bytes.byteLength; at += 12 + view.getUint32(at)) {
    const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    if (type === 'acTL') return true;
    if (type === 'IDAT') return false;
  }
  return false;
}

export interface JpegHeader {
  width: number;
  height: number;
  /** EXIF orientation, 1 to 8. 1 means the pixels are stored upright. */
  orientation: number;
  /** Byte range of the EXIF segment that set the orientation. */
  exif?: [start: number, end: number];
}

/** Size and orientation from a JPEG's header, or null if it has no frame header. */
export function readJpegHeader(bytes: Uint8Array): JpegHeader | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let orientation = 1;
  let exif: JpegHeader['exif'];
  let at = 2;
  while (at + 4 <= bytes.byteLength && bytes[at] === 0xff) {
    const marker = bytes[at + 1];
    // Padding: a marker may be preceded by any number of 0xFF bytes.
    if (marker === 0xff) {
      at++;
      continue;
    }
    const length = view.getUint16(at + 2);
    // SOF0 to SOF15, without DHT (C4), JPG (C8) and DAC (CC), which share the range.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      if (at + 9 > bytes.byteLength) return null;
      return {
        width: view.getUint16(at + 7),
        height: view.getUint16(at + 5),
        orientation,
        ...(exif && { exif }),
      };
    }
    if (marker === 0xda || length < 2) return null;
    if (marker === 0xe1) {
      const found = exifOrientation(bytes.subarray(at + 4, at + 2 + length));
      if (found) {
        orientation = found;
        exif = [at, at + 2 + length];
      }
    }
    at += 2 + length;
  }
  return null;
}

/** The Orientation tag from the first image directory of an EXIF segment. */
function exifOrientation(segment: Uint8Array): number | null {
  // "Exif\0\0", then a TIFF header: byte order, 42, offset of the first directory.
  if (segment.byteLength < 14 || String.fromCharCode(...segment.subarray(0, 4)) !== 'Exif') {
    return null;
  }
  const tiff = new DataView(segment.buffer, segment.byteOffset + 6, segment.byteLength - 6);
  const little = tiff.getUint16(0) === 0x4949;
  const directory = tiff.getUint32(4, little);
  if (directory + 2 > tiff.byteLength) return null;
  const count = tiff.getUint16(directory, little);
  for (let i = 0; i < count; i++) {
    const entry = directory + 2 + i * 12;
    if (entry + 12 > tiff.byteLength) return null;
    if (tiff.getUint16(entry, little) !== 0x0112) continue;
    const value = tiff.getUint16(entry + 8, little);
    return value >= 1 && value <= 8 ? value : null;
  }
  return null;
}

function without(bytes: Uint8Array, [start, end]: [number, number]): Uint8Array {
  const out = new Uint8Array(bytes.byteLength - (end - start));
  out.set(bytes.subarray(0, start));
  out.set(bytes.subarray(end), start);
  return out;
}

/**
 * Check an image from its header alone, before anything decodes its pixels: a
 * few bytes can declare a bitmap of several gigabytes. Returns the orientation
 * to draw it with, and where the EXIF data that says so is.
 */
export function inspectImage(
  bytes: Uint8Array,
  format: ImageFormat,
): Pick<JpegHeader, 'orientation' | 'exif'> {
  assertImageSize(bytes.byteLength);
  const header: (Partial<JpegHeader> & { width: number; height: number }) | null =
    format === 'png' ? pngDimensions(bytes) : readJpegHeader(bytes);
  if (!header) throw new UserFacingError('This image is damaged and cannot be read.');
  assertImagePixels(header.width, header.height);
  // pdf-lib refuses these only after it has decoded every frame.
  if (format === 'png' && isAnimatedPng(bytes)) {
    throw new UserFacingError('Animated PNGs are not supported.');
  }
  return { orientation: header.orientation ?? 1, exif: header.exif };
}

/**
 * Where each EXIF orientation puts the stored image: [a, b, c, d, e, f] of a
 * matrix from the unit square onto itself. 5 to 8 swap width and height.
 */
const ORIENTATIONS: Record<number, [number, number, number, number, number, number]> = {
  1: [1, 0, 0, 1, 0, 0],
  2: [-1, 0, 0, 1, 1, 0],
  3: [-1, 0, 0, -1, 1, 1],
  4: [1, 0, 0, -1, 0, 1],
  5: [0, -1, -1, 0, 1, 1],
  6: [0, -1, 1, 0, 0, 1],
  7: [0, 1, 1, 0, 0, 0],
  8: [0, 1, -1, 0, 1, 0],
};

/** Draw an image upright into a box. PDF viewers ignore EXIF, so it is applied here. */
function drawUpright(
  page: PDFPage,
  image: PDFImage,
  orientation: number,
  box: { x: number; y: number; width: number; height: number },
) {
  const [a, b, c, d, e, f] = ORIENTATIONS[orientation];
  const { x, y, width, height } = box;
  page.pushOperators(
    pushGraphicsState(),
    concatTransformationMatrix(
      a * width,
      b * height,
      c * width,
      d * height,
      e * width + x,
      f * height + y,
    ),
  );
  page.drawImage(image, { x: 0, y: 0, width: 1, height: 1 });
  page.pushOperators(popGraphicsState());
}

/**
 * Build a PDF from a list of JPG/PNG images, one image per page. Pure; runs
 * entirely in-browser via pdf-lib.
 */
export async function imagesToPdf(
  images: ImageInput[],
  options: ImagesToPdfOptions = {},
): Promise<Uint8Array> {
  if (images.length === 0) throw new Error('imagesToPdf: no images provided');
  assertImageCount(images.length);
  const { layout = 'fit', margin = 36 } = options;

  const doc = await PDFDocument.create();
  let totalBytes = 0;

  for (const img of images) {
    assertCumulativeInputSize(totalBytes, img.bytes.byteLength);
    totalBytes += img.bytes.byteLength;
    const { orientation, exif } = inspectImage(img.bytes, img.format);
    // The page carries the rotation from here on. Some viewers would read the tag
    // as well and turn the photo twice.
    const jpeg = exif ? without(img.bytes, exif) : img.bytes;

    let embedded: PDFImage;
    try {
      embedded = img.format === 'jpg' ? await doc.embedJpg(jpeg) : await doc.embedPng(img.bytes);
    } catch {
      throw new UserFacingError(`Could not embed image${img.name ? ` "${img.name}"` : ''}.`);
    }

    const [width, height] =
      orientation >= 5 ? [embedded.height, embedded.width] : [embedded.width, embedded.height];
    if (layout === 'fit') {
      drawUpright(doc.addPage([width, height]), embedded, orientation, {
        x: 0,
        y: 0,
        width,
        height,
      });
    } else {
      const [pw, ph] = PAGE_SIZES[layout];
      const scale = Math.min((pw - margin * 2) / width, (ph - margin * 2) / height, 1);
      const w = width * scale;
      const h = height * scale;
      drawUpright(doc.addPage([pw, ph]), embedded, orientation, {
        x: (pw - w) / 2,
        y: (ph - h) / 2,
        width: w,
        height: h,
      });
    }
  }

  return doc.save();
}
