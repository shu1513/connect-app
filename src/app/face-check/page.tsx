import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SitePage } from "@/components/site-page";
import { LegalText } from "@/legal/legal-text";
import { parse } from "@/legal/parse";
import { currentVersion, linkFor, textOf, versionHref } from "@/legal/registry";
import { readNotice } from "@/lib/notice";
import { APP_NAME } from "@/lib/home/app-name";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { faceCheckFor } from "@/lib/safety/face-check";
import { faceCheckBrowserSettings } from "@/lib/safety/face-services";
import { FACE_NOTICE_NAME, FACE_TRIES, faceAgreeSaid, faceCheckPage, faceDoneFromAppSaid, faceNoticeTitleSaid, faceNoTriesSaid, faceTriesShown, HOLD_CHECK_PAGE, holdTriesShown, NO_CALL } from "@/lib/safety/face-words";
import { faceSaidIn } from "@/lib/safety/said";
import { requireActiveUser } from "@/lib/session";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { words } from "@/words/areas";
import { enterWithout } from "./actions";
import { FaceCheckSteps } from "./face-check-steps";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "face-check").title };
}

/**
 * The face check before a call (plans/62-stand-in-hosts.md, part 4): asked only of a host about whom a report
 * "Someone else took my call" is open, once, before her next call: a pass closes the report (plans/179, part 2). The website's call screen
 * links here, and the phone app opens this page in the phone's browser (Amazon's screen has no version for the app).
 *
 * The page shows the short Face Check Notice with a box that is not ticked. Without the tick no check is made.
 * To anyone but the host of the call in the address, the page does not exist.
 *
 * With no call in the address it is the check a host on hold starts from her own pages (plans/179, part 3, decision
 * 14): a pass lifts the hold. It can be made at any time, and belongs to no call. For anyone who is not a host the
 * page does not exist; a host who is not on hold reads "No face check is needed."
 *
 * In the reader's language (plans/171-the-app-in-your-language/04-everything-else.md, piece 4g: the areas
 * "face-check", "face-check-terms" and "face-check-refusals"). The Face Check Notice, its name and its text, is a
 * legal document and stays English; what is written down when she agrees is the version of it that was shown.
 */
