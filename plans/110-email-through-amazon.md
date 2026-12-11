# Plan 110: Connect's emails go out through Amazon

**Status:** Built on 10 December 2026 (see "As built" at the end). No real email has gone out yet:
that waits for the founder's steps at Amazon.

(First written as plan 109. Another session's plan took that number the same day, so this one is 110.)

On 10 December 2026 the founder asked whether signing up with an email address has email
confirmation. It has, since plan 3: a person who signs up with a password cannot sign in before
they open the link in the confirmation email. But no email leaves Connect yet. Every email is
written to the outbox and shown on the admin's "Emails" page, because no sending service is
connected.

The code was written for the sending service Resend (plan 6). Asked which service is best, Fable
and Astra each read the services' own pages and both recommended staying with Resend. The founder
decided otherwise:

> "I want to rewrite for Amazon."

The founder's other site, electionssimplified.com, already sends through Amazon's email service
(Amazon SES). Asked whether Connect should use that same Amazon account or a separate one:

> "Yes, same account"

## For the founder: what changes

Sam signs up for Connect with his email address and a password.

- **Today.** The confirmation email is written to the outbox and stays there. Sam never gets it.
- **After this plan, once the web domain is proven at Amazon.** The always-on helper hands the
  email to Amazon, Amazon delivers it, and Amazon tells Connect "delivered", "bounced" or "marked
  as spam". Everything else stays as it was: the one-hour link, the limits per address, the order
  (a sign-in link never waits behind bulk mail), the unsubscribe link in reminders.
- **Nothing a person sees changes.** The emails read the same. Only the company that carries them
  is another one.
- **Resend is gone from the code.** There is one way to send, not two.

What the founder's Amazon account had when the plan was written (looked at on 10 December 2026;
what was made there later the same day is under "What the founder has to do, in order"):

- In the region "Ohio" it is approved for real sending: 50,000 emails a day, 14 a second.
- Proven web domains: electionssimplified.com and impactperdollar.com. None for Connect yet. The
  founder registered creatorblvd.com the same day (plan 109, at Cloudflare, no records yet); that
  is the domain to prove.
- The "do not write again" list is switched on for the whole account, for bounces and for
  complaints. It holds 7 addresses from the elections site.
- The region "Virginia" is still in test mode. Connect sends from Ohio.

## Whose decision each point is

| Point | Whose |
|---|---|
| Connect sends through Amazon, not Resend | **The founder**, 10 December 2026 |
| The same Amazon account as the elections site | **The founder**, 10 December 2026 |
| The sender's address is `contact@creatorblvd.com` | **The founder**, 10 December 2026 ("how about contact@creatorblvd.com"). The name shown before it, "Creator Blvd", is Fable's: it is the app's name. |
| The region is Ohio (`us-east-2`) | Fable. It is the only region of the account that is approved for real sending. |
| Resend's code is removed, not kept as a second way | Fable. No Resend account was ever opened, and two ways to send would both have to be kept working. |
| Every email carries its own outbox number as a label, and Amazon's reports are matched by that label | Fable. Amazon's own page on sending errors says to do this, because Amazon's number for an email can be lost with a lost answer. |
| A report about an email that is not yet marked "sent" marks it "sent" (rule 2 below) | Fable. It is what keeps a lost answer from becoming a second copy, now that the service has no memory of its own for this. |
| A second copy of an email is accepted in one rare case (rule 3 below) | Fable. The other choice is to never try again after a lost answer, and then a sign-in link can be lost for good. |
| The rule "a try whose outcome is unknown after a day is not repeated" stays | Fable. The code for notices of new legal terms leans on it. |
| Connect gets its own "configuration set" at Amazon, which uses Amazon's shared "do not write again" list for bounces only (rule 5 below) | Fable. Otherwise a person who once marked an elections email as spam could never get a Connect sign-in link. |
| An address that Amazon refuses because it is on the shared list as bounced counts as bounced for Connect too | Fable. A mailbox that does not exist does not exist for both sites. |
| Connect gets its own Amazon key, which may only send as Connect | Fable. The face check has its own key already; a stolen email key must not be able to do anything else. |
| A report changes something only when it names an email of Connect's outbox; the address that is then stopped is the one that email was written to | Fable, after Astra's check. The old code stopped an address before it looked for the email. With an Amazon account shared by two sites that would be wrong. |
| An address kept as "complained" that later bounces for good is kept as "bounced" | Fable, after Astra's check. "Complained" still lets sign-in links through; to a mailbox that is gone, nothing should go. |
| The time an email counts as sent, when a report had to say so, is the time Amazon took it | Fable, after Astra's check. The report can arrive later, and the notices of new legal terms are judged by that time. |
| The newest Privacy Policy draft names Amazon as the company that sends the emails | Fable. The draft named Resend, in brackets, as not yet settled. |

