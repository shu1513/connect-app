import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState, Pressable, Text, View } from "react-native";
import type { AppFollowing, AppNumberChoice } from "../../../src/lib/app-door/types";
import { say } from "../../../src/lib/home/say";
import { ask, unreachable } from "@/lib/api";
import { whereNext } from "@/lib/api-rules";
import { useWatch } from "@/lib/here";
import { useLanguage, useWords, wordsNow } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { choicesBody, hourWords, isFollowing, type EmailChoice } from "@/lib/people-rules";
import { BackLink, Button, Card, Heading, Loading, Notice, Page, Problem, QuietLink, TextLink, Tick, Title, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";
import { AvailableNow, WeekBars } from "@/ui/week-bars";

/**
 * One of the two hours of an email choice: what is chosen now, and the server's list (with its "any time") on demand.
 * `line`: the line's own sentence, with a blank for the hour ("only between: {hour}"). `change` and `close`: the
 * words of the link under it. All three are the screen's own, in the language in effect (plans/171, piece 2f).
 */
function HourChooser({ line, change, close, hours, anyTime, value, open, onToggle, onPick, disabled }: { line: string; change: string; close: string; hours: readonly AppNumberChoice[]; anyTime: string; value: number | null; open: boolean; onToggle: () => void; onPick: (value: number | null) => void; disabled: boolean }) {
  const language = useLanguage();
  return (
    <>
      <Words>{say(line, { hour: hourWords(hours, value, anyTime) }, language)}</Words>
      {disabled ? null : <TextLink label={open ? close : change} onPress={onToggle} />}
      {open && !disabled ? (
        <>
          <Tick label={anyTime} checked={value === null} onChange={() => onPick(null)} />
          {hours.map((hour) => (
            <Tick key={hour.value} label={hour.words} checked={hour.value === value} onChange={() => onPick(hour.value)} />
          ))}
        </>
      ) : null}
    </>
  );
}

/**
 * "Hosts I follow" (plans/45-phone-apps/17-contacts-and-following.md): the website's list on a
 * phone. For each host: her name (her page, while it is open), at the right "Available now" or
 * her week bars (plans/154), the next call with her, and, while emails about hosts are switched
 * on, the choice "email me when she is available now" with its hours. No paragraph under the
 * title, and "Unfollow" only for a host whose page cannot be opened: for everyone else it is on
 * her page (the founder, 20 December 2026).
 *
 * Who is on the list, who is available, and nearly every sentence are the server's, in the language the app asked
 * in. The screen's own few (the two lines of hours, what a step that got no answer says, a name for a screen
 * reader) are the areas "following" and "notify" (plans/171, piece 2f). A host is named back
 * to the server by the mark the list sent for her, so one whose page is hidden can be taken off
 * the list too. The list is asked for again when the screen comes to the front, when the app
 * comes back, and every minute while it is in front. No diary, no project, no tip.
 */
export default function FollowingScreen() {
  const { refresh: askOpening } = useOpening();
  const language = useLanguage();
  const own = useWords("following");
  const notify = useWords("notify");
  const [page, setPage] = useState<AppFollowing | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  /** Only what the person changed in a host's email choice and has not saved: everything else is always what the server last said. */
  const [drafts, setDrafts] = useState<Record<string, EmailChoice>>({});
  /** Which list of hours is open. */
  const [open, setOpen] = useState<string | null>(null);
  const watch = useWatch();
  /** Only the newest reading counts, and none that was begun before a step was answered. */
  const newest = useRef(0);
  const working = useRef(false);
  /** Counts the refusals that took the list off the screen. A step compares it before and after: its answer is not shown if one came meanwhile. */
  const refusals = useRef(0);

  const read = useCallback(async () => {
    const mine = ++newest.current;
    const answer = await ask<AppFollowing>("/api/app/following");
    if (mine !== newest.current) return;
    if (answer.ok && isFollowing(answer.data)) {
      setPage(answer.data);
      setProblem(null);
    } else if (!answer.ok && answer.code !== "unreachable") {
      // The server no longer takes this person for who they were: nothing of the list stays on the screen.
      refusals.current++;
      setPage(null);
      setProblem(answer.message);
      void askOpening();
    } else {
      // Connect could not be reached. What is on the screen is the last answer that came, with a line saying so.
      setProblem(unreachable());
    }
  }, [askOpening]);

  // While the screen is in front: now, on coming back to the app, and every so often (who is available changes by the minute).
  const every = page?.refreshSeconds ?? 60;
  useFocusEffect(
    useCallback(() => {
      void read();
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active" && !working.current) void read();
      });
      const timer = setInterval(
        () => {
          // Not while a step is under way: its own answer is the list as it then stands.
          if (AppState.currentState === "active" && !working.current) void read();
        },
        Math.max(every, 15) * 1000,
      );
      return () => {
        listener.remove();
        clearInterval(timer);
      };
    }, [read, every]),
  );
  // What an earlier visit's press answered belongs to that visit.
  useFocusEffect(useCallback(() => setSaid(null), []));

  /** "Unfollow", or "Save" for a host's email choice: the server's answer is the list read again, with its sentence. */
  async function step(key: string, name: "unfollow" | "choices", body: unknown) {
    if (working.current) return;
    working.current = true;
    const still = watch();
    setBusy(`${name}:${key}`);
    setSaid(null);
    setOpen(null);
    const refusalsBefore = refusals.current;
    const answer = await ask<AppFollowing>(`/api/app/following/${key}/${name}`, { body });
    // A reading that was under way when the button was pressed may be older than the step: it no longer counts.
    newest.current++;
    const forget = () => setDrafts((now) => Object.fromEntries(Object.entries(now).filter(([host]) => host !== key)));
    if (refusals.current !== refusalsBefore) {
      // The list was taken off the screen while this press was on its way (the sign-in ran out, say). Its answer does
      // not put the list back: the opening question, already asked, says where this person belongs.
    } else if (answer.ok && isFollowing(answer.data)) {
      setPage(answer.data);
      setProblem(null);
      // Saved, or she is off the list: what was typed is over, and the screen shows what the server has.
      forget();
      if (still()) setSaid(answer.data.said);
    } else if (!answer.ok && whereNext(answer.code) !== "stay") {
      // The server no longer takes this person for who they were (the sign-in ran out, say): the list is taken off the
      // screen at once, whatever becomes of a reading after it, and the opening question is asked.
      refusals.current++;
      setPage(null);
      setProblem(answer.message);
      void askOpening();
    } else {
      // A refusal is the server's own sentence, and what was chosen stays, to be put right. No answer, or one that
      // cannot be read, is "not known": then the screen must show what the server has, so the unsaved choice goes.
      const refused = !answer.ok && answer.code !== "unreachable";
      if (!refused) forget();
      if (refused && answer.code !== "not_valid") void askOpening();
      await read();
      if (still()) setSaid(refused ? answer.message : wordsNow("following").notKnown);
    }
    working.current = false;
    setBusy(null);
  }

  /** "Stop" beside a host he asked to be told about (plans/149, part 3): her line goes, and the list is read again. */
  async function stopWaiting(handle: string) {
    if (working.current) return;
    working.current = true;
    const still = watch();
    setBusy(`wait:${handle}`);
    setSaid(null);
    const answer = await ask<{ words?: unknown }>(`/api/app/hosts/${handle}/wait/stop`, { body: {} });
    newest.current++;
    if (!answer.ok && whereNext(answer.code) !== "stay") {
      // The server no longer takes this person for who they were: the list goes off the screen at once, as after any
      // other press here, whatever becomes of a reading after it.
      refusals.current++;
      setPage(null);
      setProblem(answer.message);
      void askOpening();
    } else {
      await read();
      if (still()) setSaid(answer.ok ? (typeof answer.data.words === "string" ? answer.data.words : null) : answer.code === "unreachable" ? wordsNow("following").notKnown : answer.message);
    }
    working.current = false;
    setBusy(null);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const form = page?.emails ?? null;
  const off = busy !== null;
  // Who is available changes by the minute. Once a reading has failed, the list on the screen is an older one: it
  // stays, with what was chosen and not saved, but "Available now" is no longer shown from it.
  const fresh = problem === null;
  return (
    <Page
      said={said}
      refreshing={pulling}
      onRefresh={() => {
        if (working.current) return;
        setPulling(true);
        void read().finally(() => setPulling(false));
      }}
    >
      <BackLink onBack={back} />
      <Title>{page?.title ?? own.title}</Title>
      {said ? <Notice>{said}</Notice> : null}
      {page ? (
        <>
          {problem ? <Notice>{problem}</Notice> : null}
          {form ? <Words soft>{form.note}</Words> : null}
          {form?.accountOff ? <Notice>{form.accountOff}</Notice> : null}
          {page.none ? (
            <>
              <Words>{page.none.words}</Words>
              <TextLink label={page.none.find} onPress={() => router.push("/search")} />
            </>
          ) : null}
          {page.hosts.map((host) => {
            const toPage = () => (host.handle ? router.push({ pathname: "/h/[handle]", params: { handle: host.handle } }) : undefined);
            const choice: EmailChoice | null = host.emails ? (drafts[host.key] ?? { tellOnline: host.emails.tellOnline, from: host.emails.from, to: host.emails.to }) : null;
            const change = (next: Partial<EmailChoice>) => (choice ? setDrafts({ ...drafts, [host.key]: { ...choice, ...next } }) : undefined);
            const toggle = (which: string) => setOpen(open === `${host.key}:${which}` ? null : `${host.key}:${which}`);
            return (
              <Card key={host.key}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    {host.handle ? (
                      // Her page, while it is open to everyone. A host whose page is not open is a name only.
                      <Pressable accessibilityRole="link" accessibilityLabel={host.name} onPress={toPage}>
                        <Heading>
                          <Text style={{ textDecorationLine: "underline" }}>{host.name}</Text>
                        </Heading>
                      </Pressable>
                    ) : (
                      <Heading>{host.name}</Heading>
                    )}
                  </View>
                  {/* At the right, as on the home screen: "Available now", or her week (plans/154). Both lead to her page. */}
                  {host.handle && host.available ? (
                    fresh ? (
                      <AvailableNow handle={host.handle} name={host.name} label={page.labels.available} />
                    ) : null
                  ) : host.handle && host.week ? (
                    <WeekBars handle={host.handle} name={host.name} week={host.week} />
                  ) : null}
                </View>
                {host.notTaking ? <Words soft>{host.notTaking}</Words> : null}
                {host.nextCall ? (
                  <>
                    <Sentence parts={host.nextCall.words} />
                    <TextLink label={host.nextCall.label} onPress={() => router.push({ pathname: "/calls/[id]", params: { id: host.nextCall!.id } })} />
                  </>
                ) : null}
                {form && host.emails && choice ? (
                  <>
                    <Words>
                      <Text style={{ fontWeight: "700" }}>{host.emails.title}</Text>
                    </Words>
                    <Tick label={form.online} checked={choice.tellOnline} onChange={(tellOnline) => (off ? undefined : change({ tellOnline }))} />
                    <HourChooser line={own.hourFrom} change={own.changeFrom} close={own.closeList} hours={form.hours} anyTime={form.anyTime} value={choice.from} open={open === `${host.key}:from`} onToggle={() => toggle("from")} onPick={(from) => (change({ from }), setOpen(null))} disabled={off} />
                    <HourChooser line={own.hourTo} change={own.changeTo} close={own.closeList} hours={form.hours} anyTime={form.anyTime} value={choice.to} open={open === `${host.key}:to`} onToggle={() => toggle("to")} onPick={(to) => (change({ to }), setOpen(null))} disabled={off} />
                    <Button label={form.save} kind="plain" busy={busy === `choices:${host.key}`} disabled={off} onPress={() => void step(host.key, "choices", choicesBody(choice))} />
                  </>
                ) : null}
                {/* "Unfollow" is on her page, where he followed her (the founder, 20 December 2026). Only a host whose page cannot be opened keeps it here. */}
                {off || host.handle ? null : <TextLink label={page.labels.unfollow} onPress={() => void step(host.key, "unfollow", {})} />}
              </Card>
            );
          })}
          {/* The hosts he asked to be told about when a time opens (plans/149, part 3), as on the website's Following page. */}
          {page.waiting ? (
            <Card>
              <Heading>{page.waiting.title}</Heading>
              {page.waiting.hosts.map((host) => (
                <View key={host.handle} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 20 }}>
                  <TextLink label={host.name} onPress={() => router.push({ pathname: "/h/[handle]", params: { handle: host.handle } })} />
                  <QuietLink label={page.waiting!.stop} says={say(notify.stopFor, { name: host.name }, language)} busy={busy === `wait:${host.handle}`} disabled={off} onPress={() => void stopWaiting(host.handle)} />
                </View>
              ))}
            </Card>
          ) : null}
          <TextLink label={page.labels.contacts} onPress={() => router.push("/contacts")} />
        </>
      ) : problem ? (
        <Problem words={problem} onRetry={() => void read()} />
      ) : (
        <Loading />
      )}
    </Page>
  );
}
