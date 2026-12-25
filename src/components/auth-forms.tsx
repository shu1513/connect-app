"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useId, useLayoutEffect, useRef, useState } from "react";
import { CopyLink } from "@/components/copy-link";
import { ACCOUNT_LIMITS, ACCOUNT_WORDS } from "@/lib/account/account-words";
import { authClient } from "@/lib/auth-client";
import { FACEBOOK } from "@/lib/facebook-sign-in";
import { SIGN_IN_WORDS, type SignInWords } from "@/lib/home/sign-in-words";
import { googleNote, type InAppBrowser } from "@/lib/in-app-browser";
import { AgreementSentence, type AgreementShown } from "./agreement-sentence";
import { Marked } from "./marked";
import { OwnTimeZone } from "./own-time-zone";
import { usePageLanguage } from "./page-language";

const input = "mt-1 w-full rounded border border-neutral-400 bg-transparent px-3 py-2";
const primary = "w-full rounded bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50";

/**
 * The forms' sentences in the page's language (plans/171-the-app-in-your-language/01-the-groundwork.md, piece 1b).
 * The page hands them to its form as `words`, and the form passes them on to its own small parts this way. A
 * form that is handed none (the password form on the Account page, until that page is moved) says them in English.
 */
const Said = createContext<SignInWords>(SIGN_IN_WORDS);

type AuthError = { code?: string; message?: string; status?: number } | null | undefined;

/**
 * Turns the login tool's error into words for the person, by its code: the tool's own English sentence is never
 * shown. Never says whether an address has an account.
 */
function passwordProblem(error: AuthError, words: SignInWords): string {
  if (error?.status === 429) return words.tooMany;
  switch (error?.code) {
    case "PASSWORD_TOO_SHORT":
      return words.passwordShort;
    case "PASSWORD_TOO_LONG":
      return words.passwordLong;
    case "PASSWORD_COMPROMISED":
      return words.passwordLeaked;
    case "INVALID_EMAIL":
      return words.emailWrong;
    case "NAME_NOT_VALID":
      return words.nameWrong;
    default:
      return words.wentWrong;
  }
}

/**
 * A password field with "Show" inside it (plans/112-sign-up-on-one-page.md): what was typed can be looked at
 * before it is sent, which is why no form asks for a password twice. The button stands beside the label, not in
 * it, so the field keeps its own name; and it never sends the form.
 */
function PasswordField({ label, ...field }: { label: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "id" | "className" | "style">) {
  const id = useId();
  const words = useContext(Said);
  const [shown, setShown] = useState(false);
  // The room kept for the button is the button's own width: "Show" is short, Hungarian "Megjelenítés" is not.
  const peek = useRef<HTMLButtonElement>(null);
  const [room, setRoom] = useState(68);
  useLayoutEffect(() => {
    const wide = peek.current?.offsetWidth;
    if (wide) setRoom(Math.max(68, wide + 4));
  }, [shown, words.show, words.hide]);
  return (
    <div className="text-sm">
      <label htmlFor={id}>{label}</label>
      <div className="relative">
        {/* Room at the far end for the button, so the last letters are never under it (the left end on a page written from right to left). */}
        <input id={id} type={shown ? "text" : "password"} className={input} style={{ paddingInlineEnd: room }} {...field} />
        <button ref={peek} type="button" onClick={() => setShown((now) => !now)} aria-label={shown ? words.hidePassword : words.showPassword} className="warm-peek" data-show-password>
          {shown ? words.hide : words.show}
        </button>
      </div>
    </div>
  );
}

function Problem({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <p role="alert" className="text-sm text-red-600">
      {text}
    </p>
  );
}

/** The welcome step, carrying the page the person was heading for. Someone already welcomed is passed straight on. */
const afterWelcome = (next: string) => (next === "/" ? "/welcome" : `/welcome?next=${encodeURIComponent(next)}`);
/** A sign-up page's own address, carrying the page the person was heading for. */
const carrying = (path: string, next: string) => (next === "/" ? path : `${path}?next=${encodeURIComponent(next)}`);

/** `quiet` is the small "Try Google anyway" of the note below: the same sign-in, said as a link. */
function GoogleButton({ next, errorTo, quiet = false }: { next: string; errorTo: string; quiet?: boolean }) {
  const words = useContext(Said);
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await authClient.signIn.social({ provider: "google", callbackURL: next, errorCallbackURL: errorTo });
        setBusy(false);
      }}
      className={quiet ? "inline-flex min-h-11 items-center underline underline-offset-2 disabled:opacity-50" : "w-full rounded border border-neutral-500 px-4 py-2 font-medium disabled:opacity-50"}
    >
      {quiet ? words.googleAnyway : words.google}
    </button>
  );
}

