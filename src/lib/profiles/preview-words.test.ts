import { describe, expect, it } from "vitest";
import { canBeDrawn, previewCode, previewDescription, previewLines, previewPrice, previewTitle } from "./preview-words";

const youtube = { label: "YouTube", name: "mayacooks" };
// Maya charges $40.00 for 30 minutes and offers 30 minutes and 1 hour: she sells no call of 15 minutes.
const maya = { displayName: "Maya", pricePer15Cents: 2000, lengths: "30,60", socials: [youtube] };

describe("the card's title and description (plans/71, choices A and B)", () => {
  it("names her typed name first and the confirmed account after it (the founder, 15 December 2026)", () => {
    expect(previewTitle(maya)).toBe("Maya (YouTube @mayacooks)");
    expect(previewDescription(maya)).toBe("Book a video call with Maya. $40.00 for 30 minutes.");
  });

  it("is the typed name alone for a host with no confirmed account to show", () => {
    expect(previewTitle({ ...maya, socials: [] })).toBe("Maya");
    expect(previewDescription({ ...maya, socials: [] })).toBe("Book a video call with Maya. $40.00 for 30 minutes.");
  });

  it("keeps a name in any script: the chat app writes that text itself", () => {
    expect(previewTitle({ ...maya, displayName: "마야" })).toBe("마야 (YouTube @mayacooks)");
    expect(previewDescription({ ...maya, displayName: "마야" })).toBe("Book a video call with 마야. $40.00 for 30 minutes.");
  });

  it("says what the page says for an old profile with no price (choice O)", () => {
    expect(previewDescription({ ...maya, pricePer15Cents: 0 })).toBe("Book a video call with Maya. Free private video call.");
  });
});

describe("the price a card says: her shortest call and what it costs (plans/194, part 1)", () => {
  it("names the shortest length she offers, never a call of 15 minutes she does not sell", () => {
    expect(previewPrice(maya)).toBe("$40.00 for 30 minutes");
    expect(previewPrice({ ...maya, lengths: "15,30,60" })).toBe("$20.00 for 15 minutes");
    expect(previewPrice({ ...maya, lengths: "60" })).toBe("$80.00 for 1 hour");
    expect(previewPrice({ ...maya, lengths: "90" })).toBe("$120.00 for 1 hour 30 minutes");
  });

  it("uses the lengths a new calendar starts with for a host who has saved none, and her own money", () => {
    expect(previewPrice({ ...maya, lengths: null })).toBe("$20.00 for 15 minutes");
    expect(previewPrice({ ...maya, priceCurrency: "aud" })).toBe("A$40.00 for 30 minutes");
  });
});

describe("what the picture can draw (choice H)", () => {
  it("draws English, accented, Vietnamese and Cyrillic names, and the price's own characters", () => {
    for (const text of ["Maya", "José", "Łukasz", "Nguyễn", "Иван", "O’Brien", "YouTube @maya.cooks_1", "$2,500.00 per 15 minutes", "$10,000.00 for 1 hour 30 minutes", "Free private video call"]) {
      expect(canBeDrawn(text), text).toBe(true);
    }
  });

  it("does not draw another script, an emoji, or a letter the font lacks", () => {
    for (const text of ["마야", "Maya ✨", "مايا", "まや", "Maya­", "Ĕva", "1️⃣"]) {
      expect(canBeDrawn(text), text).toBe(false);
    }
  });
});

describe("the picture's lines (choices D, G and H)", () => {
  it("are the name, the account, the price and the line with her name", () => {
    expect(previewLines(maya)).toEqual({ letter: "M", main: "Maya", below: "YouTube @mayacooks", price: "$40.00 for 30 minutes", call: "Book a video call with Maya." });
  });

  it("are the name as the big line for a host with no confirmed account", () => {
    expect(previewLines({ ...maya, socials: [] })).toEqual({ letter: "M", main: "Maya", below: null, price: "$40.00 for 30 minutes", call: "Book a video call with Maya." });
  });

  it("leave out a name that cannot be drawn, and its first letter too: her account is then the big line", () => {
    expect(previewLines({ ...maya, displayName: "마야" })).toEqual({ letter: null, main: "YouTube @mayacooks", below: null, price: "$40.00 for 30 minutes", call: "Book a video call." });
    expect(previewLines({ ...maya, displayName: "마야", socials: [] })).toMatchObject({ letter: null, main: null, below: null, call: "Book a video call." });
  });

  it("leave out a name with an emoji whole, but keep its first letter", () => {
    expect(previewLines({ ...maya, displayName: "Maya ✨" })).toMatchObject({ letter: "M", main: "YouTube @mayacooks", below: null, call: "Book a video call." });
  });

  it("draw an accent that was typed as a letter and a separate mark", () => {
    expect(previewLines({ ...maya, displayName: "José" })).toMatchObject({ letter: "J", main: "José", below: "YouTube @mayacooks", call: "Book a video call with José." });
  });

  it("never hold a text that cannot be drawn", () => {
    for (const displayName of ["Maya", "마야", "Maya ✨", "ŉ", "✨"]) {
      for (const socials of [[youtube], []]) {
        const lines = previewLines({ displayName, pricePer15Cents: 2000, lengths: "30,60", socials });
        for (const text of Object.values(lines)) expect(text === null || canBeDrawn(text), `${displayName}: ${text}`).toBe(true);
      }
    }
  });
});

describe("the code in the picture's address (choice J)", () => {
  const shown = { ...maya, photoId: "5b0c6a52-0d0e-4c58-9d0b-0d3a2f1c9e11" };
  const code = previewCode(shown);

  it("is twelve characters, and the same for the same host", () => {
    expect(code).toMatch(/^[0-9a-f]{12}$/);
    expect(previewCode({ ...shown, socials: [{ ...youtube }] })).toBe(code);
  });

  it("changes when the photo, the price or a name changes", () => {
    const changed = [
      { ...shown, photoId: null },
      { ...shown, photoId: "9f8d3c1e-7a6b-4b2a-8c1d-2e3f4a5b6c7d" },
      { ...shown, pricePer15Cents: 2500 },
      // Another shortest call is another price line (plans/194, part 1).
      { ...shown, lengths: "15,30,60" },
      // The same number in another money is another picture (plans/182, part 5); naming US dollars changes nothing.
      { ...shown, priceCurrency: "aud" },
      { ...shown, displayName: "Maya K" },
      { ...shown, socials: [{ label: "YouTube", name: "mayabakes" }] },
      { ...shown, socials: [{ label: "TikTok", name: "mayacooks" }] },
      { ...shown, socials: [] },
    ].map(previewCode);
    expect(new Set([code, ...changed]).size).toBe(changed.length + 1);
  });

  it("does not change with a length that is not her shortest", () => {
    expect(previewCode({ ...shown, lengths: "30,45,60" })).toBe(code);
  });

  it("does not change with an account that is not her heading", () => {
    expect(previewCode({ ...shown, socials: [youtube, { label: "TikTok", name: "maya" }] })).toBe(code);
  });
});
