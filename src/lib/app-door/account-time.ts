/**
 * One time zone on a screen (plans/58-one-time-zone-on-a-screen.md): on the app's screens about a
 * host's money (her earnings, a take-back, a bank dispute) every time is written by the server,
 * for the time zone saved on her account and in the words her emails use ("Tuesday, December 1
 * at 2:15 AM EST"). The sentence that names a call's time is written that way already, so nothing
 * on those screens is left for the phone to write in its own zone.
 */
import { whenFor } from "@/lib/booking/emails";
import type { OwedPart } from "@/lib/disputes/owed-words";
import type { AppPart } from "./types";

/** Whose account the times are written for. */
export type Account = { timeZone: string | null };

/** A sentence of the shared words in the app's parts, with each moment written out for this account. */
export const inWords = (account: Account, parts: readonly OwedPart[]): AppPart[] => parts.map((part) => (typeof part === "string" || "bold" in part ? part : whenFor(account, part.day)));
