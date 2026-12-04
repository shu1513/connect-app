import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { hasProfile, profileFieldsFrom } from "@/lib/app-door/hosting";
import { shownFrom } from "@/lib/app-door/shown";
import type { AppHostingDone } from "@/lib/app-door/types";
import { setVerifiedOnly } from "@/lib/booking/bookings";
import { isCancelChoice, priceCents, saveCancelRuleFor } from "@/lib/profiles/hosting-steps";
import { changeOwnCountry } from "@/lib/profiles/country-change";
import { countryChanged, HOSTING_WORDS } from "@/lib/profiles/hosting-words";
import { answerHostBox, createHostProfile, ProfileError, setProfileHidden, updateHostProfile } from "@/lib/profiles/profiles";

const NO_PROFILE = "You do not have a host profile yet.";

/**
 * The steps of the Hosting screen (plans/45-phone-apps/14-becoming-a-host.md), on the very
 * functions the website's forms call:
 *
 *   POST /api/app/hosting/apply          the form, with the Host Agreement as shown and "business or private"
 *   POST /api/app/hosting/profile        a change to the profile
 *   POST /api/app/hosting/box            a host who still owed the agreement or "business or private"
 *   POST /api/app/hosting/hidden         { hidden: true | false }
 *   POST /api/app/hosting/cancel-rule    { minutes }
 *   POST /api/app/hosting/verified-only  { on: true | false }
 *   POST /api/app/hosting/country        { country }: a wrong country, while nothing has happened with money (plans/83, part 1)
 *
 * For an account that is not paused, as on the website; the box alone is also for a paused one (a host paused
 * after a report must still be able to accept the new Identity Check Notice). What only the website's form itself
 * checked (a required field, a length, a plain yes or no) is checked here too, before anything is
 * tidied: a missing value never unhides a page or switches a rule. A step that was done answers
 * with the sentence the website shows after it; a refusal is the shared function's own sentence.
 */
export async function POST(request: Request, context: { params: Promise<{ step: string }> }) {
  const { step } = await context.params;
  const asked = await appRequest(request, step === "box" ? "member" : "active");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const sent = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const done = (said: string) => answer({ said } satisfies AppHostingDone);
  try {
    if (step === "apply" || step === "profile") {
      const fields = profileFieldsFrom(sent, step === "apply");
      if ("problem" in fields) return refuse("not_valid", fields.problem);
      const { price, agreements, handle, country, ...details } = fields;
      const pricePer15Cents = priceCents(price);
      if (step === "apply") {
        await createHostProfile(me.id, { ...details, handle, country, pricePer15Cents, agreements });
        return done(HOSTING_WORDS.applied);
      }
      await updateHostProfile(me.id, { ...details, pricePer15Cents });
      return done(HOSTING_WORDS.saved);
    }
    if (step === "box") {
      await answerHostBox(me.id, { sellerKind: typeof sent.sellerKind === "string" ? sent.sellerKind : "", agreements: sent.agreed === true ? shownFrom(sent.agreements) : null });
      return done(HOSTING_WORDS.boxSaved);
    }
    if (step === "hidden") {
      if (typeof sent.hidden !== "boolean") return refuse("not_valid", HOSTING_WORDS.needsYesOrNo);
      // Only a profile can be hidden: without one the step would change nothing and say that it did.
      if (!(await hasProfile(me.id))) return refuse("not_valid", NO_PROFILE);
      await setProfileHidden(me.id, sent.hidden);
      return done(sent.hidden ? HOSTING_WORDS.nowHidden : HOSTING_WORDS.nowShown);
    }
    if (step === "cancel-rule") {
      if (!isCancelChoice(sent.minutes) || !(await saveCancelRuleFor(me.id, sent.minutes))) return refuse("not_valid", HOSTING_WORDS.cancelRuleChoose);
      return done(HOSTING_WORDS.cancelRuleSaved);
    }
    if (step === "verified-only") {
      if (typeof sent.on !== "boolean") return refuse("not_valid", HOSTING_WORDS.needsYesOrNo);
      await setVerifiedOnly(me.id, sent.on);
      return done(sent.on ? HOSTING_WORDS.verifiedOn : HOSTING_WORDS.verifiedOff);
    }
    if (step === "country") {
      // The shared step checks everything itself: the list, her profile, and that nothing has happened with money.
      const changed = await changeOwnCountry(me.id, typeof sent.country === "string" ? sent.country : "");
      return done(countryChanged(changed.country, changed.hadAccount, "app"));
    }
  } catch (error) {
    if (error instanceof ProfileError) return refuse("not_valid", error.message);
    console.error("[app hosting] a step failed", error instanceof Error ? error.message : error);
    return refuse("not_valid", HOSTING_WORDS.wentWrong);
  }
  return refuse("not_found");
}
