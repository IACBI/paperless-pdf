import Spinner from './Spinner';

/** Shown while a chosen file is being opened. */
export default function LoadingLine({ children }: { children: string }) {
  return (
    <p role="status" className="flex items-center gap-2.5 text-sm text-muted">
      <Spinner className="h-4 w-4 text-accent" />
      {children}
    </p>
  );
}
