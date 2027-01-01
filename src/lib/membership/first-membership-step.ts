/**
 * "Create membership" in the box of a first membership (plans/199-first-membership-after-a-call.md), for the pages
 * that have the box: the page after a call and the page about a person. The Hosting row's own saving, and only for
 * a FIRST membership that touches nobody and whose price is whole cents. Anything else is the row's to show.
 */
import "server-only";
import type { Language } from "@/lib/home/languages";
import { WHOLE_CENTS } from "@/lib/home/membership-total";
import { gatherOfferChange } from "./host-page";
import { hostRefusalSaid, hostSaidIn, hostWhySaid } from "./host-said";
import { saveMembership } from "./host-steps";
import type { MembershipTyped } from "./row-address";
import { MembershipError } from "./rules";
import { touchesNobody } from "./touches-nobody";

/** `saved`: she has a membership now. `row`: her Hosting row asks first. `problem`: nothing was saved, and why, in her language. */
export type FirstMembershipStep = { kind: "saved" } | { kind: "row" } | { kind: "problem"; said: string };

export async function makeFirstMembership(input: { hostId: string; typed: MembershipTyped; language: Language }): Promise<FirstMembershipStep> {
  const { hostId, typed, language } = input;
  const said = hostSaidIn(language);
  const page = await gatherOfferChange(hostId, { on: true, price: typed.price, minutes: typed.minutes });
  if (page.kind === "cannot_save") return { kind: "problem", said: page.why ? hostWhySaid(page.why, language) : (page.problem ?? said.enterPriceAndTime) };
  if (page.what !== "first_offer" || !touchesNobody(page) || !WHOLE_CENTS.test(typed.price)) return { kind: "row" };
  try {
    await saveMembership({ hostId, offer: { on: true, pricePer15Cents: page.save.priceCents, includedMinutes: page.save.minutes }, mark: page.save.mark, language });
    return { kind: "saved" };
  } catch (error) {
    if (!(error instanceof MembershipError)) console.error("[membership] could not make a first membership", error);
    return { kind: "problem", said: error instanceof MembershipError ? hostRefusalSaid(error, language) : said.wrong };
  }
}
