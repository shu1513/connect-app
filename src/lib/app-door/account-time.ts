/**
 * One time zone on a screen (plans/58-one-time-zone-on-a-screen.md): on the app's screens about a
 * host's money (her earnings, a take-back, a bank dispute) every time is written by the server,
 * for the time zone saved on her account and in the words her emails use ("Tuesday, December 1
 * at 2:15 AM EST"). The sentence that names a call's time is written that way already, so nothing
 * on those screens is left for the phone to write in its own zone.
 *
 * A moment is written in the language of the sentence it stands in (plans/171, piece 4h): in
 * another language the same parts, as that language writes them.
 */
import type { OwedPart } from "@/lib/disputes/said-parts";
import { whenSaid } from "@/lib/disputes/when-said";
import type { AppPart } from "./types";

/** Whose account the times are written for. */
export type Account = { timeZone: string | null };

/**
 * For the home screen only: a moment travels as a moment, and the phone writes it in its own time, like every other
 * time on that screen. The language of its sentence travels with it (`written`), so that a sentence that still waits
 * for its translation keeps an English date on a phone that reads another language. A copy of the app from before
 * this does not read it, and writes the moment its own way.
 */
export const asMoments = (parts: readonly OwedPart[]): AppPart[] => parts.map((part) => (typeof part === "string" || "bold" in part ? part : { time: part.day.toISOString(), written: part.written }));

/** A sentence of the shared words in the app's parts, with each moment written out for this account. */
export const inWords = (account: Account, parts: readonly OwedPart[]): AppPart[] => parts.map((part) => (typeof part === "string" || "bold" in part ? part : whenSaid(account, part.day, part.written)));
