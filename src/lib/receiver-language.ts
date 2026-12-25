/**
 * The language to write in for the person who RECEIVES something: an email, a notification on their phone, a
 * calendar entry, a message from the app (plans/171-the-app-in-your-language/05-emails-and-notices.md, rule 1,
 * piece 5a). Never the language of whoever pressed: almost every email is written for another person, or by the
 * always-on helper, which has no viewer at all.
 *
 * It is the person's kept language while the founder has it open AND the emails are translated into it
 * (`writtenIn`, ./written-in.ts), and English otherwise (`languageToWriteIn`, ./language-kept.ts). Where the code
 * reads the receiver's time zone for the text, it reads `language` in the same read and asks here.
 *
 * The founder's list of open languages is read at most once for each look-up made here, and a database step has
 * ONE look-up however often it is asked for: make one for a web request's database step, or for a round of the
 * helper, and ask it for every receiver. Someone with no
 * language kept, or with English, costs no read at all.
 *
 *   In a web request, inside the step that writes the email (hand the step over as the reader):
 *     const languages = receiverLanguages(tx);
 *     const language = await languages.of(customer);          // `customer` was read with its `language`
 *
 *   In a round of the helper (made once, before the loop; each receiver's row holds `language`). Ask BEFORE the
 *   step that writes is opened, as the receiver's row is read before it:
 *     const languages = receiverLanguages();
 *     for (const row of due) { const language = await languages.of(row.person); await db.transaction((tx) => …); }
 *   A round that does all its work inside one step makes the look-up with that step, as a web request does.
 *
 * A read that fails is not caught here: it is one of the reads of the step that writes the email, and fails that
 * step like any other. (`languageOfAccount` catches, because the sign-in kit asks it outside any step.)
 *
 * Plain server code with nothing of the website's pages in it: the always-on helper reads it too.
 */
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { ENGLISH, isLanguage, type Language } from "./home/languages";
import { languageToWriteIn } from "./language-kept";
import { writtenIn } from "./written-in";
import { switches } from "./safety/switches";

type Reader = Pick<typeof db, "select">;

/** The look-up made with a database step, for as long as that step is held (see `receiverLanguages`). */
const ofStep = new WeakMap<Reader, ReceiverLanguages>();

export type ReceiverLanguages = {
  /** For a person whose row is already at hand with its `language` (read beside the time zone). Nobody, or no language: English. */
  of(kept: { language: string | null } | null | undefined): Promise<Language>;
  /** For a person known only by id: one small read of their language. */
  ofId(userId: string): Promise<Language>;
};

/**
 * A look-up of receivers' languages for one web request or one round of the helper.
 *
 * `reader`: code that is inside a database step of its own hands that step over, so it never waits for a second
 * connection while holding the first (src/lib/safety/switches.ts says why). A round of the helper that asks
 * outside its steps leaves it out.
 */
export function receiverLanguages(reader: Reader = db, written: (language: Language) => boolean = writtenIn): ReceiverLanguages {
  // One database step, one look-up: a step that writes to many people (a host lowers her price for a hundred
  // members, a project ends for its contributors) asks here once for each of them, from code that knows only its
  // own person. All of them get the look-up that was first made with that step, so the founder's list is read once
  // in the step, not once for each person. Never kept for the plain connection: that one outlives a step, and the
  // founder's ticks change.
  const shared = reader !== db && written === writtenIn;
  const made = shared ? ofStep.get(reader) : undefined;
  if (made) return made;
  let open: Promise<readonly string[]> | null = null;
  /** The founder's list, read the first time it is needed and kept for this look-up. A read that failed is asked again. */
  const openOnce = (): Promise<readonly string[]> => {
    open ??= switches(reader).then(
      (all) => all.openLanguages,
      (error) => {
        open = null;
        throw error;
      },
    );
    return open;
  };
  const of = async (kept: { language: string | null } | null | undefined): Promise<Language> => {
    // Nothing kept, or English: English whatever is open, so the founder's list is not read for them.
    if (!isLanguage(kept?.language) || kept.language === ENGLISH) return ENGLISH;
    const language = languageToWriteIn(kept, await openOnce());
    return language !== ENGLISH && written(language) ? language : ENGLISH;
  };
  const ofId = async (userId: string): Promise<Language> => {
    const [kept] = await reader.select({ language: schema.user.language }).from(schema.user).where(eq(schema.user.id, userId));
    return of(kept);
  };
  const lookUp = { of, ofId };
  if (shared) ofStep.set(reader, lookUp);
  return lookUp;
}
