import { foldSign, fromEnd, signFor, slopFor } from "./direction-rules";

describe("a sign that points along the reading", () => {
  it("is written as today in a language read from the left", () => {
    expect(signFor("‹", "ltr")).toBe("‹");
    expect(signFor("›", "ltr")).toBe("›");
    expect(foldSign(false, "ltr")).toBe("▸");
    expect(foldSign(true, "ltr")).toBe("▾");
  });

  it("in Arabic starts its line from the right; the phone then draws ‹ and › as each other", () => {
    expect(signFor("‹", "rtl")).toBe("\u200F‹");
    expect(signFor("›", "rtl")).toBe("\u200F›");
  });

  it("in Arabic a part folded shut points to the left, an open one still down, both at the line's start", () => {
    expect(foldSign(false, "rtl")).toBe("\u200F◂");
    expect(foldSign(true, "rtl")).toBe("\u200F▾");
  });
});

describe("a box that hangs under a thing, its end edge on the thing's", () => {
  // Three dots 48 wide: at the right of a 390 screen read from the left, at the left of one read from the right.
  it("read from the left: the room to the right of the thing", () => {
    expect(fromEnd(326, 48, 390, "ltr")).toBe(16);
  });

  it("read from the right: the room to the left of the thing, so the box opens toward the inside there too", () => {
    expect(fromEnd(16, 48, 390, "rtl")).toBe(16);
    expect(fromEnd(326, 48, 390, "rtl")).toBe(326);
  });
});

describe("how far beyond a thing a press counts", () => {
  const slop = { top: 11, bottom: 11, left: 4, right: 8 };
  it("is as given in a language read from the left", () => {
    expect(slopFor(slop, "ltr")).toBe(slop);
  });
  it("changes sides in Arabic: the wider side stays after the words", () => {
    expect(slopFor(slop, "rtl")).toEqual({ top: 11, bottom: 11, left: 8, right: 4 });
  });
});
