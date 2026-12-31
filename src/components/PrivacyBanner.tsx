import { ShieldIcon } from './icons';

/**
 * The privacy notice. This is intentionally always visible (not dismissible)
 * because the "your files never leave this device" guarantee is the core
 * promise of the app. See CLAUDE.md → "Privacy invariant".
 */
export default function PrivacyBanner() {
  return (
    <div
      role="note"
      className="flex items-center justify-center gap-2 bg-accent-soft px-4 py-2 text-sm font-medium text-accent-ink"
    >
      <ShieldIcon className="h-4.5 w-4.5" />
      <span>
        Your files never leave this device.
        <span className="hidden sm:inline"> All the work happens in your browser.</span>
      </span>
    </div>
  );
}