## How it works

### Sending

The outbox and its rules stay as they are (`src/lib/email.ts`, `src/lib/notifications/delivery.ts`):
one email is claimed at a time, with a lease; expired emails are not sent; addresses that bounced
are not written to; tries are counted and spaced out.

Only the last step changes. Instead of Resend's web address, the helper calls Amazon's `SendEmail`
(version 2 of its interface, through Amazon's own package `@aws-sdk/client-sesv2`, the sister of
the package the face check uses already). Each call carries:

- the sender (`EMAIL_FROM`), the one receiver, the support address as "reply to";
- the subject and the plain text, both marked as UTF-8, so that a name like "José" arrives whole;
- the extra headers of the email (the one-click unsubscribe headers of reminders);
- the name of Connect's configuration set;
- one label, `outbox-email`, whose value is the outbox number of the email.

Amazon's package would by itself try a failed call again (three tries in all). That is switched off:
every further try goes through the outbox, so that it is counted and written down.

What Amazon's answer means:

| Amazon's answer | What Connect does |
|---|---|
| Accepted, with Amazon's number | "sent"; the number is kept. A sign-in link's text is emptied, as before. |
| "Too many requests" | Not counted as a try. The email waits (one second; ten minutes if Amazon says the day's allowance is used up) and the batch stops. |
| Refused because of the account or its set-up (sending paused, the domain not proven, the configuration set missing, the key refused) | Tried again later. Somebody has to fix the set-up, and the tries give them time. |
| Refused because of the email itself | "failed", with Amazon's words. |
| A server error, no answer at all, or a call that was broken off before Amazon answered | Outcome unknown. See the rules below. |

Every refusal is written down beginning with the number of Amazon's answer (for example
`400 MessageRejected …`), as Resend's were. The notices of new legal terms use that beginning to
tell "certainly not sent" from "unknown" (`sendRefusedNoticesAgain` in `src/legal/notices.ts`).

### A lost answer: the rules

Resend remembered for 24 hours which emails it had been handed, so asking twice was safe. Amazon
has nothing like it. Its own page says: a call can time out or return a server error after the
email was accepted, and a second call sends a second email.

1. **Reports are matched by the label, never by Amazon's number.** When the answer is lost,
   Connect never learns Amazon's number for that email. The label is Connect's own outbox number,
   so the report is still matched.
2. **A report proves that the email went out.** When any report arrives for an email that the
   outbox does not hold as "sent", it is marked "sent" at that moment, with Amazon's number from
   the report, and with the time Amazon took it as the time it was sent. It is then never tried
   again. Amazon's first report ("Send") comes within seconds; the first wait before a second try
   is one minute. The helper writes only while it holds the email as "being sent", so its own
   late answer cannot write over the report.
3. **What is left.** If the answer is lost, Amazon did accept the email, and no report arrives
   before the next try, the person gets the same email twice. For a sign-in link, a reminder or a
   notice that is harmless: both copies say the same. A report of delivery for either copy counts
   for the email; a bounce of either copy counts as a bounce.
4. **The one-day rule stays.** A try whose outcome is still unknown after 23 hours is not
   repeated; by then a report would have come. An admin looks at it.

### Amazon's "do not write again" list

Amazon keeps one list for the whole account. Connect keeps its own two lists already (bounced:
never written to again; complained: only the sign-in links the person asks for themselves).

5. **Connect's configuration set overrides the account's setting: bounces only.** So Amazon stops
   Connect's email to an address on the shared list as bounced, and lets Connect's email through
   to an address that is there for a complaint. Whether such a person gets an email is then
   decided by Connect's own rule, as before.
6. **Amazon stops an email because the address is on the shared list as bounced.** Amazon accepts
   the call and then reports a bounce of the kind "on the account's list". Connect treats it like
   any permanent bounce: the email did not arrive, and the address is not written to again.
7. **Amazon stops an email because of a complaint on the shared list.** This cannot happen while
   rule 5 is set at Amazon. If it does (somebody changed the setting), the email is marked as not
   arrived, and the person is not marked as having complained: the complaint may have been about
   the other site.

