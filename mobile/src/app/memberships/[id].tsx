import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState, StyleSheet, Text } from "react-native";
import { askAt } from "@/ui/ask-box";
import type { AppApprove, AppMembership, AppMembershipAgree, AppMembershipAsk, AppMembershipPay, AppSure } from "../../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import type { Answer } from "@/lib/api-rules";
import { plainWords, sameId } from "@/lib/book-rules";
import { approveOf } from "@/lib/call-rules";
import { approveHold, holdMonth, type CardOutcome } from "@/lib/card";
import { useWatch } from "@/lib/here";
import { localTime } from "@/lib/home-rules";
import { agreedFor, isMembership, isMembershipAsk, isMembershipPay, keyAfter, keyToSend, saidAfter, type PressKey, type Said } from "@/lib/membership-rules";
import { useOpening } from "@/lib/opening";
import { Slots } from "@/hosts/slots";
import { BackLink, Button, Card, Heading, Loading, Notice, Page, Problem, TextLink, Tick, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";
import { type, useColors } from "@/ui/theme";

/** The steps that are answered with the membership as it stands afterwards. */
type Step = "cancel" | "cancel-now" | "cancel-14-days" | "keep" | "accept-offer" | "decline-offer" | "accept-more" | "decline-more" | "pay-check";
/** The steps that are answered with what Stripe's card sheet needs. */
type CardStep = "join" | "resume" | "pay";

/**
 * One membership, for its member (plans/45-phone-apps/13-memberships.md): where it stands, the
 * time left, a month that is only held and until when, whether it renews, cancelling, an offer
 * of less time, an invitation or resuming with the agreement to tick, a month to pay, and the
 * monthly receipts with what goes back to the card. Every sentence, figure and button is the
 * server's, the same as on the website's pages; the app adds nothing up, holds no rule about
 * money or time, and no copy of the agreement.
 *
 * A step that cannot be taken back is asked about once more, in the server's sentence. After any
 * step the screen shows what the server says happened: done, refused in the server's own words,
 * or "not known yet", which is said as exactly that with a way to look again.
 *
 * The card goes into Stripe's own sheet, on the payment the server made for the month. Whatever
 * the sheet reports, the app then asks the server, which asks Stripe.
 *
 * When the server says that the membership's saved card only needs its bank's approval, that is
 * offered in place of the sheet: which card, "Approve with my bank", and "Use a different card"
 * for the sheet (plans/66-approve-the-membership-month.md). No card is typed again.
 */
export default function MembershipScreen() {
  const { id: given } = useLocalSearchParams<{ id?: string | string[] }>();
  const id = sameId(given);
  // A screen of its own for each membership: nothing ticked for one is left standing for another.
  return <OneMembership key={id} id={id} />;
}

function OneMembership({ id }: { id: string }) {
  const colors = useColors();
  const { refresh: askOpening } = useOpening();
  const watch = useWatch();
  const [page, setPage] = useState<AppMembership | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  /** What there is to say about what was just tried, and whether the next reading replaces it (membership-rules.ts, saidAfter). */
  const [said, setSaid] = useState<Said | null>(null);
  /** A sentence that stays until the next step. */
  const say = (words: string) => setSaid({ words, untilRead: false });
  /** What became of the last step is not known: said as that, with "Look again". */
  const [unsure, setUnsure] = useState(false);
  const [busy, setBusy] = useState<Step | CardStep | "approve" | null>(null);
  /** The server's last answer to "pay" said that the saved card only needs its bank's approval: for which month, which card, and the two buttons. */
  const [approval, setApproval] = useState<{ month: string; offer: AppApprove } | null>(null);
  /** Stripe's sheet finished and the server has not yet said that the month is held: the screen offers to ask again, without the card being entered a second time. */
  const [unchecked, setUnchecked] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  // The monthly receipts wait behind their title (the founder, 21 December 2026): they repeat what the top of the screen says.
  const [receiptsOpen, setReceiptsOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  // What the agreement's box was ticked for (membership-rules.ts): the tick holds only while exactly that is on the screen.
  const [agreedTo, setAgreedTo] = useState<string | null>(null);
  /** Only the answer to the newest question is used; a step takes a number as it begins. */
  const newest = useRef(0);
  const acting = useRef(false);
  /**
   * The key that makes "Join" or "Resume" sent twice count once: the first one this screen was given for an
   * agreement, kept for as long as that agreement is on the screen, and for that one step only (membership-rules.ts,
   * keyAfter). An answer without an agreement forgets it. After a refusal the next reading brings a new one.
   */
  const key = useRef<PressKey | null>(null);
  /**
   * The month Stripe's sheet finished for, while the server could not be asked what became of it. While it is
   * kept, "Look again" has the server ask Stripe about that month, and a plain reading of the membership does not
   * take the "could not confirm" sentence away: only the server's word after asking Stripe does.
   */
  const sheetMonth = useRef<string | null>(null);
  const path = `/api/app/memberships/${id}`;
  const refreshSeconds = page?.refreshSeconds ?? null;

  /**
   * Takes an answer that should be the membership's screen. The page when it was one; null when not; undefined when
   * a newer question has overtaken it. `step`: the step this is the answer to; none for a plain reading.
   */
  const settle = useCallback(
    (answer: Answer<AppMembership>, mine: number, step: Step | null = null): AppMembership | null | undefined => {
      if (mine !== newest.current) return undefined;
      if (answer.ok && isMembership(answer.data) && answer.data.id === id) {
        const agree = answer.data.join ?? answer.data.resume;
        const now = agreedFor(agree);
        // A tick is for what was on the screen when it was given: other words, and the tick is gone for good.
        setAgreedTo((was) => (was !== null && was === now ? was : null));
        key.current = keyAfter(key.current, answer.data);
        setPage(answer.data);
        setProblem(null);
        setGone(false);
        // (Not while a card sheet's month waits for the server's word: this reading did not ask Stripe.)
        if (sheetMonth.current === null) setUnsure(false);
        const { notice } = answer.data;
        setSaid((was) => saidAfter(was, notice, step));
        return answer.data;
      }
      if (!answer.ok && answer.code === "not_found") {
        setPage(null);
        setGone(true);
      } else if (!answer.ok && (answer.code === "not_valid" || answer.code === "paused" || answer.code === "switched_off")) {
        // A step that was refused, in the server's own sentence. The page stays as it is, and is read again.
        setSaid({ words: answer.message, untilRead: false });
      } else if (!answer.ok && answer.code !== "unreachable") {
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

  const read = useCallback(async () => {
    if (acting.current) return;
    if (!id) {
      setGone(true);
      return;
    }
    const mine = ++newest.current;
    settle(await ask<AppMembership>(path), mine);
  }, [id, path, settle]);

  // While the screen is in front: now, and on coming back to the app (from a bank's approval page, say).
  useFocusEffect(
    useCallback(() => {
      void read();
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") void read();
      });
      return () => listener.remove();
    }, [read]),
  );
  // And, while the membership moves on by itself, as often as the server says.
  useFocusEffect(
    useCallback(() => {
      if (!refreshSeconds) return undefined;
      const timer = setInterval(() => (AppState.currentState === "active" ? void read() : undefined), refreshSeconds * 1000);
      return () => clearInterval(timer);
    }, [read, refreshSeconds]),
  );

  async function pull() {
    setPulling(true);
    await read();
    setPulling(false);
  }

  /** Asks once more, in the server's words. A "yes" only counts while this membership is still the screen in front. */
  function confirm(sure: AppSure, yes: () => void) {
    const still = watch();
    askAt(sure.title, plainWords(sure.words, (iso) => localTime(iso)), [
      { text: sure.no, style: "cancel" },
      { text: sure.yes, style: "destructive", onPress: () => (still() ? yes() : undefined) },
    ]);
  }

  /**
   * A step that is answered with the membership as it stands afterwards. `sure`: the person has answered the
   * question. If the server finds that the step needs a question first (things have changed since the screen was
   * read), nothing is done: the question is asked, and the step sent again with the answer.
   */
  async function act(step: Step, body: Record<string, unknown>, sure: boolean) {
    if (acting.current) return;
    acting.current = true;
    const mine = ++newest.current;
    setBusy(step);
    setSaid(null);
    setUnsure(false);
    const answer = await ask<AppMembership | AppMembershipAsk>(`${path}/${step}`, { body: { ...body, ...(sure ? { sure: true } : {}) } });
    acting.current = false;
    setBusy(null);
    if (answer.ok && isMembershipAsk(answer.data)) {
      confirm(answer.data.ask, () => void act(step, body, true));
      return;
    }
    const done = settle(answer as Answer<AppMembership>, mine, step);
    if (step === "pay-check" && sheetMonth.current !== null) {
      if (done) {
        // The server asked Stripe, and says where the membership stands: the card sheet's month has its answer.
        sheetMonth.current = null;
        setUnsure(false);
      } else if (!answer.ok && answer.code !== "unreachable") {
        // Refused (the apps may no longer ask about a payment, say): "Look again" is a plain reading again.
        sheetMonth.current = null;
      }
    }
    if (done && step === "pay-check") {
      // Still to be paid, as far as the server knows: said, and the way to ask again stays.
      if (done.pay) say(done.pay.notConfirmed);
      else setUnchecked(null);
    }
    if (done === null) {
      // Not reached, or an answer that could not be read: what became of the step is not known. Never said as done.
      if (!answer.ok && answer.code === "unreachable") setUnsure(true);
      // Refused, or not known: the screen is read again, so it shows where the membership really stands.
      void read();
    }
  }

  /**
   * "Join", "Resume" or paying a month: the server's step, then Stripe's sheet on the payment it made, then the server's word on what became of it.
   *
   * `way`: "start" is the screen's own button. If the server then says that the saved card only needs its bank's
   * approval, nothing of Stripe's is shown yet: the screen offers "approve" (the bank's step, with that card) and
   * "other" (the sheet, as before). Each press asks the server anew, so a step is never used that has gone stale.
   */
  async function card(step: CardStep, body: Record<string, unknown>, button: string, way: "start" | "approve" | "other" = "start") {
    if (acting.current) return;
    acting.current = true;
    // The sheet is shown only on the screen it was asked for, to the person who asked.
    const still = watch();
    newest.current++;
    setBusy(way === "approve" ? "approve" : step);
    setSaid(null);
    setUnsure(false);
    setUnchecked(null);
    const offered = approval?.offer ?? null;
    const made = await ask<AppMembershipPay>(`${path}/${step}`, { body });
    // The month an earlier sheet finished for is forgotten only now that the server has answered this press: with a
    // card step, or by refusing it. A press that did not reach the server asked Stripe nothing, so the kept month
    // stays, and with it the "could not confirm" sentence and what "Look again" asks.
    if (made.ok ? isMembershipPay(made.data) : made.code !== "unreachable") sheetMonth.current = null;
    let outcome: CardOutcome | null = null;
    let month: string | null = null;
    let offer: AppApprove | null = null;
    if (made.ok && isMembershipPay(made.data)) {
      offer = approveOf(made.data);
      // What the server offers now is what the screen offers from here on.
      setApproval(offer ? { month: made.data.month, offer } : null);
      if (offer && way === "start") {
        // The saved card only needs its bank's approval: the choice is put on the screen, and this press is through.
        acting.current = false;
        setBusy(null);
        return;
      }
      month = made.data.month;
      if (way !== "approve") outcome = await holdMonth(made.data, button, still);
      // Approving is no longer offered (the card was refused meanwhile, say): no sheet comes up unasked.
      else outcome = offer ? await approveHold(made.data, offer.paymentMethodId, still) : "failed";
      if (outcome === "not_shown") outcome = null;
      // A step that did not finish while approving was on offer: the server is asked anew what it offers. A card its
      // bank refused outright is no longer offered for approval, and neither is the saved card once a different card
      // was tried in the sheet and refused there: the screen's own button is then back, which leads to the sheet.
      if (offer && outcome !== null && outcome !== "finished" && still()) {
        const again = await ask<AppMembershipPay>(`${path}/${step}`, { body });
        if (again.ok && isMembershipPay(again.data)) {
          const now = approveOf(again.data);
          setApproval(now ? { month: again.data.month, offer: now } : null);
        }
      }
    }
    // What is said when the bank's own step was closed or did not go through, in place of the sheet's sentences.
    const approving = way === "approve" ? (offer ?? offered) : null;
    // Whatever the sheet said: the server is asked where the payment stands, and answers with the membership.
    const mine = ++newest.current;
    const after = month ? settle(await ask<AppMembership>(`${path}/pay-check`, { body: { month } }), mine) : null;
    acting.current = false;
    setBusy(null);
    if (!made.ok) {
      // Refused in the server's sentence ("the words changed", a bank dispute, no room), or not known.
      if (made.code === "unreachable") setUnsure(true);
      else say(made.message);
      // After a refusal the next press is a new one, with the key the next reading brings.
      if (made.code === "not_valid") key.current = null;
      if (made.code !== "not_valid" && made.code !== "unreachable" && made.code !== "paused" && made.code !== "switched_off") void askOpening();
    } else if (month === null) {
      setUnsure(true);
    } else if (after?.pay) {
      // The month is still to be paid: said by how the sheet ended.
      if (outcome !== null) say(outcome === "given_up" ? (approving?.givenUp ?? after.pay.givenUp) : outcome === "failed" ? (approving?.notApproved ?? after.pay.failed) : after.pay.notConfirmed);
      if (outcome === "finished") setUnchecked(after.pay.notConfirmed);
    } else if (!after && outcome === "finished") {
      // The sheet finished and the server could not be asked: the month may well be held. The month is kept, so
      // that "Look again" has the server ask Stripe about it, and the reading below does not pass for an answer.
      sheetMonth.current = month;
      setUnsure(true);
    }
    if (!after) void read();
  }

  /** "Look again": after a card sheet that finished without the server's word, the server is asked to ask Stripe about that month; otherwise the membership is read. */
  function lookAgain() {
    if (sheetMonth.current) void act("pay-check", { month: sheetMonth.current }, false);
    else void read();
  }

  /** What goes to the server with "Join" or "Resume": the tick as the box stands for exactly these words, their version, and the key. */
  function agreement(step: PressKey["step"], agree: AppMembershipAgree): Record<string, unknown> {
    return { requestId: keyToSend(key.current, step, agree), agreed: agreedTo !== null && agreedTo === agreedFor(agree), wording: agree.wording };
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  if (gone) {
    // plans/171, part 4 (piece 4b): the line under "Not found" is this screen's own and is still English. Once it is
    // moved, the three lines are drawn by `<NotFound words={…} onBack={back} />` (src/ui/pieces.tsx), in the reader's language.
    return (
      <Page title="Not found">
        <Words soft>There is no membership here, or it is not yours.</Words>
        <Button label="Back" kind="plain" onPress={back} />
      </Page>
    );
  }
  if (!page) return problem ? <Problem words={problem} onRetry={() => void read()} onBack={back} /> : <Loading />;
  const { cancel, offer, more, pay, check, join, resume, keep, book, renewal } = page;
  const agree = join ?? resume;
  const ticked = agree !== null && agreedTo !== null && agreedTo === agreedFor(agree);
  const idle = busy === null;
  // The offer holds for the month it was made for, while that month is the one to pay.
  const approve = pay && approval?.month === pay.month ? approval.offer : null;

  return (
    <Page refreshing={pulling} onRefresh={() => void pull()} said={unsure ? page.notKnown : (said?.words ?? null)}>
      <BackLink onBack={back} />
      <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={[styles.title, { color: colors.text }]}>
        {page.title}
      </Text>
      {problem ? <Notice>{problem}</Notice> : null}
      {unsure ? (
        <Notice>{page.notKnown}</Notice>
      ) : said ? (
        <Notice>{said.words}</Notice>
      ) : null}
      {unsure ? <Button label={page.lookAgain} kind="plain" onPress={lookAgain} /> : null}

      {page.lines.map((line, index) => (line.alert ? <Notice key={index}>{plainWords(line.words, (iso) => localTime(iso))}</Notice> : <Sentence key={index} parts={line.words} soft={line.soft === true} />))}
      {book ? <Button label={book.label} kind="plain" onPress={() => router.push(`/h/${book.handle}`)} /> : null}

      {pay ? (
        <Card>
          {pay.title ? <Heading>{pay.title}</Heading> : null}
          {pay.lines.map((line, index) => (
            <Sentence key={index} parts={line} />
          ))}
          {/* The saved card only needs its bank's approval: which card, and nothing of it but its brand and last 4 digits. */}
          {approve ? <Words>{approve.words}</Words> : null}
          {unchecked ? <Button label={pay.checkAgain} busy={busy === "pay-check"} disabled={!idle} onPress={() => void act("pay-check", { month: pay.month }, false)} /> : null}
          {approve ? (
            <>
              <Button label={approve.button} kind={unchecked ? "plain" : "main"} busy={busy === "approve"} disabled={!idle} onPress={() => void card("pay", { month: pay.month }, pay.button, "approve")} />
              <Button label={approve.otherCard} kind="plain" busy={busy === "pay"} disabled={!idle} onPress={() => void card("pay", { month: pay.month }, pay.button, "other")} />
            </>
          ) : (
            <Button label={pay.button} kind={unchecked ? "plain" : "main"} busy={busy === "pay"} disabled={!idle} onPress={() => void card("pay", { month: pay.month }, pay.button)} />
          )}
          <Words soft>{pay.small}</Words>
        </Card>
      ) : check ? (
        <Button label={check.button} kind="plain" busy={busy === "pay-check"} disabled={!idle} onPress={() => void act("pay-check", { month: check.month }, false)} />
      ) : null}

      {agree ? (
        <Card>
          <Heading>{agree.title}</Heading>
          {agree.lines.map((line, index) => (
            <Sentence key={index} parts={line} />
          ))}
          <Words>
            <Text style={styles.bold}>{agree.terms.headline}</Text>
          </Words>
          <Words>{agree.terms.prices}</Words>
          {/* The agreement, word for word as the server sent it this time. Nothing of it is kept in the app. */}
          {agree.sentences.map((sentence, index) => (
            <Words key={index}>• {sentence}</Words>
          ))}
          {join ? (
            <>
              <Heading>{join.times.title}</Heading>
              {join.times.none ? <Words soft>{join.times.none}</Words> : <Slots starts={join.times.starts} />}
            </>
          ) : null}
          <Tick
            label={agree.box}
            checked={ticked}
            onChange={(now) => {
              setAgreedTo(now ? agreedFor(agree) : null);
              setSaid(null);
            }}
          />
          {join ? (
            <Button label={join.button} busy={busy === "join"} disabled={!idle} onPress={() => void card("join", { ...agreement("join", join), invite: join.invite }, join.button)} />
          ) : resume ? (
            <Button label={resume.button} busy={busy === "resume"} disabled={!idle} onPress={() => void card("resume", { ...agreement("resume", resume), offerVersion: resume.offerVersion, shown: resume.shown }, resume.button)} />
          ) : null}
          <Words soft>{agree.small}</Words>
        </Card>
      ) : null}

      {offer ? (
        <Card>
          <Heading>{offer.title}</Heading>
          <Sentence day parts={offer.words} />
          <Words soft>{offer.small}</Words>
          {offer.accept ? <Button label={offer.accept.button} busy={busy === "accept-offer"} disabled={!idle} onPress={() => confirm(offer.accept!.sure, () => void act("accept-offer", { offer: offer.offerId }, true))} /> : null}
          {offer.decline ? <Button label={offer.decline.button} kind="plain" busy={busy === "decline-offer"} disabled={!idle} onPress={() => confirm(offer.decline!.sure, () => void act("decline-offer", { offer: offer.offerId }, true))} /> : null}
        </Card>
      ) : null}

      {/* A host's offer of more time: "Accept" asks once more with the amount and the day; "No thanks" changes nothing. (An older server sends none.) */}
      {more ? (
        <Card>
          <Heading>{more.title}</Heading>
          <Sentence day parts={more.words} />
          {more.accept ? <Button label={more.accept.button} busy={busy === "accept-more"} disabled={!idle} onPress={() => confirm(more.accept!.sure, () => void act("accept-more", { offer: more.offerId, amount: more.amount }, true))} /> : null}
          {more.decline ? <Button label={more.decline.button} kind="plain" busy={busy === "decline-more"} disabled={!idle} onPress={() => void act("decline-more", { offer: more.offerId }, false)} /> : null}
        </Card>
      ) : null}

      {renewal ? (
        <Card>
          <Heading>{renewal.title}</Heading>
          {renewal.lines.map((line, index) => (
            <Sentence key={index} parts={line} />
          ))}
          {keep ? (
            <>
              <Button label={keep.button} busy={busy === "keep"} disabled={!idle} onPress={() => void act("keep", { amount: keep.amount }, false)} />
              <Sentence parts={keep.words} soft />
            </>
          ) : null}
        </Card>
      ) : null}

      {/* Cancelling waits behind its one line, as on the website (the founder, 21 December 2026). A 14-day request on record keeps it open. */}
      {cancel ? <TextLink label={`${cancelOpen || cancel.fourteen?.inView ? "▾" : "▸"} ${cancel.title}`} onPress={() => setCancelOpen(!cancelOpen)} /> : null}
      {cancel && (cancelOpen || cancel.fourteen?.inView) ? (
        <Card>
          {cancel.intro ? <Words>{cancel.intro}</Words> : null}
          {cancel.atEnd ? (
            <>
              {/* Less to read (the founder, 21 December 2026): a button that asks once more says its paragraph in that question, not here too. Only a button that acts at one press keeps it in view. */}
              {cancel.atEnd.sure ? null : <Sentence parts={cancel.atEnd.words} soft />}
              <Button
                label={cancel.atEnd.button}
                kind="plain"
                busy={busy === "cancel"}
                disabled={!idle}
                onPress={() => (cancel.atEnd!.sure ? confirm(cancel.atEnd!.sure, () => void act("cancel", {}, true)) : void act("cancel", {}, false))}
              />
            </>
          ) : null}
          {cancel.now ? (
            <>
              <Button label={cancel.now.button} kind="plain" busy={busy === "cancel-now"} disabled={!idle} onPress={() => confirm(cancel.now!.sure, () => void act("cancel-now", { month: cancel.now!.month }, true))} />
            </>
          ) : null}
          {/* "Cancel within 14 days": there whenever the server sends it, with the month it is for. The app counts no days. */}
          {cancel.fourteen ? (
            <>
              {/* A request that is on record and not finished stays in view: it is what has happened, not only what the button does. */}
              {cancel.fourteen.inView ? <Sentence parts={cancel.fourteen.words} soft /> : null}
              <Button label={cancel.fourteen.button} kind="plain" busy={busy === "cancel-14-days"} disabled={!idle} onPress={() => confirm(cancel.fourteen!.sure, () => void act("cancel-14-days", { month: cancel.fourteen!.month }, true))} />
            </>
          ) : null}
        </Card>
      ) : null}

      <TextLink label={`${receiptsOpen ? "▾" : "▸"} ${page.receipts.title}`} onPress={() => setReceiptsOpen(!receiptsOpen)} />
      {receiptsOpen ? (
      <Card>
        {page.receipts.none ? <Words soft>{page.receipts.none}</Words> : null}
        {page.receipts.months.map((month, index) => (
          <Card key={index}>
            <Sentence parts={[{ bold: plainWords(month.head, (iso) => localTime(iso)) }]} />
            {month.lines.map((line, at) => (
              <Sentence key={at} parts={line} />
            ))}
            {/* Money on its way back to the card, line by line, each as the server says it stands. Nothing is added up here. */}
            {month.payBacks.map((line, at) => (
              <Sentence key={at} parts={line.words} soft lead="• " />
            ))}
          </Card>
        ))}
      </Card>
      ) : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: type.title, fontWeight: "700", lineHeight: 32, letterSpacing: -0.3 },
  bold: { fontWeight: "700" },
});