/**
 * "Continue with Facebook" (plans/107-continue-with-facebook.md). The page it comes back to after a refusal is
 * told which button was pressed, so that its sentence can name Facebook.
 */
function FacebookButton({ next, errorTo }: { next: string; errorTo: string }) {
  const words = useContext(Said);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <>
      <button
        type="button"
        disabled={busy}
        data-facebook-button
        onClick={async () => {
          setBusy(true);
          setFailed(false);
          // On the way to Facebook the page is left. An answer with an error means it never set off.
          const result = await authClient.signIn.social({ provider: FACEBOOK, callbackURL: next, errorCallbackURL: `${errorTo}${errorTo.includes("?") ? "&" : "?"}via=${FACEBOOK}` }).catch(() => ({ error: true }));
          setFailed(Boolean(result?.error));
          setBusy(false);
        }}
        className="w-full rounded border border-neutral-500 px-4 py-2 font-medium disabled:opacity-50"
      >
        {words.facebook}
      </button>
      {failed && (
        <p role="alert" className="text-sm text-red-600">
          {words.wentWrong}
        </p>
      )}
    </>
  );
}

function OrDivider() {
  return <p className="my-4 text-center text-sm opacity-60">{useContext(Said).or}</p>;
}

/**
 * What stands in the Google button's place inside another app's built-in browser, where Google refuses a sign-in
 * (plans/73-google-in-app-browsers.md). The email form under it is untouched, and "Try Google anyway" keeps the
 * way open should the page have taken an ordinary browser for a built-in one.
 */
function GoogleNote({ found, page, next, errorTo }: { found: InAppBrowser; page: "login" | "signup"; next: string; errorTo: string }) {
  const words = useContext(Said);
  const note = googleNote(found, page, words, usePageLanguage());
  return (
    <div className="mt-4 rounded border border-neutral-400 p-3 text-sm" data-google-note>
      <p className="font-medium">{note.lead}</p>
      <p className="mt-2">{note.how}</p>
      <p className="mt-3">
        <CopyLink label={words.copyLink} notCopied={words.notCopied} copied={words.copied} />
      </p>
      <GoogleButton quiet next={next} errorTo={errorTo} />
    </div>
  );
}

/** Which outside sign-ins the page offers: each only while its keys are set. */
export type OutsideSignIns = { google: boolean; facebook: boolean };

/**
 * The buttons above the email form, with their "or". Inside another app's built-in browser there is no Google
 * button (a note under the form says why, `GoogleNoteUnder`); the Facebook button stays, since Facebook does not
 * refuse a sign-in there. `inApp` comes from the page, which read the browser's name.
 */
function OutsideWays({ ways, inApp, next, errorTo }: { ways: OutsideSignIns; inApp: InAppBrowser | null; next: string; errorTo: string }) {
  const google = ways.google && !inApp;
  if (!google && !ways.facebook) return null;
  return (
    <>
      <div className="space-y-3">
        {google && <GoogleButton next={next} errorTo={errorTo} />}
        {ways.facebook && <FacebookButton next={next} errorTo={errorTo} />}
      </div>
      <OrDivider />
    </>
  );
}

/**
 * The note about Google, inside another app's built-in browser. It stands UNDER the email form
 * (plans/147-sign-up-to-book.md): what works there, Facebook and the email form, comes first.
 */
function GoogleNoteUnder({ ways, inApp, page, next, errorTo }: { ways: OutsideSignIns; inApp: InAppBrowser | null; page: "login" | "signup"; next: string; errorTo: string }) {
  return ways.google && inApp ? <GoogleNote found={inApp} page={page} next={next} errorTo={errorTo} /> : null;
}

