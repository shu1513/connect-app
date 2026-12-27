"use server";

import { redirect } from "next/navigation";
import { calendarOf, CalendarError, saveCalendarChoices } from "@/lib/booking/calendar";
import { DEFAULT_LENGTHS, readLengths } from "@/lib/booking/rules";
import type { Language } from "@/lib/home/languages";
import { viewerLanguage } from "@/lib/language";
import { readShown } from "@/legal/accept";
import { withNotice } from "@/lib/notice";
import { priceCents } from "@/lib/profiles/hosting-steps";
import { createHostProfile, firstPartProblem, ProfileError, updateHostProfile } from "@/lib/profiles/profiles";
import { startAddress, type StartScreen } from "@/lib/profiles/start-screens";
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
  if (error instanceof ProfileError || error instanceof CalendarError) return refusalSaid(error, language);
  console.error("[start] a step failed", error);
  return words(language, "following").wentWrong;
}

const typed = (value: unknown): string => (typeof value === "string" ? value : "");

/**
 * "Continue" on "Set up my profile": whether that part is fine, asked before she goes on to "My price", so that
 * an address someone else has is said under its field. Null when it is fine, otherwise the sentence to show. It
 * writes nothing, and what it checks is checked again where her profile is made.
 */
export async function checkFirstPart(sent: { handle: string; displayName: string; about: string; languages: string[] }): Promise<string | null> {
  const language = await viewerLanguage();
  // Asked without sending the browser to the sign-in page: she keeps what she typed.
  if (!(await getUser())) return words(language, "following").wentWrong;
  const problem = await firstPartProblem({ handle: typed(sent?.handle), displayName: typed(sent?.displayName), about: typed(sent?.about), languages: Array.isArray(sent?.languages) ? sent.languages.map(typed) : [] });
  return problem ? refusalSaid(problem, language) : null;
}

/** "Continue" on "My price", for someone with no profile yet: her profile is made, with what both parts of the form hold. */
export async function createFromStart(formData: FormData) {
  const user = await requireActiveUser("/start");
  const language = await viewerLanguage();
  try {
    await createHostProfile(user.id, {
      handle: typed(formData.get("handle")),
      displayName: typed(formData.get("displayName")),
      about: typed(formData.get("about")),
      pricePer15Cents: priceCents(formData.get("price")),
      country: typed(formData.get("country")),
      languages: formData.getAll("languages").map(typed),
      sellerKind: typed(formData.get("sellerKind")),
      // The Host Agreement as the form showed it; nothing when its box was not ticked.
      agreements: formData.get("hostAgreement") === "on" ? readShown(formData.get("shown")) : null,
    });
  } catch (error) {
    // She is back on the form, which still holds what she typed (the browser tab kept it).
    to(undefined, problemSaid(error, language));
  }
  to();
}

/** "Continue" on "My price", for someone who came back to the form: her changes are saved. Her page's address and her country are not changed here. */
export async function saveFromStart(formData: FormData) {
  const user = await requireActiveUser("/start");
  const language = await viewerLanguage();
  try {
    await updateHostProfile(user.id, {
      displayName: typed(formData.get("displayName")),
      about: typed(formData.get("about")),
      pricePer15Cents: priceCents(formData.get("price")),
      languages: formData.getAll("languages").map(typed),
      sellerKind: typed(formData.get("sellerKind")),
    });
  } catch (error) {
    to("profile", problemSaid(error, language));
  }
  to();
}

/**
 * "My time zone" over the week she paints her hours on: saved as soon as she picks one. Her other choices for the
 * calendar (call lengths, notice, how far ahead, breaks) stay as they are: those are changed on the hours page.
 */
export async function saveZoneFromStart(formData: FormData) {
  const user = await requireActiveUser("/start");
  const language = await viewerLanguage();
  try {
    const calendar = await calendarOf(user.id, user.timeZone);
    const lengths = readLengths(calendar.lengths);
    await saveCalendarChoices(user.id, { timeZone: typed(formData.get("timeZone")), lengths: lengths.length > 0 ? lengths : [...DEFAULT_LENGTHS], noticeMinutes: calendar.noticeMinutes, horizonWeeks: calendar.horizonWeeks, breakMinutes: calendar.breakMinutes });
  } catch (error) {
    to("hours", problemSaid(error, language));
  }
  to("hours");
}