### Amazon's reports

Amazon does not call Connect directly. It publishes each report to a "topic" of its notification
service (Amazon SNS), and the topic passes it on to a web address of Connect:
`/api/ses/webhook` (new; `/api/resend/webhook` is removed).

Before anything is believed, each message is checked:

- its topic must be Connect's own (`EMAIL_AWS_REPORTS_TOPIC`); without that setting every message
  is refused;
- its signature must be Amazon's: the certificate is fetched only from Amazon's own address for
  the notification service (`https://sns.<region>.amazonaws.com/…`), and both of Amazon's
  signature versions are accepted;
- its own time, which is part of what Amazon signed, must be no more than two hours old. The
  topic repeats a message for an hour at most, so every real one gets through, and a real
  message somebody kept a copy of cannot be posted again later. (The old service's check had
  such a limit; an automatic security review of the commit noticed that the new one did not.)
  A list of the messages already seen was suggested too and not built: writing the same report
  down twice changes nothing, and the topic itself may post a message twice.

When Amazon's certificate cannot be fetched at that moment, Connect answers "try again" and the
topic posts the message once more. A plain "no" would be final for the topic.

The first message a topic ever sends asks "do you want these messages?". Connect answers yes by
itself, and only when that message passed both checks.

What each report does:

| Report | What Connect does |
|---|---|
| "Send" | Rule 2 only. |
| "Delivery" | Rule 2, and the email is marked delivered. |
| "Bounce", permanent | Rule 2, the email is marked bounced, and the address is not written to again. |
| "Bounce", temporary or of unknown kind | Rule 2, and the email is marked bounced. The address stays usable. (Amazon reports such a bounce only once it has given up on that email.) |
| "Complaint" | Rule 2, the address is marked as complained, and that person's reminders are switched off. For a complaint "on the account's list" see rule 7. A report of the kind "not spam" (an email was taken out of the spam folder) is rule 2 only. |
| "Reject" (Amazon took the email and then refused to send it) | Rule 2, and the email is marked as not arrived. |
| Anything else | Rule 2 only. |
| A report without Connect's label, or with the number of an email the outbox does not hold | Accepted and let go. Nothing is stopped and nobody's reminders are touched: the other site's emails are none of Connect's business. |

Delivered and bounced are still only ever set, never emptied, and the take-back lock of plan 46
is taken as before (`src/lib/notifications/provider-events.ts`). The waiting loop for "the report
came before the app saved the service's number" is gone: the email is found by its own number.

### Settings

| Setting | What it is | Who needs it |
|---|---|---|
| `EMAIL_FROM` | The sender, on Connect's own proven domain: `Creator Blvd <contact@creatorblvd.com>` (the founder chose the address) | helper, website |
| `EMAIL_AWS_REGION` | `us-east-2` | helper, website |
| `EMAIL_AWS_ACCESS_KEY_ID`, `EMAIL_AWS_SECRET_ACCESS_KEY` | The key of an Amazon user that may only send as Connect | helper, website |
| `EMAIL_AWS_CONFIGURATION_SET` | The name of Connect's configuration set | helper, website |
| `EMAIL_AWS_REPORTS_TOPIC` | The full name (ARN) of Connect's topic | website |

Sending is "set up" when the first five are there. Without them nothing leaves, and the admin's
"Emails" page shows the texts, as today. (The website needs the sending settings too: the admin's
"Send a test email" page asks whether sending is set up.)

### The legal texts

- A new draft of the Privacy Policy, version 2026-12-12: in the list of companies that work for
  Connect, the line `[EMAIL PROVIDER: Resend]` becomes "Amazon Web Services (Amazon Simple Email
  Service)". Nothing else changes. A draft follows a draft; nothing was in force.
- `docs/for-the-lawyer.md` names Amazon for email in the point about outside companies, and says
  that Amazon keeps a list of addresses that bounced, shared by the founder's two sites.

## What the founder has to do, in order

None of this is needed to build and test the code. All of it is needed before the first real
email.

1. **A web domain for the app.** Done on 10 December 2026: creatorblvd.com, registered at
   Cloudflare. Amazon only sends from a domain that is proven to be yours.
