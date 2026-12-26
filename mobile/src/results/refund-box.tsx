import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState, type ComponentRef } from "react";
import { AppState, Dimensions, Pressable, StyleSheet, Text, View } from "react-native";
import { askAt } from "@/ui/ask-box";
import type { AppRefund, AppRefundAsked, AppRefundLook, AppRefundPayment, AppRefundRecord, AppRefundStep } from "../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import { useWatch } from "@/lib/here";
import { useWords } from "@/lib/language";
import { isRefundAsked, isRefundLook, isRefundStep, partialOver } from "@/lib/refund-rules";
import { Button, Card, Field, Heading, Notice, TextLink, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";
import { shape, type, useColors } from "@/ui/theme";

type Choice = "full" | "less" | "nothing";
type Reason = NonNullable<AppRefund["ask"]>["reasons"][number];
/** What the server said about the last step, shown in the part of the box it belongs to. `again`: it could not be told what became of it. */
type Said = { about: string; words: string; again: boolean };

/**
 * A refund after a call (plans/45-phone-apps/10b-refunds.md), on the screen of the call's results:
 * the customer's way to ask, where a request stands, the host's answer, and the host giving money
 * back on her own. Which of these a person is shown, every sentence, every amount and every limit
 * is the server's: the app holds no rule about money or time, and builds no sentence about them.
 *
 * The host answers a request in one box, with the same three choices before and after the money
 * is taken (the founder, 24 December 2026): before, for each payment that has a `charge`; after,
 * for each payment in the request's `after`. Without a request, or after her answer, she gives
 * back with a payment's own `giveBack`, folded to one line until it is pressed. With a server from
 * before the one box, the answer after the money was taken is "no refund" (`decline`) or a
 * payment's `giveBack`, as it was.
 *
 * Every answer about money is asked once more: the step is first sent without "sure", which
 * changes nothing and brings back the server's question with the amounts as the server read them;
 * only a "yes" sends it again to be carried out. When it cannot be told what became of a step,
 * the box says exactly that, in the sentence the server sent beforehand, and offers to look
 * again. It never says "refunded" by itself, and a second try of giving back goes out with the
 * same request number as the first, so that it can only count once.
 */
/**
 * Stands under the answer of a request the app answered by itself, for the call's host. Once the answer itself is on
 * her screen (not merely further down a long screen), while this screen is in front and the app is open, the server
 * is told once, and her home row for it is put away. It draws nothing.
 */
function AutoRefundSeen({ callId }: { callId: string }) {
  const mark = useRef<ComponentRef<typeof View>>(null);
  const told = useRef(false);
  useFocusEffect(
    useCallback(() => {
      const look = () => {
        if (told.current || AppState.currentState !== "active") return;
        mark.current?.measureInWindow((_x, y) => {
          if (told.current || !(y > 0 && y < Dimensions.get("window").height - 40)) return;
          told.current = true;
          void ask<unknown>("/api/app/refund-notices", { body: { away: callId } });
        });
      };
      const timer = setInterval(look, 1000);
      return () => clearInterval(timer);
    }, [callId]),
  );
  return <View ref={mark} collapsable={false} style={{ height: 1 }} />;
}

export function RefundBox({ id, refund, onSettled, show = "all", guard, tucked = false, asked = 0 }: { /** The way to ask is behind the screen's three dots: the closed line is not drawn here, and the box opens when `asked` counts up (plans/157, part 3). */ tucked?: boolean; asked?: number; id: string; refund: AppRefund; onSettled: () => Promise<void>; /** Which part is drawn (plans/153): the request and its answer stand on the screen; the host's own refund of a payment is under "Details", as on the website. */ show?: "all" | "request" | "payments" | "none"; /** Where the box is drawn in two places: one guard for both, so that one step at a time holds across them. `take` says whether the step may start. */ guard?: { take: () => boolean; free: () => void } }) {
  const colors = useColors();
  const watch = useWatch();
  const path = `/api/app/calls/${id}/refund`;
  const [busy, setBusy] = useState<string | null>(null);
  const [said, setSaid] = useState<Said | null>(null);
  const acting = useRef(false);
  // Asking: closed to one line, "Ask for a refund", until it is pressed (plans/153: nothing to read that was not asked for).
  const [askOpen, setAskOpen] = useState(false);
  const [askedSeen, setAskedSeen] = useState(asked);
  if (asked !== askedSeen) {
    setAskedSeen(asked);
    setAskOpen(true);
  }
  // The reason chosen, the connection record that was shown for it, and the sentence typed.
  const [reason, setReason] = useState<Reason | null>(null);
  const [look, setLook] = useState<AppRefundLook | null>(null);
  const [note, setNote] = useState("");
  // Answering: what was chosen for each payment, the most to charge as it was typed, and the message.
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [most, setMost] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  // Giving back: the amount as it was typed and the message, for each payment.
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [messages, setMessages] = useState<Record<string, string>>({});
  /**
   * A give-back that was sent to be carried out and has no clear answer yet: exactly what was sent (the form's
   * number, the amount, the message). A next press sends that again, unchanged, so that it is counted once and
   * the question names the amount that is really at stake, whatever was typed into the field meanwhile.
   */
  const kept = useRef(new Map<string, { paymentId: string; amount: string; message: string; requestId: string }>());
  /** The payments whose folded form to give back was opened. */
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  /** The numbers of forms that got a clear answer: such a form is used up, and the next press needs the form of a fresh reading. */
  const spent = useRef(new Set<string>());

  const { request } = refund;
  const toCharge = refund.payments.filter((payment) => payment.charge !== null);
  // After the money was taken she answers in the one box: the payments it asks about have no form of their own meanwhile.
  const after = request?.after ?? null;
  const inBox = new Set((after?.charges ?? []).map((charge) => charge.paymentId));
  const toGiveBack = refund.payments.filter((payment) => (payment.giveBack !== null || payment.collected !== null) && !inBox.has(payment.paymentId));

  /** One thing at a time: a second press while something is on its way does nothing. */
  async function alone(about: string, work: () => Promise<void>) {
    if (acting.current) return;
    if (guard && !guard.take()) return;
    acting.current = true;
    setBusy(about);
    try {
      await work();
    } finally {
      acting.current = false;
      guard?.free();
      setBusy(null);
    }
  }

  /** The call's connection record as it stands now: shown before a request about the connection can be sent. */
  async function showRecord(chosen: Reason) {
    const answer = await ask<AppRefundLook>(`${path}/record`);
    if (answer.ok && isRefundLook(answer.data)) {
      setLook(answer.data);
      setReason(chosen);
      return;
    }
    setSaid({ about: "request", words: answer.ok ? unreachable() : answer.message, again: false });
    // No record for this person any more (the time to ask is over, or a request exists): the box is read again.
    if (!answer.ok && answer.code !== "unreachable") await onSettled();
  }

  function choose(chosen: Reason) {
    setSaid(null);
    if (!chosen.record) {
      setLook(null);
      setReason(chosen);
      return;
    }
    void alone("look", () => showRecord(chosen));
  }

  /** The customer sends the request. With the record, the mark of what was shown goes along: if the record has changed, nothing is sent and it is shown again. */
  async function sendRequest(chosen: Reason) {
    setSaid(null);
    const answer = await ask<AppRefundAsked>(`${path}/ask`, { body: { reason: chosen.reason, note, seen: chosen.record ? (look?.seen ?? null) : null } });
    if (answer.ok && isRefundAsked(answer.data)) {
      const { state, notice } = answer.data;
      if (state === "changed") {
        await showRecord(chosen);
        setSaid({ about: "request", words: notice, again: false });
        return;
      }
      setReason(null);
      setLook(null);
      setNote("");
      setSaid({ about: "request", words: notice, again: false });
    } else if (!answer.ok && answer.code !== "unreachable") {
      // Refused, in the server's sentence. What was typed stays.
      setSaid({ about: "request", words: answer.message, again: false });
    } else {
      setSaid({ about: "request", words: refund.notConfirmed, again: true });
    }
    await onSettled();
  }

  /**
   * One step about money. First the server is asked for its question, which changes nothing; the person is asked
   * once more in exactly those words; and only a "yes", given while this screen is still the one in front, sends
   * the step to be carried out. `notKnown` is the server's sentence for "it cannot be told what became of it";
   * `settled` is told whether the server gave a clear answer (carried out, or refused).
   */
  async function money(about: string, step: "answer" | "answer-after" | "decline" | "give-back", body: Record<string, unknown>, notKnown: string, settled?: (done: boolean) => void, sending?: () => void) {
    // (What was said about a give-back that still has no clear answer stays while it is tried again: also if the question is then answered with "no".)
    if (!(step === "give-back" && kept.current.has(about))) setSaid(null);
    const still = watch();
    const first = await ask<AppRefundStep>(`${path}/${step}`, { body });
    if (!first.ok || !isRefundStep(first.data) || first.data.ask === null) {
      // Nothing was sent to be carried out: a refusal in the server's sentence, or the server could not be reached.
      setSaid({ about, words: first.ok ? unreachable() : first.message, again: false });
      if (!first.ok && first.code !== "unreachable") await onSettled();
      return;
    }
    if (!still()) return;
    const question = first.data.ask;
    const carryOut = () =>
      alone(about, async () => {
        sending?.();
        const answer = await ask<AppRefundStep>(`${path}/${step}`, { body: { ...body, sure: true } });
        if (answer.ok && isRefundStep(answer.data) && answer.data.notice !== null) {
          setSaid({ about, words: answer.data.notice, again: false });
          settled?.(true);
        } else if (!answer.ok && answer.code !== "unreachable") {
          setSaid({ about, words: answer.message, again: false });
          settled?.(false);
        } else {
          // Neither carried out nor refused, as far as can be told from here.
          setSaid({ about, words: notKnown, again: true });
        }
        await onSettled();
      });
    askAt(question.title, question.words, [
      { text: question.no, style: "cancel" },
      {
        text: question.yes,
        onPress: () => {
          if (still()) void carryOut();
        },
      },
    ]);
  }

  const sendAnswer = () =>
    alone("answer", () =>
      money("request", "answer", { answers: toCharge.map((payment) => ({ paymentId: payment.paymentId, choice: choices[payment.paymentId] ?? "", max: most[payment.paymentId] ?? "", most: payment.charge?.lessMostCents })), message }, refund.notConfirmed, (done) => {
        if (done) setMessage("");
      }),
    );

  /**
   * The answer from the one box after the money was taken. (Nothing is kept to send again: while a refund of the call
   * has no outcome yet, the server takes no second answer, and says so.)
   */
  const sendAfter = () =>
    alone("answer", () =>
      money("request", "answer-after", { answers: (after?.charges ?? []).map((charge) => ({ paymentId: charge.paymentId, choice: choices[charge.paymentId] ?? "", max: most[charge.paymentId] ?? "", most: charge.lessMostCents, requestId: charge.requestId })), message }, refund.notConfirmed, (done) => {
        if (done) setMessage("");
      }),
    );

  const sendDecline = () =>
    alone("decline", () =>
      money("request", "decline", { message }, refund.notConfirmed, (done) => {
        if (done) setMessage("");
      }),
    );

  function giveBack(payment: AppRefundPayment) {
    if (!payment.giveBack) return;
    const { paymentId } = payment;
    // One that was sent and not clearly answered goes again as it was; otherwise what the form holds now.
    const body = kept.current.get(paymentId) ?? { paymentId, amount: amounts[paymentId] ?? "", message: messages[paymentId] ?? "", requestId: payment.giveBack.requestId };
    // A form that was already answered, on a screen that could not be read again since: nothing more is sent with its number.
    if (spent.current.has(body.requestId)) return setSaid({ about: paymentId, words: refund.notConfirmed, again: true });
    void alone(paymentId, () =>
      money(
        paymentId,
        "give-back",
        body,
        refund.refundNotKnown,
        (done) => {
          // Answered: the next press is a new request, with the number the next reading brings.
          kept.current.delete(paymentId);
          spent.current.add(body.requestId);
          if (done) {
            setAmounts((all) => ({ ...all, [paymentId]: "" }));
            setMessages((all) => ({ ...all, [paymentId]: "" }));
          }
        },
        () => kept.current.set(paymentId, body),
      ),
    );
  }

  const saying = (about: string) =>
    said?.about === about ? (
      <>
        <Notice>{said.words}</Notice>
        {said.again ? <Button label={refund.lookAgain} kind="plain" disabled={busy !== null} onPress={() => void alone("again", onSettled)} /> : null}
      </>
    ) : null;
  const off = busy !== null;
  /** Back from the form to the two reasons: nothing was sent. */
  const backToReasons = () => {
    setReason(null);
    setLook(null);
    setSaid(null);
  };
  /** The payment the last notice is about, when it has no card below any more. */
  const orphan = said && said.about !== "request" && !toGiveBack.some((payment) => payment.paymentId === said.about) ? said.about : null;
  const allChosen = toCharge.every((payment) => choices[payment.paymentId] !== undefined);
  const allChosenAfter = (after?.charges ?? []).every((charge) => choices[charge.paymentId] !== undefined);
  /**
   * The three choices for one payment, the same before and after the money is taken: "Full refund", "Partial refund",
   * "No refund", in that order. Beside the middle one she types how much goes back, and a red line says the most it
   * can be only when she typed more (the founder, 24 December 2026).
   */
  const group = (paymentId: string, charge: { legend: string; full: string; less: string; lessField: string; nothing: string; lessMostCents?: number; lessOver?: string }) => {
    const chosen = choices[paymentId];
    const row = (choice: Choice, label: string) => (
      <Pressable accessibilityRole="radio" accessibilityState={{ selected: chosen === choice, checked: chosen === choice, disabled: off }} accessibilityLabel={label} disabled={off} onPress={() => setChoices((all) => ({ ...all, [paymentId]: choice }))} style={styles.row}>
        <View style={[styles.dot, { borderColor: chosen === choice ? colors.accent : colors.edge }]}>{chosen === choice ? <View style={[styles.dotIn, { backgroundColor: colors.accent }]} /> : null}</View>
        <Text style={[styles.words, { color: colors.text }]}>{label}</Text>
      </Pressable>
    );
    return (
      <View key={paymentId} accessibilityRole="radiogroup" accessibilityLabel={charge.legend}>
        <Text style={[styles.strong, { color: colors.text }]}>{charge.legend}</Text>
        {row("nothing", charge.nothing)}
        {/* (The server's label ends in a colon for the website, where the field stands beside it.) */}
        {row("less", charge.less.replace(/\s*[:：]\s*(\u2069?)$/, "$1"))}
        {chosen === "less" ? (
          <>
            <Field label={charge.lessField} value={most[paymentId] ?? ""} onChangeText={(text) => setMost((all) => ({ ...all, [paymentId]: text }))} editable={!off} keyboardType="decimal-pad" maxLength={12} />
            {charge.lessOver && partialOver(most[paymentId] ?? "", charge.lessMostCents) ? (
              <Text accessibilityRole="alert" style={[styles.words, { color: colors.danger }]}>
                {charge.lessOver}
              </Text>
            ) : null}
          </>
        ) : null}
        {row("full", charge.full)}
      </View>
    );
  };

  return (
    <>
      {show === "payments" || show === "none" ? null : refund.ask && !askOpen && reason === null && !said ? (
        tucked ? null : (
          <TextLink label={refund.ask.title} onPress={() => setAskOpen(true)} />
        )
      ) : refund.ask ? (
        <Card>
          <Heading>{refund.ask.title}</Heading>
          <Sentence parts={refund.ask.intro} soft />
          {saying("request")}
          {reason === null ? (
            refund.ask.reasons.map((one) => <Button key={one.reason} label={one.label} kind="plain" busy={busy === "look" && one.record} disabled={off} onPress={() => choose(one)} />)
          ) : (
            <>
              {reason.record && look ? <Record record={look.record} onBack={off ? undefined : backToReasons} /> : null}
              <Field label={reason.noteLabel} value={note} onChangeText={setNote} editable={!off} maxLength={refund.ask.noteMax} multiline numberOfLines={3} textAlignVertical="top" />
              <Button label={refund.ask.send} busy={busy === "ask"} disabled={off} onPress={() => void alone("ask", () => sendRequest(reason))} />
              <TextLink
                label={refund.ask.no}
                onPress={backToReasons}
              />
            </>
          )}
        </Card>
      ) : request ? (
        <Card>
          <Heading>{request.title}</Heading>
          <Sentence parts={request.asked} />
          {request.note ? <Words>{request.note}</Words> : null}
          {request.decided ? (
            <View>
              {/* An automatic answer on the host's own screen (the mark stands at its beginning): her home row for it has done its work (plans/177, part 1). */}
              {request.autoNotice ? <AutoRefundSeen callId={id} /> : null}
              <Sentence parts={request.decided.head} />
              {request.decided.lines.map((line, index) => (
                <Words key={index}>• {line}</Words>
              ))}
              {request.decided.small ? <Words soft>{request.decided.small}</Words> : null}
            </View>
          ) : null}
          {request.message ? <Words>{request.message}</Words> : null}
          {request.standing ? <Sentence parts={request.standing} soft /> : null}
          {request.record ? <Record record={request.record} /> : null}
          {request.recordGone ? <Words soft>{request.recordGone}</Words> : null}
          {saying("request")}

          {request.answer ? (
            <>
              <Sentence parts={request.answer.intro} />
              {toCharge.map((payment) => group(payment.paymentId, payment.charge!))}
              <Field label={request.answer.messageLabel} value={message} onChangeText={setMessage} editable={!off} maxLength={request.answer.messageMax} multiline numberOfLines={3} textAlignVertical="top" />
              <Button label={request.answer.send} busy={busy === "answer" || busy === "request"} disabled={off || !allChosen} onPress={() => void sendAnswer()} />
              <Words soft>{request.answer.small}</Words>
            </>
          ) : null}

          {after ? (
            <>
              <Words>{after.intro}</Words>
              {after.charges.map((charge) => group(charge.paymentId, charge))}
              <Field label={after.messageLabel} value={message} onChangeText={setMessage} editable={!off} maxLength={after.messageMax} multiline numberOfLines={3} textAlignVertical="top" />
              <Button label={after.send} busy={busy === "answer" || busy === "request"} disabled={off || !allChosenAfter} onPress={() => void sendAfter()} />
              <Words soft>{after.small}</Words>
            </>
          ) : null}

          {/* (Only with a server from before the one box, or where she can give nothing back herself any more.) */}
          {!after && request.decline ? (
            <>
              <Words>{request.decline.intro}</Words>
              <Field label={request.decline.messageLabel} value={message} onChangeText={setMessage} editable={!off} maxLength={request.decline.messageMax} multiline numberOfLines={3} textAlignVertical="top" />
              <Button label={request.decline.button} kind="plain" busy={busy === "decline" || busy === "request"} disabled={off} onPress={() => void sendDecline()} />
            </>
          ) : null}
        </Card>
      ) : (
        saying("request")
      )}

      {/* What was said about a payment that has no card below any more (all of it was just given back): said here, so that it is not lost. */}
      {show !== "request" && show !== "none" && orphan && said ? (
        <>
          <Notice>{said.words}</Notice>
          {said.again ? <Button label={refund.lookAgain} kind="plain" disabled={off} onPress={() => void alone("again", onSettled)} /> : null}
        </>
      ) : null}
      {(show === "request" || show === "none" ? [] : toGiveBack).map((payment) => (
        <Card key={payment.paymentId}>
          <Heading>{payment.title}</Heading>
          {saying(payment.paymentId)}
          {payment.giveBack && payment.giveBack.open && !opened[payment.paymentId] ? (
            // Folded to one line until it is pressed: open, it read like something she still had to do.
            <TextLink label={payment.giveBack.open} onPress={() => setOpened((all) => ({ ...all, [payment.paymentId]: true }))} />
          ) : payment.giveBack ? (
            <>
              <Field label={payment.giveBack.label} value={amounts[payment.paymentId] ?? ""} onChangeText={(text) => setAmounts((all) => ({ ...all, [payment.paymentId]: text }))} editable={!off} keyboardType="decimal-pad" maxLength={12} />
              <Field label={payment.giveBack.messageLabel} value={messages[payment.paymentId] ?? ""} onChangeText={(text) => setMessages((all) => ({ ...all, [payment.paymentId]: text }))} editable={!off} maxLength={payment.giveBack.messageMax} />
              <Button label={payment.giveBack.button} kind="plain" busy={busy === payment.paymentId} disabled={off} onPress={() => giveBack(payment)} />
              <Words soft>{payment.giveBack.hint}</Words>
            </>
          ) : payment.collected ? (
            <Words>{payment.collected}</Words>
          ) : null}
        </Card>
      ))}

      {show !== "request" && show !== "none" && refund.givenBack.length > 0 ? (
        <Card>
          {refund.givenBack.map((line, index) => (
            <Words key={index}>{line}</Words>
          ))}
        </Card>
      ) : null}
    </>
  );
}

/** The call's connection record (plans/173): a row for each of the two people with about how long at each grade, and when each was connected. The server says where the rows come from. */
function Record({ record, onBack }: { record: AppRefundRecord; /** While the customer is still asking: the box's "×" at the right leads back to the two reasons (the founder, 24 December 2026), as "Do not ask" does. */ onBack?: () => void }) {
  const colors = useColors();
  // What a screen reader hears for the two "×": the app's own words, in the reader's language (plans/171, part 4, piece 4f).
  const back = useWords("app").back;
  const close = useWords("home-calendar").close;
  const [aboutOpen, setAboutOpen] = useState(false);
  return (
    <View style={[styles.record, { borderColor: colors.line }]}>
      {/* What the record is and is not: behind the small "i" beside the title (the founder, 23 December 2026), in a little box of its own with its "×". */}
      <View style={styles.top}>
        <Text style={[styles.strong, { color: colors.text }]}>{record.title}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={record.about.label} accessibilityState={{ expanded: aboutOpen }} onPress={() => setAboutOpen(!aboutOpen)} style={styles.about}>
          <View style={[styles.aboutMark, { borderColor: colors.soft }]}>
            <Text allowFontScaling={false} style={[styles.aboutLetter, { color: colors.soft }]}>
              i
            </Text>
          </View>
        </Pressable>
        {onBack ? (
          <Pressable accessibilityRole="button" accessibilityLabel={back} onPress={onBack} style={[styles.aboutClose, styles.atEnd]}>
            <Ionicons name="close" size={18} color={colors.soft} />
          </Pressable>
        ) : null}
      </View>
      {aboutOpen ? (
        <View style={[styles.aboutBox, { backgroundColor: colors.surface, borderColor: colors.edge }]}>
          <View style={styles.aboutLines}>
            {record.about.lines.map((line) => (
              <Text key={line} style={[styles.small, { color: colors.text }]}>
                {line}
              </Text>
            ))}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={close} onPress={() => setAboutOpen(false)} style={styles.aboutClose}>
            <Ionicons name="close" size={18} color={colors.soft} />
          </Pressable>
        </View>
      ) : null}
      {record.unknown ? <Text style={[styles.strong, { color: colors.text }]}>{record.unknown}</Text> : null}
      {record.source ? <Words soft>{record.source}</Words> : null}
      {record.rows.length > 0 ? <Text style={[styles.small, styles.bold, { color: colors.text }]}>{record.gradesTitle}</Text> : null}
      {record.rows.map((row) => (
        <View key={row.label}>
          <Text style={[styles.small, { color: colors.soft }]}>{row.label}</Text>
          <View style={styles.cells}>
            {row.cells.map((cell, index) => (
              <Text key={index} style={[styles.small, { color: colors.text }]}>
                {record.columns[index]}: {cell}
              </Text>
            ))}
          </View>
        </View>
      ))}
      {record.connections.map((connection, index) => (
        <Sentence key={index} parts={connection} seconds />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  small: { fontSize: type.small, lineHeight: 20 },
  bold: { fontWeight: "700" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  dotIn: { width: 10, height: 10, borderRadius: 5 },
  words: { flex: 1, fontSize: type.body, lineHeight: 22 },
  strong: { fontSize: type.body, lineHeight: 22, fontWeight: "700" },
  record: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
  // (The row is a finger tall, so the whole button around the small mark can be pressed: a press outside a row's own bounds is not felt.)
  top: { flexDirection: "row", alignItems: "center", minHeight: shape.touch },
  atEnd: { marginStart: "auto" },
  about: { width: shape.touch, height: shape.touch, alignItems: "center", justifyContent: "center" },
  aboutMark: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  aboutLetter: { fontSize: 12, lineHeight: 14, fontWeight: "700", fontStyle: "italic" },
  aboutBox: { flexDirection: "row", borderWidth: 1, borderRadius: shape.field },
  aboutLines: { flex: 1, minWidth: 0, gap: 8, paddingVertical: 12, paddingStart: 14 },
  aboutClose: { width: shape.touch, height: shape.touch, alignItems: "center", justifyContent: "center" },
  cells: { flexDirection: "row", flexWrap: "wrap", columnGap: 16 },
});
