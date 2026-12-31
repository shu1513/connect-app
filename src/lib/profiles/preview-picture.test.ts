import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { drawPreview } from "./preview-picture";
import { DRAWN, previewLines } from "./preview-words";

/** The network's door, replaced by one that records and refuses. The drawing tool's own built-in parts ("data:") are let through. */
function blockTheNetwork(): string[] {
  const asked: string[] = [];
  const real = globalThis.fetch;
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const address = String(input instanceof Request ? input.url : input);
    if (address.startsWith("data:")) return real(input, init);
    asked.push(address);
    throw new Error("The network is blocked in this test.");
  });
  return asked;
}

afterEach(() => vi.unstubAllGlobals());

describe("the card's picture (plans/71, choices E and H)", () => {
  it("draws every letter of the list with the built-in font: nobody outside is asked", async () => {
    const asked = blockTheNetwork();
    const every = DRAWN.flatMap(([from, to]) => Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i)));
    // One picture for all of them: each letter is looked up on its own before a line is cut to fit.
    const quarter = Math.ceil(every.length / 4);
    const [main, below, price, call] = [0, 1, 2, 3].map((part) => every.slice(part * quarter, (part + 1) * quarter).join(""));
    await drawPreview({ letter: "M", main, below, price, call }, null);
    expect(asked).toEqual([]);
  });

  it("is a JPEG of 1200 by 630 under 300 kilobytes, with a photo and without, and for names that are left out", async () => {
    const asked = blockTheNetwork();
    const photo = await sharp({ create: { width: 512, height: 512, channels: 3, background: "#0ea5e9" } }).jpeg().toBuffer();
    for (const [displayName, bytes] of [["Maya", photo], ["마야", null], ["Maya ✨", photo]] as const) {
      const picture = await drawPreview(previewLines({ displayName, pricePer15Cents: 2000, lengths: "30,60", socials: [{ label: "YouTube", name: "mayacooks" }] }), bytes);
      const { format, width, height } = await sharp(picture).metadata();
      expect({ format, width, height }).toEqual({ format: "jpeg", width: 1200, height: 630 });
      expect(picture.length).toBeLessThan(300_000);
    }
    expect(asked).toEqual([]);
  });
});