2. **Prove the domain at Amazon.** Done on 10 December 2026, by Fable in the founder's Amazon
   account and at Cloudflare, after the founder's "Yes, do steps 1 and 2". Amazon shows
   creatorblvd.com as "Verified", with its signing check (DKIM) and its `mail.` sub-domain
   ("custom MAIL FROM domain", `mail.creatorblvd.com`) both "Successful". Six records were added
   at Cloudflare, under "DNS", all with the cloud grey ("DNS only"): Amazon's three signing
   records, the two records of `mail.creatorblvd.com`, and one record `_dmarc` with the mildest
   setting Amazon suggests (`v=DMARC1; p=none;`: receivers are told nothing is to be refused).
3. **Make Connect's configuration set.** Done the same day. Its name is `connect`, so
   `EMAIL_AWS_CONFIGURATION_SET=connect`. Its suppression list is set to "override account level
   settings", switched on, "Bounces only".
4. **Make Connect's topic.** Done the same day. A "Standard" topic in Ohio, `connect-email-reports`,
   so `EMAIL_AWS_REPORTS_TOPIC=arn:aws:sns:us-east-2:010526261460:connect-email-reports`. The set
   `connect` publishes to it through an event destination named `connect-reports`, for Sends,
   Rejects, Deliveries, Hard bounces and Complaints. The topic's access policy got one added
   statement: Amazon's email service (`ses.amazonaws.com`) may publish, only for this account and
   only for the set `connect`. The topic has no subscription yet (step 5).
