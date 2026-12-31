import type { ReactNode } from 'react';

function icon(children: ReactNode) {
  return function Icon({ className = 'h-5 w-5' }: { className?: string }) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`shrink-0 ${className}`}
        aria-hidden="true"
      >
        {children}
      </svg>
    );
  };
}

export const ShieldIcon = icon(
  <>
    <path d="M12 3l7 3v5.5c0 4.5-3 7.5-7 9.5-4-2-7-5-7-9.5V6l7-3z" />
    <path d="M9 12l2.2 2.2L15.2 10" />
  </>,
);
export const TrashIcon = icon(
  <path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 12.5h9.4L17.5 7M10 11v5M14 11v5" />,
);
export const TurnLeftIcon = icon(
  <>
    <path d="M4.5 5v5h5" />
    <path d="M4.9 10A8 8 0 1 1 4 14" />
  </>,
);
export const TurnRightIcon = icon(
  <>
    <path d="M19.5 5v5h-5" />
    <path d="M19.1 10A8 8 0 1 0 20 14" />
  </>,
);
export const PlusIcon = icon(<path d="M12 5v14M5 12h14" />);
export const CheckIcon = icon(<path d="M5 12.5l4.5 4.5L19 7.5" />);
export const ChevronIcon = icon(<path d="M7 10l5 5 5-5" />);
export const InfoIcon = icon(
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 11v5M12 8v.01" />
  </>,
);
export const AlertIcon = icon(
  <>
    <path d="M12 4l9 15.5H3L12 4z" />
    <path d="M12 10v4M12 16.7v.01" />
  </>,
);

/** The app mark: a folded sheet with a tick. */
export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={`shrink-0 ${className}`} aria-hidden="true">
      <path
        d="M7 3h12l7 7v16a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z"
        className="fill-accent"
      />
      <path d="M19 3v5a2 2 0 0 0 2 2h5z" className="fill-accent-soft" />
      <path
        d="M10 18.5l3.5 3.5 6.5-7"
        fill="none"
        className="stroke-on-accent"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
