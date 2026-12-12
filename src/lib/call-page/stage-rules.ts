/**
 * The rules of the call's stage on the website (plans/113-call-screen-other-person-large.md): what the
 * large space holds, which small pictures stand in the corner, and which corner a picture that was let
 * go settles in. Nothing of the screen or the video service in here, so that each rule can be tested.
 */

/** The four places one's own picture can stand in. */
export type Corner = "top-left" | "top-right" | "bottom-left" | "bottom-right";

/** Where one's own picture stands when a call opens. Nothing is remembered from one call to the next. */
export const START_CORNER: Corner = "bottom-right";

/**
 * What the large space holds:
 * - "screen": the screen the other person shares, for as long as they share it;
 * - "person": the other person (their camera, or their name on a dark box while it is off);
 * - "reconnecting": the connection is being found again and the other person is not there right now;
 * - "left": they were here and are gone;
 * - "not_joined": they have not come yet.
 */
export type Large = "screen" | "person" | "reconnecting" | "left" | "not_joined";

/**
 * While the connection is being found again the video service forgets the other person for a moment.
 * That must never read as "has left": the sentence about the connection comes first.
 */
export function largeSpace(now: { otherHere: boolean; otherShares: boolean; reconnecting: boolean; otherSeen: boolean }): Large {
  if (now.otherHere) return now.otherShares ? "screen" : "person";
  if (now.reconnecting) return "reconnecting";
  return now.otherSeen ? "left" : "not_joined";
}

/**
 * The small pictures, in the order they stand. The other person's face is one of them only while their
 * shared screen has the large space; one's own picture is one unless it was hidden.
 */
export function smallPictures(now: { otherHere: boolean; otherShares: boolean; hidden: boolean }): Array<"other" | "me"> {
  const pictures: Array<"other" | "me"> = [];
  if (now.otherHere && now.otherShares) pictures.push("other");
  if (!now.hidden) pictures.push("me");
  return pictures;
}

/** The corner nearest to a point inside a box. `point` is measured from the box's top left. A point on a middle line goes right and down. */
export function nearestCorner(point: { x: number; y: number }, box: { width: number; height: number }): Corner {
  const vertical = point.y < box.height / 2 ? "top" : "bottom";
  const horizontal = point.x < box.width / 2 ? "left" : "right";
  return `${vertical}-${horizontal}`;
}

/** "Move to another corner": the next one, going round like a clock's hands. Four presses come back to the start. */
export function nextCorner(corner: Corner): Corner {
  const round: Corner[] = ["bottom-right", "bottom-left", "top-left", "top-right"];
  return round[(round.indexOf(corner) + 1) % round.length];
}
