import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Share, Text, View } from "react-native";
import type { AppHosting, AppHostingDone } from "../../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import { firstMissing, isHosting, shownOf } from "@/lib/hosting-rules";
import { pressParts, pressSaid, readSaid, tickSaid } from "@/lib/hosting-tick";
import { useLanguage, useWords } from "@/lib/language";
import { PressLine } from "@/hosting/press-line";
import { SellerChoice } from "@/hosting/seller-choice";
import { AcceptSetup } from "@/requests/accept-setup";
import { IdNeeded } from "@/requests/id-needed";
import { CallsPauseBox } from "@/hosting/calls-pause-box";
import { HoldBox } from "@/hosting/hold-box";
import { useOpening } from "@/lib/opening";
import { BECOME_A_HOST_PAGE, openWebsite } from "@/lib/website";
import { TopPhoto } from "@/ui/top-photo";
import { BackLink, Button, Card, Heading, Loading, Notice, Page, Problem, TextLink, Tick, Title, Words } from "@/ui/pieces";
import { Row, Rows } from "@/ui/rows";
import { APP_NAME } from "../../../../src/lib/home/app-name";
import { say } from "../../../../src/lib/home/say";

/**
 * "Hosting" (plans/45-phone-apps/14-becoming-a-host.md): where a host's page stands, the one button for the step
 * she is still on, and a short list of rows (plans/183-hosting-rows-open-in-place.md, as on the website's Hosting
 * page): her profile, her accounts, her photo, getting paid, her two rules. A row opens in place, or leads to the
 * screen the app already has for it. Someone who is not a host yet applies from here.
 *
 * Every sentence and every choice is the server's. A step is sent, the server's sentence about it
 * is shown, and the screen reads everything again: nothing here is worked out on the phone.
 */
