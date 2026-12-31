import { useState } from "react";
import type { AppHostMember } from "../../../src/lib/app-door/types";
import { endMessageBoxOf } from "@/lib/end-ask-rules";
import { Button, Tick, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";
import { EndAsk } from "./end-ask";
import type { MemberSteps } from "./member-steps";

/**
 * One member's row without the name: where they stand, and the buttons the server sends for them, and no others.
 * Drawn on a host's membership screen, and inside a person's box on her list of people under "Manage membership"
 * (plans/138-manage-membership-on-the-people-list.md, part 2): the same piece, so the two can never show
 * different buttons. Every sentence, figure and button is the server's. `off`: nothing can be pressed right now
 * (another button of the screen is at work).
 *
 * "End membership" asks first. Where the server sends a box for a few words to the member with its question
 * (plans/196-a-message-when-she-ends-a-membership.md), the question opens in place, where the red button stood, with
 * that box (./end-ask.tsx); from a server that sends none it is asked in the little box, as it always was.
 */
export function MemberRow({ row, steps, off = false }: { row: AppHostMember; steps: MemberSteps; off?: boolean }) {
  const { busy, offering, setOffering, act, pause, confirm } = steps;
  const idle = busy === null && !off;
  const at = (button: string) => busy === `${button}:${row.id}`;
  /**
   * The membership whose question before "End membership" is open in this row. Held by the membership and not as
   * a plain "open": the same person can be her member again later, and that new membership's row must not start
   * with the question already open.
   */
  const [endingFor, setEndingFor] = useState<string | null>(null);
  const ending = endingFor === row.id;
  const endBox = endMessageBoxOf(row.end?.sure);
  return (
    <>
      {/* "Member since" as its day alone: the hour would only be in the way (the founder, 16 December 2026). */}
      {row.terms ? <Sentence parts={row.terms} soft day /> : null}
      {row.lines.map((line, index) => (
        <Sentence key={index} parts={line} />
      ))}
      {row.undo ? (
        <>
          <Button label={row.undo.button} kind="plain" busy={at("undo-pause")} disabled={!idle} onPress={() => void act("undo-pause", row, { stopped: row.undo!.stopped })} />
          {row.undo.small ? <Words soft>{row.undo.small}</Words> : null}
        </>
      ) : null}
      {row.offer ? (
        <>
          <Button label={row.offer.keep} kind="plain" busy={at("take-back-keep")} disabled={!idle} onPress={() => void act("take-back-offer", row, { offer: row.offer!.offerId, keep: true }, "take-back-keep")} />
          <Button label={row.offer.pause} kind="plain" busy={at("take-back-pause")} disabled={!idle} onPress={() => void act("take-back-offer", row, { offer: row.offer!.offerId, keep: false }, "take-back-pause")} />
        </>
      ) : null}
      {/* The offer of more time (an older server sends neither part): hers to cancel, or to make from the list of times her hours have room for. */}
      {row.more ? <Button label={row.more.cancel} kind="plain" busy={at("cancel-more")} disabled={!idle} onPress={() => void act("cancel-more", row, { offer: row.more!.offerId })} /> : null}
      {row.offerLess && !(offering?.id === row.id && offering.less) ? <Button label={row.offerLess.button} kind="plain" disabled={!idle} onPress={() => setOffering({ id: row.id, minutes: row.offerLess!.choices[0]?.value ?? 0, less: true })} /> : null}
      {row.offerLess && offering?.id === row.id && offering.less ? (
        <>
          <Words>{row.offerLess.label}</Words>
          {row.offerLess.choices.map((one) => (
            <Tick key={one.value} label={one.words} checked={offering.minutes === one.value} onChange={() => setOffering({ id: row.id, minutes: one.value, less: true })} />
          ))}
          {/* What a "no" means comes before the button that sends it. */}
          <Words soft>{row.offerLess.what}</Words>
          <Button label={row.offerLess.send} busy={at("offer-less")} disabled={!idle} onPress={() => void act("offer-less", row, { minutes: offering.minutes })} />
        </>
      ) : null}
      {row.offerMore && !(offering?.id === row.id && !offering.less) ? <Button label={row.offerMore.button} kind="plain" disabled={!idle} onPress={() => setOffering({ id: row.id, minutes: row.offerMore!.choices[0]?.value ?? 0 })} /> : null}
      {row.offerMore && offering?.id === row.id && !offering.less ? (
        row.offerMore.none ? (
          <Words soft>{row.offerMore.none}</Words>
        ) : (
          <>
            <Words>{row.offerMore.label}</Words>
            {row.offerMore.choices.map((one) => (
              <Tick key={one.value} label={one.words} checked={offering.minutes === one.value} onChange={() => setOffering({ id: row.id, minutes: one.value })} />
            ))}
            <Button label={row.offerMore.send} busy={at("offer-more")} disabled={!idle} onPress={() => void act("offer-more", row, { minutes: offering.minutes })} />
            <Words soft>{row.offerMore.what}</Words>
          </>
        )
      ) : null}
      {row.pause ? <Button label={row.pause.button} kind="plain" busy={at("pause")} disabled={!idle} onPress={() => pause(row)} /> : null}
      {row.end && endBox && ending ? (
        // (While the ending is on its way the question stays, at work; another button's work rests it.)
        <EndAsk sure={row.end.sure} box={endBox} busy={at("end")} disabled={!idle && !at("end")} onEnd={(message) => void act("end", row, { sure: true, message })} onNotYet={() => setEndingFor(null)} />
      ) : row.end ? (
        <Button label={row.end.button} kind="danger" busy={at("end")} disabled={!idle} onPress={() => (endBox ? setEndingFor(row.id) : confirm(row.end!.sure, () => void act("end", row, { sure: true })))} />
      ) : null}
    </>
  );
}
