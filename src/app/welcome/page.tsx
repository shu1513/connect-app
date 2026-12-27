import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AgreementSentence, SeePrivacy } from "@/components/agreement-sentence";
import { OwnTimeZone } from "@/components/own-time-zone";
import { SignOutButton } from "@/components/sign-out-button";
import { shownValue } from "@/legal/accept";
import { agreeingSentences, welcomeKind, welcomeSaid } from "@/lib/home/welcome-words";
import { viewerLanguage } from "@/lib/language";
import { safeNext } from "@/lib/safe-next";
import { getSignedIn } from "@/lib/session";
import { finishSignUp } from "./actions";
import { acceptedBefore, welcomeAgreements } from "@/lib/welcome";
import { SitePage } from "@/components/site-page";
import { StartSteps } from "@/components/start-steps";
import { leadsToHosting } from "@/lib/profiles/become-words";
import { threeStepsSaid } from "@/lib/profiles/three-steps";
import { warm } from "@/components/warm-ui";
import { switches } from "@/lib/safety/switches";
import { words } from "@/words/areas";

/** The tab is named as the step is: "One last step", "We have updated our terms", or "We have updated the Host Agreement". */
export async function generateMetadata(): Promise<Metadata> {
  const language = await viewerLanguage();
  const said = words(language, "welcome");
  const person = await getSignedIn();
  if (!person) return { title: said.lastTitle };
  return { title: welcomeSaid(said, welcomeKind(person.owes, await acceptedBefore(person.id)), person.name, language).title };
}

/**
 * The last step of signing up: 18 or older, and, by pressing the button, the three general
 * documents (plans/46-agreements-live.md, decision 4). The link in the confirmation email lands
 * here too. A person sees it again when one of those documents has a new version in effect, and
 * a host when the Host Agreement has one (plans/91): then with no tick, only the button.
 *
 * Nobody is asked for a time zone here. The browser's own zone is sent along, unseen, and it can
 * be changed later under "My account".
 *
 * The sentence that names the documents sits right beside the button, and each name leads to the
 * exact version the button accepts. That is what makes pressing it an acceptance; it must never
 * move away from the button or lose a link. It is one sentence in the reader's language, with the
 * button's own words put in (src/components/agreement-sentence.tsx); the documents' names stay
 * English, as the documents are.
 */
export default async function WelcomePage(props: PageProps<"/welcome">) {
  const { error, problem, next: nextParam } = await props.searchParams;
  const next = safeNext(nextParam);
  const person = await getSignedIn();
  if (!person || person.closed || !person.emailVerified) {
    // A confirmation link that has expired or was already used arrives here with an error.
    // Either way the person keeps the page they were heading for.
    const carried = next === "/" ? "" : `next=${encodeURIComponent(next)}`;
    redirect(typeof error === "string" ? `/login?notice=link${carried && `&${carried}`}` : `/login${carried && `?${carried}`}`);
  }
  if (person.welcomed) redirect(next);
  const language = await viewerLanguage();
  const said = words(language, "welcome");
  const signIn = words(language, "sign-in");
  // Someone who accepted an older version of the terms is asked again.
  const returning = await acceptedBefore(person.id);
  // What this person is asked to accept, and the step's words for it: the same rule the phone app's address asks.
  const agreements = welcomeAgreements(person.owes, new Date());
  const kind = welcomeKind(person.owes, returning);
  const step = welcomeSaid(said, kind, person.name, language);
  const deletion = (await switches()).accountDeletion;

  return (
    // Someone who pressed "Start" on "Become a host" and then "Continue with Google" or "Continue with Facebook" never sees the form: she sees the three large steps here, the first one the step she is on (plans/180-three-large-steps.md).
    // (Only at the last step of signing up: a host who is asked to accept new terms on her way to her Hosting page made her account long ago.)
    <SitePage bare className={warm.auth} beside={kind === "last" && leadsToHosting(next) ? <StartSteps beside steps={threeStepsSaid(language, null)} label={words(language, "hosting").startTitle} /> : undefined}>
      <h1 className={warm.title}>{step.title}</h1>
      <p className="mt-2 text-sm opacity-70">{step.intro}</p>

      {(problem === "boxes" || problem === "changed") && (
        <p role="alert" className="mt-4 text-sm text-red-600">
          {said[problem]}
        </p>
      )}

      <form action={finishSignUp} className="mt-6 space-y-4">
        <input type="hidden" name="next" value={next} />
        {/* What this page showed. The server refuses the step when these are no longer the versions in effect. */}
        <input type="hidden" name="shown" value={shownValue(agreements)} />
        <OwnTimeZone />
        {step.adult && (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="adult" required className="mt-1" />
            <span>{signIn.adult}</span>
          </label>
        )}
        <p className="text-sm">
          {/* The sentence names the button's own words, and the links look like links (colour, not an underline alone):
              what United States courts ask of an agreement accepted by pressing a button (docs/legal/lawyer-review-2026-12-03.md, point 1). */}
          <span data-agreement-sentence>
            <AgreementSentence sentences={agreeingSentences(said, signIn, step.updated)} button={step.button} agreements={agreements} language={language} />
          </span>{" "}
          <SeePrivacy sentence={signIn.privacy} />
        </p>
        <button type="submit" className="w-full rounded bg-blue-600 px-4 py-2 font-medium text-white">
          {step.button}
        </button>
      </form>

      <p className="mt-6 text-sm">
        {said.notYou} <SignOutButton label={words(language, "frame").signOut} />
      </p>
      {/* Someone who came back only to delete their account does not have to accept new terms first (plans/45-phone-apps/19). */}
      {deletion && (
        <p className="mt-2 text-sm">
          <Link href="/account/delete" className="underline underline-offset-2 opacity-70 hover:opacity-100">
            {words(language, "account-web").deleteLink}
          </Link>
        </p>
      )}
    </SitePage>
  );
}
