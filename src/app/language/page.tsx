import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SitePage } from "@/components/site-page";
import { warm } from "@/components/warm-ui";
import { ENGLISH, isLanguage, LANGUAGES, type Language } from "@/lib/home/languages";
import { openLanguagesNow, viewerLanguage } from "@/lib/language";
import { isFounderAccount, LANGUAGE_LOOK_COOKIE } from "@/lib/language-kept";
import { safeNext } from "@/lib/safe-next";
import { getSignedIn } from "@/lib/session";
import { words } from "@/words/areas";
import { chooseLanguageAction } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "frame").language };
}

/**
 * Where a person chooses the language of the site (plans/171-the-app-in-your-language/01-the-groundwork.md,
 * piece 1b): each language by its own name, as a button. English and the languages the founder has opened; a
 * founder's account is shown every language, to look at one before it is opened.
 *
 * While no language is open there is nothing to choose, and the page sends everyone but a founder back. (A
 * browser that is looking at a closed language is shown "English", to end the look.)
 *
 * `next` is the page the person came from: the choice leads back to it.
 */
export default async function LanguagePage(props: PageProps<"/language">) {
  const next = safeNext((await props.searchParams).next);
  const found = await getSignedIn();
  const person = found && !found.closed ? found : null;
  const [now, open, founder] = await Promise.all([viewerLanguage(), openLanguagesNow(), person ? isFounderAccount(person.id) : false]);
  const looking = isLanguage((await cookies()).get(LANGUAGE_LOOK_COOKIE)?.value);
  if (open.length === 0 && !founder && !looking) redirect(next);
  const offered = LANGUAGES.filter((language) => language.code === ENGLISH || founder || open.includes(language.code));
  return (
    <SitePage bare={!person} className={warm.auth}>
      <h1 className={warm.title}>{words(now, "frame").language}</h1>
      <form action={chooseLanguageAction} className="mt-6 grid grid-cols-2 gap-2" data-languages>
        <input type="hidden" name="next" value={next} />
        {offered.map((language) => (
          <LanguageButton key={language.code} language={language.code} name={language.name} chosen={language.code === now} />
        ))}
      </form>
    </SitePage>
  );
}

/** Each name is written in its own language, and says so to a screen reader. */
function LanguageButton({ language, name, chosen }: { language: Language; name: string; chosen: boolean }) {
  return (
    <button type="submit" name="language" value={language} lang={language} aria-pressed={chosen} className="warm-language">
      {name}
    </button>
  );
}
