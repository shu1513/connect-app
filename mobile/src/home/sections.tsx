import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppHome, AppSuggestedHost } from "../../../src/lib/app-door/types";
import { cardLanguages } from "../../../src/lib/home/host-card-words";
import { say } from "../../../src/lib/home/say";
import { sentenceParts } from "../../../src/lib/home/sentence-parts";
import { hideSaid, showMoreSaid } from "../../../src/lib/home/suggested-words";
import { ask } from "@/lib/api";
import type { Answer } from "@/lib/api-rules";
import { requestGroupsOf } from "@/lib/book-rules";
import { dateOnly, localTime, memberTimeRow, memberTimeTitle, ratingWords } from "@/lib/home-rules";
import { useDirection, useLanguage, useWords } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { seeAllWords } from "@/lib/people-rules";
import { foldSign } from "@/lib/turn-rules";
import { RequestGroup, useRequestList } from "@/requests/list";
import { Button, Card, Heading, Notice, TextLink, usePageView, Words } from "@/ui/pieces";
import { Photo } from "@/ui/photo";
import { type, useColors } from "@/ui/theme";
import { AvailableNow, WeekBars } from "@/ui/week-bars";

/**
 * "Requests for me" (plans/38, and plans/69-home-page-in-order.md, decision 1): the requests other people sent to
 * this person as a host, the first few times asked for, newest first as the server sends them. Each request has
 * "Accept", "Decline" and "Propose another time" right here (plans/143-home-rows-say-what-they-are.md, rule B): the
 * very pieces of her list of requests (`requests/list.tsx`), with their questions and their refusals. A request for
 * a call right now has none of the three: it is answered on "Available now", and its row leads there.
 *
 * The rows are the ones the home's own answer holds. After an answer the home is read again (`onChanged`) and the
 * box shows what comes back: an accepted request is gone, its call is under "Upcoming calls". Until then, and if
 * that reading does not come, what was answered offers nothing more.
 *
 * No sentence that counts the requests, and no button "Answer requests": with more times than are shown, the
 * server's small link ("See all 8 requests") opens the whole list. The link is also there right after she proposed
 * other times for her last request, under the sentence that says so: the box itself is gone by then.
 */
export function RequestsForYou({ toAnswer, onChanged, onSent }: { toAnswer: AppHome["toAnswer"]; onChanged: () => Promise<unknown> | void; /** Told the sentence that came back from the screen of "Propose another time" (null once it is gone): it stands at the top, and that screen may have been opened from the calendar far below. */ onSent?: (words: string | null) => void }) {
  const colors = useColors();
  // The box's heading is the app's own to say (the area "home-host"; plans/171, part 3, piece 3r).
  const hostSaid = useWords("home-host");
  const { opening, refresh: askOpening } = useOpening();
  const availableNowOn = opening.kind === "ready" && opening.start.switches.availableNow;
  // (A server from before plans/143 sends no groups: no box is drawn.)
  const groups = requestGroupsOf(toAnswer.groups) ?? [];
  const requests = useRequestList(askOpening, { groups, reload: onChanged });
  const { said, quiet, hear } = requests;
  // What the server said about the last answer is said once: gone when the home screen is left. Back from the screen
  // of "Propose another time" (plans/156), what was said there is said here.
  useFocusEffect(
    useCallback(() => {
      hear();
      return quiet;
    }, [hear, quiet]),
  );
  const sentWords = requests.saidSent ? said : null;
  useEffect(() => onSent?.(sentWords), [sentWords, onSent]);
  // Said over the box, and also when the box is gone with the last request.
  const words = said;
  const all = typeof toAnswer.all === "string" && toAnswer.all !== "" ? <TextLink label={toAnswer.all} onPress={() => router.push("/requests")} /> : null;
  // The box is gone with the last request. When that answer was other times she proposed, the link stays under the
  // sentence: "Times I proposed", where a proposal is taken back, is on the Requests screen alone.
  if (groups.length === 0) return words ? <>
    <Notice>{words}</Notice>
    {requests.saidSent ? all : null}
  </> : null;
  return (
    <>
      {words ? <Notice>{words}</Notice> : null}
      <View style={[styles.waiting, { backgroundColor: colors.notice, borderColor: colors.noticeLine }]}>
        <Heading>{hostSaid.requests}</Heading>
        {groups.map((group) => (
          <View key={group.startsAt} style={[styles.line, { borderTopColor: colors.noticeLine }]}>
            <RequestGroup group={group} requests={requests} availableNowOn={availableNowOn} frame={false} />
          </View>
        ))}
        {all}
      </View>
    </>
  );
}

