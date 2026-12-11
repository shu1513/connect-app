# Connect

A web app where a customer pays for a private one-to-one video call with a host.

Built so far:

1. **Video call with trustworthy time tracking.** Plan: [plans/01-video-call.md](plans/01-video-call.md).
2. **Payments** (development only, in Stripe's test mode). Plan: [plans/02-payments.md](plans/02-payments.md).

**License:** all rights reserved. This code is published to be read, not reused. See [LICENSE](LICENSE).

## Running it on this computer

Two programs need to be running, each in its own terminal window:

```bash
npm run dev      # the website, at http://localhost:3000
npm run worker   # the helper that closes rooms at their end time
```

The database is Postgres (database name `influencer_app`). Settings and secrets live in
`.env.local`, which is never saved to version history.

A third program, the hidden member (`quality-member/`, plan 77), is only needed to try the
record of each person's connection during a call. Its switch at `/admin/connection` starts on
"On" (the founder's decision of 3 December 2026), and the program needs `QUALITY_MEMBER_SECRET`
(32 characters or more) in `.env.local`. `quality-member/README.md` says what it does and how to
start it. While the program does not run, no new grades are saved (grades already saved still
count), a call without a clear record goes to the host, and everything else works as before.

Payments use a Stripe **sandbox**, so no real money moves. The app refuses to start with a live
Stripe key. For Stripe to reach the app while developing, the app needs a public https address
(a tunnel); after that address changes, run `npx tsx scripts/stripe-webhook-setup.ts https://the-address`.
That script asks Stripe for two kinds of messages, about Connect's own account and about hosts' payout
accounts (a payment a host's bank sent back), and saves a signing secret for each. To try the second kind
without a public address: `stripe listen --forward-connect-to localhost:3000/api/stripe/webhook`, with the
secret it prints in `STRIPE_CONNECT_WEBHOOK_SECRET` (see `scripts/payout-came-back-check.ts`).

## Running it online

The founder chose Render (10 December 2026): the website, the helper, the call-quality part and
the database, each on the smallest paid size, about $27 a month together. The file `render.yaml`
describes the four parts; Render reads it and creates them. No secret is in that file: keys of
outside companies are typed into a settings group in Render's dashboard.
`plans/111-going-online-on-render.md` has the steps in order, what was measured, and what is
not built yet. A new version goes online when a person starts it in Render, not at every change.
Stripe's messages for the online website (test mode) are set up with
`npx tsx scripts/stripe-webhook-setup.ts https://creatorblvd.com --online`: it leaves this
computer's entries and `.env.local` alone and writes the two secrets into
`.env.stripe-online.local`, to be pasted into the settings group in Render.

## Test accounts

Anyone can sign up at `/signup`. Four ready-made test accounts also exist: a host, a customer, a
stranger and an admin. Their emails and passwords are in `test-accounts.local.md` (also kept out of
version history). To create them again on a fresh database: `npm run db:migrate` then `npm run seed`.

Emails go into an outbox. The helper sends them through Amazon's email service (Amazon SES,
`plans/110-email-through-amazon.md`) when these five settings are in `.env.local`; without any one of
them, nothing is really sent and the full text is shown on the admin "Emails" page:

- `EMAIL_FROM`: the sending address, on the company's own domain, proven at Amazon;
- `EMAIL_AWS_REGION`: the region of the Amazon account that may send (`us-east-2`);
- `EMAIL_AWS_ACCESS_KEY_ID` and `EMAIL_AWS_SECRET_ACCESS_KEY`: the key of an Amazon user that may
  only send email as that domain (not the face check's user);
- `EMAIL_AWS_CONFIGURATION_SET`: the name of the app's own configuration set at Amazon.

A sixth, `EMAIL_AWS_REPORTS_TOPIC`, is the full name (it starts with `arn:aws:sns:`) of the topic
Amazon publishes its reports to. The topic posts them to `/api/ses/webhook`, so the app learns that an
email was delivered, bounced or marked as spam, and bad addresses are never written to again. The
website and the helper need the same settings: the helper sends, the website receives the reports.

Emails to followers ("Anna is available now", "Anna wrote in her diary", `plans/31`) are switched off
until `FOLLOW_EMAILS_ADDRESS` is set in `.env.local`: the postal address of the sender, which goes on
the last line of those emails. Without it the choices for them are not shown and none is written or
sent.

Google sign-in is switched on by adding `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to `.env.local`.
Without them the Google button is simply not shown.

"Continue with Facebook" (`plans/107-continue-with-facebook.md`) is switched on the same way, by
`FACEBOOK_CLIENT_ID` and `FACEBOOK_CLIENT_SECRET`: the app ID and app secret of the Meta app "Connect
sign in", not of the one hosts connect Instagram with. At Meta, that app's "Valid OAuth Redirect URIs"
must hold `<the website>/api/auth/callback/facebook`.

The admin account logs in with a password plus a 6-digit code from an authenticator app. For the test
admin, `npx tsx scripts/secure-test-admin.ts` sets that up once (with the app running) and saves the
secret in `test-accounts.local.md`; `npx tsx scripts/admin-code.ts` then prints the current code.

The identity check (Stripe Identity) needs a restricted Stripe key with the "sensitive verification
results" permission in `STRIPE_IDENTITY_KEY`, so the app can read "18 or older". Without it the check
runs but nobody passes. `SUPPORT_EMAIL` is the address people are told to write to.

One ID, one account (`plans/86`): the same key also reads the ID's number, and `ID_MARK_KEY` (a random
secret of 32 characters or more, for example `openssl rand -hex 32`) turns it into the scrambled mark
that is kept. Without `ID_MARK_KEY` nobody passes a new check. Never change it once real checks exist:
old marks would no longer match. With Stripe's test keys every check carries the same ID number, so
the account is mixed into a test mark and test accounts do not collide; `ID_MARK_TEST_SHARED=yes`
switches that off, to try a real refusal by hand. `npx tsx scripts/one-id-check.ts` plays the rules out.

The face check before a call (a host with an open report "Someone else took my call", `plans/62`,
part 4) is switched on, and needs Amazon keys to work: `FACE_CHECK_AWS_REGION`,
`FACE_CHECK_AWS_ACCESS_KEY_ID`, `FACE_CHECK_AWS_SECRET_ACCESS_KEY`, `FACE_CHECK_IDENTITY_POOL_ID`
and `FACE_CHECK_AWS_OPT_OUT_ON=yes` (what each is, and what the keys must be allowed to do, is at
the top of `src/lib/safety/face-services.ts`), and a `STRIPE_IDENTITY_KEY` that may also read the
pictures of an identity check. While one of them is missing, a host who is asked for a face check
cannot enter her calls and staff are emailed; the switch on `/admin/reports` turns the check off.
The two pass marks are `FACE_CHECK_LIVENESS_MIN` and `FACE_CHECK_MATCH_MIN` (90 each if not set).

## Checking that it works

```bash
npm test            # the time-counting rule and the entry rules
npm run typecheck   # looks for coding mistakes
npm run lint
```

Testing tools:

- `npx tsx scripts/journey-check.ts` is the whole app as one journey, then a walk over every page. A new
  host signs up, sets up, and their page goes live by itself (nobody approves it: plans/62, part 3); a visitor finds them, picks a time, creates an account and
  lands back on that time; the call happens, both rate, each is in the other's contacts; then a paid
  call with `host@test.local` goes from the card to the charge and the host's payday. After that it
  opens every page as a visitor, a customer, a host and the founder, and checks the top bar, the tab
  title and every link. Needs the app running; the top of the script says what is real and what is
  pretended. Run this one first after any change that touches more than one part of the app.

- `npx tsx scripts/send-test-messages.ts <call-id>` pretends to be LiveKit and sends a realistic
  set of signed "connected / disconnected" messages for a call, so the attendance log and results
  page can be checked without two phones.
- `npx tsx scripts/room-status.ts <call-id>` asks LiveKit who is in a call's room right now.
- `npx tsx scripts/payments-check.ts` runs real payment journeys against the Stripe sandbox and checks
  every result: holds, charges, refunds, cancelling, reviews, declined and foreign cards, two helpers
  charging at once, and recovery after a crash. Add `--payouts` to also check paying hosts (the test
  host must have finished payout setup on the Hosting page first).
- `npx tsx scripts/booking-check.ts` runs real booking journeys against the local database and the
  Stripe sandbox: asking, several people asking for the same time, accepting, declining, time-outs,
  the limits, "never two calls at once", the saved card, the automatic hold, a card that fails, and
  the cut-off. Before running it: stop the helper (it would do some of the steps itself); have
  Stripe test keys in `.env.local`; and have `host@test.local` (from `npm run seed`) with payouts
  set up. Be aware that it **replaces the calendar and weekly hours of `host@test.local`**, and
  that it runs the booking jobs with a pretend clock set days ahead, which ends or cancels any
  other open requests and unpaid bookings in the local database. Use it only on a database whose
  bookings you do not mind losing.
- `npx tsx scripts/notifications-check.ts` runs the notification journeys with a pretend sending
  service: reminders before calls and about requests, the unsubscribe link, and sending (retries,
  failures, bounced addresses, two helpers at once). Needs the app running. Stop the helper first:
  the script runs the reminder writers with a pretend clock, which also writes reminders for any
  other calls in the local database that fall in the shifted windows, and a running helper would
  send those (and this run's emails) if sending is on.
- `npx tsx scripts/now-check.ts` runs the "available now" journeys against the local database and the
  Stripe sandbox: switching availability on and off, which lengths fit, a free call now asked and
  accepted, time-outs, declines and the 15-minute rule, decline and block, a host who leaves while
  someone is waiting, a paid call now with the money held at once,
  and a refused card cancelled at the 2-minute deadline. Same cautions as `booking-check.ts`.
- `npx tsx scripts/extend-check.ts` runs the "adding time during a call" journeys against the local
  database and the Stripe sandbox: a free and a paid call made longer, the two separate holds and
  charges, declined and unanswered requests, what fits before the next call, a refused card, a card
  that was not saved, "End call now" with a request waiting, and every helper job run while a
  request is being paid for. Stop the helper first, and be aware that it runs the helper's jobs with a
  pretend clock set hours ahead, which can end other open requests in the local database. It puts the
  calendar and weekly hours of `host@test.local` back as it found them.
- `npx tsx scripts/verified-check.ts` runs the "only people who have confirmed their ID" journeys
  against the local database and the Stripe sandbox: the host's switch on and off, who can ask for a
  booked call and a call now, a blocked customer, the switch turned on while a request is waiting or
  at the card step, a free host, and the "ID confirmed" mark. Stop the helper first. It puts the
  settings of `host@test.local` back as it found them.
- `npx tsx scripts/ratings-check.ts` runs the ratings, search, contacts and host-notes journeys against the
  local database: which calls can be rated and when, when a rating counts and what an average shows,
  search by name, handle and confirmed social name (and who is never found), contacts, and private
  notes. It makes and removes its own people and calls, and needs neither Stripe nor the app running.
- `npx tsx scripts/auto-pause-check.ts` checks the pause the app makes by itself (plans/52) against the
  local database: the fifth reporter pauses, each thing that makes a report not count, the share for
  a busy account, a lifted pause is a fresh start, and ratings that warn and then pause. It makes
  and removes its own people, and needs neither Stripe nor the app running.
- `npx tsx scripts/follow-check.ts` runs the following journeys against the local database: following
  and unfollowing, the limit, the follow that comes by itself after a call (and every kind of call that
  must not lead to one), blocks in both directions, and the list with who is available now. It makes
  and removes its own people and calls, and needs neither Stripe nor the app running. Stop the
  helper (`npm run worker`) first: it can decide these calls before the script does, and then the
  checks that count them fail. With
  `--app=http://localhost:3000` (the app running, the test accounts seeded) it also asks the app for the
  pages, to see that someone a host has blocked is shown the same as anyone else.
- `npx tsx scripts/follow-emails-check.ts` runs the journeys of the emails to followers against the
  local database, reading what lands in the outbox and sending through a pretend sending service: the
  switch off and on, "available now" a minute after switching on, the hours, who is never written to,
  the limits (also with two things at the same moment), the last look before sending, taking a yes
  back, the stop link, the diary email, and "New in diaries". It makes and removes its own people,
  and needs neither Stripe nor the app running. Stop the helper first.
- `npx tsx scripts/safety-check.ts` runs the safety journeys: the admin's second login step, pausing,
  blocking, "End call now", reports and the founder's actions, the identity check, and the
  stop switches. Needs the app running and the test admin set up as above.
- `npx tsx scripts/end-now-check.ts` runs "End call now" (plans/51 and 57): who pressed, how the call
  is charged in each case (with real holds and charges in the Stripe sandbox), that a report changes
  nothing about the charge, that a refund can still be asked for, and the screen with
  "Report", "Block" and "Neither". Needs the app running (`--app=<address>` if not on port 3000) and
  `test-accounts.local.md` in the folder it is run from.
- `npx tsx scripts/stand-in-check.ts` runs the report "Someone else took my call" (plans/62, part 1):
  who may choose it, that the call's money waits (with real holds in the Stripe sandbox), staff's two
  decisions, the cut-off when nobody decides, a report after the charge, the pause at the second
  customer, a member's call, and what the form, the call's page and staff's pages say; and part 2's
  staff tools: the three things to compare on staff's card, "Take this account off this profile",
  "The ID check was done by someone else", and the box that is ticked before an identity check. Needs
  the app running (`--app=<address>` if not on port 3000), the test admin set up as above, and
  `test-accounts.local.md` in the folder it is run from.
- `npx tsx scripts/report-picture-check.ts` runs the one picture a reporter may add to a report
  (plans/62, part 2): who can add it, only one, only while the report is open, not for two reasons,
  who can load it, that it is gone 6 months after the report is closed, and the report's own page
  with the thank-you. Needs the app running and the test admin, as above; no Stripe.
- `npx tsx scripts/keep-while-open-check.ts` runs "do not delete yet", rule 1 (plan 81): the texts
  of a refund request, the picture of a report and their emails stay past their time while
  something about the same call is still open (a refund request that still needs an answer, an
  open report, an undecided bank dispute), and go at the next round after it. It makes its own
  records and needs neither Stripe nor the running app.
- `npx tsx scripts/kept-for-case-check.ts` runs staff's button "There is a case, keep this" (plan
  81, rule 2): on a closed report found by its number and on a refund request on the call's page;
  that a reason is asked for, that each press is written into the record of staff actions, that
  only staff see or can press it, and that the record stays while it is on and goes after "The
  case is over". Needs the app running and the test admin, as above; no Stripe.
- `npx tsx scripts/quality-member-check.ts` runs the app's side of the hidden member (plan 77,
  part 1): only the program's secret opens its two private addresses; with the switch "off" no
  call is named and nothing is kept; which calls are named on "Record only"; the entry pass
  (hidden, may send nothing, half a minute); which lines are kept; the attendance log never holds
  the hidden member; the record worked out from the lines; removal after 60 days. It needs a
  `_check` database and the app running on it with `QUALITY_MEMBER_SECRET`. No video service.
- `npx tsx scripts/auto-refund-check.ts` runs the refund the app decides by itself (plan 77,
  part 2), with real holds on a test card in Stripe's sandbox: the clear case and what both
  people are told, a call ended early, a call with time added, and every case in which nothing
  new happens and the host decides. It needs a `_check` database and a Stripe test key; the app
  does not have to run. A member's call is not played here (`scripts/member-calls-check.ts`).
- `npx tsx scripts/quality-member-real-check.ts` is the real run: two hidden Chromes are a host
  and a customer on the real call screen, in a real room at the video service, and the real Go
  program joins by itself. Nobody sees a third person, the video service never sends either
  browser the hidden member's name, nothing arrives on the switched-off streams, a choppy host is
  recorded as poor, the switch "off" makes it leave, the room closes as before, and a room closed
  by "End call now" is not brought back. It needs the same as `quality-member-check.ts`, plus the
  video service's keys, Go and Google Chrome. About five minutes. **Run it and
  `quality-member-check.ts` after any change to
  `quality-member/`, `src/lib/quality-member/`, the entry pass in `src/lib/video/livekit.ts`, or
  the call screen.**
- `npx tsx scripts/accounts-check.ts` runs real sign-up and profile journeys against the app running
  on this computer: confirming an email, resetting and changing a password, attempt limits, handles,
  a host page going live by itself (plans/62, part 3), social media names, and closing an account.
  It removes the accounts it made.
- The phone apps have their own tools, one for each part of plan 45: `scripts/app-…-check.ts`
  (`app-door-check`, `app-booking-check`, `app-room-check`, `app-earnings-check` and the others).
  Each asks the app running on this computer the way the phone app does, through the addresses under
  `/api/app/`. They empty the attempt limits and turn the founder's switches, so each only runs
  against a database made for checking (`DATABASE_URL` must name one that ends in `_check`), with the
  app running on that same database; the top of each script says what else it needs.
- `npx tsx scripts/app-sweep-check.ts` is the guard that keeps projects, diaries, contributions and
  tips out of the phone apps. It reads everything the app can read as three people, lets a tip, a
  monthly contribution and a diary post really happen, and reads everything again: no phone is
  written anything, and nothing an app is sent changes, except the host's earnings total (as "other
  earnings"). It needs a `_check` database, the app running on it, the Stripe test key, and the
  always-on helper stopped. **Run it after any change to the app's addresses** (`src/app/api/app`,
  `src/lib/app-door`) **and after any change to what makes payments or writes notifications and
  emails** (`src/lib/payments`, `src/lib/contributions`, `src/lib/notifications`,
  `src/lib/follows`): that is where something about a project or a tip could start to reach a phone.
  At its end it names the other scripts that prove the cases it does not play itself (`tip-check`
  and `payments-check` with `--payouts`); the guard is whole only when those are green on the same
  code. On GitHub only its list is checked: `src/lib/app-door/addresses.ts` must name every
  operation under `/api/app/` (`addresses.test.ts`), so a new address cannot be left out of it.

