import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import type { AppAccount } from "../../../src/lib/app-door/types";
import { isAccount } from "@/lib/account-rules";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { changePassword } from "@/lib/auth";
import { newPasswordProblem } from "@/lib/auth-rules";
import { useWatch } from "@/lib/here";
import { useOpening, useStart } from "@/lib/opening";
import { registerPhoneAfresh } from "@/lib/phone-notices";
import { BackLink, Button, Field, Loading, Notice, Page, Problem, Title } from "@/ui/pieces";

/**
 * "Change password" (plans/45-phone-apps/18-the-account-page.md): the current password and a new
 * one, sent to the login tool directly, as the website's form sends them. The login tool checks
 * the current password; nothing here could change a password without it.
 *
 * The server then ends every other sign-in of this person and gives this phone a fresh one, so
 * she stays signed in here. Two things follow on this phone:
 *
 * - The account is read once more with the fresh sign-in. Only if that reading says she is signed
 *   out (the fresh sign-in did not reach the phone) is she sent to the sign-in screen, by the
 *   opening question, as on every screen.
 * - This phone registers for notifications again: its registration named the old sign-in, and the
 *   server sends nothing to a phone whose sign-in is gone.
 *
 * The form's words and its two limits are the server's, read with the account.
 */
export default function PasswordScreen() {
  const { refresh: askOpening } = useOpening();
  const me = useStart()?.me ?? null;
  const watch = useWatch();
  const [words, setWords] = useState<AppAccount["password"] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** One sending at a time, whether it was the button or the keyboard's own "done" that asked. */
  const sending = useRef(false);

  /** Reads the account as whoever is signed in now. Gives back whether Connect says nobody is (or that this person does not belong here). */
  const read = useCallback(async (): Promise<"read" | "refused" | "not_reached"> => {
    const answer = await ask<AppAccount>("/api/app/account");
    if (answer.ok && isAccount(answer.data)) {
      setWords(answer.data.password);
      setFailed(null);
      return "read";
    }
    if (!answer.ok && answer.code !== "unreachable") {
      // Not for this person as things stand (signed out, this copy too old): the opening question says where they are.
      setFailed(answer.message);
      void askOpening();
      return "refused";
    }
    setFailed(answer.ok ? UNREACHABLE : answer.message);
    return "not_reached";
  }, [askOpening]);

  useFocusEffect(
    useCallback(() => {
      void read();
    }, [read]),
  );

  async function submit() {
    if (sending.current || !words || !me || !current || !next) return;
    // What the website's field checks before it sends: the two limits of a new password.
    const short = newPasswordProblem(next, words);
    if (short) {
      setProblem(short);
      return;
    }
    sending.current = true;
    setBusy(true);
    setProblem(null);
    setSaid(null);
    const still = watch();
    try {
      const outcome = await changePassword(current, next);
      if (outcome.kind === "wrong") {
        setProblem(words.wrong);
        return;
      }
      // Changed, or no clear answer (the change may have been made and its answer lost on the way): the account is
      // read with whatever sign-in the phone holds now. If that says "signed out", the opening question moves her
      // to the sign-in screen.
      const now = await read();
      if (outcome.kind === "problem") {
        setProblem(outcome.words);
        return;
      }
      setCurrent("");
      setNext("");
      setSaid(words.changed);
      // The registration for notifications named the old sign-in. Only for the person who pressed, while their
      // screen is still the one in front.
      if (now !== "refused" && still()) void registerPhoneAfresh(me.id);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/account"));
  if (!words) {
    return (
      <Page>
        <BackLink onBack={back} />
        <Title>Password</Title>
        {failed ? <Problem words={failed} onRetry={() => void read()} /> : <Loading />}
      </Page>
    );
  }
  return (
    <Page said={said}>
      <BackLink onBack={back} />
      <Title>{words.title}</Title>
      {said ? <Notice>{said}</Notice> : null}
      <Field label={words.current} value={current} onChangeText={setCurrent} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="current-password" textContentType="password" />
      <Field
        label={words.next}
        value={next}
        onChangeText={setNext}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="new-password"
        textContentType="newPassword"
        maxLength={words.max}
        problem={problem ?? undefined}
        onSubmitEditing={() => void submit()}
      />
      <Button label={words.button} busy={busy} disabled={!current || !next} onPress={() => void submit()} />
    </Page>
  );
}