/**
 * "My member time" (plans/69, choice X): one row for each host this person has a month with that still has time in
 * it, drawn as a row of "Upcoming calls" (the founder, 23 December 2026): her small picture, her name, the time left
 * and "Book". "Book" leads to her page, and is there only where the server says the app may book from that month.
 * The time itself ("45 minutes") is green and bold, as on the website. A server from before the pictures sends no
 * photo, and none is drawn.
 *
 * Every sentence of the box is the server's, whole, in the reader's language (plans/171, part 4, piece 4c): the
 * heading, each row's line in parts (the time in bold, the day the month ends for the phone to write) and the word
 * "Book". A server from before that sends none of them: the box is then drawn as it was before, in English, from
 * the fields such a server sends (`memberTimeTitle`, `memberTimeRow`, lib/home-rules.ts). What a screen reader is
 * told for "Book" is a sentence the app has ("Book a time with Maya", the area "messages").
 */
export function MemberTime({ lines, title }: { lines: AppHome["memberTime"]; title: AppHome["memberTimeTitle"] }) {
  const colors = useColors();
  const language = useLanguage();
  const { bookATime } = useWords("messages");
  if (lines.length === 0) return null;
  return (
    <Card>
      <Heading>{memberTimeTitle(title)}</Heading>
      {lines.map((line, index) => {
        const row = memberTimeRow(line);
        return (
          <View key={line.handle} style={[styles.person, styles.memberRow, { borderTopColor: colors.line }, index === 0 ? styles.first : null]}>
            {line.photoId !== undefined ? <Photo photoId={line.photoId} name={line.name} small /> : null}
            <View style={styles.personWords}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>{line.name}</Text>
              <Text style={[styles.small, { color: colors.text }]}>
                {row.line.map((part, place) => (typeof part === "string" ? part : "bold" in part ? <Text key={place} style={[styles.time, { color: colors.goDeep }]}>{part.bold}</Text> : dateOnly(part.time)))}
              </Text>
            </View>
            {line.book ? <TextLink label={row.bookSaid} name={say(bookATime, { name: line.name }, language)} onPress={() => router.push({ pathname: "/h/[handle]", params: { handle: line.handle } })} /> : null}
          </View>
        );
      })}
    </Card>
  );
}

/** "Hosts I follow": the first few, the available ones first, and the way to the whole list. A host whose page is not open is a name only. */
export function HostsYouFollow({ followed }: { followed: AppHome["followed"] }) {
  const colors = useColors();
  // The box's own words, of the area "home"; "Available now" is what every card of a host says (plans/171, part 2, piece 2c).
  const said = useWords("home");
  const card = useWords("host-card");
  const language = useLanguage();
  if (followed.total === 0) return null;
  return (
    <Card>
      <Heading>{said.followed}</Heading>
      {followed.hosts.map((host, index) => (
        <View key={host.handle ?? `${host.name}-${index}`} style={[styles.person, { borderTopColor: colors.line }, index === 0 ? styles.first : null]}>
          <Photo photoId={host.photoId} name={host.name} small />
          <View style={styles.personWords}>
            {host.handle ? (
              // Her page, while it is open to everyone. A host whose page is not open is a name only.
              <Pressable accessibilityRole="link" accessibilityLabel={host.name} onPress={() => router.push({ pathname: "/h/[handle]", params: { handle: host.handle! } })} style={styles.nameLink}>
                <Text style={[styles.rowTitle, { color: colors.text, textDecorationLine: "underline", textDecorationColor: colors.accent }]}>{host.name}</Text>
              </Pressable>
            ) : (
              <Text style={[styles.rowTitle, { color: colors.text }]}>{host.name}</Text>
            )}
          </View>
          {/* At the row's end: "Available now", or, for one who is not and has a time to book in the next seven days, her week, very small (plans/154). Both lead to her page. */}
          {host.handle && host.available ? <AvailableNow handle={host.handle} name={host.name} label={card.availableNow} /> : host.handle && host.week ? <WeekBars handle={host.handle} name={host.name} week={host.week} /> : null}
        </View>
      ))}
      {/* The way to the whole list, there also when every host fits here, as on the website's home page. */}
      <TextLink label={seeAllWords(said, followed.total, followed.hosts.length, language)} onPress={() => router.push("/following")} />
    </Card>
  );
}

