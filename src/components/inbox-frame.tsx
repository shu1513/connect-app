import Link from "next/link";
import type { ReactNode } from "react";
import { HostPhoto } from "@/components/host-photo";
import { ShortTime, ShowChosenLine } from "@/components/short-time";
import type { InboxLine } from "@/lib/conversations/inbox";

/** The app's own round mark, where a person has a photo or a letter: the first letters of its name's words ("CB"). */
function AppMark({ name }: { name: string }) {
  const letters = name
    .split(/\s+/)
    .map((word) => Array.from(word)[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span aria-hidden data-app-mark className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#1c1917] text-sm font-bold text-white">
      {letters}
    </span>
  );
}

/**
 * The Messages screen (plans/202-messages-bubble-and-split-screen.md, rules B and C). On a wide screen the list
 * stands on the left and the opened line on the right, in one box about as tall as the window, each side with its
 * own scrolling. On a phone one of the two fills the screen: `pane` says which.
 *
 * `fill`: on a phone too, the right side is as tall as the screen, so a conversation's box to write in stays at
 * the bottom while its messages scroll. `you`: the word before the reader's own words in a line ("Me"). `isNew`:
 * what a screen reader hears on an unread line; the eye has the bold words and the dot. `none`: said when there is
 * no line at all, and then there are no two sides either.
 */
export function InboxFrame({ title, lines, chosen, pane, fill = false, you, isNew, none, children }: { title: string; lines: InboxLine[]; chosen: string | null; pane: "list" | "thread"; fill?: boolean; you: string; isNew: string; none: string; children: ReactNode }) {
  if (lines.length === 0 && pane === "list") {
    return (
      <div data-inbox="empty">
        <h1 className="text-3xl font-bold">{title}</h1>
        <p className="mt-6 text-sm" data-no-messages>
          {none}
        </p>
      </div>
    );
  }
  return (
    <div className="md:grid md:h-[calc(100dvh-150px)] md:min-h-[460px] md:grid-cols-[340px_minmax(0,1fr)] md:overflow-hidden md:rounded-3xl md:border md:border-[#e7e5e4] md:bg-white" data-inbox>
      <section className={`${pane === "thread" ? "hidden md:flex" : "flex"} min-h-0 flex-col md:border-e md:border-[#e7e5e4]`} data-inbox-list>
        <h1 className="pb-3 text-3xl font-bold md:px-5 md:pt-5 md:text-2xl">{title}</h1>
        <ShowChosenLine />
        <ul className="min-h-0 flex-1 md:overflow-y-auto" data-conversations>
          {lines.map((line) => (
            <li key={line.key}>
              <Link href={line.href} aria-current={chosen === line.key ? "page" : undefined} className={`flex min-h-[72px] items-center gap-3 py-2 md:px-5 ${chosen === line.key ? "md:bg-[#fff7ed]" : "md:hover:bg-[#fafaf9]"}`} data-conversation={line.unread ? "new" : "read"} data-inbox-line={line.app ? "app" : "person"}>
                {line.app ? <AppMark name={line.name} /> : <HostPhoto photoId={line.photoId} name={line.name} small />}
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className={`min-w-0 flex-1 truncate ${line.unread ? "font-bold text-[#1c1917]" : "text-[#44403c]"}`}>{line.name}</span>
                    <span className={`shrink-0 text-xs ${line.unread ? "font-bold text-[#c2410c]" : "text-[#78716c]"}`}>
                      <ShortTime iso={line.at.toISOString()} />
                    </span>
                  </span>
                  <span className="mt-0.5 flex items-center gap-2">
                    <span dir="auto" className={`min-w-0 flex-1 truncate text-sm ${line.unread ? "font-semibold text-[#1c1917]" : "text-[#78716c]"}`}>
                      {line.mine ? `${you}: ` : ""}
                      {line.words}
                    </span>
                    {line.unread && (
                      <>
                        <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-[#c2410c]" />
                        <span className="sr-only">{isNew}</span>
                      </>
                    )}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className={`${pane === "list" ? "hidden md:flex" : "flex"} ${fill ? "h-[calc(100dvh-120px)] min-h-[360px] md:h-auto md:min-h-0" : "min-h-0"} min-w-0 flex-col`} data-inbox-thread>
        {children}
      </section>
    </div>
  );
}

/**
 * The line on top of the right side: the round picture and the name of whoever it is with, and a place at its end
 * (the three dots). On a phone it begins with the arrow back to the list; `back` is what a screen reader hears for
 * it, and null leaves the arrow out (there is no list to go back to when the app's line is the only one).
 */
export function ThreadHead({ back, name, photoId = null, app = false, children }: { back: string | null; name: string; photoId?: string | null; app?: boolean; children?: ReactNode }) {
  return (
    <header className="flex items-center gap-3 border-b border-[#e7e5e4] pb-3 md:px-5 md:py-3" data-thread-head>
      {back !== null && (
        <Link href="/messages" aria-label={back} className="-ms-2 flex size-11 shrink-0 items-center justify-center rounded-full md:hidden" data-back-to-list>
          <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="rtl:-scale-x-100">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
      )}
      {app ? <AppMark name={name} /> : <HostPhoto photoId={photoId} name={name} small />}
      <h2 className="min-w-0 flex-1 truncate text-lg font-bold">{name}</h2>
      {children}
    </header>
  );
}

/** The right side of a wide screen while no line is chosen: a faint speech bubble, and no words. A phone never shows it. */
export function NothingChosen() {
  return (
    <div className="hidden flex-1 items-center justify-center text-[#d6d3d1] md:flex" aria-hidden data-nothing-chosen>
      <svg width="72" height="72" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-5.5l-4 4v-4H7a3 3 0 0 1-3-3z" />
      </svg>
    </div>
  );
}
