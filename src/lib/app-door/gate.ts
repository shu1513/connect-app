/**
 * The one gate every address for the phone app goes through (plans/45-phone-apps/01-the-door.md).
 *
 * In this order: the request must come in the app's way; the copy of the app must not be too
 * old; and the person must be someone this address is for. Who may ask is decided per address,
 * as its page on the website decides it, from the same reading of who is logged in that the
 * website's pages use.
 *
 * The sign-in is read from the app's own header and from nowhere else: a browser's cookie is
 * never looked at here (see SIGN_IN_HEADER).
 */
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { errorSummary } from "@/lib/email";
import { ENGLISH, tagsOf, type Language } from "@/lib/home/languages";
import type { Refusal as Refused } from "@/lib/home/refusal";
import { say } from "@/lib/home/say";
import { languageOfAsker } from "@/lib/language-kept";
import { switches, type Switches } from "@/lib/safety/switches";
import { signedInFrom, type SignedIn } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { comesTheAppsWay, isTooOld, knowsMoneys, LANGUAGE_HEADER, signInFrom, whyNot, type AppClient, type Who } from "./rules";
import type { Refusal, RefusalCode } from "./types";
import { APP_NAME } from "../home/app-name";

const STATUS: Record<RefusalCode, number> = {
  not_the_app: 403,
  update_needed: 426,
  not_signed_in: 401,
  confirm_email: 403,
  welcome_needed: 403,
  paused: 403,
  switched_off: 403,
  not_found: 404,
  not_valid: 400,
};

/**
 * Nothing the door answers may be kept by anything between the phone and the server: an answer
 * is about one person at one moment.
 */
const NOT_KEPT = { "cache-control": "private, no-store" };

/**
 * A refusal the app can read: a fixed code, and the sentence to show. `page`: a page of the website where the
 * person can put it right (see `Refusal`). `language`: the asker's (`AppRequest.language`), for the code's own
 * sentence (./door-words.ts); an address whose sentences have not been moved yet (plans/171) leaves it out
 * and says English, as the rest of its answer does.
 */
export function refuse(code: RefusalCode, message?: string, page?: string, language: Language = ENGLISH): Response {
  const body: Refusal = { error: { code, message: message ?? say(words(language, "door")[code] as string, { app: APP_NAME }, language), ...(page ? { page } : {}) } };
  return Response.json(body, { status: STATUS[code], headers: NOT_KEPT });
}

/**
 * A refusal for a refusal that was caught (plans/171, part 2, rule 3): it says its own sentence in the asker's
 * language, with its own values. Only for a `Refusal` (the type's own name here is "Refused"): any other error is
 * not for a person to read, and is thrown on.
 */
export function refuseWith(code: RefusalCode, error: Refused, language: Language, page?: string): Response {
  return refuse(code, refusalSaid(error, language), page, language);
}

/** An answer of the door. */
export function answer<T>(data: T, status = 200): Response {
  return Response.json(data, { status, headers: NOT_KEPT });
}

export type AppRequest = {
  /** What the app says about itself. Only its word: never used to decide what somebody may do. */
  client: AppClient;
  /** Who is logged in; null only at an address for anyone. A closed account counts as nobody. */
  person: SignedIn | null;
  /** The founder's switches, as read for this request, so an address does not read them twice. */
  switches: Switches;
  /**
   * Whether this copy is older than the oldest allowed, or is a copy from before a host's own money in the hands of
   * a host who has another money (plans/182, part 14). Only ever true at the opening address, which says so instead
   * of refusing.
   */
  updateNeeded: boolean;
  /**
   * The language to answer in (plans/171-the-app-in-your-language.md): the one the person chose on their account,
   * else the first language of their phone that the founder has opened, else English. Worked out once, here.
   */
  language: Language;
};

/**
 * Whether a host has another money than US dollars (plans/182-a-hosts-own-currency.md, part 14): her price is in
 * one, or she was ever paid in one. Someone with no host's page is a customer, and has none. The gate asks this only
 * for a copy of the app from before a host's own money. The founder's switch is not asked: closing it again ends new
 * choices of a money, and a host who has Australian dollars by then keeps them.
 */
async function hasOtherMoney(userId: string): Promise<boolean> {
  const [profile] = await db.select({ priceCurrency: schema.hostProfiles.priceCurrency }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId));
  if (!profile) return false;
  if (profile.priceCurrency !== "usd") return true;
  // The payments' own code is loaded only here: the gate stands before every address, and almost none of them needs it.
  return (await import("@/lib/payments/collect")).everPaidInOtherMoney(userId);
}

