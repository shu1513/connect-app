/**
 * The app's bundler settings. One thing only: besides its own folder, the app reads a few folders of
 * the website as they are, never copied (plans/45-phone-apps/04-the-home-page.md, decision 3):
 * the plain rules of the home page and its calendar (`src/lib/home`: which day a moment falls on,
 * how calls are laid out), the shapes of the server's answers (`src/lib/app-door/types.ts`), and
 * the rule and the sentences of the connection check (`src/lib/connection/answer.ts` and
 * `words.ts`; plans/45-phone-apps/09c-the-connection-check.md, decision 2).
 * All are plain files that need nothing a phone lacks.
 *
 * And a fourth since plan 171: the translations (`src/words`), of which the app carries the files of the
 * areas it says itself (src/lib/bundled-words.ts). They are plain data, read as they are.
 */
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
config.watchFolders = [...(config.watchFolders ?? []), path.resolve(__dirname, "../src/lib/home"), path.resolve(__dirname, "../src/lib/app-door"), path.resolve(__dirname, "../src/lib/connection"), path.resolve(__dirname, "../src/words")];

// Those files live outside this folder; whatever the bundler adds to them (its own small helpers) is found among the app's libraries.
config.resolver.nodeModulesPaths = [...(config.resolver.nodeModulesPaths ?? []), path.resolve(__dirname, "node_modules")];

module.exports = config;
