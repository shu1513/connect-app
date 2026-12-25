import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CARDS_WORDS } from "@/lib/home/cards-words";
import { say } from "@/lib/home/say";
import { SMALL_WORDS } from "@/lib/home/small-words";
import { translated } from "@/lib/home/translated";
import { AREAS } from "@/words/areas";
import { cardExpired, cardExpires, cardLabel, cardLine, cardsShown, removedSaid } from "./saved-card-rules";

const at = new Date("2026-12-15T12:00:00Z");
const card = (id: string, expMonth: number, expYear: number, brand = "visa", last4 = "4242") => ({ id, brand, last4, expMonth, expYear });

describe("a saved card", () => {
  it("is named by its brand and last four digits", () => {
    expect(cardLabel(SMALL_WORDS, { brand: "visa", last4: "4242" }, "en")).toBe("Visa ending 4242");
    expect(cardLabel(SMALL_WORDS, { brand: "amex", last4: "0005" }, "en")).toBe("American Express ending 0005");
    expect(cardLabel(SMALL_WORDS, { brand: "something_new", last4: "1111" }, "en")).toBe("Card ending 1111");
  });

  it("says its last month as 08/29", () => {
    expect(cardExpires({ expMonth: 8, expYear: 2029 })).toBe("08/29");
  });

  it("can be used to the end of the month on it", () => {
    expect(cardExpired({ expMonth: 12, expYear: 2026 }, at)).toBe(false);
    expect(cardExpired({ expMonth: 11, expYear: 2026 }, at)).toBe(true);
    expect(cardExpired({ expMonth: 1, expYear: 2027 }, at)).toBe(false);
    expect(cardExpired({ expMonth: 12, expYear: 2025 }, at)).toBe(true);
  });

  it("the card used first is the first in the list that has not expired", () => {
    const shown = cardsShown(SMALL_WORDS, [card("a", 11, 2026), card("b", 8, 2029), card("c", 1, 2028)], at, "en");
    expect(shown.map((one) => [one.id, one.expired, one.first])).toEqual([
      ["a", true, false],
      ["b", false, true],
      ["c", false, false],
    ]);
  });

  it("with only expired cards none is used first", () => {
    expect(cardsShown(SMALL_WORDS, [card("a", 11, 2026)], at, "en").some((one) => one.first)).toBe(false);
  });
});

// A made-up translation, only to show that a blank goes where another language puts it. No translation file is read.
const JAPANESE = translated(CARDS_WORDS, {
  expires: [CARDS_WORDS.expires, "{date}まで有効"],
  expired: [CARDS_WORDS.expired, "{date}に期限切れ"],
  removeNamed: [CARDS_WORDS.removeNamed, "{card}を削除"],
  "app.useFirstNamed": [CARDS_WORDS.app.useFirstNamed, "{card}を最初に使う"],
  removed: [CARDS_WORDS.removed, "カードを削除しました。"],
});

describe('"My cards" (plans/171, piece 2h)', () => {
  it("every sentence reads in English as the page and the apps said it before", () => {
    expect(CARDS_WORDS).toEqual({
      title: "My cards",
      backToAccount: "← My account",
      intro: "The first card is used when you ask for a call. A card is added when you type it for a call.",
      none: "No saved card.",
      expires: "expires {date}",
      expired: "expired {date}",
      usedFirst: "used first",
      useFirst: "Use first",
      remove: "Remove",
      removeNamed: "Remove {card}",
      removed: "Card removed.",
      removedStillNeeded: "Card removed. It is still used for the requests and calls you made with it, and is deleted after them.",
      first: "This card is now used first.",
      notFound: "That card is no longer in your account.",
      app: {
        useFirstNamed: "Use first: {card}",
        removeNamed: "Remove: {card}",
        notKnown: "We could not tell whether that was done. Look at what the screen shows now before you try again.",
      },
    });
    expect(AREAS.cards).toBe(CARDS_WORDS);
  });

  it("a card's line says its last month, and whether that month is over", () => {
    expect(cardLine(CARDS_WORDS, { expires: "08/29", expired: false }, "en")).toBe("expires 08/29");
    expect(cardLine(CARDS_WORDS, { expires: "08/25", expired: true }, "en")).toBe("expired 08/25");
    expect(cardLine(JAPANESE, { expires: "08/29", expired: false }, "ja")).toBe("08/29まで有効");
    expect(cardLine(JAPANESE, { expires: "08/25", expired: true }, "ja")).toBe("08/25に期限切れ");
  });

  it("what a screen reader says for a card's buttons is the button's word with the card's name, as before", () => {
    const card = cardLabel(SMALL_WORDS, { brand: "visa", last4: "4242" }, "en");
    expect(say(CARDS_WORDS.removeNamed, { card }, "en")).toBe(`${CARDS_WORDS.remove} ${card}`);
    expect(say(CARDS_WORDS.app.useFirstNamed, { card }, "en")).toBe(`${CARDS_WORDS.useFirst}: ${card}`);
    expect(say(CARDS_WORDS.app.removeNamed, { card }, "en")).toBe(`${CARDS_WORDS.remove}: ${card}`);
    expect(say(JAPANESE.removeNamed, { card }, "ja")).toBe("Visa ending 4242を削除");
    expect(say(JAPANESE.app.useFirstNamed, { card }, "ja")).toBe("Visa ending 4242を最初に使う");
  });

  it('a press on "Remove" is answered with what became of the card', () => {
    expect(removedSaid(CARDS_WORDS, { removed: true, stillNeeded: false })).toBe("Card removed.");
    expect(removedSaid(CARDS_WORDS, { removed: true, stillNeeded: true })).toBe("Card removed. It is still used for the requests and calls you made with it, and is deleted after them.");
    expect(removedSaid(CARDS_WORDS, { removed: false, stillNeeded: false })).toBe("That card is no longer in your account.");
    expect(removedSaid(JAPANESE, { removed: true, stillNeeded: false })).toBe("カードを削除しました。");
    // A sentence nobody has translated is said in English.
    expect(removedSaid(JAPANESE, { removed: false, stillNeeded: false })).toBe("That card is no longer in your account.");
  });

  it("the page, its steps and the apps' door say it in the reader's language", () => {
    const source = (path: string) => readFileSync(path, "utf8");
    const page = source("src/app/account/cards/page.tsx");
    expect(page).toContain('const said = words(language, "cards");');
    expect(page).toContain("savedCardsOf(user.id, new Date(), language)");
    expect(source("src/app/account/cards/actions.ts")).toContain('words(await viewerLanguage(), "cards")');
    expect(source("src/app/api/app/cards/route.ts")).toContain("asked.language");
    expect(source("src/app/api/app/cards/[id]/[step]/route.ts")).toContain('words(asked.language, "cards")');
    // The request box and the apps' summary name each card in the reader's language too.
    expect(source("src/components/request-box.tsx")).toContain("savedCardsOf(person.id, now, language)");
    expect(source("src/lib/app-door/booking.ts")).toContain("savedCardsOf(person.id, now, language)");
  });
});
