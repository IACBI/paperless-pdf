interface ProgressBarProps {
  /** What is happening now, e.g. "Rendering page 2 of 7". */
  label: string;
  /** Completion from 0 to 1. */
  value: number;
}

export default function ProgressBar({ label, value }: ProgressBarProps) {
  const pct = Math.round(Math.min(Math.max(value, 0), 1) * 100);
  return (
    <div className="animate-appear">
      <div className="mb-2 flex justify-between gap-4 text-sm text-muted">
        <span>{label}</span>
        <span className="tabular-nums">{pct}%</span>
      </div>
      <div
        role="progressbar"
        aria-label="Progress"
        aria-valuetext={`${label}, ${pct}%`}
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 overflow-hidden rounded-full bg-line"
      >
        {/* Scaled rather than resized, so progress never triggers layout. */}
        <div
          className="h-full origin-left bg-accent transition-transform duration-300 ease-out"
          style={{ transform: `scaleX(${pct / 100})` }}
        />
      </div>
    </div>
  );
}
