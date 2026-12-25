"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { postPressedAction } from "@/app/posts/actions";
import { ResultLine } from "./result-line";
import { BlockSure } from "./block-sure";
import { HostPhoto } from "./host-photo";
import { PostTime } from "./post-time";
import { firstWords } from "@/lib/posts/text-rules";
import { APP_NAME } from "@/lib/home/app-name";
import { FEED_WORDS, FRIENDLY_ENGLISH, type FriendlySaid } from "@/lib/home/feed-words";
import { HOST_CARD_WORDS } from "@/lib/home/host-card-words";
import { say } from "@/lib/home/say";
import { POSTS_ENGLISH, takenDownSaid, type PostsSaid } from "@/lib/home/text-post-words";
import { VIDEO_WORDS, type VideoWords } from "@/lib/posts/video-words";

/**
 * What stands on every post's card beside a video's own words (plans/171, piece 3u): what the green dot after a
 * host's name says (the area "host-card"), when the post was written and what the "…" is called (the area "feed",
 * the small words), and a text post's own words (the area "posts").
 */
export type PostCardSaid = { available: string; friendly: FriendlySaid; menu: string; posts: PostsSaid };
const ENGLISH_CARD: PostCardSaid = { available: HOST_CARD_WORDS.availableNow, friendly: FRIENDLY_ENGLISH, menu: FEED_WORDS.menu, posts: POSTS_ENGLISH };

/**
 * What a post's card says, in the reader's language (the area "videos"; plans/171, piece 3e; `card`: the rest of
 * it, piece 3u): the page that draws the cards hands it in (`videoSaid`, src/lib/posts/post-said.ts). English when
 * left out.
 */
export type VideoSaid = { words: Pick<VideoWords, "more" | "report" | "hide" | "showAgain" | "hiddenNote" | "play">; language: string; card?: PostCardSaid };
const ENGLISH_SAID: VideoSaid = { words: VIDEO_WORDS, language: "en" };

export type VideoPost = {
  id: string;
  networkName: string;
  words: string;
  publishedIso: string;
  hidden: boolean;
  /** The video's own page at the network. */
  address: string;
  /** The network's player. Only put on the page after a press on "play". */
  player: string;
};

/** A short text post a host wrote (plans/144-text-posts-by-hosts.md), among her videos on her page. */
export type TextPost = {
  /** What tells a text post from a video. */
  text: true;
  id: string;
  words: string;
  publishedIso: string;
  /** Only her own view ever holds a post the founder took down: the founder's few words. Null for a post that is shown. */
  takenDown: string | null;
  /** Only her own view ever holds a post that three reports have hidden until the founder has looked. */
  waiting: boolean;
};

/**
 * A host's new videos as posts (plans/103-new-videos-as-posts.md). Each card shows the video's
 * picture, which comes from Connect's own address. The network's player, and with it the
 * network's cookies, is only loaded when a person presses play on that card (choice C4).
 *
 * Her text posts stand among them, the newest first across both kinds. Both kinds read alike (plans/144, part 3):
 * her photo, her name and when at the top, and what can be done with the post behind the small "…" at its top right.
 *
 * `own`: the host is looking at her own page, and gets "Hide" or "Show again" behind the "…" of a video and "Delete" behind the "…" of a text post.
 * `report`: the person looking is signed in and is not the host, and gets "Report" behind the "…" of either.
 * `host`: her name and photo, which stand at the top of each post.
 * `more`: the way to the next ten (the founder, 17 December 2026: no page numbers, nothing loads by itself, and
 * "Show more" keeps going until her first post). The page hands over the posts this view holds; "Show more" is a
 * plain way to the same page with ten more, so it also works with script switched off. With script the page is
 * not loaded again and stays where the person is reading. Null when her first post is on the page.
 */
type Steps = { setHidden?: (formData: FormData) => Promise<void>; removeText?: (formData: FormData) => Promise<void> };
/** `handle`: only in the home feed, where her name leads to her page. On her own page the reader is there already. */
/**
 * `available`: only in the home feed too: she is available now, and a green dot stands right after her name. A
 * post carries no "Call now", no "Book a call" and no price (the founder, 19 December 2026: on every post they
 * feel too commercial; "if a host is available, I want to see that green dot"). Her name is the way to her page.
 */
type Host = { name: string; photoId: string | null; handle?: string; available?: boolean };

