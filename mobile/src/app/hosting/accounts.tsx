import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState, Switch, Text, View } from "react-native";
import { askAt } from "@/ui/ask-box";
import type { AppHosting, AppHostingAccount, AppHostingDone } from "../../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import { slideAddress, slideBody } from "@/lib/customer-videos-rules";
import { guidedEnd, isHosting } from "@/lib/hosting-rules";
import { HOST_PHOTO_SAID, keepSaid } from "@/lib/just-said";
import { useWords } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { BackLink, Button, Card, Field, Heading, Loading, Notice, Page, Problem, QuietLink, TextLink, Title, Words } from "@/ui/pieces";
import { Photo } from "@/ui/photo";
import { Sentence } from "@/ui/sentence";
import { useColors } from "@/ui/theme";

/**
 * A host's social media accounts (plans/45-phone-apps/14-becoming-a-host.md, second piece; plans/106-sign-in-only.md):
 * the accounts she has connected, each with its buttons: disconnect it, switch its videos on or off, and, with two or
 * more, pick which one is her heading. Every sentence and which buttons there are come from the server; a step is
 * sent, its sentence is shown, and everything is read again.
 *
 * An account is connected by signing in at its network. That is done on the website for now: the server says so
 * for each network that can be connected.
 *
 * The few sentences the app says by itself are in the reader's language (the area "accounts", and the app's own
 * "Not now"; plans/171, piece 3e).
 */
