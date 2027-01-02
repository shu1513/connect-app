import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { introPlayerAddress, introToAdd, readVideoAnswer, videoKeyFromLink } from "./rules";
import { INTRO_VIDEO_WORDS } from "./intro-words";
import { INTRO_WORDS, type SaveOutcome } from "./words";

const VIDEO = "abcdefghijk";
const HERS = "UCaaaaaaaaaaaaaaaaaaaaaa";
const OTHER = "UCbbbbbbbbbbbbbbbbbbbbbb";

describe("the video's number out of a pasted link", () => {
  it("reads every form of link YouTube hands out", () => {
    for (const link of [
      `https://youtu.be/${VIDEO}`,
      `https://youtu.be/${VIDEO}?si=AbCdEf123`,
      `https://www.youtube.com/watch?v=${VIDEO}`,
      `https://www.youtube.com/watch?v=${VIDEO}&t=42s`,
      `https://youtube.com/watch?feature=shared&v=${VIDEO}`,
      `https://m.youtube.com/watch?v=${VIDEO}`,
      `https://www.youtube.com/shorts/${VIDEO}`,
      `https://www.youtube.com/live/${VIDEO}`,
      `https://www.youtube.com/embed/${VIDEO}`,
      `https://www.youtube-nocookie.com/embed/${VIDEO}?rel=0`,
      `youtu.be/${VIDEO}`,
      `  www.youtube.com/watch?v=${VIDEO}  `,
      `http://youtu.be/${VIDEO}`,
    ]) {
      expect(videoKeyFromLink(link), link).toBe(VIDEO);
    }
  });

  it("takes nothing that is not such a link", () => {
    for (const link of [
      "",
      "   ",
      VIDEO,
      "my intro video",
      "https://www.youtube.com/@anna",
      "https://www.youtube.com/channel/UCaaaaaaaaaaaaaaaaaaaaaa",
      "https://www.youtube.com/playlist?list=PL1234567890",
      "https://www.youtube.com/watch?v=short",
      `https://www.youtube.com/watch?v=${VIDEO}x`,
      `https://youtu.be/${VIDEO}/more`,
      `https://youtu.be.evil.example/${VIDEO}`,
      `https://evil.example/watch?v=${VIDEO}`,
      `https://www.youtube.com.evil.example/watch?v=${VIDEO}`,
      `https://vimeo.com/${VIDEO}`,
      `javascript:alert("${VIDEO}")`,
      `ftp://youtu.be/${VIDEO}`,
      `https://youtu.be/${VIDEO.slice(0, 10)}"`,
      `https://youtu.be/${VIDEO}${"a".repeat(400)}`,
    ]) {
      expect(videoKeyFromLink(link), link).toBeNull();
    }
  });
});

const answer = (status: Record<string, unknown> | undefined, owner: unknown = HERS, id: unknown = VIDEO) => JSON.stringify({ items: [{ id, snippet: { channelId: owner }, status }] });
const fine = { privacyStatus: "unlisted", embeddable: true, madeForKids: false };

