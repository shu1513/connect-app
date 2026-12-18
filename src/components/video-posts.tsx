"use client";

import { useState } from "react";
import Link from "next/link";
import { LocalTime } from "./local-time";
import { BlockSure } from "./block-sure";
import { firstWords } from "@/lib/posts/text-rules";
import { POST_WORDS, TEXT_WORDS } from "@/lib/posts/words";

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

/** How many posts a page shows before "Show more". */
const FIRST = 6;

/**
 * A host's new videos as posts (plans/103-new-videos-as-posts.md). Each card shows the video's
 * picture, which comes from Connect's own address. The network's player, and with it the
 * network's cookies, is only loaded when a person presses play on that card (choice C4).
 *
 * Her text posts stand among them, the newest first across both kinds.
 *
 * `own`: the host is looking at her own page, and gets "Hide" and "Show again" under a video and "Delete" under a text post.
 * `report`: the person looking is signed in and is not the host, and gets "Report" under a video and under a text post.
 */
type Steps = { setHidden?: (formData: FormData) => Promise<void>; removeText?: (formData: FormData) => Promise<void> };

export function VideoPosts(props: { posts: Array<VideoPost | TextPost>; own: boolean; report: boolean } & Steps) {
  const [all, setAll] = useState(false);
  const shown = all ? props.posts : props.posts.slice(0, FIRST);
  return (
    <>
      <ul className="mt-4 grid gap-6 sm:grid-cols-2" data-video-posts>
        {shown.map((post) => (
          <Card key={post.id} post={post} own={props.own} report={props.report} setHidden={props.setHidden} removeText={props.removeText} />
        ))}
      </ul>
      {!all && props.posts.length > FIRST && (
        <button type="button" onClick={() => setAll(true)} className="mt-4 inline-flex min-h-11 items-center underline underline-offset-2" data-video-more>
          {POST_WORDS.more}
        </button>
      )}
    </>
  );
}

function Card({ post, own, report, setHidden, removeText }: { post: VideoPost | TextPost; own: boolean; report: boolean } & Steps) {
  if ("text" in post) {
    const notShown = post.takenDown !== null || post.waiting;
    return (
      // Across both columns: in one narrow column 500 letters are thirty lines, with a hole beside them.
      <li className={`min-w-0 sm:col-span-2 ${notShown ? "opacity-60" : ""}`} data-text-post={post.takenDown !== null ? "taken-down" : post.waiting ? "waiting" : "shown"}>
        <TextCard post={post} own={own} report={report} removeText={removeText} />
      </li>
    );
  }
  return (
    <li className={`min-w-0 ${post.hidden ? "opacity-60" : ""}`} data-video-post={post.hidden ? "hidden" : "shown"}>
      <VideoCard post={post} own={own} report={report} setHidden={setHidden} />
    </li>
  );
}

/**
 * One text post: her words and the day. The words are plain words, never a link, the way a video's title is. Under
 * her own post "Delete", which deletes nothing by itself: a box asks first (the founder's rule for a button that
 * takes something away for good). A post the founder took down is only ever handed to her: it says so, with the
 * founder's few words, and has no "Delete". So is one that three reports have hidden until the founder has looked.
 * Under someone else's post "Report", as under a video.
 */
function TextCard({ post, own, report, removeText }: { post: TextPost; own: boolean; report: boolean; removeText?: (formData: FormData) => Promise<void> }) {
  return (
    <>
      <p className="rounded border border-stone-300 p-3 break-words whitespace-pre-line">{post.words}</p>
      <p className="mt-2 text-sm opacity-70">
        <LocalTime iso={post.publishedIso} dateOnly />
      </p>
      {report && (
        <p className="text-sm">
          <Link href={`/report?textpost=${post.id}`} className="inline-flex min-h-11 items-center underline underline-offset-2 opacity-70" data-text-report>
            {POST_WORDS.report}
          </Link>
        </p>
      )}
      {post.waiting ? (
        <p className="text-sm" data-text-waiting>
          {TEXT_WORDS.waiting}
        </p>
      ) : post.takenDown !== null ? (
        <p className="text-sm" data-text-taken-down>
          <span className="break-words">
            {TEXT_WORDS.takenDown}
            {post.takenDown}
          </span>
          <br />
          {TEXT_WORDS.onlyYou}
        </p>
      ) : (
        own &&
        removeText && (
          <form action={removeText} className="text-sm">
            <input type="hidden" name="id" value={post.id} />
            <BlockSure
              label={TEXT_WORDS.remove}
              className="inline-flex min-h-11 items-center underline underline-offset-2"
              quote={firstWords(post.words)}
              sure={{ title: TEXT_WORDS.removeTitle, words: TEXT_WORDS.removeWords, yes: TEXT_WORDS.removeYes, no: TEXT_WORDS.removeNo }}
            />
          </form>
        )
      )}
    </>
  );
}

/**
 * One video: its picture with the play button, its title, the network and the day, and "Report" or "Hide" under
 * it. Used on a host's page and in the home feed. There is no link to the video's own page at the network (the
 * founder, 9 December 2026): a video is watched here, by a press on play.
 */
export function VideoCard({ post, own, report, setHidden }: { post: VideoPost; own: boolean; report: boolean; setHidden?: (formData: FormData) => Promise<void> }) {
  const [playing, setPlaying] = useState(false);
  const [noPicture, setNoPicture] = useState(false);
  return (
    <>
      <div className="relative aspect-video overflow-hidden rounded bg-stone-800">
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
          <button type="button" onClick={() => setPlaying(true)} aria-label={POST_WORDS.play(post.words)} className="absolute inset-0 h-full w-full cursor-pointer" data-video-play>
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
            <span aria-hidden className="absolute top-1/2 left-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/70">
              <span className="ml-1 border-y-[10px] border-l-[16px] border-y-transparent border-l-white" />
            </span>
          </button>
        )}
      </div>
      <p className="mt-2 font-medium break-words">{post.words}</p>
      <p className="text-sm opacity-70">
        {post.networkName}, <LocalTime iso={post.publishedIso} dateOnly />
      </p>
      {/* A plain box, not a paragraph: a form may not stand inside a paragraph. */}
      <div className="flex flex-wrap items-center gap-x-4 text-sm">
        {report && (
          <Link href={`/report?video=${post.id}`} className="inline-flex min-h-11 items-center underline underline-offset-2 opacity-70" data-video-report>
            {POST_WORDS.report}
          </Link>
        )}
        {own && setHidden && (
          <form action={setHidden}>
            <input type="hidden" name="id" value={post.id} />
            <input type="hidden" name="hidden" value={post.hidden ? "0" : "1"} />
            <button type="submit" className="inline-flex min-h-11 items-center underline underline-offset-2" data-video-hide>
              {post.hidden ? POST_WORDS.showAgain : POST_WORDS.hide}
            </button>
          </form>
        )}
      </div>
      {post.hidden && <p className="text-sm">{POST_WORDS.hiddenNote}</p>}
    </>
  );
}
