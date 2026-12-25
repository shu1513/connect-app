"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { INTRO, introPlayerAddress, PLAYER_CANNOT_PLAY } from "@/lib/intro/rules";
import type { IntroVideoWords } from "@/lib/intro/intro-words";
import { say } from "@/lib/home/say";

/** The little of YouTube's own player script (its "IFrame Player API") that is used here. */
type Player = { mute(): void; playVideo(): void; destroy(): void; getPlayerState(): number };
type PlayerEvent = { data: number; target: Player };
type PlayerScript = {
  Player: new (
    frame: HTMLIFrameElement,
    options: { events: { onReady?: (event: PlayerEvent) => void; onStateChange?: (event: PlayerEvent) => void; onError?: (event: PlayerEvent) => void; onAutoplayBlocked?: () => void } },
  ) => Player;
};
declare global {
  interface Window {
    YT?: PlayerScript;
    onYouTubeIframeAPIReady?: () => void;
  }
}

/** YouTube's numbers for what a player is doing. */
const ENDED = 0;
const PLAYING = 1;
const BUFFERING = 3;

let script: Promise<PlayerScript> | null = null;

/**
 * YouTube's player script, loaded once for the page. It is what tells the page "the video has
 * ended" and "this video cannot be played". Refused when it does not come (a blocker, no network).
 */
function playerScript(): Promise<PlayerScript> {
  script ??= new Promise<PlayerScript>((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    const earlier = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      earlier?.();
      if (window.YT?.Player) resolve(window.YT);
    };
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.async = true;
    tag.onerror = () => reject(new Error("YouTube's player script did not load"));
    document.head.appendChild(tag);
    window.setTimeout(() => reject(new Error("YouTube's player script was late")), INTRO.scriptWithinMs);
  });
  // A script that did not come is asked for again at the next press on play.
  script.catch(() => {
    script = null;
  });
  return script;
}

/**
 * A host's introduction video at the top of her page (plans/136-host-intro-video.md).
 *
 * - It starts by itself, without sound, once more than half of it is on the screen (YouTube's own
 *   rule for a video that starts by itself). Sound is turned on with the player's own button.
 * - Where it does not start, the video's still picture stands there with a play button; a press
 *   plays it with sound.
 * - When it ends, the player is taken away and the picture is back, so that YouTube's suggested
 *   videos never show (the founder, 15 December 2026).
 * - When YouTube says the video cannot be played, the whole box goes; only she herself is told.
 *
 * Nothing is ever laid over YouTube's player: the picture and the button stand in its place only
 * while there is no player.
 *
 * `said`: its sentences in the reader's language, which the page hands in (the area "intro", and "Hosting" as the
 * frame says it; plans/171, piece 3e).
 */
