import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import { askAt } from "@/ui/ask-box";
import type { AppApprove, AppCallPage, AppPayStep } from "../../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import type { Answer } from "@/lib/api-rules";
import { sameId } from "@/lib/book-rules";
import { approveOf, calendarOf, isCallPage, isPayStep, latestNoteOf, togetherOf } from "@/lib/call-rules";
import { approveHold, placeHold, type CardOutcome } from "@/lib/card";
import { useWatch } from "@/lib/here";
import { aroundWhen } from "../../../../src/lib/home/home-words";
import { say } from "../../../../src/lib/home/say";
import { sentenceParts } from "../../../../src/lib/home/sentence-parts";
import { photosTogether } from "../../../../src/lib/home/we-talked";
import { CustomerVideos } from "@/home/customer-videos";
import { AddNote, LatestNote, PersonLink, TwoPhotos, WeTalkedLines } from "@/home/we-talked";
import { countdownWords, localTime, startLine } from "@/lib/home-rules";
import { useLanguage, useWords } from "@/lib/language";
import { useSigns } from "@/ui/signs";
import { useOpening } from "@/lib/opening";
import { moveOf } from "@/lib/proposal-rules";
import { openCalendarFile, openOutside } from "@/lib/website";
import { BackLink, Button, Card, Heading, Loading, Notice, Page, Problem, TextLink, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";
import { type, useColors } from "@/ui/theme";

/**
 * One call's page before the call (plans/45-phone-apps/08-the-calls-page.md): who and when, the
 * countdown to the room, the customer's confirm-and-pay step, and cancelling. Which of the call's
 * two people is reading, and what they are shown, is decided on the server.
 *
 * When the server says that the saved card only needs its bank's approval, that is offered in place of the
 * sheet: which card, one button, and "Use a different card", which shows the sheet as before
 * (plans/65-approve-with-the-saved-card.md).
 *
 * Paying places a hold in Stripe's own sheet: the money is held, never taken, by it. Whatever
 * the sheet reports, the app then asks the server, which asks Stripe; only the server's answer
 * moves the page on, and the same question is asked whenever this screen comes back to the front
 * with the hold still open. Cancelling shows first what it would mean, and sends that along: if
 * it has turned from free to charged meanwhile, nothing is cancelled and the page says what it
 * means now.
 *
 * Nearly every sentence is the server's, said in the asker's language. The few the app says itself (the booked
 * time, the countdown, the screen of a call that is not there) are the area "call" and, where the home screen says
 * the same, the area "home" (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2k).
 */
export default function CallScreen() {
  const { id: given } = useLocalSearchParams<{ id?: string | string[] }>();
  const id = sameId(given);
  // A screen of its own for each call.
  return <OneCall key={id} id={id} />;
}

function OneCall({ id }: { id: string }) {
  const colors = useColors();
  const signs = useSigns();
  const W = useWords("call");
  const app = useWords("app");
  // "We talked 7 times · Since March", which a host reads while she waits: in her language (plans/171, part 3, piece 3k).
  const talked = useWords("we-talked");
  const language = useLanguage();
  const { refresh: askOpening } = useOpening();
  const watch = useWatch();
  const [page, setPage] = useState<AppCallPage | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  /** What the app has to say about what was just tried, with the state the call's page was in: shown only while it still is. */
  const [said, setSaid] = useState<{ words: string; state: string | null } | null>(null);
  const [busy, setBusy] = useState<"pay" | "approve" | "check" | "cancel" | null>(null);
  /** The server's last answer to "pay" said that the saved card only needs its bank's approval: which card, and the two buttons. */
  const [approval, setApproval] = useState<AppApprove | null>(null);
  /** Stripe's sheet finished and the server has not yet said the money is held: the screen offers to ask again, without the card being entered twice. */
  const [unchecked, setUnchecked] = useState(false);
  /**
   * Why a cancellation was refused, in the server's sentence. It stays beside the cancel button whatever state the
   * page is in when it is read again: the reason is often that the state has just changed (a hold was placed).
   */
  const [cancelSaid, setCancelSaid] = useState<string | null>(null);
  /** The page came back to the front while a step was under way and could not be read then: it is read, hold included, when the step is through. */
  const owedLook = useRef(false);
  /** When the countdown last asked the server whether the room is open, so it never asks in a tight loop. */
  const dueAsked = useRef(0);
  const dueTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  /** "Add to calendar": whether its three choices are shown, and whether the phone opened nothing at the last press. */
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarFailed, setCalendarFailed] = useState(false);
  const [pulling, setPulling] = useState(false);
  /** Every question gets a number when it is asked; only the answer to the newest is used. A step takes one as it begins. */
  const newest = useRef(0);
  const acting = useRef(false);
  const checking = useRef(0);
  const state = useRef<string | null>(null);
  const path = `/api/app/calls/${id}`;
  const refreshSeconds = page?.refreshSeconds ?? null;

  /** Takes an answer that should be the call's page: the page when it was one, null when not, nothing when a newer question has been asked since. */
  const settle = useCallback(
    (answer: Answer<AppCallPage>, mine: number): AppCallPage | null | undefined => {
      if (mine !== newest.current) return undefined;
      if (answer.ok && isCallPage(answer.data) && answer.data.id === id) {
        state.current = answer.data.state;
        // "Nothing was cancelled" is no longer true once the call is cancelled (from another phone, say).
        if (answer.data.state === "cancelled") setCancelSaid(null);
        setPage(answer.data);
        setProblem(null);
        setGone(false);
        if (answer.data.notice) setSaid({ words: answer.data.notice, state: answer.data.state });
        return answer.data;
      }
      if (!answer.ok && answer.code === "not_found") {
        state.current = null;
        setPage(null);
        setGone(true);
      } else if (!answer.ok && (answer.code === "not_valid" || answer.code === "paused")) {
        // A step that was refused, in the server's own sentence. The page stays as it is.
        setSaid({ words: answer.message, state: state.current });
      } else if (!answer.ok && answer.code !== "unreachable") {
        state.current = null;
        setPage(null);
        setGone(false);
        setProblem(answer.message);
        void askOpening();
      } else {
        setGone(false);
        setProblem(answer.ok ? unreachable() : answer.message);
      }
      return null;
    },
    [id, askOpening],
  );

  /** One question that is answered with the call's page. The number is taken before it is sent. */
  const asked = useCallback(
    async (step: "" | "/pay-check" | "/cancel", body?: unknown): Promise<AppCallPage | null | undefined> => {
      const mine = ++newest.current;
      const answer = await ask<AppCallPage>(`${path}${step}`, step === "" ? {} : { body: body ?? {} });
      return settle(answer, mine);
    },
    [path, settle],
  );

  /** Reads the page. With `andHold`, a hold that is still open is also asked about at Stripe, by the server. */
  const look = useCallback(
    async (andHold: boolean, now = false) => {
      if (acting.current) {
        if (andHold) owedLook.current = true;
        return;
      }
      if (!id) {
        setGone(true);
        return;
      }
      const still = watch();
      // The timer's own look waits while any look is still on its way, another of the timer's too: on a connection
      // slower than the timer, each new question would make the answer to the one before it count as out of date,
      // and the page would never change.
      if (!andHold && !now && checking.current > 0) return;
      checking.current++;
      try {
        const got = await asked("");
        // The customer's hold is still open: a card may have been approved while the app was away.
        // (Only while this page is still the one in front: after the person has left it, nothing more is asked for them.)
        if (got?.pay && andHold && !acting.current && still()) await asked("/pay-check");
      } finally {
        checking.current--;
      }
    },
    [id, asked, watch],
  );

  // While the screen is in front: now, and on coming back to the app.
  useFocusEffect(
    useCallback(() => {
      void look(true);
      const listener = AppState.addEventListener("change", (now) => {
        if (now === "active") void look(true);
      });
      return () => {
        listener.remove();
        // Leaving the page: an answer still on its way is no longer used (it would act for a page nobody is looking at),
        // and a reading that was owed to this visit is not made after it (coming back asks for its own).
        newest.current++;
        owedLook.current = false;
        if (dueTimer.current) clearTimeout(dueTimer.current);
      };
    }, [look]),
  );

  /** The countdown says the room should be open by now: the server is asked, at most once every few seconds. */
  const whenDue = useCallback(() => {
    const wait = 3_000 - (Date.now() - dueAsked.current);
    if (dueTimer.current) clearTimeout(dueTimer.current);
    if (wait <= 0) {
      dueAsked.current = Date.now();
      void look(false, true);
    } else {
      dueTimer.current = setTimeout(() => {
        dueAsked.current = Date.now();
        void look(false, true);
      }, wait);
    }
  }, [look]);
  // And, while the page can change by itself, as often as the server says.
  useFocusEffect(
    useCallback(() => {
      if (!refreshSeconds) return undefined;
      const timer = setInterval(() => (AppState.currentState === "active" ? void look(false) : undefined), refreshSeconds * 1000);
      return () => clearInterval(timer);
    }, [look, refreshSeconds]),
  );

  async function pull() {
    setPulling(true);
    await look(true);
    setPulling(false);
  }

  /** When a step is through: the page is read if the step wants it, or (with the hold) if a reading was asked for while the step was under way. */
  function afterStep(wanted: boolean) {
    const owed = owedLook.current;
    owedLook.current = false;
    if (owed) void look(true);
    else if (wanted) void look(false, true);
  }

  /**
   * Confirm and pay: Stripe's sheet places the hold, and then the server says whether the money is held.
   *
   * `way`: "start" is the page's own button. If the server then says that the saved card only needs its bank's
   * approval, nothing of Stripe's is shown yet: the screen offers "approve" (the bank's step, with that card) and
   * "other" (the sheet, as before). Each press asks the server anew, so a step is never used that has gone stale.
   */
  async function pay(words: NonNullable<AppCallPage["pay"]>, way: "start" | "approve" | "other" = "start") {
    if (acting.current) return;
    acting.current = true;
    const still = watch();
    newest.current++;
    setBusy(way === "approve" ? "approve" : "pay");
    setSaid(null);
    setUnchecked(false);
    const offered = approval;
    const step = await ask<AppPayStep | AppCallPage>(`${path}/pay`, { body: {} });
    let outcome: CardOutcome | null = null;
    // The money is held already (the answer is then the page itself), or the sheet is shown.
    const usable = step.ok && isPayStep(step.data);
    const offer = step.ok && isPayStep(step.data) ? approveOf(step.data) : null;
    // What the server offers now is what the screen offers from here on.
    if (usable) setApproval(offer);
    if (offer && way === "start") {
      // The saved card only needs its bank's approval: the choice is put on the screen, and this press is through.
      acting.current = false;
      setBusy(null);
      afterStep(false);
      return;
    }
    if (step.ok && isPayStep(step.data)) {
      if (way !== "approve") outcome = await placeHold(step.data, id, words.button, still);
      // Approving is no longer offered (another card was tried meanwhile, say): no sheet comes up unasked.
      else outcome = offer ? await approveHold(step.data, offer.paymentMethodId, still) : "failed";
    }
    // What is said when the bank's own step was closed or did not go through, in place of the sheet's sentences.
    const approving = way === "approve" ? (offer ?? offered) : null;
    if (outcome === "not_shown") outcome = null;
    if (!still()) {
      // The person has left this page meanwhile: nothing more is asked for them now. When they come back to it,
      // the page asks the server where the hold stands.
      acting.current = false;
      setBusy(null);
      // (Unless they are back already, on this very page: then it is read now, as coming back to it would have.)
      if (owedLook.current) {
        owedLook.current = false;
        void look(true);
      }
      return;
    }
    // An approval that did not go through: the server is asked anew what it offers. A card its bank refused outright
    // is no longer offered for approval, and the page's own button is back, which leads to the card sheet. A bank's
    // step that only failed or was closed is still offered.
    if (way === "approve" && offer && outcome === "failed") {
      const again = await ask<AppPayStep | AppCallPage>(`${path}/pay`, { body: {} });
      if (again.ok && isPayStep(again.data)) setApproval(approveOf(again.data));
    }
    // Whatever the sheet said, and also when it was not shown: the server is asked where the hold stands.
    const after = await asked("/pay-check");
    if (after?.pay) {
      if (outcome === null) setSaid(!step.ok ? { words: step.message, state: after.state } : !usable && !isCallPage(step.data) ? { words: unreachable(), state: after.state } : null);
      else setSaid({ words: outcome === "given_up" ? (approving?.givenUp ?? words.givenUp) : outcome === "failed" ? (approving?.notApproved ?? words.notHeld) : words.notConfirmed, state: after.state });
    }
    if (outcome === "finished" && (!after || after.pay)) setUnchecked(true);
    if (!step.ok && step.code !== "not_valid" && step.code !== "unreachable" && step.code !== "paused" && step.code !== "not_found") void askOpening();
    acting.current = false;
    setBusy(null);
    afterStep(!after && still());
  }

  /** Asks the server once more whether the money is held. Stripe's sheet is not opened again. */
  async function checkAgain(words: NonNullable<AppCallPage["pay"]>) {
    if (acting.current) return;
    acting.current = true;
    const still = watch();
    newest.current++;
    setBusy("check");
    setSaid(null);
    const after = await asked("/pay-check");
    if (after?.pay) setSaid({ words: words.notConfirmed, state: after.state });
    if (after && !after.pay) setUnchecked(false);
    acting.current = false;
    setBusy(null);
    // (Only while this page is still in front: coming back to it reads it anyway.)
    afterStep(!after && still());
  }

  /** Cancels the call, as it was shown to mean. If it means something else by now, nothing is cancelled and the page is read again. */
  async function cancel(shown: "free" | "late_charge") {
    if (acting.current) return;
    acting.current = true;
    const still = watch();
    const mine = ++newest.current;
    setBusy("cancel");
    setSaid(null);
    setCancelSaid(null);
    const answer = await ask<AppCallPage>(`${path}/cancel`, { body: { shown } });
    const done = settle(answer, mine);
    // Refused, in the server's sentence: it is kept beside the button, also once the page has been read again.
    if (done === null && !answer.ok && (answer.code === "not_valid" || answer.code === "paused")) {
      setSaid(null);
      setCancelSaid(answer.message);
    }
    acting.current = false;
    setBusy(null);
    afterStep(!done && still());
  }

  /**
   * One choice of "Add to calendar" (plans/145, part 2a). The app writes nothing into the phone's calendar and asks
   * for no permission: a calendar's own page is opened in the browser sheet, and the file is handed to the phone's
   * browser. If the phone opened nothing, the server's sentence says so.
   */
  async function addToCalendar(open: (still: () => boolean) => Promise<boolean>) {
    const still = watch();
    setCalendarFailed(false);
    const opened = await open(still);
    if (!opened && still()) setCalendarFailed(true);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/calls"));
  if (gone) {
    return (
      <Page title={W.notFoundTitle}>
        <Words soft>{W.notHere}</Words>
        <Button label={app.back} kind="plain" onPress={back} />
      </Page>
    );
  }
  if (!page) return problem ? <Problem words={problem} onRetry={() => void look(true)} onBack={back} /> : <Loading />;
  const saying = said && said.state === page.state ? said.words : null;
  // (Came with calls now that have no length, plans/85: a server from before it sends none.)
  const noLength = page.noLength && typeof page.noLength.label === "string" && page.noLength.label !== "" ? page.noLength.label : null;
  const mayCheck = unchecked && page.pay !== null;
  // "We talked 7 times" and her latest note, from a server that sends them (plans/164, rule 6a).
  const together = togetherOf(page.together);
  const latestNote = latestNoteOf(page.latestNote);
  const cancelling = page.cancel;
  const move = moveOf(page.move);
  const calendar = calendarOf(page.calendar);
  return (
    <Page refreshing={pulling} onRefresh={() => void pull()}>
      <BackLink onBack={back} />
      <View>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={[styles.title, { color: colors.text }]}>
          {page.title}
        </Text>
        {page.roleWords ? <Text style={[styles.small, { color: colors.soft }]}>{page.roleWords}</Text> : null}
      </View>
      {problem ? <Notice>{problem}</Notice> : null}

      <Card>
        <View>
          {/* A call now that is paid for after the call has no booked end: only its start, under the server's label (plans/85-call-now-pay-after.md). */}
          <Text style={[styles.small, { color: colors.soft }]}>{noLength ?? W.booked}</Text>
          <Words>
            {noLength ? (
              <Text style={styles.bold}>{localTime(page.startsAt)}</Text>
            ) : (
              // "Nov 20, 5:00 PM PST to Nov 20, 5:30 PM PST", the start in bold: one sentence, in the order the language puts the two.
              sentenceParts(W.span, { start: localTime(page.startsAt), end: localTime(page.endsAt) }, {}, language).map((part, at) =>
                typeof part === "string" ? (
                  part
                ) : "bold" in part ? (
                  <Text key={at} style={styles.bold}>
                    {part.bold}
                  </Text>
                ) : null,
              )
            )}
          </Words>
        </View>
        <Words soft>{page.paidHow}</Words>
      </Card>

      {/* "Add to calendar", under the time (plans/145, part 2a): one button that opens three choices. Every word is the server's. */}
      {calendar ? (
        <View>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: calendarOpen }} accessibilityLabel={calendar.button} onPress={() => setCalendarOpen(!calendarOpen)} style={styles.fold}>
            <Text style={[styles.bodyBold, { color: colors.text }]}>
              {signs.fold(calendarOpen)} {calendar.button}
            </Text>
          </Pressable>
          {calendarOpen ? (
            <>
              <TextLink label={calendar.google.label} onPress={() => void addToCalendar((still) => openOutside(calendar.google.address, still))} />
              <TextLink label={calendar.outlook.label} onPress={() => void addToCalendar((still) => openOutside(calendar.outlook.address, still))} />
              <TextLink label={calendar.file.label} onPress={() => void addToCalendar(() => openCalendarFile(calendar.file.page))} />
              {calendarFailed ? <Notice>{calendar.notOpened}</Notice> : null}
            </>
          ) : null}
        </View>
      ) : null}

      {/* In the button's place, for a person whose connected calendar holds this call (plans/145, part 3). The server's words. */}
      {typeof page.inCalendar === "string" && page.inCalendar !== "" ? <Words soft>{page.inCalendar}</Words> : null}

      {/* What is owed for such a call (decision 8): for the host, that the payment did not go through; for the customer, that it is being worked out, or paid. */}
      {typeof page.owedNote === "string" && page.owedNote !== "" ? <Notice>{page.owedNote}</Notice> : null}

      {/* With the countdown on the screen, the page's sentence is what is held on the card: the countdown draws it, until the booked start. */}
      {page.words && !page.room ? (
        <View>
          <Sentence parts={page.words} />
          {page.small ? <Words soft>{page.small}</Words> : null}
        </View>
      ) : null}

      {page.room ? <Countdown key={page.serverNow} page={page} room={page.room} onDue={whenDue} onEnter={() => router.push({ pathname: "/room/[id]", params: { id } })} /> : null}

      {page.pay ? (
        <Card>
          <Heading>{page.pay.title}</Heading>
          {page.pay.points.map((point, index) => (
            <Sentence key={index} parts={point} lead="• " />
          ))}
          {/* The saved card only needs its bank's approval: which card, and nothing of it but its brand and last 4 digits. */}
          {approval ? <Words>{approval.words}</Words> : null}
          {saying ? <Notice>{saying}</Notice> : null}
          {mayCheck ? <Button label={page.pay.checkAgain} busy={busy === "check"} disabled={busy !== null} onPress={() => void checkAgain(page.pay!)} /> : null}
          {approval ? (
            <>
              <Button label={approval.button} kind={mayCheck ? "plain" : "main"} busy={busy === "approve"} disabled={busy !== null} onPress={() => void pay(page.pay!, "approve")} />
              <Button label={approval.otherCard} kind="plain" busy={busy === "pay"} disabled={busy !== null} onPress={() => void pay(page.pay!, "other")} />
            </>
          ) : (
            <Button label={page.pay.button} kind={mayCheck ? "plain" : "main"} busy={busy === "pay"} disabled={busy !== null} onPress={() => void pay(page.pay!)} />
          )}
        </Card>
      ) : saying ? (
        <Notice>{saying}</Notice>
      ) : null}

      {/* While she waits (plans/164, rule 6a): the two photos, "We talked 7 times", and her latest note, open. */}
      {together || latestNote ? (
        <Card>
          {together && together.times > 0 ? (
            <View style={styles.together}>
              {together.ownPhotoId && together.photoId && photosTogether(together.times, together.ownPhotoId, together.photoId) ? <TwoPhotos ownPhotoId={together.ownPhotoId} photoId={together.photoId} name={together.name} /> : null}
              <View style={styles.togetherWords}>
                <WeTalkedLines talked={together} name={photosTogether(together.times, together.ownPhotoId, together.photoId) ? null : together.name} said={talked} language={language} />
              </View>
            </View>
          ) : null}
          {latestNote ? <LatestNote title={latestNote.title} note={latestNote} open /> : together?.person ? <AddNote person={together.person} /> : null}
          {together?.person ? <PersonLink person={together.person} name={together.name} /> : null}
        </Card>
      ) : null}
      {/* The customer's newest videos, for the host (plans/166, part 2); it draws nothing when there is nothing to show. */}
      {/* Not beside a call that is cancelled or over, as on the website; asked for again when the call's state changes. */}
      {page.role === "host" && page.state !== "cancelled" && page.state !== "ended" && page.state !== "blocked" ? <CustomerVideos key={page.state} call={id} /> : null}
      {/* From a server before that plan: her note, folded. */}
      {page.about && page.latestNote === undefined ? (
        // Folded: a host may be showing her screen to someone.
        <Card>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: aboutOpen }} accessibilityLabel={page.about.title} onPress={() => setAboutOpen(!aboutOpen)} style={styles.fold}>
            <Text style={[styles.bodyBold, { color: colors.text }]}>
              {signs.fold(aboutOpen)} {page.about.title}
            </Text>
          </Pressable>
          {aboutOpen ? <Words>{page.about.text}</Words> : null}
        </Card>
      ) : null}

      {/* A call that is over, or was cancelled: on to its results (the times, the receipts, the rating). */}
      {page.details ? <TextLink label={page.details.label} onPress={() => router.push({ pathname: "/results", params: { call: page.id } })} /> : null}
      {/* ("Report" and "Block" are on that screen, behind its three dots: plans/153-after-a-call-less-to-read.md.) */}

      {/* "Propose another time" for this call (plans/131, part 3): what the other person proposed, what this one proposed, and the way to the form. */}
      {move?.theirs ? (
        <Card>
          <Words>{move.theirs.words}</Words>
          <Button label={move.theirs.label} onPress={() => router.push({ pathname: "/proposals/[id]", params: { id: move.theirs!.proposal } })} />
        </Card>
      ) : null}
      {move?.mine ? (
        <View>
          <Words>
            {move.mine.words}
            {localTime(move.mine.until)}
            {move.mine.after ?? "."}
          </Words>
          <TextLink label={move.mine.label} onPress={() => router.push({ pathname: "/proposals/[id]", params: { id: move.mine!.proposal } })} />
        </View>
      ) : null}
      {move?.propose ? <Button label={move.propose.label} kind="plain" disabled={busy !== null} onPress={() => router.push({ pathname: "/move/[id]", params: { id: page.id } })} /> : null}

      {cancelSaid && !cancelling ? <Notice>{cancelSaid}</Notice> : null}
      {cancelling ? (
        <View style={styles.cancel}>
          {cancelSaid ? <Notice>{cancelSaid}</Notice> : null}
          <Words soft>{cancelling.words}</Words>
          <Button
            label={cancelling.button}
            kind="danger"
            busy={busy === "cancel"}
            disabled={busy !== null}
            onPress={() => {
              // What cancelling means is said once more, and goes along with the yes. The question stays on the phone's
              // screen whatever happens beneath it: the yes counts only while this call's page is still the one in front.
              const still = watch();
              askAt(cancelling.button, cancelling.words, [
                { text: cancelling.no, style: "cancel" },
                { text: cancelling.yes, style: "destructive", onPress: () => (still() ? void cancel(cancelling.shown) : undefined) },
              ]);
            }}
          />
        </View>
      ) : null}
    </Page>
  );
}

