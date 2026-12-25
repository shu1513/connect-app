"use client";

import { useEffect, useRef, useState } from "react";
import { videoAddress, type RowVideo } from "@/lib/home/customer-videos";
import { videosTitleSaid } from "@/lib/home/people-words";
import { callDayWords } from "@/lib/home/we-talked";
import { useNotesSaid } from "./notes-said";
import { useDateLocale, usePageLanguage } from "./page-language";

/**
 * "Sam's newest videos" (plans/166-a-customers-videos-for-his-host.md): the row a host is shown of a customer who
 * said yes, where she looks at one call or one person on her own press. Three at most: the picture, the title and
 * the day; a press opens the video at YouTube in a new tab.
 *
 * It is asked for after the page is on the screen (rule 13), by the call or by the person (rule 13b), and the
 * server decides every time whether she is shown anything. With nothing to show there is no row and no words
 * (rule 11). The pictures come through Connect's own address, so her browser asks YouTube nothing by itself; each is
 * asked for by its place in the row, never by the video's number, and with the row's mark: when the row changed
 * meanwhile the picture does not come, and the row is asked for once more.
 *
 * Its title and each video's day are in the page's language (plans/171, piece 3t). The row is drawn only once the
 * page runs in the browser, so the day is the browser's own way of that language.
 */
export function CustomerVideos({ call, person, name }: { call?: string; person?: string; name: string }) {
  const said = useNotesSaid();
  const language = usePageLanguage();
  const locale = useDateLocale();
  const asked = call ? `call=${encodeURIComponent(call)}` : person ? `person=${encodeURIComponent(person)}` : null;
  const [row, setRow] = useState<{ asked: string; videos: RowVideo[]; mark: string } | null>(null);
  /** A picture that did not come: the row is asked for again, once. (A video with no picture at YouTube must not ask for ever.) */
  const askedAgain = useRef(false);
  // A page the browser brings back whole on "Back" asks again: he may have switched it off meanwhile.
  const [again, setAgain] = useState(0);
  useEffect(() => {
    const back = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setRow(null);
      setAgain((count) => count + 1);
    };
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);
  useEffect(() => {
    if (!asked) return;
    const stop = new AbortController();
    fetch(`/api/customer-videos?${asked}`, { signal: stop.signal, cache: "no-store" })
      .then((answer) => (answer.ok ? answer.json() : null))
      .then((body: { videos?: RowVideo[]; mark?: string } | null) => setRow({ asked, videos: Array.isArray(body?.videos) && typeof body.mark === "string" ? body.videos : [], mark: typeof body?.mark === "string" ? body.mark : "" }))
      // No answer: no row. Nothing else on the page changes.
      .catch(() => undefined);
    return () => stop.abort();
  }, [asked, again]);
  // A row that was asked for another call or person is not shown for this one. (Each video keeps its place in the
  // row: its picture is asked for by that place.)
  const videos = row && row.asked === asked ? row.videos.map((video, place) => ({ ...video, place, href: videoAddress(video.key) })).filter((video) => video.href) : [];
  if (!asked || videos.length === 0) return null;
  const now = new Date();
  return (
    <div className="mt-3 max-w-md text-start text-sm" data-customer-videos={videos.length}>
      <p className="opacity-70">{videosTitleSaid(said.people, name, language)}</p>
      <ul className="mt-1 grid grid-cols-3 gap-2">
        {videos.map((video) => (
          <li key={video.key} className="min-w-0">
            <a href={video.href!} target="_blank" rel="noopener noreferrer" className="block" data-customer-video={video.key}>
              {/* eslint-disable-next-line @next/next/no-img-element -- the framework's picture component would make and keep copies of its own */}
              <img
                src={`/api/customer-videos/picture?${asked}&n=${video.place}&v=${row!.mark}`}
                alt=""
                className="aspect-video w-full rounded bg-[#e7e5e4] object-cover"
                onError={() => {
                  if (askedAgain.current) return;
                  askedAgain.current = true;
                  setAgain((count) => count + 1);
                }}
              />
              <span className="mt-1 line-clamp-2 break-words" dir="auto">{video.title}</span>
              <span className="block text-xs opacity-70">{callDayWords(new Date(video.at), now, { language, locale })}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
