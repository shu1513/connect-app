import { afterEach, describe, expect, it, vi } from "vitest";
import { readInstagramPhoto, readInstagramPhotoAnswer } from "./bio-check";
import { fetchPicture } from "./photo-fetch";
import { PHOTO, PICTURE_SERVERS, pictureAddress, sameAccount, serverFamily } from "./photo-rules";
import { photoNotice } from "./photo-words";

const PICTURE = "https://scontent-lax7-1.xx.fbcdn.net/v/t51.2885-15/1234_n.jpg?_nc_cat=1&oe=6920A1B2";

describe("readInstagramPhotoAnswer", () => {
  // The shape seen for real on 19 November 2026: our own account's number outside, the asked account's inside.
  const good = (found: object) => JSON.stringify({ business_discovery: { id: "17841400039600391", ...found }, id: "17841401929457335" });

  it("reads the account's own number and the picture's address from the same answer", () => {
    expect(readInstagramPhotoAnswer(good({ username: "jane.doe", profile_picture_url: PICTURE }), "jane.doe")).toEqual({ kind: "picture", accountId: "17841400039600391", address: PICTURE });
    expect(readInstagramPhotoAnswer(good({ username: "Jane.Doe", profile_picture_url: PICTURE }), "jane.doe").kind).toBe("picture");
  });

  it("an answer about a different account is not used", () => {
    expect(readInstagramPhotoAnswer(good({ username: "someone.else", profile_picture_url: PICTURE }), "jane.doe")).toEqual({ kind: "unavailable" });
  });

  it("an answer without the account's number, or with one that is not a number, is not used", () => {
    expect(readInstagramPhotoAnswer(JSON.stringify({ business_discovery: { username: "jane", profile_picture_url: PICTURE }, id: "17841401929457335" }), "jane")).toEqual({ kind: "unavailable" });
    for (const id of [17841400039600391, "", "abc", "1784140003960039117841400039600391", null]) {
      expect(readInstagramPhotoAnswer(good({ id, username: "jane", profile_picture_url: PICTURE }), "jane")).toEqual({ kind: "unavailable" });
    }
  });

  it("an account that shows no picture is 'no picture'; a picture field of another kind is not used", () => {
    expect(readInstagramPhotoAnswer(good({ username: "jane" }), "jane")).toEqual({ kind: "no_picture" });
    for (const value of [null, 7, "", ["x"], "x".repeat(2001)]) expect(readInstagramPhotoAnswer(good({ username: "jane", profile_picture_url: value }), "jane")).toEqual({ kind: "unavailable" });
  });

  it("Meta's failures are told apart exactly as for a bio", () => {
    expect(readInstagramPhotoAnswer(JSON.stringify({ error: { code: 110, error_subcode: 2207013 } }), "zz_no_such")).toEqual({ kind: "no_account" });
    expect(readInstagramPhotoAnswer(JSON.stringify({ error: { code: 190 } }), "jane")).toEqual({ kind: "refused", code: 190 });
    expect(readInstagramPhotoAnswer(JSON.stringify({ error: { code: 4 } }), "jane")).toEqual({ kind: "too_often", code: 4 });
    for (const body of ["", "<html>Sorry</html>", "null", "[]", "{}"]) expect(readInstagramPhotoAnswer(body, "jane").kind).toBe("unavailable");
  });
});

