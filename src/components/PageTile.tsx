import type { ReactNode, Ref, CSSProperties } from 'react';

interface PageTileProps {
  /** The preview, or a drag handle wrapping it. */
  preview: ReactNode;
  caption: ReactNode;
  actions?: ReactNode;
  /** Lifted off the grid while it is dragged. */
  lifted?: boolean;
  innerRef?: Ref<HTMLLIElement>;
  style?: CSSProperties;
}

/** One page or image in a grid: preview on top, caption and actions below. */
export default function PageTile({
  preview,
  caption,
  actions,
  lifted = false,
  innerRef,
  style,
}: PageTileProps) {
  return (
    <li
      ref={innerRef}
      style={style}
      className={[
        'relative flex flex-col overflow-hidden rounded-lg border bg-surface transition-[border-color,box-shadow] duration-200',
        lifted ? 'z-10 border-accent shadow-lift' : 'border-line shadow-sheet',
      ].join(' ')}
    >
      {preview}
      <div className="flex min-h-11 items-center justify-between gap-1 border-t border-line py-1 pl-3 pr-1 text-sm text-muted">
        {caption}
        {actions && <span className="flex">{actions}</span>}
      </div>
    </li>
  );
}
