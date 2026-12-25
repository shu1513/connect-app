/**
 * A moment written out for the time zone saved on a reader's account, in the language of the sentence it stands
 * in (plans/171-the-app-in-your-language/04-everything-else.md, piece 4h): for the page of one bank dispute, the
 * page of one take-back, and the app's screens about a host's money, where one page has one zone
 * (plans/58-one-time-zone-on-a-screen.md).
 *
 * In English as the emails write it ("Tuesday, December 1 at 2:15 AM EST"); in another language the same parts,
 * as that language writes them. `written`: the language of the sentence, which is English while the sentence
 * waits for its translation (./said-parts.ts), so nobody reads "Choose by Dienstag, 1. Dezember".
 */
import { whenFor, zoneFor } from "@/lib/booking/emails";
import { ENGLISH, type Language } from "@/lib/home/languages";

export function whenSaid(reader: { timeZone: string | null }, moment: Date, written: Language): string {
  if (written === ENGLISH) return whenFor(reader, moment);
  return new Intl.DateTimeFormat(written, { timeZone: zoneFor(reader), weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(moment);
}
