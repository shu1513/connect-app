import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppAbout, AppCall } from "../../../src/lib/app-door/types";
import { callsBeforeParts } from "../../../src/lib/home/host-requests-words";
import { notesWithSaid } from "../../../src/lib/home/person-words";
import { say } from "../../../src/lib/home/say";
import { photosTogether } from "../../../src/lib/home/we-talked";
import { dateOnly, lengthOf, localTime, timeOnly } from "@/lib/home-rules";
import { useDirection, useLanguage, useWords } from "@/lib/language";
import { foldSign } from "@/lib/turn-rules";
import { Accounts } from "@/requests/asker";
import { Photo } from "@/ui/photo";
import { type, useColors } from "@/ui/theme";
import { CustomerVideos } from "./customer-videos";
import { RowPress } from "./row-press";
import { AddNote, LatestNote, PersonLink, TwoPhotos, WeTalkedLines } from "./we-talked";

/**
 * What a host sees about the customer of a call she hosts (plans/38, and
 * plans/45-phone-apps/04-the-home-page.md, rules 1, 2 and 5): what they want to talk about, "ID
 * confirmed", "My member", how often the two have talked, and her own note, folded. It draws
 * what the server sent for this call and decides nothing; a call without it draws nothing here.
 *
 * From a server that knows plans/164-we-talked.md: "We talked 7 times · Since March" and "Last time Dec 2" in
 * place of "7 calls before" (with the customer's name where the two photos do not stand beside the call), and her
 * latest note. `box`: in the box of one call, which opens only on her press, that note stands open, and "Sam's
 * page" leads to the screen about the customer.
 *
 * In the language in effect (plans/171, part 3), each sentence from the area that wrote it first: "ID confirmed",
 * "My member", "First call with me" and "3 calls before, the last on …" are the words of "Requests for calls" (the
 * area "host-requests"), "My notes with Sam" the area "person"; "We talked 7 times", her latest note and "Sam's
 * page" say their own (./we-talked.tsx).
 */
