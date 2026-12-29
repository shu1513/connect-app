import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { say } from "@/lib/home/say";
import { SIGN_IN_WORDS } from "@/lib/home/sign-in-words";
import { sentencesOf, translated } from "@/lib/home/translated";
import { faultsOfEnglish } from "@/lib/home/translation-rules";
import { AREAS } from "@/words/areas";
import { SHARE_LINK_WORDS, SHARE_PLACES, SHARE_WORDS, shareOrCopy, shareSaid, shareSentence } from "./share-link";

const LINK = "https://connect.example/@maya";
/** The sentence that is copied with the link, as an English host's button is handed it. */
const IN_ENGLISH = { sentence: SHARE_WORDS.sentence, language: "en" };

/** Stand-ins for the browser's share menu and its clipboard, which write down what they were handed. */
function tools(share: "none" | "takes" | "closed" | "open already" | "fails", copy: "takes" | "refuses") {
  const shared: string[] = [];
  const copied: string[] = [];
  const named = (name: string) => Object.assign(new Error(name), { name });
  return {
    shared,
    copied,
    share:
      share === "none"
        ? undefined
        : async (link: string) => {
            shared.push(link);
            if (share === "closed") throw named("AbortError");
            if (share === "open already") throw named("InvalidStateError");
            if (share === "fails") throw named("NotAllowedError");
          },
    copy: async (link: string) => {
      copied.push(link);
      if (copy === "refuses") throw named("NotAllowedError");
    },
  };
}

describe("the link with a sentence (plans/165-found-by-google-and-ai.md, rule 21)", () => {
  it("says what the link is for, with the whole link after it", () => {
    expect(shareSentence(LINK, IN_ENGLISH)).toBe("Book a one-on-one video call with me: https://connect.example/@maya");
    // What is copied leaves the app: no unseen sign of a screen written from the right stands behind the link, where
    // a program that looks for the address would take it as part of it (plans/171, part 6).
    expect(shareSentence(LINK, { sentence: `\u2066${IN_ENGLISH.sentence}\u2069`, language: "ar" })).toBe("Book a one-on-one video call with me: https://connect.example/@maya");
    // The link is put in as it is, whatever it holds.
    expect(shareSentence("https://connect.example/@a&b=c#d", IN_ENGLISH)).toBe("Book a one-on-one video call with me: https://connect.example/@a&b=c#d");
    expect(shareSentence("https://connect.example/@{link}", IN_ENGLISH)).toBe("Book a one-on-one video call with me: https://connect.example/@{link}");
    expect(SHARE_LINK_WORDS.copySentence).toBe("Copy link with a sentence");
    expect(SHARE_LINK_WORDS.copiedSentence).toBe("Copied. Paste it under a video or in a post.");
  });
});

describe("the six services of the menu (plans/87-share-menu.md; YouTube since plans/165, rule 20)", () => {
  const place = (key: string) => SHARE_PLACES.find((one) => one.key === key)!;
  // What the menu says in English. Its first line, "Copy link", is the sign-in page's word (the area "sign-in").
  const said = shareSaid(SHARE_LINK_WORDS, SIGN_IN_WORDS.copyLink, "en", SHARE_WORDS.sentence);

  it("are YouTube, then Instagram, TikTok, X, Facebook and Linktree, in that order", () => {
    expect(SHARE_PLACES.map((one) => one.name)).toEqual(["YouTube", "Instagram", "TikTok", "X (Twitter)", "Facebook", "Linktree"]);
  });

  it("X gets the link in its own address for writing a post, written so that nothing in it can break the address, and copies nothing", () => {
    expect(place("x").opens(LINK)).toBe("https://x.com/intent/post?url=https%3A%2F%2Fconnect.example%2F%40maya");
    expect(place("x").opens("https://connect.example/@a&b=c#d")).toBe("https://x.com/intent/post?url=https%3A%2F%2Fconnect.example%2F%40a%26b%3Dc%23d");
    expect(said.places.x.pasted).toBeNull();
    expect(said.places.x.note).toBe("Write a post with my link");
  });

  it("Facebook gets the link in its own share address, written so that nothing in it can break the address, and copies nothing", () => {
    expect(place("facebook").opens(LINK)).toBe("https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fconnect.example%2F%40maya");
    expect(place("facebook").opens("https://connect.example/@a&b=c#d")).toBe("https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fconnect.example%2F%40a%26b%3Dc%23d");
    expect(said.places.facebook.pasted).toBeNull();
    expect(said.places.facebook.note).toBe("Write a post with my link");
  });

  it("the other four take no link: each opens a fixed page of the service, and says that the link was copied and where to paste it", () => {
    expect(place("youtube").opens(LINK)).toBe("https://studio.youtube.com/");
    expect(said.places.youtube.pasted).toBe("Link copied. In YouTube Studio, open Customization, then Profile, add a link, paste it and press Publish.");
    expect(said.places.youtube.note).toBe("Copies my link, then opens YouTube Studio");
    expect(place("instagram").opens(LINK)).toBe("https://www.instagram.com/accounts/edit/");
    expect(place("tiktok").opens(LINK)).toBe("https://www.tiktok.com/profile");
    expect(place("linktree").opens(LINK)).toBe("https://linktr.ee/admin");
    for (const key of ["instagram", "tiktok", "linktree"]) {
      expect(said.places[key].pasted).toMatch(/^Link copied\. In .+ paste it/);
      expect(said.places[key].note).toBe(`Copies my link, then opens ${place(key).name}`);
    }
    expect(said.places.instagram.pasted).toBe("Link copied. In the Instagram app, open Edit profile, then Links, and paste it.");
    expect(said.places.tiktok.pasted).toBe("Link copied. In TikTok, open Edit profile and paste it under Website, or in your bio.");
    expect(said.places.linktree.pasted).toBe("Link copied. In Linktree, press Add and paste it.");
  });
});

