import { LocalTime } from "@/components/local-time";
import { readBookingWay } from "@/lib/home/on-the-way";
import type { Language } from "@/lib/home/languages";
import { lengthSaid } from "@/lib/home/length-words";
import { words } from "@/words/areas";
import { publicProfile } from "@/lib/profiles/profiles";

/**
 * Whose call someone is signing up or signing in for (plans/147-sign-up-to-book.md): the host's name, and the time
 * chosen on her page. Null when the person is not heading for a host's page, and for a page that is not open to
 * everyone: only the public reader is asked, so these pages give away nothing her own page would not.
 */
export async function bookingWayOf(next: string): Promise<{ hostName: string; start: string | null; minutes: number | null } | null> {
  const way = readBookingWay(next, new Date());
  const profile = way ? await publicProfile(way.handle) : null;
  return way && profile ? { hostName: profile.displayName, start: way.start, minutes: way.minutes } : null;
}

/** The chosen time under the heading, as her page writes it: "Dec 24, 3:00 PM – 3:30 PM PST (30 minutes)". Nothing without a time. */
export function ChosenTime({ way, language }: { way: { start: string | null; minutes: number | null } | null; language: Language }) {
  if (!way?.start || !way.minutes) return null;
  return (
    <p className="mt-2" data-chosen-time>
      <LocalTime iso={way.start} minutes={way.minutes} /> <span className="whitespace-nowrap">({lengthSaid(words(language, "lengths"), way.minutes, language)})</span>
    </p>
  );
}