describe("pictureAddress", () => {
  const servers = PICTURE_SERVERS.instagram;

  it("takes an https address on one of Meta's picture servers", () => {
    expect(pictureAddress(PICTURE, servers)?.hostname).toBe("scontent-lax7-1.xx.fbcdn.net");
    expect(pictureAddress("https://SCONTENT.xx.FBCDN.net/a.jpg", servers)?.hostname).toBe("scontent.xx.fbcdn.net");
  });

  it("refuses every other server, also ones made to look alike", () => {
    for (const address of [
      "https://evilfbcdn.net/a.jpg",
      "https://fbcdn.net.example.com/a.jpg",
      "https://example.com/fbcdn.net/a.jpg",
      "https://example.com/?x=.fbcdn.net",
      "https://fbcdn.net/a.jpg",
      "https://scontent.fbcdn.net./a.jpg",
      "https://127.0.0.1/a.jpg",
      "https://[::1]/a.jpg",
      "https://localhost/a.jpg",
      "https://scontent.cdninstagram.com/a.jpg",
    ]) {
      expect(pictureAddress(address, servers), address).toBeNull();
    }
  });

  it("refuses http, a name and password, a port of its own, and what is not an address", () => {
    for (const address of [
      "http://scontent.xx.fbcdn.net/a.jpg",
      "https://user:pass@scontent.xx.fbcdn.net/a.jpg",
      "https://user@scontent.xx.fbcdn.net/a.jpg",
      "https://scontent.xx.fbcdn.net:8443/a.jpg",
      "ftp://scontent.xx.fbcdn.net/a.jpg",
      "data:image/jpeg;base64,AAAA",
      "//scontent.xx.fbcdn.net/a.jpg",
      "",
      "not an address",
    ]) {
      expect(pictureAddress(address, servers), address).toBeNull();
    }
  });

  it("with no servers listed, no address is taken at all", () => {
    expect(pictureAddress(PICTURE, [])).toBeNull();
  });

  it("TikTok's picture servers, and not their look-alikes or Meta's", () => {
    const tiktok = PICTURE_SERVERS.tiktok;
    // The server in TikTok's own example of an answer.
    expect(pictureAddress("https://p19-sign.tiktokcdn-us.com/tos-avt-0068-tx/b17f~c5_1080x1080.jpeg?x-expires=1", tiktok)?.hostname).toBe("p19-sign.tiktokcdn-us.com");
    expect(pictureAddress("https://p16-sign-va.tiktokcdn.com/tos-maliva-avt-0068/a.jpeg", tiktok)?.hostname).toBe("p16-sign-va.tiktokcdn.com");
    for (const address of [
      "https://tiktokcdn.com/a.jpeg",
      "https://eviltiktokcdn.com/a.jpeg",
      "https://p16.tiktokcdn.com.example.com/a.jpeg",
      "https://p16.tiktokcdn-us.com.example.com/a.jpeg",
      "https://p16.tiktokcdn-eu.com/a.jpeg",
      "https://www.tiktok.com/a.jpeg",
      "http://p16-sign-va.tiktokcdn.com/a.jpeg",
      PICTURE,
    ]) {
      expect(pictureAddress(address, tiktok), address).toBeNull();
    }
    // And a TikTok address is not one of Instagram's.
    expect(pictureAddress("https://p16-sign-va.tiktokcdn.com/a.jpeg", servers)).toBeNull();
  });

  it("YouTube's picture servers, and not their look-alikes (plans/129)", () => {
    const youtube = PICTURE_SERVERS.youtube;
    // The two families Google serves a channel's picture from.
    expect(pictureAddress("https://yt3.ggpht.com/ytc/AIdro_abc=s800-c-k-c0x00ffffff-no-rj", youtube)?.hostname).toBe("yt3.ggpht.com");
    expect(pictureAddress("https://yt3.googleusercontent.com/abc=s800-c-k-c0x00ffffff-no-rj", youtube)?.hostname).toBe("yt3.googleusercontent.com");
    for (const address of [
      "https://ggpht.com/a",
      "https://evilggpht.com/a",
      "https://yt3.ggpht.com.example.com/a",
      "https://yt3.googleusercontent.com.example.com/a",
      "https://www.youtube.com/a.jpg",
      "https://www.googleapis.com/a.jpg",
      "http://yt3.ggpht.com/a",
      PICTURE,
    ]) {
      expect(pictureAddress(address, youtube), address).toBeNull();
    }
    // And a YouTube address is not one of Instagram's or TikTok's.
    expect(pictureAddress("https://yt3.ggpht.com/a", servers)).toBeNull();
    expect(pictureAddress("https://yt3.ggpht.com/a", PICTURE_SERVERS.tiktok)).toBeNull();
  });

  it("only the last two parts of a server's name are ever written down", () => {
    expect(serverFamily("https://a.b.example.com/secret/path?key=1")).toBe("example.com");
    expect(serverFamily("nonsense")).toBe("not an address");
  });
});