describe("one press of \"More…\", which was the whole button before the menu", () => {
  it("hands the link, and nothing but the link, to the share menu where there is one, and copies nothing", async () => {
    const given = tools("takes", "takes");
    expect(await shareOrCopy(LINK, given)).toBe("shared");
    expect(given.shared).toEqual([LINK]);
    expect(given.copied).toEqual([]);
  });

  it("stays quiet when the share menu ends with AbortError: the host closed it, or there was nowhere to share", async () => {
    const given = tools("closed", "takes");
    expect(await shareOrCopy(LINK, given)).toBe("closed");
    expect(given.copied).toEqual([]);
  });

  it("stays quiet on a second press while the share menu is still open (InvalidStateError)", async () => {
    const given = tools("open already", "takes");
    expect(await shareOrCopy(LINK, given)).toBe("closed");
    expect(given.copied).toEqual([]);
  });

  it("copies the link when sharing fails any other way", async () => {
    const given = tools("fails", "takes");
    expect(await shareOrCopy(LINK, given)).toBe("copied");
    expect(given.shared).toEqual([LINK]);
    expect(given.copied).toEqual([LINK]);
  });

  it("copies the link where the browser offers no share menu", async () => {
    const given = tools("none", "takes");
    expect(await shareOrCopy(LINK, given)).toBe("copied");
    expect(given.copied).toEqual([LINK]);
  });

  it("says so when copying is refused, with a share menu that failed before it and without one", async () => {
    expect(await shareOrCopy(LINK, tools("none", "refuses"))).toBe("refused");
    expect(await shareOrCopy(LINK, tools("fails", "refuses"))).toBe("refused");
  });

  it("takes a clipboard that is not there at all for a refusal", async () => {
    // On a page that was not loaded safely the browser has no clipboard, and reaching for it throws at once.
    const missing = () => (undefined as unknown as { writeText(link: string): Promise<void> }).writeText(LINK);
    expect(await shareOrCopy(LINK, { copy: missing })).toBe("refused");
  });
});

describe("where the button stands", () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

  it("on the home page (in the part with her numbers, plans/161, part 5) and the hosting settings page, with no line about bios under it, and \"Copy your link\" is gone", () => {
    // The home page has the button once, in that part and nowhere else: not at its top, and not in an empty calendar week.
    expect(read("../app/page.tsx")).toContain("<HomeNumbers ");
    expect(read("../app/page.tsx")).not.toContain("<ShareLink");
    expect(read("../components/calls-calendar.tsx")).not.toContain("<ShareLink");
    for (const page of ["../components/home-numbers.tsx", "../app/host/page.tsx"]) {
      const code = read(page);
      expect(code).toContain("<ShareLink address={hostPageAddress(");
      // The founder took the grey line about bios away (7 December 2026): the menu's own lines say where to paste.
      expect(code).not.toContain("data-share-link-tip");
      expect(code).not.toContain("<CopyLink");
    }
    expect(read("../components/copy-link.tsx")).not.toContain("Copy your link\"");
  });

  it("and the Google note keeps its own button, which only copies", () => {
    expect(read("../components/auth-forms.tsx")).toContain("<CopyLink label={words.copyLink} notCopied={words.notCopied} copied={words.copied} />");
    // The copy-only button never reaches for the share menu.
    const copyOnly = read("../components/copy-link.tsx").split("export function ShareLink")[0];
    expect(copyOnly).toContain("export function CopyLink");
    expect(copyOnly).not.toContain("navigator.share");
  });

  it("opens the menu at a press, and reaches for the share menu only from \"More…\", on a phone or tablet", () => {
    const button = read("../components/copy-link.tsx").split("export function ShareLink")[1];
    // The press itself neither shares nor copies.
    const press = button.split("function press(")[1].split("\n  }")[0];
    expect(press).toContain("setOpen(true)");
    expect(press).not.toContain("navigator.share(");
    expect(press).not.toContain("clipboard");
    expect(press).toContain('typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches');
    expect(button.match(/navigator\.share\(/g)).toHaveLength(1);
    // The services are links the browser follows itself, opened apart from this page.
    expect(button).toContain('target="_blank" rel="noopener noreferrer"');
  });

  it("says the words the founder accepted", () => {
    expect(SHARE_LINK_WORDS.button).toBe("Share my link");
    expect(SHARE_LINK_WORDS.copied).toBe("Link copied. Paste it in your bio.");
    expect("tip" in SHARE_LINK_WORDS).toBe(false);
  });
});

