import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import type { AppAcceptSetup } from "../../../src/lib/app-door/types";
import { AcceptSetup } from "@/requests/accept-setup";
import { Notice } from "@/ui/pieces";

/**
 * The one green button for what a host still needs before she can accept a call, at the top of her Home
 * (plans/176-two-steps-to-start.md, part 3; the founder, 29 December 2026), as on the website's home page. The
 * server sends it only for a host whose page is showing, who is not paused, and while no request waits on Home
 * (its row carries the same button). An older server sends none.
 *
 * Home is read again every minute, also while Stripe's sheets are up. A press that is under way keeps its button
 * until it is done, whatever a newer answer says (a request that arrived meanwhile takes the button to its row):
 * otherwise the step after the ID check, Stripe's payout form, would not open (Astra, 29 December 2026). After
 * the sheets close, Home is read again; a refusal is said right over the button.
 *
 * Two points of CodeRabbit's (29 December 2026). What a press said is kept here too: if the button is gone once
 * Home is read again (her ID check was begun though the answer never reached the phone, say), the sentence stays
 * in its place until she leaves Home. And each press lets go only of its own hold: a press that began while an
 * earlier one's reading was still under way keeps its button.
 */
export function TopAccept({ setup, onDone }: { setup: AppAcceptSetup | null; /** Home is read again. */ onDone: () => unknown }) {
  const [held, setHeld] = useState<AppAcceptSetup | null>(null);
  /** What the last press said, drawn here only once its button has gone. */
  const [left, setLeft] = useState<string | null>(null);
  /** The number of the newest press. */
  const newest = useRef(0);
  useFocusEffect(useCallback(() => () => setLeft(null), []));
  const shown = held ?? setup;
  if (!shown) return left ? <Notice>{left}</Notice> : null;
  return (
    <AcceptSetup
      setup={shown}
      good
      onStart={() => {
        newest.current += 1;
        setHeld(shown);
        setLeft(null);
      }}
      onDone={async (said) => {
        const mine = newest.current;
        // Let go only once the new answer is in, so the button does not blink away and back.
        try {
          await onDone();
        } finally {
          if (newest.current === mine) {
            setHeld(null);
            setLeft(said);
          }
        }
      }}
    />
  );
}