export function LoginForm({ ways, inApp, next, words }: { ways: OutsideSignIns; inApp: InAppBrowser | null; next: string; words: SignInWords }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [secondStep, setSecondStep] = useState(false);

  // The second step: a code from the authenticator app, or a backup code.
  async function onCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const typed = String(new FormData(event.currentTarget).get("code") ?? "").replace(/\s/g, "");
    // A 6-digit code is from the app; anything else is a backup code (which keeps its hyphen).
    const result = /^\d{6}$/.test(typed)
      ? await authClient.twoFactor.verifyTotp({ code: typed, trustDevice: false })
      : await authClient.twoFactor.verifyBackupCode({ code: typed, trustDevice: false });
    setBusy(false);
    if (result.error) {
      setError(result.error.status === 429 ? words.tooMany : words.codeWrong);
      return;
    }
    router.push(next);
    router.refresh();
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    const result = await authClient.signIn.email({
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
      // Where to go next. Also where the confirmation link leads, if this address still has to be confirmed.
      callbackURL: next === "/" ? "/welcome" : next,
    });
    setBusy(false);
    if (!result.error && (result.data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) {
      setSecondStep(true);
      return;
    }
    if (result.error) {
      if (result.error.code === "EMAIL_NOT_VERIFIED") {
        // The password was right, but the address is not confirmed yet. A new link has been sent.
        router.push(carrying("/check-email", next));
        return;
      }
      setError(result.error.status === 429 ? words.tooMany : words.noMatch);
      return;
    }
    router.push(next);
    router.refresh();
  }

  if (secondStep) {
    return (
      // (The code's form has no small part of its own that reads the words.)
      <form method="post" onSubmit={onCode} className="mt-6 space-y-4">
        <p className="text-sm">{words.secondStep}</p>
        <label className="block text-sm">
          {words.code}
          <input name="code" inputMode="numeric" autoComplete="one-time-code" required dir="ltr" className={input} />
        </label>
        <Problem text={error} />
        <button type="submit" disabled={busy} className={primary}>
          {busy ? words.checking : words.goOn}
        </button>
      </form>
    );
  }

  return (
    <Said value={words}>
      <div className="mt-6">
        <OutsideWays ways={ways} inApp={inApp} next={next} errorTo={carrying("/login", next)} />
        <form method="post" onSubmit={onSubmit} className="space-y-4">
          <label className="block text-sm">
            {words.email}
            <input name="email" type="email" autoComplete="username" required dir="ltr" className={input} />
          </label>
          <PasswordField label={words.password} name="password" autoComplete="current-password" required />
          <Problem text={error} />
          <button type="submit" disabled={busy} className={primary}>
            {busy ? words.signingIn : words.signIn}
          </button>
        </form>
        <GoogleNoteUnder ways={ways} inApp={inApp} page="login" next={next} errorTo={carrying("/login", next)} />
        <p className="mt-4 text-sm">
          <Link href={carrying("/forgot-password", next)} className="inline-flex min-h-11 items-center underline underline-offset-2">
            {words.forgotLink}
          </Link>
        </p>
        <p className="mt-2 text-sm">
          <Marked
            sentence={words.newHere}
            marks={{
              create: (said) => (
                <Link href={carrying("/signup", next)} className="underline underline-offset-2">
                  {said}
                </Link>
              ),
            }}
          />
        </p>
      </div>
    </Said>
  );
}

/** `next` is the page the person was on their way to (a booking, usually). It travels through the confirmation email and the welcome step. */
/** The documents the sign-up button accepts: `signUpStep` (src/lib/welcome.ts), handed over by the page. */
export type SignUpStep = { agreements: AgreementShown[] };

/**
 * `step`: the tick "I am 18 or older" and the documents the button accepts (plans/112-sign-up-on-one-page.md).
 * They travel with the sign-up, and the server writes the acceptance when it makes the account; so after
 * confirming the email address the person goes straight on. Someone who presses Google or Facebook above has
 * ticked nothing here, and is asked on the welcome step.
 */
