/**
 * A person's language as their account keeps it (plans/171-the-app-in-your-language.md): how it
 * gets there, and what it means for something written to them.
 *
 * The account learns its language at the moments the sign-in kit writes anyway: when the account
 * is made, at each sign-in, and each time a sign-in is extended (src/lib/auth.ts). Never while a
 * page is drawn: the reading of who is signed in writes nothing, on purpose (src/lib/session.ts).
 * And never from a sign-in that is not finished: see `Moment`.
 *
 * A language the person chose themselves is never written over by what a phone or browser says.
 *
 * Plain server code with nothing of the website's pages in it: the sign-in kit and the always-on
 * helper read it too.
 */
import { and, eq, isNull, ne, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { APP_HEADER, LANGUAGE_HEADER } from "./app-door/rules";
import { errorSummary } from "./email";
import { ENGLISH, isLanguage, languageInEffect, languageOf, LANGUAGES, tagsOf, type Language } from "./home/languages";
import { switches } from "./safety/switches";

/** Where a browser keeps the language someone picked with the small link while signed out. */
export const LANGUAGE_COOKIE = "connect-language";
/**
 * A founder's look at a language that is not open yet, signed out (the sign-up and sign-in pages send a
 * signed-in person away, so they cannot be looked at any other way). A cookie of its own, so that a language
 * the founder closes again is closed at once for everybody who had chosen it: their choice is in the cookie
 * above, which counts only while its language is open. Only a founder's account gets this one written.
 * (Someone who writes it by hand sees an unfinished translation in their own browser, and nothing else.)
 */
export const LANGUAGE_LOOK_COOKIE = "connect-language-look";

/** The cookie's value out of a request's own "cookie" header, or null. */
function cookieOf(requestHeaders: Headers): string | null {
  for (const piece of (requestHeaders.get("cookie") ?? "").split(";")) {
    const [name, ...value] = piece.trim().split("=");
    if (name === LANGUAGE_COOKIE) return value.join("=");
  }
  return null;
}

/** A request of the phone app's: to one of its own addresses, or to the sign-in kit (which the app marks "expo-origin"). */
const fromTheApp = (requestHeaders: Headers) => requestHeaders.has(APP_HEADER) || requestHeaders.has("expo-origin");

/**
 * What a request says about its sender's language.
 *
 *   - `picked`: the language in the browser's cookie, which only the small link writes: their own choice.
 *   - `detected`: the first language of their phone or browser that is one of ours, open or not.
 *
 * A browser says its languages in "Accept-Language". The phone app says them in a mark of its own,
 * and nothing else of an app's request is read: a copy of the app from before this plan sends no
 * such mark, and so says nothing at all, even where its phone adds an "Accept-Language" by itself.
 * It goes on in English and leaves the account's language as it is.
 */
export function languageToldBy(requestHeaders: Headers): { picked: Language | null; detected: Language | null; /** Everything the phone or browser said, in its order: a page takes the first that is OPEN. */ tags: string[] } {
  const app = fromTheApp(requestHeaders);
  const cookie = app ? null : cookieOf(requestHeaders);
  const tags = tagsOf(requestHeaders.get(app ? LANGUAGE_HEADER : "accept-language"));
  return { picked: isLanguage(cookie) ? cookie : null, detected: tags.map(languageOf).find((language) => language !== null) ?? null, tags };
}

/**
 * When the account is learning:
 *
 *   - "made": the account was just made. Only what the phone or browser says is kept. The cookie's
 *     choice is not taken yet: whoever filled in the form has not shown that the address is theirs.
 *   - "signed in": a sign-in was just made. A choice made while signed out becomes the account's own.
 *     `secondStepOpen`: the sign-in was made by a password alone (the sign-in kit's own
 *     "/sign-in/…" addresses), and an account with a second step has not been signed in to yet:
 *     the kit makes the sign-in, then takes it away again and asks for the code. Such an account
 *     learns nothing here; it learns from the sign-in that the code makes. A sign-in that came
 *     back from Google or Facebook, or from an emailed link, is finished.
 *   - "still here": a sign-in was extended. Only what the phone or browser says is kept: this
 *     can happen on the way to another account's sign-in, in the same browser.
 */
export type Moment = { at: "made" | "still here" } | { at: "signed in"; secondStepOpen: boolean };

type Told = Pick<ReturnType<typeof languageToldBy>, "picked" | "detected">;

const EVERY: readonly string[] = LANGUAGES.map((language) => language.code);

/**
 * Brings an account's language up to date from what a request said (`languageToldBy`). One small
 * write, and only when something differs; an account whose owner chose a language is left alone.
 */
export async function learnLanguage(userId: string, told: Told, moment: Moment, writer: Pick<typeof db, "update"> = db): Promise<void> {
  const mine = and(eq(schema.user.id, userId), eq(schema.user.languageChosen, false), moment.at === "signed in" && moment.secondStepOpen ? eq(schema.user.twoFactorEnabled, false) : undefined);
  if (told.picked && moment.at === "signed in") {
    await writer.update(schema.user).set({ language: told.picked, languageChosen: true }).where(mine);
    return;
  }
  if (!told.detected) return;
  await writer
    .update(schema.user)
    .set({ language: told.detected })
    .where(and(mine, or(isNull(schema.user.language), ne(schema.user.language, told.detected))));
}

/** The quiet write gives up after this long when another step holds the person's row, as the "last active" date beside it does. */
const QUIET_WAITS_MS = 2_000;

/**
 * The same, for the sign-in kit's own steps, from the request that made the account, signed in to
 * it, or extended its sign-in. A side note to what the person came to do: the sign-in kit starts it
 * and does not wait for it, so it never fails a sign-up or a sign-in and never makes one slower. It
 * says in the log when it could not write.
 */
export async function learnLanguageQuietly(userId: string, requestHeaders: Headers | null | undefined, moment: Moment): Promise<void> {
  if (!requestHeaders) return;
  const told = languageToldBy(requestHeaders);
  if (!told.detected && !(told.picked && moment.at === "signed in")) return;
  try {
    await db.transaction(async (tx) => {
      await tx.execute(sql.raw(`set local lock_timeout = ${QUIET_WAITS_MS}`));
      await learnLanguage(userId, told, moment, tx);
    });
  } catch (error) {
    // The error itself is not written out: a database error quotes the query and its values.
    console.error(`[language] could not write the language for ${userId} (${errorSummary(error)})`);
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
 * The language to write an email in that goes to an account's own address, whoever caused it (a stranger can
 * ask for "reset your password" for any address): the account's language while it is open, English otherwise.
 * An email is never kept from going out by this: when it cannot be worked out, English.
 */
export async function languageOfAccount(userId: string): Promise<Language> {
  try {
    const [kept] = await db.select({ language: schema.user.language }).from(schema.user).where(eq(schema.user.id, userId));
    if (!isLanguage(kept?.language) || kept.language === ENGLISH) return ENGLISH;
    return languageToWriteIn(kept, (await switches()).openLanguages);
  } catch (error) {
    console.error(`[language] an account's language could not be read; English (${errorSummary(error)})`);
    return ENGLISH;
  }
}

/**
 * The language of "confirm your email address": that of the sign-up that caused it, which is the page the
 * person was reading (their choice on this browser, else what the browser or the phone says). The account
 * itself has no language yet at that moment. A request that says nothing gets the account's.
 */
export async function languageOfSignUp(requestHeaders: Headers | null | undefined, userId: string): Promise<Language> {
  try {
    const told = requestHeaders ? languageToldBy(requestHeaders) : null;
    if (!told || (told.picked === null && told.detected === null)) return await languageOfAccount(userId);
    // By the page's own rule: the choice on this browser, else the first language of the browser that is open.
    // (Someone who would read English with every language open is the usual case: the founder's list is not read.)
    const asked = { chosen: told.picked, tags: told.tags };
    if (languageInEffect({ ...asked, open: EVERY }) === ENGLISH) return ENGLISH;
    return languageInEffect({ ...asked, open: (await switches()).openLanguages });
  } catch (error) {
    console.error(`[language] a sign-up's language could not be worked out; English (${errorSummary(error)})`);
    return ENGLISH;
  }
}

/**
 * The language in effect for a signed-in person's own request, from what their account keeps and
 * what the request's phone or browser says. `open` is the founder's list as read for this request.
 */
/**
 * The languages a person can choose from, each with its own name: English, and what the founder has opened.
 * A founder's own account is offered the closed ones too, to look at a language before opening it.
 */
export function languagesOffered(open: readonly string[], founder: boolean): Array<{ code: Language; name: string }> {
  return LANGUAGES.filter((language) => language.code === ENGLISH || founder || open.includes(language.code)).map(({ code, name }) => ({ code, name }));
}

export async function languageOfAsker(asked: { person: { id: string; kept: { language: string | null; languageChosen: boolean } } | null; tags: readonly string[]; open: readonly string[] }): Promise<Language> {
  const own = asked.person?.kept.languageChosen ? asked.person.kept.language : null;
  // Only a choice that is closed needs the second look: whether the account is a founder's.
  const closed = isLanguage(own) && own !== ENGLISH && !asked.open.includes(own);
  const founder = closed && asked.person ? await isFounderAccount(asked.person.id) : false;
  return languageInEffect({ chosen: own, tags: asked.tags, open: asked.open, founder });
}
