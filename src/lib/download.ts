/**
 * The ONLY way results leave the app: a local browser download. There is no
 * network here by design — see CLAUDE.md → "Privacy invariant".
 */
export function downloadBlob(data: Blob | Uint8Array, filename: string): void {
  const blob =
    data instanceof Blob ? data : new Blob([data as BlobPart], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    // Safari may ask before it starts reading the blob, so the URL has to outlive the click.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}

/** Append a suffix before the extension, e.g. addSuffix("a.pdf","-merged"). */
export function addSuffix(filename: string, suffix: string): string {
  const m = filename.match(/^(.*?)(\.[^./\\]+)?$/);
  const base = m?.[1] ?? filename;
  const ext = m?.[2] ?? '';
  return base + suffix + ext;
}