export function SignUpForm({ ways, inApp, next, step, words }: { ways: OutsideSignIns; inApp: InAppBrowser | null; next: string; step: SignUpStep; words: SignInWords }) {
  const router = useRouter();
  const language = usePageLanguage();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    const account = {
      name: String(form.get("name") ?? "").trim(),
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
      callbackURL: afterWelcome(next),
      // The tick, the documents this form showed, each with its version, and the browser's own time zone.
      adult: form.get("adult") === "on",
      agreements: step.agreements.map(({ name, version }) => ({ name, version })),
      timeZone: String(form.get("timeZone") ?? ""),
    };
    const result = await authClient.signUp.email(account);
    setBusy(false);
    if (result.error) {
      setError(passwordProblem(result.error, words));
      return;
    }
    // The same screen whether the address is new or already has an account.
    router.push(carrying("/check-email", next));
  }

  return (
    <Said value={words}>
      <div className="mt-6">
        <OutsideWays ways={ways} inApp={inApp} next={afterWelcome(next)} errorTo={carrying("/login", next)} />
        <form method="post" onSubmit={onSubmit} className="space-y-4">
          <label className="block text-sm">
            {words.yourName}
            <input name="name" type="text" autoComplete="name" required minLength={2} maxLength={50} dir="auto" className={input} />
          </label>
          <label className="block text-sm">
            {words.email}
            <input name="email" type="email" autoComplete="username" required dir="ltr" className={input} />
          </label>
          <PasswordField label={words.passwordForNew} name="password" autoComplete="new-password" required minLength={12} maxLength={128} />
          <OwnTimeZone />
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="adult" required className="mt-1" />
            <span>{words.adult}</span>
          </label>
          <p className="text-sm" data-agreement-sentence>
            {/* The sentence names the button's own words and stands right above it, and the links look like links: as on
                the welcome step (docs/legal/lawyer-review-2026-12-03.md, point 1). It must never move away from the button. */}
            <AgreementSentence sentences={[words.agreeOne, words.agreeTwo, words.agreeThree]} button={words.createAccount} agreements={step.agreements} language={language} />
          </p>
          <Problem text={error} />
          <button type="submit" disabled={busy} className={primary}>
            {busy ? words.creating : words.createAccount}
          </button>
          <p className="text-sm opacity-70">
            <Marked
              sentence={words.privacy}
              marks={{
                privacy: (said) => (
                  <Link href="/privacy" target="_blank" className="underline underline-offset-2">
                    {said}
                  </Link>
                ),
              }}
            />
          </p>
        </form>
        <GoogleNoteUnder ways={ways} inApp={inApp} page="signup" next={afterWelcome(next)} errorTo={carrying("/login", next)} />
        <p className="mt-4 text-sm">
          <Marked
            sentence={words.haveAccount}
            marks={{
              signIn: (said) => (
                <Link href={carrying("/login", next)} className="underline underline-offset-2">
                  {said}
                </Link>
              ),
            }}
          />
        </p>
      </div>
    </Said>
  );
}

/** Sends the confirmation link again. Always answers the same way. */
export function ResendConfirmationForm({ next, words }: { next: string; words: SignInWords }) {
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    const result = await authClient.sendVerificationEmail({ email: String(form.get("email") ?? ""), callbackURL: afterWelcome(next) });
    setBusy(false);
    if (result.error?.status === 429) {
      setError(words.tooMany);
      return;
    }
    setDone(true);
  }

  if (done) {
    return (
      <p role="status" className="mt-4 text-sm">
        {words.sentAgain}
      </p>
    );
  }
  return (
    <form method="post" onSubmit={onSubmit} className="mt-4 space-y-3">
      <label className="block text-sm">
        {words.yourEmail}
        <input name="email" type="email" autoComplete="username" required dir="ltr" className={input} />
      </label>
      <Problem text={error} />
      <button type="submit" disabled={busy} className="rounded border border-neutral-500 px-3 py-1.5 text-sm disabled:opacity-50">
        {busy ? words.sending : words.sendAgain}
      </button>
    </form>
  );
}