export default function HostAccountsScreen() {
  const { refresh: askOpening } = useOpening();
  const colors = useColors();
  const own = useWords("accounts");
  const notNow = useWords("app").notNow;
  // Opened by "Continue" after a new profile (plans/181): her accounts are the last of its screens (since 27 December 2026), so "Continue" at the foot leads to the Hosting screen.
  // Opened by the row "My intro video" of the Hosting screen (`part=intro`): only that part is shown, under its own
  // name. From the Account screen: her accounts, and not her intro video (plans/206). The guided way keeps both.
  const { guided, part } = useLocalSearchParams<{ guided?: string; part?: string }>();
  const goOn = useWords("sign-in").goOn;
  // On that way, while she has no account yet, the screen is headed as the website's is: "Connect and verify my accounts", with the one line under it.
  const screens = useWords("hosting").screens;
  /** Said when a step's answer cannot be read: it may have been done or not. */
  const NOT_KNOWN = own.notKnown;
  const [page, setPage] = useState<AppHosting | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  /** The link she is typing or has pasted for her intro video. */
  const [link, setLink] = useState("");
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
    setProblem(answer.ok ? unreachable() : answer.message);
    if (!answer.ok && answer.code !== "unreachable") void askOpening();
    return false;
  }, [askOpening]);

  useFocusEffect(
    useCallback(() => {
      void read();
      // She connects an account on the website and comes back: that is no new focus for this screen, so it reads
      // again when the app is in front again (Astra's check), as her Insights do.
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") void read();
      });
      return () => listener.remove();
    }, [read]),
  );

  /** Whether this screen is the one in front. */
  const inFront = useRef(false);
  /** Sends one step, says the server's sentence about it, and reads everything again. Gives back whether the step went through. */
  async function step(key: string, path: string, body: Record<string, unknown>): Promise<boolean> {
    if (busy) return false;
    setBusy(key);
    setSaid(null);
    const answer = await ask<AppHostingDone>(path, { body });
    const went = answer.ok && typeof answer.data?.said === "string";
    // An answer that cannot be read, or that never came, is "not known": the step may have been done. A refusal is
    // the server's own sentence.
    const words = answer.ok ? (went ? answer.data.said : NOT_KNOWN) : answer.code === "unreachable" ? NOT_KNOWN : answer.message;
    // What was on the screen may no longer be so: read again, or taken away until it can be.
    if (!(await read())) setPage(null);
    // Said once the screen shows how things stand now.
    setSaid(words);
    setBusy(null);
    // Her profile photo went with the account she unlinked: her photo screen opens by itself, with the sentence
    // at its top, so that choosing another is the next thing she sees (as the website opens "My photo").
    // (Not when she has left this screen meanwhile: an answer that comes late leads nowhere. Astra's check.)
    if (went && answer.data.photoGone === true && inFront.current) {
      keepSaid(HOST_PHOTO_SAID, words);
      router.push("/hosting/photo");
    }
    return went;
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace(guided || part === "intro" ? "/hosting" : "/account"));
  // "Continue" on the guided way: how things stand is read at the press, since she may have connected an account on
  // the website meanwhile, and coming back from another app does not read this screen again (Astra's check). An
  // answer that does not come keeps her here, told so, to press again.
  // A press whose answer comes after she has left this screen leads nowhere (CodeRabbit's check): as on her hours.
  const leadTurn = useRef(0);
  useFocusEffect(
    useCallback(
      () => {
        inFront.current = true;
        return () => {
        inFront.current = false;
        leadTurn.current += 1;
        setBusy((was) => (was === "lead" ? null : was));
        };
      },
      [],
    ),
  );
  const leadOn = async () => {
    if (busy) return;
    const turn = ++leadTurn.current;
    setBusy("lead");
    const answer = await ask<AppHosting>("/api/app/hosting");
    if (turn !== leadTurn.current) return;
    setBusy(null);
    if (!answer.ok || !isHosting(answer.data)) return setProblem(answer.ok ? unreachable() : answer.message);
    setPage(answer.data);
    setProblem(null);
    // "My page is ready:" where her page is open to everyone; the Hosting screen, where the button of step 3 stands, where not.
    if (guidedEnd(answer.data) === "/hosting/live") router.push("/hosting/live");
    else router.dismissTo("/hosting");
  };
  const accounts = page?.accounts ?? null;
  if (!page || !accounts) {
    return (
      <Page>
        <BackLink onBack={back} />
        <Title>{own.title}</Title>
        {said ? <Notice>{said}</Notice> : null}
        {page ? <Words>{own.applyFirst}</Words> : problem ? <Problem words={problem} onRetry={() => void read()} /> : <Loading />}
      </Page>
    );
  }

  // One step at a time, and none for a paused account: the other buttons say so by not being there to press.
  const off = busy !== null || Boolean(page.paused);
  const introVideo = accounts.introVideo ?? null;
  const introOnly = part === "intro" && !guided && Boolean(introVideo);
  const intro = introOnly || guided ? introVideo : null;
  const asked = Boolean(guided) && accounts.list.length === 0;
  // Her photo on the guided way, only once she has an account (the founder, 27 December 2026): the photo she has, or
  // her letter, with "Change photo" to the photo screen. Not for someone whose photo was removed and reported.
  const photo = guided && accounts.list.length > 0 && page.photo && !page.photo.locked && page.profile ? { id: page.photo.id, name: page.profile.displayName } : null;
  // "Unlink Instagram?", with what it takes away under it (a server from before that sends the account's name there). (A server from before plans/137 sends no question: the button's word is asked then.)
  const remove = (one: AppHostingAccount) =>
    askAt(one.ask ?? `${one.remove}?`, one.askLines?.length ? one.askLines.join("\n") : one.name, [
      { text: notNow, style: "cancel" },
      { text: one.remove, style: "destructive", onPress: () => void step(`remove:${one.id}`, `/api/app/hosting/accounts/${one.id}/remove`, {}) },
    ]);

  return (
    <Page said={said}>
      <BackLink onBack={back} />
      <Title>{introOnly && introVideo ? introVideo.title : asked ? screens.account : accounts.title}</Title>
      {asked ? <Words>{screens.accountWhy}</Words> : null}
      {/* Why she links one, in one line (the founder's wording, 1 January 2027): as under the name on the website. The guided way has its own line. */}
      {!asked && !introOnly ? <Words soft>{own.whyLink}</Words> : null}
      {page.paused ? <Notice>{page.paused}</Notice> : null}
      {said ? <Notice>{said}</Notice> : null}
      {problem ? <Problem words={problem} onRetry={() => void read()} /> : null}
      {introOnly ? null : <Words soft>{accounts.intro}</Words>}
      {introOnly ? null : accounts.elsewhere.map((line) => <Words key={line}>{line}</Words>)}

      {(introOnly ? [] : accounts.list).map((one) => (
        <Card key={one.id}>
          <Heading>{one.name}</Heading>
          {one.lines.map((line, index) => (
            <Sentence key={index} parts={line} />
          ))}
          {one.heading ? <Words soft>{one.heading}</Words> : null}
          {/* One slide, "Show my YouTube videos" (plans/205-one-videos-slide.md): her new videos as posts on her page
              (plans/103, part 3) and her newest videos for the hosts SHE books (plans/166, rule 4). The server's label,
              and its lines while it is on. */}
          {one.hostVideos ? (
            <View style={{ gap: 4 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 44 }}>
                <Text style={{ flex: 1, fontSize: 16, lineHeight: 22, color: colors.text }}>{one.hostVideos.label}</Text>
                <Switch
                  accessibilityLabel={one.hostVideos.label}
                  value={one.hostVideos.on}
                  // Hers to switch off at any time, also while her account is paused.
                  disabled={busy !== null}
                  onValueChange={(on) => void step(`host-videos:${one.id}`, slideAddress(one.id), slideBody(one.hostVideos!, on))}
                  trackColor={{ false: colors.edge, true: colors.good }}
                />
              </View>
              {one.hostVideos.failing ? <Notice>{one.hostVideos.failing}</Notice> : null}
            </View>
          ) : null}
          {one.asHeading ? <Button label={one.asHeading} busy={busy === `heading:${one.id}`} disabled={off} onPress={() => void step(`heading:${one.id}`, `/api/app/hosting/accounts/${one.id}/heading`, {})} /> : null}
          {/* "Unlink" as small underlined words, not a button: taking away is the quiet thing in her account's box.
              (A server from before plans/171, piece 3e, sends no whole sentence for a screen reader: the word is put before the name then.) */}
          <QuietLink label={one.remove} says={one.removeSays ?? `${one.remove} ${one.name}`} busy={busy === `remove:${one.id}`} disabled={off} onPress={() => remove(one)} />
        </Card>
      ))}

      {accounts.hint && !introOnly ? <Words soft>{accounts.hint}</Words> : null}

      {/* Her photo, right under her accounts: only on the guided way, and only once she has one. */}
      {photo ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          <Photo photoId={photo.id} name={photo.name} />
          <TextLink label={screens.changePhoto} onPress={() => router.push("/hosting/photo")} />
        </View>
      ) : null}

      {/* Her intro video (plans/136-host-intro-video.md, part 3): the link is pasted here; every sentence is the server's.
          A link that was not saved stays in the box, with the server's sentence about it above. */}
      {intro ? (
        <Card>
          {introOnly ? null : <Heading>{intro.title}</Heading>}
          {intro.about.trim() !== "" ? <Words soft>{intro.about}</Words> : null}
          {intro.note ? <Words>{intro.note}</Words> : null}
          {intro.form ? (
            <>
              <Field label={intro.form.label} value={link} onChangeText={setLink} maxLength={intro.form.most} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://youtu.be/…" editable={!off} />
              <Words soft>{intro.form.hint}</Words>
              <Button
                label={intro.form.button}
                busy={busy === "intro:save"}
                disabled={off || link.trim() === ""}
                onPress={() =>
                  void step("intro:save", "/api/app/hosting/intro/save", { link }).then((went) => {
                    if (went) setLink("");
                  })
                }
              />
            </>
          ) : null}
          {intro.set ? (
            <>
              <Words>{intro.set.words}</Words>
              <Button label={intro.set.remove} kind="plain" busy={busy === "intro:remove"} disabled={off} onPress={() => void step("intro:remove", "/api/app/hosting/intro/remove", {})} />
            </>
          ) : null}
        </Card>
      ) : null}

      {/* The guided way: her accounts are its last screen. On to "My page is ready:" or to the Hosting screen (`leadOn`). */}
      {guided ? <Button label={goOn} busy={busy === "lead"} disabled={busy !== null} onPress={() => void leadOn()} /> : null}
    </Page>
  );
}
