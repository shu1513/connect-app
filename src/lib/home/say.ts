/**
 * Fills a sentence's blanks, in any of Connect's languages (plans/171-the-app-in-your-language.md).
 *
 * A sentence is written whole, with a name in braces where something is put in:
 *
 *   say("To change your email address, write to {supportEmail}.", { supportEmail }, language)
 *
 * and with the forms of a word that depend on a number written inside it:
 *
 *   say("{count, plural, one {# minute} other {# minutes}}", { count: 30 }, language)
 *
 * English has two such forms ("one", "other"); Polish and Czech have four, Arabic six, Japanese
 * one. Which form a whole number takes in a language is written out below (`wholeNumberForm`),
 * because the phone apps do not have the browser's knowledge of it; "=0" and the like name one exact number. Inside a form, "#" is the number
 * as that language writes it, and a form may hold blanks of its own. Every plural has the form
 * "other".
 *
 * A sentence can say which language its forms are written in: "{count, plural:en, one {...} ...}".
 * Nobody writes that by hand. An English sentence that stands in for a translation that is not
 * there yet is marked so (./translated.ts), because a French reader's "0" takes the form "one" in
 * French and "other" in English: without the mark she would read "0 minute".
 *
 * Why not one of the common tools for this ("ICU" message formatters): this file must import
 * nothing, because the phone app's bundler reads only three folders of the website
 * (mobile/metro.config.js) and this is one of them; and the tools do not know "English until the
 * next round of translating".
 *
 * Braces cannot be shown as themselves, and inside a plural's form "#" is always the number. No
 * sentence of Connect's needs either. What is put into a blank is never read again: a name with a
 * brace in it is shown as it is.
 */
export type Values = Record<string, string | number>;

type Trim<S extends string> = S extends ` ${infer R}` ? Trim<R> : S extends `${infer R} ` ? Trim<R> : S;
/** A name is one word. Braces with anything else between them ("{ not a blank }") name nothing. */
type Real<Name extends string> = Name extends "" | `#${string}` | `${string} ${string}` | `${string}{${string}` | `${string}}${string}` ? never : Name;
/**
 * One form of a plural, read letter by letter from just after the brace that opens it: its own
 * text, and what follows the brace that closes it. Braces opened inside the form are counted, so
 * "{host}" inside a form does not end it.
 */
type Form<S extends string, Depth extends 0[] = [], Text extends string = ""> = S extends `${infer Letter}${infer Rest}`
  ? Letter extends "{"
    ? Form<Rest, [0, ...Depth], `${Text}{`>
    : Letter extends "}"
      ? Depth extends [0, ...infer Less extends 0[]]
        ? Form<Rest, Less, `${Text}}`>
        : [Text, Rest]
      : Form<Rest, Depth, `${Text}${Letter}`>
  : [Text, ""];
/** The blanks inside a plural's forms, and after the plural. `S` begins after "plural,". */
type InForms<S extends string> = S extends `${infer Before}{${infer After}`
  ? Before extends `${string}}${infer Rest}`
    ? // The plural closed before this brace: what follows is the sentence again.
      Found<`${Rest}{${After}`>
    : Form<After> extends [infer Text extends string, infer Rest extends string]
      ? Found<Text> | InForms<Rest>
      : never
  : never;
/**
 * What a sentence asks for, read from its text: ["blank", name] for "{name}", ["count", name] for
 * the number of "{name, plural, ...}", and the same for everything inside a plural's forms.
 */
type Found<S extends string> = S extends `${string}{${infer After}`
  ? After extends `${infer Head}}${infer Rest}`
    ? Head extends `${infer Name},${string}`
      ? ["count", Trim<Name>] | (After extends `${string},${string},${infer Forms}` ? InForms<Forms> : never)
      : ["blank", Trim<Head>] | Found<Rest>
    : never
  : never;
/**
 * What `say` must be handed for a sentence. For an English sentence written in the code this is
 * known exactly, so a forgotten or misspelt blank does not compile, and neither does a word where
 * a plural needs a number. A translation has the same blanks as its English sentence (the check
 * of the translation files sees to that), and is handed around under the English sentence's type
 * for exactly this reason (`wordsIn`).
 */
export type BlanksOf<T extends string> = string extends T
  ? Values
  : { [Name in Extract<Found<T>, ["count", string]>[1] as Real<Name>]: number } & { [Name in Extract<Found<T>, ["blank", string]>[1] as Real<Name>]: string | number } & Values;

/** Whether a sentence written in the code has a blank or a count: false for one without, and for a text that is not known until the code runs. */
export type HasBlanks<T extends string> = string extends T ? false : [Found<T>] extends [never] ? false : true;

