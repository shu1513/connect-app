/**
 * How far someone has come with starting out, read from what is stored (plans/181-steps-on-their-own-pages.md):
 * what the page `/start` picks its screen from, and what "Become a host" reads to know whether its button says
 * "Continue setup". The rule itself is in ./start-screens.ts.
 *
 * For the server only. It only reads, with one exception it shares with the Hosting page: `askStripe` asks Stripe
 * whether her payout account is ready and stores the answer, so that the screen for step 3 never rests on an old one.
 */
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { hasHours } from "@/lib/booking/calendar";
import { getHostSettings, refreshPayoutsReady } from "@/lib/payments/hosts";
import { stripeConfigured } from "@/lib/payments/stripe";
import { identityState } from "@/lib/safety/identity";
import { instagramSignInOn } from "./instagram";
import { countryWayOf } from "./move";
import { countsForLive } from "./profiles";
import type { StartScreenFacts } from "./start-screens";
import { tiktokSignInOn } from "./tiktok";
import { youtubeSignInOn } from "./youtube";

export async function startStandOf(user: { id: string; paused: unknown }, options: { askStripe?: boolean } = {}) {
  const now = new Date();
  const paused = Boolean(user.paused);
  const [profile] = await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, user.id));
  // Every account she has, also one connected as a customer before she had a profile (plans/129).
  const accounts = await db.select().from(schema.socialAccounts).where(eq(schema.socialAccounts.userId, user.id)).orderBy(schema.socialAccounts.network);
  const identity = await identityState(user.id);
  // (Nothing about payouts is read or written for someone with no profile.)
  let payoutsReady = false;
  if (profile) {
    let settings = await getHostSettings(user.id);
    if (options.askStripe && settings.stripeAccountId && stripeConfigured()) {
      // If Stripe cannot be asked, what was last known stands.
      await refreshPayoutsReady(user.id).catch(() => undefined);
      settings = await getHostSettings(user.id);
    }
    payoutsReady = settings.payoutsReady;
  }
  const networks = { instagram: instagramSignInOn(), tiktok: tiktokSignInOn(), youtube: youtubeSignInOn() };
  const facts: StartScreenFacts = {
    status: profile?.status ?? null,
    identityPassed: identity.passed,
    proven: accounts.some(countsForLive),
    paused,
    underage: identity.underage,
    paid: profile ? profile.pricePer15Cents > 0 : false,
    payoutsReady,
    hasHours: profile ? await hasHours(user.id, now) : false,
    moving: profile ? (await countryWayOf({ id: user.id, paused }, profile.country)).is === "moving" : false,
    canConnect: networks.instagram || networks.tiktok || networks.youtube,
    pageLive: profile ? profile.status === "approved" && !profile.hidden : false,
  };
  return { profile, accounts, facts, networks };
}
