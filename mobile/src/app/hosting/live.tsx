import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Share } from "react-native";
import type { AppHosting } from "../../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import { isHosting } from "@/lib/hosting-rules";
import { useWords } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { BackLink, Button, Loading, Page, Problem, TextLink, Title } from "@/ui/pieces";

/**
 * "My page is ready:": the last screen of the guided way after a new profile (the founder, 27 December 2026), as on
 * the website's `/start`. Her page's address, which is the link to her page (as a customer sees it, in the app;
 * the founder, 28 December 2026, in place of a button "Look at my page"), "Share my link" into the phone's own
 * share sheet, and "Continue" to the Hosting screen, where the button of step 3 stands.
 *
 * Only for a page that is open to everyone: the server says so by sending its address to share. Someone whose
 * page is not (yet, or no longer) is led to the Hosting screen. Nothing is called live before the server has said
 * so: until then the screen has no heading, and what an earlier look showed is taken away while it is read again.
 */
export default function PageIsLiveScreen() {
  const { refresh: askOpening } = useOpening();
  const said = useWords("hosting").screens;
  const shareLabel = useWords("share-link").button;
  const goOn = useWords("sign-in").goOn;
  const [page, setPage] = useState<AppHosting | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const newest = useRef(0);

  const read = useCallback(async () => {
    const mine = ++newest.current;
    setPage(null);
    setProblem(null);
    const answer = await ask<AppHosting>("/api/app/hosting");
    if (mine !== newest.current) return;
    if (answer.ok && isHosting(answer.data)) {
      // Not open to everyone: there is nothing to look at or to share, so on to the Hosting screen.
      if (!answer.data.profile?.shareUrl) return router.dismissTo("/hosting");
      setPage(answer.data);
      setProblem(null);
      return;
    }
    setProblem(answer.ok ? unreachable() : answer.message);
    if (!answer.ok && answer.code !== "unreachable") void askOpening();
  }, [askOpening]);

  useFocusEffect(
    useCallback(() => {
      void read();
      // An answer that comes after she has left this screen leads nowhere.
      return () => {
        newest.current += 1;
      };
    }, [read]),
  );

  const back = () => (router.canGoBack() ? router.back() : router.replace("/hosting"));
  const profile = page?.profile ?? null;
  const address = profile?.shareUrl ?? null;
  if (!profile || !address) {
    return (
      <Page>
        <BackLink onBack={back} />
        {problem ? <Problem words={problem} onRetry={() => void read()} /> : <Loading />}
      </Page>
    );
  }

  return (
    <Page>
      <BackLink onBack={back} />
      {/* Heading and address in the middle, the address blue (the founder, 29 December 2026), as on the website. */}
      <Title centred>{said.live}</Title>
      <TextLink address label={address.replace(/^https?:\/\//, "")} onPress={() => router.push({ pathname: "/h/[handle]", params: { handle: profile.handle } })} />
      <Button label={shareLabel} kind="plain" onPress={() => void Share.share({ message: address }).catch(() => {})} />
      <Button label={goOn} onPress={() => router.dismissTo("/hosting")} />
    </Page>
  );
}
