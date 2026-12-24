import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppLanguageDone, AppLanguages } from "@/lib/app-door/types";
import { isFounderAccount, languagesOffered } from "@/lib/language-kept";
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
  const founder = await isFounderAccount(me.id);
  // While no language is open there is nothing to choose, as on the website (src/app/language/actions.ts): nobody's
  // account is marked as having chosen English, or the day German opens their German phone would stay English.
  const chosen = open.length === 0 && !founder ? undefined : languagesOffered(open, founder).find((one) => one.code === wanted);
  // Not one of ours, or one that is closed: nothing is written.
  if (!chosen) return refuse("not_valid", undefined, undefined, asked.language);
  await db.update(schema.user).set({ language: chosen.code, languageChosen: true }).where(eq(schema.user.id, me.id));
  // In effect from here on: a person's own choice comes first, and it was one they may have.
  return answer({ language: chosen.code } satisfies AppLanguageDone);
}
