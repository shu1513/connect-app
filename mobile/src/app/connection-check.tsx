import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { checkWords } from "@/lib/connection-rules";
import { ConnectionCheck } from "@/room/connection-check";
import { BackLink, Page } from "@/ui/pieces";

/**
 * The connection check on a screen of its own, for any time: well before a call
 * (plans/45-phone-apps/09c-the-connection-check.md, decision 3), opened from Account. It starts
 * when the person presses, never by itself: here it takes the camera for itself, so the screen
 * first says that it will.
 */
export default function ConnectionCheckScreen() {
  // With another screen in front, nothing of the check is drawn: it stops, and lets the camera go.
  const [inFront, setInFront] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setInFront(true);
      return () => setInFront(false);
    }, []),
  );
  return (
    <Page title={checkWords("app").start}>
      <BackLink onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      {inFront ? <ConnectionCheck /> : null}
    </Page>
  );
}
