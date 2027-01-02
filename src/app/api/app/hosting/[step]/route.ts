import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { hasProfile, profileFieldsFrom } from "@/lib/app-door/hosting";
import { shownFrom } from "@/lib/app-door/shown";
import { switchesForApps } from "@/lib/app-door/start";
import type { AppAddressStand, AppHostingDone } from "@/lib/app-door/types";
import { setVerifiedOnly } from "@/lib/booking/bookings";
import { CalendarError, saveCallLengthsIn } from "@/lib/booking/calendar";
import { refusedFor } from "@/lib/booking/hours-refused";
import { isCancelChoice, priceCents, saveCancelRuleFor } from "@/lib/profiles/hosting-steps";
import { hostProfileSaidIn } from "@/lib/profiles/host-profile-said";
import { moveLinkFor } from "@/lib/app-door/payouts";
import { PayoutSetupError } from "@/lib/payments/hosts";
import { countryRefusalSaid, countrySaidIn } from "@/lib/profiles/country-said";
import { cancelMove, changeCountryFor } from "@/lib/profiles/move";
import { answerHostBox, createHostProfile, handleStand, isPageVisibility, ProfileError, setPageVisibility, setProfileHidden, updateHostProfile } from "@/lib/profiles/profiles";
import { MissedCallsError, takeCallsAgain } from "@/lib/missed-calls/missed-calls";
import { takingAgainSaid } from "@/lib/missed-calls/pause-words";
import { words } from "@/words/areas";

/**
 * The steps of the Hosting screen (plans/45-phone-apps/14-becoming-a-host.md), on the very
 * functions the website's forms call:
 *
 *   POST /api/app/hosting/apply          the form, with the Host Agreement as shown and "business or private"; `lengths`: her call lengths (plans/198)
 *   POST /api/app/hosting/profile        a change to the profile
 *   POST /api/app/hosting/address        { handle }: "Free" or "Taken" for the address a new host is typing; writes nothing
 *   POST /api/app/hosting/box            a host who still owed the agreement or "business or private"
 *   POST /api/app/hosting/visibility     { to: "public" | "unlisted" | "hidden" } (plans/188-unlisted-page.md)
 *   POST /api/app/hosting/hidden         { hidden: true | false }: an installed copy from before "Unlisted"; false is "public"
 *   POST /api/app/hosting/cancel-rule    { minutes }
 *   POST /api/app/hosting/verified-only  { on: true | false }
 *   POST /api/app/hosting/country        { country }: at once while nothing has happened with money; a move after that (plans/83)
 *   POST /api/app/hosting/move-link      Stripe's form for the new payout account of the move that is under way
 *   POST /api/app/hosting/move-cancel    gives the move up (also for a paused account: it only undoes)
 *   POST /api/app/hosting/take-calls-again  lifts her own pause for missed calls (plans/99), as the website's button does
 *
 * For an account that is not paused, as on the website; the box alone is also for a paused one (a host paused
 * after a report must still be able to accept the new Identity Check Notice). What only the website's form itself
 * checked (a required field, a length, a plain yes or no) is checked here too, before anything is
 * tidied: a missing value never unhides a page or switches a rule. A step that was done answers
 * with the sentence the website shows after it; a refusal is the shared function's own sentence.
 */
