import type { MouseEvent, PointerEvent } from "react";
import { fromRight, leftBeside } from "./from-start";

/**
 * A box that asks or shows something opens as a little box right at what was pressed, never in the middle of the
 * screen with the page greyed out (plans/172-no-centre-pop-ups.md; the founder, 23 December 2026: "we should have NO
 * intrusive pop up of this center then grey out the rest anywhere in the app").
 *
 * It is still the browser's own dialog, opened over the page: the keyboard stays inside it, the Escape key closes
 * it, and nothing of the page can cut it off. Only its look and its place change: no grey behind it
 * (`POP_LOOK`), and it stands under what was pressed, or over it where there is room over it and none under. It
 * never lies on what was pressed, and it moves with the page when the page is scrolled.
 *
 * Sideways it begins where the pressed thing begins and opens toward the inside of the page: on a page written
 * from the right (Arabic; plans/171, part 6) its right edge stands at the thing's right edge (`leftBeside`). The
 * place itself is still set in dots from the left: it is worked out from where the thing is on the screen.
 */
const EDGE = 12;
const GAP = 6;
/** For this long after opening, a box's own "yes" does nothing: the second press of a double click is not a "yes". */
const TOO_SOON_MS = 500;

/** The classes every such box has in place of "in the middle, page dimmed". */
export const POP_LOOK = "absolute m-0 backdrop:bg-transparent";

/**
 * The same for a large box (one that holds a calendar or a call's whole card). It stands at what was pressed too,
 * but stays on the screen when the page moves: such a box is worked in for a while, and the page under it changes
 * (a request is answered, a notice comes), so a place on the page itself could leave the screen. On a narrow
 * screen it keeps its own place (the lower edge, or the whole screen). Nothing is greyed out either.
 */
export const POP_LOOK_LARGE = "sm:m-0 max-sm:m-auto backdrop:bg-transparent";
// (The same width as the classes' "sm:", which counts in the text's own size, not in fixed dots.)
const ROOMY = "(min-width: 40rem)";

/**
 * For a box that opens by itself (a call request that rings, an invitation after a call): nothing was pressed, so
 * there is no "where she pressed". It stands at the top of the screen, and nothing is greyed out.
 */
export const POP_LOOK_TOP = "mx-auto mt-4 mb-auto backdrop:bg-transparent";

const openedAt = new WeakMap<HTMLDialogElement, number>();
const beganBeside = new WeakMap<HTMLDialogElement, boolean>();
const placing = new WeakMap<HTMLDialogElement, () => void>();

export function showAt(box: HTMLDialogElement, pressed: Element) {
  // Read before the box opens: opening moves the keyboard into it, and the browser may scroll for that.
  const at = pressed.getBoundingClientRect();
  const [x, y] = [window.scrollX, window.scrollY];
  // The window's size too: on a phone a box that sticks out for a moment would make the page itself wider.
  const [wide, tall] = [document.documentElement.clientWidth, window.innerHeight];
  // (Opened over the page, a box's place counts from the page's own corner.)
  const put = (left: number, top: number) => {
    box.style.inset = "auto";
    box.style.left = `${left + x}px`;
    box.style.top = `${top + y}px`;
  };
  const under = at.bottom + GAP;
  put(EDGE, under);
  if (!box.open) {
    box.showModal();
    openedAt.set(box, Date.now());
  }
  const width = box.offsetWidth;
  const height = box.offsetHeight;
  const over = at.top - GAP - height;
  // Under what was pressed; over it only where it fits there and not under. With room on neither side it stays
  // under, and the page scrolls to the rest of it.
  put(leftBeside(at, width, wide, EDGE, fromRight(box)), under + height <= tall - EDGE || over < EDGE ? under : over);
  if (window.scrollX !== x || window.scrollY !== y) window.scrollTo(x, y);
}

/** True for the first half second after `showAt` opened the box. */
export function tooSoon(box: HTMLDialogElement | null): boolean {
  return box !== null && Date.now() - (openedAt.get(box) ?? 0) < TOO_SOON_MS;
}

const beside = (box: HTMLDialogElement, x: number, y: number) => {
  const at = box.getBoundingClientRect();
  return x < at.left || x > at.right || y < at.top || y > at.bottom;
};

/** Where a press began. For the dialog's own `onPointerDown`, together with `closeBeside`. */
export function pressBegan(event: PointerEvent<HTMLDialogElement>) {
  beganBeside.set(event.currentTarget, event.target === event.currentTarget && beside(event.currentTarget, event.clientX, event.clientY));
}

/**
 * A press beside the box, begun and ended there, closes it and does nothing else. For the dialog's own `onClick`.
 * (A press that begins in the box and is let go beside it, as when text is marked, does nothing.)
 */