/**
 * The gate. Gives back who is asking, or the refusal to send. An address calls it first:
 *
 *   const asked = await appRequest(request, "member");
 *   if (asked instanceof Response) return asked;
 *
 * `safety` is for the one step that must work from any copy of the app, also one the founder has
 * since declared too old: "End call now", pressed by someone who is in a call. A person is
 * never left unable to end a call because the oldest allowed version was raised while it ran.
 * Everything else about that step is checked as always (the sign-in, whose call it is). The steps that follow it
 * (the screen after it, reporting, blocking) are safety addresses too. A safety address for a member is also
 * answered for someone who still has terms to accept (plans/91).
 *
 * `opening` is for the one address the app asks when it opens: a copy that is too old is not
 * refused there, since that address is the one that must still answer it, to say "please update".
 *
 * A copy from before a host's own money (plans/182, part 14) is asked to update in the same way, at the same
 * addresses, but only where it would show wrong amounts: the person signed in is a host whose price is in another
 * money than US dollars, or who was ever paid in one, whatever the founder's switch says today.
 * Those amounts stand on a host's own screens, so a customer and a host with US dollars alone are never asked.
 *
 * It reads the login without extending it (only the phone's own request to the login tool does
 * that, or the renewed login would never reach the phone) and changes nothing of Connect's own. A
 * login that has run out is still tidied away by the login tool as it is read.
 */
export async function appRequest(request: Request, who: Who, options: { opening?: boolean; safety?: boolean } = {}): Promise<AppRequest | Response> {
  const client = comesTheAppsWay(request.headers);
  if (!client) return refuse("not_the_app");

  const all = await switches();
  // The phone's languages are read from the request itself: the sign-in below is read from a copy that holds nothing else.
  // A copy of the app from before plan 171 sends none, and is answered in English whatever its owner chose on the
  // website: its own screens are English, and half a screen in another language helps nobody.
  const said = request.headers.get(LANGUAGE_HEADER);
  // The language never keeps a request out ("End call now", a report, a block come through here): when it cannot
  // be worked out, the answer is in English.
  const languageOf = async (asker: SignedIn | null): Promise<Language> => {
    if (said === null) return ENGLISH;
    try {
      return await languageOfAsker({ person: asker, tags: tagsOf(said), open: all.openLanguages });
    } catch (error) {
      console.error(`[language] the app's language could not be worked out; English (${errorSummary(error)})`);
      return ENGLISH;
    }
  };
  const updateNeeded = isTooOld(client.version, all.appOldestVersion);
  // (Said before anyone's sign-in is read: in the phone's own language, where that one is open.)
  if (updateNeeded && !options.opening && !options.safety) return refuse("update_needed", undefined, undefined, await languageOf(null));

  // The sign-in the app handed over, and only that: whatever cookie came along is not read.
  const signIn = signInFrom(request.headers);
  const found = signIn ? await signedInFrom(new Headers({ cookie: signIn })) : null;
  // A closed account has no login left; should one ever turn up it is nobody. So is a login whose
  // email address is not confirmed, at an address for anyone.
  const person = found && !found.closed && (who !== "anyone" || found.emailVerified) ? found : null;
  // The language to answer in, a refusal too: the asker's own choice, else their phone's (plans/171).
  const language = await languageOf(person);
  // A copy from before a host's own money, in the hands of a host who has another money (plans/182, part 14). Her
  // page and her payments are read only for such a copy: a copy that knows moneys costs what it did. Never at a
  // safety address, as for a copy that is too old.
  const moneysNeeded = !updateNeeded && !options.safety && person !== null && !knowsMoneys(client) && (await hasOtherMoney(person.id));
  if (moneysNeeded && !options.opening) return refuse("update_needed", undefined, undefined, language);
  // A safety address is for someone who is in a call or was a moment ago: ending it, the screen after it, reporting
  // and blocking. A new version of the terms can take effect in the middle of a call, so none of these is refused
  // over terms still to accept: she ends the call, makes her choice, and is asked to accept at the next thing she
  // opens (plans/91). The sign-in, a confirmed email address and whose call it is are checked as always. The report
  // address narrows this itself to a report about a call (src/app/api/app/report/route.ts).
  const refusal = whyNot(options.safety && who === "member" ? "confirmed" : who, person);
  if (refusal) return refuse(refusal, undefined, undefined, language);
  return { client, person, switches: all, updateNeeded: updateNeeded || moneysNeeded, language };
}
