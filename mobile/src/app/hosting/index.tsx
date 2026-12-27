import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Share, Text, View } from "react-native";
import type { AppHosting, AppHostingDone } from "../../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import { isHosting, shownOf } from "@/lib/hosting-rules";
import { pressParts, pressSaid, readSaid, tickSaid } from "@/lib/hosting-tick";
import { useLanguage, useWords } from "@/lib/language";
import { AccountsCard } from "@/hosting/accounts-card";
import { PressLine } from "@/hosting/press-line";
import { SellerChoice } from "@/hosting/seller-choice";
import { AcceptSetup } from "@/requests/accept-setup";
import { IdNeeded } from "@/requests/id-needed";
import { CallsPauseBox } from "@/hosting/calls-pause-box";
import { HoldBox } from "@/hosting/hold-box";
import { useOpening } from "@/lib/opening";
import { BECOME_A_HOST_PAGE, openWebsite } from "@/lib/website";
import { BigSteps } from "@/ui/big-steps";
import { Photo } from "@/ui/photo";
import { BackLink, Button, Card, Heading, Loading, Notice, Page, Problem, TextLink, Tick, Title, Words } from "@/ui/pieces";
import { useColors } from "@/ui/theme";
import { APP_NAME } from "../../../../src/lib/home/app-name";
import { say } from "../../../../src/lib/home/say";

/**
 * "Hosting" (plans/45-phone-apps/14-becoming-a-host.md): what a person still needs before anyone
 * can ask them for a call, where their profile stands, and the two rules a host sets. Someone who
 * is not a host yet applies from here.
 *
 * Every sentence and every choice is the server's. A step is sent, the server's sentence about it
 * is shown, and the screen reads everything again: nothing here is worked out on the phone.
 */
