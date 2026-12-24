import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import type { AppLanguageDone, AppLanguages } from "../../../src/lib/app-door/types";
import { isLanguages, languageChosen } from "@/lib/account-rules";
import { ask, unreachable } from "@/lib/api";
import { useWords } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { BackLink, Loading, Notice, Page, Problem, Tick, Title } from "@/ui/pieces";

/**
 * "Language", from the Account screen (plans/171-the-app-in-your-language/01-the-groundwork.md, piece 1c): the
 * languages a person can choose from, each under its own name, the one in effect ticked.
 *
 * The list and the choice are the server's: English, the languages the founder has opened, and for a founder's
 * account the closed ones too. A choice is kept on the account, as the website keeps it, so it holds on every
 * phone and in the browser. The phone keeps nothing of its own: after a choice the app asks its opening
 * question again, the server names the language now in effect, and every screen is said in it from then on.
 */
export default function LanguageScreen() {
  const { refresh: askOpening } = useOpening();
  const [list, setList] = useState<AppLanguages | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const newest = useRef(0);
  const app = useWords("app");
  const frame = useWords("frame");

  const read = useCallback(async () => {
    const mine = ++newest.current;
    const answer = await ask<AppLanguages>("/api/app/account/language");
    // Only the newest reading counts: one asked before a choice must not put the old tick back.
    if (mine !== newest.current) return;
    if (answer.ok && isLanguages(answer.data)) {
      setList(answer.data);
      setFailed(null);
    } else setFailed(answer.ok ? unreachable() : answer.message);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void read();
    }, [read]),
  );

  async function choose(code: string) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setSaid(null);
    try {
      const answer = await ask<AppLanguageDone>("/api/app/account/language", { body: { language: code } });
      if (answer.ok && languageChosen(answer.data) !== null) {
        // The opening answer names the language now in effect: the app's own screens follow it, this one too.
        await askOpening();
      } else setSaid(answer.ok || answer.code === "unreachable" ? app.notKnown : answer.message);
      // Read again either way: the tick shows what the server has.
      await read();
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/account"));
  if (!list) {
    return (
      <Page>
        <BackLink onBack={back} />
        <Title>{frame.language}</Title>
        {failed ? <Problem words={failed} onRetry={() => void read()} /> : <Loading />}
      </Page>
    );
  }
  return (
    <Page said={said}>
      <BackLink onBack={back} />
      <Title>{list.title}</Title>
      {said ? <Notice>{said}</Notice> : null}
      {failed ? <Notice>{failed}</Notice> : null}
      {list.languages.map((one) => (
        <Tick key={one.code} label={one.name} checked={one.chosen} disabled={busy} onChange={() => (one.chosen ? undefined : void choose(one.code))} />
      ))}
    </Page>
  );
}
