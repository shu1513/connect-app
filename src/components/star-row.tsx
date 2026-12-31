"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";

/** A five-pointed star, filled or as an outline. */
function Star({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="32" height="32" aria-hidden focusable="false">
      <path
        d="M12 2.6l2.9 5.9 6.5.95-4.7 4.6 1.1 6.45L12 17.45 6.2 20.5l1.1-6.45-4.7-4.6 6.5-.95z"
        fill={filled ? "#f59e0b" : "none"}
        stroke={filled ? "#f59e0b" : "#a8a29e"}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * A star is 32 wide in a place 44 wide to press, so 6 stand empty round it: the row is pulled out by that much, so that
 * the first star begins where the words over it begin, and the box has as much room under the stars as over the words.
 */
const ROW = { marginInlineStart: -6, marginBottom: -6 } as const;

/**
 * The five stars to press (plans/157-next-call-first.md; the founder, 21 December 2026: "actual stars like Uber
 * and no 'save' button"). It stands inside the form that saves a rating: each star is that form's own button, so
 * a press on the fourth star sends "4" at once, also with scripts switched off. While the press is on its way
 * the stars up to it are filled; after it the page says what was saved (`given`). Under a mouse the stars fill up
 * to the one pointed at.
 */
export function StarRow({ given, labels, until }: { given: number | null; /** What each star is called, for someone who cannot see it: "1 star" … "5 stars". */ labels: string[]; /** The moment the stars given can no longer be changed, or null. */ until: string | null }) {
  const { pending, data } = useFormStatus();
  // When the minutes to change the stars are over, the page reads itself again: the stars are then only drawn,
  // so nobody presses a star that would be refused.
  const router = useRouter();
  useEffect(() => {
    if (!until) return;
    const timer = setTimeout(() => router.refresh(), Math.max(new Date(until).getTime() - Date.now(), 0) + 1_000);
    return () => clearTimeout(timer);
  }, [until, router]);
  const [over, setOver] = useState<number | null>(null);
  const sending = pending ? Number(data?.get("stars")) || null : null;
  const lit = over ?? sending ?? given ?? 0;
  return (
    <div className="mt-2 flex" style={ROW} data-star-row onMouseLeave={() => setOver(null)}>
      {[1, 2, 3, 4, 5].map((stars) => (
        <button
          key={stars}
          type="submit"
          name="stars"
          value={stars}
          aria-label={labels[stars - 1]}
          aria-pressed={(sending ?? given) === stars}
          disabled={pending}
          // Only where there is a pointer that can rest on a star: after a tap a phone would keep the star "pointed at".
          onMouseEnter={() => setOver(window.matchMedia("(hover: hover)").matches ? stars : null)}
          className="inline-flex cursor-pointer items-center justify-center disabled:cursor-default disabled:opacity-100"
          style={{ minHeight: 44, minWidth: 44, padding: 0, border: 0, background: "none" }}
          data-star={stars}
        >
          <Star filled={stars <= lit} />
        </button>
      ))}
    </div>
  );
}

/**
 * The stars a person gave, once they can no longer be changed: drawn, not pressed. Only for the eye: the title over
 * them says "You gave Maya 4 stars.", and a screen reader would say it twice.
 */
export function StarsGiven({ stars }: { stars: number }) {
  return (
    <div className="mt-2 flex" style={ROW} aria-hidden data-star-row="given">
      {[1, 2, 3, 4, 5].map((one) => (
        <span key={one} className="inline-flex items-center justify-center" style={{ minHeight: 44, minWidth: 44 }}>
          <Star filled={one <= stars} />
        </span>
      ))}
    </div>
  );
}