export default function HostingScreen() {
  const { refresh: askOpening } = useOpening();
  // "Share my link" in the reader's language (plans/171, piece 3b).
  const shareLabel = useWords("share-link").button;
  // The screen's own rows and headings (piece 3c). Its title is the top bar's word, "Save" the Following screen's:
  // a sentence stands once. Everything else is the server's.
  const language = useLanguage();
  const title = useWords("frame").hosting;
  const own = useWords("hosting").app;
  const requests = useWords("hosting").requests;
  const save = useWords("following").save;
  /** Said when a step's answer cannot be read: it may have been done or not. */
  const notKnown = useWords("app").notKnown;
  // The row "My host profile" (piece 3d), and the rows of her accounts and her photo (piece 3e).
  const profileSaid = useWords("host-profile");
  const accountsSaid = useWords("accounts");
  const [page, setPage] = useState<AppHosting | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  // What is chosen on the screen and not yet saved.
  const [seller, setSeller] = useState<string | null>(null);
  // Which way her page should stand, while she has picked one and not saved it yet. Nothing is sent until "Save".
  const [picked, setPicked] = useState<string | null>(null);
  // Whether the three ways stand open: "Change" opens them, and a saved choice closes them.
  const [choosing, setChoosing] = useState(false);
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
      setPicked(null);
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

  /** Sends one step, says the server's sentence about it, and reads everything again. Gives back whether the server did it: not when another step is still under way (nothing is sent then), and not when it refused or never answered. */
  async function step(name: string, body: Record<string, unknown>): Promise<boolean> {
    if (busy) return false;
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
    return answer.ok;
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
  // What is left of "Getting started" (plans/183): one green button for the step she is on, and nothing once both
  // are done. While her profile, her hours or an account are missing it leads to the screen for the first of them;
  // after that it is the one button for her ID check and her payouts (plans/176, part 3).
  const two = start?.two ?? null;
  const pageStep = two?.steps.find((one) => one.key === "page") ?? null;
  const acceptStep = two?.steps.find((one) => one.key === "accept") ?? null;
  const missing = pageStep && !pageStep.done ? firstMissing(pageStep.missing, Boolean(page.accounts)) : null;
  const stepName = (key: "page" | "accept") => start?.three?.find((one) => one.key === key)?.name;
  const share = () => void Share.share({ message: profile?.shareUrl ?? "" }).catch(() => {});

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
      {/* Her photo, or her letters, as customers see it on her page, above the heading as on the website. It is changed
          from her Account screen (the founder, 1 January 2027: "My account only"), so here it has no camera; pressing
          it opens the photo screen. */}
      {profile && page.photo ? <TopPhoto photoId={page.photo.locked ? null : page.photo.id} name={profile.displayName} label={page.photo.locked ? own.aboutPhoto : page.photo.id ? own.changePhoto : own.choosePhoto} camera={false} onPress={() => router.push("/photo")} /> : null}
      <Title>{title}</Title>
      {/* Where her page stands, at the top and not inside a row that may be closed. A page anyone can open: its address, and "Share my link" into the phone's own share sheet ("Copy", Instagram, Messages and the rest). */}
      {profile?.shareUrl ? (
        <>
          {/* An unlisted page says so before its address, as on the website; a public one shows the address alone. */}
          {profile.visibility?.chosen === "unlisted" ? <Words>{profile.words}</Words> : null}
          <Words>{profile.shareUrl.replace(/^https?:\/\//, "")}</Words>
          <Button label={shareLabel} kind="plain" onPress={share} />
        </>
      ) : profile ? (
        <>
          {/* (A server from before "Share my link" sends a public page's address without one to share: it stands after the sentence, as it did.) */}
          <Words>{profile.page ? `${profile.words} ${profile.page}` : profile.words}</Words>
          {profile.reason ? <Words>{profile.reason}</Words> : null}
        </>
      ) : null}
      {/* Only while something else keeps a page that is not public yet from showing; and for someone with no profile whose ID check gave an age under 18, why nothing leads on. */}
      {(!profile || profile.status === "pending") && pageStep?.note ? <Words soft>{pageStep.note}</Words> : null}
      {page.paused ? <Notice>{page.paused}</Notice> : null}
      {said ? <Notice>{said}</Notice> : null}
      {problem ? <Notice>{problem}</Notice> : null}
      {/* Not taking calls after missed calls (plans/99-host-misses-calls.md): why, and the way back, as on the website's Hosting page. */}
      {page.callsPause ? <CallsPauseBox box={page.callsPause} busy={busy === "take-calls-again"} onPress={() => void step("take-calls-again", {})} /> : null}
      {/* On hold after reports that someone else took her calls (plans/179, part 3): why, and the way to the face check. */}
      {page.hold ? <HoldBox box={page.hold} onBack={() => void read()} /> : null}

      {profile && missing ? (
        <Button
          label={stepName("page") ?? profileSaid.title}
          kind="good"
          disabled={Boolean(page.paused)}
          // Her hours and her accounts open on the guided way, with its "Continue" to what comes next (Astra's check): the
          // rows further down open the same two screens without it.
          onPress={() => (missing === "profile" ? router.push("/hosting/profile") : router.push({ pathname: missing === "accounts" ? "/hosting/accounts" : "/hosting/calendar", params: { guided: "1" } }))}
        />
      ) : profile && acceptStep && !acceptStep.done && two ? (
        <>
          {two.idNeeded ? <IdNeeded needed={two.idNeeded} /> : null}
          {/* The button for both carries the step's own name, which stood over it in the list. */}
          {two.accept ? <AcceptSetup setup={two.accept} label={two.accept.does === "both" ? stepName("accept") : undefined} good disabled={Boolean(page.paused) || busy !== null} onDone={() => read()} /> : null}
        </>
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

      {profile ? (
        <>
          {/* Her page: her profile and her accounts. */}
          <Rows>
            <Row name={profileSaid.title}>
              <Words soft>{profile.summary ?? say(profileSaid.summary, { name: profile.displayName, app: APP_NAME, handle: profile.handle, country: profile.country }, language)}</Words>
              <Button label={profileSaid.change} kind="plain" onPress={() => router.push("/hosting/profile")} />
              {/* How her page stands, in one line, with a small grey "Change" under it. "Change" opens the three ways: radio buttons, each with what it does, and nothing changes until "Save", which shows only while her choice is another than the saved one. A server from before it sends the one button. */}
              {profile.visibility ? (
                <View>
                  {/* The line and its small "Change" beside each other; at large text "Change" goes under the line. */}
                  <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12 }}>
                    <Words>{profile.visibility.stands}</Words>
                    {choosing ? null : <TextLink soft label={profile.visibility.change} name={`${profile.visibility.change}: ${profile.visibility.label}`} onPress={() => setChoosing(true)} />}
                  </View>
                  {choosing ? (
                    <View accessibilityRole="radiogroup" accessibilityLabel={profile.visibility.label}>
                      {profile.visibility.choices.map((one) => (
                        <Tick key={one.value} radio label={`${one.label}. ${one.line}`} checked={(picked ?? profile.visibility?.chosen) === one.value} onChange={() => setPicked(one.value)}>
                          <Text style={{ fontWeight: "600" }}>{one.label}</Text>
                          {`\n${one.line}`}
                        </Tick>
                      ))}
                      {picked !== null && picked !== profile.visibility.chosen ? (
                        <Button
                          label={profile.visibility.save}
                          busy={busy === "visibility"}
                          onPress={() =>
                            // The three fold away only once the server has done it: a press that sent nothing (another step was under way) leaves her pick as it is.
                            void step("visibility", { to: picked }).then((done) => {
                              if (done) setChoosing(false);
                            })
                          }
                        />
                      ) : null}
                    </View>
                  ) : null}
                </View>
              ) : (
                <Button label={profile.hide} kind="plain" busy={busy === "hidden"} onPress={() => void step("hidden", { hidden: !profile.hidden })} />
              )}
            </Row>
            {page.accounts ? (
              <Row name={page.accounts.title} value={page.accounts.list.map((one) => one.name).join(", ")}>
                {page.accounts.list.length > 0 ? page.accounts.list.map((one) => <Words key={one.id}>{one.name}</Words>) : <Words soft>{accountsSaid.noneYet}</Words>}
                <Button label={page.accounts.list.length > 0 ? accountsSaid.myAccounts : accountsSaid.howToConnect} kind="plain" onPress={() => router.push("/hosting/accounts")} />
              </Row>
            ) : null}
          </Rows>
          {/* Her money. The payout account, for every host: also when every step is done (to change the bank details at Stripe). Her earnings: what is ready, what is not yet, and "Collect earnings". */}
          <Rows>
            <Row name={own.payouts} onPress={() => router.push("/hosting/payouts")} />
            <Row name={own.earnings} onPress={() => router.push("/hosting/earnings")} />
          </Rows>
        </>
      ) : (
        <Card>
          <Heading>{profileSaid.title}</Heading>
          <Words>{page.form.intro}</Words>
          <Button label={own.apply} disabled={Boolean(page.paused)} onPress={() => router.push("/hosting/profile")} />
          {/* What hosting is, with example screens: the website's page, in the browser sheet (plans/108). Applying stays the button above. */}
          <TextLink label={own.aboutHosting} onPress={() => void openWebsite(BECOME_A_HOST_PAGE)} />
        </Card>
      )}

      {/* Her two rules, each opening in place. */}
      <Rows>
        <Row name={rules.cancel.title} value={rules.cancel.choices.find((choice) => choice.minutes === rules.cancel.chosen)?.label}>
          <Words soft>{rules.cancel.intro}</Words>
          {rules.cancel.choices.map((choice) => (
            <Tick key={choice.minutes} label={choice.label} checked={chosenMinutes === choice.minutes} onChange={() => setMinutes(choice.minutes)} />
          ))}
          <Button label={rules.cancel.save} kind="plain" busy={busy === "cancel-rule"} onPress={() => void step("cancel-rule", { minutes: chosenMinutes })} />
        </Row>
        <Row name={rules.verified.title} value={rules.verified.value}>
          <Tick label={rules.verified.label} checked={chosenVerified} onChange={setVerified} />
          <Button label={save} kind="plain" busy={busy === "verified-only"} onPress={() => void step("verified-only", { on: chosenVerified })} />
        </Row>
      </Rows>

      {/* Her requests, always: the home screen shows the way only while one waits, and "Earlier requests" with "Invite" are there too (plans/155, part 3). And her hours. */}
      {profile ? (
        <Rows>
          <Row name={requests} onPress={() => router.push("/requests")} />
          <Row name={own.hours} onPress={() => router.push("/hosting/calendar")} />
        </Rows>
      ) : null}
    </Page>
  );
}
