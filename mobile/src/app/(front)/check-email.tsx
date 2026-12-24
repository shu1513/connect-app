import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { checkEmailStep, forgetStep, sendConfirmationAgain } from "@/lib/auth";
import { useLanguage, useWords } from "@/lib/language";
import { say } from "../../../../src/lib/home/say";
import { Button, Loading, Notice, Page, TextLink, Words } from "@/ui/pieces";

/**
 * "Check your email" (plans/45-phone-apps/03-signing-in.md). The link in the email is opened on
 * the phone and confirms the address on the website; that signs in the browser, not the app. So,
 * back here, the person signs in with the password. The phone remembers that this is where they
 * were, and for which address, so the screen is still here after the app was closed.
 */
export default function CheckEmail() {
  const { unconfirmed } = useLocalSearchParams<{ unconfirmed?: string | string[] }>();
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const language = useLanguage();
  const words = useWords("sign-in");
  const app = useWords("app");
  useEffect(() => {
    void checkEmailStep().then(setEmail);
  }, []);

  async function sendAgain() {
    if (sending.current || !email) return;
    sending.current = true;
    setBusy(true);
    setSent(null);
    // The same words whether or not that address has an account waiting.
    setSent((await sendConfirmationAgain(email)) ?? words.sentAgain);
    sending.current = false;
    setBusy(false);
  }

  async function startOver() {
    await forgetStep();
    router.replace("/");
  }

  if (email === undefined) return <Loading />;
  return (
    <Page title={words.checkTitle}>
      {unconfirmed ? <Notice>{app.unconfirmed}</Notice> : null}
      <Words>{email ? say(app.sentTo, { email }, language) : app.sentLink}</Words>
      <Words>{app.thenSignIn}</Words>
      <Words soft>{words.slowEmail}</Words>
      <Button label={app.confirmedSignIn} onPress={() => router.push(email ? { pathname: "/sign-in", params: { email } } : "/sign-in")} />
      {sent ? <Notice>{sent}</Notice> : null}
      {email ? <Button label={words.sendAgain} kind="plain" busy={busy} onPress={() => void sendAgain()} /> : null}
      <TextLink label={app.otherAddress} onPress={() => void startOver()} />
    </Page>
  );
}
