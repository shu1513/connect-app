/**
 * YouTube's own message for a new video (plans/103-new-videos-as-posts.md, part 4).
 *
 * YouTube sends a short message whenever a channel publishes a video or changes a video's title
 * or description. The messages go through a service Google runs for this ("the hub"). Connect
 * signs up there once for each channel it reads, and signs up again before the sign-up runs out.
 *
 * Three things happen, and this file holds the plain rules of all three (no database, no network):
 * 1. Connect asks the hub: "send me the messages about channel UC…, to this address".
 * 2. The hub asks back at that address: "did you really ask for this?" Connect answers with the
 *    hub's own random words when it did, and with "not found" when it did not.
 * 3. The hub sends the messages. Each is signed with a secret only Connect and the hub know.
 *
 * A message is only a hint. Nothing in it is believed: Connect takes the video's number from it
 * and asks YouTube itself about that video, exactly as it does for a video found in the list.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { YOUTUBE_CHANNEL, YOUTUBE_VIDEO } from "./rules";

/** Google's hub. The same address takes a sign-up and its renewal. */
export const HUB = "https://pubsubhubbub.appspot.com/subscribe";

export const PUSH = {
  /** How long a sign-up is asked for. The hub decides and says so when it asks back. */
  leaseSeconds: 5 * 24 * 3600,
  /** Whatever the hub says, a sign-up is never believed to last longer than this. */
  leaseMostSeconds: 10 * 24 * 3600,
  /** A sign-up is renewed when it has less than this many hours left. */
  renewBeforeHours: 24,
  /** The hub is asked again about the same channel after this many minutes at the earliest. */
  askAgainMinutes: 60,
  /** How many sign-ups one round of the helper asks for. */
  askedPerRound: 10,
  /** While a sign-up is alive, the channel's list is read only this often, for messages that were lost. */
  lookEveryMinutes: 60,
  /** The most video numbers kept from messages for one channel until the helper has asked about them. */
  hintsMost: 20,
  /** A message longer than this is not read. A real one is about 1,000 letters. */
  bodyMostBytes: 100_000,
} as const;

/** The two things signed for a channel. They must differ: the first travels in the address, the second never does. */
type Purpose = "address" | "secret";

function markOf(purpose: Purpose, channel: string, serverSecret: string): string {
  return createHmac("sha256", serverSecret).update(`youtube-push-${purpose}:${channel}`).digest("base64url");
}

/** The secret the hub signs a channel's messages with. */
export const hubSecretFor = (channel: string, serverSecret: string): string => markOf("secret", channel, serverSecret);

/** The list the hub watches for a channel, as YouTube's page for this service writes it. */
export const topicFor = (channel: string): string => `https://www.youtube.com/xml/feeds/videos.xml?channel_id=${channel}`;

/** The channel a topic is about, or null when it is not a YouTube channel's list. */
export function channelOfTopic(topic: string | null): string | null {
  if (!topic) return null;
  let address: URL;
  try {
    address = new URL(topic);
  } catch {
    return null;
  }
  if (address.protocol !== "https:" || address.hostname !== "www.youtube.com") return null;
  // YouTube's page has shown both spellings of the path over the years.
  if (address.pathname !== "/xml/feeds/videos.xml" && address.pathname !== "/feeds/videos.xml") return null;
  const channel = address.searchParams.get("channel_id");
  return channel && YOUTUBE_CHANNEL.test(channel) ? channel : null;
}

/**
 * Where the hub can reach Connect: the site's own public address, or null when it has none the
 * hub could reach (a developer's computer). Without one, nothing is ever asked of the hub.
 */
export function publicBase(siteAddress: string | undefined): string | null {
  if (!siteAddress) return null;
  let address: URL;
  try {
    address = new URL(siteAddress);
  } catch {
    return null;
  }
  const host = address.hostname.replace(/\.$/, "");
  if (address.protocol !== "https:") return null;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".test")) return null;
  // An address written as bare numbers is this computer or a computer in the same room, never the live site.
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith("[")) return null;
  return address.origin;
}

/**
 * The address the hub is given for one channel. It names the channel and carries a mark only
 * Connect can make, so nobody who does not know the address can pretend to be the hub asking back.
 */
export function callbackFor(base: string, channel: string, serverSecret: string): string {
  const address = new URL("/api/youtube/feed", base);
  address.searchParams.set("c", channel);
  address.searchParams.set("k", markOf("address", channel, serverSecret));
  return address.toString();
}

/** What Connect sends the hub to sign up for a channel, or to renew. */
export function signUpForm(channel: string, base: string, serverSecret: string): URLSearchParams {
  return new URLSearchParams({
    "hub.mode": "subscribe",
    "hub.topic": topicFor(channel),
    "hub.callback": callbackFor(base, channel, serverSecret),
    "hub.verify": "async",
    "hub.secret": hubSecretFor(channel, serverSecret),
    "hub.lease_seconds": String(PUSH.leaseSeconds),
  });
}

