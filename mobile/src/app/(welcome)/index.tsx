import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AppWelcome, AppWelcomeDone } from "../../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { deleteLink } from "@/lib/delete-rules";
import { forgetHomeWord, useHomeWord } from "@/lib/home-word";
import { useOpening } from "@/lib/opening";
import { gotThrough } from "@/lib/opening-rules";
import { openWebsite } from "@/lib/website";
import { firstTimeZone, isWelcome, zonesMatching } from "@/lib/where-rules";
import { Button, Card, Field, Heading, Loading, Notice, Page, Problem, TextLink, Tick, Words } from "@/ui/pieces";

/** Said only if the step is done and the app, for once, did not move on by itself. */
const STILL_HERE = "That is done. Press \"Try again\" to carry on.";

/** The phone's own time zone, as the phone names it; null if it will not say. */
function phoneTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

/**
 * The last step of signing up (plans/45-phone-apps/03-signing-in.md): "I am 18 or older", the
 * time zone, and, by pressing the button, the general documents the server names
 * (plans/46-agreements-live.md, decision 7). Shown once, and again when one of those documents
 * has a new version. The server writes it, with its own clock, exactly as the website's form
 * does. The app sends the tick, the time zone, and the name and version of each document it
 * showed; if those are no longer the ones in effect the server says so, and the app asks for the
 * step again and shows the new ones.
 *
 * The sentence that names the documents sits right above the button, and each name opens the
 * exact version the button accepts. That is what makes pressing it an acceptance. A version that
 * is announced and not yet in effect is said above that sentence, in fixed words from the server
 * (plans/45-phone-apps/09a-what-is-built-put-right.md, decision 7); pressing the button accepts
 * nothing of it.
 *
 * Whenever the server says this person does not belong on this screen (the step is done, the
 * sign-in ran out, this copy is too old), the app asks the opening question again, and that
 * answer moves her to where she belongs. If that question cannot be asked, the screen says so
 * and offers to try again; it is never left waiting with no way on.
 */
export default function Welcome() {
  const { opening, refresh, leave } = useOpening();
  const name = opening.kind === "ready" ? (opening.start.me?.name ?? "") : "";
  const toDelete = opening.kind === "ready" ? deleteLink(opening.start) : null;
  const [step, setStep] = useState<AppWelcome | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [adult, setAdult] = useState(false);
  const [zone, setZone] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  // A sentence kept for the screen a person is sent back to (lib/home-word.ts): said here once, gone when this screen is left.
  const sentHere = useHomeWord();
  useFocusEffect(useCallback(() => () => forgetHomeWord(), []));

  /** The server decides where this person belongs. True when it was asked; false (and said on the screen) when it could not be. */
  const sortOut = useCallback(async () => {
    const now = await refresh();
    // A whole answer, or a refusal of Connect's own, moves her on. Half an answer, or none, does not: say so.
    if (gotThrough(now)) return true;
    setFailed(now.ok ? UNREACHABLE : now.message || UNREACHABLE);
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
      setFailed(UNREACHABLE);
      return;
    }
    if (answer.data.done) {
      // The step is done, so this screen is about to go. Should it still be here (a newer question got in between
      // and did not get through), it says so and offers to try again, rather than wait for ever.
      if (await sortOut()) setFailed(STILL_HERE);
      return;
    }
    const first = firstTimeZone(answer.data.timeZone, phoneTimeZone(), answer.data.timeZones);
    // A zone she chose by hand stays when the step is asked for again (after a refusal), as long as it is still on
    // the list: the second press must not save a different zone from the one on the screen.
    const zones = answer.data.timeZones;
    setZone((chosen) => (chosen && zones.includes(chosen) ? chosen : first));
    setChoosing((open) => (first === null ? true : open));
    setFailed(null);
    setStep(answer.data);
  }, [sortOut]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the screen's own first question to the server
    void load();
  }, [load]);

  async function submit() {
    if (sending.current || !step || !adult || !zone) return;
    sending.current = true;
    setBusy(true);
    setProblem(null);
    try {
      const agreements = step.agreements.map(({ name, version }) => ({ name, version }));
      const answer = await ask<AppWelcomeDone>("/api/app/welcome", { body: { adult, agreements, timeZone: zone } });
      if (answer.ok) {
        if (await sortOut()) setFailed(STILL_HERE);
      } else if (answer.code === "not_valid") {
        setProblem(answer.message);
        // The documents may have a new version since this screen was opened: ask for the step again, so the ones
        // shown are the ones in effect. (A missing tick or time zone is said the same way and changes nothing here.)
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
  const found = zonesMatching(typed, step.timeZones);
  return (
    <Page title={step.returning ? "We have updated our terms" : "One last step"} said={sentHere}>
      {/* Why the person is back here, when "Delete my account" was switched off under their finger. Said once. */}
      {sentHere ? <Notice>{sentHere}</Notice> : null}
      <Words soft>{step.returning ? `${name}, please read the current terms and accept them to carry on.` : `Welcome, ${name}. Your email address is confirmed.`}</Words>
      <Tick label="I am 18 or older." checked={adult} onChange={setAdult} />
      <Card>
        <Heading>Your time zone</Heading>
        <Words soft>Used for the times in your emails.</Words>
        <Words>{zone ? zone.replace(/_/g, " ") : "Not chosen yet."}</Words>
        {choosing ? (
          <>
            <Field label="Find your time zone" value={typed} onChangeText={setTyped} autoCapitalize="none" autoCorrect={false} placeholder="A city, for example London" />
            {found.map((name) => (
              <Button
                key={name}
                label={name.replace(/_/g, " ")}
                kind="plain"
                onPress={() => {
                  setZone(name);
                  setChoosing(false);
                  setTyped("");
                }}
              />
            ))}
            {typed.trim() && found.length === 0 ? <Words soft>No time zone with that name. Try the nearest large city.</Words> : null}
          </>
        ) : (
          <Button label="Change" kind="plain" onPress={() => setChoosing(true)} />
        )}
      </Card>
      {problem ? <Notice>{problem}</Notice> : null}
      {/* A version that is announced and not yet in effect, said above the button in the server's fixed words. Its
          link is one of the step's document links, and opens as they do. What is accepted below is today's version. */}
      {step.coming.map((coming) => (
        <Card key={`${coming.name}@${coming.version}`}>
          <Words>{coming.words}</Words>
          <TextLink label={coming.link} onPress={() => void openWebsite(coming.href)} />
        </Card>
      ))}
      <Words>{step.returning ? "By pressing the button you agree to the updated:" : "By finishing sign-up you agree to the:"}</Words>
      {step.agreements.map((agreement) => (
        <TextLink key={agreement.name} label={agreement.title} onPress={() => void openWebsite(agreement.href)} />
      ))}
      <Button label={step.returning ? "Accept the updated terms" : "Finish sign-up"} busy={busy} disabled={!adult || !zone} onPress={() => void submit()} />
      <Words soft>Our Privacy Policy explains what we do with your information.</Words>
      <TextLink label="Read the Privacy Policy" onPress={() => void openWebsite("/privacy")} />
      <TextLink
        label="Not you? Sign out"
        onPress={() =>
          void leave().then((out) => {
            if (!out) setProblem("Signing out did not work on this phone. Please try again.");
          })
        }
      />
      {/* Someone who came back only to delete their account does not have to accept new terms first (part 19). */}
      {toDelete ? <TextLink label={toDelete} onPress={() => router.push("/delete-account")} /> : null}
    </Page>
  );
}
