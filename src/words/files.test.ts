/**
 * The check of every translation file (plans/171-the-app-in-your-language.md).
 *
 * It reads the files as they lie in src/words and judges each translation against the English
 * sentence it was made from, which the file keeps beside it. It does not look at today's English:
 * a sentence that was changed in the code since, or taken out of it, is waiting for the next round
 * of translating (`npm run words:waiting`), and that must never fail a change of English words.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ENGLISH, isLanguage, type Language } from "@/lib/home/languages";
import { faultsOf } from "@/lib/home/translation-rules";
import { AREA_NAME, WORDS_FOLDER } from "@/lib/words";

const folders = readdirSync(WORDS_FOLDER, { withFileTypes: true }).filter((entry) => entry.isDirectory());

describe("the translation files", () => {
  it("each folder is one of our languages, and none is English", () => {
    expect(folders.map((folder) => folder.name).filter((name) => !isLanguage(name) || name === ENGLISH)).toEqual([]);
  });

  it("each file is an area, and holds for each name the English it was made from and a sound translation", () => {
    const wrong: string[] = [];
    for (const folder of folders) {
      const language = folder.name as Language;
      for (const file of readdirSync(path.join(WORDS_FOLDER, language))) {
        const where = `src/words/${language}/${file}`;
        if (!file.endsWith(".json") || !AREA_NAME.test(file.slice(0, -".json".length))) {
          wrong.push(`${where}: not an area's file`);
          continue;
        }
        let read: unknown;
        try {
          read = JSON.parse(readFileSync(path.join(WORDS_FOLDER, language, file), "utf8"));
        } catch {
          wrong.push(`${where}: cannot be read`);
          continue;
        }
        if (read === null || typeof read !== "object" || Array.isArray(read)) {
          wrong.push(`${where}: must hold one object`);
          continue;
        }
        for (const [name, pair] of Object.entries(read)) {
          if (!Array.isArray(pair) || pair.length !== 2 || typeof pair[0] !== "string" || typeof pair[1] !== "string") {
            wrong.push(`${where}, "${name}": must be [the English sentence, the translation]`);
            continue;
          }
          for (const fault of faultsOf(language, pair[0], pair[1])) wrong.push(`${where}, "${name}": ${fault}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });
});
