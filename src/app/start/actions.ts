"use server";

import { redirect } from "next/navigation";
import { calendarOf, CalendarError, saveCallLengths, saveCalendarZone } from "@/lib/booking/calendar";
import { refusedFor } from "@/lib/booking/hours-refused";
import { lengthsTyped } from "@/lib/booking/rules";
import type { Language } from "@/lib/home/languages";
import { viewerLanguage } from "@/lib/language";
import { readShown } from "@/legal/accept";
import { withNotice } from "@/lib/notice";
import { priceCents } from "@/lib/profiles/hosting-steps";
import { isHostCountry } from "@/lib/profiles/countries";
import { HOST_PROFILE_REFUSALS } from "@/lib/profiles/host-profile-refusals";
import { newHostCurrencies } from "@/lib/profiles/price-currency";
import { createHostProfile, firstPartProblem, handleStand, type HandleStand, isHost, ProfileError, updateHostProfile, wordsProblem } from "@/lib/profiles/profiles";
import { nextStartScreen, startAddress, type StartScreen } from "@/lib/profiles/start-screens";
import { startStandOf } from "@/lib/profiles/start-stand";
import { sixCountriesOpen } from "@/lib/safety/switches";
import { getUser, requireActiveUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

// The steps of the page `/start` (plans/181-steps-on-their-own-pages.md): the same rules as the Hosting page's
// steps (createHostProfile, updateHostProfile, the calendar's choices), which come back to `/start` whether they
// went through or not. Connecting an account and the one button of step 3 are the Hosting page's own actions,
// which are told that the press came from here.

/** Back to `/start`, on a screen of it, with what there is to say. Without a screen: the one she has not done yet. */
function to(screen?: StartScreen, said?: string): never {
  redirect(said ? withNotice(startAddress(screen), said) : startAddress(screen));
}

/** What a step that failed says, in the reader's language: a refusal its own sentence, anything else "Something went wrong. …". */
function problemSaid(error: unknown, language: Language): string {
  // (A refused call length names its limits the reader's way, as on her hours page.)
  if (error instanceof CalendarError) return refusalSaid(refusedFor(error, language), language);
  if (error instanceof ProfileError) return refusalSaid(error, language);
  console.error("[start] a step failed", error);
  return words(language, "following").wentWrong;
}

const typed = (value: unknown): string => (typeof value === "string" ? value : "");

/**
 * Her call lengths as "My price" sent them (plans/198-call-lengths-on-my-price.md), or null for a form that drew
 * no such rows (a page that was open while they were added): her lengths are then left as they are.
 */
const lengthsOf = (formData: FormData): number[] | null => (formData.has("length") ? lengthsTyped(formData.getAll("length")) : null);

/**
 * Who a step here is taken for: the person signed in now, and only if the form was drawn for them and `/start`
 * still has a screen for them.
 *
 * A form left open while someone else signed in in this browser writes nothing to that other account (the hours'
 * save has the same guard): the page is drawn again, for the account that is signed in. And whoever the page
 * itself would send to the Hosting page (a declined or suspended host, an age under 18, a move to another
 * country, a host who has finished) is sent there by its steps too, from a page left open.
 */
async function stepUser(formData: FormData) {
  const user = await requireActiveUser("/start");
  if (typed(formData.get("owner")) !== user.id) to(undefined, words(await viewerLanguage(), "following").wentWrong);
  if (nextStartScreen((await startStandOf(user)).facts) === "hosting") redirect("/host");
  return user;
}

/**
 * "Continue" on "Set up my profile": whether that part is fine, asked before she goes on to "My price", so that
 * an address someone else has is said under its field. Null when it is fine, otherwise the sentence to show. It
 * writes nothing, and what it checks is checked again where her profile is made.
 */
export async function checkFirstPart(sent: { owner: string; handle: string; displayName: string; about: string; languages: string[] }): Promise<string | null> {
  const language = await viewerLanguage();
  // Asked without sending the browser to the sign-in page: she keeps what she typed.
  const user = await getUser();
  // Only for the person the form was drawn for, while she can still make a profile: nobody else is told whether an
  // address is taken. (The old form told the same to the same people: it refused a taken address and made nothing.)
  if (!user || user.paused || typed(sent?.owner) !== user.id || (await isHost(user.id))) return words(language, "following").wentWrong;
  const problem = await firstPartProblem({ handle: typed(sent?.handle), displayName: typed(sent?.displayName), about: typed(sent?.about), languages: Array.isArray(sent?.languages) ? sent.languages.map(typed) : [] });
  return problem ? refusalSaid(problem, language) : null;
}

/**
 * "Free" or "Taken" beside "My page's address", asked a moment after she stops typing (the founder, 27 December
 * 2026). Null when there is nothing to say: what is in the field is no address yet, or the asker is not the person
 * the form was drawn for (the same people `checkFirstPart` answers, and no others). It writes nothing.
 */
export async function addressStand(sent: { owner: string; handle: string }): Promise<HandleStand | null> {
  const user = await getUser();
  if (!user || user.paused || typed(sent?.owner) !== user.id || (await isHost(user.id))) return null;
  return handleStand(typed(sent?.handle));
}

/** "Continue" on "My price", for someone with no profile yet: her profile is made, with what both parts of the form hold. */
export async function createFromStart(formData: FormData) {
  const user = await stepUser(formData);
  const language = await viewerLanguage();
  const first = { handle: typed(formData.get("handle")), displayName: typed(formData.get("displayName")), about: typed(formData.get("about")), languages: formData.getAll("languages").map(typed) };
  // The money the price field showed must be the money of the country she picked. The page's script sees to that
  // while she picks. Without scripts the field cannot follow the list of countries, and neither can a page that
  // was open while the founder switched a host's own currency on or off: she comes back to "My price" with her
  // country picked, its money in the field, and the field empty, and types her price in it (CodeRabbit's review:
  // otherwise such a browser is refused again and again). A country that is not on the list is refused below.
  const country = typed(formData.get("country"));
  if (formData.has("priceCurrency") && isHostCountry(country, await sixCountriesOpen())) {
    const its = (await newHostCurrencies([{ code: country }]))[country] ?? "usd";
    if (typed(formData.get("priceCurrency")) !== its) redirect(withNotice(`${startAddress("price")}&country=${country}`, refusalSaid(new ProfileError(HOST_PROFILE_REFUSALS.priceCurrencyOfCountry), language)));
  }
  const lengths = lengthsOf(formData);
  try {
    // Her call lengths are written first (plans/198, Astra's check of the plan): a wrong one makes nothing, and no
    // profile can stand there with lengths she did not choose because the second write failed. If her profile is
    // refused after this, her calendar keeps what she typed, which the form she comes back to shows as well.
    // (Not for someone who is a host already, from a form left open: making her profile again is refused below, and
    // must not have changed her lengths first.)
    if (lengths && !(await isHost(user.id))) await saveCallLengths(user.id, user.timeZone, lengths);
    await createHostProfile(user.id, {
      handle: typed(formData.get("handle")),
      displayName: typed(formData.get("displayName")),
      about: typed(formData.get("about")),
      pricePer15Cents: priceCents(formData.get("price")),
      // Sent only where the form drew the choice (plans/182, part 4).
      priceCurrency: formData.has("priceCurrency") ? typed(formData.get("priceCurrency")) : undefined,
      country: typed(formData.get("country")),
      languages: formData.getAll("languages").map(typed),
      sellerKind: typed(formData.get("sellerKind")),
      // The Host Agreement as the form showed it, right above the button she pressed: pressing it is her yes
      // (no box is ticked; the founder, 26 December 2026). A form that showed another version is refused.
      agreements: readShown(formData.get("shown")),
    });
  } catch (error) {
    // She is back on the form, which still holds what she typed (the browser tab kept it): on the part that
    // has the field to put right. (An address someone took a moment ago is on the first part.)
    // (A refused call length is on the second part, whatever else the first one holds.)
    const firstPart = !(error instanceof CalendarError) && (await firstPartProblem(first).catch(() => null)) !== null;
    to(firstPart ? "profile" : "price", problemSaid(error, language));
  }
  to();
}

/** "Continue" on "My price", for someone who came back to the form: her changes are saved. Her page's address and her country are not changed here. */
export async function saveFromStart(formData: FormData) {
  const user = await stepUser(formData);
  const language = await viewerLanguage();
  const changed = { displayName: typed(formData.get("displayName")), about: typed(formData.get("about")), languages: formData.getAll("languages").map(typed) };
  const lengths = lengthsOf(formData);
  try {
    if (lengths) await saveCallLengths(user.id, user.timeZone, lengths);
    await updateHostProfile(user.id, {
      ...changed,
      pricePer15Cents: priceCents(formData.get("price")),
      priceCurrency: formData.has("priceCurrency") ? typed(formData.get("priceCurrency")) : undefined,
      sellerKind: typed(formData.get("sellerKind")),
    });
  } catch (error) {
    // Back on the part that has the field to put right: a refused name, text or language on the first, anything
    // else (her price, which staff may have capped meanwhile) on the second.
    to(!(error instanceof CalendarError) && wordsProblem(changed) ? "profile" : "price", problemSaid(error, language));
  }
  to();
}

/**
 * "My time zone" over the week she paints her hours on: saved as soon as she picks one. Her other choices for the
 * calendar (call lengths, notice, how far ahead, breaks) stay as they are: those are changed on the hours page.
 */
export async function saveZoneFromStart(formData: FormData) {
  const user = await stepUser(formData);
  const language = await viewerLanguage();
  try {
    // (Her calendar is there: opening the screen made it.)
    await calendarOf(user.id, user.timeZone);
    await saveCalendarZone(user.id, typed(formData.get("timeZone")));
  } catch (error) {
    to("hours", problemSaid(error, language));
  }
  to("hours");
}