describe("sameAccount", () => {
  const photo = { sourceNameKey: "jane.doe", sourceAccountId: "111" };

  it("no confirmed entry on that network: the photo has no account", () => {
    expect(sameAccount(photo, null)).toBe(false);
  });

  it("an entry proven by signing in decides by its number, whatever the name", () => {
    expect(sameAccount(photo, { nameKey: "jane.doe", providerAccountId: "111" })).toBe(true);
    expect(sameAccount(photo, { nameKey: "jane.new", providerAccountId: "111" })).toBe(true);
    // The same name, now another account.
    expect(sameAccount(photo, { nameKey: "jane.doe", providerAccountId: "222" })).toBe(false);
  });

  it("an entry proven with the code decides by its name", () => {
    expect(sameAccount(photo, { nameKey: "jane.doe", providerAccountId: null })).toBe(true);
    expect(sameAccount(photo, { nameKey: "someone.else", providerAccountId: null })).toBe(false);
  });
});

describe("fetchPicture", () => {
  const address = new URL(PICTURE);
  const answerOf = (pieces: Uint8Array[], init: ResponseInit = {}, gap = 0) =>
    new Response(
      new ReadableStream<Uint8Array>({
        async start(controller) {
          for (const piece of pieces) {
            if (gap) await new Promise((resolve) => setTimeout(resolve, gap));
            controller.enqueue(piece);
          }
          controller.close();
        },
      }),
      init,
    );

  it("gives the bytes of a good answer, and asks without a key, a cookie or a redirect", async () => {
    let asked: RequestInit | undefined;
    const bytes = await fetchPicture(address, {
      transport: async (_address, init) => {
        asked = init;
        return answerOf([new Uint8Array([1, 2]), new Uint8Array([3])]);
      },
    });
    expect(bytes && [...bytes]).toEqual([1, 2, 3]);
    expect(asked?.redirect).toBe("error");
    expect(asked?.credentials).toBe("omit");
    expect(asked?.cache).toBe("no-store");
    expect(asked?.headers).toBeUndefined();
  });

  it("another answer than 200, an empty one, and no connection give nothing", async () => {
    for (const status of [204, 206, 301, 302, 404, 500]) expect(await fetchPicture(address, { transport: async () => new Response(status === 204 ? null : "x", { status }) })).toBeNull();
    expect(await fetchPicture(address, { transport: async () => answerOf([]) })).toBeNull();
    expect(
      await fetchPicture(address, {
        transport: async () => {
          throw new TypeError("fetch failed");
        },
      }),
    ).toBeNull();
  });

  it("a picture that is too large is dropped, whether it says so or not", async () => {
    const piece = new Uint8Array(600);
    expect(await fetchPicture(address, { maxBytes: 1000, transport: async () => answerOf([piece], { headers: { "content-length": "5000" } }) })).toBeNull();
    expect(await fetchPicture(address, { maxBytes: 1000, transport: async () => answerOf([piece, piece]) })).toBeNull();
    expect((await fetchPicture(address, { maxBytes: 1000, transport: async () => answerOf([piece]) }))?.length).toBe(600);
  });

  it("the time limit covers the reading too", async () => {
    const slow: Parameters<typeof fetchPicture>[1] = {
      withinMs: 40,
      transport: async (_address, init) => {
        const body = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new Uint8Array([1]));
            // The rest never comes; the reading ends when the request is stopped.
            init.signal?.addEventListener("abort", () => controller.error(new DOMException("stopped", "AbortError")));
          },
        });
        return new Response(body);
      },
    };
    expect(await fetchPicture(address, slow)).toBeNull();
  });

  it("the limits are the plan's", () => {
    expect(PHOTO.triesPerDay).toBe(5);
    expect(PHOTO.fetchMaxBytes).toBe(5 * 1024 * 1024);
    expect(PHOTO.fetchWithinMs).toBe(8000);
  });
});