5. **Subscribe Connect's web address to the topic** (`https://<the app's domain>/api/ses/webhook`,
   protocol HTTPS, "raw message delivery" left off), after the app runs there with the setting of
   step 4. Connect confirms by itself. Open: it needs the app online at its real address.
6. **Make an Amazon user for Connect's email, and its key.** The user is made (10 December 2026,
   by Fable, after the founder's "Yes, create it"): `connect-ses-sender`, with no password and no
   sign-in to Amazon's website. Its one permission, `connect-ses-send-only`, allows
   `ses:SendEmail` on Connect's domain
   (`arn:aws:ses:us-east-2:010526261460:identity/creatorblvd.com`) and Connect's configuration set
   (`arn:aws:ses:us-east-2:010526261460:configuration-set/connect`), nothing else. The founder
   made its key the same day ("Create access key" on the user's page). Its two halves go into
   `EMAIL_AWS_ACCESS_KEY_ID` and `EMAIL_AWS_SECRET_ACCESS_KEY`. The key is kept in a private file
   on the founder's computer, outside this project, and is not in the local test settings: with
   it there, the local app would really write to the test accounts' made-up addresses, and those
   bounces would count against the Amazon account both sites share. Open: the six settings go
   into the hosting settings when the app goes online.

The sender's address is `contact@creatorblvd.com` | **The founder**, 10 December 2026 ("how about contact@creatorblvd.com"). The name shown before it, "Creator Blvd", is Fable's: it is the app's name. |
| The region is Ohio (`us-east-2`) | Fable. It is the only region of the account that is approved for real sending. |
| Resend's code is removed, not kept as a second way | Fable. No Resend account was ever opened, and two ways to send would both have to be kept working. |
| Every email carries its own outbox number as a label, and Amazon's reports are matched by that label | Fable. Amazon's own page on sending errors says to do this, because Amazon's number for an email can be lost with a lost answer. |
| A report about an email that is not yet marked "sent" marks it "sent" (rule 2 below) | Fable. It is what keeps a lost answer from becoming a second copy, now that the service has no memory of its own for this. |
| A second copy of an email is accepted in one rare case (rule 3 below) | Fable. The other choice is to never try again after a lost answer, and then a sign-in link can be lost for good. |
| The rule "a try whose outcome is unknown after a day is not repeated" stays | Fable. The code for notices of new legal terms leans on it. |
| Connect gets its own "configuration set" at Amazon, which uses Amazon's shared "do not write again" list for bounces only (rule 5 below) | Fable. Otherwise a person who once marked an elections email as spam could never get a Connect sign-in link. |
| An address that Amazon refuses because it is on the shared list as bounced counts as bounced for Connect too | Fable. A mailbox that does not exist does not exist for both sites. |
| Connect gets its own Amazon key, which may only send as Connect | Fable. The face check has its own key already; a stolen email key must not be able to do anything else. |
| A report changes something only when it names an email of Connect's outbox; the address that is then stopped is the one that email was written to | Fable, after Astra's check. The old code stopped an address before it looked for the email. With an Amazon account shared by two sites that would be wrong. |
| An address kept as "complained" that later bounces for good is kept as "bounced" | Fable, after Astra's check. "Complained" still lets sign-in links through; to a mailbox that is gone, nothing should go. |
| The time an email counts as sent, when a report had to say so, is the time Amazon took it | Fable, after Astra's check. The report can arrive later, and the notices of new legal terms are judged by that time. |
| The newest Privacy Policy draft names Amazon as the company that sends the emails | Fable. The draft named Resend, in brackets, as not yet settled. |

## How it works

### Sending

The outbox and its rules stay as they are (`src/lib/email.ts`, `src/lib/notifications/delivery.ts`):
one email is claimed at a time, with a lease; expired emails are not sent; addresses that bounced
are not written to; tries are counted and spaced out.

Only the last step changes. Instead of Resend's web address, the helper calls Amazon's `SendEmail`
(version 2 of its interface, through Amazon's own package `@aws-sdk/client-sesv2`, the sister of
the package the face check uses already). Each call carries:

- the sender (`EMAIL_FROM`), the one receiver, the support address as "reply to";
- the subject and the plain text, both marked as UTF-8, so that a name like "José" arrives whole;
- the extra headers of the email (the one-click unsubscribe headers of reminders);
- the name of Connect's configuration set;
- one label, `outbox-email`, whose value is the outbox number of the email.

Amazon's package would by itself try a failed call again (three tries in all). That is switched off:
every further try goes through the outbox, so that it is counted and written down.

What Amazon's answer means:

| Amazon's answer | What Connect does |
|---|---|
| Accepted, with Amazon's number | "sent"; the number is kept. A sign-in link's text is emptied, as before. |
| "Too many requests" | Not counted as a try. The email waits (one second; ten minutes if Amazon says the day's allowance is used up) and the batch stops. |
| Refused because of the account or its set-up (sending paused, the domain not proven, the configuration set missing, the key refused) | Tried again later. Somebody has to fix the set-up, and the tries give them time. |
| Refused because of the email itself | "failed", with Amazon's words. |
| A server error, no answer at all, or a call that was broken off before Amazon answered | Outcome unknown. See the rules below. |

Every refusal is written down beginning with the number of Amazon's answer (for example
`400 MessageRejected …`), as Resend's were. The notices of new legal terms use that beginning to
tell "certainly not sent" from "unknown" (`sendRefusedNoticesAgain` in `src/legal/notices.ts`).

### A lost answer: the rules

Resend remembered for 24 hours which emails it had been handed, so asking twice was safe. Amazon
has nothing like it. Its own page says: a call can time out or return a server error after the
email was accepted, and a second call sends a second email.

1. **Reports are matched by the label, never by Amazon's number.** When the answer is lost,
   Connect never learns Amazon's number for that email. The label is Connect's own outbox number,
   so the report is still matched.
2. **A report proves that the email went out.** When any report arrives for an email that the
   outbox does not hold as "sent", it is marked "sent" at that moment, with Amazon's number from
   the report, and with the time Amazon took it as the time it was sent. It is then never tried
   again. Amazon's first report ("Send") comes within seconds; the first wait before a second try
   is one minute. The helper writes only while it holds the email as "being sent", so its own
   late answer cannot write over the report.
3. **What is left.** If the answer is lost, Amazon did accept the email, and no report arrives
   before the next try, the person gets the same email twice. For a sign-in link, a reminder or a
   notice that is harmless: both copies say the same. A report of delivery for either copy counts
   for the email; a bounce of either copy counts as a bounce.
4. **The one-day rule stays.** A try whose outcome is still unknown after 23 hours is not
   repeated; by then a report would have come. An admin looks at it.

### Amazon's "do not write again" list

Amazon keeps one list for the whole account. Connect keeps its own two lists already (bounced:
never written to again; complained: only the sign-in links the person asks for themselves).

5. **Connect's configuration set overrides the account's setting: bounces only.** So Amazon stops
   Connect's email to an address on the shared list as bounced, and lets Connect's email through
   to an address that is there for a complaint. Whether such a person gets an email is then
   decided by Connect's own rule, as before.
6. **Amazon stops an email because the address is on the shared list as bounced.** Amazon accepts
   the call and then reports a bounce of the kind "on the account's list". Connect treats it like
   any permanent bounce: the email did not arrive, and the address is not written to again.
7. **Amazon stops an email because of a complaint on the shared list.** This cannot happen while
   rule 5 is set at Amazon. If it does (somebody changed the setting), the email is marked as not
   arrived, and the person is not marked as having complained: the complaint may have been about
   the other site.

### Amazon's reports

Amazon does not call Connect directly. It publishes each report to a "topic" of its notification
service (Amazon SNS), and the topic passes it on to a web address of Connect:
`/api/ses/webhook` (new; `/api/resend/webhook` is removed).

Before anything is believed, each message is checked:

- its topic must be Connect's own (`EMAIL_AWS_REPORTS_TOPIC`); without that setting every message
  is refused;
- its signature must be Amazon's: the certificate is fetched only from Amazon's own address for
  the notification service (`https://sns.<region>.amazonaws.com/…`), and both of Amazon's
  signature versions are accepted;
