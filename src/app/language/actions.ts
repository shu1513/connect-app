"use server";

import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { ENGLISH, isLanguage } from "@/lib/home/languages";
import { isFounderAccount, LANGUAGE_COOKIE, LANGUAGE_LOOK_COOKIE } from "@/lib/language-kept";
import { safeNext } from "@/lib/safe-next";
import { switches } from "@/lib/safety/switches";
import { getSignedIn } from "@/lib/session";

const ONE_YEAR = 60 * 60 * 24 * 365;
const KEPT = { path: "/", maxAge: ONE_YEAR, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" } as const;

/**
 * A person chooses the language of the site (plans/171-the-app-in-your-language/01-the-groundwork.md, piece 1b).
 *
 * Signed in, the choice is written to the account, and from then on nothing the browser or the phone says
 * changes it. In every case it is kept on this browser too (the cookie `connect-language`), so that the
 * sign-in page is still in it after signing out.
 *
 * English and a language the founder has opened can be chosen, and only while at least one language is open:
 * before that there is nothing to choose, nothing is written, and nobody's account is marked as having chosen
 * English. A founder's account may choose any language at any time, to look at it before it is opened; a
 * language that is not open is kept on the browser in a cookie of its own (`LANGUAGE_LOOK_COOKIE`), and
 * choosing English ends that look for anyone. Anything else leaves everything as it was.
 */
export async function chooseLanguageAction(formData: FormData) {
  const next = safeNext(formData.get("next"));
  const language = formData.get("language");
  if (!isLanguage(language)) redirect(next);
  const found = await getSignedIn();
  const person = found && !found.closed ? found : null;
  const open = (await switches()).openLanguages;
  const founder = person !== null && (await isFounderAccount(person.id));
  const kept = await cookies();
  // A look at a closed language is ended by choosing English, whoever is looking and whatever is open.
  if (language === ENGLISH) kept.delete(LANGUAGE_LOOK_COOKIE);
  if (open.length === 0 && !founder) redirect(next);
  const isOpen = language === ENGLISH || open.includes(language);
  if (!isOpen && !founder) redirect(next);
  if (person) await db.update(schema.user).set({ language, languageChosen: true }).where(eq(schema.user.id, person.id));
  if (isOpen) {
    kept.set(LANGUAGE_COOKIE, language, KEPT);
    kept.delete(LANGUAGE_LOOK_COOKIE);
  } else kept.set(LANGUAGE_LOOK_COOKIE, language, KEPT);
  redirect(next);
}