export async function POST(request: Request, context: { params: Promise<{ step: string }> }) {
  const { step } = await context.params;
  const asked = await appRequest(request, step === "box" || step === "move-cancel" ? "member" : "active");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const sent = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const done = (said: string) => answer({ said } satisfies AppHostingDone);
  // Her profile, hiding her page, the cancelling rule and who can ask: said in the asker's language (plans/171, piece 3d).
  const mine = hostProfileSaidIn(asked.language);
  const mineRefused = (sentence: string) => refuse("not_valid", sentence, undefined, asked.language);
  const refusals = words(asked.language, "host-profile-refusals");
  // "You do not have a host profile yet.", which every step that needs a profile refuses with (a sentence stands once).
  const noProfile = () => refuse("not_valid", words(asked.language, "hosting-refusals").noProfile, undefined, asked.language);
  try {
    if (step === "address") {
      // Asked while she types (the website's `addressStand`). Only someone who can still make a profile is told;
      // a host's address is fixed, and what is no address yet gets no word: applying says what is wrong with it.
      const stand = (await hasProfile(me.id)) ? null : await handleStand(typeof sent.handle === "string" ? sent.handle : "");
      return answer({ stand: stand ?? "", said: stand === "free" ? mine.said.addressFree : stand === "taken" ? mine.said.addressTaken : "" } satisfies AppAddressStand);
    }
    if (step === "apply" || step === "profile") {
      const fields = profileFieldsFrom(sent, step === "apply", asked.language);
      if ("problem" in fields) return mineRefused(fields.problem);
      const { price, agreements, handle, country, ...details } = fields;
      const pricePer15Cents = priceCents(price);
      // Her call lengths, from an app that drew the rows under her price (plans/198-call-lengths-on-my-price.md): a
      // list of numbers, empty when she cleared every box (which is refused where they are saved). An app from
      // before sends none, and she gets 15, 30 and 60. (Anything else that is sent, a null too, is refused.)
      const lengths = step === "apply" ? sent.lengths : undefined;
      if (lengths !== undefined && !(Array.isArray(lengths) && lengths.every((one) => typeof one === "number"))) return mineRefused(refusals.somethingMissing);
      // (`details` carries the money of her price where the app drew the choice: plans/182, part 4.)
      if (step === "apply") {
        // (Her lengths are written in the same database step as her profile, as on the website: src/app/start/
        // actions.ts, `createFromStart`. A wrong length makes no profile, a refused profile leaves no lengths.)
        await createHostProfile(me.id, { ...details, handle, country, pricePer15Cents, agreements }, lengths === undefined ? undefined : (tx) => saveCallLengthsIn(tx, me.id, me.timeZone ?? null, lengths as number[]));
        // Applying and the box answer in the asker's language (plans/171, piece 3c). The short sentence for everyone
        // (the founder, 27 December 2026): the three steps on the Hosting screen say what her page still waits for.
        return done(words(asked.language, "hosting").appliedLive);
      }
      // Her name is not changed here (plans/204-one-display-name.md): "My host profile" has no name field any more,
      // and a copy of the app from before still sends the one it drew, which may be older than her Account page's.
      await updateHostProfile(me.id, { ...details, displayName: undefined, pricePer15Cents });
      return done(mine.said.saved);
    }
    if (step === "box") {
      await answerHostBox(me.id, { sellerKind: typeof sent.sellerKind === "string" ? sent.sellerKind : "", agreements: sent.agreed === true ? shownFrom(sent.agreements) : null });
      return done(words(asked.language, "hosting").boxSaved);
    }
    if (step === "visibility") {
      if (!isPageVisibility(sent.to)) return mineRefused(refusals.somethingMissing);
      // Only a profile has a page to choose it for: without one the step would change nothing and say that it did.
      if (!(await hasProfile(me.id))) return noProfile();
      await setPageVisibility(me.id, sent.to);
      return done(mine.visibilityNow(sent.to));
    }
    if (step === "hidden") {
      if (typeof sent.hidden !== "boolean") return mineRefused(refusals.somethingMissing);
      // Only a profile can be hidden: without one the step would change nothing and say that it did.
      if (!(await hasProfile(me.id))) return noProfile();
      await setProfileHidden(me.id, sent.hidden);
      return done(sent.hidden ? mine.said.nowHidden : mine.said.nowShown);
    }
    if (step === "cancel-rule") {
      if (!isCancelChoice(sent.minutes) || !(await saveCancelRuleFor(me.id, sent.minutes))) return mineRefused(refusals.cancelRuleChoose);
      return done(mine.said.cancelRuleSaved);
    }
    if (step === "verified-only") {
      if (typeof sent.on !== "boolean") return mineRefused(refusals.somethingMissing);
      await setVerifiedOnly(me.id, sent.on);
      return done(sent.on ? mine.said.verifiedOn : mine.said.verifiedOff);
    }
    // Stripe's form for a move, or nothing when it cannot be opened just now (the screen then offers it again).
    const stripePage = () =>
      moveLinkFor({ id: me.id, email: me.email, name: me.name }).catch((error) => {
        if (error instanceof ProfileError || error instanceof PayoutSetupError) throw error;
        console.error("[app hosting] Stripe's form for a move could not be opened", error instanceof Error ? error.name : "error");
        return undefined;
      });
    // Changing her country and a move: said in the asker's language (plans/171, piece 3h).
    if (step === "country") {
      const countrySaid = countrySaidIn(asked.language);
      // The country she picked, by its two letters: a step that goes through has found it on the list.
      const to = typeof sent.country === "string" ? sent.country : "";
      // The shared step checks everything itself: the list, her profile, and which of the two ways is hers. Her price
      // in US dollars comes with a country that cannot be paid in the money of her price (plans/182, part 11); an
      // installed copy from before it sends none, and is refused where one is needed.
      const changed = await changeCountryFor(me.id, to, sent.price === undefined ? undefined : priceCents(sent.price));
      if (changed.is === "changed") return done(countrySaid.changed(to, changed.hadAccount, "app"));
      // The move is under way from here on, whether or not Stripe's form can be opened in the same step.
      const url = await stripePage().catch(() => undefined);
      return answer({ said: countrySaid.said.started, ...(url ? { url } : {}) } satisfies AppHostingDone);
    }
    if (step === "move-link") {
      const url = await stripePage();
      // "Stripe's form could not be opened just now. …": the sentence payout setup is refused with, said as it is.
      return url ? answer({ said: "", url } satisfies AppHostingDone) : refuse("not_valid", words(asked.language, "payout-refusals").notStarted, undefined, asked.language);
    }
    if (step === "move-cancel") {
      const countrySaid = countrySaidIn(asked.language);
      return done((await cancelMove(me.id)) ? countrySaid.said.cancelled : countrySaid.refusals.noMove);
    }
    if (step === "take-calls-again") {
      // Whose pause it is comes from the sign-in. A pause only Connect can lift is refused in the shared step's own words.
      // Someone with no host profile is told so: the shared step would do nothing and this would say that it did.
      if (!(await hasProfile(me.id))) return noProfile();
      const { membersTold } = await takeCallsAgain({ hostId: me.id, by: "host", now: new Date() });
      // (Her members are not named while memberships are switched off for the apps.)
      return done(takingAgainSaid(words(asked.language, "calls-pause"), membersTold > 0 && switchesForApps(asked.switches).memberships !== "off"));
    }
  } catch (error) {
    // Each of the three is a refusal that can know its sentence: said in the asker's language where its piece has moved it, as it was thrown where not.
    // (A refusal that names a country says it in the language of its sentence: piece 3h, src/lib/profiles/country-lines.ts.)
    if (error instanceof ProfileError) return refuse("not_valid", countryRefusalSaid(error, asked.language), undefined, asked.language);
    // (A refused call length, with its limits written her way, as her hours screen says it.)
    if (error instanceof CalendarError) return refuseWith("not_valid", refusedFor(error, asked.language), asked.language);
    if (error instanceof PayoutSetupError || error instanceof MissedCallsError) return refuseWith("not_valid", error, asked.language);
    console.error("[app hosting] a step failed", error instanceof Error ? error.message : error);
    // "Something went wrong. …" is the Following page's word (a sentence stands once).
    return refuse("not_valid", words(asked.language, "following").wentWrong, undefined, asked.language);
  }
  return refuse("not_found");
}