/**
 * A sentence read into its pieces: plain words, a blank, a plural with its forms (each read the
 * same way), or something in braces that is neither. `raw` is the piece as it was written. The
 * one reading for filling a sentence and for checking a translation, so the two cannot disagree
 * about what a sentence means.
 */
export type Piece = string | { blank: string; raw: string } | { count: string; written: string | null; forms: Record<string, Piece[]>; raw: string } | { broken: string; raw: string };

const NAME = /^[A-Za-z][A-Za-z0-9]*$/;
const FORM = /^(=\d+|zero|one|two|few|many|other)$/;

/** Where the brace that opens at `from` closes, counting the braces opened inside it. -1 when it never does. */
function closingOf(text: string, from: number): number {
  let depth = 0;
  for (let at = from; at < text.length; at++) {
    if (text[at] === "{") depth++;
    else if (text[at] === "}" && --depth === 0) return at;
  }
  return -1;
}

/** The forms of a plural, as written after "plural,": `one {# minute} other {# minutes}`. A sentence saying what is wrong when they cannot be read. */
function formsOf(written: string): Record<string, Piece[]> | string {
  const forms: Record<string, Piece[]> = {};
  let at = 0;
  while (at < written.length) {
    const open = written.indexOf("{", at);
    if (open === -1) {
      if (written.slice(at).trim() !== "") return "words stand between a plural's forms";
      break;
    }
    const form = written.slice(at, open).trim();
    const close = closingOf(written, open);
    if (close === -1) return "a brace does not close";
    if (!FORM.test(form)) return `"${form.slice(0, 30)}" is not a plural form`;
    if (Object.hasOwn(forms, form)) return `the form "${form}" is written twice`;
    forms[form] = piecesOf(written.slice(open + 1, close));
    at = close + 1;
  }
  return Object.hasOwn(forms, "other") ? forms : 'a plural needs the form "other"';
}

/** What stands between one pair of braces. */
function expressionOf(raw: string): Piece {
  const inside = raw.slice(1, -1);
  const comma = inside.indexOf(",");
  if (comma === -1) return NAME.test(inside.trim()) ? { blank: inside.trim(), raw } : { broken: `"${raw.slice(0, 40)}" is not a blank`, raw };
  const name = inside.slice(0, comma).trim();
  const second = inside.indexOf(",", comma + 1);
  const kind = inside.slice(comma + 1, second === -1 ? undefined : second).trim();
  // "plural:en": an English sentence standing in for a missing translation says so itself (see ./translated.ts).
  const written = kind === "plural" ? null : /^plural:[A-Za-z-]+$/.test(kind) ? kind.slice("plural:".length) : undefined;
  if (!NAME.test(name) || written === undefined || second === -1) return { broken: `"${raw.slice(0, 40)}" is neither a blank nor a plural`, raw };
  const forms = formsOf(inside.slice(second + 1));
  return typeof forms === "string" ? { broken: forms, raw } : { count: name, written, forms, raw };
}

export function piecesOf(text: string): Piece[] {
  const pieces: Piece[] = [];
  let at = 0;
  while (at < text.length) {
    const open = text.indexOf("{", at);
    const plain = open === -1 ? text.slice(at) : text.slice(at, open);
    if (plain !== "") pieces.push(plain);
    // Shown as it is; the check of the translation files finds it.
    if (plain.includes("}")) pieces.push({ broken: "a closing brace has no opening one", raw: "" });
    if (open === -1) break;
    const close = closingOf(text, open);
    if (close === -1) {
      pieces.push({ broken: "a brace does not close", raw: text.slice(open) });
      break;
    }
    pieces.push(expressionOf(text.slice(open, close + 1)));
    at = close + 1;
  }
  return pieces;
}

function numberIn(language: string, value: number): string {
  try {
    return new Intl.NumberFormat(language).format(value);
  } catch {
    return String(value);
  }
}

/**
 * Which form a whole number takes in each of Connect's languages, written out here because the phone
 * apps' engine does not have `Intl.PluralRules` at all (seen on the Android test phone, 24 December
 * 2026: without this every count would take "other", and one call would read "1 calls"). The same
 * answers as the browser's own knowledge, which a test holds it to; null for a language that is not
 * one of ours and for a number that is not whole or below zero, which the browser's knowledge decides.
 */
