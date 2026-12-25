"use client";

import { useContext, useSyncExternalStore } from "react";
import { HostPhoto } from "@/components/host-photo";
import { PersonPageLink } from "@/components/person-page-link";
import { useNotesSaid } from "@/components/notes-said";
import { useDateLocale, usePageLanguage } from "@/components/page-language";
import { ViewZone } from "@/components/view-zone";
import type { Language } from "@/lib/home/languages";
import { callDayWords, lastTimeWords, photosTogether, talkedLine, type Talked, type WeTalkedWords } from "@/lib/home/we-talked";

const subscribe = () => () => {};

/**
 * Two photos side by side, the second a little over the first, "as if they took the photo together" (the founder,
 * 22 December 2026; plans/164-we-talked.md, rule 3). They stand where the words "You and Sam" would: whoever draws
 * them has asked `photosTogether` first, so both are there. The first is the reader's own.
 *
 * `big`: at the size of the one photo on the card of the next call.
 */
export function TwoPhotos({ ownPhotoId, photoId, name, big = false }: { ownPhotoId: string; photoId: string; name: string; big?: boolean }) {
  const ring = "inline-flex rounded-full ring-2 ring-white";
  return (
    <span className="flex shrink-0" data-two-photos>
      <span className={ring}>
        <HostPhoto photoId={ownPhotoId} name="" small={!big} />
      </span>
      <span className={`${ring} ${big ? "-ml-5" : "-ml-3"}`}>
        <HostPhoto photoId={photoId} name={name} small={!big} />
      </span>
    </span>
  );
}

/**
 * A call's day in the reader's own time zone, "Dec 2" (with its year when that is not this year): over her note
 * for that call. Like the lines below, by the clock of UTC until the page runs in the browser. It stands alone, so
 * it is written in the page's language, the browser's own way of it once the page runs there (plans/171, piece 3t).
 */
export function CallDay({ iso }: { iso: string }) {
  const inBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const chosen = useContext(ViewZone) ?? undefined;
  const language = usePageLanguage();
  const locale = useDateLocale();
  return (
    <time key={inBrowser ? "browser" : "server"} dateTime={iso} suppressHydrationWarning>
      {callDayWords(new Date(iso), new Date(), { language, timeZone: inBrowser ? chosen : "UTC", locale: inBrowser ? locale : undefined })}
    </time>
  );
}

/**
 * "We talked 7 times · Since March" and, smaller, "Last time Dec 2" (plans/164, rule 2). `name`: the other
 * person's, where no two photos stand beside the lines to say who "we" are ("Sam and I talked 7 times"); null
 * where they do.
 *
 * The month and the day are the reader's own: the server cannot know her time zone, so it sends the moments and
 * the words are written once the page runs in the browser (as LocalTime does). Until then, by the clock of UTC.
 * (Whether a year is named hangs on the reader's own clock, which the server cannot know either: the two lines may
 * differ from what the server sent. So they are not mended in place: once the page runs, they are put in afresh,
 * which the changed `key` does.)
 *
 * `said`, `language`: the two lines' sentences (the area "we-talked") as said to the reader, and the reader's
 * language (plans/171, piece 2k). Without them they are the page's own, as the frame around all pages said them
 * (./notes-said.tsx, piece 3t): so on a host's own pages, where these lines stand beside a call or a request.
 */
export function WeTalkedLines({ talked, name, said: handed, language: asked }: { talked: Talked; name: string | null; said?: WeTalkedWords; language?: Language }) {
  const inBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const chosen = useContext(ViewZone) ?? undefined;
  const timeZone = inBrowser ? chosen : "UTC";
  // How the browser writes a date in the page's language: only for lines said in that language.
  const pageLanguage = usePageLanguage();
  const pageLocale = useDateLocale();
  const told = useNotesSaid();
  const said = handed ?? told.weTalked;
  const language = asked ?? pageLanguage;
  if (talked.times <= 0 || !talked.lastAt) return null;
  const now = new Date();
  const reader = { language, timeZone, locale: inBrowser && language === pageLanguage ? pageLocale : undefined };
  return (
    <div key={inBrowser ? "browser" : "server"} data-we-talked={talked.times}>
      <p suppressHydrationWarning>{talkedLine(said, talked, name, now, reader)}</p>
      <p className="opacity-70">
        <time dateTime={talked.lastAt} suppressHydrationWarning>
          {lastTimeWords(said, new Date(talked.lastAt), now, reader)}
        </time>
      </p>
    </div>
  );
}

/**
 * The photos and the lines in one row, for a place that has no photo of its own beside them: the page of one call,
 * where a host waits for the room to open (plans/164, rule 6a). Nothing before a first call.
 */
export function WeTalked({ talked, ownPhotoId, photoId, name, personId = null }: { talked: Talked; ownPhotoId: string | null; photoId: string | null; name: string; personId?: string | null }) {
  if (talked.times <= 0) return null;
  const together = photosTogether(talked.times, ownPhotoId, photoId);
  return (
    <div className="mt-3 text-sm" data-we-talked-row>
      <div className="flex items-center gap-3">
        {together && ownPhotoId && photoId && <TwoPhotos ownPhotoId={ownPhotoId} photoId={photoId} name={name} />}
        <WeTalkedLines talked={talked} name={together ? null : name} />
      </div>
      {/* The page about this customer (rule 19): in a new tab, so the page she waits on stays open. */}
      {personId && <PersonPageLink personId={personId} name={name} newTab />}
    </div>
  );
}
