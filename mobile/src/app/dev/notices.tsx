import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useStart } from "@/lib/opening";
import { isUuid } from "@/lib/phone-notice-rules";
import { askForNotices, clearUrgent, forgetNoticesAsked, keptPhone, noticesAskedBefore, showSample, soundOnce, syncPhone } from "@/lib/phone-notices";
import { BackLink, Button, Card, Field, Heading, Page, Title, Words } from "@/ui/pieces";

/**
 * A test screen, only reachable in a test build (plans/45-phone-apps/12-notifications.md, third
 * piece). Connect has no account at the outside service yet, so no notification can really be
 * delivered. Here the phone is made to show one by itself, a few seconds after the press (time
 * to lock the phone or leave the app), so that the look, the sound and what a touch does can be
 * tried. The sentences are samples; the real ones are the server's.
 */
export default function NoticesTest() {
  const start = useStart();
  const me = start?.me?.id ?? null;
  const [lines, setLines] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [said, setSaid] = useState<string | null>(null);

  const read = useCallback(async () => {
    const may = await Notifications.getPermissionsAsync().catch(() => null);
    const kept = await keptPhone();
    setLines([
      `The phone allows notifications: ${may ? (may.granted ? "yes" : may.canAskAgain ? "not yet" : "no") : "could not be read"}`,
      `The app has asked before: ${(await noticesAskedBefore()) ? "yes" : "no"}`,
      kept ? `Registered: ${kept.confirmed ? "yes" : "asked, and the server has not answered yet"}${kept.ending ? ", and its ending is still owed to the server" : ""}` : "Registered: no",
      kept ? `Registration: ${kept.phone}` : "",
    ]);
  }, []);
  useEffect(() => {
    // As soon as this has been drawn.
    const first = setTimeout(() => void read(), 0);
    return () => clearTimeout(first);
  }, [read]);

  const typed = notice.trim();
  const carried = isUuid(typed) ? typed : null;
  const run = (work: () => Promise<unknown>, done: string) => async () => {
    setSaid(null);
    await work().then(
      () => setSaid(done),
      (error: unknown) => setSaid(String(error).slice(0, 200)),
    );
    await read();
  };

  return (
    <Page>
      <BackLink onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <Title>Notifications</Title>
      <Words soft>Only in a test build.</Words>
      <Card>
        <Heading>How things stand on this phone</Heading>
        {lines.filter(Boolean).map((line) => (
          <Words key={line}>{line}</Words>
        ))}
        {said ? <Words soft>{said}</Words> : null}
        <Button label="Look again" kind="plain" onPress={() => void read()} />
      </Card>
      <Card>
        <Heading>Asking</Heading>
        <Button label="Ask as for a host" kind="plain" disabled={!me} onPress={run(() => askForNotices("host", me ?? ""), "Asked, if the app may still ask.")} />
        <Button label="Ask as for a customer" kind="plain" disabled={!me} onPress={run(() => askForNotices("customer", me ?? ""), "Asked, if the app may still ask.")} />
        <Button label="Forget that the app has asked" kind="plain" onPress={run(forgetNoticesAsked, "Forgotten.")} />
        <Button label="Register this phone now" kind="plain" onPress={run(() => syncPhone(me), "Done, if the phone allows notifications.")} />
      </Card>
      <Card>
        <Heading>Show one in 5 seconds</Heading>
        <Words soft>Lock the phone or leave the app after the press. With a notice&apos;s id from the test database typed below, a touch asks the server where it leads.</Words>
        <Field label="A notice's id (optional)" value={notice} onChangeText={setNotice} autoCapitalize="none" autoCorrect={false} problem={typed !== "" && !carried ? "Not an id." : undefined} />
        <Button label="Someone is asking for a call now" onPress={run(() => showSample("urgent", carried), "It comes in 5 seconds.")} />
        <Button label="An ordinary one" kind="plain" onPress={run(() => showSample("ordinary", carried), "It comes in 5 seconds.")} />
        <Button label="A new message" kind="plain" onPress={run(() => showSample("message", carried), "It comes in 5 seconds.")} />
        <Button label="Take the urgent ones away" kind="plain" onPress={run(clearUrgent, "Taken away.")} />
        <Button label="The plain sound, as at the front" kind="plain" onPress={run(soundOnce, "Sounded, if the phone allows notifications.")} />
      </Card>
    </Page>
  );
}