export function closeBeside(event: MouseEvent<HTMLDialogElement>) {
  const began = beganBeside.get(event.currentTarget) ?? false;
  beganBeside.set(event.currentTarget, false);
  if (began && event.target === event.currentTarget && beside(event.currentTarget, event.clientX, event.clientY)) event.currentTarget.close();
}

/**
 * Opens a large box (`POP_LOOK_LARGE`): under what was pressed, over it where there is room only there, and
 * otherwise as near to it as the screen allows; all of it is always on the screen. With nothing pressed (a box
 * that opens with the page) it stands at the top of the screen, not in the middle.
 */
export function showLargeAt(box: HTMLDialogElement, pressed: Element | DOMRect | null) {
  // Read before the box opens: opening moves the keyboard into it, and the browser may scroll for that.
  const at = pressed instanceof Element ? (pressed.isConnected ? pressed.getBoundingClientRect() : null) : pressed;
  const [x, y] = [window.scrollX, window.scrollY];
  const place = () => {
    if (!window.matchMedia(ROOMY).matches) {
      // (A place from an earlier opening on a wider window must not stay.)
      box.style.inset = "";
      box.style.left = "";
      box.style.top = "";
      return;
    }
    const [wide, tall] = [document.documentElement.clientWidth, window.innerHeight];
    const [width, height] = [box.offsetWidth, box.offsetHeight];
    const lowest = Math.max(EDGE, tall - EDGE - height);
    const under = at ? at.bottom + GAP : EDGE;
    const over = at ? at.top - GAP - height : EDGE;
    const top = under <= lowest ? under : over >= EDGE ? over : lowest;
    // (With nothing pressed: the middle, which is the middle in every language.)
    const left = at ? leftBeside(at, width, wide, EDGE, fromRight(box)) : Math.max(EDGE, Math.min((wide - width) / 2, wide - width - EDGE));
    box.style.inset = "auto";
    box.style.left = `${left}px`;
    box.style.top = `${Math.max(EDGE, Math.min(top, lowest))}px`;
  };
  if (!box.open) box.showModal();
  place();
  if (window.scrollX !== x || window.scrollY !== y) window.scrollTo(x, y);
  // A box whose inside comes a moment later (a calendar), or changes (a request answered), and a window that is
  // made smaller: it is placed again. (An earlier opening's watching ends here, not only when its "close" comes:
  // that comes a moment after the closing, and the box may have been opened again by then.)
  placing.get(box)?.();
  const again = () => {
    if (box.open) place();
  };
  const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(again);
  watch?.observe(box);
  window.addEventListener("resize", again);
  const end = () => {
    watch?.disconnect();
    window.removeEventListener("resize", again);
    box.removeEventListener("close", closed);
    if (placing.get(box) === end) placing.delete(box);
  };
  // (Only once it is really shut: the "close" of an earlier opening may still be on its way.)
  const closed = () => {
    if (!box.open) end();
  };
  box.addEventListener("close", closed);
  placing.set(box, end);
}

/**
 * Where the last press was: for a box that opens from a change of state and is not handed the press itself. Call
 * `watchPresses` once from an effect; it returns its own undoing. `pressedLast` gives the place: the pressed thing
 * itself, or the very point of the press where that thing is tall (a day's whole column, on which she painted).
 */
const TALL = 96;
let last: { target: Element | null; point: { x: number; y: number } | null } | null = null;
const pressable = (target: EventTarget | null) => (target instanceof Element ? (target.closest("button, a, [role='button']") ?? target) : null);
export function watchPresses(): () => void {
  const pointer = (event: globalThis.PointerEvent) => {
    last = { target: pressable(event.target), point: { x: event.clientX, y: event.clientY } };
  };
  // A press that no pointer made (the keyboard, a screen reader, a script) still comes as a click.
  const click = (event: globalThis.MouseEvent) => {
    if (event.detail === 0) last = { target: pressable(event.target), point: null };
  };
  const key = () => {
    if (document.activeElement && document.activeElement !== document.body) last = { target: document.activeElement, point: null };
  };
  document.addEventListener("pointerdown", pointer, true);
  document.addEventListener("pointerup", pointer, true);
  document.addEventListener("click", click, true);
  document.addEventListener("keydown", key, true);
  return () => {
    document.removeEventListener("pointerdown", pointer, true);
    document.removeEventListener("pointerup", pointer, true);
    document.removeEventListener("click", click, true);
    document.removeEventListener("keydown", key, true);
  };
}
export function pressedLast(): DOMRect | null {
  if (!last) return null;
  const rect = last.target?.isConnected ? last.target.getBoundingClientRect() : null;
  if (last.point && (!rect || rect.height > TALL)) return new DOMRect(last.point.x, last.point.y, 0, 0);
  return rect;
}
