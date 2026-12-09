import { afterEach, describe, expect, it } from "vitest";
import { readNote, writeNote } from "./login-note";
import { accountIntro, ACCOUNT_WORDS } from "./hosting-words";
import { hasScope, readChannelAnswer, readLoginNote, readTokenAnswer, writeLoginNote, YOUTUBE_SCOPE, youtubeChannelFor, youtubeLoginUrl, youtubeSettings, type YouTubeSend, type YouTubeSettings } from "./youtube";

const SETTINGS: YouTubeSettings = { clientId: "our-id", clientSecret: "our-secret", returnUrl: "https://connect.example/api/social/youtube/return", signingSecret: "s3cret" };
const CHANNEL = "UCabcdefghijklmnopqrstuv";
const token = (more: Record<string, unknown> = {}) => JSON.stringify({ access_token: "short-lived", expires_in: 3599, scope: YOUTUBE_SCOPE, token_type: "Bearer", ...more });
const channels = (items: unknown) => JSON.stringify({ kind: "youtube#channelListResponse", pageInfo: { totalResults: 1, resultsPerPage: 5 }, items });
const refusal = (code: number, reason: string) => JSON.stringify({ error: { code, message: "no", errors: [{ message: "no", domain: "global", reason }], status: "X" } });

describe("youtubeSettings", () => {
  const before = { ...process.env };
  afterEach(() => {
    process.env = { ...before };
  });
  const set = (values: Record<string, string | undefined>) => {
    for (const name of ["YOUTUBE_SIGN_IN", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "BETTER_AUTH_SECRET", "PUBLIC_APP_URL", "BETTER_AUTH_URL"]) delete process.env[name];
    for (const [name, value] of Object.entries(values)) if (value !== undefined) process.env[name] = value;
  };
  const on = { YOUTUBE_SIGN_IN: "on", GOOGLE_CLIENT_ID: "i", GOOGLE_CLIENT_SECRET: "s", BETTER_AUTH_SECRET: "x", PUBLIC_APP_URL: "https://connect.example/" };

  it("is on with the switch, both keys and an https address", () => {
    set(on);
    expect(youtubeSettings()).toEqual({ clientId: "i", clientSecret: "s", returnUrl: "https://connect.example/api/social/youtube/return", signingSecret: "x" });
  });
  it("is off without the founder's switch, whatever else is there: the keys of Sign in with Google alone say nothing", () => {
    for (const value of [undefined, "", "off", "yes", "1"]) {
      set({ ...on, YOUTUBE_SIGN_IN: value });
      expect(youtubeSettings()).toBeNull();
    }
    set({ ...on, YOUTUBE_SIGN_IN: " ON " });
    expect(youtubeSettings()).not.toBeNull();
  });
  it("is off when a key, the signing secret or the address is missing", () => {
    for (const missing of ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "BETTER_AUTH_SECRET", "PUBLIC_APP_URL"]) {
      set({ ...on, [missing]: undefined });
      expect(youtubeSettings()).toBeNull();
    }
  });
  it("takes http only for one's own computer, as Google does", () => {
    set({ ...on, PUBLIC_APP_URL: "http://localhost:3000" });
    expect(youtubeSettings()?.returnUrl).toBe("http://localhost:3000/api/social/youtube/return");
    for (const address of ["http://connect.example", "http://localhost.evil.example", "https://connect.example/path", "https://user@connect.example", "https://connect.example/?a=1", "not an address"]) {
      set({ ...on, PUBLIC_APP_URL: address });
      expect(youtubeSettings()).toBeNull();
    }
  });
});

describe("the address at Google", () => {
  it("asks for the right to read only, for one short-lived key, and always asks which account", () => {
    const url = new URL(youtubeLoginUrl({ clientId: "our-id", returnUrl: SETTINGS.returnUrl, state: "value" }));
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: "our-id",
      redirect_uri: SETTINGS.returnUrl,
      response_type: "code",
      scope: "https://www.googleapis.com/auth/youtube.readonly",
      access_type: "online",
      prompt: "select_account",
      state: "value",
    });
    expect(url.toString()).not.toContain("our-secret");
  });
});

