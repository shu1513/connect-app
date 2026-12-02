import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SHARE_LINK_WORDS, shareOrCopy } from "./share-link";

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

describe("one press of \"Share your link\"", () => {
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

  it("on the home page and the hosting settings page, with the tip under it, and \"Copy your link\" is gone", () => {
    for (const page of ["../app/page.tsx", "../app/host/page.tsx"]) {
      const code = read(page);
      expect(code).toContain("<ShareLink address={hostPageAddress(");
      expect(code).toContain("SHARE_LINK_WORDS.tip");
      expect(code).not.toContain("<CopyLink");
    }
    expect(read("../components/copy-link.tsx")).not.toContain("Copy your link\"");
  });

  it("and the Google note keeps its own button, which only copies", () => {
    expect(read("../components/auth-forms.tsx")).toContain("<CopyLink label={GOOGLE_NOTE_WORDS.copy} notCopied={GOOGLE_NOTE_WORDS.notCopied} />");
    // The copy-only button never reaches for the share menu.
    const copyOnly = read("../components/copy-link.tsx").split("export function ShareLink")[0];
    expect(copyOnly).toContain("export function CopyLink");
    expect(copyOnly).not.toContain("navigator.share");
  });

  it("says the words the founder accepted", () => {
    expect(SHARE_LINK_WORDS.button).toBe("Share your link");
    expect(SHARE_LINK_WORDS.copied).toBe("Link copied. Paste it in your bio.");
    expect(SHARE_LINK_WORDS.tip).toBe("For your Instagram, TikTok or Linktree bio, copy your link and paste it there.");
  });
});