const same = (a: string, b: string): boolean => {
  const one = Buffer.from(a);
  const other = Buffer.from(b);
  return one.length === other.length && timingSafeEqual(one, other);
};

/** The channel an address of ours is for, when its mark is ours. Null for anything else. */
export function channelOfAddress(params: URLSearchParams, serverSecret: string): string | null {
  const channel = params.get("c");
  const mark = params.get("k");
  if (!channel || !mark || !YOUTUBE_CHANNEL.test(channel)) return null;
  return same(mark, markOf("address", channel, serverSecret)) ? channel : null;
}

export type HubQuestion = {
  /** What the hub says was asked for. */
  mode: "subscribe" | "unsubscribe";
  channel: string;
  /** The hub's random words, to be sent back unchanged when Connect agrees. */
  challenge: string;
  /** For a sign-up: how long the hub will keep it, in seconds. */
  leaseSeconds: number;
};

/**
 * Reads the hub asking back. Null when the address is not one of ours, the topic is not the
 * channel the address names, or anything is missing: the answer to all of those is "not found".
 */
export function readHubQuestion(params: URLSearchParams, serverSecret: string): HubQuestion | null {
  const channel = channelOfAddress(params, serverSecret);
  if (!channel || channelOfTopic(params.get("hub.topic")) !== channel) return null;
  const mode = params.get("hub.mode");
  if (mode !== "subscribe" && mode !== "unsubscribe") return null;
  const challenge = params.get("hub.challenge");
  if (!challenge || challenge.length > 500) return null;
  const lease = Number(params.get("hub.lease_seconds"));
  if (mode === "subscribe" && !(Number.isInteger(lease) && lease > 0)) return null;
  return { mode, channel, challenge, leaseSeconds: mode === "subscribe" ? Math.min(lease, PUSH.leaseMostSeconds) : 0 };
}

/** Whether a message was signed by the hub with this channel's secret ("X-Hub-Signature: sha1=…"). */
export function signedByHub(body: Uint8Array, header: string | null, channel: string, serverSecret: string): boolean {
  if (!header || !/^sha1=[0-9a-f]{40}$/i.test(header)) return false;
  const wanted = createHmac("sha1", hubSecretFor(channel, serverSecret)).update(body).digest("hex");
  return same(header.slice(5).toLowerCase(), wanted);
}

/**
 * The video numbers a message names for this channel. A message can also say that a video was
 * deleted; that part has no video number of this shape and is left out. An entry that names
 * another channel is left out too.
 */
export function videosOfMessage(body: string, channel: string): string[] {
  const found = new Set<string>();
  for (const entry of body.split("<entry>").slice(1)) {
    const block = entry.split("</entry>")[0];
    const videos = [...block.matchAll(/<yt:videoId>([^<]*)<\/yt:videoId>/g)];
    const channels = [...block.matchAll(/<yt:channelId>([^<]*)<\/yt:channelId>/g)];
    if (videos.length !== 1 || channels.length !== 1) continue;
    const video = videos[0][1].trim();
    if (channels[0][1].trim() !== channel || !YOUTUBE_VIDEO.test(video)) continue;
    found.add(video);
    if (found.size === PUSH.hintsMost) break;
  }
  return [...found];
}

/** The hints kept for a channel after new ones arrived: no number twice, the newest ones when there are too many. */
export function hintsWith(kept: readonly string[], arrived: readonly string[]): string[] {
  return [...new Set([...kept, ...arrived])].slice(-PUSH.hintsMost);
}

/** Whether a sign-up is due: none yet, or soon over; and the hub was not asked about it a moment ago. */
export function signUpDue(source: { pushUntil: Date | null; pushAskedAt: Date | null }, now: Date): boolean {
  const soonOver = !source.pushUntil || source.pushUntil.getTime() < now.getTime() + PUSH.renewBeforeHours * 3_600_000;
  const askedLately = !!source.pushAskedAt && source.pushAskedAt.getTime() > now.getTime() - PUSH.askAgainMinutes * 60_000;
  return soonOver && !askedLately;
}

/**
 * How long until a channel's list is read again: rarely while messages arrive for it, as before otherwise.
 * "While messages arrive" means the sign-up outlasts the longer wait: one that runs out before the next
 * reading would leave the channel with neither.
 */
export function lookEvery(source: { pushUntil: Date | null }, now: Date, usual: number): number {
  const outlasts = !!source.pushUntil && source.pushUntil.getTime() > now.getTime() + PUSH.lookEveryMinutes * 60_000;
  return outlasts ? Math.max(usual, PUSH.lookEveryMinutes) : usual;
}
