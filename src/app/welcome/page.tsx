import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { OwnTimeZone } from "@/components/own-time-zone";
import { SignOutButton } from "@/components/sign-out-button";
import { shownValue } from "@/legal/accept";
import { safeNext } from "@/lib/safe-next";
import { getSignedIn } from "@/lib/session";
import { finishSignUp } from "./actions";
import { acceptedBefore, WELCOME_PROBLEMS, welcomeAgreements, welcomeWords } from "@/lib/welcome";
import { SitePage } from "@/components/site-page";
import { warm } from "@/components/warm-ui";
import { DELETE_WORDS } from "@/lib/profiles/delete-words";
import { switches } from "@/lib/safety/switches";

/** The tab is named as the step is: "One last step", "We have updated our terms", or "We have updated the Host Agreement". */
export async function generateMetadata(): Promise<Metadata> {
  const person = await getSignedIn();
  if (!person) return { title: "One last step" };
  return { title: welcomeWords(person.owes, await acceptedBefore(person.id), person.name).title };
}

/**
 * The last step of signing up: 18 or older, and, by pressing the button, the three general
 * documents (plans/46-agreements-live.md, decision 4). The link in the confirmation email lands
 * here too. A person sees it again when one of those documents has a new version in effect, and
 * a host when the Host Agreement has one (plans/91): then with no tick, only the button.
 *
 * Nobody is asked for a time zone here. The browser's own zone is sent along, unseen, and it can
 * be changed later under "Your account".
 *
 * The sentence that names the documents sits right beside the button, and each name leads to the
 * exact version the button accepts. That is what makes pressing it an acceptance; it must never
 * move away from the button or lose a link.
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
  // Someone who accepted an older version of the terms is asked again.
  const returning = await acceptedBefore(person.id);
  // What this person is asked to accept, and the step's words for it: the same function the phone app's address asks.
  const agreements = welcomeAgreements(person.owes, new Date());
  const words = welcomeWords(person.owes, returning, person.name);
  const deletion = (await switches()).accountDeletion;
  const documentLinks = agreements.map((agreement, index) => (
    <span key={agreement.name}>
      {index > 0 && (index === agreements.length - 1 ? " and the " : ", the ")}
      <Link href={agreement.href} target="_blank" className="font-medium text-blue-700 underline underline-offset-2" data-agreement={`${agreement.name}@${agreement.version}`}>
        {agreement.title}
      </Link>
    </span>
  ));

  return (
    <SitePage bare className={warm.auth}>
      <h1 className={warm.title}>{words.title}</h1>
      <p className="mt-2 text-sm opacity-70">{words.intro}</p>

      {problem === "boxes" && (
        <p role="alert" className="mt-4 text-sm text-red-600">
          {WELCOME_PROBLEMS.boxes}
        </p>
      )}
      {problem === "changed" && (
        <p role="alert" className="mt-4 text-sm text-red-600">
          {WELCOME_PROBLEMS.changed}
        </p>
      )}

      <form action={finishSignUp} className="mt-6 space-y-4">
        <input type="hidden" name="next" value={next} />
        {/* What this page showed. The server refuses the step when these are no longer the versions in effect. */}
        <input type="hidden" name="shown" value={shownValue(agreements)} />
        <OwnTimeZone />
        {words.adult && (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="adult" required className="mt-1" />
            <span>I am 18 or older.</span>
          </label>
        )}
        <p className="text-sm" data-agreement-sentence>
          {/* The sentence names the button's own words, and the links look like links (colour, not an underline alone):
              what United States courts ask of an agreement accepted by pressing a button (docs/legal/lawyer-review-2026-12-03.md, point 1). */}
          {words.sentence} {documentLinks}.
        </p>
        <button type="submit" className="w-full rounded bg-blue-600 px-4 py-2 font-medium text-white">
          {words.button}
        </button>
        <p className="text-sm opacity-70">
          Our{" "}
          <Link href="/privacy" target="_blank" className="underline underline-offset-2">
            Privacy Policy
          </Link>{" "}
          explains what we do with your information.
        </p>
      </form>

      <p className="mt-6 text-sm">
        Not you? <SignOutButton />
      </p>
      {/* Someone who came back only to delete their account does not have to accept new terms first (plans/45-phone-apps/19). */}
      {deletion && (
        <p className="mt-2 text-sm">
          <Link href="/account/delete" className="underline underline-offset-2 opacity-70 hover:opacity-100">
            {DELETE_WORDS.link}
          </Link>
        </p>
      )}
    </SitePage>
  );
}
