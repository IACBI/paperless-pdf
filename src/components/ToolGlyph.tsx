import type { ReactNode } from 'react';
import type { ToolId } from '../tools/registry';

const SHEET = 'fill-surface';
const TINTED = 'fill-accent-soft';

/** A landscape picture: frame, sun and hills, about 26 × 20 at the given origin. */
function Picture({ x, y }: { x: number; y: number }) {
  return (
    <>
      <rect x={x} y={y} width="26" height="20" rx="2.5" className={TINTED} />
      <circle cx={x + 7.5} cy={y + 6.5} r="2" fill="currentColor" stroke="none" />
      <path d={`M${x + 3} ${y + 16}l6-5.5 4.5 4 4.5-6 5.5 7.5`} fill="none" />
    </>
  );
}

// Groups named a/b/c are the moving parts; index.css defines what each one does.
const GLYPHS: Record<ToolId, ReactNode> = {
  merge: (
    <>
      <g className="a">
        <rect x="8" y="7" width="20" height="27" rx="2.5" className={SHEET} />
      </g>
      <g className="b">
        <rect x="20" y="13" width="20" height="27" rx="2.5" className={TINTED} />
        <path d="M25 21h10M25 27h10M25 33h6" />
      </g>
    </>
  ),
  split: (
    <>
      <g className="a">
        <path d="M12 21V8.5A2.5 2.5 0 0 1 14.5 6h19A2.5 2.5 0 0 1 36 8.5V21z" className={TINTED} />
        <path d="M18 13h12" />
      </g>
      <path d="M5 24.5h38" strokeDasharray="3 4" />
      <g className="b">
        <path
          d="M12 28h24v11.5a2.5 2.5 0 0 1-2.5 2.5h-19a2.5 2.5 0 0 1-2.5-2.5z"
          className={SHEET}
        />
        <path d="M18 35h12" />
      </g>
    </>
  ),
  rotate: (
    <>
      <g className="a">
        <rect x="16" y="13" width="16" height="22" rx="2.5" className={TINTED} />
        <path d="M21 20h6" />
      </g>
      <path d="M42 24a18 18 0 1 1-5.3-12.7" fill="none" />
      <path d="M37.5 4.5v7.5H30" fill="none" />
    </>
  ),
  compress: (
    <>
      <g className="b">
        <path d="M19 4.5l5 4.5 5-4.5" fill="none" />
      </g>
      <g className="a">
        <rect x="11" y="14" width="26" height="20" rx="2.5" className={TINTED} />
        <path d="M17 21h14M17 27h14" />
      </g>
      <g className="c">
        <path d="M19 43.5l5-4.5 5 4.5" fill="none" />
      </g>
    </>
  ),
  ocr: (
    <>
      <rect x="10" y="5" width="28" height="38" rx="2.5" className={SHEET} />
      <g className="b">
        <path d="M16 19h16M16 26h16M16 33h10" />
      </g>
      <g className="a">
        <path d="M6 12h36" strokeWidth="3" />
      </g>
    </>
  ),
  'images-to-pdf': (
    <>
      <rect x="20" y="6" width="22" height="32" rx="2.5" className={SHEET} />
      <g className="a">
        <Picture x={5} y={18} />
      </g>
    </>
  ),
  'pdf-to-png': (
    <>
      <rect x="7" y="5" width="22" height="32" rx="2.5" className={SHEET} />
      <path d="M12.5 12h11M12.5 17.5h7" />
      <g className="a">
        <Picture x={16} y={21} />
      </g>
    </>
  ),
};

interface ToolGlyphProps {
  id: ToolId;
  className?: string;
}

/** A tool's icon. It acts out the tool when the link or button around it is hovered or focused. */
export default function ToolGlyph({ id, className = 'h-12 w-12' }: ToolGlyphProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`glyph glyph-${id} overflow-visible text-accent ${className}`}
      aria-hidden="true"
    >
      {GLYPHS[id]}
    </svg>
  );
}
