import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import type { AppSignUpStep } from "../../../../src/lib/app-door/types";
import { WAY_WORDS } from "../../../../src/lib/home/on-the-way";
import { say } from "../../../../src/lib/home/say";
import { ask } from "@/lib/api";
import { rememberCheckEmail, signUp } from "@/lib/auth";
import { signUpProblem } from "@/lib/auth-rules";
import { wantedHostPage } from "@/lib/after-sign-in";
import { localSpan } from "@/lib/home-rules";
import { openWebsite } from "@/lib/website";
import { isSignUpStep } from "@/lib/where-rules";
import { Button, Field, Page, TextLink, Tick, Words } from "@/ui/pieces";

/** Said when the keyboard's own "done" sends the form with the box not ticked. The same words as the website's welcome step. */
const TICK_FIRST = "Please tick the box to continue.";

/** The phone's own time zone, as the phone names it; null if it will not say. */
function phoneTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

/**
 * Create an account (plans/45-phone-apps/03-signing-in.md): the same account as on the website,
 * made by the login tool's own address. The link in the confirmation email leads to the website
 * (its full address is handed over; a short one would be turned into a link to the app).
 *
 * The form itself carries "I am 18 or older" and names the documents right above its button
 * (plans/112-sign-up-on-one-page.md). The words and the documents are the server's, the same as on
 * the website's form; the app sends the tick and the name and version of each document it showed
 * along with the sign-up, and the server writes the acceptance when it makes the account. So
 * there is no step of its own for them after the email address is confirmed.
 *
 * The fields are there at once; only the button waits for the server's answer. If the server
 * cannot be asked, the form is shown without the tick and the documents, as it was before, and
 * the welcome step asks afterwards. Nobody is kept from signing up over it.
 *
 * The next screen is the same whether the address is new or already has an account, so nobody
 * can find out here who has one.
 */
export default function SignUp() {
  // Not asked yet (undefined); what the server said; or null when it could not be asked.
  const [step, setStep] = useState<AppSignUpStep | null | undefined>(undefined);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adult, setAdult] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  // Someone who chose a time on a host's page is told whose call this is, and which time (plans/147-sign-up-to-book.md).
  const [way] = useState(() => wantedHostPage());

  useEffect(() => {
    let left = false;
    void ask<AppSignUpStep>("/api/app/sign-up").then((answer) => {
      if (!left) setStep(answer.ok && isSignUpStep(answer.data) ? answer.data : null);
    });
    return () => {
      left = true;
    };
  }, []);

  async function submit() {
    // Still asking what the form shows: the button is not there yet, and the keyboard's own "done" waits too.
    if (sending.current || step === undefined) return;
    const address = email.trim();
    const first = signUpProblem({ name, email: address, password }) ?? (step && !adult ? TICK_FIRST : null);
    if (first) {
      setProblem(first);
      return;
    }
    sending.current = true;
    setBusy(true);
    setProblem(null);
    try {
      const accepted = step ? { agreements: step.agreements.map(({ name: document, version }) => ({ name: document, version })), timeZone: phoneTimeZone() } : undefined;
      const wrong = await signUp(name.trim(), address, password, accepted);
      if (wrong) {
        setProblem(wrong);
        return;
      }
      await rememberCheckEmail(address);
      router.replace("/check-email");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <Page title={way ? say(WAY_WORDS.signUp, { host: way.name }, "en") : "Create your account"}>
      {way?.chosen ? <Words>{localSpan(way.chosen.start, way.chosen.minutes)}</Words> : null}
      <Field label="Your name" value={name} onChangeText={setName} autoComplete="name" textContentType="name" maxLength={50} />
      <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="username" />
      <Field
        label="Password (at least 12 characters)"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="new-password"
        textContentType="newPassword"
        maxLength={128}
        problem={problem ?? undefined}
        onSubmitEditing={() => void submit()}
      />
      {step === undefined ? (
        <Button label="Create account" busy onPress={() => {}} />
      ) : step ? (
        <>
          <Tick label={step.adult} checked={adult} onChange={setAdult} />
          {/* The sentence names the button's own words and stands right above it, with each document a link to its exact version: that is what makes pressing the button an acceptance. */}
          <Words>{step.sentence}:</Words>
          {step.agreements.map((agreement) => (
            <TextLink key={agreement.name} label={agreement.title} onPress={() => void openWebsite(agreement.href)} />
          ))}
          <Button label={step.button} busy={busy} disabled={!adult} onPress={() => void submit()} />
          <Words soft>Our Privacy Policy explains what we do with your information.</Words>
          <TextLink label="Read the Privacy Policy" onPress={() => void openWebsite("/privacy")} />
        </>
      ) : (
        <>
          <Button label="Create account" busy={busy} onPress={() => void submit()} />
          <Words soft>Next, we will ask you to confirm that you are 18 or older and that you accept the terms.</Words>
        </>
      )}
      <TextLink label="Already have an account? Sign in" onPress={() => router.replace("/sign-in")} />
    </Page>
  );
}
