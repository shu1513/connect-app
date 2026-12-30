/**
 * The plain logic of a host's introduction video in the app (plans/136-host-intro-video.md, part 3): checking the
 * server's answer, the small page the app shows YouTube's player in, and what the player's messages mean.
 * No phone in it, so it can be tested on its own.
 */
import type { AppHostingIntro, AppIntroInPlace, AppIntroVideo } from "../../../src/lib/app-door/types";
import { APP_ID } from "./post-rules";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const isTextOrNull = (value: unknown): value is string | null => value === null || typeof value === "string";

/** YouTube's number of a video: eleven of these letters, and nothing else ever goes into the player's page. */
const VIDEO = /^[A-Za-z0-9_-]{11}$/;

/** The numbers of this feature in the app, the same as on the website (src/lib/intro/rules.ts). */
export const INTRO = {
  /** A video that was to start by itself and has not within this time after its player was ready: the picture comes back, with its play button. */
  startWithinMs: 6_000,
  /** And a player that is not ready within this time after her page opened: the same. (Long, because the first player after the app
   *  starts needs several seconds on a slow phone, and the video's picture fills the box meanwhile.) */
  readyWithinMs: 15_000,
} as const;

/** The intro video on a host's page. Its picture is always the path of her own handle and this video: no other address is ever asked for it. */
export function isIntro(value: unknown, handle: string): value is AppIntroVideo {
  return isThing(value) && isText(value.videoKey) && VIDEO.test(value.videoKey) && value.picture === `/h/${handle}/intro-picture?v=${value.videoKey}` && isText(value.play) && isTextOrNull(value.cannotPlay);
}

/** The part "My intro video" on her accounts screen. */
export function isHostingIntro(value: unknown): value is AppHostingIntro {
  if (!isThing(value) || !isText(value.title) || !isText(value.about) || !isTextOrNull(value.note)) return false;
  const { form, set } = value;
  if (form !== null && !(isThing(form) && isText(form.label) && isText(form.hint) && isText(form.button) && Number.isInteger(form.most) && (form.most as number) > 0)) return false;
  return set === null || (isThing(set) && isText(set.words) && isText(set.remove));
}

/** What "Add my intro video" opens in place on her own page: the box for a link, or the sentence that stands in its place; and "Cancel". */
export function isIntroInPlace(value: unknown): value is AppIntroInPlace {
  if (!isThing(value) || !isText(value.cancel) || value.cancel === "" || !isTextOrNull(value.note)) return false;
  const form = value.form;
  if (form === null) return isText(value.note) && value.note !== "";
  return isThing(form) && isText(form.label) && isText(form.hint) && isText(form.button) && form.button !== "" && Number.isInteger(form.most) && (form.most as number) > 0;
}

/**
 * The small page the app shows the player in, or null for something that is no video's number. The page holds
 * YouTube's player and nothing else. It uses YouTube's own player script, as the website does: the script starts
 * the video (without sound, when the app started it by itself) and tells the app when the video is playing, has
 * ended, or cannot be played. The player is YouTube's in its form without cookies, limited to her own channel's
 * suggestions, and is told no more than the app's name.
 */
export function introPage(videoKey: string, muted: boolean): string | null {
  if (!VIDEO.test(videoKey)) return null;
  const vars = `{autoplay:1,playsinline:1,rel:0,${muted ? "mute:1," : ""}origin:'https://${APP_ID}'}`;
  const script =
    "var say=function(m){try{window.ReactNativeWebView.postMessage(m)}catch(e){}};" +
    "function onYouTubeIframeAPIReady(){new YT.Player('p',{host:'https://www.youtube-nocookie.com',videoId:'" +
    videoKey +
    "',width:'100%',height:'100%',playerVars:" +
    vars +
    ",events:{onReady:function(e){say('ready');" +
    (muted ? "e.target.mute();" : "") +
    "e.target.playVideo()},onStateChange:function(e){say('state:'+e.data)},onError:function(e){say('error:'+e.data)},onAutoplayBlocked:function(){say('blocked')}}})}";
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="strict-origin-when-cross-origin"><style>html,body{margin:0;height:100%;background:#000;overflow:hidden}#p,iframe{position:absolute;top:0;left:0;width:100%;height:100%;border:0}</style></head><body><div id="p"></div><script>${script}</script><script src="https://www.youtube.com/iframe_api" onerror="say('noscript')"></script></body></html>`;
}

/** YouTube's numbers for "this video cannot be played here": not found, removed or private, or its owner does not let it play elsewhere. */
const CANNOT_PLAY = ["2", "100", "101", "150"];

/**
 * What a message from the player's page means. "ready": the player is there, and is about to start the video.
 * "started": the video plays, or is loading its first pictures. "ended": it is over, and the player is
 * taken away. "cannot": YouTube says it cannot be played; the box goes. "blocked": the phone refused the start by
 * itself, and the player waits for a press on its own button. "failed": it did not start (the script did not
 * come, some other error); the picture comes back. Anything else means nothing.
 */
export function introMessage(message: string): "ready" | "started" | "ended" | "cannot" | "blocked" | "failed" | null {
  if (message === "ready") return "ready";
  // (3 is "loading the video": the player has begun, and shows its own sign of waiting.)
  if (message === "state:1" || message === "state:3") return "started";
  if (message === "state:0") return "ended";
  if (message === "blocked") return "blocked";
  if (message === "noscript") return "failed";
  if (message.startsWith("error:")) return CANNOT_PLAY.includes(message.slice(6)) ? "cannot" : "failed";
  return null;
}
