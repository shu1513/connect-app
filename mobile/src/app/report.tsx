import * as ImagePicker from "expo-image-picker";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import type { AppBlocked, AppConversation, AppIdChoice, AppReportForm, AppReportPicture, AppReportSent } from "../../../src/lib/app-door/types";
import { say } from "../../../src/lib/home/say";
import { ask, askWithFile, unreachable } from "@/lib/api";
import { afterReport, isConversation, messagePlace, messagesOn } from "@/lib/conversation-rules";
import { useWatch } from "@/lib/here";
import { useLanguage, useWords } from "@/lib/language";
import { useCallScreen, useOpening } from "@/lib/opening";
import { isStart } from "@/lib/opening-rules";
import { blockSent } from "@/lib/requests-fresh";
import { bytesOf, kindOfPicture, pictureForm } from "@/lib/hosting-rules";
import { formPictureOf, idChoiceOf, isBlocked, isReportForm, isReportPicture, isReportSent, pictureOf, pictureRefusal, pictureUploadOf, receiptOf, reportPlace } from "@/lib/room-rules";
import { IdChoice } from "@/ui/id-choice";
import { openWebsite } from "@/lib/website";
import { BackLink, Button, Card, Field, Loading, NotFound, Notice, Page, Problem, Title, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

/**
 * The report form (plans/45-phone-apps/09-the-call.md, decision 9): the website's form, with its
 * reasons and its rules, as a screen of the app. It is opened from a call (the screen after
 * "End call now" leads here), a request, a host's page, a message of a conversation, one of a host's videos
 * (plans/103-new-videos-as-posts.md) or one of her short text posts (plans/144-text-posts-by-hosts.md); who the
 * report is about is worked out on the server from that place.
 * Reporting a person also blocks them, as the form says; a report about a video or a text post blocks nobody, and its form does not say so.
 *
 * When that block did not go through cleanly, the thank-you comes with a receipt: the report's number
 * stays in the sentence, and a "Block" button blocks the person that report was about, or tries again
 * (plans/45-phone-apps/17b-messages-between-two-people.md, decision 14). It never makes a second report.
 *
 * One picture can be sent with the report (plans/203-after-a-bad-call.md, part C): the form has the website's
 * button "Add a picture (optional)", which opens the phone's pictures. The report is sent first and the picture
 * right after it, to the report's own number, so a picture that fails never loses the report. A picture that
 * cannot be used is said in red when it is chosen. The button is not there for the two reasons that take no
 * picture. A call's screen stays blacked out for screenshots, as before.
 *
 * The thank-you keeps "Add a picture on the website" (plans/62-stand-in-hosts.md, part 2, decision 17) while the
 * report has no picture: it opens the report's own page in the phone's browser, where one can still be added.
 *
 * A host who has now blocked or reported two of the people of her last calls also gets her ID choice on the
 * thank-you (plans/203, part B): the box "Who can ask me for a call".
 *
 * "Done" leads on from where the report was made (`afterReport`): after a report about a call to that
 * call's results, where it can still be rated (plans/45-phone-apps/10-after-a-call.md, decision 3a);
 * after one from a request or a host's page, Home; after one from a message, back to the conversation
 * if it can still be read, otherwise to Messages if the app has that place, otherwise Home.
 */
export default function ReportScreen() {
  const params = useLocalSearchParams<{ call?: string; booking?: string; profile?: string; message?: string; video?: string; textpost?: string; quote?: string }>();
  const from = reportPlace(params);
  // For a report about a message: its words as the conversation's screen showed them, so the form says which message
  // it is about (plans/61-walk-findings.md). Only shown; what is reported is the message the server finds by its place.
  // The same for a report about a host's text post (plans/144, part 4): her name and her words, as the website's form shows them.
  const quote = (from?.place === "message" || from?.place === "textpost") && typeof params.quote === "string" && params.quote.trim() !== "" ? params.quote : null;
  // A form of its own for each place: what was chosen and typed about one person is never sent about another.
  return <ReportForm key={from ? `${from.place}:${from.id}` : "nowhere"} from={from} quote={quote} />;
}

function ReportForm({ from, quote }: { from: ReturnType<typeof reportPlace>; quote: string | null }) {
  const colors = useColors();
  // The few lines this screen says itself, in the reader's language (the area "safety-app"; plans/171, part 4,
  // piece 4g); "Done" is the word of the hours calendar. Everything else on it is sent by the server.
  const own = useWords("safety-app");
  const { done: doneLabel } = useWords("hours-grid");
  const language = useLanguage();
  const { opening } = useOpening();
  const watch = useWatch();
  const [form, setForm] = useState<AppReportForm | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const [done, setDone] = useState<{ notice: string; receipt: AppReportSent["receipt"]; picture: AppReportSent["picture"]; idChoice: AppIdChoice | null } | null>(null);
  /** The picture chosen on the form: its bytes as the phone handed them over, what kind they are, and where the phone shows it from. */
  const [chosen, setChosen] = useState<{ bytes: Uint8Array; kind: string; uri: string } | null>(null);
  /** Why the picture just chosen cannot be sent, in the form's own sentence. */
  const [refused, setRefused] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  /** What saving her ID choice answered. */
  const [idSaid, setIdSaid] = useState<string | null>(null);
  /** The "Block" button of a receipt: what it answered, and whether it or "Done" is under way. */
  const [blocked, setBlocked] = useState<string | null>(null);
  const [after, setAfter] = useState<"block" | "done" | null>(null);
  const newest = useRef(0);
  const busy = useRef(false);
  const place = from?.place ?? null;
  const placeId = from?.id ?? null;
  // A report about a call is one of the call's own screens (plans/184): the form, and what was typed, stay.
  const askOpening = useCallScreen(place === "call");

  const load = useCallback(async () => {
    if (!place || !placeId) {
      setGone(true);
      return;
    }
    const mine = ++newest.current;
    const answer = await ask<AppReportForm>(`/api/app/report?${place}=${encodeURIComponent(placeId)}`);
    if (mine !== newest.current) return;
    if (answer.ok && isReportForm(answer.data)) {
      setForm(answer.data);
      setProblem(null);
      setGone(false);
    } else if (!answer.ok && answer.code === "not_found") {
      setGone(true);
    } else if (!answer.ok && answer.code !== "unreachable") {
      setForm(null);
      setProblem(answer.message);
      void askOpening();
    } else {
      setProblem(answer.ok ? unreachable() : answer.message);
    }
  }, [place, placeId, askOpening]);

  useFocusEffect(
    useCallback(() => {
      // The form is read once; what was typed is not lost by coming back to the screen.
      if (!form && !done) void load();
      return () => {
        newest.current++;
      };
    }, [load, form, done]),
  );

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));

  async function send() {
    if (busy.current || !place || !placeId) return;
    busy.current = true;
    setSending(true);
    setSaid(null);
    // A report also blocks. A list of requests kept on its screen from before must not show this person again
    // without a fresh reading, whatever becomes of the answer. (A report about a video or a text post blocks nobody:
    // Home is left as it is, and with it words she may have begun in her line there.)
    if (place !== "video" && place !== "textpost") blockSent();
    const answer = await ask<AppReportSent>("/api/app/report", { body: { place, id: placeId, reason: reason ?? "", text } });
    if (answer.ok && isReportSent(answer.data)) {
      let notice = answer.data.notice;
      let picture = pictureOf(answer.data);
      // The report is saved. The picture that was chosen goes right after it, to the report's own number; what
      // became of it stands after the thank-you. One that did not get through can still be added on the website.
      const upload = chosen ? pictureUploadOf(answer.data) : null;
      if (chosen && upload) {
        const sent = await askWithFile<AppReportPicture>(upload.to, pictureForm(chosen.bytes, chosen.kind));
        const became = sent.ok ? (isReportPicture(sent.data) ? sent.data : null) : null;
        notice = `${notice} ${became ? became.said : !sent.ok && sent.code !== "unreachable" ? sent.message : (upload.lost ?? unreachable())}`;
        if (became?.added) picture = null;
      }
      setDone({ notice, receipt: receiptOf(answer.data), picture, idChoice: idChoiceOf(answer.data.idChoice) });
    }
    // Not taken, in the form's own sentence; or not reached. What was typed stays.
    else setSaid(answer.ok ? unreachable() : answer.message);
    busy.current = false;
    setSending(false);
  }

  /** "Add a picture (optional)": one picture from the phone's own pictures, kept as it is until the report is sent. */
  async function choosePicture(rules: NonNullable<AppReportForm["picture"]>) {
    if (busy.current || choosing) return;
    setChoosing(true);
    setRefused(null);
    try {
      // The picture as the phone has it: not cut, not made smaller. (An iPhone's own kind of picture is handed over as a JPEG.)
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: false, quality: 1, base64: true, exif: false, preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible });
      if (!picked.canceled) {
        const asset = picked.assets[0];
        const bytes = asset?.base64 ? bytesOf(asset.base64) : null;
        const kind = bytes ? kindOfPicture(bytes) : null;
        const why = pictureRefusal(rules, kind, bytes?.length ?? 0);
        // One that cannot be used is let go, and said in red; the one chosen before it goes with it, as on the website.
        setRefused(why);
        setChosen(!why && bytes && kind && asset ? { bytes, kind, uri: asset.uri } : null);
      }
    } catch {
      // The phone could not hand a picture over: the one chosen before is let go too, so nothing is sent that the screen no longer shows.
      setChosen(null);
      setRefused(rules.wrongKind);
    }
    setChoosing(false);
  }

  if (gone) return <NotFound words={own.nothingToReport} onBack={back} />;
  /** The receipt's "Block": the server looks up afresh whose report that number is, and who it was about. */
  async function blockReported(reference: number) {
    if (busy.current) return;
    busy.current = true;
    setAfter("block");
    blockSent();
    const answer = await ask<AppBlocked>(`/api/app/report/saved/${reference}/block`, { body: {} });
    setBlocked(answer.ok ? (isBlocked(answer.data) ? answer.data.notice : unreachable()) : answer.message);
    busy.current = false;
    setAfter(null);
  }

  /** "Done": on from where the report was made. */
  async function leave() {
    if (busy.current || !place || !placeId) return;
    const found = place === "message" ? messagePlace(placeId) : null;
    if (!found) {
      const to = afterReport(place, { readable: false, messagesOn: false });
      if (to === "results") router.dismissTo({ pathname: "/results", params: { call: placeId } });
      else router.replace("/");
      return;
    }
    busy.current = true;
    setAfter("done");
    const still = watch();
    // Back to the conversation if it can still be read. The server is asked: it may have gone from the app meanwhile
    // (messages switched off for the apps, say). Not reached counts as readable: its screen then says so itself.
    const conversation = await ask<AppConversation>(`/api/app/conversations/${found.conversationId}`);
    const readable = conversation.ok ? isConversation(conversation.data) : conversation.code === "unreachable";
    let on = messagesOn(opening.kind === "ready" ? opening.start : null);
    // The server has just said that messages are off for the apps: the place "Messages" is not there, whatever the
    // opening question would add, and whether or not it can be asked.
    if (!conversation.ok && conversation.code === "switched_off") on = false;
    else if (!readable) {
      // Otherwise to Messages, if the app has that place right now: asked afresh.
      const start = await askOpening();
      if (start.ok && isStart(start.data)) on = messagesOn(start.data);
    }
    busy.current = false;
    setAfter(null);
    if (!still()) return;
    const to = afterReport("message", { readable, messagesOn: on });
    if (to === "conversation") router.dismissTo({ pathname: "/conversations/[id]", params: { id: found.conversationId } });
    else router.replace(to === "messages" ? "/messages" : "/");
  }

  if (done) {
    const receipt = done.receipt;
    const picture = done.picture;
    return (
      <Page>
        <Notice>{done.notice}</Notice>
        {picture ? <Button label={picture.button} kind="plain" disabled={after !== null} onPress={() => void openWebsite(picture.href)} /> : null}
        {idSaid ? <Notice>{idSaid}</Notice> : null}
        {done.idChoice ? (
          <IdChoice
            choice={done.idChoice}
            disabled={after !== null}
            onSaved={(words, on) => {
              setIdSaid(words);
              // Switched on, the box has done its work and goes, as on the website.
              if (on) setDone((now) => (now ? { ...now, idChoice: null } : now));
            }}
          />
        ) : null}
        {receipt ? (
          <>
            <Words soft>{receipt.words}</Words>
            {blocked ? <Notice>{blocked}</Notice> : null}
            <Button label={receipt.button} kind="danger" busy={after === "block"} disabled={after !== null} onPress={() => void blockReported(receipt.reference)} />
          </>
        ) : null}
        <Button label={doneLabel} kind={receipt ? "plain" : "main"} busy={after === "done"} disabled={after !== null} onPress={() => void leave()} />
        {receipt ? <Words soft>{form?.danger ?? ""}</Words> : null}
      </Page>
    );
  }
  if (!form) return problem ? <Problem words={problem} onRetry={() => void load()} onBack={back} /> : <Loading />;
  // The picture button: not for a report that takes none, and not while one of the two reasons that take none is chosen.
  const pictures = formPictureOf(form);
  const takes = pictures !== null && !(reason !== null && pictures.noReasons.includes(reason));

  return (
    <Page>
      <BackLink onBack={back} />
      <Title>{form.title}</Title>
      {quote ? <Words soft>{from?.place === "textpost" ? quote : say(own.theMessage, { quote }, language)}</Words> : null}
      {form.stopped ? <Notice>{form.stopped}</Notice> : null}
      {form.rules ? (
        <Words soft>
          {form.words} {form.rules.before}
          <Text accessibilityRole="link" onPress={() => void openWebsite("/rules")} style={{ color: colors.accent, textDecorationLine: "underline" }}>
            {form.rules.link}
          </Text>
          {form.rules.after}
        </Words>
      ) : (
        // Opened from a message: the form names no rules page until the apps have one of their own.
        <Words soft>{form.words}</Words>
      )}
      {problem ? <Notice>{problem}</Notice> : null}

      <Card>
        <Text style={[styles.label, { color: colors.text }]}>{form.what}</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel={form.choose}>
          {form.reasons.map((one) => {
            const chosen = reason === one.key;
            return (
              <Pressable key={one.key} accessibilityRole="radio" accessibilityState={{ selected: chosen, checked: chosen }} accessibilityLabel={one.label} onPress={() => {
                  setReason(one.key);
                  // "Choose a reason." has been answered.
                  setSaid(null);
                  // A reason that takes no picture lets the chosen one go: it is not sent after the reason is changed back.
                  if (pictures?.noReasons.includes(one.key)) {
                    setChosen(null);
                    setRefused(null);
                  }
                }} style={styles.row}>
                <View style={[styles.dot, { borderColor: chosen ? colors.accent : colors.edge }]}>{chosen ? <View style={[styles.dotIn, { backgroundColor: colors.accent }]} /> : null}</View>
                <Text style={[styles.words, { color: colors.text }]}>{one.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Field label={form.more} value={text} onChangeText={(value) => {
          setText(value);
          // What was said about the text before (too long, say) is not left standing over the corrected text.
          setSaid(null);
        }}
        maxLength={form.textMax} multiline numberOfLines={5} textAlignVertical="top" />
      {takes && pictures ? (
        <View style={styles.picture}>
          {chosen ? <Image source={{ uri: chosen.uri }} accessibilityIgnoresInvertColors style={[styles.small, { borderColor: colors.edge }]} /> : null}
          <View style={styles.pictureButton}>
            <Button label={chosen ? pictures.change : pictures.add} kind="plain" busy={choosing} disabled={sending} onPress={() => void choosePicture(pictures)} />
          </View>
        </View>
      ) : null}
      {takes && refused ? (
        <Text accessibilityRole="alert" style={[styles.refused, { color: colors.danger }]}>
          {refused}
        </Text>
      ) : null}
      {said ? <Notice>{said}</Notice> : null}
      <Button label={form.send} busy={sending} disabled={choosing} onPress={() => void send()} />
      <Words soft>{form.danger}</Words>
    </Page>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: type.body, fontWeight: "700", lineHeight: 22 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  dotIn: { width: 10, height: 10, borderRadius: 5 },
  words: { flex: 1, fontSize: type.body, lineHeight: 22 },
  picture: { flexDirection: "row", alignItems: "center", gap: 12 },
  pictureButton: { flex: 1 },
  small: { width: 56, height: 56, borderRadius: 8, borderWidth: 1 },
  refused: { fontSize: type.body, lineHeight: 22 },
});
