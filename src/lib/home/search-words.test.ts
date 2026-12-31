import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FRONT_WORDS } from "@/lib/profiles/front-words";
import { APP_WORDS } from "./app-words";
import { BOOKING_WORDS } from "./booking-words";
import { CALL_WORDS } from "./call-words";
import { FRAME_WORDS } from "./frame-words";
import { HOST_CARD_WORDS, cardLanguages, cardPrice } from "./host-card-words";
import { LENGTH_WORDS } from "./length-words";
import { saidAgain } from "./said-again";
import { say } from "./say";
import { SEARCH_WORDS, moreSaid, tooShortSaid } from "./search-words";
import { sentenceParts } from "./sentence-parts";
import { SUGGESTED_WORDS, hideSaid, showMoreSaid } from "./suggested-words";
import { sentencesOf, translated } from "./translated";
import { faultsOfEnglish } from "./translation-rules";

const source = (path: string) => readFileSync(path, "utf8");

// Made-up translations, only to show that each language orders a sentence its own way. No translation file is read.
const GERMAN_SEARCH = translated(SEARCH_WORDS, {
  tooShort: [SEARCH_WORDS.tooShort, "Gib mindestens {min, plural, one {# Buchstaben oder eine Zahl} other {# Buchstaben oder Zahlen}} ein."],
  more: [SEARCH_WORDS.more, "Das sind die {count, plural, one {# beste Treffer} other {# besten Treffer}}. Tippe mehr, um die Liste zu kürzen."],
});
const JAPANESE_CARD = translated(HOST_CARD_WORDS, {
  pricePer15: [HOST_CARD_WORDS.pricePer15, "15分あたり{price}"],
  languages: [HOST_CARD_WORDS.languages, "言語：{languages}"],
  list: [HOST_CARD_WORDS.list, "{before}、{next}"],
  availableNow: [HOST_CARD_WORDS.availableNow, "今すぐ通話できます"],
});
// What a card's price line is written from (plans/194, part 1): the card's words, the booking page's sentence, a length in words.
const CARD_SAID = { card: HOST_CARD_WORDS, book: BOOKING_WORDS, lengths: LENGTH_WORDS };
const JAPANESE_SAID = {
  card: JAPANESE_CARD,
  book: translated(BOOKING_WORDS, { price: [BOOKING_WORDS.price, "{length}で{price}"] }),
  lengths: translated(LENGTH_WORDS, { minutes: [LENGTH_WORDS.minutes, "{minutes}分"] }),
};
const GERMAN_SUGGESTED = translated(SUGGESTED_WORDS, {
  showMore: [SUGGESTED_WORDS.showMore, "{count, plural, one {# weiteren} other {# weitere}} zeigen"],
  hide: [SUGGESTED_WORDS.hide, "{name} nicht mehr vorschlagen"],
  nextOpen: [SUGGESTED_WORDS.nextOpen, "<when></when> ist die nächste freie Zeit"],
  hidden: [SUGGESTED_WORDS.hidden, "Ausgeblendet."],
});