describe('the button and its menu in a reader\'s language (the area "share-link", plans/171, piece 3b)', () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

  it("is an area of its own, of sentences only, each one sound", () => {
    expect(AREAS["share-link"]).toBe(SHARE_LINK_WORDS);
    const sentences = sentencesOf(SHARE_LINK_WORDS);
    expect(sentences.flatMap((one) => faultsOfEnglish(one.english).map((fault) => `${one.name}: ${fault}`))).toEqual([]);
    const leaves = (value: unknown): unknown[] => (value !== null && typeof value === "object" ? Object.values(value).flatMap(leaves) : [value]);
    expect(leaves(SHARE_LINK_WORDS).filter((leaf) => typeof leaf !== "string")).toEqual([]);
    // "Copy link" stands once, in the area "sign-in"; and the sentence that is copied with the link stands once too, in an area of its own.
    const english = sentences.map((one) => one.english);
    expect(english).not.toContain("Copy link");
    expect(english.some((sentence) => sentence.includes("Book a one-on-one video call with me"))).toBe(false);
  });

  it('the sentence that is copied with her link is an area of its own, "share": one sentence, sound, and not carried by the phone apps (plans/171, part 5, piece 5o)', () => {
    expect(AREAS.share).toBe(SHARE_WORDS);
    expect(sentencesOf(SHARE_WORDS)).toEqual([{ name: "sentence", english: "Book a one-on-one video call with me: {link}" }]);
    expect(faultsOfEnglish(SHARE_WORDS.sentence)).toEqual([]);
    // Only the website's menu has the line "Copy link with a sentence": the apps hand her link alone to the phone's share sheet.
    const apps = read("../../mobile/src/lib/words.ts");
    expect(apps).toContain('"share-link": SHARE_LINK_WORDS');
    expect(apps).not.toContain("SHARE_WORDS");
    expect(apps).not.toMatch(/^\s*share:/m);
  });

  it("reads in English as it always did", () => {
    const said = shareSaid(SHARE_LINK_WORDS, SIGN_IN_WORDS.copyLink, "en", SHARE_WORDS.sentence);
    expect({ ...said, places: null }).toEqual({
      button: "Share my link",
      copy: "Copy link",
      copySentence: "Copy link with a sentence",
      copied: "Link copied. Paste it in your bio.",
      copiedSentence: "Copied. Paste it under a video or in a post.",
      notCopied: "Could not copy. Your link:",
      more: "More…",
      moreNote: "Messages and other apps",
      places: null,
      // The sentence that is copied with her link, its blank still open: the button fills it with the link it knows.
      sentence: "Book a one-on-one video call with me: {link}",
      language: "en",
    });
    expect(shareSentence(LINK, said)).toBe("Book a one-on-one video call with me: https://connect.example/@maya");
    // Every service of the menu has its small line.
    expect(Object.keys(said.places)).toEqual(SHARE_PLACES.map((place) => place.key));
    expect(say(SHARE_LINK_WORDS.copiesThenOpens, { place: "Linktree" }, "en")).toBe("Copies my link, then opens Linktree");
  });

  it("another language puts a service's name where it belongs; a sentence that still waits for its translation stays the English one", () => {
    // Made-up translations, only to show that each language orders a sentence its own way. No translation file is read.
    const german = translated(SHARE_LINK_WORDS, {
      button: [SHARE_LINK_WORDS.button, "Meinen Link teilen"],
      copiesThenOpens: [SHARE_LINK_WORDS.copiesThenOpens, "Öffnet {place}, nachdem mein Link kopiert ist"],
      writePost: [SHARE_LINK_WORDS.writePost, "Einen Beitrag mit meinem Link schreiben"],
      "pasted.linktree": [SHARE_LINK_WORDS.pasted.linktree, "Link kopiert. In Linktree auf Add drücken und einfügen."],
    });
    const said = shareSaid(german, "Link kopieren", "de", SHARE_WORDS.sentence);
    expect(said.button).toBe("Meinen Link teilen");
    expect(said.copy).toBe("Link kopieren");
    expect(said.places.youtube.note).toBe("Öffnet YouTube Studio, nachdem mein Link kopiert ist");
    expect(said.places.x.note).toBe("Einen Beitrag mit meinem Link schreiben");
    expect(said.places.linktree.pasted).toBe("Link kopiert. In Linktree auf Add drücken und einfügen.");
    // A sentence with no translation yet stays the English one.
    expect(said.places.tiktok.pasted).toBe(SHARE_LINK_WORDS.pasted.tiktok);
    // The sentence that is copied with her link has no German yet here: she copies the English one, whole.
    expect(shareSentence(LINK, said)).toBe("Book a one-on-one video call with me: https://connect.example/@maya");
  });

  it("what she posts for other people is written in HER language: a German host copies a German sentence, with her link where German puts it", () => {
    // A made-up translation with the blank moved to the front. No translation file is read.
    const hers = translated(SHARE_WORDS, { sentence: [SHARE_WORDS.sentence, "{link} – buche ein Videogespräch unter vier Augen mit mir"] });
    const said = shareSaid(SHARE_LINK_WORDS, "Link kopieren", "de", hers.sentence);
    expect(said.sentence).toBe("{link} – buche ein Videogespräch unter vier Augen mit mir");
    expect(said.language).toBe("de");
    expect(shareSentence(LINK, said)).toBe("https://connect.example/@maya – buche ein Videogespräch unter vier Augen mit mir");
    expect(JSON.stringify(said)).not.toContain("Book a one-on-one");
    // An English host, beside her: to the letter what it always was.
    expect(shareSentence(LINK, shareSaid(SHARE_LINK_WORDS, SIGN_IN_WORDS.copyLink, "en", SHARE_WORDS.sentence))).toBe("Book a one-on-one video call with me: https://connect.example/@maya");
  });

  it("on her own public page it stands for her alone, and only while the page is open to everyone (the founder, 28 December 2026)", () => {
    const code = read("../app/h/[handle]/page.tsx");
    // Once, behind both questions: a visitor never gets it, and a hidden page's link would open for almost nobody.
    expect(code.match(/<ShareLink /g)?.length).toBe(1);
    // Beside her name, in the name's own row ("next to the name instead of on its own line"), in a box with no class
    // at all: it is not held to the foot of the screen, where it would lie over the booking buttons of a phone.
    expect(code).toMatch(/<h1 className=\{warm\.title\} data-host-heading>\s*\{profile\.displayName\}\s*<\/h1>\s*\{viewer\?\.id === profile\.userId && profile\.openToAll && \(\s*<span data-own-share>\s*<ShareLink address=\{hostPageAddress\(profile\.handle\)\} said=\{await shareLinkSaid\(\)\} \/>/);
  });

  it("the last screen of step 2 has no button to look at her page: its address is the link, in a tab of its own", () => {
    const code = read("../app/start/page.tsx");
    expect(code).toMatch(/<a href=\{address\} target="_blank" rel="noopener"[^>]*data-live-address>/);
    expect(code).not.toContain("data-live-look");
    expect(code).not.toContain("screens.look");
  });

  it("the button says nothing by itself: every page that draws it hands it the reader's words, and the copy-only button has no English of its own", () => {
    const code = read("../components/copy-link.tsx");
    expect(code).not.toContain("SHARE_LINK_WORDS");
    // (Until piece 3b the copy-only button fell back on English when a page handed it no word for "Copied".)
    expect(code).not.toContain('copied = "Copied"');
    expect(code).toContain("copied: string }");
    for (const page of ["../components/home-numbers.tsx", "../app/host/page.tsx", "../app/host/insights/page.tsx", "../app/start/page.tsx", "../app/h/[handle]/page.tsx"]) {
      expect(read(page)).toContain("said={await shareLinkSaid()} />");
    }
    expect(read("./share-link-said.ts")).toContain('shareSaid(words(language, "share-link"), words(language, "sign-in").copyLink, language, words(language, "share").sentence)');
    // The button fills the sentence it was handed, and has no English one of its own.
    expect(code.match(/shareSentence\(address, said\)/g)?.length).toBe(2);
    expect(code).not.toContain("SHARE_WORDS");
    expect(code).not.toContain("Book a one-on-one");
  });
});
