import { useEffect, useState } from 'react';
import { Keyboard, Library, Search, X } from 'lucide-react';
import { Equalizer } from '@/components/equalizer';
import { LangToggle } from '@/components/lang-toggle';
import { IconButton } from '@/components/transport';
import { useLang } from '@/i18n';
import { usePlayer } from '@/lib/player';
import { routeHref, type Route } from '@/lib/route';
import { cn } from '@/lib/utils';

/** Id of the search input (the `/` shortcut focuses it). */
export const SEARCH_INPUT_ID = 'site-search';

const ICON_LINK =
  'press tip-host tip-down relative grid h-11 w-11 shrink-0 place-items-center rounded-full text-[var(--muted-foreground)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)] aria-[current=page]:text-[var(--foreground)]';

/**
 * Sticky top bar (spec 3, D4): 44px under 1024px, 56px from 1024px. It replaces the sidebar and the
 * phone tab bar: brand mark = Home, search, Library, shortcuts help (fine pointers), language.
 *
 * Search: from 768px the field is always here (max 480px). Under 768px a 44px search button goes to
 * `#/search`, and on that route the field takes the bar (the Library link steps aside for it); the
 * shell focuses it on arrival. Typing opens / updates `#/search?q=` without stacking history entries.
 *
 * Glass on `full` only (D32); solid on `lite` and `static` (styles.css `.topbar`).
 */
export function TopBar({
  route,
  navigate,
  onOpenShortcuts,
}: {
  route: Route;
  navigate: (route: Route, options?: { replace?: boolean }) => void;
  onOpenShortcuts: () => void;
}) {
  const { t } = useLang();
  const { playing } = usePlayer();
  const onSearch = route.name === 'search';
  const routeQuery = onSearch ? route.q : '';
  const [value, setValue] = useState(routeQuery);

  // Back / forward / links change the query: follow it.
  useEffect(() => setValue(routeQuery), [routeQuery]);

  const update = (q: string) => {
    setValue(q);
    navigate({ name: 'search', q }, { replace: onSearch });
  };

  return (
    <header className="topbar">
      <div className="page-col topbar-row">
        <a
          href={routeHref({ name: 'home' })}
          aria-label={`${t.brandRadio} · ${t.app.home}`}
          aria-current={route.name === 'home' ? 'page' : undefined}
          className="flex h-11 min-w-11 shrink-0 items-center gap-2 rounded-full"
        >
          <span aria-hidden="true" className="mx-1 grid h-9 w-9 place-items-center rounded-xl bg-[image:var(--brand-gradient)] text-white">
            <Equalizer active={playing} bars={4} className="h-4 text-white" />
          </span>
          <span aria-hidden="true" className="hidden pe-2 text-base font-black lg:inline">
            {t.brandRadio}
          </span>
        </a>

        <div className={cn('min-w-0 flex-1 justify-center', onSearch ? 'flex' : 'hidden md:flex')}>
          <form role="search" className="relative w-full max-w-[480px]" onSubmit={(e) => e.preventDefault()}>
            <label htmlFor={SEARCH_INPUT_ID} className="sr-only">
              {t.app.searchLabel}
            </label>
            <Search aria-hidden="true" className="pointer-events-none absolute start-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[var(--muted-foreground)]" />
            <input
              id={SEARCH_INPUT_ID}
              type="search"
              dir="auto"
              autoComplete="off"
              enterKeyHint="search"
              maxLength={80}
              value={value}
              placeholder={t.app.searchPlaceholder}
              onChange={(e) => update(e.currentTarget.value)}
              aria-describedby={`${SEARCH_INPUT_ID}-hint`}
              aria-controls={onSearch && value ? 'search-results' : undefined}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && value) {
                  e.stopPropagation();
                  update('');
                } else if ((e.key === 'ArrowDown' || e.key === 'Enter') && !e.nativeEvent.isComposing) {
                  // Results render in the page (pages/views.tsx SearchView): Down moves into them,
                  // Enter plays the first track (or opens the first station).
                  const first = document.querySelector<HTMLElement>('#search-results [data-result]');
                  if (!first) return;
                  e.preventDefault();
                  if (e.key === 'ArrowDown') first.focus();
                  else first.click();
                }
              }}
              className="search-input h-11 w-full rounded-full border border-transparent bg-[var(--surface-active)] ps-11 pe-11 text-sm font-semibold text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] hover:border-[var(--border)] focus:border-[var(--foreground)] focus:outline-none"
            />
            <span id={`${SEARCH_INPUT_ID}-hint`} className="sr-only">
              {t.app.searchKeysHint}
            </span>
            {value && (
              <button
                type="button"
                onClick={() => update('')}
                aria-label={t.app.clearSearch}
                className="absolute end-0 top-0 grid h-11 w-11 place-items-center rounded-full text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </form>
        </div>

        <div className="ms-auto flex shrink-0 items-center gap-1">
          {!onSearch && (
            <a href={routeHref({ name: 'search', q: '' })} aria-label={t.app.search} className={cn(ICON_LINK, 'md:hidden')}>
              <Search className="h-5 w-5" aria-hidden="true" />
              <span aria-hidden="true" className="tip">
                {t.app.search}
              </span>
            </a>
          )}
          <a
            href={routeHref({ name: 'library' })}
            aria-label={t.app.library}
            aria-current={route.name === 'library' ? 'page' : undefined}
            className={cn(ICON_LINK, onSearch && 'max-md:hidden')}
          >
            <Library className="h-5 w-5" aria-hidden="true" />
            <span aria-hidden="true" className="tip">
              {t.app.library}
            </span>
          </a>
          <IconButton label={t.player.shortcutsOpen} aria-haspopup="dialog" onClick={onOpenShortcuts} className="tip-down hidden text-[var(--muted-foreground)] pointer-fine:grid">
            <Keyboard className="h-5 w-5" aria-hidden="true" />
          </IconButton>
          <LangToggle />
        </div>
      </div>
    </header>
  );
}
