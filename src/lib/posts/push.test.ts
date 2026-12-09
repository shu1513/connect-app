import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  PUSH,
  callbackFor,
  channelOfAddress,
  channelOfTopic,
  hintsWith,
  hubSecretFor,
  lookEvery,
  publicBase,
  readHubQuestion,
  signUpDue,
  signUpForm,
  signedByHub,
  topicFor,
  videosOfMessage,
} from "./push";

// Made up for these tests. Not a real secret, channel or video.
const SECRET = "a made-up server secret for tests only";
const ANNA = "UCaaaaaaaaaaaaaaaaaaaaaa";
const BEN = "UCbbbbbbbbbbbbbbbbbbbbbb";
const BASE = "https://connect.example";
const now = new Date("2026-12-08T12:00:00Z");
const hours = (n: number) => new Date(now.getTime() + n * 3_600_000);

const entry = (video: string, channel: string) =>
  `<entry><id>yt:video:${video}</id><yt:videoId>${video}</yt:videoId><yt:channelId>${channel}</yt:channelId><title>Any title</title></entry>`;
const message = (...entries: string[]) => `<?xml version="1.0"?><feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns="http://www.w3.org/2005/Atom">${entries.join("")}</feed>`;

const asked = (channel: string, more: Record<string, string>) => {
  const params = new URL(callbackFor(BASE, channel, SECRET)).searchParams;
  for (const [name, value] of Object.entries(more)) params.set(name, value);
  return params;
};

describe("where the hub can reach Connect", () => {
  it("is the site's own https address", () => {
    expect(publicBase("https://connect.example/some/page")).toBe("https://connect.example");
  });
  it("is nowhere on a developer's computer, or without https", () => {
    for (const address of [undefined, "", "not an address", "http://connect.example", "https://localhost:3000", "https://localhost.", "https://127.0.0.1", "https://192.168.1.20:3000", "https://[::1]:3000", "https://app.localhost", "https://connect.test"]) {
      expect(publicBase(address)).toBeNull();
    }
  });
});

describe("the topic of a channel", () => {
  it("is read back from both spellings YouTube has used", () => {
    expect(channelOfTopic(topicFor(ANNA))).toBe(ANNA);
    expect(channelOfTopic(`https://www.youtube.com/feeds/videos.xml?channel_id=${ANNA}`)).toBe(ANNA);
  });
  it("is nothing for any other address", () => {
    for (const topic of [null, "", "nonsense", `http://www.youtube.com/xml/feeds/videos.xml?channel_id=${ANNA}`, `https://evil.example/xml/feeds/videos.xml?channel_id=${ANNA}`, "https://www.youtube.com/xml/feeds/videos.xml?channel_id=someone", `https://www.youtube.com/watch?channel_id=${ANNA}`]) {
      expect(channelOfTopic(topic)).toBeNull();
    }
  });
});

describe("the sign-up", () => {
  it("names the channel's list, our address for it, and a secret that is not in the address", () => {
    const form = signUpForm(ANNA, BASE, SECRET);
    expect(form.get("hub.mode")).toBe("subscribe");
    expect(form.get("hub.topic")).toBe(topicFor(ANNA));
    expect(form.get("hub.lease_seconds")).toBe(String(PUSH.leaseSeconds));
    const callback = form.get("hub.callback") ?? "";
    expect(callback.startsWith("https://connect.example/api/youtube/feed?")).toBe(true);
    expect(channelOfAddress(new URL(callback).searchParams, SECRET)).toBe(ANNA);
    const secret = form.get("hub.secret") ?? "";
    expect(secret).toBe(hubSecretFor(ANNA, SECRET));
    expect(secret.length).toBeLessThan(200);
    expect(callback.includes(secret)).toBe(false);
  });
  it("gives every channel its own address and secret", () => {
    expect(callbackFor(BASE, ANNA, SECRET)).not.toBe(callbackFor(BASE, BEN, SECRET));
    expect(hubSecretFor(ANNA, SECRET)).not.toBe(hubSecretFor(BEN, SECRET));
  });
});

describe("the hub asking back", () => {
  const good = { "hub.mode": "subscribe", "hub.topic": topicFor(ANNA), "hub.challenge": "random words", "hub.lease_seconds": "432000" };

  it("is read when the address, the topic and the rest fit", () => {
    expect(readHubQuestion(asked(ANNA, good), SECRET)).toEqual({ mode: "subscribe", channel: ANNA, challenge: "random words", leaseSeconds: 432000 });
    expect(readHubQuestion(asked(ANNA, { ...good, "hub.mode": "unsubscribe", "hub.lease_seconds": "" }), SECRET)).toEqual({ mode: "unsubscribe", channel: ANNA, challenge: "random words", leaseSeconds: 0 });
  });
  it("never believes a sign-up lasts longer than ten days", () => {
    expect(readHubQuestion(asked(ANNA, { ...good, "hub.lease_seconds": "99999999" }), SECRET)?.leaseSeconds).toBe(PUSH.leaseMostSeconds);
  });
  it("is not read with another channel's mark, a changed mark, or no mark", () => {
    const swapped = asked(BEN, good);
    swapped.set("c", ANNA);
    expect(readHubQuestion(swapped, SECRET)).toBeNull();
    const changed = asked(ANNA, good);
    changed.set("k", `${changed.get("k")}x`);
    expect(readHubQuestion(changed, SECRET)).toBeNull();
    expect(readHubQuestion(new URLSearchParams({ c: ANNA, ...good }), SECRET)).toBeNull();
  });
  it("is not read when the topic is another channel's, or something is missing", () => {
    expect(readHubQuestion(asked(ANNA, { ...good, "hub.topic": topicFor(BEN) }), SECRET)).toBeNull();
    expect(readHubQuestion(asked(ANNA, { ...good, "hub.mode": "denied" }), SECRET)).toBeNull();
    expect(readHubQuestion(asked(ANNA, { ...good, "hub.challenge": "" }), SECRET)).toBeNull();
    expect(readHubQuestion(asked(ANNA, { ...good, "hub.lease_seconds": "soon" }), SECRET)).toBeNull();
    expect(readHubQuestion(asked(ANNA, { ...good, "hub.lease_seconds": "0" }), SECRET)).toBeNull();
  });
});