/** One line of the menu behind the "…". */
const MENU_ITEM = "flex min-h-11 w-full items-center px-4 text-start hover:bg-stone-100";

export function VideoPosts(props: { posts: Array<VideoPost | TextPost>; own: boolean; report: boolean; host: Host; more: string | null; /** Only on her own view: the line of numbers under a post, by the post's number (plans/161-post-results.md). */ results?: Record<string, string>; said?: VideoSaid } & Steps) {
  const said = props.said ?? ENGLISH_SAID;
  return (
    <>
      <ul className="mt-4 grid gap-6 sm:grid-cols-2" data-video-posts>
        {props.posts.map((post) => (
          <Card key={post.id} post={post} own={props.own} report={props.report} host={props.host} setHidden={props.setHidden} removeText={props.removeText} results={props.results?.[post.id]} said={said} />
        ))}
      </ul>
      {props.more && (
        // Not kept among the pages to go back through: "back" leaves her page, as before.
        <Link href={props.more} scroll={false} replace prefetch={false} className="mt-4 inline-flex min-h-11 items-center underline underline-offset-2" data-video-more>
          {said.words.more}
        </Link>
      )}
    </>
  );
}

function Card({ post, own, report, host, setHidden, removeText, results, said }: { post: VideoPost | TextPost; own: boolean; report: boolean; host: Host; results?: string; said: VideoSaid } & Steps) {
  // How the post did, for her alone: "320 views · 32 opened your page (10%) · 3 requests".
  const numbers = results ? (
    <p className="mt-3 text-sm text-stone-600" data-post-results>
      <ResultLine line={results} />
    </p>
  ) : null;
  const text = "text" in post;
  // A post only she sees (one that waits or was taken down, or a video she hid) is quieter by more than its words:
  // a grey ground inside a broken line, and her photo without colour.
  const onlyShe = text ? post.takenDown !== null || post.waiting : post.hidden;
  const look = `min-w-0 rounded-2xl border p-4 ${onlyShe ? "border-dashed border-stone-400 bg-stone-100 text-stone-600" : "border-stone-200"}`;
  if (text) {
    return (
      // Across both columns: in one narrow column 500 letters are thirty lines, with a hole beside them.
      <li id={`post-${post.id}`} className={`${look} scroll-mt-4 sm:col-span-2`} data-text-post={post.takenDown !== null ? "taken-down" : post.waiting ? "waiting" : "shown"}>
        <TextCard post={post} own={own} report={report} host={host} removeText={removeText} said={said} />
        {numbers}
      </li>
    );
  }
  return (
    <li id={`post-${post.id}`} className={`${look} scroll-mt-4`} data-video-post={post.hidden ? "hidden" : "shown"}>
      <VideoCard post={post} own={own} report={report} host={host} setHidden={setHidden} said={said} />
      {numbers}
    </li>
  );
}

/**
 * The top of every post, a text post or a video: her round photo, her name, and under the name when it was written
 * or published (and for a video the network). What can be done with the post (`children`, the "…") stands at the far end (the right; the left on a page written from the right).
 */
function Top({ id, host, iso, network, onlyShe, card, children }: { /** The post's number, told to the server when her name on it is pressed in the home feed. */ id: string; host: Host; iso: string; network?: string; onlyShe: boolean; card: PostCardSaid; children?: ReactNode }) {
  // A press on her name in the home feed is told to the server (plans/161-post-results.md, R2), every press: by the
  // press itself, not by a mark in her page's address, which the website also fetches ahead of a press. The link
  // works whether or not the telling succeeds.
  const tell = () => void postPressedAction(id).catch(() => {});
  return (
    <div className="flex items-center gap-3">
      <span className={onlyShe ? "opacity-60 grayscale" : undefined}>
        <HostPhoto photoId={host.photoId} name={host.name} small />
      </span>
      <div className="min-w-0 flex-1 leading-tight">
        {host.handle ? (
          // Her name, the way to her page, and right after it a green dot while she is available now. Words in one
          // line, so a long name goes on to a second line whole. The name is as tall as a finger needs (`py-3` on
          // words in a line adds to what is pressed without pushing the lines apart).
          <span className="block [overflow-wrap:anywhere]">
            {/* Also when opened in a new tab with the middle button (and only that one: the right button opens a menu, not the page). */}
            <Link href={`/h/${host.handle}`} className="py-3 font-semibold underline decoration-[#c2410c] underline-offset-4" onClick={tell} onAuxClick={(event) => event.button === 1 && tell()} data-feed-name>
              {host.name}
            </Link>
            {host.available && <span role="img" aria-label={card.available} title={card.available} className="ms-2 inline-block h-2.5 w-2.5 rounded-full bg-green-600 align-middle" data-feed-available />}
          </span>
        ) : (
          <span className="block font-semibold break-words">{host.name}</span>
        )}
        <span className="block text-sm text-stone-600">
          <PostTime iso={iso} said={card.friendly} />
          {/* In a narrow column the network goes onto a line of its own whole, with its dot. */}
          {network && <> <span className="whitespace-nowrap">· {network}</span></>}
        </span>
      </div>
      {children}
    </div>
  );
}

