/**
 * The plain rules of Connect's own messages in the phone apps (plans/142-what-waits-is-on-top.md, rule D). No
 * database in it, so it can be tested on its own.
 */
import { isUuid } from "@/lib/booking/rules";
import type { AppMessageWay } from "./types";

/**
 * The messages the phone apps may show, as a pattern on a message's key: only the kinds that are always about a
 * call. A request the host could not make (src/lib/booking/emails.ts), proposed times (proposals.ts, move-call.ts)
 * and a time kept for the person (kept-times.ts), and a time that opened for someone who asked to be told
 * (plans/149, part 3; never the one that names a time only a member can book, whose key ends in ":m"). Never a kind about money: such a message can be about a tip or a
 * contribution, which the apps never show. This is the one place that says which kinds; listing, counting and
 * marking as shown all ask it first (src/lib/messages/messages.ts).
 */
export const APP_MESSAGE_KEYS = "^((declined|ran_out|passed_over):[^:]+:customer$|proposal:|kept-time:|time-wait:[^:]+:[0-9]+$)";

/**
 * The screen the apps have for a message's page, or null: then the message has no button. A host's message that a
 * customer chose none of her times leads, on the website, to her list of requests, which may hold nothing: in the
 * apps it leads to the proposal's own screen, which says how it stands (as the phone's notice about it does).
 */
export function wayFor(path: string | null, key = ""): AppMessageWay | null {
  if (!path) return null;
  if (path === "/host/requests") {
    const about = /^proposal:([^:]+):/.exec(key)?.[1];
    return about && isUuid(about) ? { kind: "proposal", id: about } : null;
  }
  const proposal = /^\/proposals\/([^/?#]+)$/.exec(path)?.[1];
  if (proposal && isUuid(proposal)) return { kind: "proposal", id: proposal };
  const call = /^\/calls\/([^/?#]+)$/.exec(path)?.[1];
  if (call && isUuid(call)) return { kind: "call", id: call };
  const kept = /^\/(?:@|h\/)([A-Za-z0-9_.-]+)\/book\?kept=([^&#]+)$/.exec(path);
  if (kept && isUuid(kept[2])) return { kind: "kept", handle: kept[1], id: kept[2] };
  const host = /^\/(?:@|h\/)([A-Za-z0-9_.-]+)$/.exec(path)?.[1];
  if (host) return { kind: "host", handle: host };
  return null;
}
