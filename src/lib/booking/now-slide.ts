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
import { hostIdStand, identityState } from "@/lib/safety/identity";
import type { HostIdStand } from "@/lib/safety/identity-rules";
import { offerOf, payAfterFor } from "./bookings";
import { liveForHost } from "./now";
import { NOW_WORDS } from "./now-words";

/** How things stand, as the browser is handed it: whether she is on, and the people asking. */
export type NowLive = Awaited<ReturnType<typeof liveForHost>>;

/**
 * `locked`: she cannot switch it on yet, because of the identity check ("id", which has its own line and link) or
 * for a reason said in `words`; null when she can, and then `initial` is how things stand as this page was drawn.
 * `payAfter`: a call now is paid for after the call for her (plans/85): she is told beforehand.
 */
export type NowSlide =
  | { locked: "words"; words: string; payAfter: boolean }
  | { locked: "id"; idStand: Exclude<HostIdStand, "passed">; payAfter: boolean }
  | { locked: null; payAfter: boolean; initial: NowLive };

/**
 * The slide of this signed-in person, or null: only a host whose profile is approved and whose account is not
 * paused has one. The questions are those her "Available now" page asked.
 */
export const nowSlideOf = cache(async (userId: string, paused: boolean): Promise<NowSlide | null> => {
  if (paused) return null;
  const [profile] = await db.select({ status: schema.hostProfiles.status, hidden: schema.hostProfiles.hidden, callsPausedAt: schema.hostProfiles.callsPausedAt }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId));
  if (profile?.status !== "approved") return null;
  // Paused for missed calls (plans/99-host-misses-calls.md): no slide. The box on her home page says why, and has the way back.
  if (profile.callsPausedAt) return null;
  const offer = await offerOf(userId);
  const idStand = hostIdStand(await identityState(userId));
  const payAfter = Boolean(offer && payAfterFor(offer));
  // (A page she has hidden herself can take no call either: the way out is another one.)
  if (!offer) return { locked: "words", words: profile.hidden ? NOW_WORDS.pageHidden : NOW_WORDS.notApproved, payAfter };
  if (idStand !== "passed") return { locked: "id", idStand, payAfter };
  if (!offer.canTakePaid) return { locked: "words", words: NOW_WORDS.noPayout("website"), payAfter };
  return { locked: null, payAfter, initial: await liveForHost(userId, new Date()) };
});
