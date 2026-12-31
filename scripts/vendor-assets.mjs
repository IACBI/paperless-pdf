// Vendors the engine assets that are loaded by URL into public/, so the app runs
// fully offline with zero third-party requests (the privacy invariant). Run via
// `npm run vendor` (also wired to postinstall).
//
// Copies:
//   - pdf.js character maps, fonts, decoders and colour profile -> public/pdfjs/*
//   - tesseract.js worker  -> public/tesseract/worker.min.js
//   - tesseract WASM core  -> public/tesseract/*
// Downloads:
//   - language traineddata -> public/tessdata/<lang>.traineddata.gz
//
// Add languages by extending LANGS below (see CLAUDE.md → "add an OCR language").

import { access, copyFile, cp, mkdir, readFile, rename, rm } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { createHash } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PDFJS_DIR = join(root, 'public', 'pdfjs');
const TESS_DIR = join(root, 'public', 'tesseract');
const DATA_DIR = join(root, 'public', 'tessdata');

// tessdata_fast (LSTM) keeps the download small (~1–2 MB/lang) while staying
// accurate. gzip:true is the tesseract.js default, so we keep the .gz files.
const TESSDATA_BASE = 'https://tessdata.projectnaptha.com/4.0.0_fast';
const LANGS = ['eng'];

// The download host is not otherwise authenticated, so these pinned digests are
// the trust anchor. Re-pin only after confirming the new file from the upstream
// tessdata_fast release. Values computed 2026-10-26 from the live file.
const TESSDATA_SHA256 = {
  eng: '18c1ac52b75e35d44735fb6c2a60acfaf23033524653200738e98f0243edb75b',
};

// tessdata_fast is LSTM only, so the legacy cores are not needed. Neither is the
// non-SIMD build: every browser that runs this pdf.js version has WASM SIMD. The
// .wasm.js file carries the binary inside it, so there is no separate .wasm.
const CORE_FILE = 'tesseract-core-simd-lstm.wasm.js';

const exists = (p) =>
  access(p)
    .then(() => true)
    .catch(() => false);

const sha256 = async (p) =>
  createHash('sha256')
    .update(await readFile(p))
    .digest('hex');

async function copyPdfjsAssets() {
  await rm(PDFJS_DIR, { recursive: true, force: true });
  for (const dir of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
    await cp(join(root, 'node_modules', 'pdfjs-dist', dir), join(PDFJS_DIR, dir), {
      recursive: true,
      // QuickJS runs scripts embedded in PDFs, which this app never does.
      filter: (path) => !basename(path).startsWith('quickjs'),
    });
  }
  console.log('✓ pdf.js character maps, fonts, image decoders and colour profile');
}

async function copyWorkerAndCore() {
  await rm(TESS_DIR, { recursive: true, force: true });
  await mkdir(TESS_DIR, { recursive: true });

  const worker = join(root, 'node_modules', 'tesseract.js', 'dist', 'worker.min.js');
  await copyFile(worker, join(TESS_DIR, 'worker.min.js'));
  console.log('✓ worker.min.js');

  // A missing core file fails the same way a bad traineddata digest does: the
  // throw reaches the top-level catch, which exits 1 in CI and warns locally.
  const core = join(root, 'node_modules', 'tesseract.js-core', CORE_FILE);
  if (!(await exists(core))) {
    throw new Error(`${CORE_FILE} not found in node_modules/tesseract.js-core`);
  }
  await copyFile(core, join(TESS_DIR, CORE_FILE));
  console.log(`✓ ${CORE_FILE}`);
}

async function downloadLangs() {
  await mkdir(DATA_DIR, { recursive: true });
  for (const lang of LANGS) {
    const expected = TESSDATA_SHA256[lang];
    if (!expected) throw new Error(`no pinned SHA-256 for ${lang}`);

    const dest = join(DATA_DIR, `${lang}.traineddata.gz`);
    if (await exists(dest)) {
      if ((await sha256(dest)) === expected) {
        console.log(`• ${lang}.traineddata.gz already present and verified, skipping`);
        continue;
      }
      // Removed before the download: if that fails, the next build must not ship this file.
      await rm(dest);
    }
    const url = `${TESSDATA_BASE}/${lang}.traineddata.gz`;
    process.stdout.write(`↓ downloading ${lang}.traineddata.gz … `);
    const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
    if (!res.ok || !res.body) {
      throw new Error(`failed (${res.status}) from ${url}`);
    }
    // Write to a temp file and rename only after the digest matches, so a bad
    // or partial download never replaces a good file in public/tessdata/.
    const tmp = `${dest}.download`;
    try {
      await pipeline(Readable.fromWeb(res.body), createWriteStream(tmp));
      const actual = await sha256(tmp);
      if (actual !== expected) {
        throw new Error(
          `SHA-256 mismatch for ${lang}.traineddata.gz (expected ${expected}, got ${actual})`,
        );
      }
      await rename(tmp, dest);
    } finally {
      await rm(tmp, { force: true });
    }
    console.log('done, SHA-256 verified');
  }
}

try {
  await copyPdfjsAssets();
  await copyWorkerAndCore();
  await downloadLangs();
  console.log('\nEngine assets vendored into public/. The app will run fully offline.');
} catch (err) {
  console.error('\n⚠  Could not vendor all engine assets:', err.message);
  console.error(
    'The app still builds, but OCR will not work until the assets are present.\n' +
      'Fix the cause above (network access for language data, `npm ci` for\n' +
      'the packages), then re-run `npm run vendor`.',
  );
  // In CI, a missing or unverified asset must fail the job rather than ship
  // a build without OCR data. Locally, OCR is optional, so don't block installs.
  if (process.env.CI) {
    process.exit(1);
  }
  process.exit(0);
}