const ONE_OR_OTHER = ["en", "de", "nl", "sv", "da", "nb", "fi", "el", "hu", "tr"];
const NO_FORMS = ["zh-Hans", "zh-Hant", "ja", "ko", "id"];
const between = (n: number, from: number, to: number) => n >= from && n <= to;
export function wholeNumberForm(language: string, n: number): string | null {
  if (!Number.isInteger(n) || n < 0) return null;
  // The form for a whole million, which French, Spanish, Italian and Portuguese have.
  const million = n !== 0 && n % 1_000_000 === 0;
  if (ONE_OR_OTHER.includes(language)) return n === 1 ? "one" : "other";
  if (NO_FORMS.includes(language)) return "other";
  if (language === "es" || language === "it" || language === "pt-PT") return n === 1 ? "one" : million ? "many" : "other";
  if (language === "fr" || language === "pt-BR") return n <= 1 ? "one" : million ? "many" : "other";
  if (language === "hi") return n <= 1 ? "one" : "other";
  if (language === "pl") return n === 1 ? "one" : between(n % 10, 2, 4) && !between(n % 100, 12, 14) ? "few" : "many";
  if (language === "cs") return n === 1 ? "one" : between(n, 2, 4) ? "few" : "other";
  if (language === "ro") return n === 1 ? "one" : n === 0 || between(n % 100, 1, 19) ? "few" : "other";
  if (language === "ar") return n === 0 ? "zero" : n === 1 ? "one" : n === 2 ? "two" : between(n % 100, 3, 10) ? "few" : between(n % 100, 11, 99) ? "many" : "other";
  return null;
}

function formFor(language: string, value: number, forms: Record<string, Piece[]>): Piece[] {
  if (Object.hasOwn(forms, `=${value}`)) return forms[`=${value}`];
  let kind = wholeNumberForm(language, value);
  if (kind === null) {
    try {
      kind = new Intl.PluralRules(language).select(value);
    } catch {
      // A phone without this knowledge, or a language it does not know: the form every language has.
      kind = "other";
    }
  }
  return Object.hasOwn(forms, kind) ? forms[kind] : forms.other;
}

/** A letter of a script that is written from the right: Hebrew, Arabic and their like, with the forms a font may use. */
const FROM_RIGHT = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/;

/**
 * What fills a blank of a sentence written from the right, between two unseen signs that keep it together
 * (U+2068 and U+2069; plans/171-the-app-in-your-language/06-arabic-from-the-right.md, rule 6). A name, a
 * price or a time is then ordered by its own first letter, and cannot be torn apart by the Arabic around it
 * nor pull those words out of their order ("$50.00", "Olive Stone (@olive)", "2:05 PM PST").
 *
 * A web address is handed over bare: a program that turns addresses into links must never take a sign into
 * the address. So is nothing at all.
 */
function keptTogether(value: string): string {
  return value === "" || /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `\u2068${value}\u2069`;
}

function shown(pieces: Piece[], values: Values, language: string, number: string | null, fromRight: boolean): string {
  let out = "";
  for (const piece of pieces) {
    if (typeof piece === "string") out += number === null ? piece : piece.replaceAll("#", number);
    else if ("blank" in piece) out += values[piece.blank] === undefined ? piece.raw : fromRight ? keptTogether(String(values[piece.blank])) : String(values[piece.blank]);
    else if ("count" in piece) {
      const given = values[piece.count];
      const value = given === undefined || given === "" ? NaN : Number(given);
      const written = piece.written ?? language;
      out += Number.isFinite(value) ? shown(formFor(written, value, piece.forms), values, language, numberIn(written, value), fromRight) : piece.raw;
    }
    // Braces that are neither a blank nor a plural are shown as they were written: nothing is lost.
    else out += piece.raw;
  }
  return out;
}

/**
 * The sentence with its blanks filled, for a reader of `language`. A blank nothing was handed for
 * stays as written ("{name}"): a page with one odd word is better than no page.
 */
export function say<T extends string>(sentence: T, values: BlanksOf<T>, language: string): string {
  // Whether the SENTENCE is written from the right, by its own letters: the reader's language does not say it
  // (a sentence that waits in English on an Arabic screen is an English sentence).
  return shown(piecesOf(sentence), values as Values, language, null, FROM_RIGHT.test(sentence));
}

/**
 * `say` for one PART of a sentence that was cut at its marks (`sentenceParts` and its like). Whether what fills a
 * blank is kept together is said by the WHOLE sentence's letters: a part may hold nothing but a blank
 * ("<b>{amount}</b>"), and "$50.00" alone in an Arabic line is drawn "50.00$" (plans/171, part 6, rule 6).
 */
export function sayPart(part: string, values: Values, language: string, whole: string): string {
  return shown(piecesOf(part), values, language, null, FROM_RIGHT.test(whole));
}

