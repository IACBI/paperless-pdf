import type { ReactNode } from 'react';
import { getTool, type ToolId } from '../tools/registry';
import ToolGlyph from './ToolGlyph';

interface ToolShellProps {
  toolId: ToolId;
  /** Tools with a short form instead of a page grid read better in a narrow column. */
  narrow?: boolean;
  children: ReactNode;
}

/** Consistent header (icon + title + blurb) for every tool page. */
export default function ToolShell({ toolId, narrow = false, children }: ToolShellProps) {
  const tool = getTool(toolId);
  return (
    <div className={narrow ? 'mx-auto max-w-3xl' : undefined}>
      <header className="mb-8 flex items-center gap-4">
        <ToolGlyph id={toolId} className="-ml-1.5 h-12 w-12 shrink-0 sm:h-14 sm:w-14" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{tool.title}</h1>
          <p className="mt-1 text-muted">{tool.blurb}</p>
        </div>
      </header>
      <div className="space-y-6">{children}</div>
    </div>
  );
}
