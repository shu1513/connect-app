import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { say } from "@/lib/home/say";
import { SIGN_IN_WORDS } from "@/lib/home/sign-in-words";
import { sentencesOf, translated } from "@/lib/home/translated";
import { faultsOfEnglish } from "@/lib/home/translation-rules";
import { AREAS } from "@/words/areas";
import { SHARE_LINK_WORDS, SHARE_PLACES, shareOrCopy, shareSaid } from "./share-link";

const LINK = "https://connect.example/@maya";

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

describe("the menu has no line that copies the link with a sentence (the founder, 29 December 2026: \"confusing\")", () => {
  it("neither the words nor the menu's code carry it any more", () => {
    expect(Object.keys(SHARE_LINK_WORDS)).not.toContain("copySentence");
    expect(Object.keys(SHARE_LINK_WORDS)).not.toContain("copiedSentence");
    expect(JSON.stringify(SHARE_LINK_WORDS)).not.toContain("with a sentence");
    expect(Object.keys(AREAS)).not.toContain("share");
    const code = readFileSync(new URL("../components/copy-link.tsx", import.meta.url), "utf8");
    expect(code).not.toContain('data-share-choice="sentence"');
    expect(code).not.toContain("shareSentence");
    // What is copied is her address alone, on every line that copies.
    expect(code).toContain("await navigator.clipboard.writeText(address);");
  });
});

