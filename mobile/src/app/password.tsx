import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import type { AppAccount } from "../../../src/lib/app-door/types";
import { isAccount } from "@/lib/account-rules";
import { ask, unreachable } from "@/lib/api";
import { changePassword } from "@/lib/auth";
import { newPasswordProblem } from "@/lib/auth-rules";
import { useLanguage, useWords } from "@/lib/language";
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
 * - This phone registers for notifications again: its registration named the old sign-in, and the
 *   server sends nothing to a phone whose sign-in is gone. That is asked for the moment the change
 *   is known, before anything else, so it is done also when she leaves this screen at once.
 * - The account is read once more with the fresh sign-in. Only if that reading says she is signed
 *   out (the fresh sign-in did not reach the phone) is she sent to the sign-in screen, by the
 *   opening question, as on every screen.
 *
 * When no clear answer came back, the password may have been changed or not. Both of the above
 * are done all the same, and the screen says that it could not tell, never "try again".
 *
 * As soon as the server says this person may not read the account (signed out, "18 and terms"
 * owed again, this copy too old), the form and what was typed into it are taken off the screen.
 *
 * The form's words and its two limits are the server's, read with the account.
 */
export default function PasswordScreen() {
  const { refresh: askOpening } = useOpening();
  const me = useStart()?.me ?? null;
  const [words, setWords] = useState<AppAccount["password"] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** One sending at a time, whether it was the button or the keyboard's own "done" that asked. */
  const sending = useRef(false);
  const language = useLanguage();
  const signIn = useWords("sign-in");
  const app = useWords("app");

  /** Reads the account as whoever is signed in now. Gives back whether Connect says nobody is (or that this person does not belong here). */
  const read = useCallback(async (): Promise<"read" | "refused" | "not_reached"> => {
    const answer = await ask<AppAccount>("/api/app/account");
    if (answer.ok && isAccount(answer.data)) {
      setWords(answer.data.password);
      setFailed(null);
      return "read";
    }
    if (!answer.ok && answer.code !== "unreachable") {
      // Not for this person as things stand (signed out, this copy too old). The form and what was typed go at
      // once, whether or not the opening question then gets through; that question says where they belong.
      setWords(null);
      setCurrent("");
      setNext("");
      setProblem(null);
      setSaid(null);
      setFailed(answer.message);
      void askOpening();
      return "refused";
    }
    setFailed(answer.ok ? unreachable() : answer.message);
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
    const short = newPasswordProblem(next, words, { signIn, app, language });
    if (short) {
      setProblem(short);
      return;
    }
    sending.current = true;
    setBusy(true);
    setProblem(null);
    setSaid(null);
    try {
      const outcome = await changePassword(current, next);
      if (outcome.kind === "wrong") {
        setProblem(words.wrong);
        return;
      }
      // Changed, or perhaps changed: the registration for notifications named the old sign-in. Asked for at once,
      // before the reading below, and whether or not this screen is still in front when its turn comes. (It looks
      // itself who is signed in by then.)
      if (outcome.kind !== "problem") void registerPhoneAfresh(me.id);
      // The account is read with whatever sign-in the phone holds now. If that says "signed out", the form goes
      // and the opening question moves her to the sign-in screen.
      const now = await read();
      if (now === "refused") return;
      if (outcome.kind === "problem") {
        setProblem(outcome.words);
        return;
      }
      if (outcome.kind === "unknown") {
        // No clear answer: said as that. What she typed stays, so she can see what she asked for.
        setProblem(words.notKnown);
        return;
      }
      setCurrent("");
      setNext("");
      setSaid(words.changed);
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
        <Title>{signIn.password}</Title>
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