describe("a message's signature", () => {
  const body = Buffer.from(message(entry("abcdefghijk", ANNA)));
  const signature = (channel: string, text: Uint8Array = body) => `sha1=${createHmac("sha1", hubSecretFor(channel, SECRET)).update(text).digest("hex")}`;

  it("is accepted when made with this channel's secret over exactly these bytes", () => {
    expect(signedByHub(body, signature(ANNA), ANNA, SECRET)).toBe(true);
    expect(signedByHub(body, signature(ANNA).toUpperCase().replace("SHA1", "sha1"), ANNA, SECRET)).toBe(true);
  });
  it("is refused when missing, misshapen, made for another channel, or the message was changed", () => {
    expect(signedByHub(body, null, ANNA, SECRET)).toBe(false);
    expect(signedByHub(body, "sha1=1234", ANNA, SECRET)).toBe(false);
    expect(signedByHub(body, signature(ANNA).replace("sha1=", "sha256="), ANNA, SECRET)).toBe(false);
    expect(signedByHub(body, signature(BEN), ANNA, SECRET)).toBe(false);
    expect(signedByHub(Buffer.from(`${body.toString()} `), signature(ANNA), ANNA, SECRET)).toBe(false);
  });
});

describe("the videos a message names", () => {
  it("are the ones of this channel, each once", () => {
    expect(videosOfMessage(message(entry("abcdefghijk", ANNA), entry("abcdefghijk", ANNA), entry("ABCDEFGH-_1", ANNA)), ANNA)).toEqual(["abcdefghijk", "ABCDEFGH-_1"]);
  });
  it("leave out another channel's video, a number of the wrong shape, and a deleted video's note", () => {
    const deleted = `<at:deleted-entry ref="yt:video:abcdefghijk" when="2026-12-08T10:00:00+00:00"><link href="https://www.youtube.com/watch?v=abcdefghijk"/></at:deleted-entry>`;
    expect(videosOfMessage(message(entry("abcdefghijk", BEN), entry("too-short", ANNA), deleted), ANNA)).toEqual([]);
    expect(videosOfMessage("", ANNA)).toEqual([]);
    expect(videosOfMessage("not a message at all", ANNA)).toEqual([]);
  });
  it("leave out an entry that names two videos or two channels", () => {
    const two = `<entry><yt:videoId>abcdefghijk</yt:videoId><yt:videoId>ABCDEFGHIJK</yt:videoId><yt:channelId>${ANNA}</yt:channelId></entry>`;
    expect(videosOfMessage(message(two), ANNA)).toEqual([]);
  });
  it("are never more than the most kept", () => {
    const many = Array.from({ length: 40 }, (_, n) => entry(`video${String(n).padStart(6, "0")}`, ANNA));
    expect(videosOfMessage(message(...many), ANNA)).toHaveLength(PUSH.hintsMost);
  });
});

describe("the hints kept for a channel", () => {
  it("hold no number twice", () => {
    expect(hintsWith(["a", "b"], ["b", "c"])).toEqual(["a", "b", "c"]);
  });
  it("are the newest ones when there are too many", () => {
    const kept = Array.from({ length: PUSH.hintsMost }, (_, n) => `old${n}`);
    const after = hintsWith(kept, ["new"]);
    expect(after).toHaveLength(PUSH.hintsMost);
    expect(after.at(-1)).toBe("new");
    expect(after).not.toContain("old0");
  });
});

describe("when a sign-up is due", () => {
  it("is at once for a channel never signed up", () => {
    expect(signUpDue({ pushUntil: null, pushAskedAt: null }, now)).toBe(true);
  });
  it("is not while the sign-up has more than a day left", () => {
    expect(signUpDue({ pushUntil: hours(25), pushAskedAt: null }, now)).toBe(false);
  });
  it("is again in its last day, and after it ran out", () => {
    expect(signUpDue({ pushUntil: hours(23), pushAskedAt: hours(-80) }, now)).toBe(true);
    expect(signUpDue({ pushUntil: hours(-5), pushAskedAt: hours(-80) }, now)).toBe(true);
  });
  it("waits an hour after the hub was asked, whatever came of it", () => {
    expect(signUpDue({ pushUntil: null, pushAskedAt: hours(-0.5) }, now)).toBe(false);
    expect(signUpDue({ pushUntil: null, pushAskedAt: hours(-1.5) }, now)).toBe(true);
  });
});

describe("how often a channel's list is read", () => {
  it("is once an hour while messages arrive for it", () => {
    expect(lookEvery({ pushUntil: hours(48) }, now, 15)).toBe(60);
  });
  it("is as before without a sign-up, or after it ran out", () => {
    expect(lookEvery({ pushUntil: null }, now, 15)).toBe(15);
    expect(lookEvery({ pushUntil: hours(-1) }, now, 15)).toBe(15);
  });
  it("is as before when the sign-up runs out before the next hourly reading would come", () => {
    expect(lookEvery({ pushUntil: hours(0.5) }, now, 15)).toBe(15);
  });
  it("is never more often than the usual wait asks for", () => {
    expect(lookEvery({ pushUntil: hours(48) }, now, 90)).toBe(90);
  });
});
