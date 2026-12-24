/**
 * The two tools of a round of translating (plans/171-the-app-in-your-language.md, "Translation rounds").
 *
 *   npm run words:waiting                 how many sentences wait in each language, by area
 *   npm run words:waiting -- de           the same for one language
 *   npm run words:waiting -- de --json    the waiting sentences themselves, to translate from
 *   npm run words:put -- de round.json    writes a round's translations into src/words/de/
 *
 * A sentence waits when it has no translation, or when its English was changed in the code since
 * the translation was made. Until the round, people who read that language see it in English.
 *
 * `round.json` holds, for each area, each sentence's name with the pair the files keep too:
 * { "<area>": { "<sentence's name>": ["<the English sentence it was translated from>", "<the translation>"] } }.
 * The English sentence is part of it on purpose: if it was changed in the code between handing out
 * and handing in, the translation is of the old sentence and is refused, never filed under the new
 * one. The tool also refuses a translation that is not sound (other blanks, a missing plural form),
 * stops when a file it would write over cannot be read, and takes out of a file whatever sentence is
 * no longer in the code.
 *
 * Needs no database and no running website.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ENGLISH, isLanguage, LANGUAGES, type Language } from "../src/lib/home/languages";
import { faultsOfEnglish, roundInto } from "../src/lib/home/translation-rules";
import { sentencesOf, waitingIn, type Translations } from "../src/lib/home/translated";
import { AREA_NAME, readTranslations, readTranslationsStrictly, WORDS_FOLDER } from "../src/lib/words";
import { AREAS } from "../src/words/areas";

const others = LANGUAGES.map((language) => language.code).filter((code) => code !== ENGLISH);
const areas = Object.entries(AREAS as Record<string, unknown>);

/** A translation file as it is written: one sentence a line, in the order of the English object. */
function fileText(pairs: Array<[name: string, english: string, translation: string]>): string {
  const lines = pairs.map(([name, english, translation]) => `  ${JSON.stringify(name)}: [${JSON.stringify(english)}, ${JSON.stringify(translation)}]`);
  return `{\n${lines.join(",\n")}\n}\n`;
}

function englishFaults(): string[] {
  const wrong: string[] = [];
  for (const [area, english] of areas) {
    if (!AREA_NAME.test(area)) wrong.push(`area "${area}": not a file name (small letters, digits, dashes)`);
    for (const sentence of sentencesOf(english)) for (const fault of faultsOfEnglish(sentence.english)) wrong.push(`${area}, "${sentence.name}": ${fault}`);
  }
  return wrong;
}

function waiting(args: string[]): number {
  const asked = args.find((arg) => !arg.startsWith("--"));
  if (asked !== undefined && (!isLanguage(asked) || asked === ENGLISH)) {
    console.error(`"${asked}" is not one of the languages: ${others.join(", ")}`);
    return 1;
  }
  const languages = asked ? [asked as Language] : others;
  if (args.includes("--json")) {
    if (!asked) {
      console.error("--json needs one language: npm run words:waiting -- de --json");
      return 1;
    }
    const list: Record<string, ReturnType<typeof waitingIn>> = {};
    for (const [area, english] of areas) {
      const waits = waitingIn(english, readTranslations(asked as Language, area));
      if (waits.length > 0) list[area] = waits;
    }
    console.log(JSON.stringify(list, null, 2));
    return 0;
  }
  const all = areas.reduce((sum, [, english]) => sum + sentencesOf(english).length, 0);
  console.log(`${areas.length} areas, ${all} sentences in English.`);
  for (const language of languages) {
    const byArea = areas.map(([area, english]) => [area, waitingIn(english, readTranslations(language, area)).length] as const).filter(([, count]) => count > 0);
    const total = byArea.reduce((sum, [, count]) => sum + count, 0);
    console.log(total === 0 ? `${language}: nothing waits` : `${language}: ${total} wait (${byArea.map(([area, count]) => `${area} ${count}`).join(", ")})`);
  }
  return 0;
}

function put(args: string[]): number {
  const [language, file] = args;
  if (!isLanguage(language) || language === ENGLISH || !file) {
    console.error("npm run words:put -- <language> <round.json>");
    return 1;
  }
  const round = JSON.parse(readFileSync(file, "utf8")) as unknown;
  if (round === null || typeof round !== "object" || Array.isArray(round)) {
    console.error('The round\'s file must hold one object: { "<area>": { "<sentence\'s name>": ["<the English sentence>", "<the translation>"] } }');
    return 1;
  }
  const wrong: string[] = [];
  const toWrite: Array<{ area: string; text: string; written: number; kept: number }> = [];
  for (const area of Object.keys(round)) if (!Object.hasOwn(AREAS, area)) wrong.push(`"${area}" is not an area`);
  for (const [area, english] of areas) {
    let before: Translations;
    try {
      before = readTranslationsStrictly(language, area);
    } catch (error) {
      // Never read as empty: the file would be written over, and every translation in it lost.
      wrong.push(`src/words/${language}/${area}.json cannot be read (${error instanceof Error ? error.message.slice(0, 120) : "unknown error"}); put it right first`);
      continue;
    }
    const worked = roundInto(language, english, before, (round as Record<string, unknown>)[area]);
    wrong.push(...worked.wrong.map((line) => `${area}, ${line}`));
    if (worked.written > 0 || Object.keys(before).length !== worked.pairs.length) toWrite.push({ area, text: fileText(worked.pairs), written: worked.written, kept: worked.pairs.length - worked.written });
  }
  if (wrong.length > 0) {
    console.error(`Nothing was written. ${wrong.length} to put right:\n${wrong.map((line) => `  ${line}`).join("\n")}`);
    return 1;
  }
  mkdirSync(path.join(WORDS_FOLDER, language), { recursive: true });
  for (const { area, text, written, kept } of toWrite) {
    writeFileSync(path.join(WORDS_FOLDER, language, `${area}.json`), text);
    console.log(`src/words/${language}/${area}.json: ${written} written, ${kept} kept`);
  }
  if (toWrite.length === 0) console.log("Nothing to write.");
  return 0;
}

function main(): number {
  const [command, ...args] = process.argv.slice(2);
  const faults = englishFaults();
  if (faults.length > 0) {
    console.error(`English sentences in the code that cannot be translated as they are:\n${faults.map((line) => `  ${line}`).join("\n")}`);
    return 1;
  }
  if (command === "waiting") return waiting(args);
  if (command === "put") return put(args);
  console.error("npm run words:waiting [-- <language> [--json]]   or   npm run words:put -- <language> <round.json>");
  return 1;
}

process.exit(main());
