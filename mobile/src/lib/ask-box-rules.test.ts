import { asideOf, EDGE, kindOf, placeOf, pressCounts, TOO_SOON_MS, UNDER, widthIn, WIDEST } from "./ask-box-rules";

const phone = { width: 390, height: 844, top: 47, bottom: 34 };

describe("where the little box stands", () => {
  it("is as wide as the screen allows, and no wider than its widest", () => {
    expect(widthIn(390)).toBe(WIDEST);
    expect(widthIn(320)).toBe(320 - 2 * EDGE);
    expect(widthIn(10)).toBe(0);
  });

  it("stands under the point pressed, its middle at the point", () => {
    expect(placeOf({ x: 195, y: 300 }, phone, 180)).toEqual({ left: 195 - WIDEST / 2, top: 300 + UNDER });
  });

  it("stays on the screen left and right", () => {
    expect(placeOf({ x: 5, y: 300 }, phone, 180).left).toBe(EDGE);
    expect(placeOf({ x: 385, y: 300 }, phone, 180).left).toBe(390 - WIDEST - EDGE);
  });

  it("opens toward the inside from either side alike: a screen read from the right is the mirror image", () => {
    // What stands at the right for Maya stands at the left for Noor: a press as far from the other edge.
    for (const x of [5, 40, 120, 195]) {
      const here = placeOf({ x, y: 300 }, phone, 180);
      const turned = placeOf({ x: phone.width - x, y: 300 }, phone, 180);
      expect(turned.top).toBe(here.top);
      // The box's right edge is as far from the screen's right as the other's left edge is from the left.
      expect(phone.width - (turned.left + widthIn(phone.width))).toBe(here.left);
    }
  });

  it("stands over the point where there is no room under it", () => {
    expect(placeOf({ x: 195, y: 760 }, phone, 180).top).toBe(760 - UNDER - 180);
  });

  it("with room on neither side, stands as low as the screen allows, clear of the home bar", () => {
    expect(placeOf({ x: 195, y: 420 }, phone, 700).top).toBe(844 - 34 - EDGE - 700);
  });

  it("never stands under the clock, however tall it is", () => {
    expect(placeOf({ x: 195, y: 420 }, phone, 2000).top).toBe(47 + EDGE);
    expect(placeOf({ x: 195, y: -500 }, phone, 180).top).toBe(47 + EDGE);
  });

  it("with nothing pressed, stands at the top, in the middle: never in the middle of the screen", () => {
    expect(placeOf(null, phone, 180)).toEqual({ left: (390 - WIDEST) / 2, top: 47 + EDGE });
  });
});

describe("which presses on the box count", () => {
  const shown = 10_000;
  it("none before the box is in view", () => {
    expect(pressCounts(0, null, 99_999)).toBe(false);
  });
  it("not a finger put down in its first moments, however long it is held", () => {
    expect(pressCounts(shown, shown + TOO_SOON_MS - 100, shown + TOO_SOON_MS + 5000)).toBe(false);
  });
  it("a finger put down after that", () => {
    expect(pressCounts(shown, shown + TOO_SOON_MS, shown + TOO_SOON_MS + 80)).toBe(true);
  });
  it("a press no finger made (a screen reader's) by its own moment; an older finger does not count against it", () => {
    expect(pressCounts(shown, null, shown + TOO_SOON_MS)).toBe(true);
    expect(pressCounts(shown, shown - 3000, shown + TOO_SOON_MS)).toBe(true);
    expect(pressCounts(shown, null, shown + 10)).toBe(false);
  });
});

describe("what closing the box without an answer does", () => {
  const no = { text: "Cancel", style: "cancel" as const };
  const yes = { text: "End", style: "destructive" as const };
  it("is the button that says no", () => {
    expect(asideOf([yes, no])).toBe(no);
  });
  it("is the only button of a notice", () => {
    const ok = { text: "OK" };
    expect(asideOf([ok])).toBe(ok);
  });
  it("is nothing where several buttons hold no 'no'", () => {
    expect(asideOf([yes, { text: "Other" }])).toBeNull();
  });
  it("draws the taking-away button in red, the no plain, any other as the main one", () => {
    expect([yes, no, { text: "OK" }].map(kindOf)).toEqual(["danger", "plain", "main"]);
  });
});
