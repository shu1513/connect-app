import Link from "next/link";
import { startAcceptSetup } from "@/app/host/actions";
import { Marked } from "@/components/marked";
import { shownValue } from "@/legal/accept";
import { viewerLanguage } from "@/lib/language";
import { idAgreement, startButtonSaid, type AcceptNeeds } from "@/lib/profiles/accept-needs";

/**
 * The one button for what a host still needs before she can accept a call
 * (plans/176-two-steps-to-start.md, part 3): "Confirm my ID and set up payouts", or the one of the two that is left.
 * It stands at the top of the Hosting page while that step is open (plans/183) and in the place of "Accept" on a request she cannot accept yet.
 * `label`: the button's words where it stands alone and carries its step's name (the Hosting page).
 * `from`: the page it stands on, to which a refused press comes back ("start": the small screens of `/start`, plans/181).
 *
 * A host agrees to the Identity Check Notice with the Host Agreement, so the button stands alone (the founder,
 * 29 December 2026). Only for a host who has not agreed to the notice in effect (`needs.noticeAgreed`; one from
 * before, or a notice that changed since) does the small line "By continuing you agree to the Identity Check
 * Notice." stand under it (part 4): then the press is her agreement, in the version the form carries.
 *
 * Green wherever it stands, on a request too (the founder, 29 December 2026): the colour of the step that leads to her earnings.
 *
 * Nothing is drawn when no button helps (`needs.button` is null); the caller says what stands there instead.
 */
export async function AcceptSetup({ needs, from, owner, small = false, label }: { needs: AcceptNeeds; from: "host" | "requests" | "start"; /** Whose button it is, so that a tab left open while someone else signed in starts nothing for that other account. */ owner?: string; /** Drawn as the answer buttons of a request are. Otherwise it is the green button of "Getting started" (the founder, 25 December 2026). */ small?: boolean; label?: string }) {
  if (needs.button === null) return null;
  const language = await viewerLanguage();
  const startsCheck = needs.button !== "payouts";
  // Only where the line is drawn does the form name the notice: a press says "I agree to this version" only if the
  // page showed it. A page drawn for someone who had agreed sends nothing, so if it is pressed by someone who has
  // not (another account in this browser, or after the notice changed), nothing starts and the page is drawn again.
  const agreement = startsCheck && !needs.noticeAgreed ? idAgreement(language) : null;
  return (
    <form action={startAcceptSetup} data-accept-setup={needs.button}>
      <input type="hidden" name="from" value={from} />
      {owner && <input type="hidden" name="owner" value={owner} />}
      {agreement && <input type="hidden" name="shown" value={shownValue([{ name: agreement.name, version: agreement.version }])} />}
      <button type="submit" className={`rounded bg-green-700 px-4 font-medium text-white hover:bg-green-800 ${small ? "min-h-11 py-1.5" : "py-2"}`}>
        {label ?? startButtonSaid({ button: needs.button, payoutsBegun: needs.payoutsBegun }, language)}
      </button>
      {agreement && (
        <p className="mt-1 text-xs opacity-70" data-id-agree={agreement.version}>
          <Marked
            sentence={agreement.line}
            marks={{
              notice: (label) => (
                <Link href={agreement.href} target="_blank" className="underline underline-offset-2">
                  {label}
                </Link>
              ),
            }}
          />
        </p>
      )}
    </form>
  );
}
