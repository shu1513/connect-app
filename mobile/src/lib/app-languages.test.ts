import { readFileSync } from "node:fs";
import { join } from "node:path";
import { APP_NAME } from "../../../src/lib/home/app-name";
import { LANGUAGES } from "../../../src/lib/home/languages";
import { PHONE_QUESTION_WORDS } from "../../../src/lib/home/phone-question-words";

/**
 * The app's languages in the phone's own settings, and the phone's two questions (plans/171, part 7, piece 7b):
 * mobile/app.config.js adds them to app.json when a build names languages, and adds nothing when it names none.
 */
type Settings = { name: string; plugins: unknown[]; locales?: Record<string, Record<string, string>> };
type WithLanguages = (config: Settings, asked: string[], known?: string[], read?: (language: string) => unknown) => Settings;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const settingsWith = require("../../app.config.js") as ((given: { config: Settings }) => Settings) & { withLanguages: WithLanguages };

const settings = (): Settings => (JSON.parse(readFileSync(join(__dirname, "../../app.json"), "utf8")) as { expo: Settings }).expo;
const optionsOf = (config: Settings, name: string) => config.plugins.flatMap((plugin) => (Array.isArray(plugin) && plugin[0] === name ? [plugin[1] as Record<string, unknown>] : []))[0];
const filled = (sentence: string) => sentence.replaceAll("{app}", APP_NAME);

describe("the app's languages in the phone apps' settings", () => {
  it("adds nothing while a build names no language: app.json to the letter", () => {
    expect(process.env.APP_LANGUAGES ?? "").toBe("");
    const config = settings();
    expect(settingsWith({ config })).toBe(config);
    expect(settingsWith.withLanguages(config, [])).toBe(config);
  });

  it("the two questions in the words list are the ones app.json hands the phone", () => {
    const asked = settings()
      .plugins.flatMap((plugin) => (Array.isArray(plugin) && plugin[1] !== null && typeof plugin[1] === "object" ? Object.entries(plugin[1] as Record<string, unknown>) : []))
      .filter(([key, value]) => /Permission$/.test(key) && typeof value === "string");
    expect(asked.filter(([key]) => key === "cameraPermission").map(([, value]) => value)).toEqual([filled(PHONE_QUESTION_WORDS.camera), filled(PHONE_QUESTION_WORDS.camera)]);
    expect(asked.filter(([key]) => key === "microphonePermission").map(([, value]) => value)).toEqual([filled(PHONE_QUESTION_WORDS.microphone), filled(PHONE_QUESTION_WORDS.microphone)]);
  });

  it("tells the phone the named languages, English first, and keeps every other setting", () => {
    const before = settings();
    const config = settingsWith.withLanguages(settings(), ["de", "ar", "de"], undefined, () => null);
    expect(optionsOf(config, "expo-localization")).toEqual({ ...optionsOf(before, "expo-localization"), supportedLocales: ["en", "de", "ar"] });
    expect(config.plugins.filter((plugin) => !(Array.isArray(plugin) && plugin[0] === "expo-localization"))).toEqual(before.plugins.filter((plugin) => !(Array.isArray(plugin) && plugin[0] === "expo-localization")));
    expect({ ...config, plugins: [] }).toEqual({ ...before, plugins: [] });
    // Nothing is translated: the phone goes on asking in English.
    expect(config.locales).toBeUndefined();
  });

  it("knows each of the 24 languages by its folder of translations, and refuses any other", () => {
    const all = LANGUAGES.map((one) => one.code as string).filter((code) => code !== "en");
    expect(optionsOf(settingsWith.withLanguages(settings(), all), "expo-localization").supportedLocales).toEqual(["en", ...all]);
    expect(() => settingsWith.withLanguages(settings(), ["de", "tlh"])).toThrow("tlh");
    expect(() => settingsWith.withLanguages(settings(), ["en"])).toThrow("en");
  });

  it("hands an iPhone a translated question only while it was made from today's English sentence", () => {
    const read = (language: string) =>
      language === "de"
        ? { camera: [PHONE_QUESTION_WORDS.camera, "{app} nutzt die Kamera."], microphone: ["An older English sentence.", "{app} nutzt das Mikrofon."] }
        : language === "ar"
          ? { camera: [PHONE_QUESTION_WORDS.camera, 7] }
          : null;
    const config = settingsWith.withLanguages(settings(), ["de", "ar", "ja"], undefined, read);
    // Under "ios": Expo hands a line outside it to an Android phone too.
    expect(config.locales).toEqual({ de: { ios: { NSCameraUsageDescription: `${APP_NAME} nutzt die Kamera.` } } });
  });
});
