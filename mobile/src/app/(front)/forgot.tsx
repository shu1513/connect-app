import { router } from "expo-router";
import { useRef, useState } from "react";
import { askForNewPassword } from "@/lib/auth";
import { useWords } from "@/lib/language";
import { Button, Field, Notice, Page, TextLink, Words } from "@/ui/pieces";

/**
 * Forgot password (plans/45-phone-apps/03-signing-in.md). The link in the email leads to the
 * website's page for choosing a new password; the app then asks to sign in with it. The answer
 * is the same whether or not the address has an account.
 */
export default function Forgot() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const words = useWords("sign-in");
  const app = useWords("app");

  async function submit() {
    const address = email.trim();
    if (sending.current || !address) return;
    sending.current = true;
    setBusy(true);
    setProblem(null);
    const wrong = await askForNewPassword(address);
    if (wrong) setProblem(wrong);
    else setDone(true);
    sending.current = false;
    setBusy(false);
  }

  if (done) {
    return (
      <Page title={words.checkTitle}>
        <Notice>{words.resetSent}</Notice>
        <Words>{app.thenNewPassword}</Words>
        <Words soft>{words.slowEmail}</Words>
        <Button label={words.backToSignIn} onPress={() => router.replace({ pathname: "/sign-in", params: { email: email.trim() } })} />
      </Page>
    );
  }
  return (
    <Page title={words.forgotTitle}>
      <Words>{words.forgotLead}</Words>
      <Field label={words.yourEmail} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="username" problem={problem ?? undefined} onSubmitEditing={() => void submit()} />
      <Button label={words.sendLink} busy={busy} disabled={!email.trim()} onPress={() => void submit()} />
      <TextLink label={words.backToSignIn} onPress={() => router.replace("/sign-in")} />
    </Page>
  );
}
