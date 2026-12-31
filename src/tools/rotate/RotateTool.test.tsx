import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RotateTool from './RotateTool';
import { ResourceLimitError } from '../../lib/limits';

const { loadPdf, rotatePages, downloadBlob } = vi.hoisted(() => ({
  loadPdf: vi.fn<(bytes: Uint8Array) => Promise<unknown>>(),
  rotatePages: vi.fn<(bytes: Uint8Array, deltas: Map<number, number>) => Promise<Uint8Array>>(),
  downloadBlob: vi.fn(),
}));

vi.mock('../../lib/pdfjs', () => ({ loadPdf }));
vi.mock('../../lib/rotate', async (original) => ({
  ...(await original<typeof import('../../lib/rotate')>()),
  rotatePages,
}));
vi.mock('../../lib/download', () => ({ downloadBlob, addSuffix: (name: string) => name }));
vi.mock('../../components/PageThumbnail', () => ({ default: () => null }));

beforeEach(() => {
  loadPdf.mockReset();
  rotatePages.mockReset();
  downloadBlob.mockReset();
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => (resolve = res));
  return { promise, resolve };
}

function fakeDoc(numPages: number) {
  return { numPages, loadingTask: { destroy: vi.fn() } };
}

function pdfFile(name: string): File {
  const file = new File(['%PDF-1.4'], name, { type: 'application/pdf' });
  Object.defineProperty(file, 'arrayBuffer', { value: async () => new ArrayBuffer(8) });
  return file;
}

function drop(container: HTMLElement, file: File) {
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [file] } });
}

describe('RotateTool document lifecycle', () => {
  it('shows the error and keeps no document when loading fails', async () => {
    loadPdf.mockRejectedValue(new ResourceLimitError('The PDF has 5000 pages; the limit is 1000.'));

    const { container } = render(<RotateTool />);
    drop(container, pdfFile('big.pdf'));

    expect(await screen.findByRole('alert')).toHaveTextContent('5000 pages');
    expect(screen.getByText('Drop a PDF to rotate')).toBeInTheDocument();
  });

  it('releases a document that finishes loading after unmount', async () => {
    const load = deferred<unknown>();
    loadPdf.mockReturnValue(load.promise);
    const doc = fakeDoc(1);

    const { container, unmount } = render(<RotateTool />);
    drop(container, pdfFile('a.pdf'));
    await waitFor(() => expect(loadPdf).toHaveBeenCalled());

    unmount();
    await act(async () => load.resolve(doc));

    expect(doc.loadingTask.destroy).toHaveBeenCalledTimes(1);
  });

  it('keeps the document open for thumbnails and releases it on unmount', async () => {
    const doc = fakeDoc(3);
    loadPdf.mockResolvedValue(doc);

    const { container, unmount } = render(<RotateTool />);
    drop(container, pdfFile('a.pdf'));
    await screen.findByText('a.pdf');
    expect(doc.loadingTask.destroy).not.toHaveBeenCalled();

    unmount();
    expect(doc.loadingTask.destroy).toHaveBeenCalledTimes(1);
  });

  it('keeps only the latest of two overlapping loads and releases the stale one', async () => {
    const a = deferred<unknown>();
    const b = deferred<unknown>();
    loadPdf.mockImplementationOnce(() => a.promise).mockImplementationOnce(() => b.promise);
    const docA = fakeDoc(1);
    const docB = fakeDoc(1);

    const { container } = render(<RotateTool />);
    drop(container, pdfFile('a.pdf'));
    await waitFor(() => expect(loadPdf).toHaveBeenCalledTimes(1));
    drop(container, pdfFile('b.pdf'));
    await waitFor(() => expect(loadPdf).toHaveBeenCalledTimes(2));

    await act(async () => b.resolve(docB));
    await screen.findByText('b.pdf');

    await act(async () => a.resolve(docA));
    expect(docA.loadingTask.destroy).toHaveBeenCalledTimes(1);
    expect(docB.loadingTask.destroy).not.toHaveBeenCalled();
    expect(screen.getByText('b.pdf')).toBeInTheDocument();
    expect(screen.queryByText('a.pdf')).toBeNull();
    expect(screen.queryByText(/Opening PDF/)).toBeNull();
  });
});

describe('RotateTool angles', () => {
  async function openDoc(pages: number) {
    loadPdf.mockResolvedValue(fakeDoc(pages));
    rotatePages.mockResolvedValue(new Uint8Array());
    const { container } = render(<RotateTool />);
    drop(container, pdfFile('a.pdf'));
    await screen.findByText('a.pdf');
  }
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

  it('saves normalized angles and leaves unturned pages out', async () => {
    await openDoc(3);
    click('Rotate page 1 left');
    click('Rotate page 3 right');
    click('Rotate page 3 right');
    click('Apply & download');

    await waitFor(() => expect(downloadBlob).toHaveBeenCalled());
    expect(rotatePages.mock.calls[0][1]).toEqual(
      new Map([
        [0, 270],
        [2, 180],
      ]),
    );
  });

  it('counts a full turn as no change', async () => {
    await openDoc(1);
    for (let i = 0; i < 4; i++) click('Rotate page 1 right');
    expect(screen.getByRole('button', { name: 'Apply & download' })).toBeDisabled();
  });
});
