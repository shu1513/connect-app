import { forgetHostPage } from "@/lib/after-sign-in";
import { Redirect, router } from "expo-router";
import { useEffect, useState } from "react";
import { checkEmailStep } from "@/lib/auth";
import { forFront, keepForFront } from "@/lib/delete-rules";
import { useWords } from "@/lib/language";
import { BECOME_A_HOST_PAGE, openWebsite } from "@/lib/website";
import { frontStart } from "@/lib/where-rules";
import { Button, Loading, Notice, Page, TextLink, Words } from "@/ui/pieces";
import { APP_NAME } from "../../../../src/lib/home/app-name";

/**
 * The first opening (plans/45-phone-apps/03-signing-in.md): Connect's name, one line of what it
 * is, "Sign in" and "Create account". If this phone remembers that someone was at "check your
 * email" when the app was closed, that screen comes back instead.
 */
export default function FirstOpening() {
  const [step, setStep] = useState<"looking" | "check-email" | "first">("looking");
  // After a person deleted their account, this is where they land: the server's sentence about it is said here,
  // on this one visit, and forgotten when the screen goes (lib/delete-rules.ts).
  const [said] = useState(forFront);
  const words = useWords("app");
  const signIn = useWords("sign-in");
  useEffect(() => {
    void checkEmailStep().then((email) => setStep(frontStart(email)));
    return () => keepForFront(null);
  }, []);
  if (step === "looking") return <Loading />;
  if (step === "check-email") return <Redirect href="/check-email" />;
  return (
    <Page title={APP_NAME}>
      {said ? <Notice>{said}</Notice> : null}
      <Words>{words.lead}</Words>
      <Words soft>{words.what}</Words>
      {/* From here it is no host's call any more: the screens that follow name nobody (plans/147-sign-up-to-book.md). */}
      <Button label={signIn.signIn} onPress={() => (forgetHostPage(), router.push("/sign-in"))} />
      <Button label={signIn.createAccount} kind="plain" onPress={() => (forgetHostPage(), router.push("/sign-up"))} />
      {/* As on the website, hosts can be looked for, and their pages read, without an account (part 05). */}
      <TextLink label={words.lookFirst} onPress={() => router.push("/find")} />
      {/* For a creator: the website's page about hosting, in the phone's browser sheet (plans/108-become-a-host-page.md). */}
      <TextLink label={words.becomeHost} onPress={() => void openWebsite(BECOME_A_HOST_PAGE)} />
    </Page>
  );
}
