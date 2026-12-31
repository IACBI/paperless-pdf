import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { TOOLS } from '../tools/registry';
import ErrorBoundary from './ErrorBoundary';
import { LogoMark } from './icons';
import PrivacyBanner from './PrivacyBanner';
import ThemePicker from './ThemePicker';

/**
 * A file dropped outside a drop zone would make the browser open it in place of
 * the app, losing the work in progress. Zones call preventDefault themselves.
 */
function useIgnoreStrayDrops() {
  useEffect(() => {
    function ignore(e: DragEvent) {
      if (e.defaultPrevented || !e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'none';
    }
    window.addEventListener('dragover', ignore);
    window.addEventListener('drop', ignore);
    return () => {
      window.removeEventListener('dragover', ignore);
      window.removeEventListener('drop', ignore);
    };
  }, []);
}

const HOME_TITLE = document.title;

/**
 * A client-side navigation changes neither the tab title nor the focus, so
 * screen readers would stay silent and keyboard users stay on the old link.
 */
function useAnnounceRoute(pathname: string) {
  const previous = useRef(pathname);
  useEffect(() => {
    const tool = TOOLS.find((t) => `/${t.path}` === pathname);
    document.title = tool ? `${tool.title} | paperless-pdf` : HOME_TITLE;
    if (previous.current === pathname) return;
    previous.current = pathname;
    document.getElementById('main')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [pathname]);
}

export default function Layout() {
  const { pathname } = useLocation();
  const nav = useRef<HTMLElement>(null);
  useIgnoreStrayDrops();
  useAnnounceRoute(pathname);

  // On narrow screens the nav scrolls sideways; keep the current tool in view.
  useEffect(() => {
    const strip = nav.current;
    const active = strip?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!strip || !active) return;
    strip.scrollLeft = active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2;
  }, [pathname]);

  return (
    <div className="flex min-h-full flex-col">
      <a
        href="#main"
        onClick={(e) => {
          // The hash belongs to the router, so move focus here instead of navigating.
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-on-accent"
      >
        Skip to content
      </a>
      <PrivacyBanner />

      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 lg:flex-nowrap">
          <Link
            to="/"
            className="flex min-h-14 items-center gap-2.5 rounded-md text-lg font-bold tracking-tight text-ink"
          >
            <LogoMark className="h-7 w-7" />
            paperless-pdf
          </Link>

          <nav
            ref={nav}
            aria-label="Tools"
            className="scroll-strip relative order-last -mx-4 w-[calc(100%+2rem)] px-4 pb-2 pt-1 lg:order-none lg:mx-0 lg:w-auto lg:flex-1 lg:px-0 lg:py-2"
          >
            <ul className="flex w-max gap-1">
              {TOOLS.map((t) => (
                <li key={t.id}>
                  <NavLink
                    to={`/${t.path}`}
                    className={({ isActive }) =>
                      [
                        'flex min-h-10 items-center whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors duration-150 focus-visible:-outline-offset-2',
                        isActive
                          ? 'bg-accent-soft text-accent-ink'
                          : 'text-muted hover:bg-raised hover:text-ink',
                      ].join(' ')
                    }
                  >
                    {t.nav}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <ThemePicker />
        </div>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 outline-none sm:py-12"
      >
        <div key={pathname} className="animate-appear">
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </div>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-x-6 gap-y-2 px-4 py-6 text-sm text-muted">
          <p>No uploads, no accounts, no tracking. Works offline after the first visit.</p>
          <a
            className="link"
            href="https://github.com/IACBI/paperless-pdf"
            target="_blank"
            rel="noreferrer"
          >
            Source code on GitHub
          </a>
        </div>
      </footer>
    </div>
  );
}
