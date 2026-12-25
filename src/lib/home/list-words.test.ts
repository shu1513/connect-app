import { describe, expect, it } from "vitest";
import { fromWords } from "@/lib/payments/earnings-words";
import { HOURS_WORDS, hoursAddedSaid } from "./hours-words";
import { LIST_WORDS, listParts, listSaid } from "./list-words";

const NAMES = ["Sam", "Priya", "Leo", "Ana", "Jo", "Mei", "Tom", "Ida"];

// `nameJoin` as it stood in ./check-in.ts until plans/171, part 3, piece 3r, word for word: what stood before a name
// in a list of names. The two screens that drew names with it draw them with `listParts` now.
const nameJoin = (index: number, count: number): string => (index === 0 ? "" : index === count - 1 ? " and " : ", ");

describe('several names in a row: "A, B and C" (plans/171, part 3, piece 3a)', () => {
  it("English is what `namesInWords` wrote by hand, for none, one, two, three and many", () => {
    // `namesInWords` as it stood in ./check-in.ts until this piece, word for word.
    const namesInWords = (names: string[]): string => names.map((name, index) => `${nameJoin(index, names.length)}${name}`).join("");
    for (let count = 0; count <= NAMES.length; count++) expect(listSaid(LIST_WORDS, NAMES.slice(0, count), "en"), String(count)).toBe(namesInWords(NAMES.slice(0, count)));
    expect([0, 1, 2, 3, 4].map((count) => listSaid(LIST_WORDS, NAMES.slice(0, count), "en"))).toEqual(["", "Sam", "Sam and Priya", "Sam, Priya and Leo", "Sam, Priya, Leo and Ana"]);
  });

  it("it is the list two other sentences of a host's screens join by hand today", () => {
    const days = ["Monday", "Wednesday", "Friday", "Sunday"];
    // "Those hours were added on Monday, Wednesday and Friday." `hoursAddedOn` as it stood in src/lib/booking/calendar-words.ts
    // until piece 3l, word for word; the sentence is the area "hours" now, and joins its days with the list helper.
    const hoursAddedOn = (names: string[]) => `Those hours were added on ${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}.`;
    for (let count = 2; count <= days.length; count++) {
      expect(hoursAddedOn(days.slice(0, count))).toBe(`Those hours were added on ${listSaid(LIST_WORDS, days.slice(0, count), "en")}.`);
      expect(hoursAddedSaid(HOURS_WORDS, LIST_WORDS, [1, 3, 5, 7].slice(0, count), false, "en")).toBe(hoursAddedOn(days.slice(0, count)));
    }
    // " (from 2 calls, expired member time and other earnings)"
    const pieces = ["2 calls", "expired member time", "member months", "other earnings"];
    for (let count = 1; count <= pieces.length; count++) expect(fromWords(pieces.slice(0, count))).toBe(` (from ${listSaid(LIST_WORDS, pieces.slice(0, count), "en")})`);
  });

  it("a name is put in as the letters it is: braces, commas and the word \"and\" in it change nothing", () => {
    expect(listSaid(LIST_WORDS, ["{rest}", "Sam, and Co", "{first} and {last}"], "en")).toBe("{rest}, Sam, and Co and {first} and {last}");
    expect(listSaid(LIST_WORDS, ["{second}", "{first}"], "en")).toBe("{second} and {first}");
  });

  it("drawn name by name, the words between are the ones `nameJoin` gave", () => {
    for (let count = 0; count <= NAMES.length; count++) {
      const byHand = Array.from({ length: count }, (_, index) => [nameJoin(index, count), index]).flat().filter((part) => part !== "");
      expect(listParts(LIST_WORDS, count, "en"), String(count)).toEqual(byHand);
    }
    expect(listParts(LIST_WORDS, 3, "en")).toEqual([0, ", ", 1, " and ", 2]);
    expect(listParts(LIST_WORDS, 1, "en")).toEqual([0]);
    expect(listParts(LIST_WORDS, 0, "en")).toEqual([]);
    expect(listParts(LIST_WORDS, -2, "en")).toEqual([]);
    // Each place stands exactly once, whatever the count: a screen draws every name, and none twice.
    for (let count = 1; count <= 12; count++) expect(listParts(LIST_WORDS, count, "en").filter((part) => typeof part === "number")).toEqual(Array.from({ length: count }, (_, place) => place));
  });

  it("a made-up language in another order: its own joins, a word after the last name, the last two turned round", () => {
    const made = { two: "{second} und {first}", start: "{first}; {rest}", middle: "{first} / {rest}", end: "{last} sowie {first} zusammen" };
    expect(listSaid(made, ["Sam", "Priya"], "de")).toBe("Priya und Sam");
    expect(listSaid(made, ["Sam", "Priya", "Leo"], "de")).toBe("Sam; Leo sowie Priya zusammen");
    expect(listSaid(made, ["Sam", "Priya", "Leo", "Ana"], "de")).toBe("Sam; Priya / Ana sowie Leo zusammen");
    expect(listParts(made, 2, "de")).toEqual([1, " und ", 0]);
    expect(listParts(made, 4, "de")).toEqual([0, "; ", 1, " / ", 3, " sowie ", 2, " zusammen"]);
  });
});