describe("the six services of the menu (plans/87-share-menu.md; YouTube since plans/165, rule 20; order and \"Share on\" the founder's, 29 December 2026)", () => {
  const place = (key: string) => SHARE_PLACES.find((one) => one.key === key)!;
  // What the menu says in English. Its first line, "Copy link", is the sign-in page's word (the area "sign-in").
  const said = shareSaid(SHARE_LINK_WORDS, SIGN_IN_WORDS.copyLink, "en");

  it("are Instagram, then TikTok, X, Linktree, YouTube and Facebook, in that order", () => {
    expect(SHARE_PLACES.map((one) => one.name)).toEqual(["Instagram", "TikTok", "X", "Linktree", "YouTube", "Facebook"]);
  });

  it("each line of the menu reads \"Share on …\" with the service's own name, and X without \"(Twitter)\"", () => {
    expect(SHARE_PLACES.map((one) => said.places[one.key].name)).toEqual(["Share on Instagram", "Share on TikTok", "Share on X", "Share on Linktree", "Share on YouTube", "Share on Facebook"]);
    expect(SHARE_LINK_WORDS.shareOn).toBe("Share on {place}");
    // The menu draws that line, not the bare name.
    const code = readFileSync(new URL("../components/copy-link.tsx", import.meta.url), "utf8");
    expect(code).toContain('<span className="font-semibold">{said.places[place.key].name}</span>');
    expect(code).not.toContain("{place.name}");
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

  it("the home page offers what she still needs to accept a call, over her address: once, and not for a paused account", () => {
    const home = read("../app/page.tsx");
    // Not while a request waits on the page: its row carries the same button where "Accept" would be.
    expect(home).toContain("const acceptNeeds = ownPageOpen && !user.paused && toList.length === 0 ? await acceptNeedsOf(user.id) : null;");
    // By the name it has at the top of her Hosting page, to which a refused press and the way back from the check lead.
    expect(home).toContain('<AcceptSetup needs={acceptNeeds} from="host" owner={user.id} label={acceptNeeds.button === "both" ? words(language, "hosting").three.accept : undefined} />');
    // Every such button names whose it is, and the server starts nothing for another account (a tab left open while someone else signed in).
    expect(read("../app/host/page.tsx")).toContain('<AcceptSetup needs={acceptNeeds} from="host" owner={user.id} ');
    expect(read("../app/host/requests/request-list.tsx")).toContain('<AcceptSetup needs={needs} from="requests" owner={hostId} small />');
    expect(read("../app/host/actions.ts")).toContain('if (typeof owner === "string" && owner !== user.id) redirect(from);');
    expect(home.split("<AcceptSetup").length - 1).toBe(1);
    expect(home.indexOf("data-home-accept=")).toBeLessThan(home.indexOf("data-home-share>"));
  });

  it("at the top of the home page (beside her address, since 29 December 2026) and of the hosting settings page, with no line about bios under it, and \"Copy your link\" is gone", () => {
    // The home page has the button once: beside her address, before the search box and everything else, and no longer in the part with her numbers or in an empty calendar week.
    const home = read("../app/page.tsx");
    expect(home.split("<ShareLink").length - 1).toBe(1);
    expect(home).toContain("data-home-share>");
    expect(home.indexOf("data-home-share>")).toBeLessThan(home.indexOf("<SearchBox", home.indexOf("data-home-main")));
    expect(home.indexOf("data-home-share>")).toBeLessThan(home.indexOf("data-requests-to-answer"));
    expect(home).toContain('{hostPageAddress(ownProfile.handle).replace(/^https?:\\/\\//, "")}');
    // Her address is the way to her page: the row over it no longer says "Your page".
    expect(home).not.toContain("hostSaid.page");
    expect(read("../components/home-numbers.tsx")).not.toContain("ShareLink");
    expect(read("../components/calls-calendar.tsx")).not.toContain("<ShareLink");
    for (const page of ["../app/page.tsx", "../app/host/page.tsx"]) {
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
    // "Copy link" stands once, in the area "sign-in"; no sentence is copied with the link any more.
    const english = sentences.map((one) => one.english);
    expect(english).not.toContain("Copy link");
    expect(english.some((sentence) => sentence.includes("Book a one-on-one video call with me"))).toBe(false);
  });

  it("the phone apps carry the button's words, and no sentence to copy with her link", () => {
    const apps = read("../../mobile/src/lib/words.ts");
    expect(apps).toContain('"share-link": SHARE_LINK_WORDS');
    expect(apps).not.toContain("SHARE_WORDS");
    expect(apps).not.toMatch(/^\s*share:/m);
  });

  it("reads in English as it always did", () => {
    const said = shareSaid(SHARE_LINK_WORDS, SIGN_IN_WORDS.copyLink, "en");
    expect({ ...said, places: null }).toEqual({
      button: "Share my link",
      copy: "Copy link",
      copied: "Link copied. Paste it in your bio.",
      notCopied: "Could not copy. Your link:",
      more: "More…",
      moreNote: "Messages and other apps",
      places: null,
    });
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
      shareOn: [SHARE_LINK_WORDS.shareOn, "Auf {place} teilen"],
      "pasted.linktree": [SHARE_LINK_WORDS.pasted.linktree, "Link kopiert. In Linktree auf Add drücken und einfügen."],
    });
    const said = shareSaid(german, "Link kopieren", "de");
    expect(said.button).toBe("Meinen Link teilen");
    expect(said.copy).toBe("Link kopieren");
    expect(said.places.youtube.note).toBe("Öffnet YouTube Studio, nachdem mein Link kopiert ist");
    expect(said.places.youtube.name).toBe("Auf YouTube teilen");
    expect(said.places.x.name).toBe("Auf X teilen");
    expect(said.places.x.note).toBe("Einen Beitrag mit meinem Link schreiben");
    expect(said.places.linktree.pasted).toBe("Link kopiert. In Linktree auf Add drücken und einfügen.");
    // A sentence with no translation yet stays the English one.
    expect(said.places.tiktok.pasted).toBe(SHARE_LINK_WORDS.pasted.tiktok);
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

  it("that screen reads \"My page is ready:\", heading and address in the middle, the address blue (the founder, 29 December 2026)", () => {
    expect(read("./home/hosting-frame-words.ts")).toContain('live: "My page is ready:",');
    const code = read("../app/start/page.tsx");
    expect(code).toContain("{top(said.screens.live, true)}");
    expect(code).toContain("<h1 className={centred ? `${warm.title} text-center` : warm.title} data-start-screen={screen}>");
    expect(code).toMatch(/<p className="mt-2 text-center" dir="ltr">\s*<a href=\{address\}[^>]*text-\[#2563eb\] underline decoration-\[#2563eb\][^>]*data-live-address>/);
    // The apps: the same heading in the middle, and the address in the theme's blue, lighter on a dark screen.
    expect(read("../../mobile/src/app/hosting/live.tsx")).toMatch(/<Title centred>\{said\.live\}<\/Title>\s*<TextLink address label=/);
    const theme = read("../../mobile/src/ui/theme.ts");
    expect(theme).toContain('address: "#2563eb",');
    expect(theme).toContain('address: "#60a5fa",');
  });

  it("the screen after it, step 3: its button is as wide as the card and the agreement line stands in the middle, over \"Do this later\" (the founder, 29 December 2026)", () => {
    expect(read("../app/start/page.tsx")).toContain("<div className={`mt-6 space-y-3 ${warm.startAccept}`} data-start-accept>");
    expect(read("../components/warm-ui.ts")).toContain('startAccept: "warm-startAccept",');
    const css = read("../components/warm-ui.css");
    expect(css).toMatch(/\.warm-auth \.warm-startAccept \[data-accept-setup\] button\[type="submit"\] \{\s*display: flex;\s*width: 100%;\s*align-items: center;\s*justify-content: center;\s*\}/);
    expect(css).toMatch(/\.warm-startAccept \[data-id-agree\] \{\s*text-align: center;\s*\}/);
    // The words are as they were.
    expect(read("./home/hosting-frame-words.ts")).toContain('later: "Do this later",');
  });

  it("the button says nothing by itself: every page that draws it hands it the reader's words, and the copy-only button has no English of its own", () => {
    const code = read("../components/copy-link.tsx");
    expect(code).not.toContain("SHARE_LINK_WORDS");
    // (Until piece 3b the copy-only button fell back on English when a page handed it no word for "Copied".)
    expect(code).not.toContain('copied = "Copied"');
    expect(code).toContain("copied: string }");
    for (const page of ["../app/page.tsx", "../app/host/page.tsx", "../app/host/insights/page.tsx", "../app/start/page.tsx", "../app/h/[handle]/page.tsx"]) {
      expect(read(page)).toContain("said={await shareLinkSaid()} />");
    }
    expect(read("./share-link-said.ts")).toContain('shareSaid(words(language, "share-link"), words(language, "sign-in").copyLink, language)');
    expect(code).not.toContain("SHARE_WORDS");
    expect(code).not.toContain("Book a one-on-one");
  });
});