/** Every piece of a sentence that is not plain words, those inside a plural's forms too, in the order written. */
function eachOf(pieces: Piece[]): Array<Exclude<Piece, string>> {
  return pieces.flatMap((piece) => (typeof piece === "string" ? [] : "count" in piece ? [piece, ...Object.values(piece.forms).flatMap(eachOf)] : [piece]));
}

/** The names of a sentence's blanks, the plural ones too, in the order they first appear. For the check of the translation files. */
export function blanksOf(sentence: string): string[] {
  return [...new Set(eachOf(piecesOf(sentence)).flatMap((piece) => ("blank" in piece ? [piece.blank] : "count" in piece ? [piece.count] : [])))];
}

/** What is wrong with a sentence's braces, in plain words; nothing when every pair is a blank or a well-made plural. */
export function brokenIn(sentence: string): string[] {
  return [...new Set(eachOf(piecesOf(sentence)).flatMap((piece) => ("broken" in piece ? [piece.broken] : [])))];
}

/** Every plural of a sentence, those inside another's forms too: the blank it counts, and the forms written for it. */
export function pluralsOf(sentence: string): Array<{ name: string; forms: string[] }> {
  return eachOf(piecesOf(sentence)).flatMap((piece) => ("count" in piece ? [{ name: piece.count, forms: Object.keys(piece.forms) }] : []));
}

/** What a sentence holds whatever the numbers are: outside every plural, or in ALL of a plural's forms. Blanks, or the marks that open. */
function always(pieces: Piece[], marks: boolean): string[] {
  return [
    ...new Set(
      pieces.flatMap((piece) => {
        if (typeof piece === "string") return marks ? [...piece.matchAll(/<([a-z][A-Za-z0-9]*)>/g)].map((found) => found[1]) : [];
        if ("broken" in piece) return [];
        if ("blank" in piece) return marks ? [] : [piece.blank];
        const inForms = Object.values(piece.forms).map((form) => always(form, marks));
        return [...(marks ? [] : [piece.count]), ...inForms[0].filter((name) => inForms.every((names) => names.includes(name)))];
      }),
    ),
  ];
}

/**
 * The blanks a sentence shows whatever the numbers are: those that stand outside every plural, a
 * plural's own number, and those that stand in ALL of a plural's forms. "Pay {price} for
 * {n, plural, ...}" always shows the price; a translation that names the price in one form only
 * would lose it for every other number.
 */
export function alwaysShown(sentence: string): string[] {
  return always(piecesOf(sentence), false);
}

/** The same for the marks of a sentence ("<terms>"): a link that English always shows must not be there for some numbers only. */
export function alwaysMarked(sentence: string): string[] {
  return always(piecesOf(sentence), true);
}

/**
 * How often each mark can stand in a sentence as one reader meets it: counted along the sentence,
 * and for a plural the most that any ONE of its forms holds, since a reader meets one form only.
 */
export function mostMarked(sentence: string): Record<string, number> {
  const most = (pieces: Piece[]): Map<string, number> => {
    const counted = new Map<string, number>();
    const add = (mark: string, times: number) => counted.set(mark, (counted.get(mark) ?? 0) + times);
    for (const piece of pieces) {
      if (typeof piece === "string") for (const found of piece.matchAll(/<([a-z][A-Za-z0-9]*)>/g)) add(found[1], 1);
      else if ("count" in piece) {
        const inForms = Object.values(piece.forms).map(most);
        for (const mark of new Set(inForms.flatMap((form) => [...form.keys()]))) add(mark, Math.max(...inForms.map((form) => form.get(mark) ?? 0)));
      }
    }
    return counted;
  };
  return Object.fromEntries(most(piecesOf(sentence)));
}

/** One stretch of a sentence: plain words, or words that stand inside a mark such as `<terms>…</terms>`. */
export type Part = string | { mark: string; text: string };

/**
 * A sentence cut at its marks, for a sentence with a link or strong words in it:
 *
 *   "By signing up you accept the <terms>Terms of Service</terms>."
 *
 * gives ["By signing up you accept the ", { mark: "terms", text: "Terms of Service" }, "."]. The
 * page or the screen draws each marked stretch as it likes; the translator keeps the marks and
 * moves them to where they belong in their language. Marks do not nest.
 */
export function partsOf(sentence: string): Part[] {
  const parts: Part[] = [];
  const mark = /<([a-z][A-Za-z0-9]*)>([\s\S]*?)<\/\1>/g;
  let at = 0;
  for (const found of sentence.matchAll(mark)) {
    if (found.index > at) parts.push(sentence.slice(at, found.index));
    parts.push({ mark: found[1], text: found[2] });
    at = found.index + found[0].length;
  }
  if (at < sentence.length) parts.push(sentence.slice(at));
  return parts;
}
