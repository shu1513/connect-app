import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { say } from "../../../../src/lib/home/say";
import { wantedHostPage } from "@/lib/after-sign-in";
import { forgetStep, rememberCheckEmail, signIn } from "@/lib/auth";
import { unreachable } from "@/lib/api";
import { useLanguage, useWords } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { localSpan } from "@/lib/home-rules";
import { someoneSignedIn } from "@/lib/opening-rules";
import { Button, Field, MarkedWords, Notice, Page, TextLink, Words } from "@/ui/pieces";

/**
 * Sign in (plans/45-phone-apps/03-signing-in.md): email and password, by the login tool's own
 * address, as the website's form does. The app hands over no "where to go afterwards": it
 * decides that itself, from what the server says about the person.
 */
export default function SignIn() {
  const given = useLocalSearchParams<{ email?: string | string[]; again?: string | string[] }>();
  const { refresh, forgetQuestions } = useOpening();
  // An address handed over by a link is taken only when it is one plain piece of text.
  const [email, setEmail] = useState(typeof given.email === "string" ? given.email : "");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** One sending at a time, whether it was the button or the keyboard's own "done" that asked. */
  const sending = useRef(false);
  // Someone who chose a time on a host's page is told whose call this is, and which time (plans/147-sign-up-to-book.md).
  const [way] = useState(() => wantedHostPage());
  const language = useLanguage();
  const words = useWords("sign-in");
  const app = useWords("app");
  const onTheWay = useWords("on-the-way");

  async function submit() {
    const address = email.trim();
    if (sending.current || !address || !password) return;
    sending.current = true;
    setBusy(true);
    setProblem(null);
    // From here on the phone's sign-in is changing hands: a question to the server still on its way was asked
    // for whoever was there before (an earlier sign-in whose answer never came, say), and must not open their screens.
    forgetQuestions();
    try {
      const outcome = await signIn(address, password);
      if (outcome.kind === "in") {
        await forgetStep();
        // The server now knows the person: asking it again opens the app (or the "18 and terms" step),
        // and this screen is gone. If it still knows nobody, that is said, never left as a dead screen.
        const now = await refresh();
        if (!someoneSignedIn(now)) setProblem(now.ok ? words.wentWrong : now.message || unreachable());
      } else if (outcome.kind === "code") router.push("/code");
      else if (outcome.kind === "confirm") {
        await rememberCheckEmail(address);
        router.replace({ pathname: "/check-email", params: { unconfirmed: "1" } });
      } else setProblem(outcome.words);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <Page title={way ? say(onTheWay.signIn, { host: way.name }, language) : words.signInTitle}>
      {way?.chosen ? <Words>{localSpan(way.chosen.start, way.chosen.minutes)}</Words> : null}
      {typeof given.again === "string" && given.again ? <Notice>{given.again === "many" ? app.codeTooMany : app.codeRanOut}</Notice> : null}
      <Field label={words.email} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="username" />
      <Field
        label={words.password}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="current-password"
        textContentType="password"
        problem={problem ?? undefined}
        onSubmitEditing={() => void submit()}
      />
      <Button label={words.signIn} busy={busy} disabled={!email.trim() || !password} onPress={() => void submit()} />
      <TextLink label={words.forgotLink} onPress={() => router.push("/forgot")} />
      <Words soft>{say(app.joinedOutside, { forgot: words.forgotLink }, language)}</Words>
      <MarkedWords sentence={words.newHere} links={{ create: () => router.replace("/sign-up") }} />
    </Page>
  );
}
