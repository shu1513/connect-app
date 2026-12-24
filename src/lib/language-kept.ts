/**
 * A person's language as their account keeps it (plans/171-the-app-in-your-language.md): how it
 * gets there, and what it means for something written to them.
 *
 * The account learns its language at the moments the sign-in kit writes anyway: when the account
 * is made, at each sign-in, and each time a sign-in is extended (src/lib/auth.ts). Never while a
 * page is drawn: the reading of who is signed in writes nothing, on purpose (src/lib/session.ts).
 *
 * A language the person chose themselves is never written over by what a phone or browser says.
 *
 * Plain server code with nothing of the website's pages in it: the sign-in kit and the always-on
 * helper read it too.
 */
import { and, eq, isNull, ne, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { LANGUAGE_HEADER } from "./app-door/rules";
import { ENGLISH, isLanguage, languageInEffect, languageOf, tagsOf, type Language } from "./home/languages";

/** Where a browser keeps the language someone picked with the small link while signed out. */
export const LANGUAGE_COOKIE = "connect-language";

/** The cookie's value out of a request's own "cookie" header, or null. */
function cookieOf(requestHeaders: Headers): string | null {
  for (const piece of (requestHeaders.get("cookie") ?? "").split(";")) {
    const [name, ...value] = piece.trim().split("=");
    if (name === LANGUAGE_COOKIE) return value.join("=");
  }
  return null;
}

/**
 * What a request says about its sender's language.
 *
 *   - `picked`: the language in the browser's cookie, which only the small link writes: their own choice.
 *   - `detected`: the first language of their phone or browser that is one of ours, open or not. The
 *     phone app says it in its own mark; a browser in "Accept-Language". Null when the request says
 *     nothing we know, as a copy of the app from before this plan does on Android.
 */
export function languageToldBy(requestHeaders: Headers): { picked: Language | null; detected: Language | null } {
  const cookie = cookieOf(requestHeaders);
  const tags = tagsOf(requestHeaders.get(LANGUAGE_HEADER) ?? requestHeaders.get("accept-language"));
  return { picked: isLanguage(cookie) ? cookie : null, detected: tags.map(languageOf).find((language) => language !== null) ?? null };
}

type Told = ReturnType<typeof languageToldBy>;

/**
 * Brings an account's language up to date from what a request said (`languageToldBy`). One small
 * write, and only when something differs; an account whose owner chose a language is left alone.
 * A choice made while signed out (the cookie) becomes the account's own choice.
 */
export async function learnLanguage(userId: string, told: Told, writer: Pick<typeof db, "update"> = db): Promise<void> {
  const notChosen = and(eq(schema.user.id, userId), eq(schema.user.languageChosen, false));
  if (told.picked) {
    await writer.update(schema.user).set({ language: told.picked, languageChosen: true }).where(notChosen);
    return;
  }
  if (!told.detected) return;
  await writer
    .update(schema.user)
    .set({ language: told.detected })
    .where(and(notChosen, or(isNull(schema.user.language), ne(schema.user.language, told.detected))));
}

/** The quiet write gives up after this long when another step holds the person's row, as the "last active" date beside it does. */
const QUIET_WAITS_MS = 2_000;

/**
 * The same, for the sign-in kit's own steps, from the request that made the account, signed in to
 * it, or extended its sign-in. A side note to what the person came to do: it never fails a sign-up
 * or a sign-in, never keeps one waiting for long, and says in the log when it could not write.
 */
export async function learnLanguageQuietly(userId: string, requestHeaders: Headers | null | undefined): Promise<void> {
  if (!requestHeaders) return;
  const told = languageToldBy(requestHeaders);
  if (!told.picked && !told.detected) return;
  try {
    await db.transaction(async (tx) => {
      await tx.execute(sql.raw(`set local lock_timeout = ${QUIET_WAITS_MS}`));
      await learnLanguage(userId, told, tx);
    });
  } catch (error) {
    console.error(`[language] could not write the language for ${userId}`, error instanceof Error ? error.message.slice(0, 200) : "unknown error");
  }
}

/** A founder's account may look at a language that is still closed, by choosing it. */
export async function isFounderAccount(userId: string): Promise<boolean> {
  const [found] = await db.select({ userId: schema.admins.userId }).from(schema.admins).where(eq(schema.admins.userId, userId));
  return Boolean(found);
}

/**
 * The language to write to somebody in when they are not the one asking: an email, a
 * notification on their phone. Their account's language while the founder has it open; English
 * when the account has none yet, or it is closed.
 */
export function languageToWriteIn(kept: { language: string | null } | null | undefined, open: readonly string[]): Language {
  return languageInEffect({ chosen: kept?.language ?? null, tags: [], open });
}

/**
 * The language in effect for a signed-in person's own request, from what their account keeps and
 * what the request's phone or browser says. `open` is the founder's list as read for this request.
 */
export async function languageOfAsker(asked: { person: { id: string; kept: { language: string | null; languageChosen: boolean } } | null; tags: readonly string[]; open: readonly string[] }): Promise<Language> {
  const own = asked.person?.kept.languageChosen ? asked.person.kept.language : null;
  // Only a choice that is closed needs the second look: whether the account is a founder's.
  const closed = isLanguage(own) && own !== ENGLISH && !asked.open.includes(own);
  const founder = closed && asked.person ? await isFounderAccount(asked.person.id) : false;
  return languageInEffect({ chosen: own, tags: asked.tags, open: asked.open, founder });
}
