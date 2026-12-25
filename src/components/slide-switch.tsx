"use client";

/**
 * A slide: one switch that is on or off (plans/84-available-now-slide.md). To a screen reader it is a switch
 * with a name and a state; to the eye, a track with a knob that slides to the far side and turns green when on (to the right; to the left on a page
 * written from the right, plans/171, part 6).
 *
 * The button itself is the size of a finger (the site's own rule for buttons: at least 44 by 44); the track
 * inside it is smaller. `busy`: a press is on its way, and another does nothing meanwhile.
 */
export function SlideSwitch(props: { on: boolean; label: string; busy?: boolean; disabled?: boolean; onChange?: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={props.on} aria-label={props.label} disabled={props.disabled || props.busy} onClick={() => props.onChange?.(!props.on)} data-slide={props.on ? "on" : "off"} className="inline-flex shrink-0 items-center justify-center">
      <span aria-hidden className={`relative inline-block h-8 w-14 rounded-full transition-colors ${props.on ? "bg-green-700" : "bg-stone-500"}`}>
        <span className={`absolute top-1 start-1 h-6 w-6 rounded-full bg-white shadow transition-transform ${props.on ? "translate-x-6 rtl:-translate-x-6" : ""}`} />
      </span>
    </button>
  );
}