export default function HostingScreen() {
  const colors = useColors();
  const { refresh: askOpening } = useOpening();
  // "Share my link" in the reader's language (plans/171, piece 3b).
  const shareLabel = useWords("share-link").button;
  // The screen's own rows and headings (piece 3c). Its title is the top bar's word, "Save" the Following screen's,
  // "Verify who I am" the request box's, "Getting paid" the website's jump link: a sentence stands once.
  // Everything else is the server's.
  const language = useLanguage();
  const title = useWords("frame").hosting;
  const own = useWords("hosting").app;
  const requests = useWords("hosting").requests;
  const gettingPaid = useWords("hosting").jump.paid;
  const save = useWords("following").save;
  const confirm = useWords("booking").confirmId.button;
  /** Said when a step's answer cannot be read: it may have been done or not. */
  const notKnown = useWords("app").notKnown;
  // The card "My host profile" (piece 3d).
  const profileSaid = useWords("host-profile");
  const [page, setPage] = useState<AppHosting | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  // What is chosen on the screen and not yet saved.
  const [seller, setSeller] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [verified, setVerified] = useState<boolean | null>(null);
  const newest = useRef(0);

  /** Reads how things stand. Gives back whether a whole answer came. */
  const read = useCallback(async (): Promise<boolean> => {
    const mine = ++newest.current;
    const answer = await ask<AppHosting>("/api/app/hosting");
    if (mine !== newest.current) return true;
    if (answer.ok && isHosting(answer.data)) {
      setPage(answer.data);
      setProblem(null);
      // What was chosen and not saved gives way to what the server now says.
      setSeller(answer.data.seller.chosen);
      setAgreed(false);
      setMinutes(null);
      setVerified(null);
      return true;
    }
    setProblem(answer.ok ? unreachable() : answer.message);
    // Not for this person as things stand (signed out, this copy too old): the opening question says where they are.
    if (!answer.ok && answer.code !== "unreachable") void askOpening();
    return false;
  }, [askOpening]);

  useFocusEffect(
    useCallback(() => {
      void read();
    }, [read]),
  );

  /** Sends one step, says the server's sentence about it, and reads everything again. */
  async function step(name: string, body: Record<string, unknown>) {
    if (busy) return;
    setBusy(name);
    setSaid(null);
    const answer = await ask<AppHostingDone>(`/api/app/hosting/${name}`, { body });
    // The tick never outlives a press: whatever came back, the documents are read again before it can be set anew.
    setAgreed(false);
    // An answer that cannot be read, or that never came, is "not known": the step may have been done. Said as that,
    // never as done and never as "try again". A refusal is the server's own sentence.
    const words = answer.ok ? (typeof answer.data?.said === "string" ? answer.data.said : notKnown) : answer.code === "unreachable" ? notKnown : answer.message;
    // What was on the screen may no longer be so. If it cannot be read again, it is taken away: the screen then says
    // what the step answered, and offers to read again, and shows nothing from before as standing.
    if (!(await read())) setPage(null);
    // Said once the screen shows how things stand now, so that the sentence and the screen agree.
    setSaid(words);
    // A profile's state decides what the rest of the app offers (a page goes live by itself, or is taken down).
    void askOpening();
    setBusy(null);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  if (!page) {
    return (
      <Page>
        <BackLink onBack={back} />
        <Title>{title}</Title>
        {said ? <Notice>{said}</Notice> : null}
        {problem ? <Problem words={problem} onRetry={() => void read()} /> : <Loading />}
      </Page>
    );
  }

  const { start, box, profile, rules, agreements } = page;
  // The box's one line above "Save" (plans/181, part 2), or null where the server sends none: then its tick.
  const boxLine = box ? pressSaid(page.form, save, agreements) : null;
  const boxLineParts = box ? pressParts(page.form, save, agreements) : null;
  const chosenMinutes = minutes ?? rules.cancel.chosen;
  const chosenVerified = verified ?? rules.verified.on;
  /** What there is to press under a step of "Getting started": a button for each thing her page still lacks and her page's address with "Share"; under the other the one button, or the line about an ID check. */
  const underStep = (one: NonNullable<NonNullable<AppHosting["start"]>["two"]>["steps"][number]) => {
    const two = start?.two;
    if (!two) return null;
    return (
      <>
        {one.key === "page" && one.missing.includes("profile") ? <Button label={profileSaid.title} kind="plain" disabled={Boolean(page.paused)} onPress={() => router.push("/hosting/profile")} /> : null}
        {one.key === "page" && one.missing.includes("accounts") && page.accounts ? <Button label={page.accounts.title} kind="plain" onPress={() => router.push("/hosting/accounts")} /> : null}
        {one.key === "page" && one.missing.includes("calendar") ? <Button label={own.hours} kind="plain" onPress={() => router.push("/hosting/calendar")} /> : null}
        {one.key === "page" && two.link ? <Words soft>{two.link}</Words> : null}
        {one.key === "page" && two.link && profile?.shareUrl ? <Button label={shareLabel} kind="plain" onPress={() => void Share.share({ message: profile.shareUrl! }).catch(() => {})} /> : null}
        {one.key === "accept" && two.idNeeded ? <IdNeeded needed={two.idNeeded} /> : null}
        {one.key === "accept" && two.accept ? <AcceptSetup setup={two.accept} good disabled={Boolean(page.paused) || busy !== null} onDone={() => read()} /> : null}
      </>
    );
  };

  return (
    <Page
      said={said}
      refreshing={pulling}
      onRefresh={() => {
        // Not while a step is under way: its own reading must be the newest, so that it is the one that counts.
        if (busy) return;
        setPulling(true);
        void read().finally(() => setPulling(false));
      }}
    >
      <BackLink onBack={back} />
      <Title>{title}</Title>
      {page.paused ? <Notice>{page.paused}</Notice> : null}
      {said ? <Notice>{said}</Notice> : null}
      {problem ? <Notice>{problem}</Notice> : null}
      {/* Not taking calls after missed calls (plans/99-host-misses-calls.md): why, and the way back, as on the website's Hosting page. */}
      {page.callsPause ? <CallsPauseBox box={page.callsPause} busy={busy === "take-calls-again"} onPress={() => void step("take-calls-again", {})} /> : null}
      {/* On hold after reports that someone else took her calls (plans/179, part 3): why, and the way to the face check. */}
      {page.hold ? <HoldBox box={page.hold} onBack={() => void read()} /> : null}

      {/* "Getting started": the three large steps (plans/180-three-large-steps.md), with what there is to press under the
          second and the third (plans/176-two-steps-to-start.md): a button for each thing her page still lacks, and her
          page's address with "Share" once it is done; under the third the one button. */}
      {start?.two ? (
        <Card>
          <Heading>{start.title}</Heading>
          {/* (No sentence above the steps, and a done step's tick is green: the founder, 25 December 2026.) */}
          {start.three ? (
            <BigSteps
              steps={start.three}
              under={(key) => {
                const one = start.two!.steps.find((step) => step.key === key);
                return one ? (
                  <>
                    {one.note ? <Words>{one.note}</Words> : null}
                    {underStep(one)}
                  </>
                ) : null;
              }}
            />
          ) : (
            // A server from before plans/180: the two lines.
            start.two.steps.map((one) => (
              <View key={one.key}>
                <Words>
                  {one.done ? <Text style={{ color: colors.good, fontWeight: "700" }}>✓ </Text> : "○ "}
                  {one.line}
                  {one.note ? `\n${one.note}` : ""}
                </Words>
                {underStep(one)}
              </View>
            ))
          )}
        </Card>
      ) : start ? (
        // A server from before plans/176: the six steps, each with its own button.
        <Card>
          <Heading>{start.title}</Heading>
          <Words soft>{start.intro}</Words>
          {start.steps.map((one, index) => (
            <Words key={one.key}>
              {one.done ? "✓ " : "○ "}
              {/* The step's whole sentence with its number, as the server says it; a server from before plans/171, piece 3c, sends the sentence alone. */}
              {typeof one.line === "string" ? one.line : `${index + 1}. ${one.words}`}
              {!one.done && one.note ? `\n${one.note}` : ""}
              {!one.done && one.where === "website" ? `\n${start.onWebsite}` : ""}
            </Words>
          ))}
          {start.steps.some((one) => one.where === "identity") ? <Button label={confirm} kind="plain" onPress={() => router.push("/identity")} /> : null}
          {start.steps.some((one) => one.where === "payouts") ? <Button label={gettingPaid} kind="plain" onPress={() => router.push("/hosting/payouts")} /> : null}
          {start.steps.some((one) => one.where === "calendar") && profile ? <Button label={own.hours} kind="plain" onPress={() => router.push("/hosting/calendar")} /> : null}
          {start.steps.some((one) => one.where === "accounts") && page.accounts ? <Button label={page.accounts.title} kind="plain" onPress={() => router.push("/hosting/accounts")} /> : null}
        </Card>
      ) : null}

      {box ? (
        <Card>
          <Heading>{box.title}</Heading>
          {box.words.trim() !== "" ? <Words>{box.words}</Words> : null}
          <SellerChoice seller={page.seller} chosen={seller} onChoose={setSeller} />
          {/* No box is ticked (the founder, 26 December 2026): one line above the button names it, pressing it is the yes, and each document's name in it is the link (27 December). A server from before sends no such line: each document's link and the tick, as before. */}
          {boxLineParts ? (
            <PressLine parts={boxLineParts} agreements={agreements} />
          ) : (
            <>
              {agreements.map((one) => (
                <TextLink key={one.name} label={readSaid(one)} onPress={() => void openWebsite(one.href)} />
              ))}
              <Tick label={tickSaid(page.form, agreements)} checked={agreed} onChange={setAgreed} />
            </>
          )}
          <Button label={save} says={boxLine ? `${save}. ${boxLine}` : undefined} busy={busy === "box"} onPress={() => void step("box", { sellerKind: seller ?? undefined, agreed: boxLine ? true : agreed, agreements: boxLine || agreed ? shownOf(agreements) : [] })} />
        </Card>
      ) : null}

      <Card>
        <Heading>{profileSaid.title}</Heading>
        {profile ? (
          <>
            {/* Her link stands once (the founder, 25 December 2026): while "Getting started" shows it under step 1, the line about her page and its button are not drawn here. */}
            {start?.two?.link && profile.shareUrl ? null : (
              <Words>
                {profile.words}
                {profile.page ? ` ${profile.page}` : ""}
              </Words>
            )}
            {/* Her page's full address, into the phone's own share sheet ("Copy", Instagram, Messages and the rest). Only for a page anyone can open. */}
            {profile.shareUrl && !start?.two?.link ? <Button label={shareLabel} kind="plain" onPress={() => void Share.share({ message: profile.shareUrl! }).catch(() => {})} /> : null}
            {profile.reason ? <Words>{profile.reason}</Words> : null}
            <Words soft>{profile.summary ?? say(profileSaid.summary, { name: profile.displayName, app: APP_NAME, handle: profile.handle, country: profile.country }, language)}</Words>
            <Button label={profileSaid.change} kind="plain" onPress={() => router.push("/hosting/profile")} />
            <Button label={profile.hide} kind="plain" busy={busy === "hidden"} onPress={() => void step("hidden", { hidden: !profile.hidden })} />
          </>
        ) : (
          <>
            <Words>{page.form.intro}</Words>
            <Button label={own.apply} disabled={Boolean(page.paused)} onPress={() => router.push("/hosting/profile")} />
            {/* What hosting is, with example screens: the website's page, in the browser sheet (plans/108). Applying stays the button above. */}
            <TextLink label={own.aboutHosting} onPress={() => void openWebsite(BECOME_A_HOST_PAGE)} />
          </>
        )}
      </Card>

      {page.accounts ? <AccountsCard accounts={page.accounts} /> : null}

      {page.photo ? (
        <Card>
          <Heading>{page.photo.title}</Heading>
          <Photo photoId={page.photo.id} name={profile?.displayName ?? ""} />
          <Button label={page.photo.locked ? own.aboutPhoto : page.photo.id ? own.changePhoto : own.choosePhoto} kind="plain" onPress={() => router.push("/hosting/photo")} />
        </Card>
      ) : null}

      {/* The payout account, for every host: also when every step is done (to change the bank details at Stripe). */}
      {/* Her requests, always: the home screen shows the way only while one waits, and "Earlier requests" with "Invite" are there too (plans/155, part 3). */}
      {profile ? <Button label={requests} kind="plain" onPress={() => router.push("/requests")} /> : null}
      {profile ? <Button label={own.hours} kind="plain" onPress={() => router.push("/hosting/calendar")} /> : null}
      {profile ? <Button label={own.payouts} kind="plain" onPress={() => router.push("/hosting/payouts")} /> : null}
      {/* Her earnings, for everyone with a host profile: what is ready, what is not yet, and "Collect earnings". */}
      {profile ? <Button label={own.earnings} kind="plain" onPress={() => router.push("/hosting/earnings")} /> : null}

      <Card>
        <Heading>{rules.cancel.title}</Heading>
        <Words soft>{rules.cancel.intro}</Words>
        {rules.cancel.choices.map((choice) => (
          <Tick key={choice.minutes} label={choice.label} checked={chosenMinutes === choice.minutes} onChange={() => setMinutes(choice.minutes)} />
        ))}
        <Button label={rules.cancel.save} kind="plain" busy={busy === "cancel-rule"} onPress={() => void step("cancel-rule", { minutes: chosenMinutes })} />
      </Card>

      <Card>
        <Heading>{rules.verified.title}</Heading>
        <Tick label={rules.verified.label} checked={chosenVerified} onChange={setVerified} />
        <Words soft>{rules.verified.hint}</Words>
        <Button label={save} kind="plain" busy={busy === "verified-only"} onPress={() => void step("verified-only", { on: chosenVerified })} />
      </Card>
    </Page>
  );
}