describe("finding a host, a host's card and \"Suggested hosts\" (plans/171, piece 2b)", () => {
  it("the search says in English what it always said", () => {
    expect(SEARCH_WORDS.title).toBe("Find a host");
    expect(SEARCH_WORDS.label).toBe("Name, handle, or social media name");
    expect(SEARCH_WORDS.placeholder).toBe("Search creator by name or @handle");
    expect(SEARCH_WORDS.appLabel).toBe("Name, @handle, or Instagram, TikTok or YouTube name");
    expect(SEARCH_WORDS.button).toBe("Search");
    expect(tooShortSaid(SEARCH_WORDS, 2, "en")).toBe("Type at least 2 letters or numbers.");
    expect(SEARCH_WORDS.nobody).toBe("Nobody found. Check the spelling, or try their handle or social media name.");
    expect(moreSaid(SEARCH_WORDS, 20, "en")).toBe("Showing the 20 best matches. Type more to narrow it down.");
    expect(SEARCH_WORDS.exploreTitle).toBe("Hosts to explore");
  });

  it("a card says her shortest call and what it costs (plans/194, part 1), \"Available now\", her languages in a row", () => {
    expect(cardPrice(CARD_SAID, { minutes: 30, cents: 8000 }, "en")).toBe("$80.00 for 30 minutes");
    expect(cardPrice(CARD_SAID, { minutes: 60, cents: 123456 }, "en")).toBe("$1,234.56 for 1 hour");
    expect(cardPrice(CARD_SAID, { minutes: 90, cents: 5000 }, "en", "aud")).toBe("A$50.00 for 1 hour 30 minutes");
    // The same sentence as the booking page's price line, so it exists once.
    expect(BOOKING_WORDS.price).toBe("{price} for {length}");
    // A price of zero can only be one set before 19 November 2026.
    expect(cardPrice(CARD_SAID, { minutes: 15, cents: 0 }, "en")).toBe("Free calls");
    expect(HOST_CARD_WORDS.availableNow).toBe("Available now");
    expect(cardLanguages(HOST_CARD_WORDS, ["English"], "en")).toBe("Languages: English");
    expect(cardLanguages(HOST_CARD_WORDS, ["English", "German", "Spanish"], "en")).toBe("Languages: English, German, Spanish");
  });

  it("\"Suggested hosts\" says in English what it always said", () => {
    expect(SUGGESTED_WORDS.title).toBe("Suggested hosts");
    expect(showMoreSaid(SUGGESTED_WORDS, 3, "en")).toBe("Show 3 more");
    expect(showMoreSaid(SUGGESTED_WORDS, 1, "en")).toBe("Show 1 more");
    expect(SUGGESTED_WORDS.whyTitle).toBe("Why these hosts?");
    expect(SUGGESTED_WORDS.why).toMatch(/^These are hosts you do not follow and have not called, who have open times\. /);
    expect(SUGGESTED_WORDS.why).toContain("Two places are kept for hosts who have been shown less often.");
    expect(SUGGESTED_WORDS.why).toMatch(/marked "Suggested"\.$/);
    expect(sentenceParts(SUGGESTED_WORDS.nextOpen, {}, { when: "2026-12-25T18:00:00.000Z" }, "en")).toEqual(["Next open time: ", { time: "2026-12-25T18:00:00.000Z" }]);
    expect(hideSaid(SUGGESTED_WORDS, "Maya Lopez", "en")).toBe("Hide Maya Lopez from my suggestions");
    expect(SUGGESTED_WORDS.hideTitle).toBe("Hide this suggestion");
    expect(SUGGESTED_WORDS.hidden).toBe("Hidden. You will not be suggested this host again. You can still find them with the search.");
    expect(SUGGESTED_WORDS.notHidden).toBe("Something went wrong. Nothing was changed. Please try again.");
  });

  it("the top bar, the places at the bottom of the apps and the front page say in English what they always said", () => {
    expect([FRAME_WORDS.mainNav, FRAME_WORDS.home, FRAME_WORDS.following, FRAME_WORDS.hosting, FRAME_WORDS.messages, FRAME_WORDS.account, FRAME_WORDS.createAccount, FRAME_WORDS.menu]).toEqual(["Main", "Home", "Following", "Hosting", "Messages", "My account", "Create an account", "Menu"]);
    expect(say(FRAME_WORDS.menuUnread, { unread: 3 }, "en")).toBe("Menu (3)");
    expect(say(FRAME_WORDS.messagesUnread, { unread: 12 }, "en")).toBe("Messages (12)");
    expect([APP_WORDS.placeSearch, CALL_WORDS.myCalls, APP_WORDS.account]).toEqual(["Search", "My calls", "Account"]);
    expect(APP_WORDS.messagesOff).toBe("Messages are not available in the app right now.");
    expect(FRONT_WORDS).toEqual({
      title: "Go from following to talking.",
      lead: "A private video call, just the two of you. You choose who, when and for how long.",
      searchLabel: "Who would you like to talk to?",
      searchPlaceholder: "Name or @handle",
      searchHint: "Type a name or their @handle from Instagram, TikTok or YouTube.",
      idLine: "Every host confirms their ID before a call. Nothing is charged when you ask.",
      becomeHost: "Become a host",
    });
  });

  it("another language orders each sentence its own way and counts its own way", () => {
    expect(tooShortSaid(GERMAN_SEARCH, 2, "de")).toBe("Gib mindestens 2 Buchstaben oder Zahlen ein.");
    expect(moreSaid(GERMAN_SEARCH, 20, "de")).toBe("Das sind die 20 besten Treffer. Tippe mehr, um die Liste zu kürzen.");
    // The amount stays "$25.00" and stands after the words; the names are put in a row the language's own way.
    expect(cardPrice(JAPANESE_SAID, { minutes: 30, cents: 5000 }, "ja")).toBe("30分で$50.00");
    expect(cardLanguages(JAPANESE_CARD, ["English", "German", "Spanish"], "ja")).toBe("言語：English、German、Spanish");
    expect(showMoreSaid(GERMAN_SUGGESTED, 1, "de")).toBe("1 weiteren zeigen");
    expect(showMoreSaid(GERMAN_SUGGESTED, 3, "de")).toBe("3 weitere zeigen");
    expect(hideSaid(GERMAN_SUGGESTED, "Maya", "de")).toBe("Maya nicht mehr vorschlagen");
    // The moment first, the words after it.
    expect(sentenceParts(GERMAN_SUGGESTED.nextOpen, {}, { when: "2026-12-25T18:00:00.000Z" }, "de")).toEqual([{ time: "2026-12-25T18:00:00.000Z" }, " ist die nächste freie Zeit"]);
  });

  it("a sentence that waits for its translation stands in English, counted the English way", () => {
    expect(cardPrice(JAPANESE_SAID, { minutes: 15, cents: 0 }, "ja")).toBe("Free calls");
    // Polish has a form of its own for 2 to 4, which the English sentence does not have: it is counted the English way.
    expect(tooShortSaid(translated(SEARCH_WORDS, {}), 2, "pl")).toBe("Type at least 2 letters or numbers.");
    expect(moreSaid(translated(SEARCH_WORDS, {}), 20, "fr")).toBe("Showing the 20 best matches. Type more to narrow it down.");
  });

  it("the notice after the X travels in English and is said again in the reader's language; any other text is shown as it came", () => {
    const again = saidAgain([[SUGGESTED_WORDS, GERMAN_SUGGESTED]], {}, "de");
    expect(again(SUGGESTED_WORDS.hidden)).toBe("Ausgeblendet.");
    // Not translated yet: English.
    expect(again(SUGGESTED_WORDS.notHidden)).toBe(SUGGESTED_WORDS.notHidden);
    expect(again("Your request was sent.")).toBe("Your request was sent.");
    expect(source("src/app/suggestions/actions.ts")).toContain("SUGGESTED_WORDS.hidden");
    // (The home page says the request box's notices again too since piece 2g, so its list has more than this one pair.)
    expect(source("src/app/page.tsx")).toContain('[SUGGESTED_WORDS, words(language, "suggested")],');
  });

  it("every English sentence is sound: its blanks and plural forms can be read", () => {
    for (const area of [SEARCH_WORDS, HOST_CARD_WORDS, SUGGESTED_WORDS, FRONT_WORDS, FRAME_WORDS, APP_WORDS]) for (const { name, english } of sentencesOf(area)) expect(faultsOfEnglish(english), name).toEqual([]);
  });

  it("none of these pages and parts writes a sentence of its own any more", () => {
    // What a person reads stands between tags, or in quotes after a label; a letter there would be a sentence left behind.
    const written = (text: string) => [...[...text.matchAll(/>\s*([A-Z][a-z]+[^<>{}]*)</g)].map((found) => found[1].trim()), ...[...text.matchAll(/(?:label|aria-label|title|placeholder)="([^"]+)"/g)].map((found) => found[1])];
    for (const file of ["src/app/search/page.tsx", "src/components/search-box.tsx", "src/components/host-card.tsx", "src/components/suggested-hosts.tsx", "mobile/src/app/(tabs)/_layout.tsx", "mobile/src/hosts/search.tsx"]) expect(written(source(file)), file).toEqual([]);
    // The founder's pages are English, and so is the way to them.
    expect(written(source("src/components/site-page.tsx"))).toEqual(["Admin"]);
    // The visitor's front page: everything of src/app/page.tsx up to the signed-in home page.
    const page = source("src/app/page.tsx");
    expect(written(page.slice(page.indexOf("async function FrontPage"), page.indexOf("export default async function HomePage")))).toEqual([]);
    // The apps' "Suggested hosts": the box and its cards.
    const sections = source("mobile/src/home/sections.tsx");
    expect(written(sections.slice(sections.indexOf("function SuggestedCard")))).toEqual([]);
  });

  it("the door for the apps is handed the asker's language at each address of these screens", () => {
    expect(source("src/app/api/app/search/route.ts")).toContain("asked.language");
    expect(source("src/app/api/app/home/route.ts")).toContain("asked.language");
    const steps = source("src/app/api/app/suggestions/[step]/route.ts");
    // Every refusal of the four small steps names the language.
    expect(steps.match(/refuse\(/g)?.length).toBe(steps.match(/asked\.language\)/g)?.length);
  });
});
