import type { ReactNode } from 'react';

/** Keeps a page grid's actions in reach: it sticks to the top while the grid scrolls. */
export default function Toolbar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky top-0 z-20 -mx-4 border-b border-line bg-canvas px-4 py-3 sm:mx-0 sm:px-0">
      {children}
    </div>
  );
}