/**
 * One text post, read like a post elsewhere (plans/144-text-posts-by-hosts.md, "The friendlier look"): her round
 * photo, her name, under the name when it was written, then her words. The words are plain words, never a link,
 * the way a video's title is. Used on a host's page and in the home feed.
 *
 * What can be done with a post is behind the small "…" at its top right: for her "Delete", which deletes nothing
 * by itself: a box asks first (the founder's rule for a button that takes something away for good); for a
 * signed-in reader who is not her "Report", as on a video. Nobody else gets the "…".
 *
 * A post the founder took down is only ever handed to her: it says so, with the founder's few words, and has no
 * "…". So is one that three reports have hidden until the founder has looked.
 */
export function TextCard({ post, own, report, host, removeText, said = ENGLISH_SAID }: { post: TextPost; own: boolean; report: boolean; host: Host; removeText?: (formData: FormData) => Promise<void>; said?: VideoSaid }) {
  const notShown = post.takenDown !== null || post.waiting;
  const card = said.card ?? ENGLISH_CARD;
  // A text post's own words (the area "posts"). Only "Report" is a video's word too.
  const posts = card.posts.words;
  return (
    <>
      <Top id={post.id} host={host} iso={post.publishedIso} onlyShe={notShown} card={card}>
        {notShown ? null : own && removeText ? (
          <More label={card.menu}>
            <form action={removeText}>
              <input type="hidden" name="id" value={post.id} />
              <BlockSure label={posts.remove} className={MENU_ITEM} quote={firstWords(post.words)} sure={{ title: posts.removeTitle, words: posts.removeWords, yes: posts.remove, no: posts.removeNo }} />
            </form>
          </More>
        ) : report ? (
          <More label={card.menu}>
            <Link href={`/report?textpost=${post.id}`} className={MENU_ITEM} data-text-report>
              {said.words.report}
            </Link>
          </More>
        ) : null}
      </Top>
      <p className="mt-3 break-words whitespace-pre-line" dir="auto">{post.words}</p>
      {post.waiting ? (
        <p className="mt-3 text-sm font-medium text-stone-900" data-text-waiting>
          {posts.waiting}
        </p>
      ) : (
        post.takenDown !== null && (
          <p className="mt-3 text-sm font-medium text-stone-900" data-text-taken-down>
            {/* One sentence with the founder's few words in it, which stay as they were written. */}
            <span className="break-words">{takenDownSaid(APP_NAME, post.takenDown, card.posts)}</span>
            <br />
            {posts.onlyYou}
          </p>
        )
      )}
    </>
  );
}

/**
 * The small "…" at the top right of a post, and the tiny menu it opens. It is the browser's own fold-out
 * (`details`), so it opens with a tap, with the Enter key, and with script switched off; one name for all of them,
 * so opening one closes the others. With script, a press anywhere else or the Escape key closes it too, and so
 * does the box that asks before "Delete" when it closes: that box stands inside the menu, so the menu must stay
 * open behind it for as long as it is on the screen.
 */
