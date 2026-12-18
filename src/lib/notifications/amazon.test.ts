import { createSign, generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { amazonsOwnAddress, messageIsOurs, readReport, readTopicMessage, signedText, type TopicMessage } from "./amazon-reports";
import { amazonRequest, EMAIL_LABEL, outcomeOfError, sendingMailbox } from "./amazon-send";

// plans/110-email-through-amazon.md

const TOPIC = "arn:aws:sns:us-east-2:123456789012:connect-email-reports";
const CERTIFICATE = "https://sns.us-east-2.amazonaws.com/SimpleNotificationService-0123456789abcdef.pem";
const EMAIL = "6f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e5f";

/** A made-up key pair stands in for Amazon's: the public half is what Amazon's certificate address would hand out. */
const amazon = generateKeyPairSync("rsa", { modulusLength: 2048, publicKeyEncoding: { type: "spki", format: "pem" }, privateKeyEncoding: { type: "pkcs8", format: "pem" } });
const handsOut = async () => amazon.publicKey;
/** The moment the made-up messages are published and read. */
const NOW = new Date("2026-12-10T12:00:05.000Z");
const ours = (message: TopicMessage, topic = TOPIC, certificate: (address: string) => Promise<string> = handsOut, now = NOW) => messageIsOurs(message, topic, certificate, now);

function signed(fields: Partial<TopicMessage>, version: "1" | "2" = "2"): TopicMessage {
  const message = { Type: "Notification", MessageId: "22b80b92-fdea-4c2c-8f9d-bdfb0c7bf324", TopicArn: TOPIC, Message: "{}", Timestamp: "2026-12-10T12:00:00.000Z", SignatureVersion: version, Signature: "", SigningCertURL: CERTIFICATE, ...fields } as TopicMessage;
  message.Signature = createSign(version === "1" ? "RSA-SHA1" : "RSA-SHA256").update(signedText(message), "utf8").sign(amazon.privateKey, "base64");
  return message;
}

describe("what Amazon is handed for one email", () => {
  it("carries the email's own outbox number as a label, the texts as UTF-8, and the extra headers", () => {
    const request = amazonRequest({ id: EMAIL, to: "sam@example.test", subject: "Your call with José", text: "Hello", headers: { "List-Unsubscribe": "<https://example.test/u>", "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } });
    expect(request.EmailTags).toEqual([{ Name: EMAIL_LABEL, Value: EMAIL }]);
    expect(request.Destination.ToAddresses).toEqual(["sam@example.test"]);
    expect(request.Content.Simple.Subject).toEqual({ Data: "Your call with José", Charset: "UTF-8" });
    expect(request.Content.Simple.Body.Text).toEqual({ Data: "Hello", Charset: "UTF-8" });
    expect(request.Content.Simple.Headers).toEqual([
      { Name: "List-Unsubscribe", Value: "<https://example.test/u>" },
      { Name: "List-Unsubscribe-Post", Value: "List-Unsubscribe=One-Click" },
    ]);
  });

  // plans/145-calls-in-your-own-calendar, part 1: in the form that was tried with real mailboxes on 17 December 2026.
  it("hands over the calendar file of an email about a booked call as an attached file that says whether it invites or cancels", () => {
    const invitation = "BEGIN:VCALENDAR\r\nMETHOD:REQUEST\r\nSUMMARY:Call with José (Creator Blvd)\r\nEND:VCALENDAR\r\n";
    const asked = amazonRequest({ id: EMAIL, to: "sam@example.test", subject: "s", text: "t", headers: {}, calendarFile: invitation });
    expect(asked.Content.Simple.Attachments).toEqual([{ FileName: "invite.ics", RawContent: new TextEncoder().encode(invitation), ContentType: "text/calendar; charset=UTF-8; method=REQUEST", ContentDisposition: "ATTACHMENT" }]);
    // The file arrives whole, letter for letter.
    expect(new TextDecoder().decode(asked.Content.Simple.Attachments?.[0].RawContent)).toBe(invitation);
    // The email itself is as it would be without the file.
    expect(asked.Content.Simple.Body.Text).toEqual({ Data: "t", Charset: "UTF-8" });
    const cancelled = amazonRequest({ id: EMAIL, to: "sam@example.test", subject: "s", text: "t", headers: {}, calendarFile: invitation.replace("METHOD:REQUEST", "METHOD:CANCEL") });
    expect(cancelled.Content.Simple.Attachments?.[0].ContentType).toBe("text/calendar; charset=UTF-8; method=CANCEL");
  });

  it("names the mailbox it sends from, without the name before it, for a calendar file's sender", () => {
    const before = process.env.EMAIL_FROM;
    try {
      process.env.EMAIL_FROM = "Creator Blvd <contact@creatorblvd.com>";
      expect(sendingMailbox()).toBe("contact@creatorblvd.com");
      // The email itself still goes out under the whole sender, name and all, and answers go to the support address.
      expect(amazonRequest({ id: EMAIL, to: "sam@example.test", subject: "s", text: "t", headers: {} }).FromEmailAddress).toBe("Creator Blvd <contact@creatorblvd.com>");
      process.env.EMAIL_FROM = " contact@creatorblvd.com ";
      expect(sendingMailbox()).toBe("contact@creatorblvd.com");
      delete process.env.EMAIL_FROM;
      expect(sendingMailbox()).toBe("notifications@connect.example");
    } finally {
      if (before === undefined) delete process.env.EMAIL_FROM;
      else process.env.EMAIL_FROM = before;
    }
  });

  it("attaches nothing to an email without a calendar file", () => {
    for (const calendarFile of [undefined, null, ""]) expect(amazonRequest({ id: EMAIL, to: "sam@example.test", subject: "s", text: "t", headers: {}, calendarFile }).Content.Simple).not.toHaveProperty("Attachments");
  });

  it("names no list of headers for an email without any", () => {
    expect(amazonRequest({ id: EMAIL, to: "sam@example.test", subject: "s", text: "t", headers: {} }).Content.Simple).not.toHaveProperty("Headers");
  });

  it("uses a label that Amazon accepts: letters, numbers and dashes", () => {
    expect(EMAIL_LABEL).toMatch(/^[A-Za-z0-9_-]{1,256}$/);
    expect(EMAIL).toMatch(/^[A-Za-z0-9_-]{1,256}$/);
  });
});

describe("what a failed call to Amazon means", () => {
  const failure = (name: string, status: number | null, message = "words") => Object.assign(new Error(message), { name, ...(status === null ? {} : { $metadata: { httpStatusCode: status } }) });

  it("a refusal of the email itself is final, and written down beginning with the number of Amazon's answer", () => {
    expect(outcomeOfError(failure("BadRequestException", 400, "Illegal address"))).toEqual({ ok: false, permanent: true, error: "400 BadRequestException Illegal address" });
    expect(outcomeOfError(failure("MessageRejected", 400, "Bad content"))).toMatchObject({ permanent: true, error: "400 MessageRejected Bad content" });
  });

  it("a refusal because of the account or its set-up is tried again later", () => {
    for (const name of ["AccountSuspendedException", "SendingPausedException", "MailFromDomainNotVerifiedException", "LimitExceededException"]) expect(outcomeOfError(failure(name, 400))).toMatchObject({ ok: false, permanent: false });
    expect(outcomeOfError(failure("NotFoundException", 404, "Configuration set does not exist"))).toMatchObject({ permanent: false });
    expect(outcomeOfError(failure("AccessDeniedException", 403))).toMatchObject({ permanent: false });
    expect(outcomeOfError(failure("MessageRejected", 400, "Email address is not verified. The following identities failed the check"))).toMatchObject({ permanent: false });
    expect(outcomeOfError(failure("AccessDeniedException", 403))).not.toHaveProperty("slowDown");
  });

  it("'too many' is a wait, not a try: a second for the pace, an hour for the day's allowance", () => {
    expect(outcomeOfError(failure("TooManyRequestsException", 429, "Maximum sending rate exceeded."))).toMatchObject({ permanent: false, slowDown: 1000 });
    // Ten minutes, not an hour: a sign-in link lives for one hour, and the allowance is counted over the last 24.
    expect(outcomeOfError(failure("TooManyRequestsException", 429, "Daily message quota exceeded."))).toMatchObject({ permanent: false, slowDown: 600_000 });
    expect(outcomeOfError(failure("ThrottlingException", 400, "Rate exceeded"))).toMatchObject({ slowDown: 1000 });
  });

  it("a server error or no answer leaves the outcome unknown, and does not read as a refusal", () => {
    const refused = /^4[0-9][0-9]([^0-9]|$)/; // what `wasRefused` in src/legal/notices.ts looks for
    const server = outcomeOfError(failure("InternalFailure", 500));
    const silent = outcomeOfError(failure("TimeoutError", null, "The operation was aborted due to timeout"));
    expect(server).toEqual({ ok: false, permanent: false, error: "500 InternalFailure words" });
    expect(silent).toEqual({ ok: false, permanent: false, error: "no answer: TimeoutError The operation was aborted due to timeout" });
    expect(refused.test(server.ok ? "" : server.error)).toBe(false);
    expect(refused.test(silent.ok ? "" : silent.error)).toBe(false);
    expect(refused.test("400 BadRequestException Illegal address")).toBe(true);
    // Broken off before Amazon could answer: its number is 400, and still it is no refusal.
    const brokenOff = outcomeOfError(failure("RequestAbortedException", 400, "Request aborted"));
    expect(brokenOff).toEqual({ ok: false, permanent: false, error: "no answer: 400 RequestAbortedException Request aborted" });
    expect(refused.test(brokenOff.ok ? "" : brokenOff.error)).toBe(false);
    // Amazon did not get the whole call in time, or this computer's clock is wrong: tried again.
    expect(outcomeOfError(failure("RequestTimeoutException", 408))).toMatchObject({ ok: false, permanent: false });
    expect(outcomeOfError(failure("RequestExpired", 400))).toMatchObject({ ok: false, permanent: false });
    expect(outcomeOfError("a string, not an error")).toMatchObject({ ok: false, permanent: false });
  });
});

describe("whether a posted message is Amazon's and from our own topic", () => {
  it("a message signed by Amazon for our topic is believed, with either of Amazon's two signature versions", async () => {
    expect(await ours(signed({}), TOPIC, handsOut)).toBe(true);
    expect(await ours(signed({}, "1"), TOPIC, handsOut)).toBe(true);
    expect(await ours(signed({ Subject: "Amazon SES Email Event Notification" }), TOPIC, handsOut)).toBe(true);
  });

  it("the question whether we want the messages is signed over its own fields", async () => {
    const question = signed({ Type: "SubscriptionConfirmation", Token: "2336412f37", SubscribeURL: "https://sns.us-east-2.amazonaws.com/?Action=ConfirmSubscription&Token=2336412f37", Message: "You have chosen to subscribe" });
    expect(signedText(question)).toContain("SubscribeURL\nhttps://sns.us-east-2.amazonaws.com/");
    expect(await ours(question, TOPIC, handsOut)).toBe(true);
    expect(await ours({ ...question, SubscribeURL: "https://sns.us-east-2.amazonaws.com/?Action=ConfirmSubscription&Token=another" }, TOPIC, handsOut)).toBe(false);
  });

  it("a changed message, another topic, or no topic set is not believed", async () => {
    expect(await ours({ ...signed({}), Message: '{"eventType":"Delivery"}' }, TOPIC, handsOut)).toBe(false);
    const other = "arn:aws:sns:us-east-2:123456789012:voteapp-ses-notifications";
    expect(await ours(signed({ TopicArn: other }), TOPIC, handsOut)).toBe(false);
    expect(await ours(signed({}), "", handsOut)).toBe(false);
  });

  it("a certificate is fetched from nowhere but Amazon's own address in the topic's region", async () => {
    let asked = 0;
    const counts = async () => (asked++, amazon.publicKey);
    for (const address of ["https://sns.us-east-2.amazonaws.com.evil.example/x.pem", "http://sns.us-east-2.amazonaws.com/x.pem", "https://sns.us-west-1.amazonaws.com/x.pem", "https://evil.example/sns.us-east-2.amazonaws.com/x.pem", "https://sns.us-east-2.amazonaws.com/x.txt", "not an address"]) {
      expect(await ours(signed({ SigningCertURL: address }), TOPIC, counts)).toBe(false);
    }
    expect(asked).toBe(0);
    expect(amazonsOwnAddress("https://sns.us-east-2.amazonaws.com/?Action=ConfirmSubscription", TOPIC)).toBe(true);
    expect(amazonsOwnAddress("https://user@sns.us-east-2.amazonaws.com/", TOPIC)).toBe(false);
    expect(amazonsOwnAddress("https://sns.us-east-2.amazonaws.com/", "not a topic")).toBe(false);
  });

  it("a signature made with another key is not believed, and neither is a certificate that cannot be read", async () => {
    const stranger = generateKeyPairSync("rsa", { modulusLength: 2048, publicKeyEncoding: { type: "spki", format: "pem" }, privateKeyEncoding: { type: "pkcs8", format: "pem" } });
    expect(await ours(signed({}), TOPIC, async () => stranger.publicKey)).toBe(false);
    expect(await ours(signed({}), TOPIC, async () => "not a certificate")).toBe(false);
  });

  it("a certificate that cannot be fetched just now is not a 'no': the question is asked again", async () => {
    const unreachable = async () => {
      throw new Error("Amazon could not be reached");
    };
    await expect(ours(signed({}), TOPIC, unreachable)).rejects.toThrow("Amazon could not be reached");
    // What is refused for another reason never gets as far as fetching.
    expect(await ours(signed({ TopicArn: "arn:aws:sns:us-east-2:123456789012:another" }), TOPIC, unreachable)).toBe(false);
  });

  it("a real message that is posted again much later is not believed: its signed time is too old", async () => {
    const report = signed({});
    const after = (ms: number) => new Date(new Date(report.Timestamp).getTime() + ms);
    // The topic's own repeats, up to an hour after the first try, get through.
    expect(await ours(report, TOPIC, handsOut, after(61 * 60_000))).toBe(true);
    expect(await ours(report, TOPIC, handsOut, after(2 * 3_600_000 + 1000))).toBe(false);
    // A clock a little behind Amazon's is fine; a message from the future is not.
    expect(await ours(report, TOPIC, handsOut, after(-4 * 60_000))).toBe(true);
    expect(await ours(report, TOPIC, handsOut, after(-6 * 60_000))).toBe(false);
    expect(await ours(signed({ Timestamp: "not a time" }), TOPIC, handsOut, NOW)).toBe(false);
    // The time cannot be moved: it is part of what Amazon signed.
    expect(await ours({ ...report, Timestamp: after(3 * 3_600_000).toISOString() }, TOPIC, handsOut, after(3 * 3_600_000))).toBe(false);
  });

  it("only a text with a message's shape is read at all", () => {
    expect(readTopicMessage(JSON.stringify(signed({})))?.Type).toBe("Notification");
    expect(readTopicMessage("not json")).toBeNull();
    expect(readTopicMessage("[]")).toBeNull();
    expect(readTopicMessage(JSON.stringify({ ...signed({}), SignatureVersion: "3" }))).toBeNull();
    expect(readTopicMessage(JSON.stringify({ ...signed({}), Type: "Something" }))).toBeNull();
    expect(readTopicMessage(JSON.stringify({ ...signed({}), Type: "SubscriptionConfirmation" }))).toBeNull(); // no token, no address
    expect(readTopicMessage(JSON.stringify({ ...signed({}), Subject: 5 }))).toBeNull();
  });
});

describe("what a report of Amazon's email service says", () => {
  const mail = { timestamp: "2026-12-10T12:00:02.012Z", messageId: "0100019aexample-000000", destination: ["sam@example.test"], tags: { "ses:configuration-set": ["connect"], [EMAIL_LABEL]: [EMAIL] } };

  it("every report names the email by its label, with Amazon's number and the time Amazon took it", () => {
    expect(readReport({ eventType: "Send", send: {}, mail })).toEqual({ emailId: EMAIL, amazonId: "0100019aexample-000000", acceptedAt: new Date("2026-12-10T12:00:02.012Z"), address: "sam@example.test", mark: null, note: null, stopAddress: null, complained: false });
  });

  it("a delivery marks the email as delivered", () => {
    expect(readReport({ eventType: "Delivery", delivery: {}, mail })).toMatchObject({ emailId: EMAIL, mark: "delivered", stopAddress: null, complained: false });
  });

  it("a permanent bounce marks the email and stops the address; so does an address Amazon already keeps as bounced", () => {
    expect(readReport({ eventType: "Bounce", bounce: { bounceType: "Permanent", bounceSubType: "General" }, mail })).toMatchObject({ mark: "bounced", note: "bounced: Permanent General", stopAddress: "bounced (General)" });
    expect(readReport({ eventType: "Bounce", bounce: { bounceType: "Permanent", bounceSubType: "OnAccountSuppressionList" }, mail })).toMatchObject({ mark: "bounced", stopAddress: "bounced (OnAccountSuppressionList)" });
  });

  it("a temporary or undetermined bounce marks the email only", () => {
    expect(readReport({ eventType: "Bounce", bounce: { bounceType: "Transient", bounceSubType: "MailboxFull" }, mail })).toMatchObject({ mark: "bounced", note: "bounced: Transient MailboxFull", stopAddress: null });
    expect(readReport({ eventType: "Bounce", bounce: {}, mail })).toMatchObject({ mark: "bounced", note: "bounced: Undetermined", stopAddress: null });
  });

  it("a complaint marks the person, not the email", () => {
    expect(readReport({ eventType: "Complaint", complaint: { complaintFeedbackType: "abuse" }, mail })).toMatchObject({ mark: null, complained: true, stopAddress: null });
  });

  it("'not spam' is the opposite of a complaint: nothing is marked", () => {
    expect(readReport({ eventType: "Complaint", complaint: { complaintFeedbackType: "not-spam" }, mail })).toMatchObject({ emailId: EMAIL, mark: null, complained: false, stopAddress: null });
  });

  it("an email Amazon held back for a complaint it keeps is marked as not arrived, and the person is left alone", () => {
    expect(readReport({ eventType: "Complaint", complaint: { complaintSubType: "OnAccountSuppressionList" }, mail })).toMatchObject({ mark: "bounced", complained: false, stopAddress: null });
  });

  it("an email Amazon took and then refused to send is marked as not arrived", () => {
    expect(readReport({ eventType: "Reject", reject: { reason: "Bad content" }, mail })).toMatchObject({ emailId: EMAIL, mark: "bounced", stopAddress: null, complained: false });
    // A delay is no end: nothing is marked.
    expect(readReport({ eventType: "DeliveryDelay", deliveryDelay: { delayType: "MailboxFull" }, mail })).toMatchObject({ mark: null, stopAddress: null });
  });

  it("a report without our label names no email, and what is no report is not read", () => {
    expect(readReport({ eventType: "Delivery", mail: { ...mail, tags: { "ses:configuration-set": ["connect"] } } })).toMatchObject({ emailId: null });
    expect(readReport({ eventType: "Delivery", mail: { ...mail, tags: { [EMAIL_LABEL]: ["not-a-number-of-the-outbox"] } } })).toMatchObject({ emailId: null });
    expect(readReport("Successfully validated SNS topic for Amazon SES event publishing.")).toBeNull();
    expect(readReport({ notificationType: "AmazonSnsSubscriptionSucceeded" })).toBeNull();
    expect(readReport(null)).toBeNull();
  });
});
