/**
 * A customer's newest videos, for the host he books (plans/166-a-customers-videos-for-his-host.md, part 2):
 * checking the server's answer before a screen reads it. No phone in it, so it can be tested on its own.
 *
 * No rule is here: who is shown the row, and what stands in it, is the server's.
 */
import type { AppCustomerVideos } from "../../../src/lib/app-door/types";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";

/** The row as an answer carries it: empty with an empty heading, or videos under a heading. */
export function isCustomerVideos(value: unknown): value is AppCustomerVideos {
  if (!isThing(value) || !isText(value.title) || !Array.isArray(value.videos)) return false;
  if (value.videos.length > 0 && value.title === "") return false;
  return value.videos.every((one) => isThing(one) && isText(one.key) && one.key !== "" && isText(one.title) && isText(one.at) && !Number.isNaN(Date.parse(one.at)) && (one.picture === null || isText(one.picture)));
}

/** What a press on the slide sends: the new position, and the channel the screen showed it for. */
export const slideBody = (slide: { channel: string }, on: boolean) => ({ on, channel: slide.channel });

/** Where a person's own slide is sent, for one linked account. */
export const slideAddress = (accountId: string) => `/api/app/account/accounts/${encodeURIComponent(accountId)}/host-videos`;

/** Where the row is asked for: beside one booked call by the call's number, on the screen about a person by their mark. */
export const rowAddress = (ask: { call: string } | { contact: string }) => `/api/app/customer-videos?${"call" in ask ? `call=${encodeURIComponent(ask.call)}` : `contact=${encodeURIComponent(ask.contact)}`}`;