- its own time, which is part of what Amazon signed, must be no more than two hours old. The
  topic repeats a message for an hour at most, so every real one gets through, and a real
  message somebody kept a copy of cannot be posted again later. (The old service's check had
  such a limit; an automatic security review of the commit noticed that the new one did not.)
  A list of the messages already seen was suggested too and not built: writing the same report
  down twice changes nothing, and the topic itself may post a message twice.

When Amazon's certificate cannot be fetched at that moment, Connect answers "try again" and the
topic posts the message once more. A plain "no" would be final for the topic.

The first message a topic ever sends asks "do you want these messages?". Connect answers yes by
itself, and only when that message passed both checks.

What each report does:

| Report | What Connect does |
|---|---|
| "Send" | Rule 2 only. |
| "Delivery" | Rule 2, and the email is marked delivered. |
| "Bounce", permanent | Rule 2, the email is marked bounced, and the address is not written to again. |
| "Bounce", temporary or of unknown kind | Rule 2, and the email is marked bounced. The address stays usable. (Amazon reports such a bounce only once it has given up on that email.) |
| "Complaint" | Rule 2, the address is marked as complained, and that person's reminders are switched off. For a complaint "on the account's list" see rule 7. A report of the kind "not spam" (an email was taken out of the spam folder) is rule 2 only. |
| "Reject" (Amazon took the email and then refused to send it) | Rule 2, and the email is marked as not arrived. |
| Anything else | Rule 2 only. |
| A report without Connect's label, or with the number of an email the outbox does not hold | Accepted and let go. Nothing is stopped and nobody's reminders are touched: the other site's emails are none of Connect's business. |

Delivered and bounced are still only ever set, never emptied, and the take-back lock of plan 46
is taken as before (`src/lib/notifications/provider-events.ts`). The waiting loop for "the report
came before the app saved the service's number" is gone: the email is found by its own number.

### Settings

| Setting | What it is | Who needs it |
|---|---|---|
| `EMAIL_FROM` | The sender, on Connect's own proven domain: `Creator Blvd <contact@creatorblvd.com>` (the founder chose the address) | helper, website |
| `EMAIL_AWS_REGION` | `us-east-2` | helper, website |
| `EMAIL_AWS_ACCESS_KEY_ID`, `EMAIL_AWS_SECRET_ACCESS_KEY` | The key of an Amazon user that may only send as Connect | helper, website |
| `EMAIL_AWS_CONFIGURATION_SET` | The name of Connect's configuration set | helper, website |
| `EMAIL_AWS_REPORTS_TOPIC` | The full name (ARN) of Connect's topic | website |

Sending is "set up" when the first five are there. Without them nothing leaves, and the admin's
"Emails" page shows the texts, as today. (The website needs the sending settings too: the admin's
"Send a test email" page asks whether sending is set up.)

### The legal texts

- A new draft of the Privacy Policy, version 2026-12-12: in the list of companies that work for
  Connect, the line `[EMAIL PROVIDER: Resend]` becomes "Amazon Web Services (Amazon Simple Email
  Service)". Nothing else changes. A draft follows a draft; nothing was in force.
- `docs/for-the-lawyer.md` names Amazon for email in the point about outside companies, and says
  that Amazon keeps a list of addresses that bounced, shared by the founder's two sites.

## What the founder has to do, in order

None of this is needed to build and test the code. All of it is needed before the first real
email.

1. **A web domain for the app.** Done on 10 December 2026: creatorblvd.com, registered at
   Cloudflare. Amazon only sends from a domain that is proven to be yours.