describe("the note in the browser", () => {
  const now = new Date("2026-12-08T12:00:00Z");
  const later = new Date(now.getTime() + 10 * 60_000);
  it("is read back by the one who wrote it, in time", () => {
    const note = writeLoginNote({ state: "v", userId: "user_1", expiresAt: later }, "s3cret");
    expect(readLoginNote(note, "s3cret", now)).toEqual({ state: "v", userId: "user_1" });
    expect(readLoginNote(note, "s3cret", new Date(later.getTime() + 1))).toBeNull();
    expect(readLoginNote(note, "another", now)).toBeNull();
    expect(readLoginNote(`${note}x`, "s3cret", now)).toBeNull();
  });
  it("is not accepted as a note of TikTok's or Instagram's sign-in, nor theirs as this one", () => {
    const mine = writeLoginNote({ state: "v", userId: "user_1", expiresAt: later }, "s3cret");
    expect(readNote("tiktok-login", mine, "s3cret", now)).toBeNull();
    expect(readNote("instagram-login", mine, "s3cret", now)).toBeNull();
    expect(readLoginNote(writeNote("tiktok-login", { state: "v", userId: "user_1", expiresAt: later }, "s3cret"), "s3cret", now)).toBeNull();
  });
});

describe("the permission", () => {
  it("must be among those Google gave, which it lists with spaces", () => {
    expect(hasScope(YOUTUBE_SCOPE)).toBe(true);
    expect(hasScope(`openid ${YOUTUBE_SCOPE} email`)).toBe(true);
    expect(hasScope("openid email")).toBe(false);
    expect(hasScope(`${YOUTUBE_SCOPE}.more`)).toBe(false);
    expect(hasScope(null)).toBe(false);
    expect(hasScope("")).toBe(false);
  });
});

describe("Google's answer to the one-time code", () => {
  it("gives the key when the permission came with it", () => {
    expect(readTokenAnswer(token())).toEqual({ kind: "key", accessToken: "short-lived" });
  });
  it("gives no key when she unticked the permission on Google's screen", () => {
    expect(readTokenAnswer(token({ scope: "openid email" }))).toEqual({ kind: "failed", reason: "permission missing" });
  });
  it("tells our own set-up's refusals from a code that was not accepted", () => {
    for (const ours of ["invalid_client", "unauthorized_client", "invalid_scope", "redirect_uri_mismatch"]) expect(readTokenAnswer(JSON.stringify({ error: ours }))).toEqual({ kind: "refused", reason: ours });
    expect(readTokenAnswer(JSON.stringify({ error: "invalid_grant", error_description: "Bad Request" }))).toEqual({ kind: "failed", reason: "the code was not accepted" });
    expect(readTokenAnswer(JSON.stringify({ error: "invalid_request" }))).toEqual({ kind: "failed", reason: "the code was not accepted" });
  });
  it("fails on anything that is not such an answer", () => {
    for (const body of ["", "<html>", "[]", "null", JSON.stringify({}), JSON.stringify({ access_token: "", scope: YOUTUBE_SCOPE }), JSON.stringify({ access_token: 5, scope: YOUTUBE_SCOPE })]) {
      expect(readTokenAnswer(body)).toEqual({ kind: "failed", reason: "an answer that could not be read" });
    }
  });
});

