"use client";

import { useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { usePageLanguage } from "@/components/page-language";
import type { Language } from "@/lib/home/languages";
import { notifyHourSaid, type NOTIFY_WORDS } from "@/lib/home/notify-words";
import { blockPulled, blocksOf, blockTimes, dayShort, dayWhole, hourName, markOf, WAIT_WEEK, wholeDayNeeded, withBlockPulled, withoutBlock, withStretch, type WaitBlock } from "@/lib/home/wait-hours";

/** How tall one hour is drawn, in pixels. */
const ROW = 32;
/** How far a pointer may move on an edge and still be a press, in pixels. */
const PRESS = 4;

/** A block as it is drawn: its times one under the other, in the middle of a narrow column. Under a finger the words begin under the upper edge's grip; on the narrowest phones they are smaller, to fit. */
const BLOCK = "pointer-events-none absolute inset-x-px overflow-hidden rounded-md pt-0.5 text-center text-[11px] font-semibold leading-[13px] tracking-tight whitespace-nowrap max-[389px]:text-[10px] max-[359px]:text-[9px] max-[359px]:tracking-tighter [@media(pointer:coarse)]:pt-2";
// (Each line by its place, not by its words: a block from midnight to midnight says "12 AM" twice.)
const lines = (block: WaitBlock, language: Language, own: string | null) => blockTimes(block, language, own).map((time, index) => <span key={index} className="block">{time}</span>);

/** What is being dragged, as it is drawn: a new stretch painted on empty time, or one edge of a block. */
type Paint = { kind: "paint"; weekday: number; anchor: number; at: number };
type Pull = { kind: "start" | "end"; weekday: number; block: WaitBlock; pulled: WaitBlock };
/**
 * The drag itself, kept beside what is drawn: the mouse or finger that began it (only it moves and ends it), where
 * it came down, what it began as, and whether it ever moved. Kept here and not with what is drawn, because a pointer can move out and
 * back, or be let go, before the page has been drawn again.
 */
type Live = { pointer: number; fromX: number; fromY: number; moved: boolean; began: Paint | Pull };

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
 * `label`: what the week is called for a screen reader (the heading over it). `marks`: the marked hours as they are shown. `onChange`: the marks after a press or a finished drag; nothing is
 * handed over while a drag is still going on, so a drag that is given up changes nothing. `said`: the week's own
 * words, as the page says them to its reader (plans/171, piece 2f).
 */
export function WaitWeek({ label, days, marks, onChange, said }: { label: string; days: number[]; marks: Set<number>; onChange: (marks: number[]) => void; said: typeof NOTIFY_WORDS }) {
  // Hours of his that lie early or late open the whole day, and it stays open until he asks for fewer hours: taking
  // such an hour away must not fold the week up under his pointer, or under the button a keyboard stands on.
  // The names of the days and hours follow the page's language (plans/171, piece 2a). Where that is the browser's
  // own language, an hour is written the browser's own way, as a time to book is ("2 p.m." in Mexican Spanish; piece 2f).
  const language = usePageLanguage();
  const own = typeof navigator === "undefined" ? null : navigator.language;
  const [whole, setWhole] = useState(() => wholeDayNeeded(marks));
  const [drag, setDrag] = useState<Paint | Pull | null>(null);
  const live = useRef<Live | null>(null);
  // The click that ends a drag belongs to the drag: it must not take away the block that was just painted or pulled,
  // nor mark the hour under a block that a press on its edge just took away. The next press begins without it.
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
  const mine = (event: ReactPointerEvent<HTMLElement>) => live.current?.pointer === event.pointerId;
  const begin = (event: ReactPointerEvent<HTMLElement>, what: Paint | Pull) => {
    live.current = { pointer: event.pointerId, fromX: event.clientX, fromY: event.clientY, moved: false, began: what };
    setDrag(what);
  };
  const over = () => {
    live.current = null;
    setDrag(null);
  };
  /** The pointer was taken away (the window lost it, the phone took the touch): nothing changes. */
  const given = (event: ReactPointerEvent<HTMLElement>) => {
    if (mine(event)) over();
  };

  // ---- Painting, with a mouse: the press begins on an empty hour, and the day's column keeps the pointer until it is let go.
  const beginPaint = (weekday: number, hour: number) => (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (live.current) return;
    swallowClick.current = false;
    if (event.pointerType !== "mouse" || event.button !== 0 || marks.has(markOf(weekday, hour))) return;
    event.currentTarget.parentElement?.setPointerCapture(event.pointerId);
    begin(event, { kind: "paint", weekday, anchor: hour, at: hour });
  };
  const paint = (weekday: number) => ({
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => {
      if (!mine(event)) return;
      const at = hourAt(event);
      setDrag((now) => (now?.kind === "paint" && now.weekday === weekday ? { ...now, at } : now));
    },
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => {
      const began = live.current?.began;
      if (!mine(event) || began?.kind !== "paint" || began.weekday !== weekday) return;
      over();
      swallowClick.current = true;
      onChange(withStretch(marks, weekday, began.anchor, hourAt(event)));
    },
    onPointerCancel: given,
    onLostPointerCapture: given,
  });

  // ---- A press on an hour. From a keyboard or a screen reader: that one hour. From a mouse or a finger: a marked hour's whole block goes, an empty hour is marked.
  const pressed = (weekday: number, hour: number) => (event: ReactMouseEvent<HTMLElement>) => {
    // While something is dragged, nothing else is pressed: a second finger must not take away the block whose edge the first one holds.
    if (live.current) return;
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
  const edge = (kind: Pull["kind"], weekday: number, block: WaitBlock) => {
    /** Whether the pointer has ever left the spot it came down on, in any direction: from then on it is a pull, wherever it ends. */
    const movedBy = (event: ReactPointerEvent<HTMLElement>) => {
      const now = live.current;
      if (now && (Math.abs(event.clientX - now.fromX) > PRESS || Math.abs(event.clientY - now.fromY) > PRESS)) now.moved = true;
      return now?.moved ?? false;
    };
    return {
      onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
        if (live.current) return;
        swallowClick.current = false;
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        begin(event, { kind, weekday, block, pulled: block });
      },
      onPointerMove: (event: ReactPointerEvent<HTMLElement>) => {
        if (!mine(event) || !movedBy(event)) return;
        setDrag({ kind, weekday, block, pulled: blockPulled(block, kind, lineAt(event), drawn) });
      },
      onPointerUp: (event: ReactPointerEvent<HTMLElement>) => {
        if (!mine(event)) return;
        const moved = movedBy(event);
        over();
        // Either way the click that follows belongs to this press.
        swallowClick.current = true;
        // An edge that never moved is a press on its block, which goes: under a finger a block of one hour is nearly all edge. One that was pulled and put back changes nothing.
        if (!moved) return onChange(withoutBlock(marks, weekday, block));
        const pulled = blockPulled(block, kind, lineAt(event), drawn);
        if (pulled.from !== block.from || pulled.to !== block.to) onChange(withBlockPulled(marks, weekday, block, pulled));
      },
      onPointerCancel: given,
      onLostPointerCapture: given,
    };
  };

  return (
    <div data-wait-week={`${drawn.from}-${drawn.to}`}>
      <div className="mt-2 grid select-none grid-cols-[2.5rem_repeat(7,minmax(0,1fr))]" role="group" aria-label={label}>
        <span />
        {days.map((weekday) => (
          <span key={weekday} className="pb-1 text-center text-xs font-semibold">
            {dayShort(weekday, language)}
          </span>
        ))}
        <div aria-hidden className="relative" style={{ height }}>
          {hours.map((hour, index) => (
            <span key={hour} className="absolute start-0 whitespace-nowrap text-xs leading-none opacity-70" style={{ top: index * ROW + 2 }}>
              {hourName(hour, language, own)}
            </span>
          ))}
        </div>
        {days.map((weekday) => {
          const pull = drag && drag.kind !== "paint" && drag.weekday === weekday ? drag : null;
          const ghost = drag?.kind === "paint" && drag.weekday === weekday ? { from: Math.min(drag.anchor, drag.at), to: Math.max(drag.anchor, drag.at) + 1 } : null;
          return (
            <div key={weekday} data-wait-column={weekday} className="relative border-b border-s border-stone-300 last:border-e" style={{ height }} {...paint(weekday)}>
              {/* The blocks, drawn only: the presses go to the hour buttons over them. While an edge is pulled its block is drawn as pulled, and stays the same piece of the page, so the edge keeps the pointer. */}
              {blocksOf(marks, weekday).map((block) => {
                const at = pull && pull.block.from === block.from ? pull.pulled : block;
                return (
                  <div key={block.from} aria-hidden data-wait-block={`${at.from}-${at.to}`} className={`${BLOCK} bg-[#2563eb] text-white`} style={{ top: place(at).top + 1, height: place(at).height - 1 }}>
                    {lines(at, language, own)}
                  </div>
                );
              })}
              {ghost && (
                <div aria-hidden data-wait-ghost className={`${BLOCK} border border-dashed border-[#2563eb] bg-[#dbeafe] text-[#1e3a8a]`} style={{ top: place(ghost).top + 1, height: place(ghost).height - 1 }}>
                  {lines(ghost, language, own)}
                </div>
              )}
              {hours.map((hour, index) => {
                const on = marks.has(markOf(weekday, hour));
                return (
                  <button
                    key={hour}
                    type="button"
                    aria-pressed={on}
                    aria-label={notifyHourSaid(said, dayWhole(weekday, language), hourName(hour, language, own), language)}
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
        <button type="button" onClick={() => (live.current ? undefined : setWhole(!whole))} className="inline-flex min-h-11 cursor-pointer items-center text-sm underline underline-offset-2" data-wait-whole>
          {whole ? said.fewerHours : said.wholeDay}
        </button>
      )}
    </div>
  );
}
