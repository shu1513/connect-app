import { router, useFocusEffect, useIsFocused, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { CardField } from "@stripe/stripe-react-native";
import { Alert, AppState, Pressable, StyleSheet, Text, View } from "react-native";
import type { AppBooking, AppCardStep } from "../../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE, type Answer } from "@/lib/api-rules";
import { isBooking, isCardStep, sameId } from "@/lib/book-rules";
import { isNewestCardField, newCardField, readyForCardField, saveTypedCard, type CardOutcome } from "@/lib/card";
import { useWatch } from "@/lib/here";
import { clockWords, localSpan, localTime } from "@/lib/home-rules";
import { movesToCall, secondsLeft } from "@/lib/now-rules";
import { useOpening } from "@/lib/opening";
import { chooseTimeOf } from "@/lib/proposal-rules";
import { blockSent } from "@/lib/requests-fresh";
import { WriteTo } from "@/messages/write-to";
import { Asker, askBeforeAccepting } from "@/requests/asker";
import { IdNeeded } from "@/requests/id-needed";
import { NoteBox } from "@/requests/note-box";
import { Propose } from "@/requests/propose";
import { BackLink, Button, Card, Heading, KeepsPlace, Loading, Notice, Page, Problem, TextLink, Words } from "@/ui/pieces";
import { Photo } from "@/ui/photo";
import { type, useColors } from "@/ui/theme";

/**
 * One request for a call, for the customer who made it
 * (plans/45-phone-apps/06-asking-for-a-call.md): where it stands, the card step of a paid one, and
 * taking it back; and for the host it was sent to (07-a-hosts-requests.md): who is asking, as far
 * as she may know, Accept and Decline, "Propose another time", and her private note. Either of them can block the other.
 * Which of the two is reading, and what they are shown, is decided on the server. The page asks
 * the server again by itself while the request waits, and after any answer it shows what really
 * happened, whichever answer won.
 *
 * The card goes into Stripe's own sheet. Whatever the sheet reports, the app then asks the
 * server, which asks Stripe; only the server's answer moves the request on. The same question is
 * asked whenever this screen comes to the front at the card step, so a card saved while the app
 * was away (a bank's approval, the app closed meanwhile) is noticed.
 *
 * A call asked for "now" (plans/45-phone-apps/11-available-now.md, decision 7) is the same request
 * with other clocks: its wait is counted down from the server's own "now", the page asks again
 * every couple of seconds, and when the host accepts while the customer is watching, the call's
 * page opens by itself (that page holds the money and leads into the room).
 */
export default function RequestScreen() {
  const { id: given } = useLocalSearchParams<{ id?: string | string[] }>();
  // The id as the server writes it; a link may carry it in capitals. Anything that is no id leads to "not found".
  const id = sameId(given);
  // A screen of its own for each request.
  return <OneRequest key={id} id={id} />;
}

function OneRequest({ id }: { id: string }) {
  const colors = useColors();
  const { opening, refresh: askOpening } = useOpening();
  const availableNowOn = opening.kind === "ready" && opening.start.switches.availableNow;
  const watch = useWatch();
  const [page, setPage] = useState<AppBooking | null>(null);
  /** The page as it was last shown, and when the phone heard it: for the countdown of a call asked for "now", and for noticing that it was accepted. */
  const shown = useRef<AppBooking | null>(null);
  const [readAt, setReadAt] = useState(0);
  const [tick, setTick] = useState(0);
  /** Whether this screen is the one in front, without a break, since it was last opened: only then does it lead on to the call by itself. */
  const inFront = useRef<() => boolean>(() => false);
  const [problem, setProblem] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  /**
   * What the app has to say about what was just tried (the card, taking the request back), with the stage
   * the request was at. It is shown only while the request is still at that stage: "your card could not be
   * confirmed yet" never stands under a request that has since been sent.
   */
  const [said, setSaid] = useState<{ words: string; stage: string | null } | null>(null);
  const [busy, setBusy] = useState<"card" | "check" | "back" | "accept" | "decline" | "propose" | "block" | "finish" | null>(null);
  /**
   * Stripe took the card, and the server has not yet said that the card is saved (it could not be asked, or
   * could not tell yet). The card may well be saved: the screen then offers to ask the server again, without the
   * card being entered a second time.
   */
  const [unchecked, setUnchecked] = useState(false);
  // Whether the card field holds a whole card (number, expiry date, security code, postal code). Stripe's field says so; the app never sees the card.
  const [cardWhole, setCardWhole] = useState(false);
  // The number of the card field this screen shows; null while it shows none (Stripe is not set up yet, or the field is being made afresh).
  const [field, setField] = useState<number | null>(null);
  const focused = useIsFocused();
  const [pulling, setPulling] = useState(false);
  /**
   * Every question to the server gets a number when it is asked, and only the answer to the newest question is
   * used. A step (the card, taking back) takes a number as it begins, so a reading that was still on its way can
   * never put back what the step changed.
   */
  const newest = useRef(0);
  /** A step is under way: nothing else is asked meanwhile. */
  const acting = useRef(false);
  /** A reading that must not be skipped was asked for while a step was under way: it is made when the step is through. */
  const owed = useRef(false);
  /**
   * The note box has asked for the stored note to be read again (after a save, or a refused one), and no plain
   * reading of the page has come in since. It stays so until one does, whatever overtakes what on the way: a step
   * that finds it so reads the page again when it is through.
   */
  const noteDue = useRef(false);
  /**
   * The host's stored note as the latest plain reading of the page found it, and how many such readings have come
   * in: what the note box goes by. Only a plain reading counts. The answer to a step (Accept, say) may have read
   * the note before a save that crossed it, and would put the older note back in the box; from such an answer the
   * stage and what may be done are taken at once, and the note waits for the next plain reading.
   */
  const [noteRead, setNoteRead] = useState<{ count: number; text: string | null }>({ count: 0, text: null });
  /** Whether the page on the screen has a note box. An answer that first brings one is its first reading, whatever kind of answer it is. */
  const hasNote = useRef(false);
  /** How many readings that also ask about the card are under way: the timer's plain reading does not cut in on them. */
  const checking = useRef(0);
  /** A plain reading by the timer is on its way. */
  const plain = useRef(false);
  /** The stage the screen shows, for words that belong to it. */
  const stage = useRef<string | null>(null);
  const path = `/api/app/bookings/${id}`;
  const refreshSeconds = page?.refreshSeconds ?? null;

  /**
   * Takes an answer that should be the request's page. Gives the page back when it was one; null when it was
   * not (refused, not reached); and nothing at all (undefined) when a newer question has been asked since, so
   * that this answer no longer says anything.
   */
  const settle = useCallback(
    (answer: Answer<AppBooking>, mine: number, plain: boolean): AppBooking | null | undefined => {
      if (mine !== newest.current) return undefined;
      if (answer.ok && isBooking(answer.data) && answer.data.id === id) {
        stage.current = answer.data.stage;
        // A call asked for "now" was accepted while its wait stood on this screen: on to the call's page, which
        // holds the money and opens the room. (Only while this screen is still the one in front.)
        const callId = movesToCall(shown.current, answer.data);
        shown.current = answer.data;
        setReadAt(Date.now());
        setPage(answer.data);
        if (callId && inFront.current()) router.push({ pathname: "/calls/[id]", params: { id: callId } });
        const stored = answer.data.host?.note ?? null;
        if (stored && (plain || !hasNote.current)) setNoteRead((was) => ({ count: was.count + 1, text: stored.text }));
        // A plain reading has come in: what the note box asked for is done.
        if (plain) noteDue.current = false;
        hasNote.current = stored !== null;
        setProblem(null);
        setGone(false);
        // What a step just did ("your request was taken back") belongs to the stage it led to.
        if (answer.data.notice) setSaid({ words: answer.data.notice, stage: answer.data.stage });
        return answer.data;
      }
      if (!answer.ok && answer.code === "not_found") {
        // No such request, or not this person's: the same answer either way, and nothing of an earlier answer stays.
        stage.current = null;
        setPage(null);
        setGone(true);
      } else if (!answer.ok && (answer.code === "not_valid" || answer.code === "paused" || answer.code === "switched_off")) {
        // A step that was refused, in the server's own sentence. The page stays as it is.
        setSaid({ words: answer.message, stage: stage.current });
      } else if (!answer.ok && answer.code !== "unreachable") {
        stage.current = null;
        setPage(null);
        setGone(false);
        setProblem(answer.message);
        void askOpening();
      } else {
        setGone(false);
        setProblem(answer.ok ? UNREACHABLE : answer.message);
      }
      return null;
    },
    [id, askOpening],
  );

  /** One question that is answered with the request's page. The number is taken before it is sent. */
  const asked = useCallback(
    async (step: "" | "/card-saved" | "/take-back" | "/accept" | "/decline" | "/propose" | "/propose-times" | "/block" | "/finish", sent: Record<string, unknown> = {}): Promise<AppBooking | null | undefined> => {
      const mine = ++newest.current;
      const answer = await ask<AppBooking>(`${path}${step}`, step === "" ? {} : { body: sent });
      return settle(answer, mine, step === "");
    },
    [path, settle],
  );

  /** One reading of the page. With `andCard`, a request at its card step is also asked about at Stripe, by the server. */
  const read = useCallback(
    async (andCard: boolean) => {
      const got = await asked("");
      if (got?.card && andCard && !acting.current) {
        // No page back: the server could not be asked, or could not tell. A card may be saved all the same (the app
        // may have been closed in the middle of a bank's approval): the screen then offers to ask again. (An answer
        // that a newer question has overtaken says nothing either way.)
        if ((await asked("/card-saved")) === null) setUnchecked(true);
      }
    },
    [asked],
  );

  /**
   * Reads the page, unless a step is under way. `now`: a reading that must not be skipped (after a step, to
   * show where the request really stands), even while a fuller reading is still on its way.
   */
  const look = useCallback(
    async (andCard: boolean, now = false) => {
      if (acting.current) {
        if (now) owed.current = true;
        return;
      }
      if (!id) {
        setGone(true);
        return;
      }
      // The timer's plain reading stands back while a fuller one is under way: overtaking it would drop the question
      // about the card that follows it (a card saved while the app was away would then go unnoticed).
      if (!andCard && !now && checking.current > 0) return;
      // Nor does the timer ask again while its own last question has no answer yet: on a slow connection every
      // answer would otherwise be dropped for a newer question, and an accepted call "now" would never be seen.
      if (!andCard && !now && plain.current) return;
      if (andCard) checking.current++;
      else plain.current = true;
      try {
        await read(andCard);
      } finally {
        if (andCard) checking.current--;
        else plain.current = false;
      }
    },
    [id, read],
  );

  // While the screen is in front: now, and on coming back to the app.
  useFocusEffect(
    useCallback(() => {
      inFront.current = watch();
      void look(true);
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") void look(true);
      });
      return () => listener.remove();
    }, [look, watch]),
  );
  // The card field. Stripe is set up first, with the key the page carries, and only then is the field shown. Stripe's
  // kit reads the card from the field made last, whichever screen asks: a screen that comes back in front after
  // another request showed a field drops its own and makes a new one (what was typed in the old one is gone).
  // And a screen that is not in front holds no field at all: on Android the kit forgets the newest field when ANY
  // field is taken away, so a field left on a screen behind could, on leaving late, empty the one in front. The
  // field goes when this screen loses its place in front, which is always before another screen can make one.
  useFocusEffect(
    useCallback(
      () => () => {
        setField(null);
        setCardWhole(false);
      },
      [],
    ),
  );
  const cardKey = page?.card?.publishableKey ?? null;
  const fieldStale = focused && field !== null && !isNewestCardField(field);
  useEffect(() => {
    if (!focused || !cardKey || (field !== null && isNewestCardField(field))) return undefined;
    let live = true;
    void readyForCardField(cardKey).then((ready) => {
      if (!live || !ready) return;
      setCardWhole(false);
      setField(newCardField());
    });
    return () => {
      live = false;
    };
  }, [focused, field, cardKey]);
  // The countdown of a call asked for "now" moves once a second. (The phone only counts how long ago the server answered.)
  const counting = page?.countdown != null;
  useEffect(() => {
    if (!counting) return undefined;
    const timer = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [counting]);
  // And, while the request can still change by itself, as often as the server says. (Apart from the reading above,
  // so that learning how often to ask does not ask everything a second time.)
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

  /** The card step: the card typed into Stripe's field on this screen is saved by Stripe, and then the server's word on whether it was. */
  async function card(words: NonNullable<AppBooking["card"]>) {
    if (acting.current) return;
    acting.current = true;
    // The card is sent only from the screen it was typed on, for the person who typed it: not after they have left
    // it (even if they have come back since), and not for somebody who has signed in meanwhile.
    const still = watch();
    // From here on, a reading that was still on its way no longer counts.
    newest.current++;
    setBusy("card");
    setSaid(null);
    setUnchecked(false);
    const step = await ask<AppCardStep>(`${path}/card`, { body: {} });
    let outcome: CardOutcome | null = null;
    // Stripe's own sentence for a card it refused, as the website shows it.
    let stripeSays: string | null = null;
    const usable = step.ok && isCardStep(step.data);
    if (step.ok && isCardStep(step.data)) ({ outcome, says: stripeSays } = await saveTypedCard(step.data, still));
    if (outcome === "not_shown") outcome = null;
    // Whatever the sheet said, and also when it was not shown: the server is asked where the request stands.
    const after = await asked("/card-saved");
    if (after?.card) {
      // No sheet: refused in the server's sentence, an answer that could not be used, or the person had left (nothing to say).
      if (outcome === null) setSaid(!step.ok ? { words: step.message, stage: after.stage } : !usable ? { words: UNREACHABLE, stage: after.stage } : null);
      else setSaid({ words: outcome === "given_up" ? words.givenUp : outcome === "failed" ? (stripeSays ?? words.notSaved) : words.notConfirmed, stage: after.stage });
    }
    // The sheet finished, and the request is not sent as far as the app knows: the card may be saved all the same.
    if (outcome === "finished" && (!after || after.card)) setUnchecked(true);
    if (!step.ok && step.code !== "not_valid" && step.code !== "unreachable" && step.code !== "paused" && step.code !== "switched_off") void askOpening();
    acting.current = false;
    setBusy(null);
    // No page came back (the question was refused, or could not be asked): read it, so the screen shows where the
    // request really stands.
    if (!after) void look(false);
  }

  /** Asks the server once more whether the card that was entered has been saved. The card is not sent to Stripe again. */
  async function checkAgain(words: NonNullable<AppBooking["card"]>) {
    if (acting.current) return;
    acting.current = true;
    newest.current++;
    setBusy("check");
    setSaid(null);
    const after = await asked("/card-saved");
    if (after?.card) setSaid({ words: words.notConfirmed, stage: after.stage });
    if (after && !after.card) setUnchecked(false);
    acting.current = false;
    setBusy(null);
    // Refused, or not reached: the page is read, so the screen shows where the request stands and what can be done.
    if (!after) void look(false);
  }

  /** A step that is answered with the page as it stands afterwards: taking back, accepting, declining, proposing another time (`sent`: the day and time, and the time zone the form named), blocking. */
  async function act(step: "back" | "accept" | "decline" | "propose" | "block" | "finish", sent: Record<string, unknown> = {}) {
    if (acting.current) return;
    acting.current = true;
    newest.current++;
    setBusy(step);
    setSaid(null);
    // A list of requests kept on its screen from before must not show this person again without a fresh reading.
    if (step === "block") blockSent();
    // (The form with every time that works sends its times to a step of its own: plans/131, part 3.)
    const done = await asked(step === "back" ? "/take-back" : step === "propose" && "stretches" in sent ? "/propose-times" : `/${step}`, sent);
    acting.current = false;
    setBusy(null);
    // Refused (it was answered meanwhile, say), or a reading was asked for meanwhile (a note was saved): the page is
    // read again, so it shows where the request stands now.
    const wanted = owed.current;
    owed.current = false;
    // (Also when the note box is still owed its reading: this step has overtaken whatever reading was on its way.)
    if (!done || wanted || noteDue.current) void look(false, true);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  if (gone) {
    return (
      <Page title="Not found">
        <Words soft>There is no request here, or it is not yours.</Words>
        <Button label="Back" kind="plain" onPress={back} />
      </Page>
    );
  }
  if (!page) return problem ? <Problem words={problem} onRetry={() => void look(true)} onBack={back} /> : <Loading />;
  // "Check again" belongs to a request that still stands at its card step.
  const mayCheck = unchecked && page.card !== null;
  const takeBackLabel = page.takeBack;
  const sure = page.takeBackSure;
  const hostHandle = page.hostHandle;
  // The host's part without a name: the request's details are withheld (its two people may no longer act). The page
  // then shows its one sentence, and nothing about the person who asked.
  const host = page.host?.customerName ? page.host : null;
  const answer = host?.answer ?? null;
  const chooseTime = page.role === "customer" ? chooseTimeOf(page.chooseTime) : null;
  const block = page.block;
  // Only what belongs to the stage on the screen is said.
  const saying = said && said.stage === page.stage ? said.words : null;
  // How long the host of a call asked for "now" still has, counted from the server's clock by how long ago the phone heard it.
  const left = page.countdown ? secondsLeft(page.countdown.by, page.countdown.now, Math.max(tick, readAt) - readAt) : 0;
  return (
    <Page refreshing={pulling} onRefresh={() => void pull()}>
      <BackLink onBack={back} />
      <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={[styles.title, { color: colors.text }]}>
        {page.title}
      </Text>
      {/* The host, as the way to her page: her picture and name under the title (plans/120, decision 28, the founder). */}
      {hostHandle && page.hostCard ? (
        <Pressable accessibilityRole="link" accessibilityLabel={`${page.hostCard.name}: open their page`} onPress={() => router.push(`/h/${hostHandle}`)} style={styles.hostRow}>
          <Photo photoId={page.hostCard.photoId} name={page.hostCard.name} small />
          <Text maxFontSizeMultiplier={1.5} style={[styles.hostName, { color: colors.text }]}>
            {page.hostCard.name}
          </Text>
        </Pressable>
      ) : null}
      {problem ? <Notice>{problem}</Notice> : null}

      {/* The card step has no sentence of its own: the server sends none, and no empty line is drawn. */}
      {page.stageWords || page.reason ? (
        <View>
          {page.stageWords ? (
            <Words>
              <Text style={styles.bold}>{page.stageWords}</Text>
            </Words>
          ) : null}
          {page.reason ? <Words soft>{page.reason}</Words> : null}
        </View>
      ) : null}

      <Card>
        {/* A customer sees a date and a price without the words "When" and "Price" (the founder, 14 December 2026; plans/120).
            A screen reader still hears them: each row is read as one piece, with its word first. */}
        <View accessible={page.role === "customer"} accessibilityLabel={page.role === "customer" ? `When: ${typeof page.noLength === "string" && page.noLength !== "" ? localTime(page.startsAt) : localSpan(page.startsAt, page.minutes)} (${typeof page.noLength === "string" && page.noLength !== "" ? page.noLength : `${page.minutes} minutes`})` : undefined}>
          {page.role === "customer" ? null : <Text style={[styles.label, { color: colors.soft }]}>When</Text>}
          <Words>
            {/* A call now that is paid for after the call has no length: the server's words stand in its place (plans/85-call-now-pay-after.md). */}
            <Text style={styles.bold}>{typeof page.noLength === "string" && page.noLength !== "" ? localTime(page.startsAt) : localSpan(page.startsAt, page.minutes)}</Text> ({typeof page.noLength === "string" && page.noLength !== "" ? page.noLength : `${page.minutes}\u00a0minutes`})
          </Words>
        </View>
        <View accessible={page.role === "customer"} accessibilityLabel={page.role === "customer" ? `${page.price.label}: ${page.price.words}` : undefined}>
          {page.role === "customer" ? null : <Text style={[styles.label, { color: colors.soft }]}>{page.price.label}</Text>}
          <Words>
            <Text style={styles.bold}>{page.price.words}</Text>
          </Words>
        </View>
        {page.hearBy ? (
          <View>
            <Text style={[styles.label, { color: colors.soft }]}>{page.hearBy.label}</Text>
            <Words>
              <Text style={styles.bold}>{localTime(page.hearBy.at)}</Text>
            </Words>
          </View>
        ) : null}
      </Card>

      {/* His request was answered with other times (plans/131, part 3): the way to choose one, while that is open. */}
      {/* (Only the button: the sentence above already says that the host proposed another time.) */}
      {chooseTime ? <Button label={chooseTime.label} says={`${chooseTime.words} ${chooseTime.label}`} onPress={() => router.push({ pathname: "/proposals/[id]", params: { id: chooseTime.proposal } })} /> : null}

      {host ? (
        <Card>
          <Asker name={host.customerName} photoId={host.photoId} accounts={host.accounts} rating={host.rating} ratingWords={host.ratingWords} idConfirmed={host.idConfirmed} />
          {host.words ? (
            <View>
              <Text style={[styles.label, { color: colors.soft }]}>{host.words.label}</Text>
              <Words>“{host.words.text}”</Words>
            </View>
          ) : null}
          {saying ? <Notice>{saying}</Notice> : null}
          {answer?.kind === "booked" ? (
            <>
              {/* Without "Accept", only declining is offered (a host whose own account is paused can still decline). */}
              {/* A host who has not passed the identity check gets the way to it in Accept's place (plans/82, part 2). */}
              {answer.idNeeded ? <IdNeeded needed={answer.idNeeded} main /> : null}
              {/* A call of hers has taken this time: the request stays, without Accept (plans/135). */}
              {answer.taken ? <Words>{answer.taken}</Words> : null}
              {answer.accept !== null ? <Button label={answer.accept} busy={busy === "accept"} disabled={busy !== null} onPress={() => askBeforeAccepting(answer, watch(), () => void act("accept"))} /> : null}
              <Button label={answer.decline} kind="plain" busy={busy === "decline"} disabled={busy !== null} onPress={() => void act("decline")} />
              {/* Another time for this person: their request ends at once, and the new time is kept for them (plans/69-home-page-in-order.md, decision 4). */}
              {answer.propose ? <Propose key={answer.propose.zone} bookingId={id} propose={answer.propose} busy={busy === "propose"} disabled={busy !== null} onSend={(sent) => void act("propose", sent)} /> : null}
            </>
          ) : answer?.elsewhere ? (
            <>
              <Words>{answer.elsewhere}</Words>
              {availableNowOn ? <Button label="Available now" kind="plain" onPress={() => router.push("/now")} /> : null}
            </>
          ) : null}
        </Card>
      ) : null}
      {host?.note ? <NoteBox path={path} note={{ ...host.note, text: noteRead.text }} reading={noteRead.count} onSettled={() => {
            noteDue.current = true;
            void look(false, true);
          }}
        /> : null}

      {host ? null : page.card ? (
        <Card>
          <Heading>{page.card.title}</Heading>
          {page.card.words ? <Words soft>{page.card.words}</Words> : null}
          {/* The card is typed here, on the request's own screen, as on the website (plans/120, decision 25). The field is Stripe's: the card goes to Stripe, never to the app. */}
          {focused && field !== null && !fieldStale ? <KeepsPlace key={field}><CardField
            accessibilityLabel={page.card.title}
            disabled={busy !== null}
            onCardChange={(typed) => setCardWhole(typed.complete)}
            cardStyle={{ backgroundColor: colors.surface, textColor: colors.text, placeholderColor: colors.soft, borderColor: colors.edge, borderWidth: 1, borderRadius: 10, fontSize: 16 }}
            style={styles.cardField}
          /></KeepsPlace> : null}
          {saying ? <Notice>{saying}</Notice> : null}
          {mayCheck ? <Button label={page.card.checkAgain} busy={busy === "check"} disabled={busy !== null} onPress={() => void checkAgain(page.card!)} /> : null}
          <Button label={page.card.button} kind={mayCheck ? "plain" : "main"} busy={busy === "card"} disabled={busy !== null || !cardWhole || field === null || fieldStale} onPress={() => void card(page.card!)} />
        </Card>
      ) : saying ? (
        <Notice>{saying}</Notice>
      ) : null}

      {/* A member's booking that waits for its month's payment: the server's sentence, and the button that carries on (plans/45-phone-apps/13-memberships.md). */}
      {page.finish ? (
        <Card>
          <Words soft>{page.finish.words}</Words>
          <Button label={page.finish.button} busy={busy === "finish"} disabled={busy !== null} onPress={() => void act("finish")} />
        </Card>
      ) : null}
      {page.countdown ? (
        <View style={[styles.asking, { backgroundColor: colors.notice, borderColor: colors.noticeLine }]}>
          <Heading>{page.countdown.title}</Heading>
          <Words>
            {left > 0 ? `${page.countdown.before}${clockWords(left)}${page.countdown.after}` : page.countdown.up}
            {page.countdown.words}
          </Words>
        </View>
      ) : null}
      {page.waitingWords ? <Words soft>{page.waitingWords}</Words> : null}
      {takeBackLabel && sure ? (
        <Button
          label={takeBackLabel}
          kind="plain"
          busy={busy === "back"}
          onPress={() => {
            // A tap by accident must not take a request back: it is asked once more, in the server's words. The
            // question stays up even when another screen comes to the front beneath it (a link opened meanwhile), so
            // a "yes" only counts while this request is still the page in front.
            const still = watch();
            Alert.alert(takeBackLabel, sure.words, [
              { text: sure.no, style: "cancel" },
              {
                text: sure.yes,
                style: "destructive",
                onPress: () => {
                  if (still()) void act("back");
                },
              },
            ]);
          }}
        />
      ) : null}

      {page.call ? (
        <Card>
          <Button label="Open the call's page" kind="plain" onPress={() => router.push({ pathname: "/calls/[id]", params: { id: page.call!.id } })} />
        </Card>
      ) : null}
      {/* "Write to …": only where the server offers it (an accepted request that became a call, while messages are in the app). */}
      {typeof page.write === "string" && page.write !== "" && page.call ? <WriteTo label={page.write} callId={page.call.id} /> : null}
      {hostHandle && page.role === "customer" && !page.hostCard ? <TextLink label="Open the host's page" onPress={() => router.push(`/h/${hostHandle}`)} /> : null}
      {page.report ? <TextLink label={page.report} onPress={() => router.push({ pathname: "/report", params: { booking: page.id } })} /> : null}
      {block ? (
        <Button
          label={block.label}
          kind="danger"
          busy={busy === "block"}
          disabled={busy !== null}
          onPress={() => {
            // Blocking ends what is between the two: it is asked once more, in the server's words. A "yes" only
            // counts while this request is still the page in front (see the question before taking back).
            const still = watch();
            Alert.alert(block.label, block.sure, [
              { text: block.no, style: "cancel" },
              {
                text: block.yes,
                style: "destructive",
                onPress: () => {
                  if (still()) void act("block");
                },
              },
            ]);
          }}
        />
      ) : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: type.title, fontWeight: "700", lineHeight: 32, letterSpacing: -0.3 },
  label: { fontSize: type.small, lineHeight: 20 },
  bold: { fontWeight: "700" },
  asking: { borderWidth: 1, borderRadius: 24, padding: 20, gap: 8 },
  // Stripe's card field draws itself inside this box; it needs a height of its own.
  cardField: { width: "100%", height: 52 },
  hostRow: { flexDirection: "row", alignItems: "center", gap: 12, alignSelf: "flex-start", minHeight: 44 },
  hostName: { fontSize: type.body, fontWeight: "600", textDecorationLine: "underline" },
});
