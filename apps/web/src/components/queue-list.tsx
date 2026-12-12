import { useEffect, useRef, useState } from 'react';
import { Equalizer } from '@/components/equalizer';
import { fill, formatNumber, formatTime, useLang } from '@/i18n';
import { trackDuration, usePlayer } from '@/lib/player';
import { displayArtist, displayTitle } from '@/lib/title';
import { cn } from '@/lib/utils';

/**
 * The current queue (station order or shuffled), inside the "Then: {name}" disclosure of Up next
 * (spec 5.5), rendered only while that is open. Rows are buttons: a tap plays that entry, a tap on
 * the playing row pauses it. The list starts AT the playing entry (what comes next is the point)
 * and shows `pageSize` rows at a time with a "Show n more" button, so a 200-track queue never puts
 * 200 rows in the DOM. It is the one nested scroll area of the page (max 320px) and keeps the
 * current row in view. The region is named by the disclosure button (`labelledBy`). Titles are
 * cleaned (D19); the artist line shows only what `displayArtist` keeps.
 */
export function QueueList({
  id,
  className,
  pageSize,
  labelledBy,
}: {
  id?: string;
  className?: string;
  /** Rows per page; the list starts at the playing entry. */
  pageSize: number;
  /** Id of the element that names this region (the disclosure button). */
  labelledBy: string;
}) {
  const { t, lang } = useLang();
  const { queue, position, playing, failed, durations, jumpTo } = usePlayer();
  const listRef = useRef<HTMLOListElement>(null);

  // Rows [first, first + shown). A new playing entry starts again from one page.
  const first = Math.max(0, position);
  const [pages, setPages] = useState({ at: position, count: 1 });
  if (pages.at !== position) setPages({ at: position, count: 1 });
  const end = Math.min(queue.length, first + pages.count * pageSize);
  const rest = queue.length - end;
  // "Show n more": focus moves to the first new row once it exists.
  const focusRow = useRef<number | null>(null);
  useEffect(() => {
    if (focusRow.current === null) return;
    listRef.current?.querySelector<HTMLElement>(`[data-queue-row="${focusRow.current}"]`)?.focus({ preventScroll: false });
    focusRow.current = null;
  }, [pages.count]);

  // Keep the current row visible inside the list (the list has its own scroll; the page is not moved).
  useEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!list || !row || list.clientHeight === 0) return;
    // Manual scroll of the list only (scrollIntoView could also move the document).
    const top = row.offsetTop; // the list is `relative`, so this is relative to it
    if (top < list.scrollTop) list.scrollTop = top;
    else if (top + row.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top + row.offsetHeight - list.clientHeight;
  }, [position, queue]);

  return (
    <section id={id} aria-labelledby={labelledBy} className={cn('flex h-full min-h-0 flex-col', className)}>
      <ol ref={listRef} data-scroll-list className="scroll-area relative min-h-0 flex-1 overflow-y-auto p-1">
        {queue.slice(first, end).map((item, offset) => {
          const i = first + offset;
          const active = i === position;
          const bad = failed.has(item.id);
          const total = trackDuration(item, durations);
          const artist = displayArtist(item.artist, item.title);
          return (
            <li key={item.id}>
              <button
                type="button"
                data-queue-row={i}
                onClick={() => jumpTo(i)}
                aria-current={active || undefined}
                className={cn(
                  'flex min-h-12 w-full items-center gap-3 rounded-xl px-2 py-1.5 text-start transition-colors',
                  active ? 'bg-[color-mix(in_oklch,var(--foreground)_8%,transparent)]' : 'hover:bg-[color-mix(in_oklch,var(--foreground)_4%,transparent)]',
                )}
              >
                <span className="grid w-6 shrink-0 place-items-center text-xs font-bold tabular-nums text-[var(--muted-foreground)]">
                  {active ? <Equalizer active={playing} bars={3} className="h-3.5 text-[var(--accent)]" /> : formatNumber(i + 1, lang)}
                </span>
                <span className="min-w-0 flex-1">
                  <span dir="auto" className={cn('title-line block truncate text-sm font-semibold', active && 'font-bold')}>
                    <bdi>{displayTitle(item.title)}</bdi>
                  </span>
                  {(bad || artist) && (
                    <span className="block truncate text-[0.8125rem] text-[var(--muted-foreground)]">
                      {bad ? <span className="font-semibold text-[var(--accent)]">{t.player.unavailable}</span> : <bdi>{artist}</bdi>}
                    </span>
                  )}
                </span>
                <bdi dir="ltr" className="shrink-0 text-xs tabular-nums text-[var(--muted-foreground)]">
                  {total > 0 ? formatTime(total, lang) : ''}
                </bdi>
              </button>
            </li>
          );
        })}
        {rest > 0 && (
          <li>
            <button
              type="button"
              onClick={() => {
                focusRow.current = end;
                setPages((p) => ({ at: p.at, count: p.count + 1 }));
              }}
              className="flex min-h-11 w-full items-center justify-center rounded-xl px-2 text-sm font-bold text-[var(--foreground)] underline underline-offset-4 hover:bg-[var(--surface-hover)]"
            >
              {fill(t.discover.showMore, { n: formatNumber(Math.min(pageSize, rest), lang) })}
            </button>
          </li>
        )}
      </ol>
    </section>
  );
}
