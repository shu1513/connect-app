import { useEffect, useRef, useState } from "react";
import type { AppEarnings } from "../../../src/lib/app-door/types";
import { Button, Words } from "@/ui/pieces";

type Collect = NonNullable<NonNullable<AppEarnings["box"]>["collect"]>;

/** How long "Yes, collect" cannot be pressed after the question appears, as on the website: a double tap must not move money. */
const WAIT_MS = 500;

/**
 * "Collect earnings" and the question a press is answered with ("Collect $94.25?", "Yes, collect", "Cancel"), for
 * the box on a host's home screen and for "My earnings" (plans/186-collect-on-home.md). A touch by mistake must not
 * move money: the first press only asks, and "Yes, collect" cannot be pressed in the first half second.
 *
 * The question belongs to one reading's button (its number): a new reading is asked about anew. `off`: a newer
 * reading is on its way, so the amounts beside the buttons may be old and nothing can be pressed until it is here.
 * Every word is the server's.
 */
export function CollectButtons({ collect, sending, off = false, onCollect }: { collect: Collect; sending: boolean; off?: boolean; onCollect: (collect: Collect) => void }) {
  const [asking, setAsking] = useState<string | null>(null);
  const [armed, setArmed] = useState(false);
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (wait.current) clearTimeout(wait.current);
    },
    [],
  );
  if (asking !== collect.id)
    return (
      <Button
        label={collect.button}
        disabled={off}
        onPress={() => {
          setAsking(collect.id);
          setArmed(false);
          // (One wait at a time: "Cancel" and a new press begin the half second again.)
          if (wait.current) clearTimeout(wait.current);
          wait.current = setTimeout(() => setArmed(true), WAIT_MS);
        }}
      />
    );
  return (
    <>
      {/* The question and its "yes" are the server's. A server from before sends neither: the button's own name then stands alone. */}
      {collect.sure ? <Words>{collect.sure}</Words> : null}
      <Button label={collect.yes ?? collect.button} busy={sending} disabled={off || !armed} onPress={() => onCollect(collect)} />
      <Button label={collect.no} kind="plain" disabled={sending} onPress={() => setAsking(null)} />
    </>
  );
}