describe("YouTube's answer about a video", () => {
  it("says yes to her own public or unlisted video that may play elsewhere and is not for kids", () => {
    expect(readVideoAnswer(200, answer(fine), VIDEO, HERS)).toEqual({ kind: "ok" });
    expect(readVideoAnswer(200, answer({ ...fine, privacyStatus: "public" }), VIDEO, HERS)).toEqual({ kind: "ok" });
  });

  it("goes by the channel's lasting number", () => {
    expect(readVideoAnswer(200, answer(fine, OTHER), VIDEO, HERS)).toEqual({ kind: "other_channel" });
    // A number that is no channel's number is no answer at all, also when it is "hers" with other letters.
    expect(readVideoAnswer(200, answer(fine, "anna"), VIDEO, HERS).kind).toBe("unavailable");
    expect(readVideoAnswer(200, answer(fine, HERS.toLowerCase()), VIDEO, HERS).kind).toBe("unavailable");
  });

  it("refuses a video that is gone, private, closed to other sites, or made for kids", () => {
    expect(readVideoAnswer(200, JSON.stringify({ items: [] }), VIDEO, HERS)).toEqual({ kind: "no_video" });
    expect(readVideoAnswer(200, "{}", VIDEO, HERS)).toEqual({ kind: "no_video" });
    expect(readVideoAnswer(200, answer({ ...fine, privacyStatus: "private" }), VIDEO, HERS)).toEqual({ kind: "no_video" });
    expect(readVideoAnswer(200, answer({ ...fine, embeddable: false }), VIDEO, HERS)).toEqual({ kind: "no_embedding" });
    expect(readVideoAnswer(200, answer({ ...fine, madeForKids: true }), VIDEO, HERS)).toEqual({ kind: "for_kids" });
    // Made for kids comes first: such a video is refused whatever else holds.
    expect(readVideoAnswer(200, answer({ ...fine, madeForKids: true, embeddable: false }), VIDEO, HERS)).toEqual({ kind: "for_kids" });
  });

  it("never takes a missing fact as fine", () => {
    expect(readVideoAnswer(200, answer(undefined), VIDEO, HERS).kind).toBe("unavailable");
    expect(readVideoAnswer(200, answer({ privacyStatus: "unlisted", embeddable: true }), VIDEO, HERS).kind).toBe("unavailable");
    expect(readVideoAnswer(200, answer({ privacyStatus: "unlisted", madeForKids: false }), VIDEO, HERS).kind).toBe("unavailable");
    expect(readVideoAnswer(200, answer({ embeddable: true, madeForKids: false }), VIDEO, HERS).kind).toBe("unavailable");
    expect(readVideoAnswer(200, answer({ ...fine, madeForKids: "false" }), VIDEO, HERS).kind).toBe("unavailable");
    // An answer about another video, two videos, or no JSON.
    expect(readVideoAnswer(200, answer(fine, HERS, "zzzzzzzzzzz"), VIDEO, HERS).kind).toBe("unavailable");
    expect(readVideoAnswer(200, JSON.stringify({ items: [JSON.parse(answer(fine)).items[0], JSON.parse(answer(fine)).items[0]] }), VIDEO, HERS).kind).toBe("unavailable");
    expect(readVideoAnswer(200, "<html>", VIDEO, HERS).kind).toBe("unavailable");
    expect(readVideoAnswer(200, "[]", VIDEO, HERS).kind).toBe("unavailable");
  });

  it("tells Google's limits and a refused key apart from her video", () => {
    expect(readVideoAnswer(429, "", VIDEO, HERS)).toEqual({ kind: "too_often", code: 429 });
    expect(readVideoAnswer(403, '{"error":{"errors":[{"reason":"quotaExceeded"}]}}', VIDEO, HERS)).toEqual({ kind: "too_often", code: 403 });
    expect(readVideoAnswer(403, '{"error":{"errors":[{"reason":"forbidden"}]}}', VIDEO, HERS)).toEqual({ kind: "refused", code: 403 });
    expect(readVideoAnswer(400, '{"error":{"message":"API key not valid"}}', VIDEO, HERS)).toEqual({ kind: "refused", code: 400 });
    expect(readVideoAnswer(503, "", VIDEO, HERS)).toEqual({ kind: "unavailable", code: 503 });
  });
});

