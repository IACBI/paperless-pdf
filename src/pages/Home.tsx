import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { TOOLS } from '../tools/registry';
import ToolGlyph from '../components/ToolGlyph';

const from = (transform: string) => ({ '--from': transform }) as CSSProperties;

/** Loose sheets settle into a stack inside a laptop: the files stay on the device. */
function DeviceIllustration() {
  return (
    <svg
      viewBox="0 0 320 208"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="hidden w-80 shrink-0 text-accent md:block"
      aria-hidden="true"
    >
      <rect x="36" y="8" width="248" height="164" rx="12" className="fill-surface" />
      <path d="M12 184h296l-7 11a8 8 0 0 1-7 4H26a8 8 0 0 1-7-4z" className="fill-accent-soft" />
      <g className="settle" style={from('translate(-62px, 6px) rotate(-16deg)')}>
        <rect x="118" y="38" width="74" height="98" rx="5" className="fill-surface" />
      </g>
      <g className="settle" style={from('translate(58px, 4px) rotate(14deg)')}>
        <rect x="124" y="44" width="74" height="98" rx="5" className="fill-surface" />
      </g>
      <g className="settle" style={from('translate(0, -8px) rotate(-3deg)')}>
        <rect x="130" y="50" width="74" height="98" rx="5" className="fill-accent-soft" />
        <path d="M144 70h30M144 86h46M144 100h46M144 114h28" />
      </g>
    </svg>
  );
}

export default function Home() {
  return (
    <div className="space-y-10 sm:space-y-12">
      <section className="flex items-center justify-between gap-12">
        <div className="max-w-xl">
          <h1 className="text-balance text-3xl font-bold leading-tight tracking-tight sm:text-[2.75rem] sm:leading-[1.1]">
            Private PDF tools that run entirely in your browser
          </h1>
          <p className="mt-4 text-pretty text-lg leading-relaxed text-muted">
            Open a file, change it, save it. Everything happens on this device, so there is nothing
            to upload and nothing to sign up for.
          </p>
        </div>
        <DeviceIllustration />
      </section>

      {/* Three page tools fill the first row, four file tools the second. */}
      <section aria-label="Tools" className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-12">
        {TOOLS.map((tool, i) => (
          <Link
            key={tool.id}
            to={`/${tool.path}`}
            className={[
              'flex items-center gap-4 rounded-xl border border-line bg-surface p-4 transition-colors duration-200 hover:border-accent sm:flex-col sm:items-start sm:p-5',
              i === 0 ? 'sm:col-span-2' : '',
              i < 3 ? 'lg:col-span-4' : 'lg:col-span-3',
            ].join(' ')}
          >
            <ToolGlyph id={tool.id} className="h-11 w-11 shrink-0 sm:-ml-1.5 sm:h-14 sm:w-14" />
            <div>
              <h2 className="text-lg font-semibold leading-snug">{tool.title}</h2>
              <p className="mt-1 text-pretty text-[0.9375rem] leading-normal text-muted">
                {tool.blurb}
              </p>
            </div>
          </Link>
        ))}
      </section>
    </div>
  );
}
