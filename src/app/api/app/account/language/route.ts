import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppLanguageDone, AppLanguages } from "@/lib/app-door/types";
import { tagsOf } from "@/lib/home/languages";
import { isFounderAccount, languageOfAsker, languagesOffered } from "@/lib/language-kept";
import { LANGUAGE_HEADER } from "@/lib/app-door/rules";
import { words } from "@/words/areas";

/**
 * The phone app's "Language" screen (plans/171-the-app-in-your-language.md, piece 1c), behind the row of that
 * name on its Account screen: the languages a person can choose from, and choosing one. The same rule as the
 * website's page (src/app/language): English and what the founder has opened; a founder's own account is also
 * offered the closed ones, to look at a language before opening it.
 *
 * A choice is kept on the account, as the website keeps it, so it holds on every phone and in every browser the
 * person signs in on. The phone keeps nothing: the opening answer says the language in effect each time.
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const offered = languagesOffered(asked.switches.openLanguages, await isFounderAccount(asked.person!.id));
  const body: AppLanguages = { title: words(asked.language, "account").languageTitle, languages: offered.map(({ code, name }) => ({ code, name, chosen: code === asked.language })) };
  return answer(body);
}

export async function POST(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const sent: unknown = await request.json().catch(() => null);
  const wanted = sent !== null && typeof sent === "object" && "language" in sent ? sent.language : null;
  const open = asked.switches.openLanguages;
  const chosen = languagesOffered(open, await isFounderAccount(me.id)).find((one) => one.code === wanted);
  // Not one of ours, or one that is closed: nothing is written.
  if (!chosen) return refuse("not_valid", undefined, undefined, asked.language);
  await db.update(schema.user).set({ language: chosen.code, languageChosen: true }).where(eq(schema.user.id, me.id));
  // What is in effect from here on, worked out as the next request's will be.
  const language = await languageOfAsker({ person: { id: me.id, kept: { language: chosen.code, languageChosen: true } }, tags: tagsOf(request.headers.get(LANGUAGE_HEADER)), open });
  return answer({ language } satisfies AppLanguageDone);
}
