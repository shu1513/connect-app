import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AppWelcome, AppWelcomeDone } from "../../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import { deleteLink } from "@/lib/delete-rules";
import { useLanguage, useWords } from "@/lib/language";
import { forgetHomeWord, useHomeWord } from "@/lib/home-word";
import { useOpening } from "@/lib/opening";
import { gotThrough } from "@/lib/opening-rules";
import { openWebsite } from "@/lib/website";
import { isWelcome } from "@/lib/where-rules";
import { AgreementWords } from "@/ui/agreement-words";
import { Button, Loading, MarkedWords, Notice, Page, Problem, TextLink, Tick, Words } from "@/ui/pieces";
import { say } from "../../../../src/lib/home/say";

/** The phone's own time zone, as the phone names it; null if it will not say. */
function phoneTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

/**
 * The last step of signing up (plans/45-phone-apps/03-signing-in.md): "I am 18 or older", and, by
 * pressing the button, the general documents the server names (plans/46-agreements-live.md,
 * decision 7). Shown once, and again when one of those documents has a new version; and to a
 * host when the Host Agreement has one (plans/91): then with no tick, only the button. The words
 * are the server's, the same as on the website. The server writes it, with its own clock,
 * exactly as the website's form does. The app sends the tick, and the name and version of each
 * document it showed; if those are no longer the ones in effect the server says so, and the app
 * asks for the step again and shows the new ones.
 *
 * Nobody is asked for a time zone here. The app sends the phone's own along; the server keeps a
 * zone the person has saved already, and it can be changed later under "Account".
 *
 * The sentence that names the documents sits right above the button, and each name opens the
 * exact version the button accepts. That is what makes pressing it an acceptance.
 *
 * Whenever the server says this person does not belong on this screen (the step is done, the
 * sign-in ran out, this copy is too old), the app asks the opening question again, and that
 * answer moves her to where she belongs. If that question cannot be asked, the screen says so
 * and offers to try again; it is never left waiting with no way on.
 */
export default function Welcome() {
  const { opening, refresh, leave } = useOpening();
  const toDelete = opening.kind === "ready" ? deleteLink(opening.start) : null;
  const [step, setStep] = useState<AppWelcome | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [adult, setAdult] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  // A sentence kept for the screen a person is sent back to (lib/home-word.ts): said here once, gone when this screen is left.
  const sentHere = useHomeWord();
  const language = useLanguage();
  const app = useWords("app");
  const signIn = useWords("sign-in");
  const welcome = useWords("welcome");
  const frame = useWords("frame");
  // Said only if the step is done and the app, for once, did not move on by itself: the screen that says it has that button.
  const stillHere = say(app.stillHere, { button: app.tryAgain }, language);
  useFocusEffect(useCallback(() => () => forgetHomeWord(), []));

  /** The server decides where this person belongs. True when it was asked; false (and said on the screen) when it could not be. */
  const sortOut = useCallback(async () => {
    const now = await refresh();
    // A whole answer, or a refusal of Connect's own, moves her on. Half an answer, or none, does not: say so.
    if (gotThrough(now)) return true;
    setFailed(now.ok ? unreachable() : now.message || unreachable());
    return false;
  }, [refresh]);

  const load = useCallback(async () => {
    const answer = await ask<AppWelcome>("/api/app/welcome");
    if (!answer.ok) {
      if (answer.code === "unreachable") setFailed(answer.message);
      // A refusal: no longer signed in, no longer confirmed, or this copy is too old.
      else if (await sortOut()) setFailed(answer.message);
      return;
    }
    // Half an answer is treated as not reaching Connect: say so, and offer to try again.
    if (!isWelcome(answer.data)) {
      setFailed(unreachable());
      return;
    }
    if (answer.data.done) {
      // The step is done, so this screen is about to go. Should it still be here (a newer question got in between
      // and did not get through), it says so and offers to try again, rather than wait for ever.
      if (await sortOut()) setFailed(stillHere);
      return;
    }
    setFailed(null);
    setStep(answer.data);
  }, [sortOut, stillHere]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the screen's own first question to the server
    void load();
  }, [load]);

  async function submit() {
    if (sending.current || !step || (step.adult && !adult)) return;
    sending.current = true;
    setBusy(true);
    setProblem(null);
    try {
      const agreements = step.agreements.map(({ name, version }) => ({ name, version }));
      const answer = await ask<AppWelcomeDone>("/api/app/welcome", { body: { adult, agreements, timeZone: phoneTimeZone() } });
      if (answer.ok) {
        if (await sortOut()) setFailed(stillHere);
      } else if (answer.code === "not_valid") {
        setProblem(answer.message);
        // The documents may have a new version since this screen was opened: ask for the step again, so the ones
        // shown are the ones in effect. (A missing tick is said the same way and changes nothing here.)
        await load();
      } else if (answer.code === "unreachable") setProblem(answer.message);
      // Any other refusal means she no longer belongs here: the opening question says where she does.
      else if (await sortOut()) setProblem(answer.message);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  if (failed) {
    return (
      <Problem
        words={failed}
        onRetry={() => {
          setFailed(null);
          void load();
        }}
      />
    );
  }
  if (!step) return <Loading />;
  return (
    <Page title={step.title} said={sentHere}>
      {/* Why the person is back here, when "Delete my account" was switched off under their finger. Said once. */}
      {sentHere ? <Notice>{sentHere}</Notice> : null}
      <Words soft>{step.words}</Words>
      {step.adult ? <Tick label={signIn.adult} checked={adult} onChange={setAdult} /> : null}
      {problem ? <Notice>{problem}</Notice> : null}
      <AgreementWords step={step} />
      <Button label={step.button} busy={busy} disabled={step.adult && !adult} onPress={() => void submit()} />
      <MarkedWords soft sentence={signIn.privacy} links={{ privacy: () => void openWebsite("/privacy") }} />
      <TextLink
        label={`${welcome.notYou} ${frame.signOut}`}
        onPress={() =>
          void leave().then((out) => {
            if (!out) setProblem(app.signOutFailed);
          })
        }
      />
      {/* Someone who came back only to delete their account does not have to accept new terms first (part 19). */}
      {toDelete ? <TextLink label={toDelete} onPress={() => router.push("/delete-account")} /> : null}
    </Page>
  );
}