## How changes get in

Every major module follows the same steps:

1. A plan is written (in `plans/`), reviewed, and approved by the founder.
2. The code is built on its own branch and opened as a pull request.
3. An independent review of the code; only the valuable findings are taken.
4. CodeRabbit reviews the pull request. It starts when someone writes the comment `@coderabbitai full review`
   on the pull request; this is done right after the pull request is opened.
5. The automatic checks (`.github/workflows/checks.yml`: lint, types, tests, build) must be green.
6. Only then is it merged into `main`.

## Where things are

| What | Where |
| --- | --- |
| The counting rule (host time, customer time, time together) | `src/lib/attendance/calc.ts` |
| When a room is open, and who may enter | `src/lib/calls.ts` |
| Adding time during a call: the timing rules, what fits, the price | `src/lib/extend/rules.ts` |
| Adding time during a call: asking, accepting, declining, the helper's clean-up | `src/lib/extend/extend.ts` |
| "The payment of this call" when a call has several payments | `src/lib/payments/own.ts` |
| The identity check, and which customers have passed it (the "ID confirmed" mark) | `src/lib/safety/identity.ts` |
| The host's "only people who have confirmed their ID" switch, and the rule every request passes | `setVerifiedOnly` and `checkMayAsk` in `src/lib/booking/bookings.ts` |
| Everything that talks to LiveKit | `src/lib/video/livekit.ts` |
| The join check (hands out entry passes) | `src/app/api/calls/[id]/token/route.ts` |
| The attendance log (receives LiveKit's messages) | `src/app/api/livekit/webhook/route.ts` |
| The always-on helper (closes rooms, runs the payment jobs) | `worker/closer.ts`, `src/lib/video/closing.ts` |
| The hidden member: the program that joins each call and is told each person's connection grade | `quality-member/main.go` |
| The hidden member: its switch, which calls it may join, which lines are kept, the record | `src/lib/quality-member/` |
| The hidden member: the founder's page (the switch and the latest records) | `src/app/admin/connection/page.tsx` |
| The pricing rule (charge, fee split, refunds) | `src/lib/payments/pricing.ts` |
| Payment stages and timing rules (cancelling, holds, paydays) | `src/lib/payments/rules.ts` |
| How "never twice" is guaranteed | `src/lib/payments/operations.ts` |
| The four money actions (charge, release, refund, pay the host) | `src/lib/payments/actions.ts` |
| The scheduled payment work and crash recovery | `src/lib/payments/jobs.ts` |
| Stripe's message inbox | `src/app/api/stripe/webhook/route.ts` |
| Login settings (sign-up, confirmation, Google, attempt limits) | `src/lib/auth.ts` |
| The gate: who may use the app | `src/lib/session.ts` |
| Sending email (saved, not sent, while developing) | `src/lib/email.ts` |
| Handle rules and social media name rules | `src/lib/profiles/handles.ts`, `social.ts` |
| Host profiles, going live by itself (`approveIfReadyIn`), social proof, closing accounts | `src/lib/profiles/profiles.ts` |
| A host's heading (the confirmed account as the big line, the typed name below) | `src/lib/profiles/heading.ts` |
| A host's public page | `src/app/h/[handle]/page.tsx` |
| The rule for open times (weekly hours, breaks, clock changes) | `src/lib/booking/slots.ts` |
| Booking deadlines, limits and stages | `src/lib/booking/rules.ts` |
| Asking for a call, accepting, declining | `src/lib/booking/bookings.ts` |
| The scheduled booking work (time-outs, holds, cut-off) | `src/lib/booking/jobs.ts` |
| A host's calendar settings | `src/lib/booking/calendar.ts` |
| What counts as an admin login | `src/lib/admin-gate.ts`, `src/lib/session.ts` |
| Blocking, reports, the founder's actions, ending a call for safety | `src/lib/safety/` |
| The identity check | `src/lib/safety/identity.ts` |
| The rules of the site (one place) | `src/lib/terms.ts`, shown at `/rules` |
| Sending emails (the outbox, retries, bounces) | `src/lib/notifications/delivery.ts` |
| Reminder emails and the unsubscribe link | `src/lib/notifications/reminders.ts`, `unsubscribe.ts` |
| Which calls can be rated, when a rating counts, what an average shows | `src/lib/ratings/rules.ts` |
| Giving a rating, and the averages | `src/lib/ratings/ratings.ts` |
| When the app pauses an account by itself: the numbers and the sentences | `src/lib/safety/auto-pause-rules.ts` |
| The round that looks for accounts over a line | `src/lib/safety/auto-pause.ts` |
| Search: cleaning what was typed, ordering results | `src/lib/profiles/search-rules.ts` |
| Search: who can be found | `src/lib/profiles/search.ts` |
| People you have talked to, and a host's private notes | `src/lib/people/contacts.ts` |
| The frame of every page: the top bar and the footer | `src/components/site-page.tsx` |
| The front page a visitor sees, and "Your calls" | `src/app/page.tsx` |
| "Come back here after logging in or signing up": what is allowed | `src/lib/safe-next.ts` |
| The email a host gets when their page goes live, or is declined or suspended | `src/lib/profiles/decision-email.ts`, `emails.ts` |
| The "Getting started" list for a new host | the top of `src/app/host/page.tsx` |
| Database tables | `src/db/schema.ts` |
| The rule that refuses overlapping calls for one person | `drizzle/0010_busy_no_overlap.sql` |

## Not done yet

- Real-device tests of the video call on phones, and with two people on camera.
- Going live with real money: this needs the company's own Stripe account and Stripe's approval.
- Before real people sign up: a real email-sending service, real terms and privacy pages, and
  Google sign-in tried with a real Google account.
- Messaging between a customer and a host: researched and left out of the first version
  (`docs/research/messaging/`, and the decision in `docs/module-record.md`).
- How the app looks: it is plain on purpose. A designed look (colours, a logo, photos) is its own piece of work.
- A page listing all of a host's earnings and payouts (today a host sees money one call at a time).
- A receipt by email after a charge: to be switched on in the live Stripe account, which sends its own.
- Adding time during a call, first version: a paid call can only be made longer if its money is held on the
  card saved with the booking, and a bank that wants its own approval step makes the request fail.