/**
 * One suggested host: what a search result shows, the next open time, and the X. When the middle
 * of the card is in sight (inside the page's own window, not under the bar at the bottom) once the
 * page has come to rest, it tells the list (`onSeen`): that is what "seen" means. It tells it once;
 * if the list could not pass that on to the server (`again` changes), it tells it again.
 */
function SuggestedCard({ host, first, again, onSeen, onOpen, onHide }: { host: AppSuggestedHost; first: boolean; again: number; onSeen: (place: number) => void; onOpen: (host: AppSuggestedHost) => void; onHide: (host: AppSuggestedHost) => void }) {
  const colors = useColors();
  // The small words many screens say alike (the countdown, "ago", a person's average), in the language in effect (plans/171, piece 2a).
  const small = useWords("small");
  // The row's own sentences and what every card of a host says, in the same language (piece 2b).
  const said = useWords("suggested");
  const card = useWords("host-card");
  const language = useLanguage();
  const view = usePageView();
  const box = useRef<ComponentRef<typeof View>>(null);
  /** For which round of telling this card has already spoken; -1: not yet. */
  const told = useRef(-1);
  useEffect(() => {
    if (host.seen || told.current === again || view.bottom <= view.top) return;
    box.current?.measureInWindow((_x, y, _width, height) => {
      const middle = y + height / 2;
      if (told.current !== again && height > 0 && middle > view.top && middle < view.bottom) {
        told.current = again;
        onSeen(host.place);
      }
    });
  }, [view.settled, view.top, view.bottom, again, host.seen, host.place, onSeen]);
  return (
    <View ref={box} style={[styles.person, { borderTopColor: colors.line }, first ? styles.first : null]} collapsable={false}>
      <Photo photoId={host.photoId} name={host.name} small />
      <View style={styles.personWords}>
        {/* Opening a host's page from here is remembered: it keeps a host the person is interested in coming back (plans/41). */}
        {/* Her name is the big line; the account she proved first sits below it (the founder, 15 December 2026). */}
        <Pressable accessibilityRole="link" accessibilityLabel={host.heading.below ? `${host.heading.main}, ${host.heading.below}` : host.heading.main} onPress={() => onOpen(host)} style={styles.nameLink}>
          <Text style={[styles.rowTitle, { color: colors.text }]}>
            <Text style={{ textDecorationLine: "underline", textDecorationColor: colors.accent }}>{host.heading.main}</Text>
            {host.heading.below ? <Text style={[styles.small, { color: colors.soft, fontWeight: "400" }]}>{`\n${host.heading.below}`}</Text> : null}
          </Text>
        </Pressable>
        <Text style={[styles.small, { color: colors.text }]}>
          {host.rating ? `${ratingWords(small, host.rating, "", language)} · ` : ""}
          {host.price}
        </Text>
        {host.languages.length > 0 ? <Text style={[styles.small, { color: colors.soft }]}>{cardLanguages(card, host.languages, language)}</Text> : null}
        {host.availableNow ? (
          <View style={styles.availableLine}>
            <View style={styles.dot} />
            <Text style={[styles.small, styles.bold, { color: colors.text }]}>{card.availableNow}</Text>
          </View>
        ) : host.nextOpen ? (
          // One sentence with the moment in it, which the phone writes in its own time zone.
          <Text style={[styles.small, { color: colors.text }]}>{sentenceParts(said.nextOpen, {}, { when: host.nextOpen }, language).map((part) => (typeof part === "string" ? part : "time" in part ? localTime(part.time) : part.bold)).join("")}</Text>
        ) : null}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={hideSaid(said, host.name, language)} onPress={() => onHide(host)} style={styles.hide} hitSlop={4}>
        <Text style={[styles.x, { color: colors.soft }]}>×</Text>
      </Pressable>
    </View>
  );
}

/**
 * "Suggested hosts" (plans/37, 41): up to six hosts the person does not know yet. The first three
 * are shown; the others are behind "Show more", so the page stays calm, and are not counted as
 * seen until they are opened. The row never says why a host is there; the text under it is the
 * same for everyone, and comes from the server.
 */
