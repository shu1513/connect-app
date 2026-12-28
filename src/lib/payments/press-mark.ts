import { createHash } from "node:crypto";

/**
 * A mark of the host a "Collect earnings" form was drawn for (plans/186-collect-on-home.md). It goes back with
 * the press, and the press counts only when it is the mark of whoever is signed in then: a form left open in one
 * tab while someone else signed in in another collects nothing for that other person. Not her account's number,
 * which no page is handed.
 */
export function pressMarkOf(hostId: string): string {
  return createHash("sha256").update(`collect-earnings:${hostId}`).digest("hex").slice(0, 16);
}
