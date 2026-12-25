import Link from "next/link";
import { viewerLanguage } from "@/lib/language";
import type { HostIdStand } from "@/lib/safety/identity-rules";
import { idNeededSaid } from "@/lib/safety/identity-said";
import { idNeededLineOf, type IdNeededEnglish, type IdNeededLine } from "@/lib/safety/identity-words";

/**
 * For a host who has not passed the identity check yet (plans/82-id-check-before-the-first-call.md): the line that
 * stands where a button would be, or under a switch that is greyed out, and the way to the check. `next` is the
 * page to come back to. The server refuses the press anyway; this only says so before it.
 *
 * It says itself in the reader's language (plans/171, piece 3g), whatever page draws it. `line`: which sentence
 * stands there for a check not started yet, by its name ("toAccept", "toUse") or, from a page that has not moved
 * yet, by its English sentence (`HOST_ID_WORDS.toUse`).
 */
export async function HostIdNeeded({ stand, line, next }: { stand: Exclude<HostIdStand, "passed">; line: IdNeededLine | IdNeededEnglish; next: string }) {
  const words = idNeededSaid(stand, idNeededLineOf(line), await viewerLanguage())!;
  return (
    <p className="text-sm" data-host-id-needed={stand}>
      {words.line}
      {words.button && (
        <>
          {" "}
          <Link href={`/identity?next=${encodeURIComponent(next)}`} className="font-medium underline underline-offset-2">
            {words.button}
          </Link>
        </>
      )}
    </p>
  );
}