export function SuggestedHosts({ suggested, onChanged, refused }: { suggested: NonNullable<AppHome["suggested"]>; onChanged: () => void; refused: (answer: Answer<unknown>) => boolean }) {
  const colors = useColors();
  // The sign before a line that folds points the way the reading goes on (lib/turn-rules.ts).
  const direction = useDirection();
  // The row's own sentences in the language in effect (plans/171, part 2, piece 2b); the text under "Why these hosts?" and each price are the server's.
  const said = useWords("suggested");
  const language = useLanguage();
  const [more, setMore] = useState(false);
  const [why, setWhy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  /** Counts up when a "seen" that could not be passed on is to be told again: the cards in sight then say so once more. */
  const [again, setAgain] = useState(0);
  /** A "seen" could not be passed on. It is told again the next time the page comes to rest (a scroll, a refresh), never by itself. */
  const failed = useRef(false);
  const { settled } = usePageView();
  useEffect(() => {
    if (!failed.current) return;
    failed.current = false;
    setAgain((count) => count + 1);
  }, [settled]);
  /** Places seen and not yet told to the server, each with the day it belongs to; sent together a moment later. */
  const waiting = useRef<{ day: string; place: number }[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The newest "something changed" of the page: a step that finishes late asks the page as it is then, not as it was.
  const changed = useRef(onChanged);
  useEffect(() => {
    changed.current = onChanged;
  }, [onChanged]);
  const day = suggested.day;
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const seen = useCallback(
    (place: number) => {
      waiting.current.push({ day, place });
      if (timer.current) return;
      timer.current = setTimeout(() => {
        timer.current = null;
        // Each day's places go under their own day, whichever day started the wait.
        const all = waiting.current.splice(0);
        for (const one of new Set(all.map((seenOne) => seenOne.day))) {
          const places = all.filter((seenOne) => seenOne.day === one).map((seenOne) => seenOne.place);
          void ask("/api/app/suggestions/seen", { body: { day: one, places } }).then((done) => {
            if (refused(done)) return;
            // Not passed on: the cards still in sight say so again the next time the page comes to rest.
            if (!done.ok) failed.current = true;
          });
        }
      }, 800);
    },
    [day, refused],
  );
  if (suggested.hosts.length === 0) {
    return notice ? (
      <Card>
        <Words soft>{notice}</Words>
      </Card>
    ) : null;
  }

  const hide = async (host: AppSuggestedHost) => {
    const done = await ask("/api/app/suggestions/hide", { body: { handle: host.handle } });
    if (refused(done)) return;
    setNotice(done.ok ? said.hidden : done.code === "unreachable" ? done.message : said.notHidden);
    if (done.ok) changed.current();
  };
  /** Her page is opened from the row: that is told to the server (it need not wait for the answer), and the page is shown. */
  const open = (host: AppSuggestedHost) => {
    void ask("/api/app/suggestions/opened", { body: { day, place: host.place } }).then(refused);
    router.push({ pathname: "/h/[handle]", params: { handle: host.handle } });
  };
  const first = suggested.hosts.slice(0, suggested.shownFirst);
  const rest = suggested.hosts.slice(suggested.shownFirst);
  return (
    <Card>
      <Heading>{said.title}</Heading>
      {notice ? <Words soft>{notice}</Words> : null}
      {first.map((host, index) => (
        <SuggestedCard key={`${day}:${host.place}`} host={host} first={index === 0} again={again} onSeen={seen} onOpen={open} onHide={(one) => void hide(one)} />
      ))}
      {rest.length > 0 && !more ? <Button label={showMoreSaid(said, rest.length, language)} kind="plain" onPress={() => setMore(true)} /> : null}
      {more ? rest.map((host) => <SuggestedCard key={`${day}:${host.place}`} host={host} first={false} again={again} onSeen={seen} onOpen={open} onHide={(one) => void hide(one)} />) : null}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: why }} onPress={() => setWhy(!why)} style={styles.whyHead}>
        <Text style={[styles.small, { color: colors.soft, textDecorationLine: "underline" }]}>{foldSign(why, direction)} {said.whyTitle}</Text>
      </Pressable>
      {why ? <Text style={[styles.small, { color: colors.soft }]}>{suggested.why}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  waiting: { borderWidth: 1, borderRadius: 24, padding: 20, gap: 12 },
  line: { borderTopWidth: 1, paddingTop: 12 },
  small: { fontSize: type.small, lineHeight: 20 },
  bold: { fontWeight: "700" },
  time: { fontWeight: "600" },
  memberRow: { alignItems: "center" },
  rowTitle: { fontSize: type.body, fontWeight: "700", lineHeight: 22 },
  person: { flexDirection: "row", gap: 12, paddingTop: 12, borderTopWidth: 1, alignItems: "flex-start" },
  first: { borderTopWidth: 0, paddingTop: 0 },
  personWords: { flex: 1, gap: 2 },
  nameLink: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  availableLine: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: "#16a34a" },
  hide: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 22 },
  x: { fontSize: 24, lineHeight: 28 },
  whyHead: { minHeight: 44, justifyContent: "center" },
});
