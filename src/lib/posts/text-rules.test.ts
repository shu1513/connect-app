import { describe, expect, it } from "vitest";
import { firstWords, hasWebAddress, lengthOf, readNote, readWords, TEXT_POSTS } from "./text-rules";

describe("the numbers of a text post (plans/144, answer 7)", () => {
  it("500 characters a post, 3 posts in 24 hours", () => {
    expect(TEXT_POSTS.wordsMax).toBe(500);
    expect(TEXT_POSTS.most).toBe(3);
    expect(TEXT_POSTS.withinHours).toBe(24);
  });
});

describe("reading the words she typed (M1)", () => {
  it("keeps line breaks", () => {
    expect(readWords("one\ntwo")).toBe("one\ntwo");
    expect(readWords("one\r\ntwo\rthree")).toBe("one\ntwo\nthree");
  });
  it("makes one empty line of a row of empty lines", () => {
    expect(readWords("one\n\n\n\n\ntwo")).toBe("one\n\ntwo");
    expect(readWords("one\n  \n\t\n \ntwo")).toBe("one\n\ntwo");
    expect(readWords("one\n\ntwo")).toBe("one\n\ntwo");
  });
  it("takes away what stands before the first word and after the last", () => {
    expect(readWords("\n\n  hello  \n\n")).toBe("hello");
    expect(readWords("hello   \nthere\t")).toBe("hello\nthere");
  });
  it("keeps the line breaks some programs paste (U+2028, U+2029)", () => {
    expect(readWords("one\u2028two\u2029three")).toBe("one\ntwo\nthree");
  });
  it("reads words in which nothing can be seen as nothing written, and keeps such a sign inside words", () => {
    expect(readWords("\u200B")).toBe("");
    expect(readWords(" \u200B\n\u2060\uFEFF ")).toBe("");
    expect(readNote("\u200B")).toBe("");
    expect(readWords("a\u200Bb")).toBe("a\u200Bb");
    expect(readWords("👩\u200D👧")).toBe("👩\u200D👧");
  });
  it("reads only blanks as nothing written", () => {
    expect(readWords("")).toBe("");
    expect(readWords(" \n\t \r\n ")).toBe("");
  });
  it("leaves out characters that are no writing (the database refuses the first of them)", () => {
    expect(readWords("a\u0000b\u001bc")).toBe("abc");
    expect(readWords("\u0000")).toBe("");
  });
  it("reads a very long row of blanks at once", () => {
    const began = Date.now();
    expect(readWords(`${" ".repeat(300_000)}x${" ".repeat(300_000)}\ny`)).toBe("x\ny");
    expect(Date.now() - began).toBeLessThan(2_000);
  });
  it("keeps the letters of every alphabet and picture-letters whole", () => {
    expect(readWords("Привет 👋🏽 مرحبا")).toBe("Привет 👋🏽 مرحبا");
  });
});

describe("the length of a post", () => {
  it("counts whole characters, not their parts", () => {
    expect(lengthOf("hello")).toBe(5);
    expect(lengthOf("😀")).toBe(1);
    expect("😀".length).toBe(2);
    expect(lengthOf("é".repeat(500))).toBe(500);
  });
  it("counts a line break as one", () => {
    expect(lengthOf(readWords("a\r\nb"))).toBe(3);
  });
});

describe("a web address in a post (M2)", () => {
  const refused = [
    "Come to http://example.com today",
    "https://example.com",
    "HTTPS://EXAMPLE.COM",
    "look at www.example.com",
    "www.example",
    "my site is example.com",
    "cafe.com",
    // The pattern the app has for names knows only a to z. Here a letter is a letter of any alphabet.
    "café.com",
    "сайт.рф",
    "пример.com",
    "例え.テスト",
    // The wide dot, wide letters, and an accent typed as a sign of its own.
    "example．com",
    "ｅｘａｍｐｌｅ．ｃｏｍ",
    "cafe\u0301.com",
    "हिंदी.भारत",
    "(www.example.com)",
    "See www.example",
    "pay me at example.io/pay",
    "shop.example.co.uk",
    "find me on t.me/ana",
    "bit.ly/3abc",
    // An email address holds a site's name.
    "write to ana@example.com",
    // Four numbers with dots between them.
    "192.0.2.1",
    "go to 10.0.0.1 now",
    // No space after the full stop: refused, and the sentence she reads says how to fix it.
    "See you soon.Bye",
    "New video is up.Watch it tonight",
  ];
  const allowed = [
    "See you soon. Bye",
    "New video on Friday!",
    "I am live at 7 p.m. tonight",
    "e.g. a call about cooking",
    "i.e. tomorrow",
    "Made in the U.S.A.",
    "Dr. Ana and Mr. Ben",
    "Ask me about my Ph.D. thesis",
    // Three numbers with dots: a date.
    "See you on 17.12.2026",
    "Version 1.2.3 is out",
    "It costs $5.00 for 15 minutes",
    "3.5 hours of talking",
    "Wait... what?",
    "Wait… what?",
    // "www." only at the start of a word.
    "Awww. Thank you!",
    "Awwww... so kind",
    // The full stop of Japanese and Chinese has no space after it.
    "こんにちは。ありがとうございます。",
    "你好。谢谢大家。",
    "So... yes",
    "Really?! Yes.",
    "Line one.\nLine two.",
    // An @name is allowed.
    "Find me as @ana on the networks",
    // Spelled out: not caught. "Report" and "Take down" are for these.
    "my site dot com",
    "Привет. Как дела?",
    "",
  ];
  it.each(refused)("refuses: %s", (words) => {
    expect(hasWebAddress(words)).toBe(true);
  });
  it.each(allowed)("lets through: %s", (words) => {
    expect(hasWebAddress(words)).toBe(false);
  });
});

describe("the start of a post, for the box before \"Delete\"", () => {
  it("is the whole of a short post, on one line", () => {
    expect(firstWords("Hello.\n\nSecond line.")).toBe("Hello. Second line.");
  });
  it("is cut at whole characters", () => {
    expect(firstWords("😀".repeat(100))).toBe(`${"😀".repeat(80)}…`);
    expect(firstWords(`${"a".repeat(79)} bcd`)).toBe(`${"a".repeat(79)}…`);
  });
});

describe("the founder's few words at \"Take down\"", () => {
  it("are one line, cut at the limit", () => {
    expect(readNote("  advertising\nanother   service ")).toBe("advertising another service");
    expect(lengthOf(readNote("a".repeat(900)))).toBe(TEXT_POSTS.noteMax);
  });
  it("are empty when nothing was typed", () => {
    expect(readNote("  \n ")).toBe("");
  });
});