describe("the player's address", () => {
  it("is YouTube's player without cookies, inside the page, with her own channel's suggestions only", () => {
    const address = new URL(introPlayerAddress(VIDEO, { muted: true, origin: "https://connect.example" }) ?? "");
    expect(address.origin + address.pathname).toBe(`https://www.youtube-nocookie.com/embed/${VIDEO}`);
    expect(Object.fromEntries(address.searchParams)).toEqual({ autoplay: "1", rel: "0", playsinline: "1", enablejsapi: "1", mute: "1", origin: "https://connect.example" });
  });

  it("plays with sound after a press, and puts nothing odd into the address", () => {
    const pressed = new URL(introPlayerAddress(VIDEO, { muted: false, origin: "http://host.localhost:3236" }) ?? "");
    expect(pressed.searchParams.has("mute")).toBe(false);
    expect(pressed.searchParams.get("origin")).toBe("http://host.localhost:3236");
    expect(new URL(introPlayerAddress(VIDEO, { muted: true, origin: 'https://x.example/"><script>' }) ?? "").searchParams.has("origin")).toBe(false);
    expect(introPlayerAddress("not a video", { muted: true, origin: "https://connect.example" })).toBeNull();
  });
});

describe("the sentences", () => {
  it("has one for every outcome, and says that nothing was changed when nothing was", () => {
    const outcomes: SaveOutcome[] = ["saved", "bad_link", "no_channel", "needs_sign_in", "no_video", "other_channel", "no_embedding", "for_kids", "taken_down", "limit", "try_later", "not_open"];
    for (const outcome of outcomes) expect(INTRO_WORDS.outcome(outcome, "anna").length, outcome).toBeGreaterThan(20);
    expect(INTRO_WORDS.outcome("other_channel", "anna")).toContain("@anna");
    expect(INTRO_WORDS.outcome("saved", "anna")).not.toContain("Nothing was changed");
  });
});