2. **Prove the domain at Amazon.** Done on 10 December 2026, by Fable in the founder's Amazon
   account and at Cloudflare, after the founder's "Yes, do steps 1 and 2". Amazon shows
   creatorblvd.com as "Verified", with its signing check (DKIM) and its `mail.` sub-domain
   ("custom MAIL FROM domain", `mail.creatorblvd.com`) both "Successful". Six records were added
   at Cloudflare, under "DNS", all with the cloud grey ("DNS only"): Amazon's three signing
   records, the two records of `mail.creatorblvd.com`, and one record `_dmarc` with the mildest
   setting Amazon suggests (`v=DMARC1; p=none;`: receivers are told nothing is to be refused).
3. **Make Connect's configuration set.** Done the same day. Its name is `connect`, so
   `EMAIL_AWS_CONFIGURATION_SET=connect`. Its suppression list is set to "override account level
   settings", switched on, "Bounces only".
4. **Make Connect's topic.** Done the same day. A "Standard" topic in Ohio, `connect-email-reports`,
   so `EMAIL_AWS_REPORTS_TOPIC=arn:aws:sns:us-east-2:010526261460:connect-email-reports`. The set
   `connect` publishes to it through an event destination named `connect-reports`, for Sends,
   Rejects, Deliveries, Hard bounces and Complaints. The topic's access policy got one added
   statement: Amazon's email service (`ses.amazonaws.com`) may publish, only for this account and
   only for the set `connect`. The topic has no subscription yet (step 5).
