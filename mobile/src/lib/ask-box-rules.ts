/**
 * The little box that asks or tells something in the apps (plans/172-no-centre-pop-ups.md; the founder, 23 December
 * 2026: "we should have NO intrusive pop up of this center then grey out the rest anywhere in the app"). It stands
 * where she pressed, with nothing greyed out, in place of the phone's own alert, which is always in the middle of a
 * dimmed screen. Here: where it stands, and what closing it without an answer means. No screen code.
 */

/** One of the box's buttons: the shape the phone's own alert takes, so a call to it is changed by its name alone. */
export type AskButton = { text?: string; onPress?: () => void; style?: "default" | "cancel" | "destructive" };

/** A press this long ago still says where she pressed: an answer from the server may come between press and box. */
export const RECENT_MS = 4000;
/** For this long after it opens the box takes no press: the second press of a double press is no answer. */
export const TOO_SOON_MS = 400;
/** The box keeps this far from the screen's edges, and stands this far under (or over) the point pressed. */
export const EDGE = 12;
export const UNDER = 30;
export const WIDEST = 360;

export type Frame = { width: number; height: number; top: number; bottom: number };

/** How wide the box is on a screen this wide. */
export function widthIn(screen: number): number {
  return Math.max(0, Math.min(WIDEST, screen - 2 * EDGE));
}

/**
 * Where the box stands: `left` and `top` inside the screen. Under the point pressed; over it where there is room
 * only there; otherwise as low as the screen allows. Left to right its middle is at the point, kept on the screen.
 * With no point (nothing was pressed: a notice that comes by itself) it stands at the top, in the middle.
 * `frame.top` and `frame.bottom`: what the phone itself covers (clock, home bar).
 * `left` is counted from the screen's left in every language, as the point pressed is: on a screen read from the
 * right the box stands under the same finger, and is kept on the screen in the same way (plans/171, part 6).
 */
export function placeOf(point: { x: number; y: number } | null, frame: Frame, high: number): { left: number; top: number } {
  const wide = widthIn(frame.width);
  const highest = frame.top + EDGE;
  const lowest = Math.max(highest, frame.height - frame.bottom - EDGE - high);
  if (!point) return { left: (frame.width - wide) / 2, top: highest };
  const left = Math.max(EDGE, Math.min(point.x - wide / 2, frame.width - wide - EDGE));
  const under = point.y + UNDER;
  const over = point.y - UNDER - high;
  const top = under <= lowest ? under : over >= highest ? over : lowest;
  return { left, top: Math.max(highest, Math.min(top, lowest)) };
}

/**
 * What the X, a press beside the box and Android's back button do: the button that says "no" ("cancel"); with a
 * single button, that button (a notice has only its "OK"); with several and no "no" among them, nothing but closing.
 */
export function asideOf(buttons: AskButton[]): AskButton | null {
  return buttons.find((one) => one.style === "cancel") ?? (buttons.length === 1 ? buttons[0] : null);
}

/**
 * Whether a press on the box counts. `shownAt`: when the box came into view (0: not yet). `downAt`: when the finger
 * that is now let go was put down, if that was after the box came into view (a press that no finger made, as a
 * screen reader's, has none: then the moment of the press itself counts). A finger put down in the box's first
 * moments is the second press of a double press, however long it is held.
 */
export function pressCounts(shownAt: number, downAt: number | null, now: number): boolean {
  if (shownAt <= 0) return false;
  return (downAt !== null && downAt >= shownAt ? downAt : now) - shownAt >= TOO_SOON_MS;
}

/** How a button looks: the one that takes something away in red, the "no" plain, any other as the main button. */
export function kindOf(button: AskButton): "main" | "plain" | "danger" {
  return button.style === "destructive" ? "danger" : button.style === "cancel" ? "plain" : "main";
}