/** Asks for a password-reset link. Always answers the same way. */
/** `next` is the page the person was on their way to: it travels through the emailed link to the new-password page and the sign-in after it (plans/108). */
export function ForgotPasswordForm({ next = "/", words }: { next?: string; words: SignInWords }) {
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    const result = await authClient.requestPasswordReset({ email: String(form.get("email") ?? ""), redirectTo: carrying("/reset-password", next) });
    setBusy(false);
    if (result.error?.status === 429) {
      setError(words.tooMany);
      return;
    }
    setDone(true);
  }

  if (done) {
    return (
      <div role="status" className="mt-6 text-sm">
        <p>{words.resetSent}</p>
        <p className="mt-2 opacity-70">{words.slowEmail}</p>
      </div>
    );
  }
  return (
    <form method="post" onSubmit={onSubmit} className="mt-6 space-y-4">
      <label className="block text-sm">
        {words.yourEmail}
        <input name="email" type="email" autoComplete="username" required dir="ltr" className={input} />
      </label>
      <Problem text={error} />
      <button type="submit" disabled={busy} className={primary}>
        {busy ? words.sending : words.sendLink}
      </button>
    </form>
  );
}

/** Sets a new password using the token from the emailed link. */
export function NewPasswordForm({ token, next = "/", words }: { token: string; next?: string; words: SignInWords }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    const result = await authClient.resetPassword({ newPassword: String(form.get("password") ?? ""), token });
    setBusy(false);
    if (result.error) {
      setError(result.error.code === "INVALID_TOKEN" ? words.linkGoneAsk : passwordProblem(result.error, words));
      return;
    }
    router.push(next === "/" ? "/login?notice=reset" : `/login?notice=reset&next=${encodeURIComponent(next)}`);
  }

  return (
    <Said value={words}>
      <form method="post" onSubmit={onSubmit} className="mt-6 space-y-4">
        <PasswordField label={words.passwordNew} name="password" autoComplete="new-password" required minLength={12} maxLength={128} />
        <Problem text={error} />
        <button type="submit" disabled={busy} className={primary}>
          {busy ? words.saving : words.saveNew}
        </button>
      </form>
    </Said>
  );
}

/** Changes the password of the logged-in person. Every other device is logged out. Its sentences are the ones the phone app's form says too (src/lib/account/account-words.ts). */
/** The five sentences of the password form on the Account page (src/lib/account/account-words.ts). */
export type PasswordFormWords = Pick<typeof ACCOUNT_WORDS, "passwordCurrent" | "passwordNew" | "passwordButton" | "passwordWrong" | "passwordChanged">;

/**
 * `words`: what this form shares with the sign-in pages ("Show", "Saving…", why a password is refused);
 * `account`: its own five sentences. Both in the page's language; English where a page hands over none.
 */
export function ChangePasswordForm({ words: given, account = ACCOUNT_WORDS }: { words?: SignInWords; account?: PasswordFormWords }) {
  const inherited = useContext(Said);
  const words = given ?? inherited;
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true);
    setError(null);
    setDone(false);
    const form = new FormData(formElement);
    const result = await authClient.changePassword({
      currentPassword: String(form.get("current") ?? ""),
      newPassword: String(form.get("password") ?? ""),
      revokeOtherSessions: true,
    });
    setBusy(false);
    if (result.error) {
      setError(result.error.code === "INVALID_PASSWORD" ? account.passwordWrong : passwordProblem(result.error, words));
      return;
    }
    formElement.reset();
    setDone(true);
  }

  return (
    <Said value={words}>
    <form method="post" onSubmit={onSubmit} className="mt-3 max-w-sm space-y-3">
      <PasswordField label={account.passwordCurrent} name="current" autoComplete="current-password" required />
      <PasswordField label={account.passwordNew} name="password" autoComplete="new-password" required minLength={ACCOUNT_LIMITS.passwordMin} maxLength={ACCOUNT_LIMITS.passwordMax} />
      <Problem text={error} />
      {done && (
        <p role="status" className="text-sm text-green-700">
          {account.passwordChanged}
        </p>
      )}
      <button type="submit" disabled={busy} className="rounded border border-neutral-500 px-3 py-1.5 text-sm disabled:opacity-50">
        {busy ? words.saving : account.passwordButton}
      </button>
    </form>
    </Said>
  );
}
