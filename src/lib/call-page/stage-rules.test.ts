import { describe, expect, it } from "vitest";
import { largeSpace, nearestCorner, nextCorner, smallPictures, START_CORNER, type Corner } from "./stage-rules";

describe("the call's stage: the other person large, oneself small (plans/113-call-screen-other-person-large.md)", () => {
  const here = { otherHere: true, otherShares: false, reconnecting: false, otherSeen: true };

  it("the other person has the large space, with their camera on or off", () => {
    expect(largeSpace(here)).toBe("person");
  });

  it("a screen they share takes the large space, and gives it back when they stop", () => {
    expect(largeSpace({ ...here, otherShares: true })).toBe("screen");
    expect(largeSpace({ ...here, otherShares: false })).toBe("person");
  });

  it("says that they have not joined yet, or that they have left", () => {
    expect(largeSpace({ otherHere: false, otherShares: false, reconnecting: false, otherSeen: false })).toBe("not_joined");
    expect(largeSpace({ otherHere: false, otherShares: false, reconnecting: false, otherSeen: true })).toBe("left");
  });

  it("never says 'has left' while the connection is being found again", () => {
    expect(largeSpace({ otherHere: false, otherShares: false, reconnecting: true, otherSeen: true })).toBe("reconnecting");
    expect(largeSpace({ otherHere: false, otherShares: false, reconnecting: true, otherSeen: false })).toBe("reconnecting");
  });

  it("a stumble in the connection does not take away a person who is still shown", () => {
    expect(largeSpace({ ...here, reconnecting: true })).toBe("person");
  });

  it("one's own picture is the only small one in an ordinary call", () => {
    expect(smallPictures({ otherHere: true, otherShares: false, hidden: false })).toEqual(["me"]);
    expect(smallPictures({ otherHere: false, otherShares: false, hidden: false })).toEqual(["me"]);
  });

  it("their face is a second small picture only while their screen is large", () => {
    expect(smallPictures({ otherHere: true, otherShares: true, hidden: false })).toEqual(["other", "me"]);
    expect(smallPictures({ otherHere: true, otherShares: true, hidden: true })).toEqual(["other"]);
    // A share that the service still names for someone who is gone draws no face.
    expect(smallPictures({ otherHere: false, otherShares: true, hidden: false })).toEqual(["me"]);
  });

  it("a hidden picture is not drawn", () => {
    expect(smallPictures({ otherHere: true, otherShares: false, hidden: true })).toEqual([]);
  });

  it("a call opens with one's own picture at the bottom right", () => {
    expect(START_CORNER).toBe("bottom-right");
  });

  it("a picture that is let go settles in the nearest corner", () => {
    const box = { width: 1000, height: 600 };
    expect(nearestCorner({ x: 100, y: 100 }, box)).toBe("top-left");
    expect(nearestCorner({ x: 900, y: 100 }, box)).toBe("top-right");
    expect(nearestCorner({ x: 100, y: 500 }, box)).toBe("bottom-left");
    expect(nearestCorner({ x: 900, y: 500 }, box)).toBe("bottom-right");
    // Let go outside the box (the mouse left it): still the corner on that side.
    expect(nearestCorner({ x: -50, y: 900 }, box)).toBe("bottom-left");
    // Exactly in the middle: right and down, where it started.
    expect(nearestCorner({ x: 500, y: 300 }, box)).toBe("bottom-right");
  });

  it("'Move to another corner' visits all four and comes back", () => {
    const seen: Corner[] = [];
    let corner = START_CORNER;
    for (let i = 0; i < 4; i++) {
      corner = nextCorner(corner);
      seen.push(corner);
    }
    expect(new Set(seen).size).toBe(4);
    expect(corner).toBe(START_CORNER);
  });
});