/**
 * The countdown to the room. It runs on a steady counter from the moment the server's answer
 * came, so it does not jump when the phone's clock is changed. Whether the room is open is the
 * server's word: when the counter says it should be by now, the server is asked, once.
 */
function Countdown({ page, room, onDue, onEnter }: { page: AppCallPage; room: NonNullable<AppCallPage["room"]>; onDue: () => void; onEnter: () => void }) {
  const colors = useColors();
  // The small words many screens say alike (the countdown, "ago", a person's average), in the language in effect (plans/171, piece 2a).
  const small = useWords("small");
  // Its own sentences: the area "call", and what the home screen's card of the next call says too (the area "home").
  const W = useWords("call");
  const home = useWords("home");
  const language = useLanguage();
  const drawnAt = Date.parse(page.serverNow);
  const [passed, setPassed] = useState(0);
  useEffect(() => {
    const startedAt = performance.now();
    const timer = setInterval(() => setPassed(performance.now() - startedAt), 1000);
    return () => clearInterval(timer);
  }, []);
  const now = drawnAt + passed;
  const opensAt = Date.parse(room.opensAt);
  const startsAt = Date.parse(page.startsAt);
  // The server is asked again when the room should be open by now, and when the phone's count has reached the
  // booked start while the answer on the screen is from before it (only the server's own time says the start has come).
  const due = (!room.open && now >= opensAt) || (room.open && now >= startsAt && drawnAt < startsAt);
  const asked = useRef(false);
  useEffect(() => {
    if (!due || asked.current) return;
    asked.current = true;
    onDue();
  }, [due, onDue]);

  const words = countdownWords(small, (opensAt - now) / 1000, language);
  // "Opens Dec 2, 5:00 PM PST": the moment is written by the phone, where the language puts it.
  const opens = aroundWhen(W.opens);
  return (
    <>
    {/* "$40.00 is held on your card. You are charged after the call.": gone at the booked start by this screen's own count, also when the server cannot be asked again (plans/63-three-small-decisions.md). */}
    {page.words && now < startsAt ? <Sentence parts={page.words} /> : null}
    <View style={[styles.room, { backgroundColor: room.open ? colors.notice : colors.surface, borderColor: room.open ? colors.noticeLine : colors.line }]}>
      {room.open ? (
        <>
          {/* A call now has no booked start: it started when she accepted (plans/151). */}
          <Heading>{page.noLength ? W.hasStarted : home.roomOpen}</Heading>
          {page.noLength ? null : <Words soft>{startLine(home, small, startsAt, drawnAt, now, language)}</Words>}
          {/* On to the call's own screen: the camera check, and then the room. Whether one may enter is the server's word there. */}
          <Button label={room.enter} onPress={onEnter} />
        </>
      ) : due ? (
        <Words soft>{home.checking}</Words>
      ) : (
        <>
          {/* One line (the founder, 21 December 2026): the moment it opens, and the count only when it is near. */}
          <Heading>{words?.everySecond ? say(W.opensInApp, { clock: words.text }, language) : `${opens.before}${localTime(room.opensAt)}${opens.after}`}</Heading>
        </>
      )}
    </View>
    </>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: type.title, fontWeight: "700", lineHeight: 32, letterSpacing: -0.3 },
  small: { fontSize: type.small, lineHeight: 20 },
  together: { flexDirection: "row", alignItems: "center", gap: 12 },
  togetherWords: { flex: 1 },
  bold: { fontWeight: "700" },
  bodyBold: { fontSize: type.body, fontWeight: "700", lineHeight: 22 },
  fold: { minHeight: 44, justifyContent: "center" },
  cancel: { gap: 8 },
  room: { borderWidth: 1, borderRadius: 24, padding: 20, gap: 8 },
});
