import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import type { AppDeleteAccount, AppDeleteDone } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { isDeleteAccount, isDeleteDone, keepForFront } from "@/lib/delete-rules";
import { useOpening, useStart } from "@/lib/opening";
import { nobodySignedIn } from "@/lib/opening-rules";
import { whereFor } from "@/lib/where-rules";
import { sayOnHome } from "@/lib/home-word";
import { BackLink, Button, Card, Field, Loading, Notice, Page, Problem, TextLink, Tick, Title, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";

/**
 * "Delete your account" (plans/45-phone-apps/19-deleting-your-account.md): what will happen, to
 * read first; then the tick, the password, and the press. For good: there is no way back.
 *
 * Every sentence is the server's, read afresh each time the screen is opened. The app sends the
 * tick, the password and (for an account with a second sign-in step) a code; whose account is
 * deleted is the sign-in's to say, on the server, and nothing here names an account.
 *
 * After the press:
 * - done: the phone is wiped of what it kept, as "Sign out" does, and the first screen says the
 *   server's sentence;
 * - refused (a wrong password, too many tries): the server's sentence, and the screen stays;
 * - no answer: it may have been done or not. The screen says the sentence the server handed over
 *   for exactly that, and the opening question is asked, which says who is signed in now.
 *
 * Open to someone at the "18 and terms" step too: a person who came back only to delete does not
 * have to accept new terms first. The two ways on (to a membership, to "Your earnings") are only
 * drawn for someone who has the rest of the app.
 */
export default function DeleteAccountScreen() {
  const { refresh: askOpening, leave, signedInNow } = useOpening();
  const start = useStart();
  const atHome = start ? whereFor(start) === "home" : false;
  const [page, setPage] = useState<AppDeleteAccount | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [understood, setUnderstood] = useState(false);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** One press at a time: two quick presses are one request. */
  const sending = useRef(false);
  const newest = useRef(0);

  const read = useCallback(async () => {
    const mine = ++newest.current;
    const answer = await ask<AppDeleteAccount>("/api/app/account/delete");
    if (mine !== newest.current) return;
    if (answer.ok && isDeleteAccount(answer.data)) {
      setPage(answer.data);
      setFailed(null);
      return;
    }
    // Nothing from an earlier reading stays on the screen: what deleting does is only ever shown as it stands now.
    setPage(null);
    setFailed(answer.ok ? UNREACHABLE : answer.message);
    // Not for this person as things stand (signed out, switched off, this copy too old): the opening question says where they belong.
    if (!answer.ok && answer.code !== "unreachable") void askOpening();
  }, [askOpening]);

  useFocusEffect(
    useCallback(() => {
      void read();
      return () => {
        // Leaving the screen (to a membership, to the earnings): what it showed may change there, so it is read
        // afresh on coming back, behind the waiting sign. An answer still on its way is no longer used.
        newest.current++;
        setPage(null);
        setFailed(null);
      };
    }, [read]),
  );

  async function submit() {
    // The person this press is made as. An answer that comes back after somebody else has signed in on this phone is not acted on.
    const askedAs = start?.me?.id ?? null;
    if (sending.current || !page || !askedAs || !understood || !password || (page.codeLabel !== null && !code)) return;
    sending.current = true;
    setBusy(true);
    setProblem(null);
    try {
      const answer = await ask<AppDeleteDone>("/api/app/account/delete", { body: { understood: true, password, ...(page.codeLabel !== null ? { code } : {}) } });
      if (answer.ok && isDeleteDone(answer.data)) {
        // The answer is only acted on while the person who pressed is still the one signed in on this phone. If
        // they left this screen and signed out, and above all if somebody else has signed in since, nothing is done:
        // nobody is signed out by a late answer, and its sentence is not kept for anybody's first screen.
        if (signedInNow() !== askedAs) return;
        // Deleted. The phone forgets what it kept, as on signing out, and the first screen says the server's sentence.
        keepForFront(answer.data.said);
        if (!(await leave())) void askOpening();
        return;
      }
      if (!answer.ok && answer.code !== "unreachable") {
        // Refused: nothing was deleted, and the sentence says why. What was typed is not kept for a second try.
        setPassword("");
        setCode("");
        setProblem(answer.message);
        // Switched off while the screen was open: the screen closes under the person, so the screen they land on (Home, or
        // the "18 and terms" step) says why, in the server's sentence (plans/61-walk-findings.md).
        if (answer.code === "switched_off") sayOnHome(answer.message);
        // Any refusal but "that cannot be used" means this screen is no longer theirs: the opening question says where they belong.
        if (answer.code !== "not_valid") void askOpening();
        return;
      }
      // No answer, or one that cannot be read: the account may be deleted or not. Said as that, and the server is
      // asked who is signed in. In this order: the sentence is kept first, so that the first screen has it the
      // moment it opens; then, only once the server has said that nobody is signed in, the phone forgets the
      // sign-in it kept, as on signing out. While anything else comes back (somebody is signed in, the server
      // cannot be reached), the kept sign-in stays: the deletion may not have happened.
      keepForFront(page.noAnswer);
      const now = await askOpening();
      if (nobodySignedIn(now)) {
        await leave();
        return;
      }
      keepForFront(null);
      setPassword("");
      setCode("");
      setProblem(page.noAnswer);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  if (!page) {
    return (
      <Page>
        <BackLink onBack={back} />
        {failed ? <Problem words={failed} onRetry={() => void read()} /> : <Loading />}
      </Page>
    );
  }
  return (
    <Page>
      <BackLink onBack={back} />
      <Title>{page.title}</Title>
      <Words>{page.lead}</Words>
      <Card>
        {page.now.map((parts, at) => (
          <Sentence key={at} parts={parts} />
        ))}
      </Card>
      {page.fourteen.map((one, at) => {
        const { membershipId, open } = one;
        return (
          <Card key={at}>
            <Sentence parts={one.words} />
            <Words>{one.then}</Words>
            {atHome && membershipId && open ? <TextLink label={open} onPress={() => router.push({ pathname: "/memberships/[id]", params: { id: membershipId } })} /> : null}
          </Card>
        );
      })}
      {page.earnings ? (
        <Card>
          <Words>{page.earnings}</Words>
          {atHome && page.toEarnings ? <Button label={page.toEarnings} kind="plain" onPress={() => router.push("/hosting/earnings")} /> : null}
        </Card>
      ) : null}
      {page.general.map((sentence) => (
        <Words key={sentence}>{sentence}</Words>
      ))}
      {page.wiped.map((sentence) => (
        <Words key={sentence} soft>
          {sentence}
        </Words>
      ))}
      <Tick label={page.tick} checked={understood} onChange={setUnderstood} />
      <Field label={page.passwordLabel} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="current-password" textContentType="password" />
      {page.codeLabel !== null ? <Field label={page.codeLabel} value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={8} /> : null}
      {problem ? <Notice>{problem}</Notice> : null}
      <Button label={page.button} busy={busy} disabled={!understood || !password || (page.codeLabel !== null && !code)} onPress={() => void submit()} />
    </Page>
  );
}