5. **Subscribe Connect's web address to the topic** (`https://<the app's domain>/api/ses/webhook`,
   protocol HTTPS, "raw message delivery" left off), after the app runs there with the setting of
   step 4. Connect confirms by itself. Open: it needs the app online at its real address.
6. **Make an Amazon user for Connect's email** with one permission, `ses:SendEmail`, on Connect's
   domain (`arn:aws:ses:us-east-2:010526261460:identity/creatorblvd.com`) and Connect's
   configuration set (`arn:aws:ses:us-east-2:010526261460:configuration-set/connect`), and make a
   key for it. The key goes into the settings above. The secret half is shown once. Open, and the
   founder's: it makes a secret key.

The sender's address is `contact@creatorblvd.com` (the founder, 10 December 2026), so
`EMAIL_FROM=Creator Blvd <contact@creatorblvd.com>`. Amazon needs nothing more for it: every
address at a proven domain may send. Open: nobody can write TO that address yet, because
creatorblvd.com has no mailbox (no record at Cloudflare says where its mail goes). A reply to one
of Connect's emails goes to the support address (`SUPPORT_EMAIL`), which is still the placeholder
`support@connect.example`. Before real people get emails, the founder needs a mailbox, or
Cloudflare's free forwarding to an inbox the founder already reads, and `SUPPORT_EMAIL` set to an
address that arrives there.

The elections site has the same kind of key already: an Amazon user `voteapp-ses-sender` whose one
permission is `ses:SendEmail` (looked at on 10 December 2026, not changed). Its permission names
no domain, so that key could send as creatorblvd.com too; Connect still gets its own (step 6), so
that changing or losing one site's key never stops the other site's emails.

Nothing of the founder's other site was changed
(its topic `voteapp-ses-notifications` and its set `my-first-configuration-set` were left alone).
No real email went out yet: that needs the key of step 6.

## How it is checked

- `src/lib/notifications/amazon.test.ts`: how each answer of Amazon is read; the signature check
  of a report (a made-up key stands in for Amazon's); which reports do what.
- `scripts/notifications-check.ts`: the journeys with a pretend sending service, as before, plus:
  a lost answer followed by a report is "sent" and not tried again; a report for an email nobody
  knows records nothing; a bounce "on the account's list" stops the address; a complaint "on the
  account's list" does not mark the person.
- `scripts/dispute-takeback-check.ts`: the reports are now given by the email's own number.

## What is not built, and why (kept up to date)

- **No real email has been sent through Amazon.** The sender is proven and the key exists since
  10 December 2026 (steps 2 and 6). A first real email, to an address the founder names, is the
  proof that is still missing.
- **No real report has been received.** Amazon's reports need a web address that Amazon can reach
  from outside, which this computer does not have. The signature check is tried with a made-up
  key; the first real report will be the first real proof.
- **The subscription is not made.** Step 5 above: it needs the app online at its real address.
- **Emails to followers** (plan 31, switched off) would better go out from a sub-domain of their
  own, so that complaints about them cannot hurt sign-in links. To decide when they are switched
  on.
- **A notice of new legal terms that bounced still counts as sent.** Astra pointed at it
  (`src/legal/notices.ts`: the count of notices that went out in time reads "sent" only). It was
  so with the old service too, and this plan does not make it more or less so. Whether a notice
  that bounced was "given" is a legal question: it is in `docs/for-the-lawyer.md`, section 64.
  Looked at once more: it can be built in an hour once the lawyer has answered, by leaving out of
  the count every email with a bounce mark.
- **The website needs the sending key only to say "sending is on".** Astra suggested a setting
  without a secret for that, so that only the helper holds the key. Not built: it is one more
  setting to keep right, the old service's key was on both as well, and the key can do one thing
  only (step 6). It can be built when the app is put on its server, if the two are given separate
  settings there.

## Astra's check of the plan (10 December 2026)

Astra read the plan against the code and Amazon's own pages and found the design sound. Taken:

- a report may arrive before the helper's own answer; the report's step does everything the
  helper's would (sent, Amazon's number, the lease released, a sign-in link's text emptied), and
  the helper's late answer then writes nothing;
- the sent time of an email that a report had to mark is Amazon's time, not the report's arrival;
- only "Delivery" marks an email as delivered, and a bounce still wins over a later "Delivery";
- a report is matched to an email of the outbox before any address is stopped or any reminders
  are switched off;
- a complaint "on the account's list" is told apart from a bounce "on the account's list";
- an address kept as "complained" that then bounces for good becomes "bounced";
- the topic must let Amazon's email service publish to it (step 4);
- two facts set right: Amazon's package makes three tries in all, and production access lets an
  account write to any address.

Not taken, with the reasons above under "What is not built": leaving bounced notices out of the
count of notices sent in time, and a setting without a secret for the website.

## Astra's check of the code (10 December 2026)

Astra read the commit against Amazon's pages and the installed package, and found the request to
Amazon, the signature check and the order of a report and the helper's own answer sound. Five
points, all taken:

1. When Amazon's certificate could not be fetched, the message was refused for good, and a real
   bounce could be lost. Now the answer is "try again".
2. The helper's hold on an email (two minutes) was not renewed when the try was counted. After
   slow checks a second helper could pick the same email up while the first was still calling
   Amazon. The old service forgave that; Amazon sends twice. The hold now starts afresh at the
   moment the try is counted.
3. The wait after "the day's allowance is used up" was an hour, as long as a sign-in link lives.
   Now ten minutes, which is what Amazon's page says.
4. Two answers of Amazon were read as "this email is refused for good": one that says Amazon did
   not get the whole call in time, and one that says the call was broken off. The first is tried
   again; the second is written down as "no answer", so that a notice of new legal terms is not
   taken for certainly refused.
5. A report "not spam" was treated as a complaint.

Not taken: checking the chain of Amazon's certificate as well. The certificate is fetched over a
secure connection from Amazon's own address only, and Astra found no way to forge a message.

## CodeRabbit's review (pull request 355)

One point, taken: the topic may post the same report twice, and a complaint posted a second time
switched a person's reminders off again after they had switched them on. Now the reminders are
switched off only when the complaint is new for the address, in one step with keeping it.
CodeRabbit asked for a record of every report already handled; the one step above does what that
would, without a new table. Found by Fable while waiting: a report "Reject" (Amazon took the email
and then refused to send it) now marks the email as not arrived.

## As built (10 December 2026)

- `src/lib/notifications/amazon-send.ts` (new): the call to Amazon, what is handed over, and what
  each failed call means.
- `src/lib/notifications/amazon-reports.ts` (new): whether a posted message is Amazon's and from
  Connect's topic, and what the report in it says. No database in it.
- `src/lib/notifications/provider-events.ts`: a report is written down by the email's own number;
  a report marks an unsent email as sent; `applyReport` stops an address or switches reminders
  off only for an email the outbox holds.
- `src/app/api/ses/webhook/route.ts` (new) in place of `src/app/api/resend/webhook/route.ts`.
- `src/lib/notifications/delivery.ts`: the old service's call is gone; the pause between sends is
  a tenth of a second (Amazon allows the account 14 a second, shared with the other site).
- `package.json`: `@aws-sdk/client-sesv2`.
- Privacy Policy draft 2026-12-12, `docs/for-the-lawyer.md` section 64, the README, the admin's
  "Emails" page.