describe("readInstagramPhoto: how Meta's answer is read", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    // Also the stand-in for console.error, so a later test does not lose what is written there.
    vi.restoreAllMocks();
  });
  const withSettings = () => {
    vi.stubEnv("INSTAGRAM_CHECK_TOKEN", "a-pretend-key");
    vi.stubEnv("INSTAGRAM_CHECK_ACCOUNT_ID", "17841401929457335");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  };
  const inPieces = (text: string, size: number) =>
    new Response(
      new ReadableStream<Uint8Array>({
        start(controller) {
          const bytes = new TextEncoder().encode(text);
          for (let at = 0; at < bytes.length; at += size) controller.enqueue(bytes.slice(at, at + size));
          controller.close();
        },
      }),
    );
  const good = JSON.stringify({ business_discovery: { id: "17841400039600391", username: "jane.doe", profile_picture_url: PICTURE }, id: "17841401929457335" });

  it("an answer that arrives in many small pieces is put together and read; the key goes in a header, never in the address", async () => {
    withSettings();
    let asked: { address: string; init?: RequestInit } | undefined;
    vi.stubGlobal("fetch", async (address: URL, init?: RequestInit) => {
      asked = { address: String(address), init };
      return inPieces(good, 7);
    });
    expect(await readInstagramPhoto("jane.doe")).toEqual({ kind: "picture", accountId: "17841400039600391", address: PICTURE });
    expect(asked?.address).toContain("business_discovery.username%28jane.doe%29%7Bid%2Cusername%2Cprofile_picture_url%7D");
    expect(asked?.address).not.toContain("a-pretend-key");
    expect((asked?.init?.headers as Record<string, string>).authorization).toBe("Bearer a-pretend-key");
    expect(asked?.init?.redirect).toBe("error");
  });

  it("a mark at the very start that only says \"this is UTF-8\" does not spoil the answer", async () => {
    withSettings();
    vi.stubGlobal("fetch", async () => inPieces(`\uFEFF${good}`, 11));
    expect(await readInstagramPhoto("jane.doe")).toEqual({ kind: "picture", accountId: "17841400039600391", address: PICTURE });
  });

  it("an answer longer than any real one is dropped while it is being read", async () => {
    withSettings();
    let pulled = 0;
    vi.stubGlobal(
      "fetch",
      async () =>
        new Response(
          new ReadableStream<Uint8Array>({
            pull(controller) {
              pulled++;
              // It never ends by itself: only the reader's own limit stops it.
              controller.enqueue(new Uint8Array(64 * 1024).fill(32));
            },
          }),
        ),
    );
    expect(await readInstagramPhoto("jane.doe")).toEqual({ kind: "unavailable" });
    expect(pulled).toBeLessThan(20);
  });

  it("without the settings, or for a name that is not a name, nothing is asked", async () => {
    let asked = 0;
    vi.stubGlobal("fetch", async () => (asked++, inPieces(good, 100)));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubEnv("INSTAGRAM_CHECK_TOKEN", "");
    vi.stubEnv("INSTAGRAM_CHECK_ACCOUNT_ID", "");
    expect(await readInstagramPhoto("jane.doe")).toEqual({ kind: "unavailable" });
    withSettings();
    expect(await readInstagramPhoto("jane doe){biography}")).toEqual({ kind: "unavailable" });
    expect(asked).toBe(0);
  });
});

