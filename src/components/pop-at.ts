import type { MouseEvent, PointerEvent } from "react";

/**
 * A box that asks or shows something opens as a little box right at what was pressed, never in the middle of the
 * screen with the page greyed out (plans/172-no-centre-pop-ups.md; the founder, 23 December 2026: "we should have NO
 * intrusive pop up of this center then grey out the rest anywhere in the app").
 *
 * It is still the browser's own dialog, opened over the page: the keyboard stays inside it, the Escape key closes
 * it, and nothing of the page can cut it off. Only its look and its place change: no grey behind it
 * (`POP_LOOK`), and it stands under what was pressed, or over it where there is room over it and none under. It
 * never lies on what was pressed, and it moves with the page when the page is scrolled.
 */
const EDGE = 12;
const GAP = 6;
/** For this long after opening, a box's own "yes" does nothing: the second press of a double click is not a "yes". */
const TOO_SOON_MS = 500;

/** The classes every such box has in place of "in the middle, page dimmed". */
export const POP_LOOK = "absolute m-0 backdrop:bg-transparent";

const openedAt = new WeakMap<HTMLDialogElement, number>();
const beganBeside = new WeakMap<HTMLDialogElement, boolean>();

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
  put(Math.max(EDGE, Math.min(at.left, wide - width - EDGE)), under + height <= tall - EDGE || over < EDGE ? under : over);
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
