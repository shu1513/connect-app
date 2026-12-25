import { router, useFocusEffect, useIsFocused, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { CardField } from "@stripe/stripe-react-native";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import { askAt } from "@/ui/ask-box";
import type { AppBooking, AppCardStep } from "../../../../src/lib/app-door/types";
import { say } from "../../../../src/lib/home/say";
import { ask, unreachable } from "@/lib/api";
import type { Answer } from "@/lib/api-rules";
import { isBooking, isCardStep, sameId } from "@/lib/book-rules";
import { isNewestCardField, newCardField, readyForCardField, saveTypedCard, type CardOutcome } from "@/lib/card";
import { useWatch } from "@/lib/here";
import { localSpan, localTime } from "@/lib/home-rules";
import { sayOnHome } from "@/lib/home-word";
import { useOpening } from "@/lib/opening";
import { useLanguage, useWords, wordsNow } from "@/lib/language";
import { onwardFromRequest, openedOf, type Onward } from "@/lib/request-rules";
import { blocksSent } from "@/lib/requests-fresh";
import { BackLink, Button, Card, Heading, KeepsPlace, Loading, Notice, Page, Problem, Words } from "@/ui/pieces";
import { Photo } from "@/ui/photo";
import { type, useColors } from "@/ui/theme";
import { markStraightIn, takeAskedHere } from "@/lib/straight-in";

/**
 * The card step of one request, for the customer who made it (plans/45-phone-apps/06-asking-for-a-call.md), and
 * little else (plans/141-requests-on-the-home-page.md, part 3). A request no longer has a screen of its own: a
 * customer's requests are on the home screen, with what can be done with each, and a host's are on her list of
 * requests. This screen stays because the card is typed here, and because the request form, a member's booking,
 * the calendar and a notification still lead to it. Everyone it is not for is sent on to where they belong
 * (`onwardFromRequest`): the call the request became, the home screen, the list of requests, the screen where a
 * proposed time is chosen. Which of these it is, is decided by what the server says about the request.
 *
 * One more thing it shows (plans/143-home-rows-say-what-they-are.md, rule C1): a request that waits for the host's
 * answer, when "Open" in "My requests" on the home screen led here (the link says so: `open=1`). Who, when, how
 * long, the price, "Pending", and under them "Cancel request" as small grey words, with the home screen's own
 * question. After cancelling the person is on the home screen. Only that link shows it: right after a request is
 * sent, and after the card step, this screen comes without the word and leads on exactly as before.
 *
 * The card goes into Stripe's own field. Whatever Stripe reports, the app then asks the server, which asks
 * Stripe; only the server's answer moves the request on. The same question is asked whenever this screen comes to
 * the front at the card step, so a card saved while the app was away (a bank's approval, the app closed
 * meanwhile) is noticed.
 *
 * What the screen says is the server's, in the asker's language, and its own few words (plans/171, piece 2i): the
 * areas "request", "booking" (the words it shares with the request box before it) and "app".
 */
export default function RequestScreen() {
  const { id: given, open } = useLocalSearchParams<{ id?: string | string[]; open?: string | string[] }>();
  // The id as the server writes it; a link may carry it in capitals. Anything that is no id leads to "not found".
  const id = sameId(given);
  // A screen of its own for each request. `opened`: "Open" on the home screen led here (plans/143, rule C1).
  return <OneRequest key={id} id={id} opened={open === "1"} />;
}

function OneRequest({ id, opened }: { id: string; opened: boolean }) {
  const colors = useColors();
  const language = useLanguage();
  const own = useWords("request");
  const book = useWords("booking");
  const app = useWords("app");
  const { refresh: askOpening } = useOpening();
  const watch = useWatch();
  const [page, setPage] = useState<AppBooking | null>(null);
  /** Whether this screen is the one in front, without a break, since it was last opened: only then does it send the person on. */
  const inFront = useRef<() => boolean>(() => false);
  /** The person has been sent on from here, since the screen last came to the front: once is enough. */
  const sentOn = useRef(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  /**
   * What the app has to say about what was just tried (the card), with the stage
   * the request was at. It is shown only while the request is still at that stage: "your card could not be
   * confirmed yet" never stands under a request that has since been sent.
   */
  const [said, setSaid] = useState<{ words: string; stage: string | null } | null>(null);
  const [busy, setBusy] = useState<"card" | "check" | "cancel" | null>(null);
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
   * used. A step (the card) takes a number as it begins, so a reading that was still on its way can
   * never put back what the step changed.
   */
  const newest = useRef(0);
  /** A step is under way: nothing else is asked meanwhile. */
  const acting = useRef(false);
  /** How many readings that also ask about the card are under way: the timer's plain reading does not cut in on them. */
  const checking = useRef(0);
  /** A plain reading by the timer is on its way. */
  const plain = useRef(false);
  /** The stage the screen shows, for words that belong to it. */
  const stage = useRef<string | null>(null);
  /** How many blocks had been sent when this request was last dropped or first shown (see lib/requests-fresh.ts). */
  const blocksSeen = useRef(blocksSent());
  const path = `/api/app/bookings/${id}`;
  const refreshSeconds = page?.refreshSeconds ?? null;

  /**
   * Takes an answer that should be the request's page. Gives the page back when it was one; null when it was
   * not (refused, not reached); and nothing at all (undefined) when a newer question has been asked since, so
   * that this answer no longer says anything.
   */
  const settle = useCallback(
    (answer: Answer<AppBooking>, mine: number): AppBooking | null | undefined => {
      if (mine !== newest.current) return undefined;
      if (answer.ok && isBooking(answer.data) && answer.data.id === id) {
        stage.current = answer.data.stage;
        setPage(answer.data);
        // Anyone this screen is not for is sent on (plans/141): only while it is still the one in front, and once.
        // ("Your request was sent." is said in the language in effect: plans/171, piece 2g.)
        const onward = onwardFromRequest(answer.data, opened, wordsNow("booking"));
        if (onward.to !== "stay" && inFront.current() && !sentOn.current) {
          sentOn.current = true;
          sendOn(onward, id);
        }
        setProblem(null);
        setGone(false);
        // What a step just did belongs to the stage it led to.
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
        setProblem(answer.ok ? unreachable() : answer.message);
      }
      return null;
    },
    [id, opened, askOpening],
  );

  /** One question that is answered with the request's page. The number is taken before it is sent. */
  const asked = useCallback(
    async (step: "" | "/card-saved"): Promise<AppBooking | null | undefined> => {
      const mine = ++newest.current;
      const answer = await ask<AppBooking>(`${path}${step}`, step === "" ? {} : { body: {} });
      return settle(answer, mine);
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

  /** Reads the page, unless a step is under way. */
  const look = useCallback(
    async (andCard: boolean) => {
      if (acting.current) return;
      if (!id) {
        setGone(true);
        return;
      }
      // The timer's plain reading stands back while a fuller one is under way: overtaking it would drop the question
      // about the card that follows it (a card saved while the app was away would then go unnoticed).
      if (!andCard && checking.current > 0) return;
      // Nor does the timer ask again while its own last question has no answer yet: on a slow connection every
      // answer would otherwise be dropped for a newer question, and an accepted call "now" would never be seen.
      if (!andCard && plain.current) return;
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
      sentOn.current = false;
      // Someone was blocked since this request was read, the host from her own page, say
      // (plans/143-home-rows-say-what-they-are.md): what the screen held (her name, her picture, the link to her
      // page, "Cancel request") is not shown again, not while the fresh reading is on its way and not if it fails.
      if (blocksSent() !== blocksSeen.current) {
        blocksSeen.current = blocksSent();
        newest.current++;
        stage.current = null;
        setPage(null);
        setProblem(null);
      }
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
      if (outcome === null) setSaid(!step.ok ? { words: step.message, stage: after.stage } : !usable ? { words: unreachable(), stage: after.stage } : null);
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

  /**
   * "Cancel request" on a request opened from the home screen (plans/143, rule C1): the home screen's own question
   * first, which names the host and says that cancelling is free. After a yes the person is on the home screen,
   * which says the server's sentence. A refusal (the host has answered meanwhile) is said in the server's words, and
   * the request is read again, which leads on to where it now belongs.
   */
  function cancel(words: NonNullable<AppBooking["opened"]>["cancel"]) {
    if (acting.current) return;
    // Sent only while this screen is still the one the question was asked on.
    const still = watch();
    askAt(words.title, words.words, [
      { text: words.no, style: "cancel" },
      { text: words.yes, style: "destructive", onPress: () => (still() ? void takeBack() : undefined) },
    ]);
  }
  async function takeBack() {
    if (acting.current) return;
    acting.current = true;
    const mine = ++newest.current;
    setBusy("cancel");
    setSaid(null);
    const answer = await ask<AppBooking>(`${path}/take-back`, { body: {} });
    acting.current = false;
    setBusy(null);
    if (answer.ok && isBooking(answer.data) && answer.data.id === id) {
      // Cancelled. (Someone who has left this screen meanwhile is not taken anywhere: the home screen's row is gone at its next reading.)
      if (mine === newest.current && inFront.current() && !sentOn.current) {
        sentOn.current = true;
        sendOn({ to: "home", say: answer.data.notice });
      }
      return;
    }
    settle(answer, mine);
    void look(false);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  if (gone) {
    return (
      <Page title={own.app.notFound}>
        <Words soft>{own.app.notYours}</Words>
        <Button label={app.back} kind="plain" onPress={back} />
      </Page>
    );
  }
  if (!page) return problem ? <Problem words={problem} onRetry={() => void look(true)} onBack={back} /> : <Loading />;
  // Someone this screen is not for is on their way to where they belong: nothing of the request is drawn meanwhile.
  // (If the reading that would send them on did not come, that is said, with a way to try again.)
  if (onwardFromRequest(page, opened).to !== "stay") return problem ? <Problem words={problem} onRetry={() => void look(true)} onBack={back} /> : <Loading />;
  // A waiting request that "Open" on the home screen led to (plans/143, rule C1): what the server sent to show under its time and price.
  const waiting = opened ? openedOf(page.opened) : null;
  // "Check again" belongs to a request that still stands at its card step.
  const mayCheck = unchecked && page.card !== null;
  const hostHandle = page.hostHandle;
  // Only what belongs to the stage on the screen is said.
  const saying = said && said.stage === page.stage ? said.words : null;
  const noLength = typeof page.noLength === "string" && page.noLength !== "" ? page.noLength : null;
  const when = noLength ? localTime(page.startsAt) : localSpan(page.startsAt, page.minutes);
  // The length after the time, in brackets: "(30 minutes)", as the request box before it writes it; "(no fixed length)" for a call now that is paid for afterwards.
  const length = noLength ? own.noLengthInBrackets : say(book.minutesInBrackets, { minutes: page.minutes }, language);
  // What a screen reader says for a row with a word only it hears, or for a step with what it is about.
  const labelled = (label: string, words: string) => say(own.app.labelled, { label, words }, language);
  return (
    <Page refreshing={pulling} onRefresh={() => void pull()}>
      <BackLink onBack={back} />
      <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={[styles.title, { color: colors.text }]}>
        {page.title}
      </Text>
      {/* The host, as the way to her page: her picture and name under the title (plans/120, decision 28, the founder). */}
      {hostHandle && page.hostCard ? (
        <Pressable accessibilityRole="link" accessibilityLabel={say(own.app.openTheirPage, { name: page.hostCard.name }, language)} onPress={() => router.push(`/h/${hostHandle}`)} style={styles.hostRow}>
          <Photo photoId={page.hostCard.photoId} name={page.hostCard.name} small />
          <Text maxFontSizeMultiplier={1.5} style={[styles.hostName, { color: colors.text }]}>
            {page.hostCard.name}
          </Text>
        </Pressable>
      ) : null}
      {problem ? <Notice>{problem}</Notice> : null}

      {/* The card step has no sentence of its own: the server sends one only where the card cannot be entered (too late, too close, not from the app). */}
      {/* (An opened request says "Pending" under its time and price, below.) */}
      {!waiting && (page.stageWords || page.reason) ? (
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
        {/* A date and a price without the words "When" and "Price" (the founder, 14 December 2026; plans/120).
            A screen reader still hears them: each row is read as one piece, with its word first. */}
        <View accessible accessibilityLabel={labelled(book.when, `${when} ${length}`)}>
          <Words>
            {/* A call now that is paid for after the call has no length: "(no fixed length)" stands in its place (plans/85-call-now-pay-after.md). */}
            <Text style={styles.bold}>{when}</Text> {length}
          </Words>
        </View>
        <View accessible accessibilityLabel={labelled(page.price.label, page.price.words)}>
          <Words>
            <Text style={styles.bold}>{page.price.words}</Text>
          </Words>
        </View>
      </Card>

      {/* A request that waits, opened from the home screen (plans/143, rule C1): "Pending", and "Cancel request" as small grey words (cancelling is not what the screen is for). */}
      {waiting ? (
        <View>
          <Words>
            <Text style={styles.bold}>{waiting.pending}</Text>
          </Words>
          <Pressable accessibilityRole="button" accessibilityLabel={labelled(waiting.cancel.label, page.title)} accessibilityState={{ disabled: busy !== null, busy: busy === "cancel" }} disabled={busy !== null} onPress={() => cancel(waiting.cancel)} style={styles.cancel} hitSlop={4}>
            <Text style={[styles.small, { color: colors.soft, textDecorationLine: "underline" }]}>{waiting.cancel.label}</Text>
          </Pressable>
        </View>
      ) : null}

      {page.card ? (
        <Card>
          <Heading>{page.card.title}</Heading>
          {page.card.words ? <Words soft>{page.card.words}</Words> : null}
          {/* The card is typed here, as on the website (plans/120, decision 25). The field is Stripe's: the card goes to Stripe, never to the app. */}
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
    </Page>
  );
}

/** Takes the person to where they belong. What the home screen is to say goes along as its one sentence. */
function sendOn(onward: Exclude<Onward, { to: "stay" }>, bookingId?: string) {
  if (onward.to === "call") {
    // This very request was a call now he asked for on this phone a moment ago: straight into it (plans/151, part 3). Whether it is such
    // a call, and still fresh, the room's screen decides: without the mark, or later, it shows "Join".
    if (bookingId && takeAskedHere(bookingId)) {
      markStraightIn(onward.id);
      return router.replace({ pathname: "/room/[id]", params: { id: onward.id } });
    }
    return router.replace({ pathname: "/calls/[id]", params: { id: onward.id } });
  }
  if (onward.to === "proposal") return router.replace({ pathname: "/proposals/[id]", params: { id: onward.id } });
  if (onward.to === "requests") return router.replace("/requests");
  if (onward.say) sayOnHome(onward.say);
  // Back to the home screen that is already there under this one, if it is; a new one otherwise.
  router.dismissTo("/");
}

const styles = StyleSheet.create({
  title: { fontSize: type.title, fontWeight: "700", lineHeight: 32, letterSpacing: -0.3 },
  bold: { fontWeight: "700" },
  // Stripe's card field draws itself inside this box; it needs a height of its own.
  cardField: { width: "100%", height: 52 },
  hostRow: { flexDirection: "row", alignItems: "center", gap: 12, alignSelf: "flex-start", minHeight: 44 },
  hostName: { fontSize: type.body, fontWeight: "600", textDecorationLine: "underline" },
  small: { fontSize: type.small, lineHeight: 20 },
  cancel: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
});
