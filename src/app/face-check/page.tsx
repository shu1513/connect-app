import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SitePage } from "@/components/site-page";
import { LegalText } from "@/legal/legal-text";
import { parse } from "@/legal/parse";
import { currentVersion, linkFor, textOf, versionHref } from "@/legal/registry";
import { readNotice } from "@/lib/notice";
import { faceCheckFor } from "@/lib/safety/face-check";
import { faceCheckBrowserSettings } from "@/lib/safety/face-services";
import { FACE_WORDS, faceCheckPage } from "@/lib/safety/face-words";
import { requireActiveUser } from "@/lib/session";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { enterWithout } from "./actions";
import { FaceCheckSteps } from "./face-check-steps";

export const metadata: Metadata = { title: "Face check" };

/**
 * The face check before a call (plans/62-stand-in-hosts.md, part 4): asked only of a host about whom a report
 * "Someone else took my call" is open, before each call, until staff close the report. The website's call screen
 * links here, and the phone app opens this page in the phone's browser (Amazon's screen has no version for the app).
 *
 * The page shows the short Face Check Notice with a box that is not ticked. Without the tick no check is made.
 * To anyone but the host of the call in the address, the page does not exist.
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
  const back = (
    <p className="mt-4 text-sm">
      <Link href={`/calls/${callId}`} className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
        {FACE_WORDS.backToCall}
      </Link>
    </p>
  );

  return (
    <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
      <h1 className="text-2xl font-semibold">{FACE_WORDS.title}</h1>
      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}
      {state.kind === "done" ? (
        <div data-face-check="done">
          <p className="mt-4 text-sm text-green-700">{FACE_WORDS.done}</p>
          {back}
          <p className="mt-3 text-sm opacity-70">{FACE_WORDS.doneFromApp}</p>
        </div>
      ) : state.kind === "no_tries" ? (
        <p className="mt-4 text-sm" data-face-check="no-tries">
          {FACE_WORDS.noTries(SUPPORT_EMAIL)}
        </p>
      ) : state.kind !== "needed" ? (
        <div data-face-check="not-needed">
          <p className="mt-4 text-sm">{FACE_WORDS.notNeeded}</p>
          {back}
        </div>
      ) : (
        <div data-face-check="needed">
          <p className="mt-4 text-sm">{FACE_WORDS.why}</p>
          {!found.roomOpen ? (
            <p className="mt-3 text-sm">{FACE_WORDS.notOpenYet}</p>
          ) : (
            <>
              <section aria-label="Face Check Notice" className="mt-4 max-h-80 overflow-y-auto rounded border border-neutral-400 p-3" data-face-check-notice={version.version}>
                <p className="text-sm font-bold">
                  {FACE_WORDS.noticeTitle(version.draft)}{" "}
                  <Link href={versionHref("face-check-notice", version.version)} target="_blank" className="font-normal underline underline-offset-2">
                    {FACE_WORDS.noticeOpen}
                  </Link>
                </p>
                <LegalText blocks={parse(textOf("face-check-notice", version.version) ?? "", linkFor).blocks} />
              </section>
              <FaceCheckSteps
                callId={callId}
                noticeVersion={version.version}
                agreed={found.agreed}
                {...faceCheckBrowserSettings()}
                words={{ agree: FACE_WORDS.agree, start: FACE_WORDS.start, tries: FACE_WORDS.tries(state.triesLeft), done: FACE_WORDS.done, doneFromApp: FACE_WORDS.doneFromApp, backToCall: FACE_WORDS.backToCall, notReached: FACE_WORDS.notReached, cameraProblem: FACE_WORDS.cameraProblem }}
              />
              {/* How to say no (decision 34). Only a host based where she may say no and still enter gets the button. */}
              <p className="mt-6 text-sm opacity-70">{found.mayDecline ? FACE_WORDS.noByEye : FACE_WORDS.noElsewhere}</p>
              {found.mayDecline && (
                <form action={enterWithout} className="mt-2">
                  <input type="hidden" name="call" value={callId} />
                  <button type="submit" className="rounded border border-neutral-400 px-3 py-1.5 text-sm" data-face-check-decline>
                    {FACE_WORDS.enterWithout}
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