describe("Google's answer to \"which channel is this key for\"", () => {
  it("gives the channel's lasting number and its @name, never its title", () => {
    expect(readChannelAnswer(channels([{ id: CHANNEL, snippet: { title: "Anna's Kitchen", customUrl: "@Anna.Cooks" } }]))).toEqual({ kind: "channel", channelId: CHANNEL, username: "Anna.Cooks" });
  });
  it("says so when the Google account has no channel", () => {
    expect(readChannelAnswer(JSON.stringify({ kind: "youtube#channelListResponse", pageInfo: { totalResults: 0, resultsPerPage: 5 } }))).toEqual({ kind: "no_channel" });
    expect(readChannelAnswer(channels([]))).toEqual({ kind: "no_channel" });
    expect(readChannelAnswer(refusal(401, "youtubeSignupRequired"))).toEqual({ kind: "no_channel" });
  });
  it("says so when the channel's @name is one Connect cannot keep", () => {
    // (A value without the "@" is an older kind of address of the channel, not its @name.)
    for (const customUrl of [undefined, "", "@ab", "@анна", "@name with space", `@${"a".repeat(31)}`, 7, "AnnaCooks", "c/AnnaCooks", "@@anna"]) {
      expect(readChannelAnswer(channels([{ id: CHANNEL, snippet: { title: "T", customUrl } }]))).toEqual({ kind: "no_name" });
    }
    expect(readChannelAnswer(channels([{ id: CHANNEL }]))).toEqual({ kind: "no_name" });
  });
  it("takes no channel when the number is not a channel's number, or when more than one came", () => {
    for (const id of [undefined, "", "UCshort", `UD${CHANNEL.slice(2)}`, `${CHANNEL}x`, 5]) {
      expect(readChannelAnswer(channels([{ id, snippet: { customUrl: "@anna" } }]))).toEqual({ kind: "failed", reason: "no channel number" });
    }
    expect(readChannelAnswer(channels([{ id: CHANNEL, snippet: { customUrl: "@anna" } }, { id: CHANNEL, snippet: { customUrl: "@anna2" } }]))).toEqual({ kind: "failed", reason: "an answer that could not be read" });
    expect(readChannelAnswer(channels("one"))).toEqual({ kind: "failed", reason: "an answer that could not be read" });
    expect(readChannelAnswer(channels([null]))).toEqual({ kind: "failed", reason: "an answer that could not be read" });
  });
  it("tells our own set-up's refusals from a key that was not accepted", () => {
    expect(readChannelAnswer(refusal(403, "accessNotConfigured"))).toEqual({ kind: "refused", reason: "service_off" });
    expect(readChannelAnswer(refusal(403, "quotaExceeded"))).toEqual({ kind: "refused", reason: "allowance_used_up" });
    expect(readChannelAnswer(refusal(403, "insufficientPermissions"))).toEqual({ kind: "failed", reason: "permission missing" });
    // Seen for real on 8 December 2026, with a made-up key.
    expect(readChannelAnswer(refusal(401, "authError"))).toEqual({ kind: "failed", reason: "the key was not accepted" });
    expect(readChannelAnswer(JSON.stringify({ error: "something" }))).toEqual({ kind: "failed", reason: "the key was not accepted" });
    expect(readChannelAnswer("<html>")).toEqual({ kind: "failed", reason: "an answer that could not be read" });
  });
});

describe("youtubeChannelFor", () => {
  type Sent = { url: string; method: string; headers?: Record<string, string>; body?: string };
  const talk = (answers: Array<string | null>) => {
    const sent: Sent[] = [];
    const transport: YouTubeSend = async (url, request) => {
      sent.push({ url, ...request });
      return answers[sent.length - 1] ?? null;
    };
    return { sent, transport };
  };

  it("swaps the code, asks once, and keeps our secret and the key out of every address", async () => {
    const { sent, transport } = talk([token(), channels([{ id: CHANNEL, snippet: { customUrl: "@anna" } }])]);
    expect(await youtubeChannelFor("one-time", SETTINGS, transport)).toEqual({ kind: "channel", channelId: CHANNEL, username: "anna" });
    expect(sent).toHaveLength(2);
    expect(sent[0].url).toBe("https://oauth2.googleapis.com/token");
    expect(sent[0].method).toBe("POST");
    expect(sent[0].headers).toEqual({ "content-type": "application/x-www-form-urlencoded" });
    expect(Object.fromEntries(new URLSearchParams(sent[0].body))).toEqual({ client_id: "our-id", client_secret: "our-secret", code: "one-time", grant_type: "authorization_code", redirect_uri: SETTINGS.returnUrl });
    expect(sent[1].url).toBe("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true");
    expect(sent[1].method).toBe("GET");
    expect(sent[1].headers).toEqual({ authorization: "Bearer short-lived" });
    for (const one of sent) {
      expect(one.url).not.toContain("our-secret");
      expect(one.url).not.toContain("short-lived");
    }
  });
  it("asks nothing more when no key came", async () => {
    for (const first of [null, JSON.stringify({ error: "invalid_grant" }), JSON.stringify({ error: "invalid_client" }), token({ scope: "openid" })]) {
      const { sent, transport } = talk([first]);
      expect((await youtubeChannelFor("one-time", SETTINGS, transport)).kind).not.toBe("channel");
      expect(sent).toHaveLength(1);
    }
  });
  it("fails when Google does not answer the second question", async () => {
    const { transport } = talk([token(), null]);
    expect(await youtubeChannelFor("one-time", SETTINGS, transport)).toEqual({ kind: "failed", reason: "no answer" });
  });
});

describe("the words", () => {
  it("drop the code on YouTube from the introduction while a channel is proven by signing in, and nothing else", () => {
    expect(ACCOUNT_WORDS.intro).toContain("(on YouTube, the channel's description)");
    expect(accountIntro(false)).toBe(ACCOUNT_WORDS.intro);
    expect(accountIntro(true)).not.toContain("the channel's description");
    expect(accountIntro(true).length).toBe(ACCOUNT_WORDS.intro.length - " (on YouTube, the channel's description)".length);
  });
});
