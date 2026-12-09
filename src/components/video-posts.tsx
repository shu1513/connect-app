"use client";

import { useState } from "react";
import Link from "next/link";
import { LocalTime } from "./local-time";
import { POST_WORDS } from "@/lib/posts/words";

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

/** How many posts a page shows before "Show more". */
const FIRST = 6;

/**
 * A host's new videos as posts (plans/103-new-videos-as-posts.md). Each card shows the video's
 * picture, which comes from Connect's own address. The network's player, and with it the
 * network's cookies, is only loaded when a person presses play on that card (choice C4).
 *
 * `own`: the host is looking at her own page, and gets "Hide" and "Show again".
 * `report`: the person looking is signed in and is not the host.
 */
export function VideoPosts(props: { posts: VideoPost[]; own: boolean; report: boolean; setHidden?: (formData: FormData) => Promise<void> }) {
  const [all, setAll] = useState(false);
  const shown = all ? props.posts : props.posts.slice(0, FIRST);
  return (
    <>
      <ul className="mt-4 grid gap-6 sm:grid-cols-2" data-video-posts>
        {shown.map((post) => (
          <Card key={post.id} post={post} own={props.own} report={props.report} setHidden={props.setHidden} />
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

function Card(props: { post: VideoPost; own: boolean; report: boolean; setHidden?: (formData: FormData) => Promise<void> }) {
  return (
    <li className={`min-w-0 ${props.post.hidden ? "opacity-60" : ""}`} data-video-post={props.post.hidden ? "hidden" : "shown"}>
      <VideoCard {...props} />
    </li>
  );
}

/** One video: its picture with the play button, its title, and the links under it. Used on a host's page and in the home feed. */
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
        <a href={post.address} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-11 items-center underline underline-offset-2">
          {POST_WORDS.watchOn(post.networkName)}
        </a>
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
