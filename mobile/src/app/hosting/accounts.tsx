import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Alert, Switch, Text, View } from "react-native";
import type { AppHosting, AppHostingAccount, AppHostingDone } from "../../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { isHosting } from "@/lib/hosting-rules";
import { useOpening } from "@/lib/opening";
import { BackLink, Button, Card, Field, Heading, Loading, Notice, Page, Problem, Tick, Title, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";
import { useColors } from "@/ui/theme";

/** Said when a step's answer cannot be read: it may have been done or not. */
const NOT_KNOWN = "We could not tell whether that was done. Look at what the screen shows now.";

/**
 * A host's social media accounts, typed by hand (plans/45-phone-apps/14-becoming-a-host.md, second
 * piece): add one, put the code Connect gives in that account's bio, press the button beside it,
 * remove one, and, with two or more that count, pick which one is her heading. Every sentence, the code and which buttons there are come from the server; a step is
 * sent, its sentence is shown, and everything is read again.
 *
 * Proving an account by logging in at TikTok or Meta is done on the website for now: the server
 * says so where that is the way.
 */
export default function HostAccountsScreen() {
  const { refresh: askOpening } = useOpening();
  const colors = useColors();
  const [page, setPage] = useState<AppHosting | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [network, setNetwork] = useState<string | null>(null);
  const [name, setName] = useState("");
  const newest = useRef(0);

  const read = useCallback(async (): Promise<boolean> => {
    const mine = ++newest.current;
    const answer = await ask<AppHosting>("/api/app/hosting");
    if (mine !== newest.current) return true;
    if (answer.ok && isHosting(answer.data)) {
      setPage(answer.data);
      setProblem(null);
      return true;
    }
    setProblem(answer.ok ? UNREACHABLE : answer.message);
    if (!answer.ok && answer.code !== "unreachable") void askOpening();
    return false;
  }, [askOpening]);

  useFocusEffect(
    useCallback(() => {
      void read();
    }, [read]),
  );

  /** Sends one step, says the server's sentence about it, and reads everything again. Gives back whether the step went through. */
  async function step(key: string, path: string, body: Record<string, unknown>): Promise<boolean> {
    if (busy) return false;
    setBusy(key);
    setSaid(null);
    const answer = await ask<AppHostingDone>(path, { body });
    const went = answer.ok && typeof answer.data?.said === "string";
    // An answer that cannot be read, or that never came, is "not known": the step may have been done (an account
    // added again would get a new code, and the one just given would stop working). A refusal is the server's own sentence.
    const words = answer.ok ? (went ? answer.data.said : NOT_KNOWN) : answer.code === "unreachable" ? NOT_KNOWN : answer.message;
    // What was on the screen may no longer be so: read again, or taken away until it can be.
    if (!(await read())) setPage(null);
    // Said once the screen shows how things stand now: "the code shown below" is then the new one.
    setSaid(words);
    setBusy(null);
    return went;
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/hosting"));
  const accounts = page?.accounts ?? null;
  if (!page || !accounts) {
    return (
      <Page>
        <BackLink onBack={back} />
        <Title>Your social media accounts</Title>
        {said ? <Notice>{said}</Notice> : null}
        {page ? <Words>You can add an account once you have applied to host.</Words> : problem ? <Problem words={problem} onRetry={() => void read()} /> : <Loading />}
      </Page>
    );
  }

  const chosen = network ?? accounts.add.networks[0]?.value ?? "";
  // One step at a time, and none for a paused account: the other buttons say so by not being there to press.
  const off = busy !== null || Boolean(page.paused);
  const remove = (one: AppHostingAccount) =>
    Alert.alert(one.name, "Remove this account from your profile?", [
      { text: "Not now", style: "cancel" },
      { text: one.remove, style: "destructive", onPress: () => void step(`remove:${one.id}`, `/api/app/hosting/accounts/${one.id}/remove`, {}) },
    ]);

  return (
    <Page said={said}>
      <BackLink onBack={back} />
      <Title>{accounts.title}</Title>
      {page.paused ? <Notice>{page.paused}</Notice> : null}
      {said ? <Notice>{said}</Notice> : null}
      {problem ? <Problem words={problem} onRetry={() => void read()} /> : null}
      <Words soft>{accounts.intro}</Words>
      {accounts.elsewhere.map((line) => (
        <Words key={line}>{line}</Words>
      ))}

      {accounts.list.map((one) => (
        <Card key={one.id}>
          <Heading>{one.name}</Heading>
          {/* With a code: the first line ends in a colon and the code stands right under it; how long it holds comes after. */}
          {one.lines.slice(0, one.code ? 1 : one.lines.length).map((line, index) => (
            <Sentence key={index} parts={line} />
          ))}
          {/* The code can be marked and copied, to be put into the account's bio. */}
          {one.code ? (
            <Text selectable style={{ fontSize: 18, fontWeight: "700", color: colors.text }}>
              {one.code}
            </Text>
          ) : null}
          {one.code ? one.lines.slice(1).map((line, index) => <Sentence key={`after-${index}`} parts={line} />) : null}
          {one.heading ? <Words soft>{one.heading}</Words> : null}
          {one.ready ? <Button label={one.ready} busy={busy === `ready:${one.id}`} disabled={off} onPress={() => void step(`ready:${one.id}`, `/api/app/hosting/accounts/${one.id}/ready`, {})} /> : null}
          {/* The slide for her new videos as posts (plans/103-new-videos-as-posts.md, part 3): the server's label and sentence. */}
          {one.videos ? (
            <View style={{ gap: 4 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 44 }}>
                <Text style={{ flex: 1, fontSize: 16, lineHeight: 22, color: colors.text }}>{one.videos.label}</Text>
                <Switch
                  accessibilityLabel={one.videos.label}
                  value={one.videos.on}
                  disabled={off}
                  onValueChange={(on) => void step(`videos:${one.id}`, `/api/app/hosting/accounts/${one.id}/videos-${on ? "on" : "off"}`, {})}
                  trackColor={{ false: colors.edge, true: colors.good }}
                />
              </View>
              <Words soft>{one.videos.words}</Words>
              {one.videos.failing ? <Notice>{one.videos.failing}</Notice> : null}
            </View>
          ) : null}
          {one.asHeading ? <Button label={one.asHeading} busy={busy === `heading:${one.id}`} disabled={off} onPress={() => void step(`heading:${one.id}`, `/api/app/hosting/accounts/${one.id}/heading`, {})} /> : null}
          <Button label={one.remove} kind="plain" busy={busy === `remove:${one.id}`} disabled={off} onPress={() => remove(one)} />
        </Card>
      ))}

      <Card>
        <Heading>{accounts.add.button}</Heading>
        <Words>{accounts.add.network}</Words>
        {accounts.add.networks.map((one) => (
          <Tick key={one.value} label={one.label} checked={chosen === one.value} onChange={() => setNetwork(one.value)} />
        ))}
        <Field label={accounts.add.name} value={name} onChangeText={setName} maxLength={accounts.add.nameMost} placeholder="@yourname" autoCapitalize="none" autoCorrect={false} editable={!busy} />
        <Button
          label={accounts.add.button}
          busy={busy === "add"}
          disabled={off}
          onPress={() =>
            void step("add", "/api/app/hosting/accounts", { network: chosen, name }).then((went) => {
              // The name is kept until the server has taken it.
              if (went) setName("");
            })
          }
        />
        <Words soft>{accounts.add.hint}</Words>
      </Card>
    </Page>
  );
}