export default async function FaceCheckPage(props: PageProps<"/face-check">) {
  const query = await props.searchParams;
  /** No call in the address: the check that lifts a hold. */
  const hold = query.call === undefined;
  const callId = hold ? NO_CALL : typeof query.call === "string" ? query.call.toLowerCase() : "?";
  const known = hold || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(callId);
  const here = hold ? HOLD_CHECK_PAGE : faceCheckPage(callId);
  // Someone who has to log in first (the phone's browser may not know her) comes back to this page.
  const user = await requireActiveUser(known ? here : undefined);
  const now = new Date();
  const found = known ? await faceCheckFor(user.id, callId, now) : null;
  if (!found) notFound();
  const notice = readNotice("/face-check", query);
  const { state } = found;
  const version = currentVersion("face-check-notice", now);
  const language = await viewerLanguage();
  const said = faceSaidIn(language);
  const { own, terms, refusals } = said;
  const backHref = hold ? "/host" : `/calls/${callId}`;
  const back = (
    <p className="mt-4 text-sm">
      <Link href={backHref} className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
        {hold ? said.shared.backToHosting : own.backToCall}
      </Link>
    </p>
  );
  /** While a person compares by eye: she said no where she may, or her new ID shows another ID than her first. */
  const personCompares = say(refusals.holdSaidNo, { supportEmail: SUPPORT_EMAIL }, language);

  return (
    <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
      <h1 className="text-2xl font-semibold">{own.title}</h1>
      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}
      {state.kind === "done" ? (
        <div data-face-check="done">
          <p className="mt-4 text-sm text-green-700">{refusals.done}</p>
          {back}
          <p className="mt-3 text-sm opacity-70">{faceDoneFromAppSaid(said)}</p>
        </div>
      ) : state.kind === "no_tries" ? (
        <p className="mt-4 text-sm" data-face-check="no-tries">
          {hold ? say(refusals.holdNoTries, { tries: FACE_TRIES, supportEmail: SUPPORT_EMAIL }, language) : faceNoTriesSaid(said, SUPPORT_EMAIL)}
        </p>
      ) : state.kind === "new_id" ? (
        // Stripe no longer has the picture of her face: the ID check again stands for this check (plans/179, part 2).
        <div data-face-check="new-id">
          <p className="mt-4 text-sm">{hold ? refusals.holdNewIdNeeded : refusals.newIdNeeded}</p>
          <p className="mt-4 text-sm">
            <Link href={`/identity?next=${encodeURIComponent(here)}`} className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
              {own.newIdButton}
            </Link>
          </p>
        </div>
      ) : state.kind === "by_eye_waits" ? (
        <p className="mt-4 text-sm" data-face-check="by-eye-waits">
          {hold ? personCompares : say(refusals.byEyeWaits, { supportEmail: SUPPORT_EMAIL }, language)}
        </p>
      ) : state.kind === "said_no" ? (
        <p className="mt-4 text-sm" data-face-check="said-no">
          {personCompares}
        </p>
      ) : state.kind !== "needed" ? (
        <div data-face-check="not-needed">
          <p className="mt-4 text-sm">{hold ? refusals.holdNotNeeded : refusals.notNeeded}</p>
          {back}
        </div>
      ) : (
        <div data-face-check="needed">
          <p className="mt-4 text-sm">{hold ? terms.whyHold : terms.why}</p>
          {!found.roomOpen ? (
            <p className="mt-3 text-sm">{refusals.notOpenYet}</p>
          ) : (
            <>
              <section aria-label={FACE_NOTICE_NAME} className="mt-4 max-h-80 overflow-y-auto rounded border border-neutral-400 p-3" data-face-check-notice={version.version}>
                <p className="text-sm font-bold">
                  {faceNoticeTitleSaid(said, version.draft)}{" "}
                  <Link href={versionHref("face-check-notice", version.version)} target="_blank" className="font-normal underline underline-offset-2">
                    {said.shared.noticeOpen}
                  </Link>
                </p>
                <LegalText blocks={parse(textOf("face-check-notice", version.version) ?? "", linkFor).blocks} />
              </section>
              <FaceCheckSteps
                callId={callId}
                backHref={backHref}
                noticeVersion={version.version}
                agreed={found.agreed}
                {...faceCheckBrowserSettings()}
                words={{
                  agree: faceAgreeSaid(said),
                  start: own.start,
                  tries: hold ? holdTriesShown(said, state.triesLeft) : faceTriesShown(said, state.triesLeft),
                  done: hold ? refusals.holdDone : refusals.done,
                  doneFromApp: faceDoneFromAppSaid(said),
                  backToCall: hold ? said.shared.backToHosting : own.backToCall,
                  notReached: say(said.shared.unreachable, { app: APP_NAME }, language),
                  cameraProblem: own.cameraProblem,
                  loading: words(language, "call").loading,
                }}
              />
              {/* How to say no (decision 34). Only a host based where she may say no and still enter gets the button. */}
              <p className="mt-6 text-sm opacity-70">{hold ? (found.mayDecline ? terms.noHoldByEye : terms.noHoldElsewhere) : found.mayDecline ? terms.noByEye : terms.noElsewhere}</p>
              {found.mayDecline && (
                <form action={enterWithout} className="mt-2">
                  <input type="hidden" name="call" value={callId} />
                  <button type="submit" className="rounded border border-neutral-400 px-3 py-1.5 text-sm" data-face-check-decline>
                    {hold ? terms.compareByEye : terms.enterWithout}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      )}
    </SitePage>
  );
}