describe("photoNotice: the sentence a host is told", () => {
  const outcomes = ["shown", "not_accepted", "refused_before", "no_picture", "not_fetched", "unusable", "not_checked", "stopped", "cannot", "locked", "no_account", "running", "limit", "busy", "no_checker", "place_taken", "failed", "other_account", "taken_account", "already_returned"] as const;

  it("has a sentence for every outcome but a photo that passed, for both networks, and never names the wrong network", () => {
    for (const outcome of outcomes.filter((one) => one !== "shown")) {
      const instagram = photoNotice({ outcome }, "instagram");
      const tiktok = photoNotice({ outcome }, "tiktok");
      const youtube = photoNotice({ outcome }, "youtube");
      expect(instagram.length, outcome).toBeGreaterThan(20);
      expect(tiktok.length, outcome).toBeGreaterThan(20);
      expect(youtube.length, outcome).toBeGreaterThan(20);
      expect(tiktok, outcome).not.toContain("Instagram");
      expect(youtube, outcome).not.toContain("Instagram");
      if (outcome !== "running") expect(youtube, outcome).not.toContain("TikTok");
      // (The one sentence about a try under way is the same for both, and tells a host what to do if they were sent to TikTok.)
      if (outcome !== "running") expect(instagram, outcome).not.toContain("TikTok");
    }
  });

  it("says so when a refusal took down the photo the host had, and gives the reason a picture cannot be used", () => {
    expect(photoNotice({ outcome: "not_accepted" }, "tiktok")).toBe("That photo did not pass the check. Please use another photo.");
    expect(photoNotice({ outcome: "not_accepted", tookDown: true }, "tiktok")).toContain("so it was taken down");
    expect(photoNotice({ outcome: "unusable", detail: "That picture is too small." }, "instagram")).toBe("Your profile picture cannot be used. That picture is too small.");
    expect(photoNotice({ outcome: "limit" }, "instagram")).toContain(String(PHOTO.triesPerDay));
  });

  it("is said to a host and to a customer alike: no sentence speaks of a page or of another host (plans/129)", () => {
    for (const network of ["instagram", "tiktok", "youtube"] as const) {
      for (const outcome of outcomes) {
        const said = photoNotice({ outcome }, network);
        for (const word of ["your page", "another host", "Confirm your", "host profile"]) expect(said, `${network} ${outcome}`).not.toContain(word);
      }
      expect(photoNotice({ outcome: "no_account" }, network)).toBe(`Connect your ${{ instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube" }[network]} account first.`);
    }
    expect(photoNotice({ outcome: "taken_account" }, "tiktok")).toBe("That TikTok account is confirmed for another person. Nothing was changed. If it is yours, write to us.");
    expect(photoNotice({ outcome: "other_account" }, "tiktok")).toBe("You signed in at TikTok with a different account from the one you connected here. Nothing was changed.");
    expect(photoNotice({ outcome: "no_picture" }, "youtube")).toBe("We could not read a profile picture for your YouTube channel. Nothing was changed.");
  });

  it("after an upload, names no network and no profile picture in anything an upload can come to (plans/35)", () => {
    // What "Upload a photo" can end with. ("running" is left out: the try under way may be one at TikTok, and the sentence says so.)
    for (const outcome of ["not_accepted", "refused_before", "not_fetched", "unusable", "not_checked", "stopped", "cannot", "locked", "limit", "no_checker", "place_taken", "failed"] as const) {
      const said = photoNotice({ outcome, detail: "A picture can be up to 10 MB." }, "upload");
      expect(said.length, outcome).toBeGreaterThan(20);
      for (const word of ["Instagram", "TikTok", "profile picture", "fetch"]) expect(said, outcome).not.toContain(word);
    }
    expect(photoNotice({ outcome: "unusable", detail: "A picture can be up to 10 MB." }, "upload")).toBe("That picture cannot be used. A picture can be up to 10 MB.");
    expect(photoNotice({ outcome: "not_accepted", tookDown: true }, "upload")).toContain("so it was taken down");
  });

  it("says nothing about a photo that passed its check, and asks for another photo when one did not (the founder, 15 December 2026)", () => {
    for (const network of ["upload", "instagram", "tiktok", "youtube"] as const) {
      expect(photoNotice({ outcome: "shown" }, network)).toBe("");
      for (const result of [{ outcome: "not_accepted" }, { outcome: "not_accepted", tookDown: true }, { outcome: "refused_before" }] as const) expect(photoNotice(result, network).endsWith("Please use another photo.")).toBe(true);
    }
  });
});

