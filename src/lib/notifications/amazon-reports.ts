/**
 * Amazon's reports about emails Connect sent: sent, delivered, bounced, marked as spam
 * (plans/110-email-through-amazon.md).
 *
 * Amazon's email service does not call Connect itself. It publishes each report to a topic of its notification
 * service (Amazon SNS), and the topic posts it to src/app/api/ses/webhook/route.ts. This file is the reading of such
 * a message, with no database in it: whether the message is really Amazon's and really from Connect's own topic, and
 * what the report inside it says. What is then written down is in provider-events.ts.
 */
import { createPublicKey, createVerify } from "node:crypto";
import { EMAIL_LABEL } from "./amazon-send";

/** A message as the notification service posts it. */
export type TopicMessage = {
  Type: "Notification" | "SubscriptionConfirmation" | "UnsubscribeConfirmation";
  MessageId: string;
  TopicArn: string;
  Message: string;
  Timestamp: string;
  SignatureVersion: "1" | "2";
  Signature: string;
  SigningCertURL: string;
  Subject?: string;
  Token?: string;
  SubscribeURL?: string;
};

const TYPES = ["Notification", "SubscriptionConfirmation", "UnsubscribeConfirmation"];
const text = (value: unknown): value is string => typeof value === "string" && value.length > 0;

/** The posted text as a message, or null when it does not have a message's shape. */
export function readTopicMessage(raw: string): TopicMessage | null {
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof body !== "object" || body === null) return null;
  const m = body as Record<string, unknown>;
  if (!TYPES.includes(m.Type as string) || !text(m.MessageId) || !text(m.TopicArn) || typeof m.Message !== "string" || !text(m.Timestamp) || !text(m.Signature) || !text(m.SigningCertURL)) return null;
  if (m.SignatureVersion !== "1" && m.SignatureVersion !== "2") return null;
  if (m.Subject !== undefined && typeof m.Subject !== "string") return null;
  // The question "do you want these messages?" and its opposite carry a token and an address to answer at.
  if (m.Type !== "Notification" && (!text(m.Token) || !text(m.SubscribeURL))) return null;
  return m as unknown as TopicMessage;
}

/** The region in a topic's full name ("arn:aws:sns:us-east-2:123456789012:name"), or null. */
function regionOf(topic: string): string | null {
  const parts = topic.split(":");
  return parts.length === 6 && parts[0] === "arn" && parts[2] === "sns" && /^[a-z0-9-]+$/.test(parts[3]) ? parts[3] : null;
}

/** Whether a web address is the notification service's own, in the topic's region. Certificates and answers go nowhere else. */
export function amazonsOwnAddress(address: string, topic: string): boolean {
  const region = regionOf(topic);
  if (!region) return false;
  try {
    const url = new URL(address);
    return url.protocol === "https:" && url.hostname === `sns.${region}.amazonaws.com` && url.port === "" && url.username === "" && url.password === "";
  } catch {
    return false;
  }
}

/**
 * The text Amazon signed: the named fields in this fixed order, each as its name, a line break, its value and a line
 * break (Amazon's page "Verifying the signatures of Amazon SNS messages").
 */
export function signedText(message: TopicMessage): string {
  const fields: (keyof TopicMessage)[] = message.Type === "Notification" ? ["Message", "MessageId", "Subject", "Timestamp", "TopicArn", "Type"] : ["Message", "MessageId", "SubscribeURL", "Timestamp", "Token", "TopicArn", "Type"];
  return fields
    .filter((field) => message[field] !== undefined)
    .map((field) => `${field}\n${message[field]}\n`)
    .join("");
}

const certificates = new Map<string, string>();

/**
 * Amazon's certificate for a signature, kept in memory: Amazon changes it rarely and names a changed one differently.
 * Throws when it cannot be fetched or read just now; only one that can be read is kept.
 */
async function amazonsCertificate(address: string): Promise<string> {
  const kept = certificates.get(address);
  if (kept) return kept;
  const answer = await fetch(address, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!answer.ok) throw new Error(`Amazon's certificate could not be fetched (${answer.status}).`);
  const pem = await answer.text();
  createPublicKey(pem);
  if (certificates.size >= 20) certificates.clear();
  certificates.set(address, pem);
  return pem;
}

/**
 * How old a message may be. The time in a message is signed, and it is the time the report was published: the topic
 * posts a message again for an hour at most when we do not answer (Amazon's own limit for such a plan), always with
 * that first time. So two hours lets every real message through, and a real message that somebody kept a copy of
 * cannot be posted again later, for example to switch a person's reminders off once more.
 */
const OLDEST_MS = 2 * 3_600_000;
const CLOCKS_APART_MS = 5 * 60_000;

/** Whether a message's own, signed time is near enough to now. */
export function recentEnough(message: TopicMessage, now: Date): boolean {
  const published = new Date(message.Timestamp).getTime();
  return !Number.isNaN(published) && published >= now.getTime() - OLDEST_MS && published <= now.getTime() + CLOCKS_APART_MS;
}

