/**
 * What the slide for "Available now" in the top bar is drawn from (plans/89-available-now-everywhere.md; first
 * plans/88-available-now-on-home.md): who gets the slide at all, whether she can switch it on, and how things stand.
 *
 * Asked once per page view, however many pieces of the page want it: the top bar draws the slide, and the home
 * page leaves a request for a call right now out of its list when the slide's box shows it.
 */
import { eq } from "drizzle-orm";
import { cache } from "react";
import { db, schema } from "@/db";
import type { NowLocked } from "@/lib/home/available-now-words";
import { viewerLanguage } from "@/lib/language";
import { hostIdStand, identityState } from "@/lib/safety/identity";
import type { HostIdStand } from "@/lib/safety/identity-rules";
import { offerOf, payAfterFor } from "./bookings";
import { liveForHost } from "./now";
import { holdCounts } from "@/lib/safety/hold";

/** How things stand, as the browser is handed it: whether she is on, and the people asking. */
export type NowLive = Awaited<ReturnType<typeof liveForHost>>;

/**
 * `locked`: she cannot switch it on yet, because of the identity check ("id", which has its own line and link) or
 * for the reason `why` names, which the top bar says in the reader's language (plans/171, piece 3q; `cannotSaid`,
 * src/lib/home/available-now-words.ts); null when she can, and then `initial` is how things stand as this page was
 * drawn. `payAfter`: a call now is paid for after the call for her (plans/85): she is told beforehand.
 */
export type NowSlide =
  | { locked: "words"; why: Exclude<NowLocked, "paused">; payAfter: boolean }
  | { locked: "id"; idStand: Exclude<HostIdStand, "passed">; payAfter: boolean }
  | { locked: null; payAfter: boolean; initial: NowLive };

/**
 * The slide of this signed-in person, or null: only a host whose profile is approved and whose account is not
 * paused has one. The questions are those her "Available now" page asked.
 */
export const nowSlideOf = cache(async (userId: string, paused: boolean): Promise<NowSlide | null> => {
  if (paused) return null;
  const [profile] = await db.select({ status: schema.hostProfiles.status, hidden: schema.hostProfiles.hidden, callsPausedAt: schema.hostProfiles.callsPausedAt, onHoldAt: schema.hostProfiles.onHoldAt }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId));
  if (profile?.status !== "approved") return null;
  // Paused for missed calls (plans/99-host-misses-calls.md): no slide. The box on her home page says why, and has the way back.
  if (profile.callsPausedAt) return null;
  // On hold (plans/179, part 3): no slide either. The box on her home page says why, and has the way to the face check.
  if (await holdCounts(db, profile.onHoldAt)) return null;
  const offer = await offerOf(userId);
  const idStand = hostIdStand(await identityState(userId));
  const payAfter = Boolean(offer && payAfterFor(offer));
  // (A page she has hidden herself can take no call either: the way out is another one.)
  if (!offer) return { locked: "words", why: profile.hidden ? "hidden" : "notApproved", payAfter };
  if (idStand !== "passed") return { locked: "id", idStand, payAfter };
  if (!offer.canTakePaid) return { locked: "words", why: "noPayout", payAfter };
  // (The page's reader is this host: a person's average in the answer is written her way.)
  return { locked: null, payAfter, initial: await liveForHost(userId, new Date(), null, await viewerLanguage()) };
});
