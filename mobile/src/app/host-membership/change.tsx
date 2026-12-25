import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState } from "react-native";
import type { AppHostOfferChange } from "../../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import { afterStep, changePath, isHostOfferChange, staysAfter } from "@/lib/host-membership-rules";
import { useOpening } from "@/lib/opening";
import { BackLink, Button, Loading, Notice, Page, Problem, Title, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";

const SAVE = "/api/app/host/membership/change";
const one = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);

/**
 * What a change to a host's membership would do, before it is saved
 * (plans/45-phone-apps/13b-a-hosts-memberships.md): the website's page of the same name. The
 * server is sent what the host typed, as she typed it, and answers with every point and figure,
 * with what it took her price as, and with the values and the mark that "Save this change" hands
 * back exactly as they came. Opening this screen saves nothing.
 *
 * If anything about her membership or her members changed since the points were shown, nothing is
 * saved: the server's sentence is said, and the points are read again. An answer to "Save" that
 * does not come, or cannot be read, is "not known": said as that, never as saved and never as
 * refused. The screen then reads what the change would do now (if it was saved, that says there is
 * nothing left to save), and never sends "Save" a second time by itself.
 */
export default function HostMembershipChangeScreen() {
  const params = useLocalSearchParams<{ on?: string | string[]; price?: string | string[]; minutes?: string | string[] }>();
  const path = changePath({ on: one(params.on), price: one(params.price), minutes: one(params.minutes) });
  const { refresh: askOpening } = useOpening();
  const [page, setPage] = useState<AppHostOfferChange | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /** The address refused this person (not a host, not switched on for the apps, a paused account): its sentence, and the way back. */
  const [refused, setRefused] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  /** What became of "Save" is not known: said as that, with "Look again". */
  const [unsure, setUnsure] = useState(false);
  /** The "could not confirm" sentence of a save whose outcome is not known, kept for a screen that has no page any more. */
  const [lost, setLost] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  /** Saved: what the server said about it. The screen then shows that, and the way back. */
  const [saved, setSaved] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  const newest = useRef(0);
  const acting = useRef(false);
  const done = useRef(false);

  /** Reads what the change would do. `afterNotKnown`: the reading right after a "Save" whose outcome is not known, which leaves that sentence where it is. */
  const read = useCallback(
    async (afterNotKnown = false) => {
      if (acting.current || done.current || !path) return;
      const mine = ++newest.current;
      const answer = await ask<AppHostOfferChange>(path);
      if (mine !== newest.current) return;
      if (answer.ok && isHostOfferChange(answer.data)) {
        // Only now do the values of an earlier reading give way to these: "Save" always hands back what is on the screen.
        setPage(answer.data);
        setProblem(null);
        setRefused(null);
        if (!afterNotKnown) setUnsure(false);
      } else if (!answer.ok && answer.code !== "unreachable") {
        setPage(null);
        // Not for this person as things stand. Said in the server's sentence, with the way back; any other refusal leads where the opening question says.
        if (staysAfter(answer.code)) setRefused(answer.message);
        else {
          setProblem(answer.message);
          void askOpening();
        }
      } else {
        // Not reached, or an answer that cannot be read. What is on the screen stays; a failed reading says nothing about a save.
        setProblem(answer.ok ? unreachable() : answer.message);
      }
    },
    [askOpening, path],
  );

  // While the screen is in front: now, and on coming back to the app (what the apps may do can have changed meanwhile).
  useFocusEffect(
    useCallback(() => {
      void read();
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") void read();
      });
      return () => listener.remove();
    }, [read]),
  );

  async function pull() {
    setPulling(true);
    await read();
    setPulling(false);
  }

  /** "Save this change": the values and the mark the points came with, as they came. Sent once. */
  async function save() {
    if (acting.current || done.current || page?.kind !== "ok") return;
    acting.current = true;
    ++newest.current;
    setSaving(true);
    setSaid(null);
    setUnsure(false);
    const { on, priceCents, minutes, mark } = page.save;
    const outcome = afterStep(await ask<unknown>(SAVE, { body: { on, priceCents, minutes, mark } }));
    acting.current = false;
    setSaving(false);
    if (outcome.kind === "done") {
      done.current = true;
      setSaved(outcome.page.notice ?? "");
      return;
    }
    if (outcome.kind === "refused") {
      if (staysAfter(outcome.code)) {
        // Nothing was saved, and the server says why. The points are read again, as they are now.
        setSaid(outcome.message);
        void read();
      } else {
        setPage(null);
        setProblem(outcome.message);
        void askOpening();
      }
      return;
    }
    // No answer, or one that cannot be read (a question is no answer to "Save" either): it may have been saved.
    // Said as "not known"; the screen reads what the change would do now, and "Save" is not sent again.
    setUnsure(true);
    // The sentence for that is kept apart from the page: if the reading that follows is refused (the apps' switch
    // was turned meanwhile, say), the page is gone, and "it may have been saved" must still be said.
    setLost(page.notKnown);
    void read(true);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/host-membership"));
  if (!path) {
    // plans/171, part 4 (piece 4d): the line under "Not found" is this screen's own and is still English. Once it is
    // moved, the three lines are drawn by `<NotFound words={…} onBack={back} />` (src/ui/pieces.tsx), in the reader's language.
    return (
      <Page title="Not found">
        <Words soft>There is no change to show here.</Words>
        <Button label="Back" kind="plain" onPress={back} />
      </Page>
    );
  }
  if (saved !== null) {
    return (
      <Page>
        {page ? <Title>{page.title}</Title> : null}
        {saved ? <Notice>{saved}</Notice> : null}
        <Button label="Back" onPress={back} />
      </Page>
    );
  }
  if (refused) {
    return (
      <Page>
        <BackLink onBack={back} />
        {lost ? <Notice>{lost}</Notice> : null}
        <Words>{refused}</Words>
      </Page>
    );
  }
  if (!page) return problem ? <Problem words={problem} onRetry={() => void read()} onBack={back} /> : <Loading />;

  return (
    <Page refreshing={pulling} onRefresh={() => void pull()} said={unsure ? page.notKnown : said}>
      <BackLink onBack={back} />
      <Title>{page.title}</Title>
      {problem ? <Notice>{problem}</Notice> : null}
      {unsure ? <Notice>{page.notKnown}</Notice> : said ? <Notice>{said}</Notice> : null}
      {unsure ? <Button label={page.lookAgain} kind="plain" onPress={() => void read()} /> : null}

      {page.kind === "cannot_save" ? (
        <>
          <Notice>{page.problem}</Notice>
          <Words>{page.small}</Words>
        </>
      ) : page.kind === "nothing" ? (
        <Words>{page.words}</Words>
      ) : (
        <>
          {/* What the server took the typed price as, where it was not typed in whole cents: said before anything is saved. */}
          {page.takenAs ? <Notice>{page.takenAs}</Notice> : null}
          {page.points.map((point, index) => (
            <Sentence key={index} parts={point} lead="• " />
          ))}
          <Button label={page.save.button} busy={saving} onPress={() => void save()} />
          <Button label={page.back} kind="plain" disabled={saving} onPress={back} />
        </>
      )}
    </Page>
  );
}