export function AboutLines({ name, about, short = false, photoId = null, box = false, link = false, onPerson, callId }: { name: string; about: AppAbout; /** The call these lines stand beside: the box asks for the customer's newest videos by it. */ callId?: string; short?: boolean; photoId?: string | null; box?: boolean; /** "Sam's page" also where the note stays folded: the card of her next call. */ link?: boolean; onPerson?: (person: string) => void }) {
  const colors = useColors();
  // The sign before a line that folds points the way the reading goes on (lib/turn-rules.ts).
  const direction = useDirection();
  const said = useWords("host-requests");
  const person = useWords("person");
  const language = useLanguage();
  const [open, setOpen] = useState(false);
  const notesWith = notesWithSaid(person, name, language);
  if (about.latestNote !== undefined) {
    const first = about.callsBefore <= 0;
    const top = [about.idConfirmed ? said.idConfirmed : null, about.member ? said.myMember : null, first ? said.firstCall : null].filter(Boolean).join(" · ");
    return (
      <View style={styles.about}>
        {about.words ? (
          <Text style={[styles.small, { color: colors.text }]} numberOfLines={short ? 2 : undefined}>
            “{about.words}”
          </Text>
        ) : null}
        {top ? <Text style={[styles.small, { color: colors.soft }]}>{top}</Text> : null}
        {first ? null : <WeTalkedLines talked={{ times: about.callsBefore, firstAt: about.firstCallAt ?? null, lastAt: about.lastCallAt }} name={photosTogether(about.callsBefore, about.ownPhotoId, photoId) ? null : name} />}
        {about.latestNote ? <LatestNote title={notesWith} note={about.latestNote} open={box} /> : null}
        {box && !about.latestNote && about.person ? <AddNote person={about.person} onPerson={onPerson} /> : null}
        {(box || link) && about.person ? <PersonLink person={about.person} name={name} onPerson={onPerson} /> : null}
        {/* His newest videos (plans/166, part 2): in the box of one call, which opens only on her press. */}
        {box && callId ? <CustomerVideos call={callId} /> : null}
      </View>
    );
  }
  // From a server of before plans/164: "3 calls before, the last on Nov 16, 2026", one sentence with the day written on the phone's own clock wherever the language puts it.
  const before = about.callsBefore <= 0 ? said.firstCall : callsBeforeParts(said, about.callsBefore, about.lastCallAt, language).map((part) => (typeof part === "string" ? part : "time" in part ? dateOnly(part.time) : part.bold)).join("").trimEnd();
  const facts = [about.idConfirmed ? said.idConfirmed : null, about.member ? said.myMember : null, before].filter(Boolean).join(" · ");
  return (
    <View style={styles.about}>
      {about.words ? (
        // In a list, two lines of it; on the card of the next call, all of it.
        <Text style={[styles.small, { color: colors.text }]} numberOfLines={short ? 2 : undefined}>
          “{about.words}”
        </Text>
      ) : null}
      <Text style={[styles.small, { color: colors.soft }]}>{facts}</Text>
      {about.note ? (
        // Folded: a list is on show for a long time, and a host may be showing her screen to someone.
        <View style={[styles.note, { borderColor: colors.edge }]}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={notesWith} onPress={() => setOpen(!open)} style={styles.noteHead}>
            <Text style={[styles.small, styles.bold, { color: colors.text }]}>
              {foldSign(open, direction)} {notesWith}
            </Text>
          </Pressable>
          {open ? (
            <View style={styles.noteBody}>
              <Text style={[styles.small, { color: colors.text }]}>{about.note}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/**
 * One call as a list shows it. `withTimeOnly`: under a day's heading only the time is written.
 * `plain`: without what a host is told about the customer (on the card of the next call that is
 * shown once, above). `alone`: not in a list, so without the line that parts it from the row before.
 * `onOpen`: a press anywhere on the row leads to the call (its own page: paying, cancelling, the room) or, once it
 * is over, to its results; a small grey "›" at the end says so (`RowPress`). `box`: the row is all of a box about this one
 * call; `onPerson`: what leads from there to the screen about its customer.
 *
 * Its own words are said in the language in effect (plans/171, piece 2d: the areas "home-calendar" and "home"), in
 * the calendar's list and box and in the Calls place alike. What the call earned its host is the server's own
 * sentence, sent whole in her language (piece 3s). The lines about the customer are said in the language in
 * effect too (`AboutLines`).
 */
export function CallRow({ call, withTimeOnly = false, plain = false, alone = false, box = false, onPerson, status = null, onOpen }: { call: AppCall; withTimeOnly?: boolean; plain?: boolean; alone?: boolean; box?: boolean; onPerson?: (person: string) => void; /** The list's own word for how a past call stands ("Finished", "Cancelled"): said in the place of "Finished", so a row has one state word. */ status?: string | null; onOpen?: () => void }) {
  const colors = useColors();
  const language = useLanguage();
  const words = useWords("home-calendar");
  const home = useWords("home");
  const host = useWords("host-calendar");
  const facts = [lengthOf(call, home, language), call.payment, (call.sayHosting ?? call.hosting) ? home.hosting : null, call.open && !call.finished ? words.openNow : null, status ?? (call.finished ? words.finished : null)].filter(Boolean).join(" · ");
  return (
    <RowPress onPress={onOpen} label={say(call.finished ? words.detailsOfCall : words.openCall, { name: call.name }, language)} style={[styles.row, { borderTopColor: colors.line }, alone ? styles.alone : null]}>
      {/* The two photos side by side, for a host and a customer who have talked before (plans/164, rule 3). */}
      {call.about?.ownPhotoId && call.photoId && photosTogether(call.about.callsBefore, call.about.ownPhotoId, call.photoId) ? <TwoPhotos ownPhotoId={call.about.ownPhotoId} photoId={call.photoId} name={call.name} small /> : <Photo photoId={call.photoId} name={call.name} small />}
      <View style={styles.rowWords}>
        <Text style={[styles.rowTitle, { color: colors.text }]}>
          {withTimeOnly ? timeOnly(call.startsAt) : localTime(call.startsAt)} · {call.name}
        </Text>
        {/* The customer's connected accounts, for a call she hosts that is not over (plans/132): under the name, as beside a request, wherever the photo is. */}
        <Accounts accounts={call.accounts} />
        <Text style={[styles.small, { color: colors.soft }]}>{facts}</Text>
        {/* What a call earned is said to its host alone: the server's own sentence, "You earned $38.04", whole (plans/171, piece 3s). A server from before sends only the amount: "You earned $5.00 so far" is then said from the app's own words while more may still be charged, and the amount alone once it is settled. */}
        {call.earned ? <Text style={[styles.small, styles.bold, { color: colors.text }]}>{call.earned.line ?? (call.earned.soFar ? say(host.earnedSoFar, { amount: call.earned.text }, language) : call.earned.text)}</Text> : null}
        {call.about && (!plain || (box && call.about.latestNote !== undefined)) ? <AboutLines key={call.id} name={call.name} about={call.about} photoId={call.photoId} short box={box} onPerson={onPerson} callId={call.id} /> : null}
      </View>
    </RowPress>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12, paddingVertical: 12, borderTopWidth: 1, alignItems: "flex-start" },
  alone: { borderTopWidth: 0, paddingTop: 4 },
  rowWords: { flex: 1, gap: 2 },
  rowTitle: { fontSize: type.body, fontWeight: "700", lineHeight: 22 },
  small: { fontSize: type.small, lineHeight: 20 },
  bold: { fontWeight: "700" },
  about: { gap: 2, marginTop: 4 },
  note: { borderWidth: 1, borderRadius: 8, marginTop: 6 },
  noteHead: { minHeight: 44, justifyContent: "center", paddingHorizontal: 12 },
  noteBody: { paddingHorizontal: 12, paddingBottom: 12, gap: 6 },
});