export type IntroSaid = { words: Pick<IntroVideoWords, "ownCannotPlay" | "frameTitle" | "play">; hosting: string; language: string };
export function IntroVideo({ videoKey, pictureSrc, name, own, said }: { videoKey: string; pictureSrc: string; name: string; own: boolean; said: IntroSaid }) {
  // "picture": the still picture with a play button. "auto": the player, started by the page without sound.
  // "pressed": the player, started by a press, with sound. "gone": YouTube said it cannot be played.
  const [mode, setMode] = useState<"picture" | "auto" | "pressed" | "gone">("picture");
  const [noPicture, setNoPicture] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  /** The start by itself is tried once for a page. */
  const tried = useRef(false);

  // The start by itself: once, when more than half of the box is on the screen.
  useEffect(() => {
    const element = box.current;
    if (!element || tried.current) return;
    const start = () => {
      if (tried.current) return;
      tried.current = true;
      setMode((now) => (now === "picture" ? "auto" : now));
    };
    if (typeof IntersectionObserver === "undefined") {
      start();
      return;
    }
    const watcher = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting && entry.intersectionRatio > 0.5)) {
          watcher.disconnect();
          start();
        }
      },
      { threshold: [0.51] },
    );
    watcher.observe(element);
    return () => watcher.disconnect();
  }, []);

  // While there is a player: listen to it.
  useEffect(() => {
    if (mode !== "auto" && mode !== "pressed") return;
    let alive = true;
    let started = false;
    let made: Player | null = null;
    const back = () => alive && setMode("picture");
    let wait: number | undefined;
    /** What the player says it is doing right now; nothing when it cannot be asked yet. */
    const stateNow = (): number | null => {
      try {
        return made?.getPlayerState() ?? null;
      } catch {
        return null;
      }
    };
    playerScript()
      .then((YouTube) => {
        if (!alive || !frame.current) return;
        // A video that was to start by itself and has not: the picture comes back, with its play button. The wait begins
        // only now, when the page can hear the player (its frame may have begun to play while the script was still
        // coming), and the player is asked once more before it is taken away.
        if (mode === "auto") {
          wait = window.setTimeout(() => {
            const state = stateNow();
            if (!started && state !== PLAYING && state !== BUFFERING) back();
          }, INTRO.startWithinMs);
        }
        made = new YouTube.Player(frame.current, {
          events: {
            onReady: (event) => {
              if (!alive) return;
              // The documented way to start without sound; the player's address asks for the same.
              if (mode === "auto") event.target.mute();
              event.target.playVideo();
            },
            onStateChange: (event) => {
              if (!alive) return;
              if (event.data === PLAYING || event.data === BUFFERING) started = true;
              if (event.data === ENDED) back();
            },
            onError: (event) => {
              if (!alive) return;
              if ((PLAYER_CANNOT_PLAY as readonly number[]).includes(event.data)) setMode("gone");
              else back();
            },
            onAutoplayBlocked: () => {
              if (mode === "auto") back();
            },
          },
        });
      })
      .catch(() => {
        // Without the script the page would never learn that the video has ended. A video the page started is
        // taken back; one the person pressed goes on playing.
        if (mode === "auto") back();
      });
    return () => {
      alive = false;
      window.clearTimeout(wait);
      // The player's own way of being put away (its listeners go with it). Its frame has already left the page.
      try {
        made?.destroy();
      } catch {
        // Nothing to do: the frame is gone either way.
      }
    };
  }, [mode]);

  if (mode === "gone") {
    return own ? (
      <p className="mt-4 rounded border border-neutral-400 p-3 text-sm" data-intro-video="cannot-play">
        {said.words.ownCannotPlay}{" "}
        <Link href="/host#intro" className="underline underline-offset-2">
          {said.hosting}
        </Link>
      </p>
    ) : null;
  }

  const playing = mode === "auto" || mode === "pressed";
  const player = playing ? introPlayerAddress(videoKey, { muted: mode === "auto", origin: window.location.origin }) : null;
  return (
    <div className="mt-4" data-intro-video={mode}>
      {/* The picture is also the box's own background: it is seen behind the player for the moment the player takes to come. */}
      <div ref={box} className="relative aspect-video min-h-[200px] w-full overflow-hidden rounded bg-stone-800 bg-cover bg-center" style={noPicture ? undefined : { backgroundImage: `url("${pictureSrc}")` }}>
        {player ? (
          <iframe
            // A new frame for each start: the one started by a press is not the one that was started silently.
            key={mode}
            ref={frame}
            src={player}
            title={say(said.words.frameTitle, { name }, said.language)}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            // The player asks to be told which site shows it, and no more than the site's own address is told.
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 h-full w-full border-0"
          />
        ) : (
          <button type="button" onClick={() => setMode("pressed")} aria-label={say(said.words.play, { name }, said.language)} className="absolute inset-0 h-full w-full cursor-pointer" data-intro-play>
            {!noPicture && (
              // eslint-disable-next-line @next/next/no-img-element -- the framework's picture component would make and keep copies of its own
              <img
                src={pictureSrc}
                alt=""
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
    </div>
  );
}