describe('"Add my intro video" on her own page (the founder, 28 December 2026)', () => {
  const stand = { open: true, videoKey: null, channel: { hasNumber: true }, youtubeOn: false };

  it("is offered while she has no video and can paste a link right away", () => {
    expect(introToAdd(stand)).toBe(true);
  });

  it("is not offered once she has a video", () => {
    expect(introToAdd({ ...stand, videoKey: VIDEO })).toBe(false);
  });

  it("is not offered while intro videos cannot be saved, whatever else is true: the link would end at \"Not open yet.\"", () => {
    expect(introToAdd({ ...stand, open: false })).toBe(false);
    expect(introToAdd({ ...stand, open: false, youtubeOn: true })).toBe(false);
    expect(introToAdd({ ...stand, open: false, channel: null, youtubeOn: true })).toBe(false);
  });

  it("with no YouTube channel, or one she must sign in for once more, it is offered only while that sign-in is switched on", () => {
    expect(introToAdd({ ...stand, channel: null, youtubeOn: true })).toBe(true);
    expect(introToAdd({ ...stand, channel: null, youtubeOn: false })).toBe(false);
    expect(introToAdd({ ...stand, channel: { hasNumber: false }, youtubeOn: true })).toBe(true);
    expect(introToAdd({ ...stand, channel: { hasNumber: false }, youtubeOn: false })).toBe(false);
  });

  const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

  it("speaks as her, with no brackets and no sentence", () => {
    expect(INTRO_VIDEO_WORDS.addMine).toBe("Add my intro video");
  });

  it("is asked for her alone, on a page that is open to everyone and shows no video", () => {
    expect(read("../profiles/host-page.ts")).toContain("const addIntro = viewer?.id === profile.userId && profile.openToAll && !introVideo ? await canAddIntroVideo(profile.userId) : false;");
  });

  it("stands in the video's place on the website, and opens right there, on no other page (the founder, 29 December 2026)", () => {
    const code = read("../../app/h/[handle]/page.tsx");
    expect(code).toMatch(/\{introVideo && <IntroVideo [^\n]*\n(\s*\{\/\*[^]*?\*\/\}\n)?\s*\{addIntro && introStand && introSaid && \(\s*<details className="mt-2" open=\{query\.intro === "open"\} data-add-intro>\s*<summary [^>]*>\{introWords\.addMine\}<\/summary>/);
    expect(code.match(/addIntro && /g)?.length).toBe(1);
    // No way to the Hosting page from it any more.
    expect(code).not.toContain("/host?at=intro");
    // Both forms say that they stand on her page and whose they are: the step comes back here, and starts nothing for another account.
    const part = code.slice(code.indexOf("data-add-intro>"), code.indexOf("</details>"));
    expect(part.match(/<input type="hidden" name="from" value="page" \/>\s*<input type="hidden" name="owner" value=\{profile\.userId\} \/>/g)?.length).toBe(2);
    expect(part).toContain("<form action={saveIntro}>");
    expect(part).toContain("<form action={connectYouTube}>");
    // "Cancel" shuts the part in both: a link to the plain page, which shuts it right there where the address is already plain.
    expect(part.match(/<ClosePart href=\{`\/@\$\{profile\.handle\}`\}/g)?.length).toBe(2);
    const close = read("../../components/close-part.tsx");
    // Shut here first, in every case; the press goes on to the plain page only where the address holds something.
    expect(close.indexOf("part.open = false;")).toBeGreaterThan(0);
    expect(close.indexOf("part.open = false;")).toBeLessThan(close.indexOf('if (window.location.search === "") event.preventDefault();'));
  });

  it("a step taken on her page comes back to her page: saved shows the video, refused opens the part again", () => {
    const steps = read("../../app/host/actions.ts");
    expect(steps).toContain('if (onHerPage && formData.get("owner") !== user.id) redirect("/");');
    expect(steps).toContain("const herPage = onHerPage ? await ownPageAfterIntro(user.id, notice, !saved) : null;");
    const back = read("../../app/api/social/youtube/return/route.ts");
    expect(back).toContain('const herPage = backTo === "page" && host ? await ownPageAfterIntro(user.id, message ?? null, true) : null;');
    const place = read("../profiles/start-back.ts");
    expect(place).toContain('return from === "start" || from === "page" ? from : null;');
    expect(place).toContain("return sent instanceof FormData && placeOf(sent) !== null && sent.get(\"owner\") !== userId;");
  });

  it("goes to the phone apps as the link's words, and stands there in the video's place too", () => {
    expect(read("../app-door/host-page.ts")).toContain('addIntro: page.addIntro ? words(language, "intro").addMine : null,');
    expect(read("../../../mobile/src/app/h/[handle].tsx")).toMatch(/\{page\.intro \? <IntroVideo [^\n]*\n(\s*\{\/\*[^]*?\*\/\}\n)?\s*\{page\.addIntro \? <AddIntro label=\{page\.addIntro\} part=\{page\.addIntroPart \?\? null\} onSay=\{setNotice\} onRead=\{\(\) => latestLoad\.current\(\)\} \/> : null\}/);
  });

  it("opens in place in the phone apps too (29 December 2026): the server sends what the part holds, to her alone, and an older server's link still opens her accounts screen", () => {
    // Built from the part "My intro video" of her accounts screen, so the two never differ; sent only with the link, and only to the page's owner.
    expect(read("../app-door/host-page.ts")).toContain("addIntroPart: page.addIntro && viewer?.id === profile.userId ? await introInPlaceFor(profile.userId, language) : null,");
    expect(read("../app-door/hosting.ts")).toContain('return { form: part.form, note: part.note, cancel: words(language, "notify").cancel };');
    const part = read("../../../mobile/src/posts/add-intro.tsx");
    // "Save" goes where her accounts screen sends it.
    expect(part).toContain('ask<AppHostingDone>("/api/app/hosting/intro/save", { body: { link } })');
    expect(read("../../../mobile/src/app/hosting/accounts.tsx")).toContain('"/api/app/hosting/intro/save", { link }');
    // (That screen showing only "My intro video": her accounts themselves are reached from the Account screen since plans/206.)
    expect(part).toContain('if (!part) return <TextLink label={label} onPress={() => router.push({ pathname: "/hosting/accounts", params: { part: "intro" } })} />;');
  });
});
