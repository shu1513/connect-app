"use client";

import { useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { blockPulled, blocksOf, blockTimes, dayShort, dayWhole, hourName, markOf, WAIT_WEEK, WAIT_WORDS, wholeDayNeeded, withBlockPulled, withoutBlock, withStretch, type WaitBlock } from "@/lib/home/wait-hours";

/** How tall one hour is drawn, in pixels. */
const ROW = 32;
/** How far a pointer may move on an edge and still be a press, in pixels. */
const PRESS = 4;

/** A block as it is drawn: its times one under the other, in the middle of a narrow column. Under a finger the words begin under the upper edge's grip; on the narrowest phones they are smaller, to fit. */
const BLOCK = "pointer-events-none absolute inset-x-px overflow-hidden rounded-md pt-0.5 text-center text-[11px] font-semibold leading-[13px] tracking-tight whitespace-nowrap max-[359px]:text-[9px] max-[359px]:tracking-tighter [@media(pointer:coarse)]:pt-2";
const lines = (block: WaitBlock) => blockTimes(block).map((time) => <span key={time} className="block">{time}</span>);

/** What is being dragged: a new stretch painted on empty time, or one edge of a block. (`pointer`: the mouse or finger that began it. Only it moves and ends it.) */
type Paint = { kind: "paint"; pointer: number; weekday: number; anchor: number; at: number };
type Pull = { kind: "start" | "end"; pointer: number; weekday: number; block: WaitBlock; pulled: WaitBlock; fromY: number; moved: boolean };

/**
 * The small week of "Notify me when a time opens", as a calendar to drag on (plans/150-notify-me-drag-calendar.md):
 * the days side by side, the hours down, and a run of marked hours drawn as one block.
 *
 * With a mouse, a press on empty time and a drag paints a stretch; a press with no drag is one hour. A block's upper
 * and lower edge can be pulled, with a mouse or a finger, by whole hours. A press on a block takes it away. Under a
 * finger a drag scrolls the page, and a tap on empty time marks that hour.
 *
 * Every hour is also a button, for a keyboard and a screen reader: there a press marks or unmarks that one hour.
 * The blocks are drawn under these buttons and are not read out a second time.
 *
 * `marks`: the marked hours as they are shown. `onChange`: the marks after a press or a finished drag; nothing is
 * handed over while a drag is still going on, so a drag that is given up changes nothing.
 */
export function WaitWeek({ days, marks, onChange }: { days: number[]; marks: Set<number>; onChange: (marks: number[]) => void }) {
  const [whole, setWhole] = useState(false);
  const [drag, setDrag] = useState<Paint | Pull | null>(null);
  // The click that ends a drag belongs to the drag: it must not take away the block that was just painted or pulled.
  const swallowClick = useRef(false);

  // The hours drawn are those of the marks as they stand, not of a drag: the week does not jump under the pointer.
  const needed = wholeDayNeeded(marks);
  const drawn = whole || needed ? { from: 0, to: 24 } : WAIT_WEEK;
  const hours = Array.from({ length: drawn.to - drawn.from }, (_, index) => drawn.from + index);
  const height = hours.length * ROW;
  const place = (block: WaitBlock) => ({ top: (block.from - drawn.from) * ROW, height: (block.to - block.from) * ROW });

  /** Where the pointer is on the day it began on: as a count of hours from the top of the day, not rounded. */
  const lineAt = (event: { clientY: number; currentTarget: Element }) => {
    const column = event.currentTarget.closest("[data-wait-column]");
    return drawn.from + (column ? (event.clientY - column.getBoundingClientRect().top) / ROW : 0);
  };
  const hourAt = (event: { clientY: number; currentTarget: Element }) => Math.min(drawn.to - 1, Math.max(drawn.from, Math.floor(lineAt(event))));
  const given = (event: ReactPointerEvent<HTMLElement>) => {
    if (drag?.pointer === event.pointerId) setDrag(null);
  };

  // ---- Painting, with a mouse: the press begins on an empty hour, and the day's column keeps the pointer until it is let go.
  const beginPaint = (weekday: number, hour: number) => (event: ReactPointerEvent<HTMLButtonElement>) => {
    swallowClick.current = false;
    if (drag || event.pointerType !== "mouse" || event.button !== 0 || marks.has(markOf(weekday, hour))) return;
    event.currentTarget.parentElement?.setPointerCapture(event.pointerId);
    setDrag({ kind: "paint", pointer: event.pointerId, weekday, anchor: hour, at: hour });
  };
  const paint = {
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => {
      if (drag?.kind === "paint" && drag.pointer === event.pointerId) setDrag({ ...drag, at: hourAt(event) });
    },
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => {
      if (drag?.kind !== "paint" || drag.pointer !== event.pointerId) return;
      setDrag(null);
      swallowClick.current = true;
      onChange(withStretch(marks, drag.weekday, drag.anchor, hourAt(event)));
    },
    onPointerCancel: given,
    onLostPointerCapture: given,
  };

  // ---- A press on an hour. From a keyboard or a screen reader: that one hour. From a mouse or a finger: a marked hour's whole block goes, an empty hour is marked.
  const pressed = (weekday: number, hour: number) => (event: ReactMouseEvent<HTMLElement>) => {
    const mark = markOf(weekday, hour);
    if (event.detail === 0) {
      const after = new Set(marks);
      if (!after.delete(mark)) after.add(mark);
      return onChange([...after]);
    }
    if (swallowClick.current) return void (swallowClick.current = false);
    const block = blocksOf(marks, weekday).find((one) => one.from <= hour && hour < one.to);
    onChange(block ? withoutBlock(marks, weekday, block) : withStretch(marks, weekday, hour, hour));
  };

  // ---- Pulling an edge. The block is worked out anew from where the pull began each time the pointer moves, so pulling back undoes it.
  const pulledTo = (pull: Pull, event: ReactPointerEvent<HTMLElement>): Pull => {
    const moved = pull.moved || Math.abs(event.clientY - pull.fromY) > PRESS;
    return { ...pull, moved, pulled: moved ? blockPulled(pull.block, pull.kind, lineAt(event), drawn) : pull.block };
  };
  const edge = (kind: Pull["kind"], weekday: number, block: WaitBlock) => ({
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
      swallowClick.current = false;
      if (drag || event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDrag({ kind, pointer: event.pointerId, weekday, block, pulled: block, fromY: event.clientY, moved: false });
    },
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => {
      if (drag && drag.kind !== "paint" && drag.pointer === event.pointerId) setDrag(pulledTo(drag, event));
    },
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => {
      if (!drag || drag.kind === "paint" || drag.pointer !== event.pointerId) return;
      const end = pulledTo(drag, event);
      setDrag(null);
      // An edge that was never moved is a press on its block (the click that follows takes it away). One that was moved and put back changes nothing.
      if (!end.moved) return;
      swallowClick.current = true;
      if (end.pulled.from !== end.block.from || end.pulled.to !== end.block.to) onChange(withBlockPulled(marks, end.weekday, end.block, end.pulled));
    },
    onPointerCancel: given,
    onLostPointerCapture: given,
    // A press on an edge with no drag: its block goes, as with a press on the block. Under a finger a block of one hour is nearly all edge.
    onClick: () => {
      if (swallowClick.current) return void (swallowClick.current = false);
      onChange(withoutBlock(marks, weekday, block));
    },
  });

  return (
    <div data-wait-week={`${drawn.from}-${drawn.to}`}>
      <div className="mt-2 grid select-none grid-cols-[2.5rem_repeat(7,minmax(0,1fr))]" role="group" aria-label={WAIT_WORDS.title}>
        <span />
        {days.map((weekday) => (
          <span key={weekday} className="pb-1 text-center text-xs font-semibold">
            {dayShort(weekday)}
          </span>
        ))}
        <div aria-hidden className="relative" style={{ height }}>
          {hours.map((hour, index) => (
            <span key={hour} className="absolute left-0 whitespace-nowrap text-xs leading-none opacity-70" style={{ top: index * ROW + 2 }}>
              {hourName(hour)}
            </span>
          ))}
        </div>
        {days.map((weekday) => {
          const pull = drag && drag.kind !== "paint" && drag.weekday === weekday ? drag : null;
          const ghost = drag?.kind === "paint" && drag.weekday === weekday ? { from: Math.min(drag.anchor, drag.at), to: Math.max(drag.anchor, drag.at) + 1 } : null;
          return (
            <div key={weekday} data-wait-column={weekday} className="relative border-b border-l border-stone-300 last:border-r" style={{ height }} {...paint}>
              {/* The blocks, drawn only: the presses go to the hour buttons over them. While an edge is pulled its block is drawn as pulled, and stays the same piece of the page, so the edge keeps the pointer. */}
              {blocksOf(marks, weekday).map((block) => {
                const at = pull && pull.block.from === block.from ? pull.pulled : block;
                return (
                  <div key={block.from} aria-hidden data-wait-block={`${at.from}-${at.to}`} className={`${BLOCK} bg-[#2563eb] text-white`} style={{ top: place(at).top + 1, height: place(at).height - 1 }}>
                    {lines(at)}
                  </div>
                );
              })}
              {ghost && (
                <div aria-hidden data-wait-ghost className={`${BLOCK} border border-dashed border-[#2563eb] bg-[#dbeafe] text-[#1e3a8a]`} style={{ top: place(ghost).top + 1, height: place(ghost).height - 1 }}>
                  {lines(ghost)}
                </div>
              )}
              {hours.map((hour, index) => {
                const on = marks.has(markOf(weekday, hour));
                return (
                  <button
                    key={hour}
                    type="button"
                    aria-pressed={on}
                    aria-label={`${dayWhole(weekday)} ${hourName(hour)}`}
                    data-mark={markOf(weekday, hour)}
                    onPointerDown={beginPaint(weekday, hour)}
                    onClick={pressed(weekday, hour)}
                    // The site's own style makes every button at least 44 pixels tall and wide; an hour of a week is neither.
                    style={{ top: index * ROW, height: ROW, minHeight: 0, minWidth: 0 }}
                    // (No hour line across a block: it is one piece.)
                    className={`absolute inset-x-0 z-10 cursor-pointer border-t bg-transparent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#1c1917] ${on ? "border-transparent" : "border-stone-200 hover:bg-[#eff6ff]"}`}
                  />
                );
              })}
              {/* The two edges of each block: a strip inside the block to pull, so a press beside a block never lands on one. Under a finger it does not scroll the page. */}
              {blocksOf(marks, weekday).map((block) => {
                const at = pull && pull.block.from === block.from ? pull.pulled : block;
                const where = place(at);
                return (
                  <div key={block.from} aria-hidden className="pointer-events-none absolute inset-x-0 z-20" style={where}>
                    <span data-wait-edge="start" className="pointer-events-auto absolute inset-x-0 top-0 h-2 cursor-ns-resize touch-none [@media(pointer:coarse)]:h-3" {...edge("start", weekday, block)}>
                      <span className="mx-auto mt-0.5 hidden h-0.5 w-4 rounded-full bg-white/70 [@media(pointer:coarse)]:block" />
                    </span>
                    <span data-wait-edge="end" className="pointer-events-auto absolute inset-x-0 bottom-0 h-2 cursor-ns-resize touch-none [@media(pointer:coarse)]:h-3" {...edge("end", weekday, block)}>
                      <span className="mx-auto mt-2 hidden h-0.5 w-4 rounded-full bg-white/70 [@media(pointer:coarse)]:block" />
                    </span>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      {needed ? null : (
        <button type="button" onClick={() => setWhole(!whole)} className="inline-flex min-h-11 cursor-pointer items-center text-sm underline underline-offset-2" data-wait-whole>
          {whole ? WAIT_WORDS.fewerHours : WAIT_WORDS.wholeDay}
        </button>
      )}
    </div>
  );
}
