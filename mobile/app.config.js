/**
 * The phone apps' settings, with the app's languages (plans/171-the-app-in-your-language/07-the-walk-then-opening.md,
 * piece 7b). The settings themselves stay in app.json; this file only adds to them when a build names languages:
 *
 *   APP_LANGUAGES=de,ja,ar npx expo prebuild …
 *
 * With no list (today): app.json to the letter. With a list:
 *   - the phone's own settings list the app's languages (English and the named ones), and a choice made there
 *     reaches the app as the phone's language;
 *   - an iPhone asks its two questions (camera, microphone) in a language whose translation exists in
 *     src/words/<language>/phone-questions.json. Where there is none yet, the phone asks in English. (Android
 *     asks in its own words and gets none of ours.)
 *
 * The list is the founder's: a language belongs in it once he has opened it (the ticks on his admin page). A copy
 * of the app carries its list for good, so it is named when the version is built, not before.
 */
/* global __dirname */
const fs = require("node:fs");
const path = require("node:path");

const WORDS = path.join(__dirname, "..", "src", "words");
const LOCALIZATION = "expo-localization";
const QUESTIONS = { camera: "NSCameraUsageDescription", microphone: "NSMicrophoneUsageDescription" };

/** The languages the app has: each is a folder of translation files. */
const knownLanguages = () => fs.readdirSync(WORDS, { withFileTypes: true }).filter((one) => one.isDirectory()).map((one) => one.name);

/** A language's translation file of the two questions, or null: `{ camera: [english, translation], … }`. */
function readQuestions(language) {
  try {
    return JSON.parse(fs.readFileSync(path.join(WORDS, language, "phone-questions.json"), "utf8"));
  } catch {
    return null;
  }
}

/** The two English questions as app.json hands them to the phone, with the app's name in them. */
function englishQuestions(config) {
  const entry = (config.plugins ?? []).find((plugin) => Array.isArray(plugin) && plugin[0] === "@config-plugins/react-native-webrtc");
  const { cameraPermission: camera, microphonePermission: microphone } = (entry && entry[1]) || {};
  if (typeof camera !== "string" || typeof microphone !== "string") throw new Error("app.json no longer holds the camera and microphone sentences where app.config.js reads them.");
  return { camera, microphone };
}

/**
 * `config` with the languages added. `known`: the app's languages. `read`: a language's translations of the two
 * questions. A translation counts only while it was made from today's English sentence, as everywhere in the app.
 */
function withLanguages(config, asked, known, read = readQuestions) {
  // Before anything is read: a build with no list must not depend on the folder of translations.
  if (asked.length === 0) return config;
  const has = known ?? knownLanguages();
  const unknown = asked.filter((language) => !has.includes(language));
  if (unknown.length > 0) throw new Error(`APP_LANGUAGES names a language the app does not have: ${unknown.join(", ")}.`);
  const languages = [...new Set(asked)];
  const english = englishQuestions(config);
  const inEnglish = (sentence) => sentence.replaceAll("{app}", config.name);
  const locales = {};
  for (const language of languages) {
    const translated = read(language);
    const strings = {};
    for (const [key, name] of Object.entries(QUESTIONS)) {
      const pair = translated?.[key];
      if (Array.isArray(pair) && typeof pair[0] === "string" && typeof pair[1] === "string" && inEnglish(pair[0]) === english[key]) strings[name] = inEnglish(pair[1]);
    }
    if (Object.keys(strings).length > 0) locales[language] = { ios: strings };
  }
  const supportedLocales = ["en", ...languages];
  let named = false;
  const plugins = (config.plugins ?? []).map((plugin) => {
    const [name, options] = Array.isArray(plugin) ? plugin : [plugin, undefined];
    if (name !== LOCALIZATION) return plugin;
    named = true;
    return [name, { ...(options ?? {}), supportedLocales }];
  });
  if (!named) plugins.push([LOCALIZATION, { supportedLocales }]);
  return { ...config, plugins, ...(Object.keys(locales).length > 0 ? { locales: { ...(config.locales ?? {}), ...locales } } : {}) };
}

const askedNow = () =>
  (process.env.APP_LANGUAGES ?? "")
    .split(",")
    .map((one) => one.trim())
    .filter(Boolean);

module.exports = ({ config }) => withLanguages(config, askedNow());
module.exports.withLanguages = withLanguages;
