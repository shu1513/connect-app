/**
 * The outside service that passes notifications on to Apple and Google: Expo's
 * (plans/45-phone-apps/12-notifications.md, decision 7). One small piece with a key-shaped hole:
 * until the founder's accounts exist and `PHONE_NOTICES` is set to "on", nothing is sent and the
 * rows wait, as emails do without their key.
 *
 * As Expo's documentation says it (read on 29 November 2026):
 * - a batch of at most 100 messages is posted; the answer holds one "ticket" for each, in the
 *   order sent. A ticket "ok" means Expo TOOK the message, not that a phone got it;
 * - what became of it is asked for later, by the ticket's id (about 15 minutes on; kept 24 hours).
 *   A receipt "ok" means Apple or Google took it, still not that a phone showed it;
 * - "DeviceNotRegistered", on a ticket or on a receipt, means the address is dead;
 * - a whole request that failed with 429 or 5xx, or did not get through, is tried again later.
 */

/** One message for one phone, as the sending loop hands it over. */
export type Outgoing = {
  to: string;
  title: string;
  body: string;
  /** For the app: the notice's own id, and nothing else. */
  data: { notice: string };
  urgent: boolean;
  /** Not worth delivering after this. */
  expiresAt: Date | null;
  sound: string | null;
  channelId: string;
};

/** What the service said about one message it was handed. */
export type Taken =
  | { kind: "taken"; ticketId: string }
  /** The address is dead: that phone is ended. */
  | { kind: "dead" }
  /** Refused for another reason (too big, the project's keys): the phone stays. */
  | { kind: "refused"; reason: string };

/** What became of a message the service took. `null` for a ticket it has no word about yet. */
export type Receipt = { kind: "accepted" } | { kind: "dead" } | { kind: "slower"; reason: string } | { kind: "refused"; reason: string };

/** The whole request did not get through, or the service is busy: tried again later, more slowly. */
export class ServiceBusy extends Error {}

export type Transport = {
  /** Hands over at most `BATCH` messages. One answer for each, in the order given. Throws `ServiceBusy` when the whole request should be tried again. */
  send(messages: Outgoing[]): Promise<Taken[]>;
  /** Asks what became of what was taken. Tickets the service has no word about are left out. */
  receipts(ticketIds: string[]): Promise<Map<string, Receipt>>;
};

/** Expo takes at most 100 messages in one request, and answers about at most 1000 tickets. */
export const BATCH = 100;
export const RECEIPT_BATCH = 1000;

/** How long one request to the service may take. Kept well under a helper's hold on a row (phone-notices.ts). */
export const REQUEST_MS = 10_000;

const SEND_URL = "https://exp.host/--/api/v2/push/send";
const RECEIPTS_URL = "https://exp.host/--/api/v2/push/getReceipts";

/** Whether sending is switched on at all. Without it, nothing leaves this server. */
export function phoneNoticesConfigured(): boolean {
  return process.env.PHONE_NOTICES === "on";
}

function headers(): Record<string, string> {
  // Expo asks for a token only where the project switched that on.
  const token = process.env.EXPO_ACCESS_TOKEN;
  return { accept: "application/json", "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) };
}

type ExpoTicket = { status?: string; id?: string; message?: string; details?: { error?: string } };

async function post(url: string, body: unknown): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, { method: "POST", headers: headers(), body: JSON.stringify(body), signal: AbortSignal.timeout(REQUEST_MS) });
  } catch (error) {
    throw new ServiceBusy(error instanceof Error ? error.name : "the request did not get through");
  }
  if (response.status === 429 || response.status >= 500) throw new ServiceBusy(`the service answered ${response.status}`);
  const json: unknown = await response.json().catch(() => null);
  // Any other refusal of the whole request will not mend itself (a malformed request, the project's keys).
  if (!response.ok) throw new Error(`the service refused the request (${response.status})`);
  return json;
}


export const expoTransport: Transport = {
  async send(messages) {
    const json = await post(
      SEND_URL,
      messages.map((message) => ({
        to: message.to,
        title: message.title,
        body: message.body,
        data: message.data,
        // The moment itself, in seconds since 1970: the service drops what it could not deliver by then.
        ...(message.expiresAt ? { expiration: Math.floor(message.expiresAt.getTime() / 1000) } : {}),
        priority: message.urgent ? "high" : "default",
        channelId: message.channelId,
        ...(message.sound ? { sound: message.sound } : {}),
        ...(message.urgent ? { interruptionLevel: "time-sensitive" } : {}),
      })),
    );
    const tickets = (json as { data?: unknown } | null)?.data;
    if (!Array.isArray(tickets) || tickets.length !== messages.length) throw new Error("the service's answer does not match what was sent");
    return (tickets as (ExpoTicket | null)[]).map((ticket): Taken => {
      if (ticket?.status === "ok" && typeof ticket.id === "string") return { kind: "taken", ticketId: ticket.id };
      // Neither a taking nor a refusal in the service's own words: the answer is not applied, and the row is tried again.
      if (ticket?.status !== "error") throw new Error("the service's answer holds a ticket that is neither taken nor refused");
      if (ticket.details?.error === "DeviceNotRegistered") return { kind: "dead" };
      return { kind: "refused", reason: ticket.details?.error ?? "refused" };
    });
  },
  async receipts(ticketIds) {
    const json = await post(RECEIPTS_URL, { ids: ticketIds });
    const data = (json as { data?: unknown } | null)?.data;
    const found = new Map<string, Receipt>();
    if (data === null || typeof data !== "object") return found;
    for (const [id, receipt] of Object.entries(data as Record<string, ExpoTicket | null>)) {
      // An entry that says neither "ok" nor "error" is no word at all: that ticket is asked about again later.
      if (receipt?.status !== "ok" && receipt?.status !== "error") continue;
      if (receipt.status === "ok") found.set(id, { kind: "accepted" });
      else if (receipt.details?.error === "DeviceNotRegistered") found.set(id, { kind: "dead" });
      else if (receipt.details?.error === "MessageRateExceeded") found.set(id, { kind: "slower", reason: "MessageRateExceeded" });
      else found.set(id, { kind: "refused", reason: receipt.details?.error ?? "refused" });
    }
    return found;
  },
};
