import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SHARE_LINK_WORDS, SHARE_PLACES, shareOrCopy, shareSentence } from "./share-link";

const LINK = "https://connect.example/h/maya";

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
    expect(shareSentence(LINK)).toBe("Book a one-on-one video call with me: https://connect.example/h/maya");
    expect(SHARE_LINK_WORDS.copySentence).toBe("Copy link with a sentence");
    expect(SHARE_LINK_WORDS.copiedSentence).toBe("Copied. Paste it under a video or in a post.");
  });
});

describe("the six services of the menu (plans/87-share-menu.md; YouTube since plans/165, rule 20)", () => {
  const place = (key: string) => SHARE_PLACES.find((one) => one.key === key)!;

  it("are YouTube, then Instagram, TikTok, X, Facebook and Linktree, in that order", () => {
    expect(SHARE_PLACES.map((one) => one.name)).toEqual(["YouTube", "Instagram", "TikTok", "X (Twitter)", "Facebook", "Linktree"]);
  });

  it("X gets the link in its own address for writing a post, written so that nothing in it can break the address, and copies nothing", () => {
    expect(place("x").opens(LINK)).toBe("https://x.com/intent/post?url=https%3A%2F%2Fconnect.example%2Fh%2Fmaya");
    expect(place("x").opens("https://connect.example/h/a&b=c#d")).toBe("https://x.com/intent/post?url=https%3A%2F%2Fconnect.example%2Fh%2Fa%26b%3Dc%23d");
    expect(place("x").said).toBeNull();
  });

  it("Facebook gets the link in its own share address, written so that nothing in it can break the address, and copies nothing", () => {
    expect(place("facebook").opens(LINK)).toBe("https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fconnect.example%2Fh%2Fmaya");
    expect(place("facebook").opens("https://connect.example/h/a&b=c#d")).toBe("https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fconnect.example%2Fh%2Fa%26b%3Dc%23d");
    expect(place("facebook").said).toBeNull();
  });

  it("the other four take no link: each opens a fixed page of the service, and says that the link was copied and where to paste it", () => {
    expect(place("youtube").opens(LINK)).toBe("https://studio.youtube.com/");
    expect(place("youtube").said).toBe("Link copied. In YouTube Studio, open Customization, then Profile, add a link, paste it and press Publish.");
    expect(place("youtube").note).toBe("Copies your link, then opens YouTube Studio");
    expect(place("instagram").opens(LINK)).toBe("https://www.instagram.com/accounts/edit/");
    expect(place("tiktok").opens(LINK)).toBe("https://www.tiktok.com/profile");
    expect(place("linktree").opens(LINK)).toBe("https://linktr.ee/admin");
    for (const key of ["instagram", "tiktok", "linktree"]) {
      expect(place(key).said).toMatch(/^Link copied\. In .+ paste it/);
      expect(place(key).note).toBe(`Copies your link, then opens ${place(key).name}`);
    }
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
    expect(SHARE_LINK_WORDS.button).toBe("Share your link");
    expect(SHARE_LINK_WORDS.copied).toBe("Link copied. Paste it in your bio.");
    expect("tip" in SHARE_LINK_WORDS).toBe(false);
  });
});
