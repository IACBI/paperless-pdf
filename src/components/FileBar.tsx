import type { ReactNode } from 'react';

interface FileBarProps {
  name: string;
  /** Size or page count, shown after the name. */
  detail: string;
  children?: ReactNode;
}

/** The open file and what can be done with it. */
export default function FileBar({ name, detail, children }: FileBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="min-w-0 flex-1 basis-48">
        <p className="truncate font-semibold text-ink" title={name}>
          {name}
        </p>
        <p className="text-sm text-muted">{detail}</p>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