/**
 * Whether a message is really Amazon's, really from Connect's own topic, and of now. Without the topic's name
 * nothing is believed. `certificate` is Amazon's own unless a test passes something else.
 *
 * Throws when Amazon's certificate cannot be had just now. That is not "no": the caller answers with a failure, and
 * the topic posts the message again. A plain "no" is final for the topic, and a real bounce would be lost.
 */
export async function messageIsOurs(message: TopicMessage, topic: string, certificate: (address: string) => Promise<string> = amazonsCertificate, now: Date = new Date()): Promise<boolean> {
  if (!topic || message.TopicArn !== topic) return false;
  if (!recentEnough(message, now)) return false;
  if (!amazonsOwnAddress(message.SigningCertURL, topic) || !new URL(message.SigningCertURL).pathname.endsWith(".pem")) return false;
  const pem = await certificate(message.SigningCertURL);
  try {
    const key = createPublicKey(pem);
    return createVerify(message.SignatureVersion === "1" ? "RSA-SHA1" : "RSA-SHA256").update(signedText(message), "utf8").verify(key, message.Signature, "base64");
  } catch {
    return false;
  }
}

/** What one report of Amazon's email service says, in Connect's own words. */
export type Report = {
  /** The email's number in the outbox, from the label it was sent with. Null: not an email of the outbox. */
  emailId: string | null;
  /** Amazon's own number for the email. */
  amazonId: string | null;
  /** When Amazon took the email. */
  acceptedAt: Date | null;
  /** The one address the email went to. */
  address: string | null;
  /** What to mark on the email itself, if anything. Every report also proves that Amazon took the email. */
  mark: "delivered" | "bounced" | null;
  /** What to keep with a bounce. */
  note: string | null;
  /** Set when the address is not to be written to again: the reason to keep. */
  stopAddress: string | null;
  /** The person marked the email as spam. */
  complained: boolean;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** Amazon accepted the email and then did not send it, because the address is on a list it keeps for the account. */
const ON_A_LIST = ["OnAccountSuppressionList", "OnTenantSuppressionList"];

/** A report as Amazon's email service publishes it, read. Null when it is not such a report. */
export function readReport(event: unknown): Report | null {
  if (typeof event !== "object" || event === null) return null;
  const e = event as { eventType?: unknown; mail?: { messageId?: unknown; timestamp?: unknown; destination?: unknown; tags?: Record<string, unknown> }; bounce?: { bounceType?: unknown; bounceSubType?: unknown }; complaint?: { complaintSubType?: unknown; complaintFeedbackType?: unknown } };
  if (typeof e.eventType !== "string" || typeof e.mail !== "object" || e.mail === null) return null;
  const label = e.mail.tags?.[EMAIL_LABEL];
  const labelled = Array.isArray(label) && typeof label[0] === "string" ? label[0] : null;
  const to = Array.isArray(e.mail.destination) && typeof e.mail.destination[0] === "string" ? e.mail.destination[0] : null;
  const accepted = typeof e.mail.timestamp === "string" ? new Date(e.mail.timestamp) : null;
  const report: Report = {
    emailId: labelled && UUID.test(labelled) ? labelled : null,
    amazonId: text(e.mail.messageId) ? e.mail.messageId : null,
    acceptedAt: accepted && !Number.isNaN(accepted.getTime()) ? accepted : null,
    address: to,
    mark: null,
    note: null,
    stopAddress: null,
    complained: false,
  };
  const word = (value: unknown, otherwise: string) => (typeof value === "string" && /^[A-Za-z]{1,40}$/.test(value) ? value : otherwise);
  if (e.eventType === "Delivery") return { ...report, mark: "delivered" };
  if (e.eventType === "Bounce") {
    const kind = word(e.bounce?.bounceType, "Undetermined");
    const subKind = word(e.bounce?.bounceSubType, "");
    // Only a bounce Amazon calls permanent stops us writing to an address: no such mailbox, or an address Amazon
    // already keeps as bounced. A full mailbox or an undetermined bounce is temporary: the next email is tried as usual.
    return { ...report, mark: "bounced", note: `bounced: ${kind} ${subKind}`.trim(), stopAddress: kind === "Permanent" ? `bounced (${subKind || "permanent"})` : null };
  }
  if (e.eventType === "Complaint") {
    // A complaint Amazon kept from an earlier email, maybe one of the founder's other site: this email was not sent,
    // and it says nothing about what the person thinks of Connect.
    if (ON_A_LIST.includes(e.complaint?.complaintSubType as string)) return { ...report, mark: "bounced", note: "not sent: Amazon holds a complaint from this address" };
    // "Not spam" is the opposite: the person, or their mail company, took an email of ours out of the spam folder.
    if (e.complaint?.complaintFeedbackType === "not-spam") return report;
    return { ...report, complained: true };
  }
  // Amazon took the email and then refused to send it (it says: a virus). It did not arrive.
  if (e.eventType === "Reject") return { ...report, mark: "bounced", note: "not sent: Amazon rejected the email after taking it" };
  // "Send" and anything else: nothing to mark beyond the fact that Amazon took the email.
  return report;
}
