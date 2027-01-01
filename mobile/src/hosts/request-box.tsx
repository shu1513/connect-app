import { CardField } from "@stripe/stripe-react-native";
import { router, useFocusEffect, useIsFocused } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppBookSent, AppBooking, AppBookSummary, AppCardStep } from "../../../src/lib/app-door/types";
import { ConfirmIdBox, IdConfirmedLine } from "@/hosts/confirm-id-box";
import { BookingHeading } from "@/hosts/heading";
import { ask, unreachable } from "@/lib/api";
import { say } from "../../../src/lib/home/say";
import { approveOf, bookCard, chosenCard, foldedPoints, isBooking, isBookSummary, isCardStep, isId, NEW_CARD, nowBox, priceIsNews } from "@/lib/book-rules";
import { approveSavedCard, isNewestCardField, newCardField, readyForCardField, saveTypedCard } from "@/lib/card";
import { useWatch } from "@/lib/here";
import { localSpan } from "@/lib/home-rules";
import { useDirection, useLanguage, useWords, wordsNow } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { askForNotices } from "@/lib/phone-notices";
import { foldSign } from "@/lib/turn-rules";
import { Button, Field, Heading, KeepsPlace, Notice, Tick, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";
import { type, useColors } from "@/ui/theme";
import { markAskedHere } from "@/lib/straight-in";

type Ok = Extract<AppBookSummary, { kind: "ok" }>;
/** A request as it went to the server, kept as it was for a sending whose answer did not come. */
type Sent = { body: Record<string, unknown>; typed: boolean };

/**
 * The request, right where the time was chosen (plans/122-book-on-the-calendar.md, the founder: "as the customer
 * picks the host's availability slot, he can just book right there without going to a different screen"). It
 * stands under the times on the host's screen: the points, a note, the card, and one button. Every word, price
 * and deadline is the server's, the same as in the website's box.
 *
 * The card has no box to tick (plans/121-saved-cards.md): pressing the button under the card's words is the yes,
 * and it travels with the version of those words. With a saved card, or for a free call, one press sends the
 * request. With a card typed now, the same press makes the request, saves the card at Stripe (the card goes to
 * Stripe, never to the app), and asks the server, which asks Stripe itself, before the request is sent.
 *
 * When the card could not be saved, the box stays as it is with Stripe's sentence: the next press goes on with
 * the same request. Whatever else becomes of a request that was made, its own screen says how it stands.
 *
 * `whole`: on a screen without the calendar (a time the host keeps for this person), the box also names the
 * host, the time and the price.
 *
 * What the box says itself (the few sentences that are not the server's) is in the language in effect
 * (plans/171, piece 2g; the area "booking"), also in the form for a call right now, which is this same box.
 */
export function RequestBox({ handle, time, kept, proposal = null, whole = false, now = false, shownPrice, onBack, onSent }: { /** The price the page wrote for this length before the box was opened ("$50.00"): the box says its own price when it is another one by now. */ shownPrice?: string; /** Where to go once the request has reached the host, in place of the request's own screen (plans/157). */ onSent?: () => void; handle: string; /** A call right now that is paid for afterwards (plans/151, part 5b): no time and no note; the box stands under "Available now". */ now?: boolean; time: { start: string; length: number; /** With the member's time left and the rest by card (plans/169): the server then says both parts, and the request is sent as such. */ part?: boolean } | null; kept: string | null; /** A start chosen out of a proposal of other times (plans/131, part 3): the proposal says how long the call is, and the press books it at once. */ proposal?: { id: string; start: string } | null; whole?: boolean; onBack?: () => void }) {
  const colors = useColors();
  // The sign before a line that folds points the way the reading goes on (lib/turn-rules.ts).
  const direction = useDirection();
  // The box's own sentences, and the small ones every screen says alike, in the language in effect.
  const book = useWords("booking");
  const app = useWords("app");
  const hostPage = useWords("host-page");
  const language = useLanguage();
  const { refresh: askOpening, opening } = useOpening();
  const me = opening.kind === "ready" ? (opening.start.me?.id ?? null) : null;
  const watch = useWatch();
  const focused = useIsFocused();
  const [summary, setSummary] = useState<AppBookSummary | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const [note, setNote] = useState("");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  // The card the person chose; null until they choose one (the card a new call uses is then the one).
  const [choice, setChoice] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);
  // Whether the card field holds a whole card. Stripe's field says so; the app never sees the card.
  const [cardWhole, setCardWhole] = useState(false);
  // The number of the card field this box shows; null while it shows none.
  const [field, setField] = useState<number | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  /** A request that was sent without an answer coming back: it may have arrived. Trying again sends the very same request. */
  const [unsure, setUnsure] = useState<Sent | null>(null);
  /** The request this box made and has led on to: the form is then done with. */
  const [made, setMade] = useState<string | null>(null);
  /** This box showed the ID check just before (plans/200, rule 6): the form then says, in green, that it is confirmed. */
  const [fromCheck, setFromCheck] = useState(false);
  const frozen = useRef(false);
  const newest = useRef(0);
  const busy = useRef(false);
  /** The key that makes a request sent twice count once: the one the newest summary brought. */
  const key = useRef<string | null>(null);
  /** A request this box made whose card is not saved yet: the next press goes on with it, so its key is kept. */
  const draft = useRef<string | null>(null);
  /** The terms the box showed last (price, cancelling rule, wording, time): a request begun on others is not gone on with. */
  const shownTerms = useRef<string | null>(null);
  // Stripe could not be set up for the card field: said, with a way to try again.
  const [fieldFailed, setFieldFailed] = useState(false);
  const [fieldTries, setFieldTries] = useState(0);
  const path = `/api/app/hosts/${handle}/${now ? "now" : "book"}`;

  const load = useCallback(async () => {
    // While a sending is unsettled, or done, the summary is not read again: what was sent stays as it is.
    if (frozen.current) return;
    const mine = ++newest.current;
    if (!handle || (!now && !time && !kept && !proposal)) {
      setGone(true);
      return;
    }
    const answer = await ask<AppBookSummary>(now ? path : kept ? `${path}?kept=${kept}` : proposal ? `${path}?proposal=${proposal.id}&start=${encodeURIComponent(proposal.start)}` : `${path}?length=${time!.length}&start=${encodeURIComponent(time!.start)}${time!.part ? "&part=1" : ""}`);
    if (mine !== newest.current || frozen.current) return;
    // Asked for with member time (plans/169), answered without the two parts (the time left changed, or a server
    // from before): nothing to send here, as for a time that is gone.
    if (time?.part && answer.ok && isBookSummary(answer.data) && answer.data.kind === "ok" && !answer.data.part) {
      setSummary(null);
      setGone(true);
      return;
    }
    // (Each address answers with its own kinds: a call right now has no time that could be taken, and a time is never "now".)
    if (answer.ok && isBookSummary(answer.data) && (now ? answer.data.kind !== "ok" && answer.data.kind !== "taken" : answer.data.kind !== "now")) {
      if (answer.data.kind === "ok" || answer.data.kind === "now") {
        const terms =
          answer.data.kind === "ok"
            ? // Only what the terms ARE, never how a line reads (plans/171, piece 2g): the price line is said in the reader's
              // language, and a change of language alone is no new request. Her price, her rule, the wording's version,
              // the time, the length, and the two parts of a call paid partly with member time.
              `${answer.data.seen.price} ${answer.data.seen.currency ?? ""} ${answer.data.seen.freeCancel} ${answer.data.cardTermsVersion} ${answer.data.startsAt} ${answer.data.minutes} ${answer.data.part ? `${answer.data.part.memberMinutes}/${answer.data.part.cardCents}` : ""}`
            : // (With the saved cards: a card added or removed elsewhere since the first press is for a new request too.)
              `now ${answer.data.seen.price} ${answer.data.seen.currency ?? ""} ${answer.data.minutes} ${answer.data.payAfter ? "after" : ""} ${nowBox(answer.data)?.version ?? ""} ${(nowBox(answer.data)?.card.saved ?? []).map((one) => one.id).join(",")}`;
        // Her price or her rule changed since a request was begun here: what the box says now is for a new request.
        if (draft.current && terms !== shownTerms.current) draft.current = null;
        shownTerms.current = terms;
        if (!draft.current) key.current = answer.data.requestKey;
      }
      if (answer.data.kind === "confirm_id" && answer.data.id) setFromCheck(true);
      setSummary(answer.data);
      setProblem(null);
      setGone(false);
    } else if (!answer.ok && answer.code === "not_found") {
      setSummary(null);
      setGone(true);
    } else if (!answer.ok && answer.code !== "unreachable") {
      // Not for this person as things stand (paused, signed out, this copy too old): the sentence, and the opening question says where they belong.
      setSummary(null);
      setGone(false);
      setProblem(answer.message);
      void askOpening();
    } else {
      setGone(false);
      setProblem(answer.ok ? unreachable() : answer.message);
    }
  }, [handle, time, kept, proposal, now, path, askOpening]);

  // Read when the screen comes to the front: also on coming back from the ID check, or from a request's own screen.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // A call right now carries its card part in its box (plans/151, part 5b); a time, in the summary itself.
  const box = now ? nowBox(summary) : null;
  const card = now ? (box?.card ?? null) : bookCard(summary);
  const chosen = card ? chosenCard(card, choice) : NEW_CARD;
  const typed = card !== null && chosen === NEW_CARD;
  // The card field, as on a request's own screen (src/app/bookings/[id].tsx says why each step is needed): Stripe
  // is set up first, a screen that is not in front holds no field, and a field that is no longer the newest one
  // Stripe's kit knows is made afresh.
  useFocusEffect(
    useCallback(
      () => () => {
        setField(null);
        setCardWhole(false);
      },
      [],
    ),
  );
  const cardKey = typed ? card.publishableKey : null;
  const fieldStale = focused && field !== null && !isNewestCardField(field);
  useEffect(() => {
    if (!focused || !cardKey || (field !== null && isNewestCardField(field))) return undefined;
    let live = true;
    void readyForCardField(cardKey).then((ready) => {
      if (!live) return;
      setFieldFailed(!ready);
      if (!ready) return;
      setCardWhole(false);
      setField(newCardField());
    });
    return () => {
      live = false;
    };
  }, [focused, field, cardKey, fieldTries]);

  /** Another card is another try: a request begun with a card typed now is not gone on with for a saved one. */
  function choose(next: string) {
    setChoice(next);
    setCardWhole(false);
    setField(null);
    setSaid(null);
    if (draft.current) {
      draft.current = null;
      key.current = null;
      void load();
    }
  }

  /**
   * Another note is another try too: a request begun with the note as it was (its card refused, say) is not gone
   * on with, or the host would read the old note. The server finds a request by its key and takes nothing new.
   */
  function write(next: string) {
    setNote(next);
    if (draft.current) {
      draft.current = null;
      key.current = null;
      void load();
    }
  }

  /**
   * The request's own screen takes over: it says how the request stands, and "back" from it leads here.
   * With `onSent` ("Next call with …", plans/157): the server is asked how the request stands, and once it has
   * reached the host the box hands over to `onSent` in place of the request's screen. A request that still waits
   * for its card or has ended, and one the server could not be asked about, opens its own screen as ever.
   */
  async function open(id: string, still: () => boolean) {
    draft.current = null;
    key.current = null;
    setMade(id);
    if (!still()) return;
    if (onSent) {
      const stands = await ask<AppBooking>(`/api/app/bookings/${id}`);
      if (!still()) return;
      if (stands.ok && isBooking(stands.data) && (stands.data.stage === "waiting" || stands.data.stage === "accepted")) {
        if (me) void askForNotices("customer", me);
        return onSent();
      }
    }
    router.push(`/bookings/${id}`);
    // A request was sent: one of the two moments the app asks whether it may send notifications (once).
    if (me) void askForNotices("customer", me);
  }

  /** A request was made with a card typed now: the card is saved at Stripe, and the server is asked whether it was. */
  async function saveCard(id: string, notSaved: string, still: () => boolean) {
    draft.current = id;
    const step = await ask<AppCardStep>(`/api/app/bookings/${id}/card`, { body: {} });
    if (!step.ok && step.code !== "unreachable") return open(id, still); // No card is asked for after all (sent already, or ended).
    if (!step.ok || !isCardStep(step.data)) {
      frozen.current = false;
      setSaid(step.ok ? unreachable() : step.message);
      return;
    }
    const { outcome, says } = await saveTypedCard(step.data, still);
    // Whatever Stripe's kit said: the server asks Stripe for the truth, and only then sends the request.
    const after = await ask<AppBooking>(`/api/app/bookings/${id}/card-saved`, { body: {} });
    // The box only stays, for another try, when the server itself said that the request still waits for its card
    // and Stripe's kit said the card was not taken. In every other case (sent; taken by Stripe but not confirmed
    // yet; or the server could not be asked, so the card may be saved all the same) the request's own screen takes
    // over: it asks again, and no second card is typed for a request that may already have one.
    const waitsForCard = after.ok && isBooking(after.data) && after.data.card !== null;
    if (!waitsForCard || outcome === "finished") return open(id, still);
    frozen.current = false;
    if (outcome === "failed") setSaid(says ?? notSaved);
  }

  /**
   * A call now asked for with a saved card whose bank wants its customer to approve it (plans/151, part 5b): the
   * bank's own step, by Stripe's kit, and then the server is asked, which asks Stripe itself. Not approved: that
   * check is over at the bank, and the next press is a new try, with this card again or with another.
   */
  async function approve(id: string, bank: { clientSecret: string; publishableKey: string }, what: Sent, still: () => boolean) {
    const outcome = await approveSavedCard(bank, still);
    const after = await ask<AppBooking>(`/api/app/bookings/${id}/card-saved`, { body: {} });
    const known = after.ok && isBooking(after.data);
    // Sent, or ended with its reason: the request's own screen says.
    if (known && after.data.stage !== "card") return open(id, still);
    // The bank may have said yes, and the server could not be asked or does not see it yet: not known. The same
    // sending again asks Stripe again, and never makes a second request. (The request's own screen has no card
    // to offer for a saved card, so it is not opened.)
    if (!known || outcome === "finished") {
      setUnsure(what);
      setSaid(after.ok ? unreachable() : after.message);
      return;
    }
    frozen.current = false;
    key.current = null;
    draft.current = null;
    // (Read at this moment: the bank's step can take a while, and the language may have changed since the press.)
    if (outcome !== "not_shown") setSaid(wordsNow("booking").app.bankNotConfirmed);
    await load();
  }

  /** Sends a request, or (`again`) sends an unsettled one once more exactly as it was. */
  async function send(what: Sent, notSaved: string, again: boolean) {
    if (busy.current) return;
    busy.current = true;
    const still = watch();
    // From here until the server has answered, the summary is not read again.
    frozen.current = true;
    setSending(true);
    setSaid(null);
    const answer = await ask<AppBookSent>(path, { body: what.body });
    if (answer.ok && isId(answer.data.id)) {
      // (A call now: this is the phone he asked on, the one whose wait turns into this call. plans/151, part 3.)
      if (now) markAskedHere(answer.data.id);
      setUnsure(null);
      const bank = what.typed ? null : approveOf(answer.data);
      if (what.typed) await saveCard(answer.data.id, notSaved, still);
      else if (bank) await approve(answer.data.id, bank, what, still);
      else await open(answer.data.id, still);
    } else if (!answer.ok && again && answer.code !== "not_valid" && answer.code !== "not_found") {
      // Turned away at the door before the server looked whether the first sending had arrived: still not known.
      setSaid(answer.message);
      void askOpening();
    } else if (!answer.ok && answer.code !== "unreachable") {
      // The server's own sentence, and with it the certainty that no request was made. Its "no" used the key up.
      frozen.current = false;
      setUnsure(null);
      setSaid(answer.message);
      key.current = null;
      draft.current = null;
      if (answer.code === "not_found") {
        newest.current++;
        setSummary(null);
        setGone(true);
      } else if (answer.code === "not_valid") {
        // What the box shows is read again: the price or the time may have changed.
        await load();
      } else {
        newest.current++;
        setSummary(null);
        setSaid(null);
        setProblem(answer.message);
        void askOpening();
      }
    } else {
      // It may or may not have arrived.
      setUnsure(what);
      setSaid(answer.ok ? unreachable() : answer.message);
    }
    busy.current = false;
    setSending(false);
  }

  /** The request as the box stands now. What the summary showed goes back as it is. */
  function fromForm(ok: Ok): Sent | null {
    if (!key.current) return null;
    const paid = ok.cardTerms !== null;
    // Pressing the button under the card's words is the yes, for exactly these words.
    const yes = paid ? { cardTerms: true, cardTermsVersion: ok.cardTermsVersion, ...(typed ? {} : { savedCardId: chosen }) } : {};
    return { body: { start: ok.startsAt, length: ok.minutes, note, requestKey: key.current, ...yes, seen: ok.seen, ...(ok.kept ? { kept: ok.kept } : {}), ...(typeof ok.proposal === "string" ? { proposal: ok.proposal } : {}), ...(ok.part ? { part: ok.part } : {}) }, typed: paid && typed };
  }

  const fixed = sending || unsure !== null;
  const terms = card ? (typed ? card.termsNew : (card.saved.find((one) => one.id === chosen)?.terms ?? card.termsNew)) : null;
  const notSaved = card?.notSaved ?? unreachable();
  // The card, for a time and for a call right now alike.
  const cardPart = card ? (
    <>
      <Heading>{card.title}</Heading>
      {card.saved.length > 0 && !listOpen ? (
        <View style={styles.chosen}>
          <Words>{card.saved.find((one) => one.id === chosen)?.label ?? card.useNew}</Words>
          {fixed ? null : (
            <Pressable accessibilityRole="button" accessibilityLabel={book.card.changeNamed} onPress={() => setListOpen(true)} style={styles.fold}>
              <Text style={[styles.change, { color: colors.text }]}>{card.change}</Text>
            </Pressable>
          )}
        </View>
      ) : null}
      {card.saved.length > 0 && listOpen ? (
        <>
          {card.saved.map((one) => (
            <Tick key={one.id} label={one.label} checked={chosen === one.id} onChange={() => (fixed ? undefined : choose(one.id))} />
          ))}
          {card.full === null ? <Tick label={card.useNew} checked={typed} onChange={() => (fixed ? undefined : choose(NEW_CARD))} /> : <Words soft>{card.full}</Words>}
        </>
      ) : null}
      {typed ? (
        <>
          {/* The field is Stripe's: number, expiry date, security code and postal code in one line. The card goes to Stripe, never to the app. */}
          {focused && field !== null && !fieldStale ? (
            <KeepsPlace key={field}>
              <CardField
                accessibilityLabel={card.title}
                disabled={fixed}
                onCardChange={(now) => setCardWhole(now.complete)}
                cardStyle={{ backgroundColor: colors.surface, textColor: colors.text, placeholderColor: colors.soft, borderColor: colors.edge, borderWidth: 1, borderRadius: 10, fontSize: 16 }}
                style={styles.cardField}
              />
            </KeepsPlace>
          ) : null}
          {fieldFailed ? (
            <>
              <Notice>{book.app.cardFieldMissing}</Notice>
              <Button label={app.tryAgain} kind="plain" onPress={() => setFieldTries((n) => n + 1)} />
            </>
          ) : null}
          <Words soft>{card.savedLine}</Words>
        </>
      ) : null}
      {/* (For a booked call the card terms stand inside "Full details", right above the button: plans/157, part 3.) */}
      {now ? (
        <>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: termsOpen }} accessibilityLabel={card.termsTitle} onPress={() => setTermsOpen(!termsOpen)} style={styles.fold}>
            <Words>
              {foldSign(termsOpen, direction)} <Text style={styles.link}>{card.termsTitle}</Text>
            </Words>
          </Pressable>
          {termsOpen && terms ? <Words soft>{terms}</Words> : null}
        </>
      ) : null}
    </>
  ) : null;
  // What the last sending came to, when there is something to say.
  const saidPart = unsure ? (
    <Notice>
      {said ?? unreachable()}
      {"\n\n"}
      {book.app.maybeArrived}
    </Notice>
  ) : said ? (
    <Notice>{said}</Notice>
  ) : null;

  /** A call right now, as the box stands: no time, no length and no note. Pressing the button under the card's words is the yes. */
  function fromNow(shown: Extract<AppBookSummary, { kind: "now" }>, version: string): Sent | null {
    if (!key.current) return null;
    return { body: { requestKey: key.current, cardTerms: true, cardTermsVersion: version, ...(typed ? {} : { savedCardId: chosen }), seen: shown.seen }, typed };
  }

  if (made) {
    return (
      <View style={styles.all}>
        <Words>{book.app.made}</Words>
        <Button label={book.app.openRequest} kind="plain" onPress={() => router.push(`/bookings/${made}`)} />
      </View>
    );
  }
  if (gone) return <Words soft>{hostPage.notHere}</Words>;
  if (!summary) {
    return problem ? (
      <View style={styles.all}>
        <Notice>{problem}</Notice>
        <Button label={app.tryAgain} kind="plain" onPress={() => void load()} />
      </View>
    ) : (
      <Words soft>{app.oneMoment}</Words>
    );
  }
  if (summary.kind === "now") {
    // A server from before the box, or an account with no place for a card and none that can pay for a call now:
    // the screen with the box to tick takes it from here.
    if (!box) return <Button label={summary.button} onPress={() => router.push({ pathname: "/book/[handle]", params: { handle, now: "1" } })} />;
    return (
      <View style={styles.all}>
        {fromCheck && summary.confirmed ? <IdConfirmedLine words={summary.confirmed} /> : null}
        {problem ? <Notice>{problem}</Notice> : null}
        {/* The price of this very look: the one the button sends back. */}
        <Words>
          <Text style={styles.bold}>{summary.price}</Text>
        </Words>
        <Words>{box.nothing}</Words>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: detailsOpen }} accessibilityLabel={book.fullDetails} onPress={() => setDetailsOpen(!detailsOpen)} style={styles.fold}>
          <Words>
            {foldSign(detailsOpen, direction)} <Text style={styles.link}>{book.fullDetails}</Text>
          </Words>
        </Pressable>
        {detailsOpen ? summary.points.map((point, index) => <Sentence key={index} parts={point} lead="• " />) : null}
        {detailsOpen && summary.seller ? <Words soft>{summary.seller}</Words> : null}
        {cardPart}
        {summary.idLine ? <Words soft>{summary.idLine}</Words> : null}
        {saidPart}
        {unsure ? (
          <Button label={app.tryAgain} busy={sending} onPress={() => void send(unsure, notSaved, true)} />
        ) : (
          <Button
            label={box.button}
            busy={sending}
            disabled={typed && (!cardWhole || field === null || fieldStale)}
            onPress={() => {
              const what = fromNow(summary, box.version);
              if (what) void send(what, notSaved, false);
              // No key at hand (the last one was used up, and the summary could not be read since): read it now.
              else void load();
            }}
          />
        )}
      </View>
    );
  }
  // The ID check comes first: its box stands in the place of the form, with no title (plans/200, rule 5).
  if (summary.kind === "confirm_id" && summary.id) {
    return (
      <View style={styles.all}>
        {problem ? <Notice>{problem}</Notice> : null}
        <ConfirmIdBox box={summary.id} onRead={load} whole={whole} />
      </View>
    );
  }
  if (summary.kind !== "ok") {
    return (
      <View style={styles.all}>
        {summary.kind === "confirm_id" || whole ? <Heading>{summary.title}</Heading> : <Words>{summary.title}</Words>}
        {problem ? <Notice>{problem}</Notice> : null}
        {summary.kind === "gone" && whole && onBack ? <Button label={summary.button} onPress={onBack} /> : null}
        {summary.kind === "own" ? <Words>{summary.words}</Words> : null}
        {summary.kind === "taken" ? (
          <>
            <Words>{summary.words}</Words>
            <Button label={summary.button} kind="plain" onPress={() => router.replace("/")} />
          </>
        ) : null}
        {/* (A server from before plans/200 sends no box: its words, and the way to the ID screen.) */}
        {summary.kind === "confirm_id" ? (
          <>
            <Words>{summary.words}</Words>
            <Words soft>{summary.small}</Words>
            <Button label={summary.button} onPress={() => router.push("/identity")} />
          </>
        ) : null}
      </View>
    );
  }

  const points = foldedPoints(summary);
  const lead = points.folded.length > 0 ? "" : "• ";
  const paid = summary.cardTerms !== null;
  // A paid call whose card part did not come whole (a server from before): the screen with the box to tick still asks for it.
  const older = paid && card === null;
  return (
    <View style={styles.all}>
      {fromCheck && summary.confirmed ? <IdConfirmedLine words={summary.confirmed} /> : null}
      {whole ? (
        <>
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={[styles.title, { color: colors.text }]}>
            {summary.title}
          </Text>
          <BookingHeading heading={summary.heading} />
          <Words>
            {/* (The length in brackets stays on one line: every space in it is one that does not break.) */}
            <Text style={styles.bold}>{localSpan(summary.startsAt, summary.minutes)}</Text> {say(book.minutesInBrackets, { minutes: summary.minutes }, language).replace(/ /g, "\u00a0")}
          </Words>
          <Words>
            <Text style={styles.bold}>{summary.price}</Text>
          </Words>
        </>
      ) : (summary.kind === "ok" && summary.part) || priceIsNews(shownPrice, summary.price) ? (
        // Under her calendar too: the two parts this very box sends, as they stand now (plans/169).
        <Words>
          <Text style={styles.bold}>{summary.price}</Text>
        </Words>
      ) : null}
      {problem ? <Notice>{problem}</Notice> : null}
      <Heading>{summary.pointsTitle}</Heading>
      {points.view.map((point, index) => (
        <Sentence key={index} parts={point} lead={lead} />
      ))}

      {/* Not for a time out of a proposal: the first request carried the message (the founder, 15 December 2026). */}
      {typeof summary.proposal === "string" ? null : <Field label={summary.note.label} value={note} onChangeText={write} editable={!fixed} maxLength={summary.note.max} multiline numberOfLines={3} textAlignVertical="top" />}

      {cardPart}
      {/* One fold, right above the button: the points that are not in view, the seller line, and the card terms
          (the founder, 21 December 2026: "Card terms should be in Full detail"). */}
      {points.folded.length > 0 || summary.seller || (card && terms) ? (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: detailsOpen }} accessibilityLabel={book.fullDetails} onPress={() => setDetailsOpen(!detailsOpen)} style={styles.fold}>
          <Words>
            {foldSign(detailsOpen, direction)} <Text style={styles.link}>{book.fullDetails}</Text>
          </Words>
        </Pressable>
      ) : null}
      {detailsOpen ? points.folded.map((point, index) => <Sentence key={index} parts={point} lead="• " />) : null}
      {detailsOpen && summary.seller ? <Words soft>{summary.seller}</Words> : null}
      {detailsOpen && card && terms ? (
        <>
          <Words>
            <Text style={styles.bold}>{card.termsTitle}</Text>
          </Words>
          <Words soft>{terms}</Words>
        </>
      ) : null}
      {summary.idLine ? <Words soft>{summary.idLine}</Words> : null}
      {saidPart}
      {older ? (
        <Button label={summary.button} onPress={() => router.push({ pathname: "/book/[handle]", params: { handle, old: "1", ...(kept ? { kept } : time ? { start: time.start, length: String(time.length) } : {}) } })} />
      ) : unsure ? (
        <Button label={app.tryAgain} busy={sending} onPress={() => void send(unsure, notSaved, true)} />
      ) : (
        <Button
          label={summary.button}
          busy={sending}
          disabled={typed && (!cardWhole || field === null || fieldStale)}
          onPress={() => {
            const what = fromForm(summary);
            if (what) void send(what, notSaved, false);
            // No key at hand (the last one was used up, and the summary could not be read since): read it now.
            else void load();
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 12 },
  title: { fontSize: type.title, fontWeight: "700", lineHeight: 32, letterSpacing: -0.3 },
  bold: { fontWeight: "700" },
  fold: { minHeight: 44, justifyContent: "center" },
  link: { textDecorationLine: "underline" },
  chosen: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  change: { fontSize: type.body, textDecorationLine: "underline" },
  // Stripe's card field draws itself inside this box; it needs a height of its own.
  cardField: { width: "100%", height: 52 },
});
