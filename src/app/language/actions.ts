"use server";

import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { ENGLISH, isLanguage } from "@/lib/home/languages";
import { isFounderAccount, LANGUAGE_COOKIE } from "@/lib/language-kept";
import { safeNext } from "@/lib/safe-next";
import { switches } from "@/lib/safety/switches";
import { getSignedIn } from "@/lib/session";

const ONE_YEAR = 60 * 60 * 24 * 365;

/**
 * A person chooses the language of the site (plans/171-the-app-in-your-language/01-the-groundwork.md, piece 1b).
 *
 * Signed in, the choice is written to the account, and from then on nothing the browser or the phone says
 * changes it. In every case it is kept on this browser too (the cookie `connect-language`), so that the
 * sign-in page is still in it after signing out.
 *
 * Only English and a language the founder has opened can be chosen; a founder's account may choose any, to
 * look at a language before it is opened. Anything else leaves everything as it was.
 */
export async function chooseLanguageAction(formData: FormData) {
  const next = safeNext(formData.get("next"));
  const language = formData.get("language");
  const found = await getSignedIn();
  const person = found && !found.closed ? found : null;
  if (isLanguage(language)) {
    const allowed = language === ENGLISH || (await switches()).openLanguages.includes(language) || (person !== null && (await isFounderAccount(person.id)));
    if (allowed) {
      if (person) await db.update(schema.user).set({ language, languageChosen: true }).where(eq(schema.user.id, person.id));
      (await cookies()).set(LANGUAGE_COOKIE, language, { path: "/", maxAge: ONE_YEAR, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
    }
  }
  redirect(next);
}
