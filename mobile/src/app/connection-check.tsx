import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { useWords } from "@/lib/language";
import { ConnectionCheck } from "@/room/connection-check";
import { BackLink, Page, Title } from "@/ui/pieces";

/**
 * The connection check on a screen of its own, for any time: well before a call
 * (plans/45-phone-apps/09c-the-connection-check.md, decision 3), opened from Account. Here it
 * takes the camera for itself, for as long as a check runs.
 */
export default function ConnectionCheckScreen() {
  // The screen's name is the Hosting screen's word for the same check (the area "hosting"): a sentence stands once.
  const name = useWords("hosting").testConnection;
  // With another screen in front, nothing of the check is drawn: it stops, and lets the camera go.
  const [inFront, setInFront] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setInFront(true);
      return () => setInFront(false);
    }, []),
  );
  return (
    <Page>
      <BackLink onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <Title>{name}</Title>
      {inFront ? <ConnectionCheck /> : null}
    </Page>
  );
}
