import * as Crypto from "expo-crypto";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import { AppState, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { askAt } from "@/ui/ask-box";
import { SafeAreaView } from "react-native-safe-area-context";
import type { AppConversation, AppConversationCount, AppMessageSent } from "../../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import type { Answer } from "@/lib/api-rules";
import { sameId } from "@/lib/book-rules";
import { afterSend, beginSend, boxLook, isConversation, isConversationCount, messagePlaceText, messagesTotal, NO_DRAFT, shownToReport, Turns, type Draft, typed } from "@/lib/conversation-rules";
import { useWatch } from "@/lib/here";
import { localTime } from "@/lib/home-rules";
import { takeMessagesCount } from "@/lib/messages-count";
import { useOpening } from "@/lib/opening";
import { askForNotices } from "@/lib/phone-notices";
import { blockSent } from "@/lib/requests-fresh";
import { MoreMenu } from "@/results/more-menu";
import { BackLink, Button, Heading, Loading, Notice, Page, Problem, TextLink, Words } from "@/ui/pieces";
import { shape, type, useColors } from "@/ui/theme";

/**
 * One conversation between a host and a customer
 * (plans/45-phone-apps/17b-messages-between-two-people.md): the messages, the box to write in,
 * "Report" beside each message of the other person, the customer's switch for this host, "Block",
 * and the way to book the host. No rule lives here: who may write, every sentence, and which
 * buttons there are come from the server with each answer.
 *
 * What the app decides by itself is in lib/conversation-rules.ts, and only this:
 *   - it asks again a few seconds after the last answer came, one question at a time, and only
 *     while this screen and the app are in front;
 *   - a press (Send, the switch, Block) has its own answer, which no reading can replace;
 *   - a message carries a once-only key from the phone's safe random numbers, kept until the server
 *     has confirmed that very key or the words are changed, so pressing Send again after an answer
 *     that never came can never make a second message;
 *   - it tells the server what it has shown only once that stands on a screen that is in front.
 *
 * Nothing of a conversation is written to the phone's storage: not a message, not what was typed.
 * It is all gone when the screen is. A web address or a phone number in a message is plain text.
 */
export default function ConversationScreen() {
  const { id: given } = useLocalSearchParams<{ id?: string | string[] }>();
  // The id as the server writes it. Anything that is no id leads to "not found".
  const id = sameId(given);
  // A screen of its own for each conversation: nothing typed in one is ever sent in another.
  return <Conversation key={id} id={id} />;
}

/** Asked again this long after the last answer, when the server has not said how long. */
const REFRESH_SECONDS = 5;

function Conversation({ id }: { id: string }) {
  const colors = useColors();
  const { opening, refresh: askOpening } = useOpening();
  const me = opening.kind === "ready" ? (opening.start.me?.id ?? null) : null;
  const watch = useWatch();
  const [page, setPage] = useState<AppConversation | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [gone, setGone] = useState(id === "");
  /** The server could not be asked again: what is on the screen may be old. */
  const [old, setOld] = useState(false);
  /** What a press answered, or why it could not be made. */
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState<"mute" | "block" | null>(null);
  const [draft, setDraft] = useState<Draft>(NO_DRAFT);
  /** The draft as it stands right now, for steps that go on after a wait. */
  const draftNow = useRef<Draft>(NO_DRAFT);
  const [turns] = useState(() => new Turns());
  /** This screen is the one in front. */
  const inFront = useRef(false);
  /** This screen is still there (it goes when the person leaves, and when somebody else signs in). */
  const there = useRef(true);
  /** The message number "Show earlier messages" asked for; null for the latest stretch. */
  const from = useRef<number | null>(null);
  /** Up to which message this screen has told the server "shown". */
  const reported = useRef(0);
  /** A first message was sent while another screen stood over this one: the question about notifications waits until this one is in front again. */
  const askOnReturn = useRef(false);
  /** How many readings have ended with an answer the screen could go on from: the next one is asked a few seconds after each. */
  const [round, setRound] = useState(0);
  /** The box's words as the server last sent them: the button of a try in doubt keeps its label after the conversation has closed. */
  const [lastBox, setLastBox] = useState<AppConversation["box"]>(null);
  // Keeping the newest message in sight: where the messages end on the page, and how tall the window on them is.
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const endY = useRef(0);
  const windowHeight = useRef(0);
  /** Stay at the newest message when the page grows. Given up when the person moves the page themselves. */
  const stick = useRef(true);
  const path = `/api/app/conversations/${id}`;

  useEffect(() => {
    there.current = true;
    return () => {
      there.current = false;
    };
  }, []);

  const put = useCallback((next: Draft) => {
    draftNow.current = next;
    setDraft(next);
  }, []);

  /** Brings the newest message to the foot of the window, while the person has not moved the page themselves. */
  const place = useCallback(() => {
    if (!stick.current || windowHeight.current === 0) return;
    scroll.current?.scrollTo({ y: Math.max(0, endY.current - windowHeight.current), animated: false });
  }, []);

  /**
   * Puts an answer that should be the conversation on the screen.
   *   "page"   it was the conversation;
   *   "no"     the door said no (nobody signed in, this copy too old, messages off for the apps, not found):
   *            the messages, the buttons and what was typed are taken off the screen at once;
   *   "other"  not reached, or refused in a sentence: the caller says so, and the screen stays.
   */
  const settle = useCallback(
    (answer: Answer<AppConversation>): "page" | "no" | "other" => {
      if (answer.ok && isConversation(answer.data) && answer.data.id === id) {
        if (answer.data.box) setLastBox(answer.data.box);
        setPage(answer.data);
        setProblem(null);
        setGone(false);
        setOld(false);
        if (answer.data.notice) setSaid(answer.data.notice);
        return "page";
      }
      if (!answer.ok && answer.code !== "unreachable" && answer.code !== "not_valid") {
        setPage(null);
        put(NO_DRAFT);
        setSaid(null);
        setOld(false);
        if (answer.code === "not_found") {
          setGone(true);
        } else {
          setGone(false);
          setProblem(answer.message);
          // The opening question says where this person belongs now.
          void askOpening();
        }
        return "no";
      }
      return "other";
    },
    [id, askOpening, put],
  );

  /** One reading. None begins while another reading or a press is under way; the next is asked a few seconds after this one ended. */
  const read = useCallback(async () => {
    if (!id) return;
    const mark = turns.beginReading();
    if (mark === null) return;
    const answer = await ask<AppConversation>(`${path}${from.current ? `?from=${from.current}` : ""}`);
    // Thrown away: a press began, the screen was left, or the app went to the back, since it was asked.
    if (!turns.endReading(mark)) return;
    const took = settle(answer);
    if (took === "no") return;
    if (took === "other") {
      // Not reached: what is on the screen stays, with one quiet line saying it may be old.
      if (answer.ok || answer.code === "unreachable") setOld(true);
      setProblem(answer.ok ? unreachable() : answer.message);
    }
    setRound((count) => count + 1);
  }, [id, path, settle, turns]);

  /** A reading the person asked for, or that must show how things now stand: one that is on its way no longer counts. */
  const readNow = useCallback(() => {
    turns.leave();
    void read();
  }, [read, turns]);

  // While this screen is in front: now, a few seconds after each answer, and at once on coming back to the app.
  // A locked phone, another app in front, another screen over this one: no asking.
  useFocusEffect(
    useCallback(() => {
      inFront.current = true;
      if (askOnReturn.current && me) {
        askOnReturn.current = false;
        void askForNotices("writer", me);
      }
      void read();
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") void read();
        // The app went to the back: an answer still on its way is thrown away.
        else turns.leave();
      });
      return () => {
        inFront.current = false;
        listener.remove();
        turns.leave();
      };
    }, [read, turns, me]),
  );
  // The next question: a few seconds after the last one ended, with an answer or with none. (Not after the door
  // said no: then nothing is asked again.)
  const refreshSeconds = page?.refreshSeconds ?? REFRESH_SECONDS;
  useFocusEffect(
    useCallback(() => {
      if (round === 0) return undefined;
      const timer = setTimeout(() => (AppState.currentState === "active" ? void read() : undefined), refreshSeconds * 1000);
      return () => clearTimeout(timer);
    }, [round, read, refreshSeconds]),
  );

  // "Shown": told to the server once the stretch it allowed stands on this screen, in front, in an app in front.
  const shown = page?.shown ?? null;
  useEffect(() => {
    const stretch = shownToReport(shown, { screen: inFront.current, app: AppState.currentState === "active" }, reported.current);
    if (!stretch) return;
    const before = reported.current;
    reported.current = stretch.to;
    void ask<AppConversationCount>(`${path}/shown`, { body: stretch }).then((answer) => {
      if (!there.current) return;
      // The server answers with the number for the place "Messages" as it now stands.
      if (answer.ok && isConversationCount(answer.data)) {
        takeMessagesCount(messagesTotal(answer.data));
        return;
      }
      // Not told after all: the next reading brings the stretch again, and it is reported then.
      if (reported.current === stretch.to) reported.current = before;
      // The door itself said no (signed out, this copy too old, messages off for the apps, not found): this person
      // may no longer read the conversation. It is taken off the screen at once, as after a refused reading, and a
      // reading still on its way no longer counts.
      if (!answer.ok && answer.code !== "unreachable" && answer.code !== "not_valid") {
        turns.leave();
        settle(answer as Answer<AppConversation>);
      }
    });
  }, [shown, path, settle, turns]);

  /** "Send". One send at a time; the key is made here, from the phone's safe random numbers. */
  async function send() {
    const begun = beginSend(draftNow.current, () => Crypto.randomUUID());
    if (!begun || !turns.beginPress()) return;
    put(begun.draft);
    setSaid(null);
    const answer = await ask<AppMessageSent>(`${path}/send`, { body: { text: begun.send.words, key: begun.send.key } });
    const after = afterSend(draftNow.current, begun.send, answer);
    turns.endPress();
    if (!there.current) return;
    if (after.outcome === "gone") {
      // The door said no: the screen is taken away, and nothing is said about sent or not sent.
      settle(answer as Answer<AppConversation>);
      return;
    }
    put(after.draft);
    if (after.outcome === "sent") {
      // Back to the latest stretch, with the newest message in sight.
      from.current = null;
      stick.current = true;
      // The one more moment at which the app asks about notifications: after a first message, if it never asked.
      // Not over another screen (the report form, say): then it waits until this one is in front again.
      if (me && inFront.current) void askForNotices("writer", me);
      else if (me) askOnReturn.current = true;
    }
    // Whatever came back: the conversation is read afresh, so the screen shows how it now stands. (When another
    // screen stands over this one, coming back reads it.)
    if (inFront.current) void read();
  }

  /** The customer's switch, and Block: each waits for its own answer, which is the conversation as it now stands. */
  async function press(step: "mute" | "block", body: unknown) {
    if (!turns.beginPress()) return;
    setBusy(step);
    setSaid(null);
    // A list of requests kept on its screen from before must not show this person again without a fresh reading.
    if (step === "block") blockSent();
    const answer = await ask<AppConversation>(`${path}/${step}`, { body });
    turns.endPress();
    if (!there.current) return;
    setBusy(null);
    if (settle(answer) === "other") setSaid(answer.ok ? unreachable() : answer.message);
    if (inFront.current) void read();
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  if (gone) {
    // plans/171, part 4 (piece 4e): the line under "Not found" is this screen's own and is still English. Once it is
    // moved, the three lines are drawn by `<NotFound words={…} onBack={back} />` (src/ui/pieces.tsx), in the reader's language.
    return (
      <Page title="Not found">
        <Words soft>There is no conversation here, or it is not yours.</Words>
        <Button label="Back" kind="plain" onPress={back} />
      </Page>
    );
  }
  if (!page) {
    return problem ? (
      <Page>
        <BackLink onBack={back} />
        <Problem words={problem} onRetry={() => void readNow()} />
      </Page>
    ) : (
      <Loading />
    );
  }

  const box = page.box ?? lastBox;
  const look = boxLook(draft, page.box !== null);
  const pressing = draft.sending || busy !== null;
  const { mute, block, book, earlier } = page;
  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.page }]} edges={["top", "left", "right", "bottom"]}>
      <KeyboardAvoidingView style={styles.fill} behavior="padding">
        <View style={styles.head}>
          <BackLink onBack={back} />
          <View style={styles.titleRow}>
            <View style={styles.titleName}>
              <Heading>{page.name}</Heading>
            </View>
            {/* "Stop messages" and "Block" behind three dots beside the name, as after a call (the founder, 21 December 2026: less to read). */}
            {mute || block ? (
              <MoreMenu
                label="More"
                entries={[
                  // The press sends the position the server named, never "the other one": sent twice, it ends in the same place.
                  ...(mute ? [{ label: mute.button, onPress: () => (pressing ? undefined : void press("mute", { on: mute.set })) }] : []),
                  ...(block
                    ? [
                        {
                          label: block.label,
                          onPress: () => {
                            if (pressing) return;
                            // Blocking ends what is between the two: it is asked once more, in the server's words. A "yes" only
                            // counts while this conversation is still the screen in front.
                            const still = watch();
                            askAt(block.label, block.sure, [
                              { text: block.no, style: "cancel" },
                              {
                                text: block.yes,
                                style: "destructive",
                                onPress: () => {
                                  if (still()) void press("block", {});
                                },
                              },
                            ]);
                          },
                        },
                      ]
                    : []),
                ]}
              />
            ) : null}
          </View>
          {old ? <Text style={[styles.small, { color: colors.soft }]}>{page.offline.old}</Text> : null}
        </View>
        <ScrollView
          ref={scroll}
          contentContainerStyle={styles.page}
          keyboardShouldPersistTaps="handled"
          onLayout={(event) => {
            windowHeight.current = event.nativeEvent.layout.height;
            place();
          }}
          onScrollBeginDrag={() => {
            stick.current = false;
          }}
        >
          {earlier ? (
            <TextLink
              label={earlier.label}
              onPress={() => {
                from.current = earlier.from;
                stick.current = false;
                scroll.current?.scrollTo({ y: 0, animated: false });
                readNow();
              }}
            />
          ) : null}
          {page.none ? <Words soft>{page.none}</Words> : null}
          {page.messages.map((message) => (
            <View key={message.number} style={[styles.message, message.mine ? styles.mine : styles.theirs, { backgroundColor: colors.surface, borderColor: colors.line }]}>
              <View style={styles.messageHead}>
                <Text style={[styles.small, styles.messageWho, { color: colors.soft }]}>
                  <Text style={styles.bold}>{message.mine ? page.you : page.name}</Text> · {localTime(message.at)}
                </Text>
                {/* A report is made from one message of the other person. Who it is about is worked out on the server, from the message. */}
                {message.mine ? null : (
                  <Pressable accessibilityRole="link" accessibilityLabel={`${page.report} this message`} hitSlop={8} onPress={() => router.push({ pathname: "/report", params: { message: messagePlaceText(page.id, message.number), quote: message.words.slice(0, 300) } })} style={styles.report}>
                    <Text style={[styles.small, styles.reportWords, { color: colors.accent }]}>{page.report}</Text>
                  </Pressable>
                )}
              </View>
              {/* The words as they were written, as plain text that can be selected and copied: nothing in them is turned into a link. */}
              <Text selectable dataDetectorType="none" style={[styles.words, { color: colors.text }]}>
                {message.words}
              </Text>
            </View>
          ))}
          {page.latest ? (
            <TextLink
              label={page.latest}
              onPress={() => {
                from.current = null;
                stick.current = true;
                readNow();
              }}
            />
          ) : null}
          {/* Where the messages end. Everything under this line is one small move of the page away. */}
          <View
            onLayout={(event) => {
              endY.current = event.nativeEvent.layout.y;
              place();
            }}
          />
          {said ? <Notice>{said}</Notice> : null}
          {page.closed ? <Notice>{page.closed}</Notice> : null}
          {/* The ordinary way to book her: it opens her page in the app, and promises no more than that. */}
          {book ? <Button label={book.label} kind="plain" onPress={() => router.push({ pathname: "/h/[handle]", params: { handle: book.handle } })} /> : null}
        </ScrollView>

        {/* The box. Always here while this person may write; after that only while it still holds something. */}
        {look.shown ? (
          <View style={[styles.box, { borderTopColor: colors.line }]}>
            {look.kept ? <Text style={[styles.label, { color: colors.text }]}>{page.offline.kept}</Text> : page.box ? <Text style={[styles.label, { color: colors.text }]}>{page.box.label}</Text> : null}
            {page.box ? (
              <TextInput
                accessibilityLabel={page.box.label}
                multiline
                value={draft.words}
                onChangeText={(words) => put(typed(draftNow.current, words))}
                onFocus={() => {
                  // The keyboard takes room: the newest message is brought back into sight above it.
                  stick.current = true;
                }}
                editable={look.canType}
                // The server counts the length and decides; the box only stops typing at about that length.
                maxLength={page.box.max}
                textAlignVertical="top"
                placeholderTextColor={colors.soft}
                style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.edge, color: colors.text }]}
              />
            ) : (
              // The conversation has closed: the words stay as they are, to be read and copied.
              <Text selectable dataDetectorType="none" style={[styles.input, styles.kept, { backgroundColor: colors.surface, borderColor: colors.line, color: colors.text }]}>
                {draft.words}
              </Text>
            )}
            {look.notConfirmed ? <Notice>{page.offline.notConfirmed}</Notice> : null}
            {draft.refused ? <Notice>{draft.refused}</Notice> : null}
            {look.button && box ? <Button label={draft.sending ? box.sending : box.send} busy={draft.sending} disabled={pressing || draft.words === ""} onPress={() => void send()} /> : null}
            {page.box?.line ? <Text style={[styles.small, { color: colors.soft }]}>{page.box.line}</Text> : null}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { paddingHorizontal: shape.gap, paddingTop: 4, paddingBottom: 8, gap: 4 },
  page: { padding: shape.gap, gap: 12, paddingBottom: 32 },
  message: { borderWidth: 1, borderRadius: shape.field, paddingHorizontal: 12, paddingBottom: 12, gap: 2 },
  mine: { marginLeft: 32 },
  theirs: { marginRight: 32 },
  messageHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: shape.touch },
  messageWho: { flex: 1 },
  report: { minHeight: shape.touch, minWidth: shape.touch, justifyContent: "center", alignItems: "flex-end" },
  reportWords: { textDecorationLine: "underline", fontWeight: "600" },
  words: { fontSize: type.body, lineHeight: 24 },
  small: { fontSize: type.small, lineHeight: 20 },
  bold: { fontWeight: "700" },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  titleName: { flex: 1, minWidth: 0 },
  box: { borderTopWidth: 1, paddingHorizontal: shape.gap, paddingTop: 10, paddingBottom: 10, gap: 8 },
  label: { fontSize: type.body, fontWeight: "600" },
  input: { minHeight: 72, maxHeight: 160, borderWidth: 1, borderRadius: shape.field, paddingVertical: 10, paddingHorizontal: 14, fontSize: type.body },
  kept: { lineHeight: 24 },
});
