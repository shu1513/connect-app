import { useState } from "react";
import type { AppAcceptSetup } from "../../../src/lib/app-door/types";
import { AcceptSetup } from "@/requests/accept-setup";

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
 */
export function TopAccept({ setup, onDone }: { setup: AppAcceptSetup | null; /** Home is read again. */ onDone: () => unknown }) {
  const [held, setHeld] = useState<AppAcceptSetup | null>(null);
  const shown = held ?? setup;
  if (!shown) return null;
  return (
    <AcceptSetup
      setup={shown}
      good
      onStart={() => setHeld(shown)}
      onDone={async () => {
        // Let go only once the new answer is in, so the button does not blink away and back.
        try {
          await onDone();
        } finally {
          setHeld(null);
        }
      }}
    />
  );
}
