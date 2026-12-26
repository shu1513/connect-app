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
import { FACE_NOTICE_NAME, faceAgreeSaid, faceCheckPage, faceDoneFromAppSaid, faceNoticeTitleSaid, faceNoTriesSaid, faceTriesShown } from "@/lib/safety/face-words";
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
 * In the reader's language (plans/171-the-app-in-your-language/04-everything-else.md, piece 4g: the areas
 * "face-check", "face-check-terms" and "face-check-refusals"). The Face Check Notice, its name and its text, is a
 * legal document and stays English; what is written down when she agrees is the version of it that was shown.
 */
export default async function FaceCheckPage(props: PageProps<"/face-check">) {
  const query = await props.searchParams;
  const callId = typeof query.call === "string" ? query.call.toLowerCase() : "";
  const known = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(callId);
  // Someone who has to log in first (the phone's browser may not know her) comes back to this page.
  const user = await requireActiveUser(known ? faceCheckPage(callId) : undefined);
  const now = new Date();
  const found = known ? await faceCheckFor(user.id, callId, now) : null;
  if (!found) notFound();
  const notice = readNotice("/face-check", query);
  const { state } = found;
  const version = currentVersion("face-check-notice", now);
  const language = await viewerLanguage();
  const said = faceSaidIn(language);
  const { own, terms, refusals } = said;
  const back = (
    <p className="mt-4 text-sm">
      <Link href={`/calls/${callId}`} className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
        {own.backToCall}
      </Link>
    </p>
  );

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
          {faceNoTriesSaid(said, SUPPORT_EMAIL)}
        </p>
      ) : state.kind === "new_id" ? (
        // Stripe no longer has the picture of her face: the ID check again stands for this check (plans/179, part 2).
        <div data-face-check="new-id">
          <p className="mt-4 text-sm">{refusals.newIdNeeded}</p>
          <p className="mt-4 text-sm">
            <Link href={`/identity?next=${encodeURIComponent(faceCheckPage(callId))}`} className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
              {own.newIdButton}
            </Link>
          </p>
        </div>
      ) : state.kind === "by_eye_waits" ? (
        <p className="mt-4 text-sm" data-face-check="by-eye-waits">
          {say(refusals.byEyeWaits, { supportEmail: SUPPORT_EMAIL }, language)}
        </p>
      ) : state.kind !== "needed" ? (
        <div data-face-check="not-needed">
          <p className="mt-4 text-sm">{refusals.notNeeded}</p>
          {back}
        </div>
      ) : (
        <div data-face-check="needed">
          <p className="mt-4 text-sm">{terms.why}</p>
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
                noticeVersion={version.version}
                agreed={found.agreed}
                {...faceCheckBrowserSettings()}
                words={{
                  agree: faceAgreeSaid(said),
                  start: own.start,
                  tries: faceTriesShown(said, state.triesLeft),
                  done: refusals.done,
                  doneFromApp: faceDoneFromAppSaid(said),
                  backToCall: own.backToCall,
                  notReached: say(said.shared.unreachable, { app: APP_NAME }, language),
                  cameraProblem: own.cameraProblem,
                  loading: words(language, "call").loading,
                }}
              />
              {/* How to say no (decision 34). Only a host based where she may say no and still enter gets the button. */}
              <p className="mt-6 text-sm opacity-70">{found.mayDecline ? terms.noByEye : terms.noElsewhere}</p>
              {found.mayDecline && (
                <form action={enterWithout} className="mt-2">
                  <input type="hidden" name="call" value={callId} />
                  <button type="submit" className="rounded border border-neutral-400 px-3 py-1.5 text-sm" data-face-check-decline>
                    {terms.enterWithout}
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
