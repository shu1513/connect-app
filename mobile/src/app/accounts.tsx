import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState, Switch, Text, View } from "react-native";
import type { AppAccount, AppHostingDone } from "../../../src/lib/app-door/types";
import { APP_NAME } from "../../../src/lib/home/app-name";
import { say } from "../../../src/lib/home/say";
import { isAccount } from "@/lib/account-rules";
import { ask, unreachable } from "@/lib/api";
import { slideAddress, slideBody } from "@/lib/customer-videos-rules";
import { useLanguage, useWords } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { askAt } from "@/ui/ask-box";
import { BackLink, Card, Loading, Notice, Page, Problem, QuietLink, Title, Words } from "@/ui/pieces";
import { useColors } from "@/ui/theme";

/** "Unlink" beside a connected account of someone with no host profile (plans/137-disconnect-an-account.md). */
const disconnectAt = (id: string) => `/api/app/account/accounts/${encodeURIComponent(id)}/disconnect`;

/**
 * "My social media accounts" of someone with no host profile, from the Account screen (the founder, 1 January 2027;
 * plans/206-accounts-in-my-account.md): the accounts they have connected, each with "Unlink" and, for a YouTube
 * channel, the one slide "Show my YouTube videos" (plans/205-one-videos-slide.md). They stood inside the photo's
 * screen before; a host's are on the screen next door (`hosting/accounts`), which the Account screen opens for her.
 *
 * An account is connected by signing in at its network, on the website: the one line at the top says so. Every
 * other sentence is the server's, read from the Account answer (`photo.own.accounts`, which keeps its place there).
 */
export default function OwnAccountsScreen() {
  const { refresh: askOpening } = useOpening();
  const colors = useColors();
  const language = useLanguage();
  const own = useWords("accounts");
  const notNow = useWords("app").notNow;
  const [page, setPage] = useState<AppAccount | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const newest = useRef(0);

  const read = useCallback(async (): Promise<boolean> => {
    const mine = ++newest.current;
    const answer = await ask<AppAccount>("/api/app/account");
    if (mine !== newest.current) return true;
    if (answer.ok && isAccount(answer.data)) {
      setPage(answer.data);
      setProblem(null);
      return true;
    }
    setProblem(answer.ok ? unreachable() : answer.message);
    if (!answer.ok && answer.code !== "unreachable") void askOpening();
    return false;
  }, [askOpening]);

  useFocusEffect(
    useCallback(() => {
      void read();
      // They connect an account on the website and come back: the screen reads again when the app is in front again.
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") void read();
      });
      return () => listener.remove();
    }, [read]),
  );

  /** Sends one step, reads everything again, and says the server's sentence about it (nothing, when it has none). */
  async function step(key: string, path: string, body: Record<string, unknown>) {
    if (busy) return;
    setBusy(key);
    setSaid(null);
    const answer = await ask<AppHostingDone>(path, { body });
    const went = answer.ok && typeof answer.data?.said === "string";
    // An answer that cannot be read, or that never came, is "not known": the step may have been done.
    const words = answer.ok ? (went ? answer.data.said : own.notKnown) : answer.code === "unreachable" ? own.notKnown : answer.message;
    if (!(await read())) setPage(null);
    setSaid(words || null);
    setBusy(null);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/account"));
  const list = page?.photo.own?.accounts ?? [];

  return (
    <Page said={said}>
      <BackLink onBack={back} />
      <Title>{own.title}</Title>
      {said ? <Notice>{said}</Notice> : null}
      {problem ? <Problem words={problem} onRetry={() => void read()} /> : null}
      {!page && !problem ? <Loading /> : null}
      <Words soft>{say(own.introApp, { app: APP_NAME }, language)}</Words>
      {list.map((one) => (
        <Card key={one.id}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Words>{one.name}</Words>
            </View>
            {/* "Unlink" is small underlined words, not a button: taking away is the quiet thing here. Asked first, at the word. */}
            <QuietLink
              label={one.disconnect}
              says={one.says ?? say(own.unlinkSays, { account: one.name }, language)}
              busy={busy === `disconnect:${one.id}`}
              disabled={busy !== null}
              onPress={() =>
                askAt(one.ask, one.name, [
                  { text: notNow, style: "cancel" },
                  { text: one.disconnect, style: "destructive", onPress: () => void step(`disconnect:${one.id}`, disconnectAt(one.id), {}) },
                ])
              }
            />
          </View>
          {/* "Show my YouTube videos" (plans/205-one-videos-slide.md): beside the linked channel, with nothing under it. */}
          {one.hostVideos ? (
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 44 }}>
              <Text style={{ flex: 1, fontSize: 16, lineHeight: 22, color: colors.text }}>{one.hostVideos.label}</Text>
              <Switch
                accessibilityLabel={one.hostVideos.label}
                value={one.hostVideos.on}
                disabled={busy !== null}
                onValueChange={(on) => void step(`host-videos:${one.id}`, slideAddress(one.id), slideBody(one.hostVideos!, on))}
                trackColor={{ false: colors.edge, true: colors.good }}
              />
            </View>
          ) : null}
        </Card>
      ))}
    </Page>
  );
}
