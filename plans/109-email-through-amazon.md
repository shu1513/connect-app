# Plan 109: Connect's emails go out through Amazon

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
- **After this plan, once Connect has a web domain of its own.** The always-on helper hands the
  email to Amazon, Amazon delivers it, and Amazon tells Connect "delivered", "bounced" or "marked
  as spam". Everything else stays as it was: the one-hour link, the limits per address, the order
  (a sign-in link never waits behind bulk mail), the unsubscribe link in reminders.
- **Nothing a person sees changes.** The emails read the same. Only the company that carries them
  is another one.
- **Resend is gone from the code.** There is one way to send, not two.

What the founder's Amazon account has today (looked at on 10 December 2026, nothing changed):

- In the region "Ohio" it is approved for real sending: 50,000 emails a day, 14 a second.
- Proven web domains: electionssimplified.com and impactperdollar.com. None for Connect, because
  Connect has no web domain yet.
- The "do not write again" list is switched on for the whole account, for bounces and for
  complaints. It holds 7 addresses from the elections site.
- The region "Virginia" is still in test mode. Connect sends from Ohio.

## Whose decision each point is

| Point | Whose |
|---|---|
| Connect sends through Amazon, not Resend | **The founder**, 10 December 2026 |
| The same Amazon account as the elections site | **The founder**, 10 December 2026 |
| The region is Ohio (`us-east-2`) | Fable. It is the only region of the account that is approved for real sending. |
| Resend's code is removed, not kept as a second way | Fable. No Resend account was ever opened, and two ways to send would both have to be kept working. |
| Every email carries its own outbox number as a label, and Amazon's reports are matched by that label | Fable. Amazon's own page on sending errors says to do this, because Amazon's number for an email can be lost with a lost answer. |
| A report about an email that is not yet marked "sent" marks it "sent" (rule 2 below) | Fable. It is what keeps a lost answer from becoming a second copy, now that the service has no memory of its own for this. |
| A second copy of an email is accepted in one rare case (rule 3 below) | Fable. The other choice is to never try again after a lost answer, and then a sign-in link can be lost for good. |
| The rule "a try whose outcome is unknown after a day is not repeated" stays | Fable. The code for notices of new legal terms leans on it. |
| Connect gets its own "configuration set" at Amazon, which uses Amazon's shared "do not write again" list for bounces only (rule 5 below) | Fable. Otherwise a person who once marked an elections email as spam could never get a Connect sign-in link. |
| An address that Amazon refuses because it is on the shared list as bounced counts as bounced for Connect too | Fable. A mailbox that does not exist does not exist for both sites. |
| Connect gets its own Amazon key, which may only send as Connect | Fable. The face check has its own key already; a stolen email key must not be able to do anything else. |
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
- one label, `connect-email`, whose value is the outbox number of the email.

Amazon's package would by itself try a failed call again, up to three times. That is switched off:
every further try goes through the outbox, so that it is counted and written down.

What Amazon's answer means:

| Amazon's answer | What Connect does |
|---|---|
| Accepted, with Amazon's number | "sent"; the number is kept. A sign-in link's text is emptied, as before. |
| "Too many requests" | Not counted as a try. The email waits (one second; one hour if Amazon says the day's allowance is used up) and the batch stops. |
| Refused because of the account or its set-up (sending paused, the domain not proven, the configuration set missing, the key refused) | Tried again later. Somebody has to fix the set-up, and the tries give them time. |
| Refused because of the email itself | "failed", with Amazon's words. |
| A server error, or no answer at all | Outcome unknown. See the rules below. |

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
   the report. It is then never tried again. Amazon's first report ("Send") comes within seconds;
   the first wait before a second try is one minute.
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
  signature versions are accepted.

The first message a topic ever sends asks "do you want these messages?". Connect answers yes by
itself, and only when that message passed both checks.

What each report does:

| Report | What Connect does |
|---|---|
| "Send" | Rule 2 only. |
| "Delivery" | Rule 2, and the email is marked delivered. |
| "Bounce", permanent | Rule 2, the email is marked bounced, and the address is not written to again. |
| "Bounce", temporary or of unknown kind | Rule 2, and the email is marked bounced. The address stays usable. (Amazon reports such a bounce only once it has given up on that email.) |
| "Complaint" | Rule 2, the address is marked as complained, and that person's reminders are switched off. For a complaint "on the account's list" see rule 7. |
| Anything else, or a report without Connect's label | Accepted and let go. |

Delivered and bounced are still only ever set, never emptied, and the take-back lock of plan 46
is taken as before (`src/lib/notifications/provider-events.ts`). The waiting loop for "the report
came before the app saved the service's number" is gone: the email is found by its own number.

### Settings

| Setting | What it is | Who needs it |
|---|---|---|
| `EMAIL_FROM` | The sender, for example `Connect <hello@…>`, on Connect's own proven domain | helper, website |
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

1. **Get a web domain for Connect.** Amazon only sends from a domain that is proven to be yours.
2. **Prove the domain at Amazon** (Amazon SES, region Ohio, "Identities", "Create identity",
   "Domain"). Amazon shows three records; they are added at the company where the domain was
   bought. Also switch on "custom MAIL FROM domain" with a sub-domain such as `mail.` and add its
   two records. That is the record Amazon's warning on the two other sites is about; it helps
   emails land in the inbox.
3. **Make Connect's configuration set** ("Configuration sets", "Create set"), with the
   suppression list set to "override account level settings" and only "Bounces" ticked.
4. **Make Connect's topic** in the notification service (Amazon SNS, region Ohio), and add it to
   the configuration set as an "event destination" for Sends, Deliveries, Bounces and Complaints.
5. **Subscribe Connect's web address to the topic** (`https://<Connect's domain>/api/ses/webhook`).
   Connect confirms by itself.
6. **Make an Amazon user for Connect's email** with one permission, `ses:SendEmail`, on Connect's
   domain and Connect's configuration set, and make a key for it. The key goes into the settings
   above. The secret half is shown once.

Fable can click steps 2 to 5 in the founder's Amazon account if the founder says so. Step 6 makes
a secret key, so the founder does that one.

## How it is checked

- `src/lib/notifications/amazon.test.ts`: how each answer of Amazon is read; the signature check
  of a report (a made-up key stands in for Amazon's); which reports do what.
- `scripts/notifications-check.ts`: the journeys with a pretend sending service, as before, plus:
  a lost answer followed by a report is "sent" and not tried again; a report for an email nobody
  knows records nothing; a bounce "on the account's list" stops the address; a complaint "on the
  account's list" does not mark the person.
- `scripts/dispute-takeback-check.ts`: the reports are now given by the email's own number.

## What is not built, and why (kept up to date)

- **No real email has been sent through Amazon.** It needs a key for Connect (step 6), and a
  sender. Until Connect has a domain, a real try is possible only from a sub-domain of one of the
  founder's two proven domains, to Amazon's own test addresses, and only if the founder says so.
- **No real report has been received.** Amazon's reports need a web address that Amazon can reach
  from outside, which this computer does not have. The signature check is tried with a made-up
  key; the first real report will be the first real proof.
- **Nothing was made in the founder's Amazon account.** Steps 2 to 6 above.
- **Emails to followers** (plan 31, switched off) would better go out from a sub-domain of their
  own, so that complaints about them cannot hurt sign-in links. To decide when they are switched
  on.
