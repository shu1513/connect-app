import { amazonsOwnAddress, messageIsOurs, readReport, readTopicMessage } from "@/lib/notifications/amazon-reports";
import { applyReport } from "@/lib/notifications/provider-events";

/**
 * Amazon's reports about emails we sent: sent, delivered, bounced, marked as spam (plans/110-email-through-amazon.md).
 *
 * Amazon's email service publishes each report to our topic of its notification service, and the topic posts it
 * here. Nothing is believed before the message is shown to be Amazon's own, from our own topic, whose full name is
 * the setting EMAIL_AWS_REPORTS_TOPIC, and no more than two hours old by its own signed time. What a report then does is in provider-events.ts: it marks the email as
 * sent, delivered or bounced; a permanent bounce means we stop writing to that address; a complaint (marked as spam)
 * switches the person's reminders off and stops every email to the address except the sign-in links they ask for
 * themselves (delivery.ts).
 *
 * An error on our side answers with a failure, and the topic posts the message again later. Writing a report down
 * twice changes nothing.
 */
export async function POST(request: Request) {
  const topic = process.env.EMAIL_AWS_REPORTS_TOPIC?.trim() ?? "";
  const message = readTopicMessage(await request.text());
  if (!topic || !message) return new Response("not verified", { status: 400 });
  let ours: boolean;
  try {
    ours = await messageIsOurs(message, topic);
  } catch {
    // Amazon's certificate could not be fetched just now. Not a "no", which would be final: the topic posts again.
    console.warn("[email] a report of the sending service could not be checked just now (Amazon's certificate was not to be had); the topic will post it again");
    return new Response("try again", { status: 503 });
  }
  if (!ours) return new Response("not verified", { status: 400 });

  // The first message a topic sends asks whether we want its messages. Yes, since it is our own topic asking: the
  // answer is given at Amazon's own address, which the signed message names.
  if (message.Type === "SubscriptionConfirmation") {
    if (!message.SubscribeURL || !amazonsOwnAddress(message.SubscribeURL, topic)) return new Response("not verified", { status: 400 });
    const answer = await fetch(message.SubscribeURL, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!answer.ok) return new Response("could not confirm", { status: 502 });
    console.log("[email] the reports of the sending service are switched on: the topic's question was answered");
    return new Response("ok");
  }
  if (message.Type !== "Notification") {
    console.warn("[email] the topic of the sending service says its messages to this address were stopped");
    return new Response("ok");
  }

  let event: unknown;
  try {
    event = JSON.parse(message.Message);
  } catch {
    // Not a report of the email service (Amazon's own test line, say).
    return new Response("ok");
  }
  const report = readReport(event);
  if (report && !(await applyReport(report))) console.warn(`[email] a report about an email this app does not know (${report.emailId ?? "no label"}) was let go`);
  return new Response("ok");
}
