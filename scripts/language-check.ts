/**
 * Testing tool: the groundwork of "the app in your language" (plans/171-the-app-in-your-language/01-the-groundwork.md,
 * piece 1a), against the local database. It makes its own people and sign-in records, touches no
 * others, needs neither Stripe nor the running app, and removes what it made. The founder's list of
 * open languages is put back as it was.
 *
 * Usage: npx tsx scripts/language-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";

const RUN = randomUUID().slice(0, 8);

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${String(detail)})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const { learnLanguage, learnLanguageQuietly, languageToldBy, languageToWriteIn, languageOfAsker, LANGUAGE_COOKIE } = await import("../src/lib/language-kept");
  const { LANGUAGE_HEADER } = await import("../src/lib/app-door/rules");
  const { switches, setSwitches } = await import("../src/lib/safety/switches");
  const { auth } = await import("../src/lib/auth");

  const ids: string[] = [];
  async function person(kind: string): Promise<string> {
    const id = `lang-${RUN}-${kind}`;
    const stamp = new Date();
    await db.insert(schema.user).values({ id, name: `Language ${kind}`, email: `language-${RUN}-${kind}@example.test`, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: "check", timeZone: "America/New_York" });
    ids.push(id);
    return id;
  }
  const keptOf = async (id: string) => {
    const [row] = await db.select({ language: schema.user.language, chosen: schema.user.languageChosen }).from(schema.user).where(eq(schema.user.id, id));
    return `${row.language} ${row.chosen}`;
  };
  const browser = (language: string, cookie?: string) => languageToldBy(new Headers({ "accept-language": language, ...(cookie ? { cookie: `${LANGUAGE_COOKIE}=${cookie}` } : {}) }));
  const [before] = await db.select({ open: schema.siteSwitches.openLanguages }).from(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));

  try {
    console.log("\n1. A new account");
    const maria = await person("maria");
    check("is born with no language, and none chosen", (await keptOf(maria)) === "null false");

    console.log("\n2. The account learns the language of the phone or browser");
    {
      await learnLanguage(maria, browser("de-CH,de;q=0.9,en;q=0.8"));
      check("a German browser: German, not chosen", (await keptOf(maria)) === "de false", await keptOf(maria));
      await learnLanguage(maria, browser("ja"));
      check("another device later: it follows", (await keptOf(maria)) === "ja false", await keptOf(maria));
      await learnLanguage(maria, browser("tlh"));
      check("a language that is not one of ours changes nothing", (await keptOf(maria)) === "ja false", await keptOf(maria));
      await learnLanguage(maria, languageToldBy(new Headers({ [LANGUAGE_HEADER]: "pt-PT,en", "accept-language": "de" })));
      check("the phone app's own mark is read before a browser's", (await keptOf(maria)) === "pt-PT false", await keptOf(maria));
    }

    console.log("\n3. A language the person chose is never written over");
    {
      const tom = await person("tom");
      await learnLanguage(tom, browser("de", "fr"));
      check("a choice made while signed out (the cookie) becomes the account's own", (await keptOf(tom)) === "fr true", await keptOf(tom));
      await learnLanguage(tom, browser("ja"));
      await learnLanguage(tom, browser("ja", "ko"));
      check("after that neither a device nor another cookie moves it", (await keptOf(tom)) === "fr true", await keptOf(tom));
    }

    console.log("\n4. Signing in, and using a sign-in again");
    {
      const nora = await person("nora");
      const context = await auth.$context;
      const session = await context.internalAdapter.createSession(nora);
      check("a sign-in with no request behind it writes nothing, and works", Boolean(session?.token) && (await keptOf(nora)) === "null false", await keptOf(nora));
      await learnLanguageQuietly(nora, new Headers({ "accept-language": "sv-SE" }));
      check("the quiet write, as the sign-in kit calls it, writes", (await keptOf(nora)) === "sv false", await keptOf(nora));
      const began = Date.now();
      await db.transaction(async (tx) => {
        await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, nora)).for("update");
        await learnLanguageQuietly(nora, new Headers({ "accept-language": "da" }));
      });
      const took = Date.now() - began;
      check("a row that someone else holds: it gives up after about two seconds and stops nothing", took >= 1_500 && took < 6_000 && (await keptOf(nora)) === "sv false", `${took} ms`);
    }

    console.log("\n5. The founder's list of open languages");
    {
      await setSwitches({ openLanguages: [] });
      check("starts empty: nothing is open", (await switches()).openLanguages.length === 0);
      await setSwitches({ openLanguages: ["de", "ja", "de", "en", "klingon" as never] });
      const open = (await switches()).openLanguages;
      check("keeps our codes once each, and never English or anything unknown", open.join(",") === "de,ja", open.join(","));
      await setSwitches({ tipsOff: (await switches()).tipsOff });
      check("saving another switch leaves the list alone", (await switches()).openLanguages.join(",") === "de,ja");

      check("an email to a person goes in their language while it is open", languageToWriteIn({ language: "de" }, open) === "de" && languageToWriteIn({ language: "pt-PT" }, open) === "en");
      const chosen = (id: string, language: string) => ({ id, kept: { language, languageChosen: true } });
      check("a closed language someone chose is English for them", (await languageOfAsker({ person: chosen(maria, "ar"), tags: ["ja"], open })) === "ja");
      await db.insert(schema.admins).values({ userId: maria });
      check("and is shown to a founder's account that chose it", (await languageOfAsker({ person: chosen(maria, "ar"), tags: ["ja"], open })) === "ar");
      await db.delete(schema.admins).where(eq(schema.admins.userId, maria));
    }
  } finally {
    if (before) await db.update(schema.siteSwitches).set({ openLanguages: before.open }).where(eq(schema.siteSwitches.id, 1));
    else await db.delete(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
    if (ids.length > 0) {
      await db.delete(schema.admins).where(inArray(schema.admins.userId, ids));
      await db.delete(schema.session).where(inArray(schema.session.userId, ids));
      await db.delete(schema.user).where(inArray(schema.user.id, ids));
    }
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
