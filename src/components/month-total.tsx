"use client";

import { useEffect, useRef, useState } from "react";
import type { Language } from "@/lib/home/languages";
import { monthTotalWords, type MEMBERSHIP_TOTAL_WORDS } from "@/lib/home/membership-total";

/**
 * In the form of a host's membership: what a month costs a member, said while she types the price
 * and chooses the time (plans/123-members-hours-and-month-total.md). It reads the fields of the
 * form it stands in (`on`, `price` and `minutes`) and saves nothing: the next page works the
 * amount out again on the server and asks her to confirm. With "Offer a membership" not ticked it
 * says nothing: switching off keeps the price and the time she has, whatever the fields hold.
 *
 * `said`: the line's two sentences as said to the reader (the area "membership-total") with the reader's
 * language, handed in by the page (src/app/host/membership.tsx), because this is drawn in the browser; English
 * without. `times` are in the reader's language too, as her list says them.
 */
export function MonthTotal({ on, price, minutes, times, regularPricePer15Cents, said, currency }: { /** The three fields as the form starts. */ on: boolean; price: string; minutes: number; /** The times the list offers, each in words. */ times: Array<{ minutes: number; words: string }>; regularPricePer15Cents: number | null; said?: { words: typeof MEMBERSHIP_TOTAL_WORDS; language: Language }; /** The money of her price (plans/182, part 7); US dollars when it is not said. */ currency?: string }) {
  const [typed, setTyped] = useState({ on, price, minutes });
  const line = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const form = line.current?.closest("form");
    if (!form) return;
    const read = () => {
      const field = (name: string) => form.elements.namedItem(name);
      const onField = field("on");
      const priceField = field("price");
      const minutesField = field("minutes");
      setTyped({ on: onField instanceof HTMLInputElement && onField.checked, price: priceField instanceof HTMLInputElement ? priceField.value : "", minutes: minutesField instanceof HTMLSelectElement ? Number(minutesField.value) : 0 });
    };
    // Once at the start too: the browser may have put back what she typed before (after "Back", or typed before this ran).
    read();
    form.addEventListener("input", read);
    form.addEventListener("change", read);
    return () => {
      form.removeEventListener("input", read);
      form.removeEventListener("change", read);
    };
  }, []);
  const words = !typed.on ? null : monthTotalWords({ typedPrice: typed.price, minutes: typed.minutes, timeWords: times.find((one) => one.minutes === typed.minutes)?.words ?? "", regularPricePer15Cents, currency }, said?.words, said?.language);
  return (
    <p ref={line} className="basis-full font-semibold" aria-live="polite" hidden={words === null} data-membership-total>
      {words}
    </p>
  );
}
