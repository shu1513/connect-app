import { afterEach, describe, expect, it, vi } from "vitest";
import { readYouTubePhoto, readYouTubePhotoAnswer, youtubePhotoOn } from "./youtube-photo";

// A made-up channel number of the right shape, and a made-up key: nothing here is a real one.
const CHANNEL = "UCabcdefghijklmnopqrstuv";
const OTHER = "UCzyxwvutsrqponmlkjihgfe";
const answer = (thumbnails: unknown, id: string = CHANNEL) => JSON.stringify({ items: [{ id, snippet: { title: "Anna", thumbnails } }] });
const at = (size: string) => `https://yt3.ggpht.com/abc=${size}`;

describe("Google's answer about a channel's picture (plans/129)", () => {
  it("takes the largest picture Google names: high, then medium, then default", () => {
    const all = { default: { url: at("s88") }, medium: { url: at("s240") }, high: { url: at("s800") } };
    expect(readYouTubePhotoAnswer(200, answer(all), CHANNEL)).toEqual({ kind: "picture", accountId: CHANNEL, address: at("s800") });
    expect(readYouTubePhotoAnswer(200, answer({ default: all.default, medium: all.medium }), CHANNEL)).toEqual({ kind: "picture", accountId: CHANNEL, address: at("s240") });
    expect(readYouTubePhotoAnswer(200, answer({ default: all.default }), CHANNEL)).toEqual({ kind: "picture", accountId: CHANNEL, address: at("s88") });
  });

  it("a channel that is gone, and a channel without a picture", () => {
    expect(readYouTubePhotoAnswer(200, JSON.stringify({ items: [] }), CHANNEL)).toEqual({ kind: "no_account" });
    expect(readYouTubePhotoAnswer(200, JSON.stringify({ kind: "youtube#channelListResponse" }), CHANNEL)).toEqual({ kind: "no_account" });
    expect(readYouTubePhotoAnswer(200, answer(undefined), CHANNEL)).toEqual({ kind: "no_picture" });
    expect(readYouTubePhotoAnswer(200, answer({}), CHANNEL)).toEqual({ kind: "no_picture" });
    expect(readYouTubePhotoAnswer(200, answer({ high: { url: "" } }), CHANNEL)).toEqual({ kind: "no_picture" });
  });

  it("an answer about another channel, or one that cannot be read, is never taken", () => {
    expect(readYouTubePhotoAnswer(200, answer({ high: { url: at("s800") } }, OTHER), CHANNEL)).toEqual({ kind: "unavailable" });
    expect(readYouTubePhotoAnswer(200, JSON.stringify({ items: [{ id: CHANNEL }, { id: OTHER }] }), CHANNEL)).toEqual({ kind: "unavailable" });
    expect(readYouTubePhotoAnswer(200, JSON.stringify({ items: "x" }), CHANNEL)).toEqual({ kind: "unavailable" });
    for (const body of ["", "not json", "[]", "null"]) expect(readYouTubePhotoAnswer(200, body, CHANNEL), body).toEqual({ kind: "unavailable" });
  });

  it("tells a used-up allowance from a key Google does not accept, and both from anything else", () => {
    // Google's four words for an allowance that is used up.
    for (const reason of ["quotaExceeded", "dailyLimitExceeded", "rateLimitExceeded", "userRateLimitExceeded"]) {
      const quota = JSON.stringify({ error: { code: 403, errors: [{ reason }] } });
      expect(readYouTubePhotoAnswer(403, quota, CHANNEL), reason).toEqual({ kind: "too_often", code: 403 });
    }
    expect(readYouTubePhotoAnswer(429, "", CHANNEL)).toEqual({ kind: "too_often", code: 429 });
    for (const status of [400, 401, 403]) expect(readYouTubePhotoAnswer(status, JSON.stringify({ error: { code: status } }), CHANNEL)).toEqual({ kind: "refused", code: status });
    for (const status of [404, 500, 503]) expect(readYouTubePhotoAnswer(status, "", CHANNEL)).toEqual({ kind: "unavailable", code: status });
  });
});

describe("asking Google for a channel's picture (plans/129)", () => {
  const names = ["YOUTUBE_API_KEY", "YOUTUBE_SIGN_IN", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "BETTER_AUTH_SECRET", "PUBLIC_APP_URL", "BETTER_AUTH_URL"];
  const before = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  afterEach(() => {
    for (const name of names) {
      if (before[name] === undefined) delete process.env[name];
      else process.env[name] = before[name];
    }
    vi.unstubAllGlobals();
  });
  const signInOn = { YOUTUBE_SIGN_IN: "on", GOOGLE_CLIENT_ID: "i", GOOGLE_CLIENT_SECRET: "s", BETTER_AUTH_SECRET: "x", PUBLIC_APP_URL: "https://connect.example" };

  it("is on only with the sign-in switched on and Connect's own key set", () => {
    for (const name of names) delete process.env[name];
    expect(youtubePhotoOn()).toBe(false);
    Object.assign(process.env, signInOn);
    expect(youtubePhotoOn()).toBe(false);
    process.env.YOUTUBE_API_KEY = "made-up-key-0123456789";
    expect(youtubePhotoOn()).toBe(true);
    delete process.env.YOUTUBE_SIGN_IN;
    expect(youtubePhotoOn()).toBe(false);
  });

  it("asks by the channel's number only, with the key in a header and never in the address", async () => {
    process.env.YOUTUBE_API_KEY = "made-up-key-0123456789";
    const sent: Array<{ url: string; headers: Record<string, string> }> = [];
    vi.stubGlobal("fetch", async (url: URL, init: { headers: Record<string, string> }) => {
      sent.push({ url: String(url), headers: init.headers });
      return new Response(answer({ high: { url: at("s800") } }), { status: 200 });
    });
    expect(await readYouTubePhoto(CHANNEL)).toEqual({ kind: "picture", accountId: CHANNEL, address: at("s800") });
    expect(sent).toEqual([{ url: `https://www.googleapis.com/youtube/v3/channels?part=snippet&id=${CHANNEL}`, headers: { "x-goog-api-key": "made-up-key-0123456789" } }]);
    expect(sent[0].url).not.toContain("made-up-key");
  });

  it("asks nothing without a key, or for anything that is not a channel's number", async () => {
    let asked = 0;
    vi.stubGlobal("fetch", async () => {
      asked += 1;
      return new Response("{}", { status: 200 });
    });
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    delete process.env.YOUTUBE_API_KEY;
    expect(await readYouTubePhoto(CHANNEL)).toEqual({ kind: "unavailable" });
    process.env.YOUTUBE_API_KEY = "made-up-key-0123456789";
    for (const notOne of ["", "anna", "@anna", `${CHANNEL}&mine=true`, `${CHANNEL}x`, "UC123"]) expect(await readYouTubePhoto(notOne), notOne).toEqual({ kind: "unavailable" });
    expect(asked).toBe(0);
    quiet.mockRestore();
  });
});
