import Link from "next/link";
import type { HostIdStand } from "@/lib/safety/identity-rules";
import { HOST_ID_WORDS } from "@/lib/safety/identity-words";

/**
 * For a host who has not passed the identity check yet (plans/82-id-check-before-the-first-call.md): the line that
 * stands where a button would be, or under a switch that is greyed out, and the way to the check. `next` is the
 * page to come back to. The server refuses the press anyway; this only says so before it.
 */
export function HostIdNeeded({ stand, line, next }: { stand: Exclude<HostIdStand, "passed">; line: string; next: string }) {
  return (
    <p className="text-sm" data-host-id-needed={stand}>
      {stand === "pending" ? HOST_ID_WORDS.pending : stand === "no_tries" ? HOST_ID_WORDS.noTries : line}
      {stand !== "no_tries" && (
        <>
          {" "}
          <Link href={`/identity?next=${encodeURIComponent(next)}`} className="font-medium underline underline-offset-2">
            {stand === "pending" ? HOST_ID_WORDS.buttonPending : HOST_ID_WORDS.button}
          </Link>
        </>
      )}
    </p>
  );
}
