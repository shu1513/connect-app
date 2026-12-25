/**
 * The translations the app carries with it (plans/171-the-app-in-your-language/01-the-groundwork.md, piece 1c):
 * for each language, the files of the areas the app says itself (words.ts), read from the website's own folder
 * `src/words`, never copied. The bundler needs each file named outright, so they are listed here;
 * words.test.ts holds this list against the folder, both ways round, so that a language or an area
 * added there cannot be left out here.
 *
 * A new translation reaches the phones with the next version of the app. Until then a sentence whose English
 * has changed shows in English (a translation is only used for the English sentence it was made from).
 */
import arApp from "../../../src/words/ar/app.json";
import arDoor from "../../../src/words/ar/door.json";
import arFrame from "../../../src/words/ar/frame.json";
import arLengths from "../../../src/words/ar/lengths.json";
import arOnTheWay from "../../../src/words/ar/on-the-way.json";
import arSignIn from "../../../src/words/ar/sign-in.json";
import arWelcome from "../../../src/words/ar/welcome.json";
import csApp from "../../../src/words/cs/app.json";
import csDoor from "../../../src/words/cs/door.json";
import csFrame from "../../../src/words/cs/frame.json";
import csLengths from "../../../src/words/cs/lengths.json";
import csOnTheWay from "../../../src/words/cs/on-the-way.json";
import csSignIn from "../../../src/words/cs/sign-in.json";
import csWelcome from "../../../src/words/cs/welcome.json";
import daApp from "../../../src/words/da/app.json";
import daDoor from "../../../src/words/da/door.json";
import daFrame from "../../../src/words/da/frame.json";
import daLengths from "../../../src/words/da/lengths.json";
import daOnTheWay from "../../../src/words/da/on-the-way.json";
import daSignIn from "../../../src/words/da/sign-in.json";
import daWelcome from "../../../src/words/da/welcome.json";
import deApp from "../../../src/words/de/app.json";
import deDoor from "../../../src/words/de/door.json";
import deFrame from "../../../src/words/de/frame.json";
import deLengths from "../../../src/words/de/lengths.json";
import deOnTheWay from "../../../src/words/de/on-the-way.json";
import deSignIn from "../../../src/words/de/sign-in.json";
import deWelcome from "../../../src/words/de/welcome.json";
import elApp from "../../../src/words/el/app.json";
import elDoor from "../../../src/words/el/door.json";
import elFrame from "../../../src/words/el/frame.json";
import elLengths from "../../../src/words/el/lengths.json";
import elOnTheWay from "../../../src/words/el/on-the-way.json";
import elSignIn from "../../../src/words/el/sign-in.json";
import elWelcome from "../../../src/words/el/welcome.json";
import esApp from "../../../src/words/es/app.json";
import esDoor from "../../../src/words/es/door.json";
import esFrame from "../../../src/words/es/frame.json";
import esLengths from "../../../src/words/es/lengths.json";
import esOnTheWay from "../../../src/words/es/on-the-way.json";
import esSignIn from "../../../src/words/es/sign-in.json";
import esWelcome from "../../../src/words/es/welcome.json";
import fiApp from "../../../src/words/fi/app.json";
import fiDoor from "../../../src/words/fi/door.json";
import fiFrame from "../../../src/words/fi/frame.json";
import fiLengths from "../../../src/words/fi/lengths.json";
import fiOnTheWay from "../../../src/words/fi/on-the-way.json";
import fiSignIn from "../../../src/words/fi/sign-in.json";
import fiWelcome from "../../../src/words/fi/welcome.json";
import frApp from "../../../src/words/fr/app.json";
import frDoor from "../../../src/words/fr/door.json";
import frFrame from "../../../src/words/fr/frame.json";
import frLengths from "../../../src/words/fr/lengths.json";
import frOnTheWay from "../../../src/words/fr/on-the-way.json";
import frSignIn from "../../../src/words/fr/sign-in.json";
import frWelcome from "../../../src/words/fr/welcome.json";
import hiApp from "../../../src/words/hi/app.json";
import hiDoor from "../../../src/words/hi/door.json";
import hiFrame from "../../../src/words/hi/frame.json";
import hiLengths from "../../../src/words/hi/lengths.json";
import hiOnTheWay from "../../../src/words/hi/on-the-way.json";
import hiSignIn from "../../../src/words/hi/sign-in.json";
import hiWelcome from "../../../src/words/hi/welcome.json";
import huApp from "../../../src/words/hu/app.json";
import huDoor from "../../../src/words/hu/door.json";
import huFrame from "../../../src/words/hu/frame.json";
import huLengths from "../../../src/words/hu/lengths.json";
import huOnTheWay from "../../../src/words/hu/on-the-way.json";
import huSignIn from "../../../src/words/hu/sign-in.json";
import huWelcome from "../../../src/words/hu/welcome.json";
import idApp from "../../../src/words/id/app.json";
import idDoor from "../../../src/words/id/door.json";
import idFrame from "../../../src/words/id/frame.json";
import idLengths from "../../../src/words/id/lengths.json";
import idOnTheWay from "../../../src/words/id/on-the-way.json";
import idSignIn from "../../../src/words/id/sign-in.json";
import idWelcome from "../../../src/words/id/welcome.json";
import itApp from "../../../src/words/it/app.json";
import itDoor from "../../../src/words/it/door.json";
import itFrame from "../../../src/words/it/frame.json";
import itLengths from "../../../src/words/it/lengths.json";
import itOnTheWay from "../../../src/words/it/on-the-way.json";
import itSignIn from "../../../src/words/it/sign-in.json";
import itWelcome from "../../../src/words/it/welcome.json";
import jaApp from "../../../src/words/ja/app.json";
import jaDoor from "../../../src/words/ja/door.json";
import jaFrame from "../../../src/words/ja/frame.json";
import jaLengths from "../../../src/words/ja/lengths.json";
import jaOnTheWay from "../../../src/words/ja/on-the-way.json";
import jaSignIn from "../../../src/words/ja/sign-in.json";
import jaWelcome from "../../../src/words/ja/welcome.json";
import koApp from "../../../src/words/ko/app.json";
import koDoor from "../../../src/words/ko/door.json";
import koFrame from "../../../src/words/ko/frame.json";
import koLengths from "../../../src/words/ko/lengths.json";
import koOnTheWay from "../../../src/words/ko/on-the-way.json";
import koSignIn from "../../../src/words/ko/sign-in.json";
import koWelcome from "../../../src/words/ko/welcome.json";
import nbApp from "../../../src/words/nb/app.json";
import nbDoor from "../../../src/words/nb/door.json";
import nbFrame from "../../../src/words/nb/frame.json";
import nbLengths from "../../../src/words/nb/lengths.json";
import nbOnTheWay from "../../../src/words/nb/on-the-way.json";
import nbSignIn from "../../../src/words/nb/sign-in.json";
import nbWelcome from "../../../src/words/nb/welcome.json";
import nlApp from "../../../src/words/nl/app.json";
import nlDoor from "../../../src/words/nl/door.json";
import nlFrame from "../../../src/words/nl/frame.json";
import nlLengths from "../../../src/words/nl/lengths.json";
import nlOnTheWay from "../../../src/words/nl/on-the-way.json";
import nlSignIn from "../../../src/words/nl/sign-in.json";
import nlWelcome from "../../../src/words/nl/welcome.json";
import plApp from "../../../src/words/pl/app.json";
import plDoor from "../../../src/words/pl/door.json";
import plFrame from "../../../src/words/pl/frame.json";
import plLengths from "../../../src/words/pl/lengths.json";
import plOnTheWay from "../../../src/words/pl/on-the-way.json";
import plSignIn from "../../../src/words/pl/sign-in.json";
import plWelcome from "../../../src/words/pl/welcome.json";
import ptBRApp from "../../../src/words/pt-BR/app.json";
import ptBRDoor from "../../../src/words/pt-BR/door.json";
import ptBRFrame from "../../../src/words/pt-BR/frame.json";
import ptBRLengths from "../../../src/words/pt-BR/lengths.json";
import ptBROnTheWay from "../../../src/words/pt-BR/on-the-way.json";
import ptBRSignIn from "../../../src/words/pt-BR/sign-in.json";
import ptBRWelcome from "../../../src/words/pt-BR/welcome.json";
import ptPTApp from "../../../src/words/pt-PT/app.json";
import ptPTDoor from "../../../src/words/pt-PT/door.json";
import ptPTFrame from "../../../src/words/pt-PT/frame.json";
import ptPTLengths from "../../../src/words/pt-PT/lengths.json";
import ptPTOnTheWay from "../../../src/words/pt-PT/on-the-way.json";
import ptPTSignIn from "../../../src/words/pt-PT/sign-in.json";
import ptPTWelcome from "../../../src/words/pt-PT/welcome.json";
import roApp from "../../../src/words/ro/app.json";
import roDoor from "../../../src/words/ro/door.json";
import roFrame from "../../../src/words/ro/frame.json";
import roLengths from "../../../src/words/ro/lengths.json";
import roOnTheWay from "../../../src/words/ro/on-the-way.json";
import roSignIn from "../../../src/words/ro/sign-in.json";
import roWelcome from "../../../src/words/ro/welcome.json";
import svApp from "../../../src/words/sv/app.json";
import svDoor from "../../../src/words/sv/door.json";
import svFrame from "../../../src/words/sv/frame.json";
import svLengths from "../../../src/words/sv/lengths.json";
import svOnTheWay from "../../../src/words/sv/on-the-way.json";
import svSignIn from "../../../src/words/sv/sign-in.json";
import svWelcome from "../../../src/words/sv/welcome.json";
import trApp from "../../../src/words/tr/app.json";
import trDoor from "../../../src/words/tr/door.json";
import trFrame from "../../../src/words/tr/frame.json";
import trLengths from "../../../src/words/tr/lengths.json";
import trOnTheWay from "../../../src/words/tr/on-the-way.json";
import trSignIn from "../../../src/words/tr/sign-in.json";
import trWelcome from "../../../src/words/tr/welcome.json";
import zhHansApp from "../../../src/words/zh-Hans/app.json";
import zhHansDoor from "../../../src/words/zh-Hans/door.json";
import zhHansFrame from "../../../src/words/zh-Hans/frame.json";
import zhHansLengths from "../../../src/words/zh-Hans/lengths.json";
import zhHansOnTheWay from "../../../src/words/zh-Hans/on-the-way.json";
import zhHansSignIn from "../../../src/words/zh-Hans/sign-in.json";
import zhHansWelcome from "../../../src/words/zh-Hans/welcome.json";
import zhHantApp from "../../../src/words/zh-Hant/app.json";
import zhHantDoor from "../../../src/words/zh-Hant/door.json";
import zhHantFrame from "../../../src/words/zh-Hant/frame.json";
import zhHantLengths from "../../../src/words/zh-Hant/lengths.json";
import zhHantOnTheWay from "../../../src/words/zh-Hant/on-the-way.json";
import zhHantSignIn from "../../../src/words/zh-Hant/sign-in.json";
import zhHantWelcome from "../../../src/words/zh-Hant/welcome.json";

