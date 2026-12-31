/**
 * What stands under the clock of a call now that is paid for afterwards, for the phone app's call screen
 * (plans/85-call-now-pay-after.md, decisions 7 and 14): the website's own sentences
 * (the area "room", picked by src/lib/call-page/room-words.ts), from the same reading of the call (`payAfterLive`).
 *
 * The website's call screen writes the times of day into the sentences itself, in the reader's time zone. The
 * server does not know a phone's time zone, so here each time travels as a moment (`{ clock }`) at its place in
 * the sentence, and the app writes it.
 *
 * Plain logic with no database, so it can be tested on its own.
 */
import type { PayAfterLive } from "@/lib/booking/pay-after";
import { countdownReasonSaid, endsAtSaid, goesOnSaid, type RoomSaid } from "@/lib/call-page/room-words";
import type { AppClockPart, AppPayAfterLine } from "./types";

// Two marks no sentence holds: where the call's end and the next booked call's start stand in a sentence.
const AT = "\u0001";
const NEXT = "\u0002";

/** A sentence written with the two marks, cut into words and moments. */
function withClocks(sentence: string, at: string | null, nextAt: string | null): AppClockPart[] {
  const parts: AppClockPart[] = [];
  for (const piece of sentence.split(/(\u0001|\u0002)/)) {
    if (piece === "") continue;
    const moment = piece === AT ? at : piece === NEXT ? nextAt : undefined;
    // (A mark without its moment cannot happen: a mark is only written where the moment is known.)
    if (moment !== undefined) {
      if (moment !== null) parts.push({ clock: moment });
    } else parts.push(piece);
  }
  return parts;
}

/**
 * `about`: the call as it stands. `endsAt`: the call's end at this moment. `per15`, `perMinute`: the price,
 * written out ("$20.00", "$1.33"). `said`: the room's sentences in the asker's language (plans/171, piece 2l): a
 * language that puts a time of day elsewhere in its sentence gets its moment there.
 */
export function payAfterLineFor(input: { about: PayAfterLive; role: "host" | "customer"; other: string; endsAt: string; perHour: string; perMinute: string }, said: RoomSaid): AppPayAfterLine {
  const { about, role, other } = input;
  const { ends, ahead } = about;
  // As on the website: the end that is known, then the booked call that lies ahead, then "no fixed length".
  const known = ends ? endsAtSaid(said, { why: ends.why, role, other, at: AT, nextAt: ends.nextAt ? NEXT : null }) : null;
  const line =
    known !== null
      ? withClocks(known, input.endsAt, ends?.nextAt ?? null)
      : ahead
        ? withClocks(endsAtSaid(said, { why: ahead.why, role, other, at: AT, nextAt: NEXT }) ?? "", ahead.at, ahead.nextAt)
        : [goesOnSaid(said, role, input.perHour, input.perMinute)];
  const countdown = ends ? withClocks(countdownReasonSaid(said, { why: ends.why, role, other, nextAt: ends.nextAt ? NEXT : null }), null, ends.nextAt) : null;
  return { line, countdown };
}
