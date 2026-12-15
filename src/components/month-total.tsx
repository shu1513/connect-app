"use client";

import { useEffect, useRef, useState } from "react";
import { monthTotalWords } from "@/lib/home/membership-total";

/**
 * In the form of a host's membership: what a month costs a member, said while she types the price
 * and chooses the time (plans/123-members-hours-and-month-total.md). It reads the two fields of
 * the form it stands in (`price` and `minutes`) and saves nothing: the next page works the amount
 * out again on the server and asks her to confirm.
 */
export function MonthTotal({ price, minutes, times, regularPricePer15Cents }: { /** The two fields as the form starts. */ price: string; minutes: number; /** The times the list offers, each in words. */ times: Array<{ minutes: number; words: string }>; regularPricePer15Cents: number | null }) {
  const [typed, setTyped] = useState({ price, minutes });
  const line = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const form = line.current?.closest("form");
    if (!form) return;
    const read = () => {
      const field = (name: string) => form.elements.namedItem(name);
      const priceField = field("price");
      const minutesField = field("minutes");
      setTyped({ price: priceField instanceof HTMLInputElement ? priceField.value : "", minutes: minutesField instanceof HTMLSelectElement ? Number(minutesField.value) : 0 });
    };
    form.addEventListener("input", read);
    form.addEventListener("change", read);
    return () => {
      form.removeEventListener("input", read);
      form.removeEventListener("change", read);
    };
  }, []);
  const words = monthTotalWords({ typedPrice: typed.price, minutes: typed.minutes, timeWords: times.find((one) => one.minutes === typed.minutes)?.words ?? "", regularPricePer15Cents });
  return (
    <p ref={line} className="basis-full font-semibold" aria-live="polite" hidden={words === null} data-membership-total>
      {words}
    </p>
  );
}
