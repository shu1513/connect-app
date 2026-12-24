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
 * one. Which form a number takes in a language is the phone's or browser's own knowledge
 * (`Intl.PluralRules`); "=0" and the like name one exact number. Inside a form, "#" is the number
 * as that language writes it, and a form may hold blanks of its own.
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
/** What stands after the plural that `S` begins inside of: a plural ends with two closing braces. */
type AfterPlural<S extends string> = S extends `${string}}}${infer After}` ? After : "";
/**
 * The names of a sentence's blanks, read from its text: "{name}" and the "count" of
 * "{count, plural, ...}". Blanks inside a plural's forms are not read (they are almost always the
 * number itself, or a blank that also stands outside).
 */
type Names<T extends string> = T extends `${string}{${infer Inner}}${infer Rest}`
  ? Inner extends `${infer Name},${string}`
    ? Real<Trim<Name>> | Names<AfterPlural<`${Inner}}${Rest}`>>
    : Real<Trim<Inner>> | Names<Rest>
  : never;
/** A name is one word. What was read out of the middle of a plural's form ("# calls with {host") is no name. */
type Real<Name extends string> = Name extends "" | `#${string}` | `${string} ${string}` | `${string}{${string}` ? never : Name;
/**
 * What `say` must be handed for a sentence. For an English sentence written in the code this is
 * known exactly, so a forgotten or misspelt blank does not compile. A translation has the same
 * blanks as its English sentence (the check of the translation files sees to that), and is handed
 * around under the English sentence's type for exactly this reason (`wordsIn`).
 */
export type BlanksOf<T extends string> = string extends T ? Values : { [Name in Names<T>]: string | number } & Values;

/** Where the brace that opens at `from` closes, counting the braces opened inside it. -1 when it never does. */
function closingOf(text: string, from: number): number {
  let depth = 0;
  for (let at = from; at < text.length; at++) {
    if (text[at] === "{") depth++;
    else if (text[at] === "}" && --depth === 0) return at;
  }
  return -1;
}

/** The forms of a plural, as written: `one {# minute} other {# minutes}` gives { one: "# minute", other: "# minutes" }. */
export function formsOf(written: string): Record<string, string> | null {
  const forms: Record<string, string> = {};
  let at = 0;
  while (at < written.length) {
    const open = written.indexOf("{", at);
    if (open === -1) {
      if (written.slice(at).trim() !== "") return null;
      break;
    }
    const name = written.slice(at, open).trim();
    const close = closingOf(written, open);
    if (name === "" || close === -1) return null;
    forms[name] = written.slice(open + 1, close);
    at = close + 1;
  }
  return Object.keys(forms).length > 0 ? forms : null;
}

function numberIn(language: string, value: number): string {
  try {
    return new Intl.NumberFormat(language).format(value);
  } catch {
    return String(value);
  }
}

function formFor(language: string, value: number, forms: Record<string, string>): string | undefined {
  const exact = forms[`=${value}`];
  if (exact !== undefined) return exact;
  let kind = "other";
  try {
    kind = new Intl.PluralRules(language).select(value);
  } catch {
    // A phone without this knowledge, or a language it does not know: the form every language has.
  }
  return forms[kind] ?? forms.other;
}

function filled(text: string, values: Values, language: string, number: string | null): string {
  let out = "";
  let at = 0;
  while (at < text.length) {
    const open = text.indexOf("{", at);
    const piece = open === -1 ? text.slice(at) : text.slice(at, open);
    out += number === null ? piece : piece.replaceAll("#", number);
    if (open === -1) break;
    const close = closingOf(text, open);
    // A brace that never closes is shown as it is: nothing is lost, and the check of the translation files finds it.
    if (close === -1) return out + text.slice(open);
    const inside = text.slice(open + 1, close);
    const comma = inside.indexOf(",");
    if (comma === -1) {
      const value = values[inside.trim()];
      out += value === undefined ? text.slice(open, close + 1) : String(value);
    } else {
      const name = inside.slice(0, comma).trim();
      const after = inside.slice(comma + 1);
      const second = after.indexOf(",");
      const kind = second === -1 ? "" : after.slice(0, second).trim();
      // "plural:en": an English sentence standing in for a missing translation says so itself (see ./translated.ts).
      const written = kind === "plural" ? language : kind.startsWith("plural:") ? kind.slice("plural:".length) : null;
      const forms = written === null ? null : formsOf(after.slice(second + 1));
      const value = Number(values[name]);
      const form = forms && written !== null && Number.isFinite(value) ? formFor(written, value, forms) : undefined;
      out += form === undefined || written === null ? text.slice(open, close + 1) : filled(form, values, language, numberIn(written, value));
    }
    at = close + 1;
  }
  return out;
}

/**
 * The sentence with its blanks filled, for a reader of `language`. A blank nothing was handed for
 * stays as written ("{name}"): a page with one odd word is better than no page.
 */
export function say<T extends string>(sentence: T, values: BlanksOf<T>, language: string): string {
  return filled(sentence, values as Values, language, null);
}

/** The names of a sentence's blanks, the plural ones too, in the order they first appear. For the check of the translation files. */
export function blanksOf(sentence: string): string[] {
  const names: string[] = [];
  const add = (name: string) => {
    if (!names.includes(name)) names.push(name);
  };
  const read = (text: string) => {
    let at = 0;
    for (;;) {
      const open = text.indexOf("{", at);
      if (open === -1) return;
      const close = closingOf(text, open);
      if (close === -1) return;
      const inside = text.slice(open + 1, close);
      const comma = inside.indexOf(",");
      if (comma === -1) add(inside.trim());
      else {
        add(inside.slice(0, comma).trim());
        const second = inside.indexOf(",", comma + 1);
        const forms = second === -1 ? null : formsOf(inside.slice(second + 1));
        for (const form of Object.values(forms ?? {})) read(form);
      }
      at = close + 1;
    }
  };
  read(sentence);
  return names;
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
