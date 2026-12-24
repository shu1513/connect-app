/**
 * The translations the app carries with it (plans/171-the-app-in-your-language/01-the-groundwork.md, piece 1c):
 * for each language, the files of the areas the app says itself (words.ts), read from the website's own folder
 * `src/words`, never copied. The bundler needs each file named outright, so they are listed here;
 * bundled-words.test.ts holds this list against the folder, both ways round, so that a language or an area
 * added there cannot be left out here.
 *
 * A new translation reaches the phones with the next version of the app. Until then a sentence whose English
 * has changed shows in English (a translation is only used for the English sentence it was made from).
 */
import arFrame from "../../../src/words/ar/frame.json";
import arSignIn from "../../../src/words/ar/sign-in.json";
import deApp from "../../../src/words/de/app.json";
import deDoor from "../../../src/words/de/door.json";
import deFrame from "../../../src/words/de/frame.json";
import deOnTheWay from "../../../src/words/de/on-the-way.json";
import deSignIn from "../../../src/words/de/sign-in.json";
import deWelcome from "../../../src/words/de/welcome.json";

/** A file as the bundler hands it over: for each sentence's name, the English it was made from and the translation. */
type Kept = Record<string, string[]>;

export const BUNDLED: Record<string, Record<string, Kept>> = {
  ar: { frame: arFrame, "sign-in": arSignIn },
  de: { app: deApp, door: deDoor, frame: deFrame, "on-the-way": deOnTheWay, "sign-in": deSignIn, welcome: deWelcome },
};