function More({ label, children }: { /** What a screen reader calls the "…". */ label: string; children: ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const one = menu.current;
    if (!one) return;
    const close = () => {
      if (!one.open) return;
      one.open = false;
      // The keyboard goes back to the "…" only when it was inside the menu, not after a press elsewhere on the page.
      if (one.contains(document.activeElement)) one.querySelector("summary")?.focus();
    };
    const pressed = (event: PointerEvent) => {
      if (!one.contains(event.target as Node)) one.open = false;
    };
    const key = (event: KeyboardEvent) => {
      // While the box that asks first is open, the Escape key is the box's.
      if (event.key === "Escape" && !one.querySelector("dialog[open]")) close();
    };
    document.addEventListener("pointerdown", pressed);
    one.addEventListener("keydown", key);
    // A box closing tells only the box itself, so it is listened for on its way down.
    one.addEventListener("close", close, true);
    return () => {
      document.removeEventListener("pointerdown", pressed);
      one.removeEventListener("keydown", key);
      one.removeEventListener("close", close, true);
    };
  }, []);
  return (
    <details ref={menu} name="post-more" className="relative -mt-2 -me-2 shrink-0 self-start" data-post-more>
      <summary aria-label={label} className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full text-stone-600 hover:bg-stone-100 [&::-webkit-details-marker]:hidden">
        <svg aria-hidden viewBox="0 0 20 4" className="w-5 fill-current">
          <circle cx="2" cy="2" r="2" />
          <circle cx="10" cy="2" r="2" />
          <circle cx="18" cy="2" r="2" />
        </svg>
      </summary>
      <div className="absolute top-full end-0 z-10 min-w-36 rounded-xl border border-stone-200 bg-white py-1 text-base text-stone-900 shadow-lg">{children}</div>
    </details>
  );
}

/**
 * One video: her photo, her name and when at the top, like a text post; its picture with the play button; its
 * title. "Report", or for her "Hide" and "Show again", are behind the "…". Used on a host's page and in the home
 * feed. There is no link to the video's own page at the network (the founder, 9 December 2026): a video is watched
 * here, by a press on play.
 */
export function VideoCard({ post, own, report, host, setHidden, said = ENGLISH_SAID }: { post: VideoPost; own: boolean; report: boolean; host: Host; setHidden?: (formData: FormData) => Promise<void>; said?: VideoSaid }) {
  const [playing, setPlaying] = useState(false);
  const [noPicture, setNoPicture] = useState(false);
  const card = said.card ?? ENGLISH_CARD;
  return (
    <>
      <Top id={post.id} host={host} iso={post.publishedIso} network={post.networkName} onlyShe={post.hidden} card={card}>
        {own && setHidden ? (
          <More label={card.menu}>
            <form action={setHidden}>
              <input type="hidden" name="id" value={post.id} />
              <input type="hidden" name="hidden" value={post.hidden ? "0" : "1"} />
              <button type="submit" className={`${MENU_ITEM} cursor-pointer`} data-video-hide>
                {post.hidden ? said.words.showAgain : said.words.hide}
              </button>
            </form>
          </More>
        ) : report ? (
          <More label={card.menu}>
            <Link href={`/report?video=${post.id}`} className={MENU_ITEM} data-video-report>
              {said.words.report}
            </Link>
          </More>
        ) : null}
      </Top>
      {/* Not wider than a video is comfortable to watch, on any screen. */}
      <div className={`relative mt-3 aspect-video max-w-xl overflow-hidden rounded bg-stone-800 ${post.hidden ? "opacity-60" : ""}`}>
        {playing ? (
          <iframe
            src={post.player}
            title={post.words}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            // The player asks to be told which site shows it, and no more than the site's own address is told.
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 h-full w-full border-0"
          />
        ) : (
          <button type="button" onClick={() => setPlaying(true)} aria-label={say(said.words.play, { words: post.words }, said.language)} className="absolute inset-0 h-full w-full cursor-pointer" data-video-play>
            {!noPicture && (
              // eslint-disable-next-line @next/next/no-img-element -- the framework's picture component would make and keep copies of its own
              <img
                src={`/posts/${post.id}/picture`}
                alt=""
                loading="lazy"
                className="h-full w-full object-cover"
                onError={() => setNoPicture(true)}
                // A picture that had already failed before this page's script was ready never tells onError: it is looked at once here.
                ref={(image) => {
                  if (image && image.complete && image.naturalWidth === 0) setNoPicture(true);
                }}
              />
            )}
            {/* The play sign lies on the picture, in its middle, and points the same way in every language (plans/171, part 6, rules 2 and 3): nothing here turns. */}
            <span aria-hidden className="absolute top-1/2 left-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/70">
              <span className="ml-1 border-y-[10px] border-l-[16px] border-y-transparent border-l-white" />
            </span>
          </button>
        )}
      </div>
      <p className="mt-2 font-medium break-words" dir="auto">{post.words}</p>
      {post.hidden && <p className="mt-2 text-sm font-medium text-stone-900">{said.words.hiddenNote}</p>}
    </>
  );
}
