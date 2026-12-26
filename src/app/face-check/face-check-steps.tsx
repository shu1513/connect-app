"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useState } from "react";

/**
 * "Loading…" in the reader's language, for the moment Amazon's screen is being fetched. That line is drawn by the
 * loader itself, which is handed nothing, so the word reaches it this way (plans/171, part 4, piece 4g).
 */
const LoadingWord = createContext("");

function Waiting() {
  return <p className="mt-4 text-sm opacity-70">{useContext(LoadingWord)}</p>;
}

const Liveness = dynamic(() => import("./liveness"), { ssr: false, loading: Waiting });

/**
 * The sentences this part shows, made on the server in the reader's language (they name the support address, which
 * only the server knows). `loading`: "Loading…", the word of a call's page (the area "call").
 */
export type FaceCheckStepWords = { agree: string; start: string; /** Null before a first try is used. */ tries: string | null; done: string; doneFromApp: string; backToCall: string; notReached: string; cameraProblem: string; loading: string };

/**
 * The steps of one face check on its page (plans/62-stand-in-hosts.md, part 4): the box that must be ticked (for a
 * host who has not agreed to the notice in effect), "Start", Amazon's own screen, and what came of it. Every
 * decision is the server's: this part only asks and shows.
 */
export function FaceCheckSteps(props: { /** The call the check is for; "" for the check a host on hold starts from her own pages. */ callId: string; /** Where the button under "Done" leads. */ backHref: string; noticeVersion: string; agreed: boolean; region: string; identityPoolId: string; words: FaceCheckStepWords }) {
  const { words } = props;
  const router = useRouter();
  const [ticked, setTicked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [session, setSession] = useState<{ sessionId: string; attempt: string; proof: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tries, setTries] = useState(words.tries);
  const [stage, setStage] = useState<"ask" | "done" | "over">("ask");

  async function post(path: string, body: unknown): Promise<{ ok: boolean; body: Record<string, unknown> }> {
    try {
      const response = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      return { ok: response.ok, body: (await response.json().catch(() => ({}))) as Record<string, unknown> };
    } catch {
      return { ok: false, body: { error: words.notReached } };
    }
  }

  async function start() {
    setBusy(true);
    setNotice(null);
    const answer = await post("/api/face-check/start", { callId: props.callId, agreed: props.agreed || ticked, shown: props.noticeVersion });
    setBusy(false);
    if (answer.ok && typeof answer.body.sessionId === "string" && typeof answer.body.attempt === "string" && typeof answer.body.proof === "string") setSession({ sessionId: answer.body.sessionId, attempt: answer.body.attempt, proof: answer.body.proof });
    else {
      setNotice(typeof answer.body.error === "string" ? answer.body.error : words.notReached);
      // What is asked of her may have changed (the ID check again, in the place of the face check): the page is read anew.
      router.refresh();
    }
  }

  /** Amazon's screen has the video: the server is asked how it came out. */
  async function finish() {
    if (!session) return;
    const answer = await post("/api/face-check/finish", { callId: props.callId, ...session });
    setSession(null);
    if (!answer.ok) {
      setNotice(typeof answer.body.error === "string" ? answer.body.error : words.notReached);
      router.refresh();
      return;
    }
    if (answer.body.outcome === "done") return setStage("done");
    setNotice(typeof answer.body.message === "string" ? answer.body.message : null);
    if (typeof answer.body.tries === "string") setTries(answer.body.tries);
    if (answer.body.outcome === "failed" && answer.body.triesLeft === 0) setStage("over");
  }

  if (stage === "done") {
    return (
      <div className="mt-4 text-sm" data-face-check="done">
        <p className="text-green-700">{words.done}</p>
        <p className="mt-3">
          <Link href={props.backHref} className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
            {words.backToCall}
          </Link>
        </p>
        <p className="mt-3 opacity-70">{words.doneFromApp}</p>
      </div>
    );
  }
  if (session) {
    return (
      <div className="mt-4">
        <LoadingWord.Provider value={words.loading}>
          <Liveness
            sessionId={session.sessionId}
            region={props.region}
            identityPoolId={props.identityPoolId}
            onDone={finish}
            onStopped={() => {
              setSession(null);
              setNotice(words.cameraProblem);
            }}
          />
        </LoadingWord.Provider>
      </div>
    );
  }
  return (
    <div className="mt-4 text-sm">
      {notice && (
        <p role="alert" className="rounded border border-neutral-400 p-3">
          {notice}
        </p>
      )}
      {stage === "ask" && (
        <>
          {!props.agreed && (
            <label className="mt-3 flex items-start gap-2" data-face-check-agree>
              <input type="checkbox" checked={ticked} onChange={(event) => setTicked(event.target.checked)} className="mt-1" />
              <span>{words.agree}</span>
            </label>
          )}
          <button type="button" onClick={start} disabled={busy || (!props.agreed && !ticked)} className="mt-3 rounded bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50">
            {words.start}
          </button>
          {tries && <span className="ms-3 opacity-70" data-face-tries>{tries}</span>}
        </>
      )}
    </div>
  );
}