/** A file as the bundler hands it over: for each sentence's name, the English it was made from and the translation. */
type Kept = Record<string, string[]>;

export const BUNDLED: Record<string, Record<string, Kept>> = {
  ar: { app: arApp, door: arDoor, frame: arFrame, "on-the-way": arOnTheWay, "sign-in": arSignIn, welcome: arWelcome, lengths: arLengths },
  cs: { app: csApp, door: csDoor, frame: csFrame, "on-the-way": csOnTheWay, "sign-in": csSignIn, welcome: csWelcome, lengths: csLengths },
  da: { app: daApp, door: daDoor, frame: daFrame, "on-the-way": daOnTheWay, "sign-in": daSignIn, welcome: daWelcome, lengths: daLengths },
  de: { app: deApp, door: deDoor, frame: deFrame, "on-the-way": deOnTheWay, "sign-in": deSignIn, welcome: deWelcome, lengths: deLengths },
  el: { app: elApp, door: elDoor, frame: elFrame, "on-the-way": elOnTheWay, "sign-in": elSignIn, welcome: elWelcome, lengths: elLengths },
  es: { app: esApp, door: esDoor, frame: esFrame, "on-the-way": esOnTheWay, "sign-in": esSignIn, welcome: esWelcome, lengths: esLengths },
  fi: { app: fiApp, door: fiDoor, frame: fiFrame, "on-the-way": fiOnTheWay, "sign-in": fiSignIn, welcome: fiWelcome, lengths: fiLengths },
  fr: { app: frApp, door: frDoor, frame: frFrame, "on-the-way": frOnTheWay, "sign-in": frSignIn, welcome: frWelcome, lengths: frLengths },
  hi: { app: hiApp, door: hiDoor, frame: hiFrame, "on-the-way": hiOnTheWay, "sign-in": hiSignIn, welcome: hiWelcome, lengths: hiLengths },
  hu: { app: huApp, door: huDoor, frame: huFrame, "on-the-way": huOnTheWay, "sign-in": huSignIn, welcome: huWelcome, lengths: huLengths },
  id: { app: idApp, door: idDoor, frame: idFrame, "on-the-way": idOnTheWay, "sign-in": idSignIn, welcome: idWelcome, lengths: idLengths },
  it: { app: itApp, door: itDoor, frame: itFrame, "on-the-way": itOnTheWay, "sign-in": itSignIn, welcome: itWelcome, lengths: itLengths },
  ja: { app: jaApp, door: jaDoor, frame: jaFrame, "on-the-way": jaOnTheWay, "sign-in": jaSignIn, welcome: jaWelcome, lengths: jaLengths },
  ko: { app: koApp, door: koDoor, frame: koFrame, "on-the-way": koOnTheWay, "sign-in": koSignIn, welcome: koWelcome, lengths: koLengths },
  nb: { app: nbApp, door: nbDoor, frame: nbFrame, "on-the-way": nbOnTheWay, "sign-in": nbSignIn, welcome: nbWelcome, lengths: nbLengths },
  nl: { app: nlApp, door: nlDoor, frame: nlFrame, "on-the-way": nlOnTheWay, "sign-in": nlSignIn, welcome: nlWelcome, lengths: nlLengths },
  pl: { app: plApp, door: plDoor, frame: plFrame, "on-the-way": plOnTheWay, "sign-in": plSignIn, welcome: plWelcome, lengths: plLengths },
  "pt-BR": { app: ptBRApp, door: ptBRDoor, frame: ptBRFrame, "on-the-way": ptBROnTheWay, "sign-in": ptBRSignIn, welcome: ptBRWelcome, lengths: ptBRLengths },
  "pt-PT": { app: ptPTApp, door: ptPTDoor, frame: ptPTFrame, "on-the-way": ptPTOnTheWay, "sign-in": ptPTSignIn, welcome: ptPTWelcome, lengths: ptPTLengths },
  ro: { app: roApp, door: roDoor, frame: roFrame, "on-the-way": roOnTheWay, "sign-in": roSignIn, welcome: roWelcome, lengths: roLengths },
  sv: { app: svApp, door: svDoor, frame: svFrame, "on-the-way": svOnTheWay, "sign-in": svSignIn, welcome: svWelcome, lengths: svLengths },
  tr: { app: trApp, door: trDoor, frame: trFrame, "on-the-way": trOnTheWay, "sign-in": trSignIn, welcome: trWelcome, lengths: trLengths },
  "zh-Hans": { app: zhHansApp, door: zhHansDoor, frame: zhHansFrame, "on-the-way": zhHansOnTheWay, "sign-in": zhHansSignIn, welcome: zhHansWelcome, lengths: zhHansLengths },
  "zh-Hant": { app: zhHantApp, door: zhHantDoor, frame: zhHantFrame, "on-the-way": zhHantOnTheWay, "sign-in": zhHantSignIn, welcome: zhHantWelcome, lengths: zhHantLengths },
};
