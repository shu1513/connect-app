import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppAbout, AppCall } from "../../../src/lib/app-door/types";
import { NOTE_PAGE_WORDS } from "../../../src/lib/home/note-page";
import { say } from "../../../src/lib/home/say";
import { ENGLISH } from "../../../src/lib/home/languages";
import { photosTogether, WE_TALKED_WORDS } from "../../../src/lib/home/we-talked";
import { callsBeforeWords, dateOnly, lengthOf, localTime, timeOnly } from "@/lib/home-rules";
import { useLanguage, useWords } from "@/lib/language";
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
 * plans/171, part 3: a host's screen, moved later: "ID confirmed", "My member" and "First call with me" wait for
 * piece 3o's words (the list of requests says them too); "We talked 7 times", her notes and "Sam's page" for piece 3t.
 */
export function AboutLines({ name, about, short = false, photoId = null, box = false, link = false, onPerson, callId }: { name: string; about: AppAbout; /** The call these lines stand beside: the box asks for the customer's newest videos by it. */ callId?: string; short?: boolean; photoId?: string | null; box?: boolean; /** "Sam's page" also where the note stays folded: the card of her next call. */ link?: boolean; onPerson?: (person: string) => void }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  if (about.latestNote !== undefined) {
    const first = about.callsBefore <= 0;
    const top = [about.idConfirmed ? "ID confirmed" : null, about.member ? "My member" : null, first ? "First call with me" : null].filter(Boolean).join(" · ");
    return (
      <View style={styles.about}>
        {about.words ? (
          <Text style={[styles.small, { color: colors.text }]} numberOfLines={short ? 2 : undefined}>
            “{about.words}”
          </Text>
        ) : null}
        {top ? <Text style={[styles.small, { color: colors.soft }]}>{top}</Text> : null}
        {/* plans/171, part 3: a host's screen, moved later. */}
        {first ? null : <WeTalkedLines talked={{ times: about.callsBefore, firstAt: about.firstCallAt ?? null, lastAt: about.lastCallAt }} name={photosTogether(about.callsBefore, about.ownPhotoId, photoId) ? null : name} said={WE_TALKED_WORDS} language={ENGLISH} />}
        {about.latestNote ? <LatestNote title={NOTE_PAGE_WORDS.about(name)} note={about.latestNote} open={box} /> : null}
        {box && !about.latestNote && about.person ? <AddNote person={about.person} onPerson={onPerson} /> : null}
        {(box || link) && about.person ? <PersonLink person={about.person} name={name} onPerson={onPerson} /> : null}
        {/* His newest videos (plans/166, part 2): in the box of one call, which opens only on her press. */}
        {box && callId ? <CustomerVideos call={callId} /> : null}
      </View>
    );
  }
  const facts = [about.idConfirmed ? "ID confirmed" : null, about.member ? "My member" : null, `${callsBeforeWords(about.callsBefore)}${about.callsBefore > 0 && about.lastCallAt ? ` ${dateOnly(about.lastCallAt)}` : ""}`].filter(Boolean).join(" · ");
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
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`My notes with ${name}`} onPress={() => setOpen(!open)} style={styles.noteHead}>
            <Text style={[styles.small, styles.bold, { color: colors.text }]}>
              {open ? "▾" : "▸"} My notes with {name}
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
 * sentence, sent whole in her language (piece 3s). The lines about the customer stay English: other pieces of
 * part 3 move them (`AboutLines`).
 */
export function CallRow({ call, withTimeOnly = false, plain = false, alone = false, box = false, onPerson, status = null, onOpen }: { call: AppCall; withTimeOnly?: boolean; plain?: boolean; alone?: boolean; box?: boolean; onPerson?: (person: string) => void; /** The list's own word for how a past call stands ("Finished", "Cancelled"): said in the place of "Finished", so a row has one state word. */ status?: string | null; onOpen?: () => void }) {
  const colors = useColors();
  const language = useLanguage();
  const words = useWords("home-calendar");
  const home = useWords("home");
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
        {/* What a call earned is said to its host alone: the server's own sentence, "You earned $38.04", whole (plans/171, piece 3s). A server from before sends only the amount, and the amount is then all this line shows. */}
        {call.earned ? <Text style={[styles.small, styles.bold, { color: colors.text }]}>{call.earned.line ?? call.earned.text}</Text> : null}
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
