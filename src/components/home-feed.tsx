"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { TextCard, VideoCard } from "./video-posts";
import { warm } from "./warm-ui";
import { cardsStill } from "@/lib/posts/rules";
import { POST_WORDS } from "@/lib/posts/words";
import type { HomeCard } from "@/lib/posts/views";

/** How many cards are asked for at a time. */
const AT_A_TIME = 10;

/**
 * The home feed, "New from your hosts" (plans/103-new-videos-as-posts.md, C9 and C19). The first
 * cards come with the page. The numbers of the posts that follow come with it too, in their order;
 * when the person nears the end, the next ten are asked for by those numbers, with no button.
 *
 * The home page asks the server again every minute. The cards that are on the screen stay as they
 * are: a feed that is being read does not move. Two things are taken afresh: who is available now,
 * and of which hosts the person may still see posts. The cards of a host who is no longer among
 * them (a block, "Unfollow", her page hidden, the founder's switch) leave the screen.
 *
 * A host's short text posts stand among the videos (plans/144-text-posts-by-hosts.md, part 3), in the same order
 * and looking as they do on her page: her photo, her name, when, her words, and "Report" behind the "…". Under
 * every post, a video or words, is the button to her page, and no price (the founder, 19 December 2026: a price
 * on a post "feels way too transactional"). Her price is on her page.
 */
export function HomeFeed(props: { first: HomeCard[]; rest: string[]; hosts: string[]; /** Of those, the hosts with a video in the newest answer. */ videoHosts: string[]; suggestedHosts: string[]; availableNow: string[]; more: (ids: string[]) => Promise<HomeCard[]> }) {
  // The order was made when the page opened, and is kept: later answers of the server do not replace it.
  const [cards, setCards] = useState(props.first);
  const [rest, setRest] = useState(props.rest);
  const [state, setState] = useState<"idle" | "loading" | "failed">("idle");
  const busy = useRef(false);
  const end = useRef<HTMLDivElement | null>(null);
  const { more } = props;

  const load = useCallback(async () => {
    if (busy.current || rest.length === 0) return;
    busy.current = true;
    setState("loading");
    const asking = rest.slice(0, AT_A_TIME);
    try {
      const next = await more(asking);
      setCards((had) => [...had, ...next.filter((card) => !had.some((one) => one.post.id === card.post.id))]);
      setRest((had) => had.filter((id) => !asking.includes(id)));
      setState("idle");
    } catch {
      // Asked again only when the person says so: a server that is down is not asked in a loop.
      setState("failed");
    } finally {
      busy.current = false;
    }
  }, [more, rest]);

  useEffect(() => {
    const mark = end.current;
    if (!mark || rest.length === 0 || state === "failed" || typeof IntersectionObserver === "undefined") return;
    // Well before the end comes into view, so that the next cards are there when the person arrives.
    const watcher = new IntersectionObserver((seen) => seen.some((one) => one.isIntersecting) && void load(), { rootMargin: "800px 0px" });
    watcher.observe(mark);
    return () => watcher.disconnect();
  }, [load, rest.length, state]);

  // A card stays while the newest answer still names its host and still knows its post (`cardsStill`): a post its
  // host has hidden or deleted since, or a host who is no longer suggested, leaves the screen with the next answer.
  // Whether a card is a suggested one is read from the newest answer too: a host followed since (in another tab)
  // loses the word.
  const suggestedNow = new Set(props.suggestedHosts);
  const shown = cardsStill(cards, { hosts: props.hosts, videoHosts: props.videoHosts, suggestedHosts: props.suggestedHosts, known: [...props.first.map((card) => card.post.id), ...props.rest] }).map((card) =>
    "text" in card.post || card.suggested === suggestedNow.has(card.host.id) ? card : { ...card, suggested: suggestedNow.has(card.host.id) },
  );
  // (With nothing to show but posts still waiting, the box stays: its end marker is what loads them.)
  if (shown.length === 0 && rest.length === 0) return null;
  const available = new Set(props.availableNow);
  return (
    <section className={`${warm.card} mt-6`} aria-labelledby="home-feed-title" data-home-feed>
      <h2 id="home-feed-title" className="text-lg font-bold">
        {shown.length > 0 && shown.every((card) => card.suggested) ? POST_WORDS.feedTitleSuggested : POST_WORDS.feedTitle}
      </h2>
      {/* The cookie line is said only where a video is in the list. */}
      {shown.some((card) => !("text" in card.post)) && <p className="text-sm text-[#57534e]">{POST_WORDS.feedCookies}</p>}
      <ul className="mt-2" aria-busy={state === "loading"}>
        {shown.map(({ post, host, suggested }) => {
          const now = available.has(host.id);
          return (
            <li key={post.id} className="border-t border-[#e7e5e4] py-5 first:border-t-0" data-feed-post={post.id} data-feed-host={host.handle} data-feed-kind={"text" in post ? "text" : "video"} data-feed-suggested={suggested ? "" : undefined}>
              {suggested && <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#57534e]">{POST_WORDS.suggested}</p>}
              {/* The person looking is signed in and is never the host: "Report" is behind the "…". */}
              {"text" in post ? <TextCard post={post} own={false} report host={host} /> : <VideoCard post={post} own={false} report host={host} />}
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3">
                {now && (
                  <p className="text-sm font-semibold text-[#1c1917]" data-feed-available>
                    <span aria-hidden className="mr-2 inline-block h-3 w-3 rounded-full bg-green-600" />
                    Available now
                  </p>
                )}
                {/* Her page decides afresh what can be done there; this only leads to it. It stays at the right, with or without "Available now".
                    A small outlined pill, not the site's filled main button (the founder, 19 December 2026: the eye should go to the post, not
                    to the button). The link around the pill is as tall as a finger needs. */}
                <Link href={`/h/${host.handle}`} className="group ml-auto inline-flex min-h-11 items-center" data-feed-call={now ? "now" : "book"}>
                  <span className="rounded-full border border-[#a8a29e] bg-white px-3.5 py-1.5 text-sm font-semibold text-[#1c1917] group-hover:border-[#c2410c] group-hover:bg-[#fff7ed] group-hover:text-[#9a3412]">
                    {now ? POST_WORDS.feedCallNow : POST_WORDS.feedBook}
                  </span>
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
      <div ref={end} aria-hidden />
      <p className="text-sm text-[#57534e]" role="status">
        {state === "loading" && POST_WORDS.feedLoading}
        {state !== "loading" && rest.length === 0 && cards.length > AT_A_TIME && POST_WORDS.feedEnd}
      </p>
      {state === "failed" && (
        <button
          type="button"
          onClick={() => {
            setState("idle");
            void load();
          }}
          className="inline-flex min-h-11 items-center underline underline-offset-2"
          data-feed-more
        >
          {POST_WORDS.feedMore}
        </button>
      )}
    </section>
  );
}
