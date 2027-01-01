import { router } from "expo-router";
import { useRef, useState } from "react";
import type { AppHostMembership, AppHostOfferChange, AppResults } from "../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import { useWatch } from "@/lib/here";
import { afterStep, changePath, isHostMembership, isHostOfferChange, typedFrom, type Typed } from "@/lib/host-membership-rules";
import { OfferFields } from "@/memberships/offer-fields";
import { Button, Heading, Notice } from "@/ui/pieces";

const PATH = "/api/app/host/membership";
const CHANGE = "/api/app/host/membership/change";

/**
 * "Offer Sam a membership", for a host who has no membership yet, on the screen after a good call and on the screen
 * about a person (plans/199-first-membership-after-a-call.md; the founder, 31 December 2026). The button opens, where it stood, the
 * form of her membership: the very form of the Membership screen, asked of the same address. No box over the screen
 * (plans/172-no-centre-pop-ups.md), and no sentence beside the button (his: "the button is enough").
 *
 * "Create membership" is that screen's own button: the server is asked what the change would do, and where it says
 * the change touches nobody, it is saved at once. Then `onCreated`: the screen reads itself again and opens the
 * question before an invitation. What cannot be saved is said here, in the server's sentence, with what she typed
 * still in the fields; a change the server wants shown first goes to the screen of its points, as from the
 * Membership screen. "Not now" puts the button back, and nothing was saved.
 *
 * Every word is the server's: `said` came with the screen, the form's with the form.
 */
export function FirstMembership({ said, plain = false, disabled, onCreated }: { said: NonNullable<AppResults["createMembership"]>; /** On the screen about a person: the button looks as "Invite Sam to my membership" does there. */ plain?: boolean; /** Another step of the screen is on its way. */ disabled: boolean; /** Her membership is made: the screen reads itself again. The form stays locked until that is done. */ onCreated: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState<AppHostMembership | null>(null);
  const [typed, setTyped] = useState<Typed | null>(null);
  const [working, setWorking] = useState<"open" | "create" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const acting = useRef(false);
  const watch = useWatch();

  /** The button: the form is read, and stands in the button's place. */
  async function begin() {
    if (acting.current) return;
    acting.current = true;
    setWorking("open");
    setProblem(null);
    const answer = await ask<AppHostMembership>(PATH);
    acting.current = false;
    setWorking(null);
    const form = answer.ok && isHostMembership(answer.data) ? answer.data : null;
    if (form?.change) {
      setPage(form);
      setTyped(typedFrom(form.change));
      setOpen(true);
    } else {
      // Not reached, or she has no form now (something changed since this screen was read): said, and the button stays.
      setProblem(answer.ok ? unreachable() : answer.message);
    }
  }

  async function create(now: Typed) {
    const params = { on: "1", price: now.price, minutes: String(now.minutes) };
    const toPoints = () => router.push({ pathname: "/host-membership/change", params });
    const path = changePath(params);
    if (!path) return toPoints();
    if (acting.current) return;
    acting.current = true;
    setWorking("create");
    setProblem(null);
    const here = watch();
    const answer = await ask<AppHostOfferChange>(path);
    const found = answer.ok && isHostOfferChange(answer.data) ? answer.data : null;
    // She left the screen, or somebody else signed in, while the server was asked: nothing is saved from here.
    if (!here()) {
      acting.current = false;
      setWorking(null);
      return;
    }
    if (found?.kind === "ok" && found.atOnce === true && found.save.on) {
      const { on, priceCents, minutes, mark } = found.save;
      const outcome = afterStep(await ask<unknown>(CHANGE, { body: { on, priceCents, minutes, mark } }));
      // Refused in the server's sentence. Anything else: it was saved, or it may have been (no answer that can be
      // read), so the screen reads itself again, and the form stays locked until it has: nothing is sent twice.
      if (outcome.kind === "refused") setProblem(outcome.message);
      else {
        if (outcome.kind !== "done") setProblem(unreachable());
        await onCreated();
      }
      acting.current = false;
      setWorking(null);
      return;
    }
    acting.current = false;
    setWorking(null);
    if (found?.kind === "cannot_save") setProblem(found.problem);
    else if (found?.kind === "nothing") setProblem(found.words);
    else if (found) toPoints();
    else setProblem(answer.ok ? unreachable() : answer.message);
  }

  if (!open || !page?.change || !typed) {
    return (
      <>
        {problem ? <Notice>{problem}</Notice> : null}
        <Button label={said.button} kind={plain ? "plain" : "main"} busy={working === "open"} disabled={disabled} onPress={() => void begin()} />
      </>
    );
  }
  const { change } = page;
  // The way to hours for members only, before she offers (the founder: it belongs in this box too): her calendar, with "Members only" chosen. What she typed here stays while she is there.
  const hoursWay = page.memberHours ?? page.memberHoursBefore ?? null;
  const idle = working === null && !disabled;
  return (
    <>
      <Heading>{said.title}</Heading>
      {problem ? <Notice>{problem}</Notice> : null}
      <OfferFields change={change} typed={typed} onTyped={setTyped} editable={working === null} />
      {hoursWay ? <Button label={hoursWay.button} kind="plain" disabled={!idle} onPress={() => router.push({ pathname: "/hosting/calendar", params: { members: "1" } })} /> : null}
      <Button label={change.button} busy={working === "create"} disabled={!idle || page.idNeeded !== null} onPress={() => void create(typed)} />
      <Button
        label={said.notNow}
        kind="plain"
        disabled={working !== null}
        onPress={() => {
          setOpen(false);
          setProblem(null);
        }}
      />
    </>
  );
}
