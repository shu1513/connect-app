/**
 * What a host still needs before she can ACCEPT a call (plans/176-two-steps-to-start.md, parts 2 and 3): the
 * identity check, and for a host who charges a payout account that Stripe has approved. People can ask her
 * before either; the server refuses "Accept" and "Propose another time" without both, as it always did
 * (src/lib/booking/bookings.ts, `acceptInStep`; kept-times.ts; proposals.ts). This file only says which button
 * stands where she cannot accept yet, on the website and in the phone apps.
 *
 * It only reads, and asks nothing of Stripe: the payout account's state is what was last written down.
 */
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { holdsIdentityNotice } from "@/legal/accept";
import { currentVersion, versionHref } from "@/legal/registry";
import { startButtonFor, type StartButton } from "@/lib/home/hosting-frame-words";
import type { Language } from "@/lib/home/languages";
import { stripeConfigured } from "@/lib/payments/stripe";
import { hostIdStand, identityState, type HostIdStand } from "@/lib/safety/identity";
import { agreeSaid } from "@/lib/safety/identity-words";
import { words } from "@/words/areas";

export type AcceptNeeds = {
  idStand: HostIdStand;
  /** She charges, payments are switched on, and Stripe has not approved a payout account of hers. */
  payoutsOpen: boolean;
  /** Her payout set-up was begun at Stripe and is not finished. */
  payoutsBegun: boolean;
  /** The one button, or null: nothing is open, or only an ID check that is under way or has no tries left. */
  button: StartButton | null;
  /**
   * She has agreed to the Identity Check Notice in effect (with the Host Agreement, or at an earlier press): the
   * small line "By continuing you agree to the Identity Check Notice." is not drawn under her button.
   */
  noticeAgreed: boolean;
};

type Reader = Pick<typeof db, "select">;

export async function acceptNeedsOf(hostId: string, reader: Reader = db): Promise<AcceptNeeds> {
  const [[profile], [settings], identity, noticeAgreed] = await Promise.all([
    reader.select({ pricePer15Cents: schema.hostProfiles.pricePer15Cents }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId)),
    reader.select({ payoutsReady: schema.hostSettings.payoutsReady, accountId: schema.hostSettings.stripeAccountId }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, hostId)),
    identityState(hostId, reader),
    holdsIdentityNotice(hostId, new Date(), reader),
  ]);
  const idStand = hostIdStand(identity);
  const payoutsOpen = Boolean(profile) && profile.pricePer15Cents > 0 && stripeConfigured() && !settings?.payoutsReady;
  return { idStand, payoutsOpen, payoutsBegun: payoutsOpen && Boolean(settings?.accountId), button: startButtonFor(idStand, payoutsOpen), noticeAgreed };
}

/**
 * The button's words in the reader's language: "Confirm my ID and set up payouts", or the one that is left, by the
 * name its own button has ("Verify who I am", the page's name, the area "booking"; "Set up payouts" or "Continue payout
 * setup", the area "payouts"). A sentence stands once.
 */
export function startButtonSaid(needs: Pick<AcceptNeeds, "payoutsBegun"> & { button: StartButton }, language: Language): string {
  if (needs.button === "both") return words(language, "hosting").startBoth;
  if (needs.button === "identity") return words(language, "booking").confirmId.button;
  return needs.payoutsBegun ? words(language, "payouts").goOn : words(language, "payouts").setUp;
}

/**
 * What stands with a button that starts an ID check: the small line "By continuing you agree to the Identity Check
 * Notice." (with its marks, for whoever draws the link), and the notice in effect, which the press agrees to. The
 * form sends the version back, and the server writes it down before Stripe is asked for anything.
 *
 * The line is drawn only for someone who has not agreed to the notice in effect (`AcceptNeeds.noticeAgreed`,
 * `holdsIdentityNotice`): a host agrees to it with the Host Agreement, so her buttons stand alone.
 */
export function idAgreement(language: Language, now: Date = new Date()): { line: string; name: "identity-check-notice"; version: string; href: string } {
  const notice = currentVersion("identity-check-notice", now);
  return { line: agreeSaid(words(language, "id-check-terms"), language), name: "identity-check-notice", version: notice.version, href: versionHref("identity-check-notice", notice.version) };
}
