# Connect: record of recommendations and what was built

This is the running record for each module: what was recommended, what the founder decided, what was
actually built, what the reviewers found, how it was checked, and what is still open. It is updated
when a module is merged. The full plan for each module is in `plans/`.

**How each module is made** (the founder's flow):
1. A plan is written with recommendations for each decision. Astra (a second AI reviewer) checks the recommendations. For modules 1 to 4 the founder approved the decisions; from module 5 on, the founder has asked the builder to make the final decisions and record them here.
2. The code is built on its own branch.
3. Astra reviews the code. Only findings that are worth it are fixed; nothing is over-built.
4. CodeRabbit (an automatic reviewer on GitHub) reviews the pull request. Worthwhile findings are fixed.
5. When all automatic checks are green, it is merged.

**Status at a glance**

| Module | Status |
| --- | --- |
| 1. Video call and time tracking | Built and merged. Real two-device tests still needed. |
| 2. Payments | Built and merged (Stripe test area only). |
| 3. Accounts and profiles | Built and merged. |
| 4. Calendar and booking | Built and merged. |
| 5. Safety | Built and merged. Needs a restricted Stripe key to read ages (founder must be logged in to Stripe). On 26 November the call's emergency button became "End call now", with "Report", "Block" and "Neither" after it (`plans/51-end-call-now.md`). |
| 6. Notifications | Built and merged. Real sending needs the Resend account (founder). |
| 7. "Available now" calls | Built and merged. Two-device test done by the founder on 13 November. |
| 7b. Adding time during a call | Built and merged. The founder's two-device test on 14 November ended before time could be added; still to try. |
| 8. Ratings, search, contacts, host notes | Built and merged. |
| 9. Verified customers only | Built and merged. The real ID check in a browser needs the restricted Stripe key (founder). |
| 8b. Messaging | Researched, then left out of the first version (founder, 14 November). On 26 November the founder asked for it to be built: `plans/49-messaging.md`. Built in two parts (the conversation; then reporting, keeping, and switching messages on). On for everyone; the founder has a stop switch. Before real people use it: NCMEC, the lawyer's read, a contact address for the police (founder). The research is kept in `docs/research/messaging/`. |
| Final pass: joining everything together | Built and merged. |
| 10. Connection check before a call | Built and merged. A weak connection, a real iPhone, hotel Wi-Fi and mobile data still need the founder's friend tests. |
| 11. Refund requests, taking the money later, and a record of call quality | Built and merged. A real two-person call on a bad connection and a real card's hold from start to finish still need a friend test; the outside health watcher comes with the hosting. |
| 12. Hosts collect their earnings when they want | Built and merged. Stripe's test area only; a real payout to a bank has not happened yet. |

---

## Before the modules: the big choices

| Question | Recommended | Decided | Why |
| --- | --- | --- | --- |
| Video service | LiveKit Cloud | LiveKit Cloud | Good quality in the US, Europe, South America and Australia; fair price; we can move to our own servers later. Astra's separate research reached the same answer. Daily is to be compared with the same checklist later. |
| Build the calendar ourselves or buy one | Build it | Build it | It is tied to our own payment and time rules. |
| Language and framework | TypeScript with Next.js | Same | One language for the whole app; investigated against Express and confirmed. |
| Database | Postgres | Same | Reliable for money and bookings. |
| Login tool | Better Auth | Same | Does sign-up, Google, email confirmation and two-step login without us writing security code. |
| Payments | Stripe Connect | Same | Lets us charge after the call and pay hosts later. |
| Automatic reviewers | CodeRabbit and Greptile | CodeRabbit only | Greptile is billed for this project, so it is only used if the founder asks. |
| Where the code lives | Public GitHub project, "all rights reserved" licence | Same | Public gives free automatic reviews; the licence keeps ownership. |

---

## Module 1: Video call and time tracking

**Plan:** `plans/01-video-call.md`

**What was recommended and decided**
- Build the video call with trustworthy time tracking first, because everything else depends on it. Agreed.
- Every call gets three numbers (host time, customer time, time together), so any pricing rule can be applied later. Agreed.
- The room opens 5 minutes before the start and closes 1 minute after the end; only time inside the booked window counts. Agreed.
- One person, one connection per call (a second tab takes over). No recording. Agreed.
- If the record of a call is incomplete or contradicts itself, never guess: mark it "needs review". Agreed.

**What was built**
- A private one-to-one video call that only the two people on the call can enter, and only while the room is open.
- A log of every "joined" and "left" message from LiveKit, checked for authenticity, and a counting rule that turns it into the three numbers.
- An always-on helper that closes each room at its end time and makes sure nobody can get back in.
- A results page for each call.

**What Astra found in the code (all fixed)**
- Closing a room hid errors; time was invented for people still connected; the watch window was counted from the scheduled rather than the actual close; the raw message was not stored exactly; the test tool only worked for long calls.

**How it was checked**
- Automatic tests for the counting rule and the entry rules. A real call joined through LiveKit, real messages received, the room closed automatically and re-entry refused.

**Still open (needs the founder and a second device)**
- Two people on camera at once, phones, a full 60-minute call, and the comparison with Daily.

---

## Module 2: Payments

**Plan:** `plans/02-payments.md`

**What was recommended, and what the founder decided**

| Topic | Recommended | Decided |
| --- | --- | --- |
| Our fee | First proposal: 20% | **Changed by the founder:** minimal, just covering costs: 4.9% + 30 cents per paid call, + 1.5% for a card from outside the US, + 25 cents per payout. Taken from the host's share. |
| Stripe's $2 a month per paid host | Pass it to hosts | **Changed by the founder:** the company absorbs it, so hosts are not put off. |
| What the customer pays for | The time the host was connected inside the booked time; no free waiting minutes | Agreed. Shown clearly before paying; the receipt separates time together from waiting. |
| Cancelling | One rule set by us | **Changed by the founder:** the host sets the rule (free until the start [default], or 1, 12 or 24 hours before). Late cancelling follows Airbnb: full booked price, host may refund. A host can always cancel for free. |
| When hosts are paid | Weekly, for calls that ended at least 7 days earlier | Agreed. **Changed by the founder on 15 November 2026 (module 12):** no weekly payday. A host collects with a button, from 2 days after a call, once every 24 hours, so that hosts get their money sooner and choose the moment themselves. |
| Calls that "need review" | Never charged automatically; the founder decides before a deadline, otherwise the hold is released | Agreed. |
| When the customer's money is taken | A few minutes after the call | **Changed by the founder on 15 November 2026 (module 11, `plans/13-connection-refunds.md`):** about 24 hours after the call, so that a customer can first ask for a refund and a lower charge costs no card fee. With a request, when the host answers, and at the latest about 24 hours after the request. Never later than 12 hours before the card's hold ends (for ordinary charges; calls under review keep their rule of a full day). A charge for cancelling late is still taken at once. **Since later the same day:** the customer's 24 hours count from the call's start, and the money of a call nobody asked about is taken 3 minutes after they end. See "A later change" below. |
| Who can ask for a refund | Only the host or the founder could start one | **Changed by the founder on 15 November 2026:** the customer can ask, within 24 hours of the call, giving a reason. The host still decides. **Since later the same day:** the 24 hours count from the call's start, not its end. |
| Refunds | The founder decides | **Changed by the founder:** the host decides refunds directly until their share has been sent; after that the founder does it by hand. Our fee is returned in the same proportion. |
| If money is lost through our mistake | Company pays the host by hand | Agreed. |
| Currency and countries | US dollars; hosts in the US only; customers anywhere | Agreed. |
| Minimum price | $5 per 15 minutes | Agreed. |
| Stripe account | Use a test account now | Agreed. The live account will belong to the future company; Stripe's written approval is needed only then. |

Astra reviewed these eight decisions and the recommendations before they were approved.

**What was built**
- A hold on the customer's card before the call, one charge afterwards for the time that counted, and the host's share sent on a weekly payday (replaced in module 12 by the host's own "Collect earnings" button).
- "Never twice": every money action is written down first under one label, only one can run per payment, and anything with an unknown outcome is checked with Stripe before anything else happens.
- A full money record (every cent: charge, fee, host share, refunds, payouts).
- Screens: confirm and pay, hosting settings (payout account, cancelling rule), receipts and host refunds, and an admin page for reviews.
- The app refuses to run with a live Stripe key.

**What the reviewers found**
- Astra, first review: 20 issues, 19 fixed (for example a late-arriving charge being lost, a double refund on a double click, the 25-cent payout fee taken twice). Not taken: setting each host's bank payout timing (left at Stripe's default).
- Astra, second review of the fixes: 5 more rare cases, all fixed.
- CodeRabbit: 16 comments, 13 fixed (most important: a lost bank dispute no longer unblocks the host's payout). Not taken: checking Stripe keys at start-up, a retry counter for saved Stripe messages, isolating each helper stage.

**How it was checked**
- 96 checks over 23 real journeys in Stripe's test area, including crashes at four different moments, two helpers at once, declined and foreign cards, and a real dispute that is then lost.

**Still open**
- Real cards, real bank payouts and real hold lifetimes can only be tried on the company's own Stripe account.

---

## Module 3: Accounts and profiles

**Plan:** `plans/03-accounts.md`

**What was recommended, and what the founder decided** ("use your recommendations")

| # | Topic | Decided |
| --- | --- | --- |
| 1 | Who can host | Anyone can fill in a profile; it goes public only after the founder approves it. (My first recommendation was "public at once"; Astra's review changed it.) |
| 2 | Fake social media names | The host puts a code in their bio and the founder confirms it. Only confirmed names are shown. |
| 3 | Email confirmation | Required before a password account can log in. |
| 4 | Sending email | No real email service yet; emails go to an admin-only test page. A real service is chosen at launch. |
| 5 | Google sign-in | Yes. Set up on the founder's personal Google account (laurenrapture@gmail.com), with no billing attached. |
| 6 | Age and terms | Two required boxes: "I am 18 or older" and "I accept the terms". |
| 7 | Handles | 3 to 30 plain letters, numbers and underscores; look-alikes blocked; changes done by the founder on request. |
| 8 | What a profile shows | Name, handle, "about" text, price, cancelling rule, confirmed social names. Never the email. Customers have no public profile. |
| 9 | Photos | Not yet (needs a storage service). A circle with the person's initial. |
| 10 | Closing accounts | The founder suspends or closes from the admin page; people ask by email for now. |

Left out on purpose: changing your own email address, and a self-service "close my account" button.

**What was built**
- Sign-up, login (password or Google), email confirmation, forgotten password, a last sign-up step with the two boxes and the time zone.
- Leaked passwords are refused; repeated attempts are slowed down; the app never says whether an email has an account.
- Host profiles with approval, hiding, suspension; the public page; social-account proof; admin tools to approve, suspend, close and reopen.
- One "gate" that every page and action goes through.
- One difference from the plan: the two boxes are on a short page right after confirming the email, so Google sign-ups go through the same step.

**What the reviewers found**
- Astra: 8 issues, all fixed (for example a host renaming themselves at the moment of approval, and a closed account staying in a live call).
- CodeRabbit: 9 comments, all fixed (for example flooding an address's email allowance to block the owner's password reset).

**How it was checked**
- About 100 real-journey checks; Google sign-in tried for real with the founder's account.

**Still open**
- A real email service; real terms and privacy pages; opening Google sign-in beyond the one test address.

---

## Module 4: Calendar and booking

**Plan:** `plans/04-calendar.md`

**What was recommended, and what was decided.** The founder made two changes, asked for the recommendations to be checked with Astra once more, and left the final decisions to the builder.

| # | Topic | Decided |
| --- | --- | --- |
| 1 | Ask first or book at once | Ask first; the host accepts or declines. "Accept automatically" is left for later (Astra's advice). |
| 2 | Time to answer | 24 hours, or less when the call is near. Unanswered requests end by themselves. |
| 3 | The card | Entered when the request is sent; nothing held then. The money is held automatically 2 days before the call. If the card fails, the customer must fix it before the host's free-cancelling period ends and at the latest 12 hours before the call, or the booking is cancelled for free. |
| 4 | Call lengths | The host offers any of 15, 30, 45, 60 minutes. |
| 5 | Notice and how far ahead | Notice of 1, 2 or 3 days; bookable 2, 4 or 8 weeks ahead. No same-day paid bookings in this module. |
| 6 | Break between calls | **Founder's change:** as short as 1 minute (choices: 1, 5, 10, 15, 30). Times are laid out one after another, and the time right after an existing call is offered too. |
| 7 | Several people, one time | **Founder's change:** several customers can ask for the same time and the host chooses. Limits: 3 waiting requests per host and 5 in total per customer, 3 upcoming calls with a price of zero (no host can offer one since plan 40; the limit still holds for older ones), 7 days before asking again after a decline, and caps to protect popular hosts. |
| 8 | Moving a booked call | Not yet; cancel and book again. |
| 9 | What the host sees | The customer's name and a short note. Never the email. |
| 10 | Emails | Only the essential ones; reminders come with notifications. |
| 11 | Suspending or closing | Ends requests and cancels future calls for free. Hiding a profile keeps existing bookings. |

Builder's own decisions after Astra's second check: a paid time can be asked for only while 8 hours remain before the payment cut-off; the host must answer at least 6 hours before that cut-off; joining one call takes a person out of any other call.

**What was built**
- Host calendar: weekly hours, time off, lengths, notice, break. Correct on clock-change days.
- The public page shows open times in the visitor's own time zone; request summary; card step; the host's requests page.
- "Never two calls at once": the database itself refuses overlapping calls for one person.
- The saved card, the automatic hold, the "card did not work" path, the cut-off, and removal of the saved card.
- Emails for each step, written in the same step as the event.

**What the reviewers found**
- Astra: 12 issues, 11 fixed (for example a price changed while the customer was reading the summary; paying after the cut-off). Not taken: filling in records for calls that existed before this module (nothing is live yet).
- CodeRabbit: 13 comments, all fixed (for example booking emails losing their text in the live app).

**How it was checked**
- 93 checks over 12 real journeys against Stripe's test area; 30 automatic tests for open times and deadlines; a full booking walked through in a browser.

**Still open**
- Cards whose bank asks for approval later; how long real holds last; real email delivery.

**A later change: calls as short as 5 minutes (the founder's decision, 15 November 2026).** The shortest call that could be booked was 15 minutes. A host can now also offer 5-minute and 10-minute calls, beside 15, 30, 45 and 60. It is the host's choice, on the calendar page; no host offers them unless they tick them. Nothing else changed: the price of a call follows its length (a 5-minute call costs a third of the 15-minute price), and open times, breaks, instant calls and adding time work for the short lengths as for any other.
- Said to the founder first, and now to hosts on the calendar page: our fee includes 30 cents for each paid call whatever its length. On the shortest call at the lowest price ($5 per 15 minutes) the customer pays $1.67, our fee is 38 cents, and the host gets $1.29. At $20 per 15 minutes a 5-minute call is $6.67.
- Left as it was: a host's page shows the shortest length the host offers first.
- **Astra's review:** ship. It read everything else in the app that might quietly assume a call is at least 15 minutes (booking, open times, instant calls, the call screen, adding time, the money, ratings, reminders, refund requests, the pages) and found nothing that breaks. It confirmed the numbers: on a 5-minute call at the lowest price Connect is left with about 3 cents after Stripe's own card fee, which is not a loss. Four small points, all taken: the calendar page now also says that the 30 cents is taken again each time paid time is added during a call (5 minutes plus 5 added minutes cost the host more in fees than 10 minutes booked at once); one check in the booking script could have passed for the wrong reason and now uses a time that really is good for a 10-minute call; and two tests were added (hours that end in the middle of a last call; a short instant call when the host has 8 minutes left).
- Checked: tests for the lengths, the price and the open times of a 5-minute call; the booking script, with a new journey (a host ticks 5 minutes, the open times come one call and one break apart, a 5-minute request is accepted as a 5-minute call, a length the host does not tick is refused), 100 checks; and by hand in a browser: the calendar page with the two new lengths, and the host's page offering "5 minutes, $6.67".

---

## Module 5: Safety

**Plan:** `plans/05-safety.md`

**What was recommended, and what the founder decided** ("go with your recommendations")

| # | Topic | Decided |
| --- | --- | --- |
| 1 | Rules for calls | Conversation only. Not allowed: nudity or sexual services, anyone under 18, pretending to be someone else, threats, scams, recording, paying outside Connect. Stripe does not allow sexual services. |
| 2 | Host identity check | Stripe Identity (ID plus matching selfie), $1.50 per completed check, paid by the company. Chosen over Veriff ($0.80 per check but $49 a month minimum) and Persona ($250 a month). |
| 3 | Customer age check | Option A: an identity check before a customer's first free call. Astra recommended checking every customer before their first call; the founder chose the builder's recommendation. **No longer in force: free calls were removed on 19 November 2026 (plan 40, below), so for every new call the only thing that asks a customer for a check is a host's own "verified customers only" switch. The check itself is still in the code and still catches a call with a price of zero: one from before that day, or one made by a check script.** |
| 4 | Recording | Calls are not recorded. |
| 5 | Blocking | Anyone can block anyone; it ends their requests and cancels their future calls with each other for free. |
| 6 | "End call and report" | Ends the call for both; later time is not counted; the charge goes to the founder's review list. |
| 7 | The founder's tools | Close a report, warn, pause an account, suspend a host, close an account. Every action recorded. |
| 8 | Urgent reports | Top of the list and an email at once. Nothing hidden automatically. (My first recommendation was to hide the host at once; Astra's review changed it.) |
| 9 | Admin account | Password plus a 6-digit code from an authenticator app. No Google login for admins. |
| 10 | Stop switch | "No new requests" and "nobody can join a call". |

**What was built**
- Admin accounts log in with a password plus an authenticator code; Google login is refused for admins; only logins made after the second step was set up count; every admin page and action checks this; every admin action is written to a record.
- The rules page, written once in code and shown at sign-up and on call pages; everyone is asked to accept again when the rules change.
- Pausing an account (can log in and look, cannot book, host or join), with the reason and an appeal address.
- Blocking in both directions, enforced wherever contact could start or continue; it ends requests between the two and cancels their future calls for free.
- "End call and report" inside the call: ends it for both, nobody can rejoin, the charge goes to the founder's review list.
- Reports from a host's page, a request or a call, with a reference number; urgent ones email the founder at once; a Reports page with warn, pause, suspend and close; reporters are told when a report is closed.
- Stripe Identity for hosts (ID plus matching selfie, three tries), required before approval. The name on the ID is shown to the founder only.
- Two emergency switches: "no new requests" and "nobody can join a call".

**What the reviewers found**
- Astra: 22 findings, 21 fixed. The most important: a second Google login path (a token sent by the browser) would have skipped the admin's second step; the clock did not stop at "End call and report" if the video service was slow; a block could leave future calls uncancelled when Stripe was down; backup codes failed because the form removed their hyphen. Not taken: handling Stripe's later deletion of a verified check (a retention-policy item for the lawyer).
- CodeRabbit: 12 comments, 10 overlapping with Astra's; the rest fixed (for example the identity refresh running on its own rhythm so slow answers from Stripe never hold up the money jobs).

**How it was checked**
- 55 checks over 7 real journeys (`scripts/safety-check.ts`), including the real stop through the app, the door refusing re-entry and the clock stopping; plus all earlier journeys and the 166 automatic tests.

**Still open**
- A restricted Stripe key is needed to read "18 or older" from a passed check (the founder must be logged in to Stripe to create it); until then nobody passes the check.
- Real IDs and faces can only be tried with Stripe's test documents.

---

## Module 6: Notifications

**Plan:** `plans/06-notifications.md`

**What was recommended, and what was decided** (from module 5 on the builder decides after Astra's check; the founder asked for everything to be documented)

| # | Topic | Decided |
| --- | --- | --- |
| 1 | How emails are sent | Resend (free for 3,000 a month, then about $20). The app keeps writing to its outbox; the helper sends what is in it and records the result. Astra's additions taken: delivery tracked per try, retried with limits, never resent blindly after Resend's 24-hour memory; bounces and complaints handled; bad addresses never written to again. |
| 2 | Reminders before a call | 24 hours before, 1 hour before, and "your room is open" when the room opens (5 minutes before), to both people, once each, with a link to the call. |
| 3 | Reminders about requests | A host whose request runs out in about 2 hours gets one reminder. |
| 4 | Text messages | Not now: needs a registered company and carrier approval; costs per message. |
| 5 | Phone or browser notifications | Not now: needs an installed app or a permission flow that works badly on iPhones. |
| 6 | Choices for people | One switch, "reminder emails" (on by default), on the account page; emails about things that happened are always sent. Every reminder has an unsubscribe link that works without logging in, plus the one-click header mail programs use. |
| 7 | Login links in emails | No "one-tap sign-in": a link that logs you in would let anyone who sees the email into the account. Links go to the call page; a logged-out person logs in and is sent on. |
| 8 | The "It's time" email | Who, when, how long, the link, and for paid calls what counts for money (Astra's wording: the room is open; waiting counts only inside the booked time). |

**What was built**
- Sending through Resend when both the key and the sending address are set (nothing is sent without them, so development stays silent): one email claimed at a time, with a lease, so two helpers never send the same email and a helper that dies mid-send is recovered; the email's own ID is the idempotency key; a try more than a day old whose answer was lost is never repeated; retries with growing waits and a limit; sends are paced and "slow down" from Resend is waited out, not counted as a try; expired emails closed and login-link text purged; a daily allowance per address.
- Bounce and complaint messages from Resend (signed): a permanent bounce marks an address as one we never write to again; a complaint (marked as spam) switches that person's reminders off and stops every email to the address except the login links they ask for themselves.
- Reminders written by the helper inside their windows only (a helper that was down does not send a pile of stale ones); each expires at its moment; none for cancelled calls, test calls, paused or closed people, or people who opted out, and a reminder already queued is dropped if any of that changes before it is sent.
- Email delivery and the reminder writers each run in their own loop in the helper, so a slow sending service never delays closing rooms or the money jobs, and a money job that fails for a while never makes a reminder miss its window.
- The reminder switch on the account page; the unsubscribe page (a button, so link scanners change nothing) and the one-click endpoint.
- The admin outbox page shows delivery status and lets the founder send a test email.

**What the reviewers found**
- Astra: 15 findings, 13 taken. The most important: rows left mid-send by a crashed helper were stuck for ever; the "do not resend after a day" protection could be lost; email sending could block the helper for minutes; reminders already queued ignored a later opt-out or cancellation; the one-click header pointed at the wrong address. Not taken: a few-millisecond timing difference on the password-reset form (Better Auth's own lookup dominates, and sign-up enumeration is already closed); serialising the daily allowance across several helpers (one helper runs; the cap is a soft guard).
- CodeRabbit: 6 comments on the first pass, all overlapping with Astra's (5 fixed, the reset-timing one left as above); 4 on the second pass, all fixed: emails queued before delivery existed are closed by a migration so switching delivery on never sends a backlog; the unsubscribe token is unique in the database; only a permanent bounce stops us writing to an address (a full mailbox is temporary); each claim's lease runs from the real clock and a helper that lost its lease writes nothing.
- CodeRabbit, later passes: 16 comments, 15 taken. The most important: sending needs `EMAIL_FROM` as well as the key (with the key alone every send was refused for an unknown sender, and login links were lost after the retries); a complaint no longer blocks the password-reset and confirmation emails the person asks for themselves (it does switch their reminders off); "slow down" from Resend is waited out instead of using up a try, and sends are paced; the reminder writers run in their own loop so a failing money job cannot make them miss a window; a row that used up its tries without ever recording an outcome is closed instead of being retried for ever; each pass reads which reminders already exist instead of attempting every insert again; errors are logged by name and code only (a failed query quotes the address and the login link); a strange character in Resend's signature header no longer crashes the webhook; email text is hidden on the admin page as soon as sending is on, not only in the live app; the check script pins its links to this computer and touches only its own rows. Not taken: the password-reset timing difference (as above, left on purpose).

**How it was checked**
- 33 checks over 4 journeys (`scripts/notifications-check.ts`) with a pretend sending service, including crash recovery, opt-out after queueing, the one-click header's own address, a complaining address still getting its password reset, "slow down" not counting as a try, and a worn-out row being closed; plus all earlier journeys and the 169 automatic tests.

**Still open**
- Real delivery and inbox placement need the Resend account and the company's web address (founder).

---

## Module 7: "Available now" calls

**Plan:** `plans/07-available-now.md`

**What was recommended, what Astra said, and what was decided** (the builder decides after Astra's check)

| # | Topic | Decided |
| --- | --- | --- |
| 1 | Switching "available now" on | 30, 60 or 120 minutes from a new "Available now" page under Hosting. Closing, reloading or leaving the page switches it off at once (the page says so as it goes). As the fallback for a page that could not say so (a crash, a lost connection), the page sends a sign of life every 5 seconds and availability lapses 15 seconds after the last one; a lapse is final until the host switches it on again. When a host goes, requests still waiting for them end at once. **(Founder's change, 12 November: at once, not within 45 seconds.)** The public page shows only the lengths whose call, starting as late as it might, is over before the availability ends and, with the break, before the host's next commitment in either role. Off when a call is accepted; never back on by itself. (Astra: the draft's "off 10 minutes before a call" was wrong, and presence was missing.) |
| 2 | How a call now starts | The customer saves a card and sends the request; the host has 2 minutes **(founder's change; was 3)**, and can accept, decline, or decline and block **(founder's change)**. Accepting reserves both people and creates the call and its payment in one step, with the start 60 seconds later and a payment deadline 2 minutes later; the saved card is tried at once through the "never twice" money path; if the bank wants approval, the call page shows the usual card form on the same hold; nobody enters the room until the money is held; not held by the deadline means cancelled for free. (Astra: a saved card is not funds; reserve first, then ask the bank, with a bounded deadline and recovery. Adopted on the existing parts.) |
| 3 | What is charged | `calls.billing`: "host" for booked calls (the host's time), "together" for instant calls (time both were in), fixed at creation and read by settlement, the later-records check, the pay form, the receipt and the reminder wording. |
| 4 | Cancelling | Free until the start (an instant call carries a 0-minute free-cancel rule, so the late-cancel charge can never apply); after the start no cancelling, except by Connect for a call whose money was never held. |
| 5 | Extending a call | **Deferred to module 7b (built since; see below).** Astra showed that separate rooms mean a visible reconnection and lost minutes, and one room needs segment-level payments, attendance and closing plus new card consent. To be designed after module 8. |
| 6 | Limits | One instant request outstanding per customer; 5 waiting per host; 15 minutes before asking the same host again after a decline **(founder's change; was 24 hours)** (a booked-call decline keeps its 7-day rule; an instant decline does not trigger it); every try counts toward the 10-a-day limit; three refused cards in a row pause instant requests for an hour. |
| 7 | Notifications | Polling is the channel: the host's page every 3 seconds, the customer's every 2 (with jitter, one request in flight, refresh on focus, stop when settled). One email to the host per instant request that expires with the 2-minute clock; one to the customer when accepted (with the call's link); the usual ones for a refused card or a cancellation; none for extensions (deferred). The hourly "new requests" digest ignores instant requests. |

**What was built**
- Availability on the host's calendar (until when, last sign of life); the "Available now" page with the switch, the countdown, the sign of life, the live list of requests with Accept and Decline, and a jump to the call on accepting.
- The public page's "Available now" block with the lengths that fit; a "Call now" summary page with the card consent; the customer's waiting page that follows the request and moves to the call when accepted.
- Instant requests as bookings with `source = "now"`: their own deadlines, the customer taken from the moment of asking, the real time set on acceptance, the hold tried from the page at once (the helper is the fallback), the 2-minute payment deadline, cancellation for free by Connect when the money is not held even though the start has passed (nobody could enter).
- The billing rule on calls, applied in settlement and the later-records check (the frozen totals keep all three numbers).
- Instant-call wording in emails, the pay form, the receipt and the results page.

**What the reviewers found**
- Astra (code review): 8 findings, all taken. The most important: a hold that lands after the 2-minute deadline (a crashed helper replaying the card try later) could leave its money action open for ever, so the call was never cancelled and the hold never let go (a bug that also affected booked calls); the call page did not follow the hold, so a customer could be left on a card form after the money was already held, and a host on "waiting for the customer to pay"; a customer who took 20 minutes over the card got a reservation ending before it started; the fallback card try stopped at the start time instead of the payment deadline; the live answer endpoint could accept a booked request and use up its one card try; lengths were offered that would run past the host's availability; a sign of life after a lapse revived availability by itself; two journey checks passed without proving their claim.
- A second build of this module was made on 12 November by a session that did not know this one existed (nothing on `main` recorded it). The founder compared the two and chose this one, with the changes marked above. Carried over from the other build: the fix for a bug present since module 1, found when the founder saw their camera light flashing: the camera check before joining restarted the camera several times a second, because the page redraws every second for the clock and handed the video library fresh settings each time (measured: 28 camera requests in 8 seconds before, none after). The other build's "more time during a call" was not carried over; extending a call stays deferred.
- Astra (second code review, 12 November, after the founder's changes): 5 findings, all taken; no money-safety problem found, and the camera fix and the replay onto `main` confirmed sound. "Decline and block" could decline and then fail to block, with a message saying nothing had changed and no way to try again (now the block can be tried again, and the message says what happened). The browser's own "are you sure" box freezes the page, signs of life included, so a host who hesitated 15 seconds was switched off (the question is now asked on the page itself). A late sign of life could wipe out availability the host had just switched back on (every change to availability is now made under the host's calendar lock, renewing or clearing in one step). A slow answer from the server could overwrite a fresh switch-on, and a lost connection left the green "available" banner showing (answers older than the last switch are ignored; the page uses the sign of life's answer and warns when the server has not confirmed for 15 seconds). The "three refused cards in a row" pause counted failures even with successful calls in between (it now looks at the last three accepted calls, whatever became of them). Astra also pointed out, and the page now says, that a tab hidden behind others for a few minutes counts as gone, because browsers slow hidden pages down.
- In a browser: the host switches on; leaving the page by a link, and by a hard page change, each switch availability off at once; a real request appears on the host's page by itself with its 2-minute countdown; "Decline and block" declines it and records the block.
- CodeRabbit: 11 comments, 8 taken. The most important: a customer whose card form failed to load, or who left it, was told "you already have a request" for half an hour (asking again now replaces a request that never got past the card step). A "gone" message from a page being reloaded could arrive after the host had switched on again and end the new availability (the message now names the availability period it ends). A sign of life that waited behind a newer one could move the clock back. The card-problem email for an instant call could arrive after its own deadline (it now expires with it). The host's "waiting for the customer to pay" screen stopped following the payment after 5 minutes (it now follows it until the call's end). The customer's waiting page could act on an answer that arrived after they had left it. A journey check passed for the wrong reason, and three entries in the plan still gave the old timings. Not taken: counting card-step drafts that never reached a host against the booked-request allowance (no host is affected); refusing an acceptance that would run past an availability the host shortened meanwhile (not reachable from the screens, and the host's own choice); ending requests left over when a host switches off and straight back on (the host is back and can answer them, which is the better outcome).

**How it was checked**
- 72 checks over 5 journeys (`scripts/now-check.ts`) against the local database and the Stripe sandbox, including the money held at once on acceptance, a refused card cancelled free at the deadline, the 15-minute rule, decline and block, a host who leaves while someone is waiting, and the lengths that fit; 6 automatic tests for the rules; all earlier journeys (payments, accounts, booking, safety, notifications) and the 175 automatic tests still pass. The host page and the public page were walked through in the browser.

**What the automatic checks cannot test**
- Two real people on two devices: the host accepting on their phone, the customer's page moving to the call, and the call starting a minute later; the bank's approval step on a real card.
- A charge worked out from time together on a real call (the rule is applied in code and the price formula is unit-tested; a live call with real attendance messages is needed to see it end to end).

---

## Module 7b: Adding time during a call

**Plan:** `plans/09-more-time.md`

**The founder's brief (13 November 2026):** a call ends at its booked end, not a minute later. In the last minute both people see a countdown. The customer can ask for more time (5, 10 or 15 minutes, or a number they type), at the same price, and the host accepts or declines right there. The customer can never ask for more than fits before the host's next appointment.

**What was recommended, what Astra said, and what was decided**

| # | Topic | Decided |
| --- | --- | --- |
| 1 | When a call ends | At its booked end. The minute of grace is gone (one number, 60 seconds to 0); the join check, "End call and report" and the moment the record becomes final all move with it. Closing rooms now runs in its own loop in the helper, and the helper locks the call and looks at its end again before closing, so a call that was just made longer is never closed. |
| 2 | When the customer can ask | **Founder's decision: when 1 minute 30 seconds are left** (the draft said 5 minutes). Asking stops 15 seconds before the end; the host can accept until 5 seconds before it. Both people see a large countdown in the last 60 seconds. |
| 3 | How the extra time is paid for | **Founder's decision: each extension gets its own hold**, so the bank never shows more than what the customer agreed to. (The first draft replaced the call's hold with a bigger one, which shows two near-full amounts for a few days.) Each extension is a payment of its own, of exactly the same kind as the call's payment: its own hold, charge, refund button and payout, through the money code that already exists. |
| 4 | The smallest extension and the fee | **Founder's decisions: 5 minutes at least, and the usual fee (4.9% plus 30 cents) on each extension.** At most 60 minutes per request; a call can be made longer again later. |
| 5 | The order of steps | Money first, then the host. The price of the extra minutes is held on the card that already holds the money for the call before the host is asked; accepting is then one step in our own database. A declined or unanswered request has its hold let go. One request can be open per call (the database guarantees it), and at most 5 per call. |
| 6 | What fits | The new end plus the break fixed on the booking must come before the host's next thing, and the new end before the customer's next thing. The database itself checks it again when the host accepts. Weekly hours and time off do not limit it: the host is there and says yes themselves. Other people's waiting requests for those minutes end, as when a host accepts any call. |
| 7 | Which time each payment pays for | Each payment covers its own stretch of the call (two new fields). After the call each is charged for the time that counted inside its own stretch, by the call's usual rule, and never more than its own hold. |
| 8 | The saved card | Kept until the call is over (it was removed as soon as the first hold landed), under a new wording the customer agrees to. Bookings made under the earlier wording keep the earlier treatment. |

**What Astra found in the plan** (two rounds; all taken)
- Round 1 (the replace-the-hold draft): 8 findings. What survived the change of design: the host's 5-second limit and the screen asking the server once more before ending; re-checking paused and closed accounts, blocks and the founder's stop switch; closing rooms in its own loop; the card kept only under the new wording; the break fixed on the booking; the card of the call's own hold.
- Round 2 (a payment per extension; verdict "build with changes"): 8 findings. The three that mattered most: (1) the job that cancels calls whose money was not held in time could have mistaken an extension's unpaid payment for the call's own and cancelled a call under way, because the booking jobs build their questions from one shared piece and then replace its conditions, so a filter added there would silently vanish (the filter now sits in the join, and the "never paid" cancellation only works for a call's own payment); (2) a declined request whose hold was slow to let go could have been charged for minutes a later, accepted request also covered (only an accepted request can ever be charged, checked at the moment of charging); (3) the existing hold code refuses a hold after the booking's pay-by time, which is always before the call starts, so every extension would have been refused (each payment now has its own limit). The others: a refund names its payment and the server checks it belongs to that call; the join check compares the call's own hold with its own stretch; a request is ready for the host as soon as its hold is on record, by whichever way; a 10-second limit on the bank's answer; the booking's new total is the old total plus the extension's price.

**Every place that looks up a call's payment** (Astra's list; the rule is "say which you mean")
- The call's own payment only: who may see a call (`payments/access.ts`), the booking jobs (`booking/jobs.ts`: unpaid bookings, placing holds, the cut-off, removing saved cards), cancelling (`payments/cancel.ts`), suspending a host, closing or pausing an account, blocking, reminders, the home page's status line, the pay form and the join check.
- Every payment of the call: "End call and report" (all go to review), finishing cancelled calls (an extension's payment is only ever let go), charging finished calls and the later-records check (each by its own stretch), payday, the results page, the admin lists, refunds (by payment).
- Not affected: the money actions themselves, Stripe's messages and crash recovery (they work on one payment by its own number).

**What was built**
- The timing rules as plain logic (`src/lib/extend/rules.ts`); asking, answering and the helper's clean-up (`src/lib/extend/extend.ts`); two new addresses the call screen uses, and the existing "live" address now also gives the call's end and the open request.
- The call screen: the countdown; the customer's choices with prices and a box for another number; "Checking your card…" and "Waiting for…"; the host's Accept and Decline box; the new end taken over without anyone reconnecting; one last question to the server before the call ends on screen.
- `call_extensions` (the lasting record of who asked for what, and what became of it); on payments: the extension it belongs to and the stretch it covers; "one payment per call" became "one own payment per call, and one per extension", enforced by the database.
- The results page shows the call's own payment and each extension as its own block, each with its own refund form for the host; the admin lists mark extension payments.

**Known limits of this first version**
- A paid call can only be made longer if its money is held on the card saved with the booking. If the customer typed a different card on the call page, or the booking was made under the earlier card wording, the customer is told that time cannot be added.
- If the customer's bank wants its own approval step for the extra hold, the request fails and the call ends as booked. (Rare for US cards, common for European ones. To be decided before launch.)
- The host cannot offer more time; the customer asks.

**What the reviewers found in the code**
- Astra (code review; verdict "ship with changes"): 4 findings, all taken. It found no way to be charged twice, to be charged for a request that was not accepted, or for an extension's payment to be mistaken for a call's own, and no remaining lookup of a call's payment that does not say which it means; the migration is safe for existing payments. The four: (1) if the screen's last question to the server went unanswered, the call ended on screen even though the host might just have added time (the call now only ends on screen once the server has answered; a server that cannot be reached is asked again for about half a minute); (2) the "is joining switched off" check inside the asking and accepting steps used a second database connection while holding the first, so with many such steps at once all connections could be busy waiting for each other (it now uses the step's own connection); (3) when the bank's answer to the extra hold was lost but Stripe's own message had put the hold on record, the host still could not accept until the helper's check a minute later, by which time the call was over (a hold that is on record as held no longer blocks; anything else under way on it still does); (4) accepting read the clock before taking its last lock, so a yes given in time could, after a wait, land after the call's end (every lock is now taken before the clock is read).
- In a browser (Chrome, with the two test accounts on a free call): the customer's buttons appeared in the last minute and a half, "+10 min" showed "Asked for 10 more minutes. Waiting for Hana Host.", and when the host accepted the clock jumped from under a minute to over ten with "10 minutes added." and nobody disconnected; on the host's side the box "Cory Customer asks for 5 more minutes. Accept / Decline" appeared and Accept added the time; a call left to run showed the red countdown and then "This call has ended." exactly at its end. This found one real mistake: the screen set its clock from the join check assuming the answer took no time to prepare, so after a slow join the screen ran about 12 seconds ahead of the server and offered the buttons before the server would take them. The screen now reads the server's clock from every answer near the end of the call, and the server only sends the customer's choices while its own clock says asking is open.

- CodeRabbit (pull request 14): 4 comments, all taken, one of them further than it asked.
  - The helper ran the clean-up of requests for more time only after the payment work, so if the payment work failed on a pass, unanswered requests stayed open and declined holds were not let go on that pass. The clean-up now runs whether or not the payment work went through (the booking work still waits for it, as before). Also, the "did the record change after the charge" step now skips one record it cannot check and goes on, as every other step already did; before, one such record would have stopped payday and the booking work behind it.
  - The card wording. CodeRabbit pointed out that a request already at the card step when this goes live would be shown the new sentence while its record still carried the earlier wording version. Looking into it showed something more important: the wording version had been raised, but **the box the customer actually ticks had not been changed** (only a sentence on the next page had). The two tick boxes (booking a call, and "call now") now say that the price of extra time asked for during the call is held on the same card and charged the same way, and that the card is removed once the call is over. The sentence on the card page is back to what it was, so it is true under either wording. Not done, on purpose: carrying the wording version inside the form (it would only matter for a form left open across the moment of an update, and the earlier wording already allowed the card to be kept until the booking was over).
  - The screen's last question to the server could take almost two minutes to give up if every try timed out, not the half minute intended. It is now limited to half a minute by the clock.
  - The journey script changed the test host's weekly hours and time zone and did not put them back. It does now (tried with a made-up calendar, which came back unchanged).

- One more read-through by the builder (14 November), with Astra asked about each edit before it was made. Three small fixes, all on screens, none in the money code: (1) answers from the server could arrive out of order on the call screen, so an older answer could put a request back on screen after it was accepted, where it would stay (answers are now applied in the order they were asked for); (2) the list of calls on the home page showed only the call's own payment, so a call with added time showed "Charged $20.00" when $25.67 had been paid (it now adds up every payment of the call; Astra's addition: also when the call's own payment ended uncharged and only the added time was charged); (3) the call page's "up to $20.00" did not grow when time was added (it now shows the booking's total). Left as they are, with Astra agreeing: the helper repeating a hold whose answer was lost after its request has ended (the hold is refused and let go seconds later; a proper fix would mean changing how unfinished money actions are closed); the call staying locked while its room is closed (that is what keeps a just-extended call from being closed); asking before the start, which only a test call shorter than 90 seconds can reach. Astra found nothing further.

**How it was checked**
- 107 checks over 10 journeys (`scripts/extend-check.ts`) against the local database and the Stripe sandbox: a free call made longer twice; declined, unanswered and too-late requests; two requests at once; the sixth request; what fits before the host's next call (with the break) and the customer's; more time and another booking for the same minutes at the same moment; a waiting request of someone else in the way; a paused customer, a block, the founder's stop switch, a stopped call; the room closing at the booked end and not closing a call that was just made longer; a paid call with two holds at Stripe on the same card, two charges that each match their own minutes, the usual fee on each, a refund of the extension only, who may refund which payment, and one transfer each on payday; a declined request that cannot be charged while its hold is still there; a refused card; a hold that lands after its request ended; accepting at the moment a request runs out; a card that was not saved; a booking under the earlier card wording; "End call and report" with a request waiting and after one was accepted.
- **Every helper job run while an extension's money is still being held, while it waits for the host, and after it was accepted, with the call untouched each time.** To prove this check has teeth, the safeguard was taken out on purpose: the check then failed (the call under way was cancelled), and passed again with it back.
- 39 new automatic tests (the timing rules, what fits, the price, counting by stretch for a late host, a host who leaves during the added time and a call stopped during it, the most the founder may charge per payment); 236 automatic tests in all, lint, types and the build pass.
- The seven earlier journey scripts: booking 94, "call now" 73, ratings 73, notifications 33, safety 60 and accounts 99 all pass. Payments: 95 of 96. The one that fails ("the 25-cent payout charge was taken once") fails because of old test data on this computer, not because of this module: nine test charges from 6 November can no longer be paid out in Stripe's test area, one of them was the first to claim that week's payout charge, and it keeps it while it is stuck. (That is how it has always worked: a payment whose payout is refused keeps the week's payout charge until it goes through, so the host is never charged it twice.)

**What the automatic checks cannot test**
- Two real people on two devices: that nobody is disconnected when time is added, and how the last 90 seconds feel with sound and video. (The browser check used one browser at a time, with the other person's step made from outside it.)
- How a real bank shows the two holds, and a card whose bank wants its own approval step.
- A paid extension through the screens with a real saved card (the money path was run against Stripe's test area by the script; the screens were tried on a free call).

---

## Module 8: Ratings, search, contacts and host notes

**Plan:** `plans/08-ratings-search-contacts.md`

**What was recommended, what Astra said, and what was decided** (the builder decides after Astra's check)

| # | Topic | Decided |
| --- | --- | --- |
| 1 | Which calls can be rated | A call whose record is final and complete and shows at least 2 minutes together, that came from a real request or a "call now" (not the admin test page), was not cancelled, and was not ended with "End call and report". Open from when the record is final (a few minutes after the booked end) until 7 days after the booked end. One rating per person per call (a database rule); it cannot be changed. (Astra: the draft's "both joined" could be two people who never overlapped, and its early opening when the room emptied was unsafe, because a room can start again.) |
| 2 | What a rating is | 1 to 5 stars and nothing else. No written review. |
| 3 | Who sees what | Nobody ever sees the rating one particular person gave them, or whether the other has rated. Each person sees their own rating of the other, and averages. |
| 4 | When a rating counts | **When the 7 days to rate that call are over, never earlier**, taken in the order the calls ended. This departs from the founder's brief ("hidden until both have rated or a short window closes"): the first build also counted a rating as soon as both had rated, and the automatic security check on that commit pointed out that this lets the person being rated choose when a rating starts to count, and so put one customer's rating in a group with two they are sure of. Counting only at the end of the 7 days closes that and is simpler; the cost is that ratings show up a week after the call. **The founder can reverse this.** |
| 5 | What an average shows | Each person counts once, with their first rating of that person. Nothing ("New") until 3 people's ratings count. Then it moves only 3 people at a time (the first 3, the first 6, ...), and the number beside it is that same 3 or 6, so one person's rating can never be read off it. (Astra on the plan: "5.0 from 3" becoming "4.8 from 4" would have given the fourth away.) A group of 3 is fixed once formed: while an account in it is closed the whole group does not count, and it is never refilled. Host and customer averages are separate. **"Each person counts once" was added after Astra's review of the code and the founder can reverse it**; the cost is that a regular customer's later ratings are saved but do not move the average. |
| 6 | Where averages appear | The host's on their public page and in search. The customer's next to their name wherever a host answers them (the request page, the requests list, the live "Available now" panel). Each person's own two on their account page. |
| 7 | Search | One page, open to anyone like the host pages. Finds hosts by display name, handle or confirmed social media name; capitals, a leading @, spaces and underscores do not matter; special characters are plain text; 2 to 50 characters; 20 results, best match first, no total and no further pages. Never a host who is hidden, not approved, paused or closed, or blocked either way for someone logged in; these rules are inside the query, before ordering and the cut to 20. |
| 8 | Contacts | "People you have talked to", worked out from calls that are over, not cancelled, not test calls, and that both joined. One line per person, shown as you met them: someone who was your host by their host name, with a link to their page only if it is public right now; someone who was only your customer by their own name, with no link even if they are a host too. Never an email, a blocked person or a closed account. Nothing new is stored. |
| 9 | Host notes | One private note per customer, up to 1,000 characters of plain text, on the contacts page and on that customer's request. One-way: only about someone who really sent this host a request. Only that host can read it; while either has blocked the other, or the customer's account is closed, it is kept but can be neither read nor changed. |
| 10 | Reminding people to rate | No email. The results page asks, and the home page lists calls waiting for a rating. |

**Astra's check of the plan** (13 November 2026): 11 findings; verdict "build with changes". Taken: the stricter rule for which calls can be rated; no admin test calls; averages that move in steps of 3 and need 3 different people; closed accounts' ratings not counting (as the simple form of Astra's "admin switch"); the giver, receiver and role always from the server; search matching, exclusions and ordering inside the query; contacts and notes checked in the shared server code, one-way, with no hidden page revealed; one grouped query for averages and an index for it. Not taken: storing eligibility separately, and holding ratings back when a call's record changes after the fact (machinery for very rare cases).

**What was built**
- The plain rules, tested on their own (`src/lib/ratings/rules.ts`, `src/lib/profiles/search-rules.ts`).
- Two tables: ratings (one per person per call, stars 1 to 5, both as database rules) and host notes.
- Giving a rating, each person's own rating, the averages for many people in one query, and the calls waiting for a rating (`src/lib/ratings/ratings.ts`); search (`src/lib/profiles/search.ts`); contacts and notes (`src/lib/people/contacts.ts`).
- Screens: the rating question on a call's results page; "Waiting for your rating", a search box and a contacts link on the home page; the search page; the contacts page with a note box per customer; the average on the host's page; the customer's average and the host's note on a request, the customer's average in the requests list and the live panel; "Your ratings" on the account page.
- Also fixed, from the founder's live test: the countdowns on the host's "Available now" page and the customer's waiting page were worked out once on the server and again in the browser a moment later, which made the development tools complain; they now appear once the page is running in the browser.

**What the reviewers found**
- The automatic security check on the first commit: the person being rated could choose when a rating starts to count. Fixed (decision 4).
- Astra's review of the code (13 November 2026): 7 findings, nothing run against the database. Taken:
  - An average could be made only of one regular customer's ratings (three from the same person, then two others), and a later group of 3 could be one person's too. Now each person counts once.
  - Closing an account pulled the next person's rating into a group already shown, which gave that rating away. Now a group is fixed and is left out whole.
  - The 7 days were counted as 168 hours in one place and as 7 calendar days by the database in another, an hour apart when the clocks change. Now one rule (168 hours) in both.
  - In search, 20 hosts whose display name is exactly what was typed could push out the host whose handle is exactly that. The database now ranks in the same four steps as the plain rule.
  - A host who had the address of a request that was given up at the card step (never sent) could open it and see the customer's name and average. Such a request is now "not found" for the host, and admin test calls do not show the customer's average.
- Not taken: matching a display name typed in unusual Unicode forms (rare; the right fix is tidying names when they are saved, in the profiles module); taking a lock so a note cannot be saved in the same instant as a block (the note is private to the host and nothing is shown to anyone).
- A known limit, kept: when exactly 3 people's ratings make an average of 5.0 or 1.0, the person rated knows all three gave that. Raising the group size (one number in `src/lib/ratings/rules.ts`) narrows it.
- CodeRabbit (13 November 2026): 6 comments. Taken:
  - Three lines in the plan still described the first draft (a rating counting once both had rated; closed accounts' ratings still counting). Corrected.
  - On the contacts page a host whose page was hidden was shown by their account name, which the customer had never seen (everywhere else a customer sees the host name). Fixed, and taken one step further than suggested: a person is shown as they were met. Someone who was only your customer is shown by their own name with no link to a host page, even if they are a public host too; before, their host could learn that from the contacts page.
  - The home page's "Waiting for your rating" looked only at the 10 newest calls, so ten recent calls that cannot be rated (no-shows, for example) could hide an older one that can. It now looks through the last 7 days until it has found enough.
  - Building the averages copied the growing list for every rating read. Now it adds to the list.
  - The journey script's check for "only had a test call" did not really cover that case. It now does, with its own customer.
- CodeRabbit, not taken: keeping what the host typed when saving a note fails. The form itself stops a note that is too long, and the other reasons a save is refused (a block, a closed account) are ones where the note could not be kept anyway; it would mean rebuilding the form for a case that is almost never reached.

**How it was checked**
- 73 checks over 5 journeys (`scripts/ratings-check.ts`); 22 new automatic tests (197 in total).
- In a browser, with two spare test accounts: the home page prompt, rating a call, the host's average on their page and in search, contacts, and a host saving a private note.
- All earlier journey scripts, run on this branch after the founder's live two-device test was over (13 November): accounts 99 checks, safety 55, notifications 33, booking 93, "call now" 72, payments 71. All pass.

**Still open**
- Whether a week's wait before a rating counts feels right (decision 4), and whether each person counting once is right (decision 5).
- Search has no rate limit yet (the app has no general one).

**Noted from the founder's live test of "call now" (13 November), for a later change**
- After a call is accepted, both people stay "taken" for its whole booked length (and the host for the break after it) even when both have hung up. A host who ends a call early cannot take another, and "Call now" disappears from their page with no explanation. Ending a call early should free both people, and the page should say "in a call, check back soon".
- A host has to find the "Available now" page through Hosting; it needs a link on the home page.
- A customer may send one host 3 requests a day; fine for real use, quickly reached when testing.

---

## Module 9: Verified customers only

**Plan:** `plans/10-verified-customers.md`

**The founder's brief (14 November 2026):** "a person can verify himself with his ID. hosts can choose to only accept calls from customers who have verified his identity."

**What was already there.** The ID check itself (module 5): a photo of an ID and a matching selfie on Stripe's pages, needed by hosts. What was missing was small: a switch for hosts, a way for a paying customer to reach the check and come back, and a mark hosts can see.

**What was recommended and what was decided**

| # | Topic | Decided |
| --- | --- | --- |
| 1 | Who pays for a customer's check ($1.50 per completed check at Stripe) | **Founder's decision, as recommended: the company pays**, as it already does for hosts. One account normally costs $1.50, at most about $4.50 with its 3 tries. |
| 2 | The switch for a new host | **Founder's decision, as recommended: off.** A host turns it on in one click. |
| 3 | Where the rule lives | In the one check every request already passes before it is sent (`checkMayAsk`): "a host with the switch on needs a passed ID check" (the same step still asks it for a call with a price of zero, which no host can offer since plan 40). That covers a booked call, a call now, and the end of the card step. |
| 4 | Requests already on their way when a host turns it on | A request already waiting stays; the host sees who has the mark and can decline. A request still at the card step ends there with the reason, and its card is removed by the helper. Nothing is declined automatically, and nothing is checked again when the host accepts or when time is added to a call. |
| 5 | What a host sees | "ID confirmed" next to a customer who has passed, on the requests page, the "available now" panel and the page of a single request, **whether their own switch is on or off**. Nothing is shown for anyone else. Never the ID, the photos or the name on it; only a yes or no reaches the browser. |
| 6 | Telling people what a host sees | People who passed the check before this module did so before the mark existed. The sentence "Hosts you ask for a call can see that your ID is confirmed. They never see your ID or the name on it." is on the identity page (for everyone), the account page, and both booking forms for a customer who has passed. |
| 7 | Coming back after the check | The link to the check carries the page the customer was on; it survives the trip to Stripe and back and becomes a "Continue where you were" button. Only a path on this site is accepted, at every step, and one longer than 500 characters is dropped. |

**What Astra found in the plan** (verdict "build with changes"; 10 findings, all taken)
- The two that changed behaviour: (1) saving the switch must take the same calendar lock a request takes before it reads the host's settings, or a request could read "off" and still arrive after the host saved "on"; (2) the two booking pages did not check for a block before showing the "confirm your ID" screen, so a blocked customer could have been invited to do a check that could not help them.
- A repair to older code found on the way: the request check looked up the customer's ID result and the founder's stop switch on a second database connection while holding the first. Both now read through the same step.
- The rest: tell people who passed earlier what a host now sees; keep the "where to go next" address checked and short; never treat having a host profile as having passed; add the yes or no to what the "available now" panel is sent; describe the cost as a normal figure, not a guaranteed ceiling; no separate rule function; nothing needed in emails, search, contacts or the home page.

**What was built**
- One new field on a host's settings (`verified_only`, off by default) and the switch on the hosting settings page, "Who can ask you for a call".
- The rule in `checkMayAsk`, and `verifiedAmong` (one question to the database for a whole list of customers) for the mark.
- For the customer: a line on the host's public page; the "One thing first" screen on both booking pages, with its own words for this case; the trip to the check and back; "Your ID" on the account page.
- For the host: the mark on the three screens where requests are answered.

**Known limits of this first version**
- Customers cannot pay for their own check, there is no "confirmed" filter in search, and a check never expires.
- There is no daily limit on how many checks the whole site can start, and the 3-tries limit is not exact if two checks are started in the same instant. This module adds no new way in (the page was already open to anyone signed in), only more ordinary use. Worth doing before launch.
- The admin's test-call page makes a booked call without a request, so it does not pass this rule. Only an admin can use it; it goes in the final clean-up.

**What the reviewers found in the code**
- Astra (code review; verdict "ship with changes"): nothing found in the app's own code. It confirmed that all three ways a request is sent take the same calendar locks as the switch, read the host's settings again inside that step and check before sending; that saving the switch leaves the host's other settings alone; that the way back from the check cannot be pointed at another site and its message cannot be forged; that only a yes or no about the ID reaches a host; that the mark and the rule mean the same thing; and that the database change is safe for existing hosts.
- Its three findings were all in the journey script, and all were taken: (1) the script replaced the test host's weekly hours and did not put them back (it now restores the hours, the calendar and the "available now" state; tried with a made-up calendar, which came back unchanged); (2) switching the test host's availability off would have ended any real instant request waiting for them (the script now refuses to start while that host has requests waiting); (3) the check that the host's live page is sent "a yes or no and nothing else" would still have passed if other ID fields had been added (it now compares the exact list of fields, and the name on the test ID is different from the shown name).

- CodeRabbit (pull request 15): 1 comment, taken. A customer who came back from the check logged out (the login ran out, or the check was finished on a phone where they are not logged in) was sent to the login page and from there to the home page: the result was not read at that moment and the way back to the booking was lost. (The result itself was never lost; the helper and the identity page both read it later.) This had been written down as a known limit; it turned out to be a few lines to fix. The page gate now takes an optional "come back here" address, used by the identity page and the page Stripe sends people back to, so logging in returns the customer to the same step with the booking's address still attached. Every other page calls the gate as before.

**How it was checked**
- 30 checks over 7 journeys (`scripts/verified-check.ts`) against the local database and the Stripe sandbox: the switch on and off, also for a host with no settings saved yet; with it on, a customer without a passed check refused for a booked call and for a call now, with the reason; a check passed by someone under 18 and one Stripe is still looking at do not count; a blocked customer still hears only "no longer open"; a confirmed customer gets through and carries the mark on the host's list and live page; with it off, a paying customer needs no ID, as before; the switch turned on with one request waiting (it stays and can be accepted) and one at the card step (it ends with the reason, and the helper removes the card at Stripe); a free host unchanged; a customer who passes later can ask.
- To prove the script has teeth, the new half of the rule was taken out on purpose: 8 checks failed, and all passed again with it back.
- 6 new automatic tests for the "where to go next" address; 242 automatic tests in all, lint, types and the build pass.
- The eight earlier journey scripts all pass: booking 94, "call now" 73, adding time 107, ratings 73, notifications 33, safety 60, accounts 99, payments 71.
- In a browser, with the test accounts: the host ticked the switch and saw "Saved. From now on, only people who have confirmed their ID can ask you for a call."; the public page showed the line, with "Confirm yours" for a signed-in customer who has not passed; that customer was stopped on the booking page with the right words; the link led to the identity page carrying the booking's address; after a made-up "passed" record, coming back from the check showed "Continue where you were", which opened the booking form with the sentence about what the host sees; an address pointing at another site was dropped; and the host saw "ID confirmed" on the requests page and on the single request.

**What the automatic checks cannot test**
- The real check at Stripe with a photo ID and a selfie, and the real trip there and back. It needs the restricted Stripe key that has been missing since module 5.

---

## Module 8b: Messaging (researched, not built)

The founder had asked for two separate studies before anything was built: one by the builder and one by Astra, neither seeing the other's work. Both were done on 14 November 2026 and set side by side in `docs/research/messaging/compared.md` (the builder's full report is `our-research.md` in the same folder, with its notes).

**What both studies said**
- Build it ourselves in the app's own database; do not rent a chat service (roughly $280 to $500 a month at 10,000 users, and it would repeat the accounts, blocking, reporting and admin screen the app already has).
- Text only, tied to a booked call, nobody can write to a stranger, and hosts cannot write to customers out of the blue.
- The conversation opens once the host has accepted, stays open until 7 days after the call, and opens again with the next booking.
- A report button on messages, blocking both ways, and the founder reads a conversation only through a report.
- Size: about 8 to 15 days of building, plus ongoing work for the founder (reading reports, the reporting paperwork, more for the lawyer).

**What the founder decided (14 November 2026)**

| Question | Recommended | Decided |
| --- | --- | --- |
| A note with a request | Keep the note that already travels with a request, separate from messaging | Agreed. Nothing to build; it has been there since module 4. |
| Must a customer pass the ID check to message | No, the same rule as for the call (Astra recommended yes) | No. |
| Open for good, like Airbnb, or closed 7 days after the call | 7 days. An Airbnb host sells a room; a host here sells their time, and a line that never closes gives that away and piles up on the host | Not decided; overtaken by the next row. |
| Build messaging for the first version at all | **No.** The note, the reminders and the one-tap link cover the main need; what is left ("I'm running late", a short follow-up) is nice to have; similar paid-call products mostly do without chat; and the cost is ongoing, not only the build | **Agreed: left out for launch.** To be looked at again if real hosts ask for it. |

**If it is built later:** start from `docs/research/messaging/compared.md`. The plan would use the points above, plus Astra's limits on sending, an emergency switch that stops all sending, new written rules that mention messages, and deleting messages 12 months after they were sent (a lawyer to confirm).

**The founder's later thoughts (26 November 2026).** Messaging is not built yet. These points change two of the points above ("hosts cannot write to customers out of the blue" and "open until 7 days after the call"), and the build plan, `plans/49-messaging.md`, starts from them:

- **Decided by the founder:** a host can write at any time to a customer she has had a call with. Her message opens the conversation again, and the customer can then answer for 7 days.
- **Decided by the founder:** a customer can switch off messages from one host, not only from all hosts.
- **Decided by the founder, as the builder recommended:** never to a stranger (not someone whose request she declined, who only follows her, or whose call never took place); and one person at a time, never one message to many customers. Blocking stays as it is.
- **Decided by the founder:** the switch is per host only. A second switch for "no host may write to me first" (the builder's idea) is not wanted; it can be added later if customers ask.
- **Decided by the founder:** a customer cannot open a quiet conversation again herself. To write to the host again she books another call, and the booking opens the conversation. The reason for the difference between the two sides: a host sells her time, and a line every past customer can open at any time is unpaid work for her; a line she opens herself is her own choice.
- **Decided by the founder, as the builder recommended:** the time is 7 days (no published figures were found; it covers someone who reads email once a week, and it stays one number that is easy to change after real use). With it:
  - A "Book a time" button inside the conversation and in the email about a waiting message, because a booking, not an answer, is what the host's message is for.
  - A closed conversation says "Book a call to write to her again", so the closed door points at a booking.
  - Only the host's messages start the 7 days again (and the end of a call starts them). A customer's answer does not, or she could keep the line open for ever by writing every six days.
- **Decided by the founder, later the same day:** build it now, with the usual flow (a plan, Astra's check, then the build). Messaging is on from day one; the founder's switch is only an emergency stop. The phone apps get it later. And no email about a waiting message for now: a person sees a new message when they next open Connect. (Both studies had such an email. The builder said once what leaving it out costs; it is in the plan under "For the founder".)
- **The plan:** `plans/49-messaging.md`, two parts. Astra checked it four times on 26 November ("not ready" with fourteen points, then nine, three and two; all answered in the plan). Found on the way, and not changed by the plan: the written rules say "End call and report" blocks the other person, and the app blocks only when the report form after it is sent.
- For the lawyer: `docs/for-the-lawyer.md`, section 8.

---

## Final pass: joining everything together

Plan: `plans/11-final-pass.md`. Every module had been built and checked on its own; this pass looked at the app as one thing, the way a new customer and a new host meet it. It adds no new product feature. Before planning, every page, link, piece of wording and email was surveyed.

**What was found, and what was done**

| Found | Done |
| --- | --- |
| No way around the app: each page drew its own "back" link (eight different labels), and five screens had no link out at all. | One top bar on every page: Your calls, Find a host, Hosting, Your account (and Admin for the founder), the person's name and Log out; for a visitor: Find a host, Log in, Create an account. A small footer with Rules, Terms and Privacy. The live call page keeps only its one small link, so nobody leaves a call by accident; the sign-up steps show only the name "Connect". |
| A visitor saw a login form and nothing that explains Connect. | A small front page: what Connect is in three steps, the search box, Create an account and Log in. Logged-in people still get "Your calls" at the same address. |
| Signing up lost your place: a visitor who picked a time and created an account ended up on an empty home page. | The page travels through "Create an account", the confirmation email, "send it again", Google, and the welcome step. The same was done for the links in emails the app already sends (a request, a call, results, "requests waiting"): someone who has to log in first comes back to that page. |
| A new host was not told the steps, and got no email when the founder decided about their profile. | A "Getting started" list at the top of Hosting: profile, ID check, approval, payouts (only for a host who charges), calendar; each marked done or not, with its link. An email when a profile is approved, declined or suspended. |
| A test-only page ("Create a test call") was still there. | Removed. The helper behind it stays for the check scripts. |
| The results page showed developer data to the two people on a call. | The raw record from the video service, the "room closed" line and the detailed reasons a record needs review are for the founder only. The totals and the list of connected periods stay, because they explain the charge. A customer also gets "Book another call with ..." (not across a block, and not when the host's page is hidden or closed), and the host's payday is written as a normal date. |
| The same thing had different names. | "Call", "request", "customer", "host", "Hosting", "log in" everywhere people read. The card wording a customer agrees to was left alone on purpose: it is on the lawyer's list. |
| Every browser tab said "Connect". | Each page has its own title. |

**Decisions (the builder's, as from module 5 on)**

| Question | Decided | Why |
| --- | --- | --- |
| Where the top bar is drawn | With each page, not in the one frame around all pages | A shared frame would have to be told to redraw at every place the answer can change (log in, log out, finishing sign-up, a new name). Drawn with the page it is always right. Astra preferred the shared frame; both work. |
| Time zone | The label now says what it does ("used for the times in your emails"); screens keep using the device's time zone | Changing how every time is shown is a risk for no gain. |
| A hidden or paused host | The approval email does not say "public" when the host has hidden their page; Hosting shows a notice when the account is paused | Found by Astra: the page could look fully set up while nobody could book. |
| Left for later, on purpose | How the app looks (it stays plain); a receipt by email (Stripe sends its own once switched on in the live account); a page listing all of a host's earnings; an email reminding people to rate | Each is either a setting, a matter of taste, or a new feature, not a join. |

**Astra's check of the plan** (15 November 2026): approve with changes, 13 points; each is listed with what was done at the end of the plan. Taken: a stricter "come back here" rule; every branch of sign-up; the front page chosen by "nobody is logged in"; the decision and its email saved together, emailed only when the answer changes; emailed links keeping their place; the detailed review reasons for the founder only; the title and time-zone wording. Not taken: the bar in the shared frame (above). One point was checked and found not to be so: hosts are already emailed when a booked request arrives.

**Astra's review of the code**: ship with changes, 9 points, all taken.
- The journey script could change things it had not made (must): its paid part is now skipped while the test host has requests waiting, and the top of the script says plainly what else it touches.
- The "come back here" rule could be slipped past with a cleverly written address such as `/x/../api/...` (must; an automatic security check on the commit found the same thing first). It now judges the address a browser would really open, with tests.
- "Book another call" ignored blocks and closed accounts. Fixed, and checked by the script.
- A founder who was in a call themselves lost the raw record. Fixed.
- A paused host could look fully set up with no explanation. Hosting now says so.
- The page walk accepted any redirect. It now compares exactly and follows each link to where it ends; three more pages were added.
- The approval email said "public" even for a hidden page. Fixed.
- Two small ones: each decision email has its own name, and a missing profile is reported as missing.

**How it was checked**
- A new script, `scripts/journey-check.ts`, 58 checks. One story across every module: a host signs up, sets up and is approved (and gets the email); a visitor finds them, picks a time, creates an account and lands back on that time; asks with a note; the host accepts; the call happens; both rate; each is in the other's contacts; then a paid call with the sandbox host from the saved card to the hold, the charge and the host's payday. Then every page as a visitor, a customer, a host and the founder: it answers as it should, has the right top bar and its own tab title, and every link on it leads somewhere. The top of the script says what is real and what is pretended (the ID check, who was connected, the passing of days).
- To prove the script has teeth, two things were broken on purpose (the "book again" rule, and the top bar on one page): 4 checks failed, and all passed again with them back.
- 248 automatic tests (6 new for the "come back here" rule, 4 for the host emails), lint, types and the build pass.
- The nine earlier journey scripts all pass: accounts 100, safety 60, notifications 33, booking 94, "call now" 73, adding time 107, ratings 73, verified customers 30, payments 71.
- By hand in a browser, as a visitor with a throwaway account: the front page, a host's page, picking a time, "Create an account", the confirmation link, the welcome step, and landing back on the chosen time with the full top bar. Also looked at on a phone-width screen.

**CodeRabbit's review (pull request 16):** 12 comments. Each was checked against the code or the source before anything was changed; all 12 held up and all were taken, each as a small change.
- In the app (3):
  - The new sentence on the host's "Requests for calls" page said that requests for a call right now are not listed there. They are, and they can be answered there. The sentence now says so, and that they need an answer within 2 minutes and show up live on "Available now".
  - The suspension email said waiting requests "have ended" while that work is done a moment later and can fail. It now says they are being ended.
  - The journey script stopped with an error if the test host had no free time more than 4 days ahead, before it reached the walk over every page. It now skips only the paid part, with a note (tried by pretending there was no such time: 48 checks ran and passed).
- In the messaging research notes (9), which are what a later build would start from:
  - The reason given against end-to-end encryption was wrong ("reports could not be reviewed"). A reporter's own device can hand messages over. The real reasons: we could see only what a reporter hands over, could not save a whole conversation as evidence ourselves, and the build would be far larger. Corrected in the comparison page and the safety note. (The builder's main report did not make the claim.)
  - Three points on how messages would be ordered and counted: do not use time-based ids as the "what is new" marker; take the conversation's lock before a message gets its number, not after; and a person's own message must not show them an "unread" dot.
  - The one-year keeping of evidence for a report to the national hotline (NCMEC) runs from the day our report is submitted, not from the user's report.
  - Two sentences claimed too much: booking-only messaging narrows abuse, it does not remove it, and it does nothing about abuse inside a booking.
  - One price summary included a service whose price at 10,000 users could not be found.

**A second look (15 November 2026), asked for by the founder:** the builder read the whole change again and tried the "come back here" rule on a set of real and hostile addresses; nothing new was found. Astra reviewed the branch a second time: eight of its nine earlier points confirmed fixed, and two points left.
- Taken: when a call's record needs review, the two people were told that Connect looks at it "before anything is charged". That is not always true: a call can be charged and its record turn out wrong afterwards. The sentence now only says a person at Connect looks at it; the receipt above it says what happened to the money.
- Not taken: Astra asked again that the journey script charge only its own call, by adding a "this call only" option to the charging step. The script runs that step with the real clock, so it does exactly what the always-on helper does every minute anyway, and only on this computer's test database. Adding a test-only option to the money code is not worth that. The script's header says what the step does.

**What the checks cannot cover:** a real two-person video call, the real ID check at Stripe and real email delivery, as before. The words on the front page are a first draft for the founder to change.

---

## Module 10: Connection check before a call

Plan: `plans/12-connection-check.md`, checked three times by Astra and once by CodeRabbit before any code was written (pull request 17). The founder's idea: hosts do their own customer service, so a call that goes badly because of someone's internet should not become a complaint against the host. A short check before the call tells each person whether their own connection has a problem, while there is still time to do something about it.

**What the founder decided (15 November 2026)**

| Question | Decided |
| --- | --- |
| A weak or failed test | Warn only. Joining is never blocked. |
| A sign during the call when someone's connection is weak | No: it distracts the person on the call. The small bars icon of the video toolkit is hidden too. |
| Keep the result, or show it afterwards | No. Nothing is kept, and nobody sees anyone else's answer. |

**What was built**
- **The test**, about 12 seconds, in the background, on the person's own device. It connects to the video service the way a real call does, but to a private test room; sends a made-up moving picture (not the camera) for about 8 seconds; reads the reports the video service sends back (how long a round trip takes, how much was lost); and cleans up after itself. It can be stopped at any moment. It is written with the video toolkit the app already uses, not with that toolkit's ready-made test, which cannot be stopped and leaves a drawing loop running.
- **Four answers in plain words**, each with a tip: no problems found; weak (round trip over 0.4 seconds, or more than 3% lost); could not connect; not measured. A figure that is missing or makes no sense is never taken to be good. A failure on our side is "not measured", never a problem with someone's internet.
- **Where it shows.** On a call's page, above the countdown and the camera check, it starts by itself once. Pressing "Join" stops it at once: joining never waits for it. On a page of its own, "Test your connection", linked from Hosting and from "Available now". "Test again" always works.
- **A private test room, never a call's room.** The server makes up the room's name and the name the test connects under, both from the test's own number. The room takes one participant; the pass can send and not receive, and can only be used to connect in its first minute. Messages from the video service about a test room belong to no call and are not kept, so a test cannot reach a call's record or its charge.
- **Limits:** 10 tests per person per hour, and at least 20 seconds apart, counted under a lock of that person's own. For logged-in people, from our own pages, not for a paused account, and not while the founder's "stop joining" switch is on.
- **Tidying up.** The always-on helper ends every test 90 seconds after it started, in a loop of its own: it cancels the pass, deletes the room, and marks the test only when the video service confirms the room is gone. No pass is handed over when making the room took 20 seconds or more, so nobody can still connect after the tidying up. Rows are removed after a day, but only those whose room is confirmed closed.
- **During a call** the bars icon in the corner of a person's picture is hidden.
- **Nothing about an answer is stored or sent to the server.** One new table holds only who started a test and when, for the limit and the tidying up.

**Decisions (the builder's)**

| Question | Decided | Why |
| --- | --- | --- |
| When the test starts by itself on a call's page | Only when the call starts within 30 minutes; before that the person can start it with a click | The plan said "once, by itself". A check a day ahead says nothing about the connection at call time, and would use allowance for nothing. |
| How "Join" stops the test | The call screen announces that "Join" was pressed, and the test listens | The test sits outside the call screen, which redraws every second; this way neither has to know the other's insides, and joining waits for nothing. |
| What the browser remembers | Two notes in the browser tab only: when a test last finished (no test starts by itself within 15 minutes of it), and, per call, that the person pressed "Join". Never the answer | As planned. |
| The step that keeps a message from the video service | Moved into a function of its own, unchanged | So the check script can prove that a test room's messages are not kept. |

**Astra's review of the code** (15 November 2026): ship with changes. It confirmed that a test cannot touch a call's room, its attendance record, the "one call at a time" rule or a charge, and that moving the step that keeps the video service's messages into its own function changed nothing. Ten points:
- Taken (must): the check script pretended, for every person's tests, that their rooms were closed. On a shared database that would have left other people's test rooms unwatched. Everything the script pretends is now kept to its own made-up person.
- Taken (must): a test's starting moment was read before waiting for the person's lock, while the 20 seconds were counted from after it. A start that had to wait very long could have been handed a pass for a room the helper had already tidied up. The moment is now read once, with the lock held, and both counts start from it.
- Taken (must): a test that was about to start by itself could still start after "Join" was pressed. Pressing "Join" now cancels it.
- Taken: a call's page opened more than 30 minutes early and left open never started the test by itself. The page now waits for the moment.
- Taken: every failed attempt to connect was called "could not reach the video service", also when the video service itself refused or failed. Only a real failure to get through says so now; the rest is "not measured".
- Taken: a hundred tests that keep failing to close could have kept all later ones from being ended. They are now picked in no fixed order.
- Taken: tools that delete a made-up person removed that person's tests without ending their rooms. They now end the rooms first, and keep the record when a room cannot be confirmed closed.
- Taken: two checks claimed more than they tested (the room's one-participant limit is now read back from the video service; the tidying up is labelled as being of an empty room). Added: the room cannot be made at all; a start that had to wait for the lock.
- Taken: a test in a browser tab that is in the background ends as "not measured": the browser slows such a tab down, and what would be measured is that, not the connection.
- Noted, not changed: the video toolkit keeps one shared waiting time per project after a failed connection. A "Join" pressed right after a test that could not connect may inherit a few seconds of it. A call would not connect on that network at that moment anyway, and avoiding it would mean changing the toolkit.

**How it was checked**
- A new script, `scripts/connection-check.ts`: 27 checks against the local database and the real video service. The limits (10 an hour, 20 seconds apart, three starts at once); no pass when making the room took 20 seconds or more, or failed; a start that had to wait; a real test room with its pass (the server's own room and name, send only, one minute, one participant); messages about a test room are not kept for any call; the helper ends a test after 90 seconds, tries again when the room is not confirmed gone, and removes old rows only when closed; nothing pretended touches another person's tests.
- 300 automatic tests (12 for the rule that turns figures into an answer), lint, types and the build pass.
- The eleven other scripts pass: the whole journey 60, refund requests 104, payments 141, adding time 110, accounts 100, safety 60, notifications 33, booking 94, "call now" 73, ratings 73, verified customers 30.
- By hand in a browser against the real video service, as the test host: the test on its own page answered "No connection problems found" after about 12 seconds; on a call's page it started by itself above the countdown, the countdown and the change to the camera check did not restart it, pressing "Join" in the middle of a test removed it at once, and in the call the bars icon was hidden. A failure on our side (a local server holding old code) correctly showed "not measured".

**CodeRabbit's review (pull request 21):** four comments. Each was checked against the code first; all four held up and all were taken, each as a small change.
- A connection that dropped in the middle of a test could still be called "no problems found", because the good reports from before the drop were kept. A connection that is lost, or has to be made again, during the test is now "weak", whatever came back before. This is in the one shared rule, with tests. (CodeRabbit asked only that it never be "good". "Weak" was chosen over "not measured" because a connection that drops within a few seconds is exactly what the test is there to catch.)
- On a call's page the moment for starting the test by itself was worked out with the device's own clock. A device with a wrong clock would have started it late, or not before the call. The server now says how long to wait, from its own clock.
- If a person started the test themselves a few seconds before that moment, the automatic start would have stopped their test and started another, which the 20-second rule then refused: they would have seen "not measured". A test that is running is now left to finish.
- The check script used the seed customer as "somebody else" and removed all of that person's tests afterwards. It now makes a second made-up person for that, and removes only its own made-up people.

**A second look by the builder (15 November 2026), asked for by the founder:** the whole change was read again, line by line. The server side, the rule and the test itself were found sound. Two small things in the box on screen were changed, and nothing was added beyond them.
- When the moment for starting by itself came while the page was in a background tab (a call's link opened and left for later, which is common), the test ended at once as "not measured", and then did not start again by itself for 15 minutes. It now waits until the person looks at the page.
- If the page around the box had been drawn again while a test was running, the test would have been stopped and the box left saying "Testing…". Nothing draws that part of the page again today; the box now no longer depends on it.

**What the checks cannot cover, and the founder's friend tests must:** a weak connection (it cannot be made on this computer), a real iPhone, hotel Wi-Fi, mobile data on the move, and a network that blocks video calls. A test that is still connected when the helper ends it could not be tried either: that needs a browser held open on purpose. The two limits may need adjusting after the friend tests.

---

## Module 11: Refund requests, taking the money later, and a record of call quality

Plan: `plans/13-connection-refunds.md`, ninth version, checked by Astra six times and by CodeRabbit before any code was written (pull request 18). Built after module 12, because it relies on hosts collecting their own earnings.

**What the founder decided (15 November 2026)**

| Question | Decided |
| --- | --- |
| What a booked call charges | Stays as it is: the time the host is in the room. |
| How long a customer has to ask | 24 hours after the call ends. |
| The reason | The customer picks one: "The connection was bad" or "Something else". |
| Who answers | The host, within 24 hours, with a message if they like: charge in full, less, or nothing. Passing a "no" on to Connect is left out for now. |
| When the money is taken | About 24 hours after the call when nobody asked. With a request: at once when the host answers; with no answer, about 24 hours after the request. |
| The safety limit | Never later than 12 hours before the card's hold ends. |
| No answer in time | The money is taken in full, and the host cannot collect that call's money until they answer. Nothing is refunded or refused automatically. |
| A record of call quality | Collected for every call. Shown only for a request about the connection: to the customer before they confirm, then to the host. The founder can see it for any request. |
| Refunding automatically | Later, once real calls show what good and bad calls look like. |

**What was built**
- **When the money is taken.** Minutes after a call the amount is worked out and shown to both people as "To be charged", with the time. It is taken 24 hours and 10 minutes after the call when nobody asked; when the host answers a request; or 24 hours and 10 minutes after the request. (Changed later the same day: counted from the call's start, with 3 minutes in place of the 10; see "A later change" below.) Never later than 12 hours before the hold ends, and the app keeps trying until the hold ends. Before any money is taken the call's record is looked at again. A charge under the founder's review, a record that is not complete, and a charge for cancelling late keep exactly the rules they had.
- **One locked step per call.** With the call locked, the request and its answer are read, the record is looked at again, and the charge (or the release) of each payment is written down before Stripe is asked. An answer is saved under the same lock. So whichever was written down first is what happens: an answer is never replaced by "in full", and a charge that was already written down is carried out as written.
- **Asking.** On the call's page, for 24 hours: "Ask for a refund", one per call, with the reason. For "the connection was bad" the customer is first shown the call's connection record, and what is sent is what was seen: if the record changed in the meantime, nothing is sent and they are asked again.
- **The host's answer**, for each charge of the call (the call itself, and each time that was added): in full, less (at most an amount, 50 cents or more), or nothing, with an optional message of up to 300 characters. "In full" is what the record gives when the money is taken; "less" is the most the customer pays. Under 50 cents nothing is taken. The receipt says "charged $5.00 of $13.33, lowered by the host" (or "by Connect").
- **After the money was taken** the host answers with a "no" or with the refund form they already had. Every refund can now carry a message to the customer, shown beside the refund and in an email.
- **The hold on collecting.** A host cannot collect any charge of a call whose request is not answered, or whose answer is still being applied. It is checked in the same locked step that starts a collection. A request counts as answered once the host answered or said no, a refund started after the request has gone through, or the founder closed it.
- **The founder.** A list of requests still waiting, oldest first, on "Reports and safety", with the room name for the video service's dashboard. On the call's page the founder sees the connection record for any request, can answer in the host's place before the money is taken, refund, or close the request. The admin page lists money still on hold after a call with the time it is due, and shows for a lowered charge what the record gave and who lowered it.
- **The record of call quality.** One invisible piece in the call screen notes the video service's grade for each person's connection: on joining, at every change, and twice a minute in between; it sends them in small batches in the background. The server only accepts them from a logged-in person on that call, from our own pages, while the room is open, up to 4,000 per person and call. The notes are removed after 60 days. A short summary (when each person was connected and why each connection ended, in neutral words, and about how long at each grade as each browser reported it) is saved with every request and kept for a year.
- **Emails.** To the host when a request arrives, and one reminder halfway; to the customer for the answer, a late "no", a closed request, and every refund. Each is written in the same database step as what it reports.
- **An alarm that does not depend on the helper.** The helper notes the time whenever it finishes a round of payment work. The address `/api/health` answers only "healthy" or "not healthy": not healthy when that note is older than 10 minutes, when a money action has had no answer for more than 5 minutes after the usual check, or when a call's money is more than 5 minutes past the moment it should have been taken.

**Decisions (the builder's)**

| Question | Decided | Why |
| --- | --- | --- |
| The plan's on/off switch for the new timing | Not built | It was a way to build in steps. Everything lands in one pull request, so the switch would be dead code from the first day. |
| An answer that arrives in the last 10 minutes | Accepted as long as the automatic charge has not been written down yet; the lock decides | The 10 minutes exist so that a late answer still counts. Refusing it by the clock would throw that away. |
| An answer that loses the race with the automatic charge | The host is told the money has been taken and uses the refund form | Turning it into a refund automatically would be a second way to refund, for a case the 10 minutes all but remove. |
| "Took place" (who can ask) | A paid call that was not cancelled, has ended, and still has money on hold or taken | When nothing was charged there is nothing to ask back. |
| A request on a call whose hold was released after a review | Needs no answer, and is not on the founder's list | Nothing was charged. The page says so. |
| The customer's email about an answer | Sent when the answer is saved, and says what the host decided; the exact amount is on the call's page | The answer is the news. The email is written in the same step as the answer, so it cannot be lost if the money step is finished later by the helper. |
| When a record stops adding up at the moment the money is taken | It goes to the founder's review under today's deadline; past that deadline the hold is released | The plan's rule: a doubtful record is never charged automatically, and a refund request starts no new deadline. An automatic check flagged this; see the reviews below. |
| The terms and the privacy page | Not changed | Both are placeholders for the lawyer. What they must say is on the launch list. |

**Astra's review of the code** (15 November 2026): ship with changes. It found no way to take a charge twice, and judged the point the automatic check had flagged (a record that stops adding up after the review deadline has passed: the hold is released) acceptable as built, because restarting the review clock would go against the plan. Ten points:
- Taken (must): after a host had answered "at most $7", a charge that then came under the founder's review could be charged in full by the founder. A reviewed charge now stays within an answer that was already accepted, and after "charge nothing" the hold can only be let go.
- Taken (must): inside the locked step the call's record and the quality summary were read over a second database connection. Under load every connection could be held by a step waiting for another one. Both are now read through the step's own connection.
- Taken (must): when one charge of an answered call came under review, the other became collectable while the answer was not finished. An accepted answer now holds the call for as long as any of its money is on hold.
- Taken: the shared moment for a call's charges could move later after one of them had gone through. It is now decided by the earliest hold among all the call's charges, also those already taken.
- Taken: after a refund had answered a request, an old "no" or the founder's "close" could still be saved over it and send a second, contradicting email. A refund that went through now protects the outcome. The locks are also taken in the stated order in every step: the call, its payments, then the request.
- Taken: the health check did not see an accepted answer for which nothing was started when the call's room could not be confirmed closed. It now does.
- Taken: after a year the request's texts were removed, but copies stayed in the saved emails. Those go too; the record that each email was sent stays.
- Taken: a charge waiting to be taken showed what the record gives even after the host had answered "at most"; it now shows what the answer allows. A request on a call under review said the money "has been taken"; the page and the host's email now say it is still being decided.
- Taken: four checks claimed more than they tested and were renamed, and the missing cases were added (an answer followed by a review; two charges with different hold ends; a refund followed by a stale "no"; each order of the race between an answer and the automatic charge, on purpose).
- Taken: a reminder to the host that is still waiting to be sent is dropped once the request has been answered.

**How it was checked**
- A new script, `scripts/refunds-check.ts`: 104 checks against Stripe's test area. Who may ask and when (including the last seconds); the two reasons and "what is sent is what was seen"; the host's three answers on a call with one charge and on a call with added time, each taking exactly that amount once; an answer and the automatic moment at the same instant, in both orders; an answer saved before the record is final and carried out later by the helper; one charge through and one whose answer from Stripe never came back; no answer, then taken in full; a late "no", a late refund in full and in part, one on its way, one that failed, one started before the request, a stale "no" after a refund; the founder answering in the host's place, closing before and after the money was taken; a call under review with a request open, released when nobody decides; an accepted answer followed by a review; two charges with different hold ends; the hold on collecting and its release; the health answer; the notes about connection quality (who may send them, when, how many); the reminder; what is kept for a year.
- To prove the new script notices mistakes, two rules were switched off on purpose (the host's "at most" and the hold on collecting): 16 checks failed, and all passed again with the rules back.
- The payments script now checks that nothing is taken minutes after a call, still nothing a minute before the planned moment, and the charge at 24 hours and 10 minutes; a late cancellation is still charged at once. 141 checks.
- The added-time script checks that both charges of a call wait for the same moment (110 checks). The whole-journey script checks that the customer sees "To be charged" and "Ask for a refund" on the call's page, and is charged a day later (60 checks).
- The other scripts pass unchanged: accounts 100, safety 60, notifications 33, booking 94, "call now" 73, ratings 73, verified customers 30.
- 288 automatic tests (new ones for the timing rule with the plan's own table of hours, the quality summary, the notes, who may open the record, and "from our own pages"), lint, types and the build pass.
- By hand in a browser, with a made-up call in which the host's connection dropped for a minute: as the customer, "To be charged" with its time, the connection record shown before sending, the request sent; as the host, the request with the same record and the time by which an answer costs nothing, the answer "at most $6.00" with a message; the receipt then read "Charged $6.00 of $12.00, lowered by the host". The host's page before any request shows no record and no request.
- In a real call with the video service (one browser, camera and microphone refused by the test browser): the call screen sent its notes, first "unknown" on joining and then "excellent", stamped with the server's clock.
- The health address answered "not healthy" with no helper running, and refused nothing else it should not.

**CodeRabbit's review (pull request 20):** five comments. Each was checked against the code first; all five held up and all were taken, each as a small change. None was about money being taken wrongly.
- The founder's list of waiting requests said "the money has been taken" for a call whose charge is still on hold and under review. It now says the charge is still being decided. (Astra's review had corrected the same wording on the call's page and in the host's email; this list was missed.)
- When a person left a call, only the first 60 of the notes still waiting to be sent went out; after a stretch of bad connection there can be up to 300, and those are the ones that matter most. Everything waiting is now sent on leaving.
- The helper noted "payment work finished" also when it had done no payment work, because Stripe's key was missing. So the health address could say "healthy" while no money was being taken. The note is now only written when the work really ran. A deployment without Stripe's key therefore answers "not healthy", which is right for an app that takes payments.
- After a year, the texts of a request were removed first and their copies in emails second. If the second step failed, the copies would never have been found again. Both now happen in one step, or not at all.
- "Does this come from our own pages?" compared the page's address with a header that the sender of a request can write. A browser would not let another website do that, so the risk was small, but it is now compared with the app's own address from its settings. Tried against the running app with a forged header: refused.

**What the checks cannot cover, and a friend test must:** two people in one call with a truly bad connection, to see what the grades and the reasons look like; and a real Visa card's hold from the call to the charge a day later. Stripe's test area shows amounts and steps; it does not show the real fee or a real bank's behaviour. The outside watching service for `/api/health` has to be set up with the hosting.

---

## Module 12: Hosts collect their earnings when they want

Plan: `plans/14-paying-hosts-sooner.md`, checked by Astra and by CodeRabbit before any code was written (pull request 18).

**What the founder decided (15 November 2026)**

| Question | Decided |
| --- | --- |
| How long before a call's money can be collected | 2 days after the call, down from 7. **Changed by the founder on 15 November 2026, after modules 10 to 12 were merged:** 24 hours after the call ends when the customer did not ask for a refund. (The customer's 24 hours to ask count from the call's start, so they are always over before that.) With a refund request it stays 2 days, and never before the host has answered. See "A later change" below. |
| Who starts the payment | The host, with a button. No automatic weekly payday any more. |
| How often | Once every 24 hours, counted from the host's last collection. |
| Money nobody collects | **Decided by the founder on 15 November 2026: no automatic sending.** Money a host does not collect stays until they collect it. The founder sees it on the admin page and settles old amounts by hand, and can run a final collection for a closed account. |

**What was built**
- **The date.** A host's share is ready 2 days after the call ends, to the minute, and never before the charge is recorded. (Since 15 November 2026: 24 hours when the customer did not ask for a refund; see "A later change" below.) It is fixed when the charge is recorded and never moved. Charges made before this change keep the payday date they had and are collected with the button from that date on.
- **The button.** On Hosting, under "Getting paid": what is ready (with the amount that will be sent after the 25-cent charge), what is not ready yet and why for each call, and the result of the last collection as it really stands: sent, being checked, could not be sent. It also says when the host can collect again, and that Stripe pays the bank on its own schedule.
- **One collection is a record of its own.** A press is accepted in one locked step: the same press arriving twice gets the collection it already made, the 24 hours are checked, and every share that is ready is locked, checked once more and written down as "being sent" with its exact amount, all before Stripe is asked. So two presses at once make one collection, and a crash never leaves a press that half happened.
- **What holds a share back:** being inside its 2 days, a bank dispute, a refund on its way, a money action whose outcome is not known yet, and a message from Stripe about a dispute that has not been handled. The payout account is checked with Stripe at the moment of the press.
- **The 25-cent charge** is taken once per collection, from the largest share, never more than that share. If that share fails, the charge is waived. If nothing in a collection goes through, there is no charge. It is recorded per collection; the old per-payday records are kept as history and no longer used.
- **The always-on helper** no longer starts paying anyone. It still finishes every transfer a collection wrote down, whether Stripe's answer was lost or the request never left, without the host pressing again. One exception: if the helper only gets to a transfer more than 23 hours after it was written down (it normally does within about a minute, so this means the helper was not running for a day), it no longer repeats the request, because Stripe may have forgotten it and could send the money twice. It asks Stripe whether the transfer exists. If it does, it is recorded. If it does not, the helper does not send it late: that share is ready again, the host sees it as "could not be sent; it stays ready", and it goes out with the host's next collection.
- **Hosts who cannot press.** A paused host can still collect. For a closed account the founder runs a final collection from the admin page, under the same rules, and the record says who pressed.
- **The founder's view.** The admin page lists, per host, everything earned and not yet collected, read on its own.
- **Wording.** Beside each call's payment: "Not collected yet. Ready to collect from …" with the time. The Hosting page explains the new rule and the charge.

**Decisions (the builder's)**

| Question | Decided | Why |
| --- | --- | --- |
| A message about a dispute that is not handled yet | No collection for anyone until it is handled (the helper does that within minutes); the press is refused with a sentence that says so, and uses up nothing | This is what the weekly payday did. Working out which charge the message is about, before it is handled, would be new code for a wait of minutes. |
| A very large collection | One press keeps sending for about 20 seconds; the helper finishes the rest, and the host sees them as "being checked" | A page should not hang for minutes. Nothing is lost: every transfer is already written down. |
| A share so small the charge takes all of it | It counts as sent only once another share of the same collection has gone through; otherwise it stays ready | This is what "a collection in which nothing went through carries no charge" means for the one case where nothing is sent to Stripe at all. |
| The confirmation before collecting | The amounts are shown right above the button; pressing it is the confirmation | A second "are you sure" screen adds a step and nothing else: the result is shown straight after. |
| The founder's final collection | Only offered, and only accepted, for a closed account | An open account collects for itself. |

**Astra's review of the code** (15 November 2026): ship with changes. No way was found to send a share twice, to the wrong host or account, or alongside a refund. Six points:
- Taken (must): the 24 hours were counted from the moment the press arrived, not from the moment it was accepted, so the next collection could come a little early. The moment is now read inside the locked step.
- Taken (must): when something unexpected went wrong, the host was told "before anything was sent" and the founder "nothing was changed", which could be untrue (for example when the collection was saved and only the answer got lost). Both now say that the result could not be confirmed and where to look. "Nothing was sent" is kept for refusals that happen before anything is accepted.
- Taken: while a message about a dispute is waiting, the page offered the button and the press was then refused. The page now shows the reason instead of the button.
- Taken: two checks claimed more than they tested. The rule "only for a closed account" now lives in the money code, where the script tests it (refused for an open account). The added-time script now looks at the charge really taken, not the one planned. A check was added for the helper coming back more than 23 hours later.
- Not taken: a marker for one rare in-between state (the app stops after sending the only other share of a collection of two tiny shares, before recording the charge). The helper settles it within about a minute and nothing is wrong meanwhile.
- Noted: the plan says the terms change with this. The terms page is still a placeholder for the lawyer; it has no payday wording to change. It is on the launch list.

**How it was checked**
- The payments check script, with its paying-out part rewritten around collections: 139 checks against Stripe's test area, all passing. They cover: nothing is sent without a press, however long the helper waits; a press sends everything ready and nothing else; a share a second before its 2 days stays, and exactly at them goes; another host's money is untouched; one 25-cent charge per collection; a second press inside 24 hours refused, exactly at 24 hours accepted; two presses at once, and the same press twice; the first press arriving again days later; a dispute, a refund on its way and an unhandled Stripe message each holding money back; one collection in which Stripe refuses one share and the answer for another is lost; the charge waived when the share carrying it fails; a refund refused while its share is being sent; the app stopping right after accepting, finished by the helper; a collection in which nothing goes through; the helper coming back more than 23 hours later; two shares smaller than the charge; charges from before the change, including one already being sent; the founder's final collection (refused for an open account); and a real bank dispute at Stripe.
- To prove the script notices mistakes, two rules were switched off on purpose (the 24 hours, and waiting for a refund): 6 checks failed, and all passed again with the rules back.
- 252 automatic tests (new ones for the date, for what holds a share back and for the charge), lint, types and the build pass.
- The other nine scripts pass: the whole journey 59 (the host now collects in it), adding time 108 (one collection takes the call's own payment and the added time's), accounts 100, safety 60, notifications 33, booking 94, "call now" 73, ratings 73, verified customers 30.
- By hand in a browser, as the test host: money ready with the button, a long "not ready yet" list with the reason beside each, a collection with a mixed result (two shares sent, one refused on purpose, the charge waived), the same page inside the 24 hours, and the page while a Stripe message was waiting. As the founder: the list of uncollected money and the final collection for a closed account. Also at phone width.

**CodeRabbit's review (pull request 19):** one comment, on this record itself, and it was right. The record said the helper finishes every transfer without the host pressing again. That is not so for a transfer the helper only reaches more than 23 hours later: if Stripe never made it, the share is ready again and goes out with the host's next collection. The code already did this and the check script tests it; the sentence above and two notes in the code now say it.

**What the checks cannot cover:** Stripe's real timing for paying a host's bank, and whether Stripe's own rules allow the money to sit for long. A real payout to a real bank has not happened yet (Stripe's test area only).

---

## A later change: a host's share is ready 24 hours after the call when nobody asked for a refund

**The founder's decision (15 November 2026).** Asked whether a host can collect 24 hours after a call when the customer did not ask for a refund, the builder answered that it was 2 days, and recommended keeping 2 days until real calls show how often something goes wrong after a charge. The founder decided: 24 hours when the customer has not asked for a refund.

**What changed**
- A host's share is ready **24 hours after the call ends** when there is no refund request on the call, and never before the charge is recorded.
- The customer's 24 hours to ask for a refund are counted **from the call's start** (they can ask once the call has ended). A request sent in the last seconds is still accepted for 3 minutes more, and the money of a call nobody asked about is taken then: 24 hours and 3 minutes after the call's start. A call lasts at least 5 minutes, so asking is always over, and the money taken, before the host can collect. (This is the rule since the second decision below. The first version counted everything from the call's end.)
- With a refund request on the call nothing changes: 2 days after the call, never before the charge is recorded, and never before the host has answered.
- Whether there is a request is looked at when the charge is recorded, in the same step. If the customer asks only after a charge was recorded (possible for a charge the founder makes after a review, inside the customer's 24 hours), the date of that charge moves to the 2 days in the step that saves the request. The date never moves earlier.
- The Hosting page says so.

**What this gives up, said plainly.** Once a host has collected, the app cannot refund that charge and cannot take the money back from the host. With 2 days there was a day between the charge and the earliest collection in which a host could still refund through the app, and in which a bank dispute or a changed record could still be noticed. For a call nobody asked about, that day is gone: a host can collect soon after the customer is charged. The customer's own time to ask is a little shorter than it was: 24 hours from the start of the call, so 23 hours after a one-hour call. A bank dispute that arrives later is a loss Connect carries, as before.

**Astra's review of the first version (everything counted from the call's end):** ship with changes, one point that had to be fixed. The first version made the share ready at exactly 24 hours, while a customer's request is accepted until 24 hours and 10 minutes. For a charge recorded early (one the founder makes after a review), a host could have collected in those 10 minutes and a request could still have arrived afterwards, with nothing left to refund through the app. An automatic check on the commit found the same thing. Fixed with the smallest change: the share is ready at 24 hours and 10 minutes, the same moment asking ends. Ordinary calls are not affected, because their money is only taken at that moment anyway. Also taken: a check with the real clock (a call that really ended more than a day ago), since the other checks use a pretended clock for the taking and the real one for the recording; and plainer wording on the Hosting page. Astra confirmed that every way a charge is recorded goes through the same step, that the extra look at the request cannot deadlock, and that a request which is not answered still holds the money.

**CodeRabbit's review (pull request 23):** four comments, all right, all taken.
- Three were about words: two summaries in this record and the note on plan 14 said "24 hours" where the rule is 24 hours and 10 minutes; and the Hosting page said money with a refund request "can take up to 2 days", where 2 days is the earliest, and only once the host has answered.
- One was about the rule itself. A charge the founder makes after a review, before the customer has asked, got the date of a call nobody asked about. If the customer then asked, the date stayed, so after the host's answer the money could be collected well before the 2 days that apply to a call with a request. The record had named this as an accepted edge; it is now closed instead, with a few lines: the step that saves a request moves the date of any charge of that call that was already recorded to the 2 days.

**The second decision the same day (15 November 2026): the customer's 24 hours count from the call's start.** The founder asked for a rule that is easier to say: a host can collect 24 hours after the call, and the customer's 24 hours are counted from the call's start, so that the call's own length keeps the two apart. The builder pointed out two things. First, the customer's time was counted from the call's end until then, so this is a change for customers too. Second, the 10 minutes in which a last-second request is still accepted would reach past the collecting moment on a 5-minute call, so they had to become shorter: 5 minutes would leave nothing spare, and 3 was recommended. The founder chose 3 minutes. The same 3 minutes now also follow the host's deadline to answer a request.
- What it costs: a customer has a little less time to ask (23 hours after a one-hour call), and the money is taken a little earlier.
- What got simpler: the call's length, and time added to it, no longer play any part in when the money is taken or in how long the host has to answer.
- **Astra's review of this version:** ship with changes. It found no way to collect while a request could still be accepted on any call that can be booked, also with the shortest call of 5 minutes, with added time and with instant calls, and it checked the exact boundary moments and the locks. Nothing relied on the money being taken later. One point taken: the helper the check scripts use to make a call could make a paid call shorter than the 3 minutes, which would turn the order round; it now refuses a paid call shorter than 5 minutes. A test also keeps watch that the 3 minutes stay shorter than the shortest call a host can offer. Its other points: this record and the two plans still described the earlier times (they now say what applies), and the whole-journey script took the money at a later moment than the new one (it now uses the new one).

**CodeRabbit's second review (pull request 23, after the second decision):** two comments, both right, both taken.
- The Hosting page said the money is ready 24 hours after the call ends. That is the usual case, but not when the customer's payment goes through later (a charge under the founder's review, or a card that needed another try). It now says "once the customer's payment has gone through".
- A gap in timing, raised twice. The step that saves a refund request locked only the call. A charge that was being recorded in the very same instant (in practice one the founder makes after a review) could look for a request just before it was saved, and keep the 1-day date although a request exists. Nothing could be lost by it: such a share is still held until the host has answered. But the rule "2 days with a request" would not have held exactly. Closed with two lines: saving a request now also locks the call's payments, in the same order every other step uses (the call, then its payments), so the charge either sees the request or is finished before the request moves its date.

**How it was checked:** the rule's own tests (asking ends 24 hours after the call's start; the money is taken 3 minutes later; a share is ready 24 hours after the call's end, never while the customer could still ask, also after the shortest call a host can offer; 2 days with a request; never before the charge). The payments script (142 checks, with a call that really ended 25 hours ago: its share is ready at the moment the money is taken). The refund script (112 checks: a request 24 hours and 2 minutes after the start is accepted and one a minute later is refused; a charge the founder makes early cannot be collected a minute before the 24 hours after the end, a last-second request holds it and moves its date to the 2 days, and after the host's answer it is ready exactly then; a charge and a request at the same moment both go through, and the share waits the 2 days). The added-time script (110: the moment does not move when time is added), the booking script (95, with the refused short paid call) and the whole-journey script (60). 302 automatic tests, lint, types and build; and the Hosting page read in a browser.

---

## A later change: a customer picks the length of the call (plan 15)

**The founder's decisions (15 November 2026).** A customer should be able to choose how many minutes they want, and 60 minutes should not be the most that can be booked. Each host sets their own shortest and longest call; a customer picks any length between the two, in steps of 5 minutes. The builder first proposed a top of 4 hours chosen by Connect; the founder's answer was that the host decides, anywhere from 5 minutes to 6 hours, and that a host who sets nothing gets 2 hours. The plan is `plans/15-custom-call-lengths.md`.

**What changed**
- **For a host:** on the calendar page the tick boxes are gone. There are two lists, "Shortest call" and "Longest call", each from 5 minutes to 6 hours in steps of 5 minutes. A shortest call that is longer than the longest is refused with a plain message. A new calendar starts with 30 minutes to 2 hours.
- **For a customer:** on a host's page the row of buttons became a list, "Length", with the price next to each length ("25 minutes, $33.33"), and a "Show times" button. The length shown before any choice is the one closest to 30 minutes that the host offers. "Call now" has the same kind of list, with only the lengths that still fit. Both work without any script in the browser.
- **The ceiling of 6 hours** keeps the longest possible call what it was (60 minutes booked plus added time). Adding time during a call stays, and the rule is now written down that a call is never longer than 6 hours in all.
- **Instant calls** keep the limit they had: 1 hour 55 minutes, because a host can switch "available now" on for at most 2 hours.
- **Nothing changed in the database.** A host's stored list simply holds every step between their shortest and longest call. Lists ticked before this change are kept as they are until the host next saves the calendar page.
- **A small repair that longer calls made matter:** the email "the room for your call is open now" used to be dropped only at the call's end if it could not be sent in time. For a long call it could have arrived hours late. It is now dropped 5 minutes after the call's start.

**Said plainly.** The whole price is held on the customer's card before the call. The largest possible hold is now $24,000 (6 hours at the highest price a host can set, $1,000 per 15 minutes). The app and Stripe carry that amount; whether a bank allows it is another matter, and a bank dispute over such a call would be a large loss for Connect. After a 6-hour call a customer normally has 18 hours left to ask for a refund (the 24 hours count from the call's start).

**Astra's checks of the plan:** twice, both "ready with changes", every point worked in (they are listed at the end of the plan). The second check was made after the founder's answer on the longest call, and confirmed that a 6-hour call booked up front is safe: the hold on the card has 18 hours to spare in the worst case, open times work across midnight and when the clocks change, and $24,000 fits the database and Stripe.

**Astra's review of the code:** ship with changes. It found no fault in the app itself: the new rules hold for odd input (missing fields, fractions, huge numbers), added time cannot take a call past 6 hours also when a request is accepted late, the two lists work with how the pages read the chosen length, and nothing else in the app still assumes the old list or a 60-minute top. Three small points, all taken: one check in the booking script could have passed for the wrong reason (it now asks for the exact refusal); the 25-minute and 90-minute calls are now also booked with a paid host, with their prices checked and the long one accepted; and an unused number was removed.

**How it was checked:** 319 automatic tests (the lengths that can be offered, the list between a shortest and a longest call, the length shown first, a length in words, the 6-hour limit on added time, open times for a 6-hour call across midnight and on a night the clocks change, the earliest and an early-ending card hold with a 6-hour call, the largest price, and when a reminder is dropped). The booking script (116 checks: a host with 10 minutes to 2 hours; 25-minute and 90-minute calls asked for and accepted, free and paid, at the right price; lengths outside the range or not a step of 5 refused for that reason; a new calendar's default; an existing calendar kept; a 6-hour call at the highest price asked for and accepted, total exactly $24,000). The instant-call script (74: a host with every length offers up to 1 hour 55 minutes and no more), the added-time script (114: a call of 5 hours 50 minutes can get 10 more minutes and then nothing), and the payments script (145: $24,000 held and charged in Stripe's test mode). The other eight scripts unchanged and passing, lint, types and build. By hand in a browser: the calendar page (a wrong order refused, a range saved), a host's page with the list at 25 minutes and at 1 hour 30 minutes, and both pages at phone size. Not seen in a browser: the "Call now" list, which shows only while a host is available.

---

## A later change: a host needs one confirmed social media account (plan 16, part 1)

**The founder's question (15 November 2026).** How do we make sure an influencer is who they say they are? Could a host connect their Instagram, so that one Instagram account belongs to one host and customers find the host by that name? The plan is `plans/16-proven-social-accounts.md`.

**What was there already** (modules 3 and 8): a host can add a name on Instagram, TikTok, YouTube or X and prove it with a code in that account's bio, which the founder confirms; a name can be confirmed for one host only; only confirmed names are shown; search finds a host by a confirmed name. What was missing: proving an account was optional.

**The founder's decisions.** A host must prove at least one account, on any of the four networks, before they can be approved. The ID check for hosts stays (the founder first chose to drop it and reversed the same day: it is the only proof that a host is 18 or older). Instagram is a proof, not the way to sign in.

**What changed**
- **Approval** asks for one confirmed social media account as well as the passed ID check. The founder's page shows each waiting host's confirmed accounts as links, to compare with the name and the handle, and says so when there is none.
- **An approved host cannot remove their last confirmed account**, or give it a different name (which would start the proof again). They are told why. A host who is not approved can change their accounts freely, because approval looks again.
- **For a host,** "Getting started" has a new step 3, "Prove one social media account", and the note under "We approve your page" says which of the two (ID, account) is still missing.
- **A gap closed on the way:** a profile could be approved after its account had been closed, and would have been public the moment the account was opened again. Approving a closed account is refused.
- **Small:** pressing "Remove" used to say "removed" whatever happened. It now shows a refusal, and otherwise says the account is no longer on the profile (true also for a second press).
- Nothing changed in the database. Hosts approved before this change (test accounts only) stay approved.

**Part 2 of the plan, "Connect your Instagram", is not built.** It was planned against Meta's "log in with Instagram". When the founder's Meta developer account and app were made, Meta's own page said: "API setup with Instagram login is not available for newer apps". The replacement ("Unified login") needs the app to sit in a Meta business portfolio, sends the host through a business-style sign-in, and its ready-made set-up asks the host for far more than a name (their ads, messages and posts). The founder then asked that confirming happen by itself, with nothing to confirm by hand. That is the next piece of work and gets its own plan; what was learned is in the plan under "What changed while building". Until then an account is confirmed as before: the founder looks at the bio and presses "confirm".

**Done at Meta the same day, with the founder's go-ahead:** a Meta developer account; an app named "Connect" (Instagram use case); the app connected to the founder's existing business portfolio (after a security check the founder passed); the founder's own Instagram account added to the app as a tester and the invitation accepted. No keys were created or stored.

**Astra's check of the plan:** ready with changes, 12 points, all worked in (they are listed at the end of the plan). The most important: tie the return from Instagram to the person who started; take the profile's lock before reading the accounts; protect the last account only for approved hosts.

**Astra's review of the code:** ship with changes. It confirmed that approval, removal, renaming and profile editing wait for each other, that nothing else in the app approves a profile or changes social accounts, and that a closure always wins over an approval. Its points:
1. *Taken.* An approval and the adding of an account on another network could block each other for good (a deadlock): the approval held the person's row in a way that made the new account wait. The person's row is now locked more gently, and first, in every step.
2. *Taken, with the same change.* For a person with no profile yet nothing was locked, so a profile made and approved in that instant could have lost its only account. The person's row is locked also then.
3. *Taken.* The accounts script's clean-up could still stop half way (a profile one test person decided on points at that person). Profiles are removed for everyone first.
4. *Taken.* The "at the same moment" checks accepted any failure as a pass. Each now names the one outcome it may have and the reason for the refusal. A check was added for the deadlock in point 1.
5. *Not taken.* A host approved before this change sees the new step as still to do, under a sentence saying people can ask once every step is done. Only test accounts are in that state, and no real host can get into it.
6. *Taken.* The message after "Remove" (above).

**How it was checked:** 319 automatic tests, lint, types, build. The accounts script (116 checks; new: no approval without a confirmed account, without the ID check, or with an account still waiting; approval with both; the last account of an approved host cannot be removed or renamed, and the reason is said; an unconfirmed one can always go; two removals at the same moment; an approval and a removal at the same moment; adding accounts while the founder approves; a host who is not approved can remove theirs and then cannot be approved; a closed account's profile cannot be approved). The whole-journey script (63: the new step and its notes on the Hosting page, the founder refused without a proven account, the code shown, approval after the founder's "confirm"). The safety script (60: a missing ID check still refuses, now with an account already confirmed). The other nine scripts unchanged and passing: notifications 33, booking 116, "call now" 74, adding time 114, ratings 73, verified customers 30, refund requests 112, connection 27, payments 145. By hand in a browser: the Hosting page (the new step, adding an account, the refusal when removing the last one, phone size) and the founder's page (a waiting host with two confirmed accounts as links, one with none, and the refusal when approving that one).

---

## A later change: Connect confirms a host's account by itself (plan 17)

**The founder's instruction (15 November 2026).** Confirming an account must happen by itself; the founder does not want to confirm anything by hand. The plan is `plans/17-automatic-confirming.md`.

**What was found out first, with the founder's own Meta and Google accounts**
- Meta's "log in with Instagram" is "not available for newer apps" (Meta's own words). Its replacement serves only people with a role on our app until Meta has reviewed the app and verified a business.
- Meta's official way to read a professional account's public details by name ("Business Discovery") works today, before any review. With a key for our own account, Meta returned the bio of an account that is not ours. It needs two read-only permissions.
- YouTube's official service returns a channel's description for its handle, with a free key.
- TikTok and X offer no free official way to read a bio.

**The founder's decisions.** Instagram and YouTube are confirmed by Connect itself. TikTok and X stay confirmed by hand for now; TikTok's own sign-in is the next plan.

**What changed**
- **For a host:** next to an Instagram or YouTube account the button now says "Check now". Connect reads the bio (on YouTube, the channel's description) through Meta or Google and, when the code is there, confirms at once: "Account confirmed. You can remove the code." Otherwise the host is told what happened: the code was not found; the account could not be read (on Instagram it must be a Creator or Business account); the check is not available right now; or to wait before checking again.
- **For the founder:** new Instagram and YouTube requests no longer come to the list of accounts to check. If Meta or Google does not accept our key, the admin page says so in one line ("did not accept our key or our permission in 3 checks in the last 24 hours"), because nothing else would show it.
- **A wrong answer cannot confirm anyone.** Only a bio that really showed this host's code a moment ago confirms, and only if the entry is still the same one: same person, name and code, not confirmed, code not run out. Any failure confirms nothing.
- **Limits.** One check every 30 seconds per person and network, 10 an hour per person, 100 an hour for all of Instagram together (half of what Meta is assumed to allow). They survive removing an entry and adding it again.
- **The database:** one small new table, `bio_checks`: who, which network, when, and how the check ended. Never the bio's text.
- **Settings:** `INSTAGRAM_CHECK_TOKEN` and `INSTAGRAM_CHECK_ACCOUNT_ID` for Instagram, `YOUTUBE_API_KEY` for YouTube. A network whose settings are missing is confirmed by hand as before, so the app runs without them.
- **Small:** "That does not look like a Instagram name" now says "an Instagram name".

**Said plainly.** Only Creator and Business accounts can be read on Instagram; a personal account cannot be confirmed this way. Meta allows this today for an app that has not been through its review, and could stop. Then hosts are told the check is not available, the founder sees the line on the admin page, and the choice is Meta's review or confirming by hand again.

**Set up outside the app, with the founder's go-ahead:** at Meta, the app "Connect" with two read-only permissions and a key that does not expire; at Google, a project "Connect app" with YouTube's service switched on and a key that may use that service only. The founder created both keys and saved them; the builder never handled them.

**Astra's checks of the plan:** twice, both "ready with changes", all points worked in (listed at the end of the plan). The most important: limits that one person cannot get around; exact guards on the confirming step; a refused key must be visible to the founder; and, from the second check, one simplification (our own account's number is a setting, so a check is always one request).

**Astra's review of the code:** ship with changes. It found no way to confirm an entry wrongly through any of the races it walked (adding, removing, the founder confirming or rejecting, approval), the limits sound, and the readers right for the real answers. Its five points, all taken:
1. The keys travelled in the address of the request, and this version of Next.js can write an address to its log when a request fails in a certain way. The keys now travel in a header, and a request never follows a redirect. Both services were tried for real that way.
2. Three more of Google's answers that mean "our key is the problem" are now counted for the founder's warning.
3. The script's "while a check is under way" cases could have waited for ever if a check ended early. They now fail at once, and always let the held-back answer go.
4. One message told a host "nothing was confirmed" in a case where the founder had just confirmed the account. It now says the check made no change.
5. Three sentences that promised more than is true in every state (the page's introduction, the founder's list, and "bio" where YouTube has a channel description).

**How it was checked:** 335 automatic tests (16 new: the code in a bio; Meta's and Google's answers as they really came back, and every group of their error numbers and reasons). The accounts script (141 checks, 25 new, with pretended answers: not found then found; every failure; the three limits and the ways around them; six presses at once; five things happening while a check is under way; two hosts and one account; an entry already waiting; settings missing). The other eleven scripts unchanged and passing: the whole journey 63, safety 60, notifications 33, booking 116, "call now" 74, adding time 114, ratings 73, verified customers 30, refund requests 112, connection 27, payments 145. Lint, types, build.

**For real, against Meta and Google,** in the local app with the founder's own Instagram account, before and again after Astra's fixes: "Check now" with no code in the bio gave "not found"; with the code in the bio it confirmed at once; searching for the Instagram name then found the host. A YouTube handle that does not exist gave "could not read". The founder's bio was put back as it was each time. Not tried for real: a YouTube channel with the code in its description (the founder has no channel to try with; the reading of Google's answer is covered by the tests and by a real request for a known channel), and a personal Instagram account.

---

## A later change: a host proves a TikTok account by signing in at TikTok (plan 18)

**Why.** After plan 17, Instagram and YouTube are confirmed by Connect itself; TikTok still came to the founder's list, because TikTok has no free official way to read a bio by name. TikTok does offer its own sign-in ("Login Kit"). The founder asked for it on 16 November 2026. The plan is `plans/18-tiktok-sign-in.md`.

**What changed**
- **For a host:** a button, "Connect your TikTok". The host logs in at TikTok and agrees to share their name; TikTok sends them back and the account is confirmed at once: "TikTok @name is confirmed." No code in a bio. A renamed account is updated by pressing the button again.
- **While the sign-in is switched on, a new TikTok account can only be proven this way.** TikTok is not in the list for adding an account with a code, and the server refuses both typing a TikTok name and "I've done it" for a TikTok entry, so a form from an old page cannot put a new request on the founder's list. A request that was already waiting stays until it is dealt with.
- **For the founder:** nothing to do for a new TikTok account. If TikTok does not accept our own keys or the permissions we ask for, the admin page's warning line says so for TikTok, as for Meta and Google.
- **What Connect asks TikTok for:** the account's number (for our app) and its name. The key TikTok gives is used once, handed back to be cancelled, and never stored. Our secret travels in the body of a request and the key in a header, never in an address.
- **The database:** one new column on `social_accounts`, `provider_account_id`, and a guard that one account number is confirmed for one host only.
- **Settings:** `TIKTOK_CLIENT_KEY` and `TIKTOK_CLIENT_SECRET`. The sign-in is on only when both are there and the site's address is a plain `https` address. Off, nothing changes for TikTok: it is confirmed by hand as before.
- **Small:** in development the framework prints the address of every request; the address TikTok returns a host to holds a one-time code, so it is left out of that.

**Tried for real in TikTok's test mode (16 November 2026),** with the founder's TikTok developer account, an app named "Connect" in "sandbox" state, and the founder's own TikTok account as its one test user. In Chrome, on the app's secure test address:
- "Cancel" on TikTok's page: TikTok sends the host back, and the app says "You did not connect TikTok. Nothing was changed."
- TikTok's page lets the host switch the second permission off. Tried: the app says "TikTok did not share your account's name with us. Nothing was changed. Please try again and leave both switches on at TikTok."
- **The first full try failed, and showed a real fault.** TikTok answered "The request parameters are malformed." The cause: TikTok takes a form only when it is labelled exactly `application/x-www-form-urlencoded`. The usual way of sending a form adds `;charset=UTF-8` to that label, and TikTok refuses it. No pretended answer could have shown this. The forms are now sent as text under the plain label, and a test holds that in place.
- After the fix: "TikTok @name is confirmed." The entry holds TikTok's number, is confirmed by nobody's hand, and is not on the founder's list. Searching for the name finds the host, marked "TikTok: @name (confirmed)". Connecting a second time gives the same result, one entry.
- TikTok asked for permission again the second time, which shows that handing the key back works: TikTok had forgotten the first permission.

What that settled, of the things TikTok's pages do not say: on "Cancel" TikTok returns with a refusal; the sandbox has its own keys; and the "profile" permission works in a sandbox before any approval. Not tried: whether TikTok takes a one-time code twice (nothing depends on it).

**Said plainly: it works, and it is not switched on for real hosts.** TikTok only approves an app whose website is on its own address, fully working, with real terms and privacy pages. It does not ask for a registered company. Its review takes "several days to two weeks". Until then only accounts named in the sandbox can sign in, and real hosts' TikTok accounts keep coming to the founder's list. The sandbox's keys are on the founder's computer only; the live site will get the approved app's keys.

**Astra's check of the plan:** ready with changes, twelve points, all worked in (listed at the end of the plan). The most important: TikTok's side written out exactly, with what counts as a good answer; which of TikTok's two account numbers is kept, and that a sandbox's numbers never meet the live site's; "I've done it" from an old page closed as a way onto the founder's list; a refusal of our keys told apart from everything that is not our fault.

**Astra's review of the code:** ship with changes. It found no way to attach an account to the wrong person or to confirm wrongly: the signed note, the matching value and the same logged-in person stop it in both directions; the one write under the locks covers every saving case; an approved host is never left without a confirmed account. Its five points, all taken:
1. A key from TikTok was not handed back when the answer it came in was not good enough to use (permissions missing, no account number). Any key that was issued is now handed back.
2. The site's address was compared as text, so an address written with capitals or with the usual port at the end would have switched the sign-in off without saying so. It is now read part by part.
3. One check through the running app assumed the app has no TikTok keys. It now holds either way.
4. That check could have passed even if the cookie were removed wrongly. It now reads the cookie line the app really sends: the name, the path and that it is expired.
5. The script's TikTok names and numbers were the same on every run; leftovers from a stopped run could have failed the next. They carry each run's own tag.
Astra also noted three planned cases the script did not have yet (a replacement at the same moment as a removal, as an approval, and an account closed while TikTok was answering). Added.

**CodeRabbit's review:** one comment, taken. Two of the script's same-moment checks could have passed even if the sign-in had failed quietly (the sign-in answers with a message also when it fails). They now read the message and the saved account number.

**How it was checked:** 358 automatic tests (23 new: the settings; the address at TikTok; the signed note; the permissions; TikTok's answers; the three requests with a pretended connection, including that the secret, the code and the key never appear in an address). The accounts script (new section with pretended answers from TikTok: switched off; nine ways the return is stopped before anything is asked; every saving case; two hosts and one account; things at the same moment; paused, closed or no profile; which refusals reach the founder's page; the by-hand way while the sign-in is on and off; and the return address through the running app). The other eleven scripts unchanged and passing. Lint, types, build. By hand in a browser, with pretended keys: the button appears, TikTok leaves the add-with-a-code list, and pressing the button sends the browser to TikTok's own log-in page.

---

## A later change: the new front page (17 November 2026)

**How it was chosen.** Three directions were drawn on a design canvas (calm, warm, bold). The founder chose the warm one (B), cut it down to one screen, and asked for "simple, intuitive, and user friendly". Astra then drew its own front page without seeing the others; its headline, "Go from following to talking.", was taken into B. The canvas: https://claude.ai/artifact/FpwfGTrJkmgsDVxCUa5C9i (private to the founder).

**What the page is now.** Warm off-white, the font Plus Jakarta Sans, the headline "Go from following to talking.", one sentence, one search box ("Who would you like to talk to?") that searches for real, a hint about Instagram, TikTok and YouTube names, one line of reassurance ("Every host's ID is checked. Nothing is charged when you ask."), and in the footer "Become a host", Rules, Terms and Privacy. The three steps and the longer explanations were left out on purpose.

**Who built it.** Astra built it, at the founder's request; Claude reviewed it. Only the front page changed: it draws its own top bar (still marked as the visitor's bar, with Log in and Sign up) and footer, and every other page keeps the plain look for now. The font is loaded for this page only.

**How it was checked.** Types, lint, 358 automatic tests; the accounts script (165) and the whole-journey script (63), whose front-page checks now look for the new words. In a browser: the page at computer and phone width (no sideways scrolling, the search box stacks on a phone), and a search from the front page that lands on the search results.

---

## A later change: the warm look on every visitor page (17 November 2026)

**What changed.** The look of the new front page now covers every page a visitor sees before having an account: search results, a host's public page, log in, sign up, forgot and reset password, "check your email", the welcome step, and Rules, Terms and Privacy. Nothing those pages do or say changed. Pages for logged-in people (Hosting, booking, calls, account, admin) keep the plain look for now.

**How.** The look lives in one place, `src/components/warm-ui.css` and `warm-ui.ts`: a switch on the shared page frame (`SitePage` with `warm`) turns it on per page, so it can spread to the rest of the app one area at a time. The front page uses the same styles. The top bar keeps its marks and links, so the check scripts read it as before.

**Who built it.** Astra, at the founder's request; Claude reviewed it.

**What the review found.** One real fault: Astra put the styles in a "CSS module", and in this app every `.css` file goes through Tailwind as plain CSS, so the module's class names came out empty and the pages showed unstyled (dark, no layout). Astra's own checks could not see this; it only showed in the browser. The styles are now a plain stylesheet whose every rule sits under a `warm-` class, so a page gets them only when it asks. CodeRabbit then caught a leftover of that change: three boxes (the sign-up forms, the text pages, "Available now") still borrowed the card look with a module-only line that plain CSS ignores, so they showed without their white card. They now share the card's rule directly.

**How it was checked.** Types, lint, 358 automatic tests; the accounts (165), whole-journey (63), safety (60) and booking (116) scripts, which visit these pages; the build. In a browser: search, a host's page, log in, Rules and the front page at computer width, a host's page at phone width (no sideways scrolling), and every page in scope confirmed to carry the warm look.

---

## A later change: the warm look on the customer's pages (18 November 2026)

**What changed.** The warm look now also covers what a logged-in customer sees: Your calls, asking for a call (also "call now"), a request's page, a call's results, Your account, confirming your ID, People you have talked to, Report, the paused-account page, the connection test and the email-choices page. Nothing those pages do or say changed. Still plain: Hosting, the admin pages, and the live call.

**How.** Each page turns the look on (`SitePage` with `warm`). These older pages share a small set of styles (a blue main button, a grey-bordered second button, grey-bordered fields and boxes), so `warm-ui.css` restyles those inside a warm page in one place and the pages themselves were not rewritten. Two earlier rules changed: a link inside a sentence is plain text again (as a small box it swallowed the spaces next to it), and only buttons and stand-alone links keep the large tap size; a table keeps its words whole and scrolls sideways in its own box on a phone. On a phone the top bar puts the links under the site's name.

**Who built it.** Claude, at the founder's request; Astra reviewed it.

**What the review found.** Three small things, all fixed: the grey hint text inside fields was too faint (now 4.8:1), "Forgot password?" and a host's name in the search results had lost their large tap size, and a busy button showed a pointing hand instead of the wait cursor. CodeRabbit then pointed out that links standing alone on their own line (a way back, "Choose another time") were small to tap; every such link, about twenty, now has the large tap size.

**How it was checked.** Types, lint, 358 automatic tests, the build; the accounts (165), whole-journey (63), booking (116), safety (60), ratings (73), refunds (112), call-now (74) and verified (30) scripts. In a browser as the test customer: every page above at computer width; Your calls, a call's results, the account, contacts and the asking page at phone width (no sideways scrolling). The visitor pages were looked at again, logged out.

---

## A later change: the warm look on Hosting and admin, and so on every page (18 November 2026)

**What changed.** The Hosting pages (the main page, calendar, requests, "Available now") and the admin pages (money, hosts and accounts, reports and safety, emails, the second-step setup) now have the warm look. With that, every page that uses the shared frame is warm, so the frame's on/off switch is gone: `SitePage` is always warm, and no page can be left plain by mistake. The one page still in its own look is the live call, which has no frame.

**How.** No page was rewritten: the rules added for the customer's pages (in `warm-ui.css`) already restyle the buttons, fields and boxes these pages use. The stand-alone links on the admin pages got the large tap size.

**Who built it.** Claude, at the founder's request; Astra reviewed it.

**What the review found.** One real thing, fixed: the red "close account" button on the admin reports page also carried the grey button's class, so the warm rule for grey buttons had turned it grey; that rule now leaves red buttons alone. Astra also noted something older and outside this change: on the live call, a few coloured texts are slightly too faint when the computer is in dark mode. Left for the step that gives the call screen its look. CodeRabbit was not available for this change, so Claude read the whole change again in its place and found two small things: a note in the stylesheet that was out of date, and the box around a report's quoted text, which was a dark see-through box made for a dark page and is now a light one.

**How it was checked.** Types, lint, 358 automatic tests, the build; all twelve check scripts (accounts 165, whole journey 63, safety 60, notifications 33, booking 116, call-now 74, more time 114, ratings 73, verified 30, refunds 112, connection 27, payments with payouts 145, against Stripe's test mode). In a browser: every Hosting page as the test host and every admin page as the test admin at computer width; each also measured at phone width (no sideways scrolling).

---

## Memberships: the plans (pull request 33, 18 November 2026)

Not built yet. This entry records the planning; each part gets its own entry when it is built.

**What it is.** The founder's idea (17 November 2026): a host invites a customer to a monthly paid
membership whose money is talk time, with member-only hours and bookings that need no approval.
The founder decided to build it before launch and to launch with it. The builder and Astra had
both advised building it after launch.

**The four documents**
- `plans/19-memberships.md`, the rulebook: every rule, each of the founder's decisions with the
  day it was made, what each of the three parts must deliver, and one table of what each part
  hands to the next.
- `plans/20-memberships-part-1-the-money.md`, `plans/21-memberships-part-2-member-calls.md`,
  `plans/22-memberships-part-3-the-pages.md`: how each part is built. They state no rule of their
  own. Each part is two pull requests.

**How the work is organised (the founder's decisions).** The rulebook stays the one place for
rules. All three part plans were written and checked before any building. The builder does the
work alone, without helper agents, except the small helper that starts Astra. Each plan goes back
and forth with Astra until it is sound, and so will each part's code, before CodeRabbit sees it.
The builder merges each pull request once its checks are green and CodeRabbit's points are dealt
with.

**The checks**
- The rulebook: eight rounds with Astra as the decisions were made.
- Part one's plan: three rounds (not ready, not ready, ready with changes). The findings that
  mattered most: a month could have been charged twice after an interruption longer than Stripe
  remembers a request; a pay-back that failed late would not have been tried again; a payment
  cancelled on purpose could have been started again.
- Part two's plan: two rounds (not ready, ready with changes). Most important: added time paid by
  card could have shortened a member's time to ask for a refund.
- Part three's plan: one round (ready with changes). Most important: who may see which page had
  been promised and not specified.
- The connections between the four documents: read name by name by the builder (six mismatches
  found and fixed), then side by side by Astra (sound with changes).
- CodeRabbit (pull request 33): seven comments, all right, all taken. They are listed at the end
  of the rulebook. The largest: the friend test needs memberships on for one host only, so the
  founder's switch got a middle position, "on for the hosts the founder names".

**Still open, for before memberships are switched on for everyone:** the lawyer (monthly charges
that renew by themselves, and paid time that expires), Stripe (holding a member's money for up to
about five weeks, large charges), and a friend test through a whole month with a real renewal.
They are in the rulebook under "Before this can go live".

---

## Whole-code read-through (13 November 2026, after module 8)

The founder asked for the entire code base to be read line by line for mistakes, with Astra double-checking whatever was found. Every file under `src/` and the always-on helper was read (the test scripts in `scripts/` were run, not read line by line). Three mistakes were found; Astra confirmed all three and added two smaller ones. All five are fixed.

| # | What was wrong | What it could do | The fix |
| --- | --- | --- | --- |
| 1 | "End call and report" could be sent for a call at any time, not only during it (the button is only inside the call, but the server did not check). | Before a call: a customer past the host's free-cancelling period could "end" the call instead of cancelling it and pay nothing. After a call: it could push a finished call's charge into manual review, or stop the other person from rating the call. | It only works while the room is open (from 5 minutes before the start until a minute after the end). Before that it is refused; after that nothing is changed and the person goes on to the report form. |
| 2 | Pausing an account left its requests and upcoming calls in place. | A paused customer whose money was already held could not join, but the host could, and the customer was then charged for the host's waiting time. A paused host's customers were not told. | Pausing now does what closing an account does: waiting requests end, calls that have not started are cancelled at no charge (both people are told), and the person is put out of a call in progress. The pause email says so, and the founder is told if anything could not be ended. Lifting a pause does not bring cancelled calls back. |
| 3 | A customer was shown the host's account name instead of the host's display name on the call page, the results page, the list of calls on the home page, the video itself, and the list of blocked people. | A host who uses a display name had their account name (possibly their legal name) shown to customers. | In all five places a customer now sees the host's display name. A host still sees a customer by the customer's own name, and someone who is only known as a customer is never shown as a host. |
| 4 | (Astra) If "End call and report" failed to end the call for the other person, the warning and its "Try again" button disappeared, because the person had already left the call screen. | The other person could stay connected with no warning to the one who pressed the button. | The warning and "Try again" are now shown after leaving. |
| 5 | (Astra) A call ended with "End call and report" still showed as "Open now" on the home page, and its page still offered to join. | Confusing: joining was refused anyway. | Both now say the call has ended. |

Also fixed: one check in the notifications script depended on how fast the computer was, and failed once under load; it now measures against the moments around the step itself.

**Left as it is, on purpose**
- "End call and report" pressed in the 5 minutes before the start, inside the room, still ends the call with nothing to charge. That is a real use (someone behaving badly before the start), and each one lands on the founder's review list.
- When the founder pauses or closes someone during a call, only that person is put out; the call is then charged by the usual rule.

**How it was checked:** lint, types, 197 automatic tests, the build, and all seven journey scripts (accounts 99 checks, safety 60 with 5 new ones for these fixes, notifications 33, booking 93, "call now" 72, payments 71, ratings 73). The changed pages were loaded as a logged-in customer. The video name and the two call-screen changes were not tried in a real two-person call.

**CodeRabbit's review (pull request 13):** two comments, both about the new pause step, both right and both fixed.
- If ending the paused person's waiting requests failed, their calls were never looked at, so they could stay in a call under way. Closing an account already tried the two separately; pausing now uses the very same code, so the two cannot drift apart again.
- The pause email said the requests "have ended" and the calls "are cancelled" before that work had been done. It now says Connect is ending and cancelling them. The email still goes out in the same step as the pause itself, so a paused person is always told.

---

## Things that need the founder or outside help before launch

- **Stripe:** a live account owned by the company, and Stripe's written approval for this kind of business and for the identity check.
- **A lawyer:** terms of service (including how and when hosts collect their earnings, module 12), privacy policy, the rules page, the wording customers agree to when saving a card (which now also covers keeping the card until the call is over and using it when the customer asks for more time), duties around reports involving children, how long records are kept, and which countries must not be served.
- **Email:** a real sending service and the app's own web address.
- **Real-device tests** of the video call (two people, phones, a 60-minute call), including adding time during a paid call.
- **Adding time when the bank wants its own approval step:** not possible inside a call in the first version (the request fails and the call ends as booked). Decide before launch whether it is needed; it matters most for customers outside the US.
- **Google sign-in:** move from "testing" to "live", ideally on the company's own Google account.
- **Hosting:** where the app runs, where photos are stored, and making the founder's own account the admin there.
- **Receipts by email:** switch on Stripe's own emailed receipts and refund notices in the live account (a setting, no code).
- **The front page and the look:** the words on the visitor's front page are a first draft, and the app is plain on purpose. Both are the founder's to shape.
- **Messaging:** left out of the first version; look again if real hosts ask (`docs/research/messaging/`).
- **Before the new timing goes live (module 11):** an outside watching service must call `/api/health` every few minutes, treat no reply as "not healthy", and alert the founder by email or text. Money is now taken a day or two after a call, close enough to the end of a card hold that a helper which has stopped must be noticed within minutes.
- **For the lawyer (module 11):** the terms must say that the charge for a call is taken one to two days after it, that a customer can ask for a refund within 24 hours, that the host decides, and that a host cannot collect the money for a call with a request they have not answered. The privacy page must say that a grade of each person's connection is kept for 60 days for every call, and that with any refund request a summary of those grades, the customer's sentence and the host's message are kept for a year; Connect can see that summary for every request, the two people only when the reason is the connection.
- **Friend tests of the connection check (module 10):** a weak connection, a real iPhone (Safari may answer "not measured"), hotel Wi-Fi, and mobile data on the move. The two limits (0.4 seconds, 3%) are starting values and may need adjusting afterwards. Also confirm in the LiveKit account what a connected minute costs.
- **A friend test (module 11):** what the grades and the reasons look like on a call with a truly bad connection, and a real Visa card's hold from the call to the charge a day later.
- **In Stripe (module 11):** confirm the real card fee and that the name on card statements says Connect. (An email to the customer when a hold is placed on their card: the founder decided on 15 November 2026 not to send one.)
- **Hosts' money that nobody collects (module 12):** the founder decided on 15 November 2026 not to send it automatically. Still to ask: the lawyer, about holding hosts' money for a long time, and Stripe, about how long money earned by hosts may stay in Connect's balance.
- **Putting module 12 live:** stop the always-on helper first, then update it together with the app, so the old weekly payday and the new button never run side by side.
- **Visits (plan 72):** the lawyer has answered (`docs/for-the-lawyer.md`, section 39, points 2 and 3), then switch on. Before that, at the hosting company: check which header carries the visitor's true address and name the company's own machines in the login tool's settings (`advanced.ipAddress` in `src/lib/auth.ts`); until then a visit whose address cannot be believed is not counted. One case is worse than "not counted": Next itself writes that header when it is missing, with the address of whichever machine connected to it. So if the company's machine in front of the app sends no such header, every visitor arrives with that machine's address, all visitors with the same browser name count as one a day, and a host sees a number that is far too low. The test: open a host's page from two different networks and see that it counts two. And the helper must be running, because its hourly clean-up is what deletes the marks "the next day".

## Memberships, part one, 1a: the money of a membership that exists (pull request 34, 18 November 2026)

The first of six pull requests. The founder's switch is off, so nobody can see or buy anything.
Nothing that makes a membership exists yet (that is 1b); the check script puts its test
memberships straight into the local database.

**What it does**
- A month of a membership gets exactly one payment at Stripe, written down before Stripe is
  asked. First the amount is only held; it is taken at the member's first booking or 72 hours and
  3 minutes after the hold.
- A saved card that fails is tried again after 1, 3 and 5 days; after 7 days the payment is given
  up and the membership paused. A bank that wants the member's own approval counts as a failure,
  and the member pays by hand.
- From the moment the money is taken, every cent of a month is in one of six places (free, set
  aside, used, expired, to be paid back, paid back), and the database refuses a month whose
  places do not add up.
- At a month's end the unused time expires to the host (she collects it with "Collect earnings",
  24 hours later), time that came back because of the host is paid back to the card, and in the
  same step the next month is written down or the membership paused.
- Paying back is owed once and tried as often as needed.
- A bank dispute freezes the month and ends the membership. The helper asks Stripe about every
  open dispute once an hour.
- Today's app knows a membership exists: a block, a paused or closed account and a suspended
  host end it in the same step; the regular price cannot go below the member price; weekly hours
  cannot be cut below what members need; a card belongs to a booking or to a membership, never
  both.
- The founder's switch has its form on "Reports and safety": off, on for named hosts, on for
  everyone. The health check and the admin page have the new lines.

**Where it is**
- `src/lib/membership/`: `rules.ts` (the plain rules, with tests), `months.ts` (the six places),
  `charge.ts` (the monthly payment), `payback.ts`, `close.ts` (month end and renewal),
  `state.ts` and `ending.ts` (pausing, ending, disputes), `cards.ts`, `room.ts`, `recover.ts`,
  `jobs.ts`, `health.ts`, `emails.ts`, `locks.ts`.
- `drizzle/0027_memberships.sql`. Changed: `src/lib/payments/` (a month as a second owner of
  money actions; a payment's kind; collecting), `src/lib/booking/` (cards, weekly hours),
  `src/lib/profiles/`, `src/lib/safety/`, `worker/closer.ts`, the admin pages.

**How it was checked**
- `scripts/membership-check.ts`, against Stripe's test area: 21 journeys, about 270 checks. After
  each journey it compares the month's books with every payment Stripe holds for the member,
  every refund and the money record. Two journeys use real bank disputes (one lost, one won).
  Run it with `--payouts --long` for collecting and for the search through more than 100 refunds.
- Broken on purpose, one at a time, and the script failed each time: the month-end pay-back,
  collecting before the money has expired, a second payment for one month.
- The twelve existing check scripts, `tsc`, `eslint`, `vitest` and the build pass.
- Astra reviewed the code three times (not ready, not ready, ready). The finding that mattered
  most: after a cut in hours, closing the older member's month first could have paused the wrong
  member. All findings are at the end of `plans/20-memberships-part-1-the-money.md`.
- CodeRabbit: about 47 comments. About half were taken. The ones that mattered most: a hold placed
  after the 7 days was still accepted if the helper had been down; and a failed look-up at Stripe
  could be recorded as "Stripe refused", also in the existing recovery of transfers and refunds
  for calls. What was not taken, and why, is at the end of plan 20.

**Found by testing against Stripe.** Stripe refuses a try in the background on a saved card while
the payment is still marked "keep this card for later". The try now takes that mark off, and
"Pay now" puts it back.

**Open points**
- A bank's question that never becomes a dispute (an inquiry) ends the membership today, like a
  dispute. The founder decides before the switch goes on whether that is wanted.
- A refund that Stripe first reports as gone through and later as failed is not handled, for
  memberships as for calls today.
- A second dispute on a charge whose first dispute was already won, and which is itself opened
  and won before any message about it is handled, does not end a later membership of the same two.
- The admin page lists expired member time in a host's uncollected total, not as a row of its own
  under "All payments". The founder's membership page (part three) will.
- `scripts/stripe-webhook-setup.ts` now asks for two more kinds of message. It has to be run
  again before memberships are tried through the browser (part three).

## Memberships, part one, 1b: how a membership comes to exist and what people do with it (pull request 35, 18 November 2026)

The second of six pull requests, and the end of part one. The founder's switch is still off and
no page calls this code yet: the pages are part three. A check in the script confirms that no
page or address of the app can start a membership.

**What it does**
- **The host's membership** (`offers.ts`): its switch, its member price and its time. Before she
  saves a change she is shown what it does, with numbers: who pays less and by how much, which
  invitations are taken back, who is paused. Members' own prices only ever go down.
- **Inviting** (`join.ts`): only someone she has had a call with, at most 3 invitations to one
  person in 30 days. An invitation holds a place for 24 hours and then ends by itself.
- **Joining and resuming** (`join.ts`): the box must be ticked; pressed twice, it is still one
  agreement and one month. What was agreed is kept on record with each month. Resuming is on the
  host's membership as it is then, and is refused if she changed it while the page was open.
- **Cancelling** (`ending.ts`): the normal way stops the renewal and can be undone until the paid
  month ends ("Keep my membership"); "Cancel now" lets the hold go while the money is only held.
  The host can pause a member after this month, or end a membership for good.
- **A cut in hours** (`booking/calendar.ts`, `room.ts`): the host chooses for each member to keep
  them, offer less time or pause them after this month, and the cut is saved only when the ones
  she keeps fit. Invitations give way before members. An offer of less time is accepted or
  declined by the member before their month ends.
- **Switching the membership off** stops each renewal; switching it on again charges nobody by
  itself. Only the member brings their own renewal back.
- **Who may see what** (`access.ts`): an invitation, a membership and a payment only for the
  person they belong to; a member still reaches a host whose page is hidden.

**The database:** one small migration, `0028_membership_offer_stop` (a third mark on a
membership). The member calls' migration in part two is now `0029`.

**How it was checked**
- `scripts/membership-check.ts` now has 29 journeys and about 460 checks against Stripe's test
  area. The eight new ones use the real way in: the host invites, the person joins and pays.
- The twelve existing check scripts, `tsc`, `eslint`, `vitest` and the build pass.
- Astra reviewed the code three times (not ready, ready with defects listed, ready). What
  mattered most: switching the membership off and on again within a month would have let members
  renew without being asked; and "Resume" from an out-of-date page could have recorded a price
  the member never saw. All findings are at the end of `plans/20-memberships-part-1-the-money.md`.
- CodeRabbit: about 31 comments, most of them taken. What mattered most: several deadlines were
  judged by when a request arrived, not by when it was handled (a request can wait for a lock past
  the deadline); and "Cancel now" could tell a member that nothing was charged while the money was
  being taken at that very moment. What was not taken, and why, is at the end of plan 20.

**Open points**
- The pages (part three) must pass on what the functions need: an invitation's id, an offer's id,
  a request id made when the page is drawn, the version of the membership a "Resume" page showed,
  and the mark of a preview before a change or a cut is saved.
- The sentences a member agrees to (`wording.ts`) now tell "Cancel now" apart from cancelling the
  normal way. They are for the lawyer's reading before launch, with the rest.
- The open points of 1a still stand (a bank's question that never becomes a dispute; a refund
  that fails after Stripe said it went through; a second dispute on one charge).

## Memberships, part two, 2a: a member books calls with their membership time (pull request 36, 18 November 2026)

The third of six pull requests. The founder's switch is still off: nobody can buy a membership,
and the check script plays both people. The pages that offer, invite, join and manage a
membership are part three; the pages a booked member call needs are in this one.

**What it does**
- **Member-only hours** (`booking/bookings.ts`, `slots.ts`, the calendar page): a host marks a
  stretch of weekly hours "Members only". Nobody else is shown those times or can ask for them.
- **Booking as a member** (`membership/book.ts`): on the host's page a member sees their time left
  and the times they can book. A booking is confirmed at once and sets money aside in the
  member's month, rounded down so every minute shown can be booked. The host's notice, the
  cancelling rule, the "confirmed ID only" rule and the daily limit on requests apply.
- **The first booking of a month** whose money is only held takes the money first and books only
  when Stripe has confirmed it. In between, the request waits at a stage of its own (`paying`)
  with nothing reserved; "Finish booking" continues it, and it ends by itself after 30 minutes.
- **After the call** (`membership/calls.ts`, `payments/take.ts`): the usual rule and the usual
  time. What the call takes is "used" and the host collects its share like any other; the rest
  comes back, as time while the member can still book from that month, otherwise to their card.
  The month's 30 cents are placed once, on the first amount that is used or expires.
- **Cancelling** moves the money in the same step: in time it comes back, by the host it comes
  back and counts as "because of the host", late it is used.
- **The founder's review, refund requests and "give time back"** (`membership/give-back.ts`) work
  for a member's call with the limits a card payment has.
- **Endings and disputes:** an ended membership cancels its upcoming member calls and the money
  goes to the card; a call under way is left to finish. A month whose payment is disputed is
  frozen: nothing of it is booked, used, given back, paid back or collected.
- **Pages:** the host's page and the booking page as a member sees them (also when the host's
  page is hidden), the booking's own page, the page after a call, the home page's line, the
  founder's deadline, the calendar's tick.
- **Changed for every call:** a call that was ended with "End call and report" can no longer be
  cancelled afterwards; its money waits for the founder's review.

**The database:** migration `0029_member_calls` (`bookings.month_id`, `weekly_hours.members_only`,
`call_extensions.paid_from`, the last one for 2b).

**How it was checked**
- A new script, `scripts/member-calls-check.ts`: 14 journeys and about 200 checks against
  Stripe's test area, with real test transfers for two member calls' shares and a card call's
  share in one collection. Broken on purpose three times (money set aside twice; used and also
  left free; a member's payment sent to the card code): it failed each time.
- The twelve existing check scripts, `scripts/membership-check.ts --payouts`, `tsc`, `eslint`,
  `vitest` (393 tests) and the build pass.
- By hand in a browser at phone size: the member's box and times, a first booking that took the
  month's money, the booking's page, cancelling, the page after the call for both people, the
  calendar's tick.
- Astra reviewed the code five times; every point was taken. What mattered most: time given back
  after a month was finished would have been promised to the card and never sent; a cancellation
  could have decided money that was waiting for the founder's review; and a first booking that
  was continued after an interruption could have taken the month's money for a booking that was
  no longer possible.
- CodeRabbit: 16 comments, 15 taken. What mattered most: the call's record is now read again
  inside the locked step before money comes back or goes to review. What was not taken, and why,
  is at the end of `plans/21-memberships-part-2-member-calls.md`.

**Open points**
- **For the founder:** the daily limit on requests (3 with one host in 24 hours, 10 in all) also
  applies to a member's bookings, as the rulebook says. A member with many hours may meet it.
- **Local testing:** each run of the check scripts leaves test calls whose room is never marked
  closed, and after many runs joining a call as the seeded customer takes minutes (the safety
  script then stops). Marking old, settled test calls as closed in the local database fixes it.
- Extra time during a member's call is 2b; until then such a call offers none.

## Memberships, part two, 2b: extra time during a member's call (pull request 37, 18 November 2026)

The fourth of six pull requests, and the end of part two. The founder's switch is still off.

**What it does**
- **Extra time on a call that was booked with a membership** (`extend/extend.ts`,
  `membership/calls.ts`): when the member's free time covers the whole request and the longer
  call still ends before their month ends, it is taken from the membership: set aside in the
  same step, the host asked at once, and no extra 30 cents. Otherwise the whole request is paid
  by card, on the card saved for the membership, as an ordinary card payment with the usual fee.
  One request is never split between the two.
- **Never a way or a price the member did not see.** The call screen says for each choice how it
  would be paid and sends what it showed. The server decides again with the month locked; if the
  way or the card price is no longer that, nothing is asked of the host and nothing is held, and
  the member is shown how it stands now and presses again.
- **A request that is declined, runs out or fails** gives its money back where it came from,
  once; an accepted one never. If the app stops in between, the helper finishes it.
- **After the call** each payment is settled for its own stretch and by its own kind (2a's code):
  a card charge for added time follows its own hold, while the member's time to ask for a refund
  stays the full 24 hours. One refund request covers the whole call.
- **A membership that ended, was paused or is frozen** pays for no more added time; without a
  saved card, time cannot be added.

**The database:** nothing new (`call_extensions.paid_from` came with migration `0029`).

**How it was checked**
- `scripts/member-calls-check.ts` now has 17 journeys (three new) and about 250 checks against
  Stripe's test area: from the membership (accepted, used in part, declined, not answered, the
  app stopping in between, the fifth request), by card (its own fee and hold, across the month's
  end, the way changing in both directions, a booking and added time for the last free money at
  the same moment, the membership ending while a request is open), and a call with both kinds
  (each payment's own moment, one refund request, the health check, a frozen month beside a card
  payment).
- The existing script for added time on card calls passes unchanged, as do the eleven other
  existing scripts, `scripts/membership-check.ts --payouts`, `tsc`, `eslint`, `vitest` (395
  tests) and the build.
- Through the running app: the screen's data for a member's call in its last minute, presses
  that did not match what was shown (each refused with the way and the price as they are), and a
  matching press. The call screen's own buttons were not pressed by hand (they need a camera and
  a second person).
- Astra reviewed the code twice (not ready, ready). What mattered most: a membership's card that
  was retired a moment ago could still have been held for added time; and a request the
  membership could just pay for was sent to the card by a rounding difference.
- CodeRabbit: one comment, taken (a card retired in the moment between the check and the hold
  gets its hold let go again).

## Memberships: two founder decisions and one narrow guard (pull request 38, 18 November 2026)

A small pull request between part two and part three. The founder's switch is still off.

**What it does**
- **A "No thanks" always stands.** A member who says "No thanks" to an offer of less time keeps
  the month they paid for and is paused when it ends. The host cannot undo that pause
  (`membership/ending.ts`, `undoStop`); the member can resume later, when there is room. If such
  a member cancels and then keeps their membership again, both emails say how it really stands.
- **No daily limit on requests holds a member's booking back** (`membership/book.ts`,
  `booking/bookings.ts`). The limits of 3 with one host and 10 in total are there to stop one
  person flooding a host with requests she has to answer. A member's booking needs no answer, is
  paid for, and is limited by the time they have. A member's bookings are not counted against
  their ordinary requests either. There was never a limit on how many different people may book
  one host, and there is none now.
- **One narrow guard in their place:** a member who has cancelled 5 of their own member bookings
  in 24 hours cannot book as a member again until the next day, because each booking ends other
  people's waiting requests for that time and writes to the host. Bookings that are kept, ones
  the host or Connect cancelled, and a first booking that was not finished never count.

**The database:** nothing new.

**How it was checked**
- `scripts/membership-check.ts` (the host's undo is refused after a "No thanks"; the emails after
  the member cancels and keeps it again) and `scripts/member-calls-check.ts` (a fourth booking
  with ten requests on record is made; member bookings are not counted against ordinary
  requests; five self-cancelled bookings refuse the next one, and an unfinished first booking
  beside four cancelled ones does not), both against Stripe's test area.
- All fourteen scripts, `tsc`, `eslint`, `vitest` (395 tests) and the build passed on the code
  before CodeRabbit's review; after its two points the two membership scripts were run again.
- Astra checked the first version (ready). The guard and the removal of the limit of 10 in total
  came after that check.
- CodeRabbit: two comments, both taken. The guard had also counted a first booking that ended
  unfinished, which can happen through no fault of the member (the month was paid but the time
  was taken meanwhile); and after a "No thanks" an email told the host she could take the pause
  back, which she no longer can.

## Memberships, part three, 3a: the host's pages and the founder's (pull request 39, 18 November 2026)

The fifth of six pull requests. The founder's switch is still off: a host sees "Memberships are
not open yet." and nothing else.

**What it does**
- **Hosting, "Membership"** (`app/host/membership.tsx`, `membership-actions.ts`,
  `app/host/membership/page.tsx`): the switch, the member price, the time included, the monthly
  amount and the room her hours leave. A change is first shown on a page of its own with its
  numbers (who pays less, what it costs her, which invitations are taken back) and saved from
  there with a mark of what was shown.
- **The member list**: each member's time left, when the month ends and whether it renews, and
  the buttons to pause, undo her own pause, take back an offer of less time, and end a
  membership. A renewal that a stop, the founder's switch or an unanswered offer stands in the
  way of is never promised.
- **Inviting** on "People you have talked to", with "Take the invitation back".
- **A cut in hours** (`app/host/calendar`): a stretch is changed in one go, and a cut that would
  touch members or invitations goes through a step where she chooses keep, less time or pause
  for each member; hours and choices are saved together.
- **The founder's page** (`/admin/memberships`): every membership, months not finished, failed
  payments, pay-backs not done, months under dispute, each month's six places. It only reads.

**The database:** nothing new.

**How it was checked**
- All fourteen check scripts against Stripe's test area, `tsc`, `eslint`, `vitest` (395 tests)
  and the build. `scripts/membership-check.ts` has about 475 checks now: the old check "nothing
  can start a membership" became three (only the host's own pages reach the code that changes a
  membership; each of her seven actions asks who is signed in; nothing can join or pay as a
  member yet), and the cut journey gained the out-of-date form and the quiet cut.
- In the running app as the test host and the test founder, at phone width: the "Membership"
  part, the pages that show a change before it is saved, the step for a cut (also with a made-up
  address), the founder's page, with the switch on for the test host and again with it off.
- Astra reviewed the code three times (not ready, not ready, ready). What mattered most: the
  step for a cut could show another host's hours from a typed address; a cut that only took
  invitations back was saved unseen; an out-of-date form could look saved while its choices were
  ignored.
- CodeRabbit: three small comments, all taken (in `plans/22`).

**What is not covered:** the member's own pages and the whole journey in a browser, which are
3b.

## Memberships, part three, 3b: the member's pages (pull request 40, 18 November 2026)

The last of six pull requests. Memberships are now built in full. **The founder's switch is
off**, and turning it on is the founder's step: first for one host (the friend test), and for
everyone only after the lawyer's and Stripe's points in `plans/19`, "Before this can go live".

**What it does**
- **The invitation, joining and resuming** (`/h/<handle>/membership`): what a membership costs
  and gives, the sentences a person agrees to with the tick box, then the card step with
  Stripe's form on the month's one payment. An old invitation link says what became of it.
- **One membership, for its member** (`/memberships/<id>`): the time left, that the amount is
  held or taken and until when "Cancel now" is offered, the next payment or what stands in its
  way, cancelling, "Keep my membership", an offer of less time, and the monthly receipts.
- **"Pay now"** after a failed monthly payment (`/memberships/<id>/pay`).
- **The address the card form asks** (`/api/memberships/<id>/sync`): the server asks Stripe
  itself.
- **"Your account"** lists a person's memberships; the host's page shows an invited person a
  box with the link.
- **The reminder** three days before a month ends (`notifications/membership-reminders.ts`), in
  the helper's reminder loop: once per month, sent whatever the person chose for reminder
  emails, and dropped if it is no longer true when its turn to be sent comes.

**Two rules the pages keep**
- Opening or reloading a page never makes a payment, a month or a membership and never moves a
  deadline; only the buttons do. A page reads an existing payment's secret through
  `secretToPay`.
- Nothing is claimed before it is known: a payment that comes back after a deadline is checked
  with the bank first, and no sentence promises a renewal or a zero charge that a change in the
  moment before a press could make untrue.

**The database:** nothing new.

**How it was checked**
- `scripts/membership-journey-check.ts` (about 110 checks) walks the whole journey through the
  real pages, posting every form as the page drew it, as each person, and paying with Stripe's
  test cards: setting up, inviting, joining, the receipt, a member-only booking, the call, the
  reminder, cancelling and keeping, a renewal, "Cancel now", a failed renewal and "Pay now", a
  lowered price, resuming on changed terms, a cut in hours with keep, less time and pause, an
  ended membership, the founder's page, and the switch turned off while a month runs. It also
  posts forms as the wrong person, out of date and without the tick, and opens every page as a
  stranger, another host and the member's own host.
- All fourteen other check scripts against Stripe's test area, `tsc`, `eslint`, `vitest` (395
  tests) and the build.
- In a browser at phone width and wide, with Stripe's own form: joining with a test card,
  "Cancel now", resuming with a card that needs the bank's approval (failed once, then
  completed), a card step that ran out.
- Astra reviewed the code five times (four times not ready, then ready). What mattered most: a
  payment arriving just after a deadline was told "nothing was charged" before the bank was
  asked; there was no way to cancel while a renewal was being taken; and several sentences
  promised an outcome that a change in the moment before the press could undo.
- CodeRabbit: eighteen small comments, seventeen taken (in `plans/22`).
- The automated security check on a commit found that one fix had let the card form show while
  the host's page was closed to the person; closed the same hour.

**What no check covers:** a real card, a real bank's hold on a statement, a real renewal a
month later, and two real people. The friend test is for those.

**Open for the founder before the switch goes on** (neither blocks the build): a bank's inquiry
that never becomes a dispute ends the membership today, like a real dispute; and switching a
membership off cancels a payment that is still open, also if the card was held a moment before.

**Both decided by the founder on 18 November 2026, with no change to the code:** a bank's inquiry
ends the membership, as a dispute does ("Yes, keep it"); and switching a membership off goes on
cancelling a payment that is still open.

## Memberships: on for everyone from day one (18 November 2026)

The founder's decision after the build: "I want the membership feature to be on from day 1 for
all hosts, so hosts can invite someone to be a member."

**What changed**
- The founder's memberships switch starts as "on for everyone" (`site_switches.memberships`,
  migration `0030_memberships_on`, and `switches()` when no switch was ever saved). The migration
  also turns a saved "off" on, once: until now "off" was only ever the default.
- The switch itself is unchanged: on the admin page, "Reports and safety", the founder can turn
  memberships off or limit them to named hosts, and the rules for "off" hold from then on.
- The three membership check scripts no longer need the switch to be off: each remembers the
  position it finds, works from "off" for its own journeys, and puts the position back.

**Two rules that had leaned on the switch** (found by Astra; with the switch on for everyone
they have to stand by themselves):
- Hours "for members only" are for a host who offers a membership herself (her own membership
  switched on), not for every host the founder's switch covers. Otherwise a host who cannot have
  members could have hidden her hours from ordinary customers.
- Switching a membership on needs an approved host page. (Nobody could have joined a host whose
  page was not approved, but she should not get that far.) One that is already on can still be
  looked after while her page waits: a lower price, or switching it off.

**How it was checked:** all fourteen check scripts and the journey through the pages, run with the
local switch on for everyone; `tsc`, `eslint`, `vitest`. Astra reviewed the change three times
(not ready, not ready, ready): the two rules above, and the check scripts putting the switch
back also when their own set-up fails. CodeRabbit (pull request 41): three small comments, all taken:
the rulebook now names the two rules, and says that a "named hosts" setting made for the friend
test must be set back to "on for everyone" before launch; and the demo of the member-calls
script only puts the switch back if it changed it and nobody changed it since.

**What it means before launch:** the lawyer's and Stripe's points in `plans/19`, "Before this
can go live", now have to be settled before the site goes live, because memberships go live with
it. A host still needs an approved page, a price above zero, a ready payout account and her own
membership switched on before anyone can join.

## Projects: the plans (pull request 42, 18 November 2026)

Not built yet. This entry records the planning; each part gets its own entry when it is built.

**What it is.** The founder's idea (18 November 2026), after memberships: a host runs one project
at a time, in the way people do on Patreon, and tells its story in a diary of posts with text,
pictures and YouTube links. A customer can contribute to it, once or every month, and is shown
the project after a call. A contribution buys nothing in return; that is the difference from a
membership.

**The four documents**
- `plans/23-projects.md`, the rulebook: every rule, each of the founder's decisions with the day
  it was made, and what each of the three parts must deliver.
- `plans/24-projects-part-1-the-diary.md` (the project, its diary and pictures, no money),
  `plans/25-projects-part-2-contributions.md` (the money), `plans/26-projects-part-3-the-ask.md`
  (the box after a call, and the check of the whole journey). They state no rule of their own.

**What the founder decided along the way**
- Anyone with an account may contribute; no call is needed. From $5 to $100,000 in one charge.
- Every payment is first held on the card for three days and then taken, so that a contribution
  cancelled in that time costs no refund fee at Stripe.
- A host collects 7 days after the money is taken; 30 days once one contributor has given her
  more than $1,000 within 30 days. Counted per contributor, not per host (Astra had proposed per
  host).
- Every picture is checked automatically before anyone can see it, by a queue: OpenAI's free
  checking service, then Microsoft's, then Sightengine's, and last an open-source checker on
  Connect's own server. Astra and the builder advised leaving the last one out, because it only
  looks for nudity; the founder kept it.
- At most 20 pictures a day for each host.
- Pictures do not wait for the tool against known pictures of child abuse; it is switched on when
  it is approved. Astra had advised waiting. "Remove and report" stays, because the law asks for
  it.

**The checks**
- Before the rulebook was written, the builder researched the picture checkers and how GoFundMe
  and Patreon limit contributions. Astra then did its own research, apart from the builder's,
  before it read the plan.
- The rulebook: two rounds with Astra (not ready, ready with changes). The findings that mattered
  most: seven days before collecting is no protection at a $100,000 ceiling, since a bank can
  take a payment back for about 120 days; a contribution cannot be written as one more kind of
  call payment; a report must not hide a post by itself, or anyone could switch off a host's
  diary.
- Part one's plan: two rounds (ready with changes, twice). Most important: one of the three
  services was not being asked for violence; an old answer from a checker could have overwritten
  the founder's decision; a flagged picture, removed and uploaded again, would have had a second
  try.
- Part two's plan: three rounds (not ready, ready with changes, then confirmed). Astra agreed
  with writing a contribution in the two layers a membership has. Most important: a refund and a
  collection of the same money could have run at the same moment; a refund that was owed was not
  written down; the $1,000 rule had three gaps.
- Part three's plan: one round (ready with changes). Most important: the box could have been
  shown for a host who is paused.
- The builder tried the open-source picture checker on its own machine: about 50 milliseconds a
  picture, nothing to compile.

- CodeRabbit (pull request 42): six comments, five right and taken, one answered. They are listed
  at the end of the rulebook. The largest: pictures uploaded before the child-safety tool is
  switched on would have disappeared from that day, with nothing ever asking the tool about them.

**Still open, before projects can go live:** Stripe's yes to this exact kind of payment; the
lawyer (the wording, the monthly agreement, the duty to report); the founder's accounts at the
three checking services; and the application for the child-safety tool. They are in the rulebook
under "Before this can go live".

## Projects, part one, 1a: the project and its diary (pull request 43, 18 November 2026)

**What it is.** The first of five steps of projects (`plans/23-projects.md`,
`plans/24-projects-part-1-the-diary.md`). A host starts one project, writes diary posts with
text and YouTube links, changes and removes them, and ends the project. Anyone can read the diary
on her page. No pictures yet (1b) and no money (part two).

**What was built**
- Tables `projects` and `project_posts` (migration 0031). The database itself allows one running
  project per host. A removed post and a hidden post keep their lines.
- `src/lib/projects/`: the plain rules with tests (`rules.ts`), projects (`projects.ts`), posts
  (`posts.ts`). A YouTube link is never kept as it was typed: the address is built again from
  the video's or channel's id, so nothing else a person typed can reach a page. Post text is
  always shown as plain text.
- The host's pages: `/host/project` and `/host/project/posts/[id]`, and a part "Your project" on
  Hosting. The diary: `/h/[handle]/project` and `/h/[handle]/project/[id]`, and a box on the
  host's page. It is there exactly when her page is open to everyone.
- Reporting a post: the report keeps what the post said, and does not block the host (a report
  about a person still does).
- The founder: `/admin/projects` with the switch (off, named hosts, everyone; on for everyone
  unless changed), every project, every post of a project, and "hide" and "show" for a post, each
  written to the record of the founder's actions.

**What the reviewers found**
- Astra, four rounds on the code before the pull request, ending in "ready to open a pull
  request", and a fifth on CodeRabbit's fixes. The findings that mattered: a form left open in an old tab
  could have ended or changed a project started later (every form now names its project); the
  posts of an ended project could not be reached to remove them; the founder could only see the
  newest thirty posts; a post that the server refused was lost, text and all (the post form now
  answers in place and keeps what was typed); and an older check (`safety-check`) compared the
  switches in a way the two new columns would have broken. One rare case was left as it is, with
  Astra's agreement: a host who ends her own project in a second tab and then sends a draft from
  the first, with scripts switched off in her browser, does not get that draft back.

- CodeRabbit (pull request 43): six comments, all right, all taken. "Older posts" could have led
  a reader into a newer project; a host paused while typing lost her draft; a YouTube channel's
  name in another alphabet was refused; an unseen character in a post gave an error nobody could
  read; the switch and its line in the record were not saved together; and one check depended on
  what else was in the database. Astra looked at these changes too and found one slip in them
  (the longest such channel name was saved and then not read back), which was fixed.

**How it was checked**
- `scripts/project-check.ts`: 117 checks in nine journeys, among them two starts at the same
  moment, every way a host's page can be closed, forms from an old tab, the database's own rules
  tried directly, and who can reach which action.
- All fifteen earlier check scripts on the finished code, and again after CodeRabbit's fixes.
- In the browser, as a host, a visitor, a customer who reports a post, and the founder; on a
  phone-sized window too. The post form was also sent without any script, as a plain form.

**Still open.** Nothing for 1a. Pictures follow in 1b.

## Projects, part one, 1b: pictures and the checking queue (pull request 44, 18 November 2026)

**What it is.** The second of five steps of projects (`plans/23-projects.md`,
`plans/24-projects-part-1-the-diary.md`). A host adds up to four pictures to a diary post.
Connect makes its own copy of each, has it checked automatically before anyone else can see it,
and shows it, refuses it or keeps it waiting. No money yet (part two).

**What the founder decided while it was built (18 November 2026)**
- A picture a checker flags is refused by itself: from that moment nobody gets it, it is
  deleted (kept unseen a little longer only while the child-safety tool, once switched on,
  still has to look at it), and when the same host uploads a picture whose copy comes out the same again (it is
  Connect's own JPEG copy that is compared, byte for byte), it is refused at once. No list for the founder and no appeal.
- The check against known pictures of child abuse stays in the plan, because the tool is free.
  Connect has no access to it yet; pictures do not wait for it until it is switched on.
- OpenAI and Sightengine have accounts and keys. Microsoft is skipped for now.

**What was built**
- Tables `project_pictures`, `project_picture_files` (the bytes, kept apart) and
  `picture_checkers`, and a column on `site_switches` for the moment the child-safety tool is
  switched on (migration 0032).
- `copy.ts`: Connect's own copy. The kind of file is read from its bytes (JPEG, PNG, WebP; no
  moving pictures); the copy is a JPEG of at most 1,600 pixels and 1 MB, turned the right way
  up, in standard colours, with nothing of what was hidden in the file. Nothing of the original
  is kept.
- `checks/`: one small file for each checker (OpenAI, Microsoft, Sightengine, and Connect's own:
  the open-source NSFWJS in a thread of its own), each giving one of four answers, and
  `order.ts`, the queue's decision as one plain function.
- `queue.ts`: one round of the queue, run by the always-on helper in a loop of its own. A round
  claims a picture before it is checked, and an everyday checker's answer is only written if
  nothing was decided about the picture in between. (A match from the child-safety tool always
  counts, however late.)
- `child-safety.ts`: the one place that knows the rule for the child-safety check.
- `pictures.ts` (taking an upload in; `pictureFor`, the only function that hands out a
  picture), `moderation.ts` (the founder: remove, hold as suspected, "Remove and report", "I
  have made the report"), `picture-steps.ts` (the steps they share).
- Two addresses: `POST /host/project/posts/[id]/pictures` (the upload, cut off at its size while
  it is read, one picture worked on at a time) and `/pictures/[id]` (the picture, decided afresh
  for every request).
- Pages: pictures on the host's post page with their state, in the diary, and on the founder's
  projects page with how each checking service stands. The privacy page names the checking
  companies.
- 20 pictures a day for each host, four in a post, 10 MB an upload.

**What the reviewers found**
- The automatic security check of the first commit: a refused picture was deleted before the
  child-safety tool, once switched on, could have seen it. Fixed.
- Astra, four rounds on the code, ending in "ready to open a pull request". The findings that
  mattered: the framework's own address for smaller pictures (`/_next/image`) could have kept a
  copy of a shown picture for hours after it was removed (that address is now closed to the
  app's paths); a picture the founder held or locked while the first service was being asked
  could still have gone on to the next service; a host could have got round an open report for
  "someone under 18" by removing a picture and uploading it again; two such reports closed at
  the same moment could have left the mark on for ever; a flag in an incomplete answer counted
  as the service having worked; a fault could be passed over as "still out". The later rounds
  found slips in those fixes (a late answer of the child-safety tool thrown away; a refused key
  read as an outage when its message was cut off) and asked for the rulebook's sentence about
  the first answer of a recovered service to be kept to the letter. All taken. Astra asked for
  nothing to be removed.
- CodeRabbit (pull request 44): twenty comments, all rated minor. Eighteen taken. The ones that
  changed the app: a very long, thin picture could shrink to a copy only 40 points high (it is
  refused at upload now); the host's list of posts had no way to a single picture once her
  project had ended or her post was hidden, so she could only remove the whole post; a service's
  five minutes were looked at before its turn came; the clock was read before a lock that can
  take a while; and two gaps around the moment the child-safety tool is switched on, which
  cannot happen while there is no tool. The rest were wording in the plans and stricter checks.
  Two were answered and not taken: a shown picture may be kept by the visitor's own browser for
  five minutes, as the plan decided; and the check script clears the test database's attempt
  limits, as the other check scripts do. Astra looked at these changes too: "ready to merge". CodeRabbit then withdrew those two
  and asked for three small things more (two sentences made exact, and a service's five minutes
  read afresh when its turn comes), which were done.

**How it was checked**
- `scripts/project-check.ts`: 311 checks in eighteen journeys. The new ones use stand-in
  checkers whose answers the script controls: every outcome of the queue, two rounds at once,
  answers that come back late, the founder or the host deciding during a check, who is handed a
  picture in every state, "Remove and report" and what it protects, reports and their mark, the
  child-safety rule with a stand-in tool, and the two addresses through the running app (a
  request without a stated length, one that lies about it, two files, five uploads at once,
  the framework's picture address, fetching right after logging out).
- Connect's own checker for real, in its thread: ready and answering in under a second, about
  40 ms a picture, a hundred in a row without the helper's memory growing, a failed start and a
  fresh start; and once by hand with the network switched off.
- The real try, by hand: OpenAI and Sightengine each with four harmless pictures made for the
  purpose and with a wrong key. Both answer in the shape the code expects (0.3 to 2 seconds a
  picture); a wrong key reads as a fault.
- The always-on helper was run for real: it picked up an uploaded picture and kept it waiting
  with "No checking service is set up", which was true at that moment.
- 462 unit tests, among them each checker's reading of complete, partial and broken answers.
- All sixteen check scripts on the finished code.
- In the browser, as a host (uploading through the real form), a visitor and the founder (hold,
  "Remove and report", the time of the report), on a wide and a phone-sized window.

**Still open**
- **Microsoft's checker is untried.** It has no key, so it is not in the queue. One guess is in
  its code: a used-up free level is read as code 403 with the word "quota".
- **No borderline pictures were tried.** The thresholds are the plan's starting values. The
  founder can upload a few pictures through the app to see where they fall.
- **The child-safety tool** (Image Intercept) needs its application answered. Until then
  `childTool()` gives nothing, and the rule around it is only tried with a stand-in. Its own
  file must give up by itself inside the two minutes the queue holds a picture.
- **The keys are on this computer only.** The live site needs `OPENAI_API_KEY`,
  `SIGHTENGINE_USER` and `SIGHTENGINE_SECRET` in its own settings; without any key every picture
  waits, and the founder's page says so.
- **The lawyer's steps for a report** are not on the founder's page yet.
- Pictures are kept in the database. That is right for a start; a file store is a later step if
  there are many.

## Projects, part two, 2a: the money of a contribution (pull request 45, 19 November 2026)

**What it is.** The third of five steps of projects (`plans/23-projects.md`,
`plans/25-projects-part-2-contributions.md`): everything that moves the money of a contribution.
No pages yet; nobody can start a contribution until 2b.

**What was built**
- Tables `contributions`, `contribution_agreements`, `contribution_cards`,
  `contribution_payments`, `contribution_refunds` (migrations 0033 to 0036). A contribution's
  payment is a third kind of owner for the "never twice" record and the ledger. The host's share
  is a line of a new kind, "contribution", among her earnings, with its shape enforced by the
  database.
- `src/lib/contributions/`: the plain rules with tests (amounts, the monthly day, the last
  moment, the $1,000 rule); the hold, the taking and letting go (`charge.ts`); refunds owed once
  and sent until done (`refund.ts`); finding out after an interruption (`recover.ts`); bank
  disputes; ending; the saved card; the founder's hold and release; the helper's jobs; the watch.
- Each payment is held first and taken 72 hours and 3 minutes later, never before, and never
  after one hour before the hold ends. A lost hold is not replaced. When Stripe does not say when
  a hold ends, no date is assumed: the hold is let go.
- "Collect earnings" knows a contribution's share: whose it is, its locks, the $1,000 count
  before it judges, and that it is held back while a refund is owed, a dispute is open, the
  founder holds it, or anything of its payment is not finished.

**What the reviewers found**
- The check script itself found one real gap on its first runs: the 30 days written at the
  moment of collecting were lost when that collection had nothing else to send.
- Astra, six rounds on the code, the last one "ready to open a pull request". The findings that mattered: the helper decided about a taking
  by the moment its round began, so a slow round could have taken money after the last moment;
  the moment a taking was recorded at could lie before Stripe's answer, which would have made a
  wait too short; recovery after an interruption did not ask the founder's switch; a saved-card
  hold that Stripe had accepted and that was not yet written down was missing from the $1,000
  count for that moment; a release made while a payment was held was forgotten at the taking;
  and the earnings list could show as ready what a collection would refuse. Rounds three to
  six were about one rare case only: a payment that is stopped while Stripe is still making the
  request for it. No card could be charged in it, but an unused request could be left at Stripe
  if the app stopped at exactly that instant; it is now always found and cancelled (migration
  0035 adds the one field this needed). All taken, each with a check. Astra asked for nothing to
  be removed.
- CodeRabbit, on the pull request: eleven comments. Ten were taken, each with a check. The ones
  that mattered: the $1,000 count used the amount that was held, not the amount Stripe really
  took, and was not made when money was taken that was to be paid back; a cancellation that came
  in the instant between writing a taking down and asking Stripe lost, so the money was taken and
  then refunded (now the cancellation wins); a slow process could record "not sent" although the
  helper might have sent the request itself; an older answer about a bank dispute could
  overwrite a newer one (migration 0036 adds a counter for this); and a collection did not know
  of a payment made with a new card seconds earlier, so it now asks Stripe first. One was not
  taken: writing the migrations so that they do not lock a busy table, because the site is not
  live and these tables are nearly empty.
- Astra then reviewed those fixes in three more rounds, ending "ready to merge". It corrected
  the last one twice: when Stripe cannot be asked, that person's shares now wait for that
  collection (before, the collection went on); and a payment Stripe does not know at all is set
  aside for the founder, so it cannot keep shares waiting for ever.

**How it was checked**
- `scripts/contribution-check.ts`, against Stripe's test mode and the local database: 162 checks
  in thirteen journeys, among them a contribution from the hold to a real transfer with the
  books adding up to the cent; cancelling and the race with the taking; the card step; the
  monthly tries; a bank's confirmation; a lost hold; the last moment by the real clock;
  interruptions of a payment asked for, a taking, a letting-go and a refund; refunds before and
  after the share is sent; the $1,000 rule at its three moments; a real dispute from Stripe's
  test card; ending, the switch and cards; the watch.
- 483 unit tests. All sixteen earlier check scripts, above all the payment, refund and
  membership ones, since their shared code was touched.

**Still open**
- One collection holding a call's share, a member's and a contribution's together is not walked
  by a script.
- Stripe's refusal of a refund, and a dispute won or lost, are handed in by hand in the script:
  Stripe's test mode offers neither on request.
- The founder's email when one person passes $1,000 with a host comes with 2b.
- Nothing here can be reached by a person yet. The browser checks come with 2b's pages.

## Projects, part two, 2b: starting a contribution, and what people do with it (pull request 46, 19 November 2026)

**What it is.** The fourth of five steps of projects (`plans/25-projects-part-2-contributions.md`):
a person can now contribute to a host's project, once or every month, and everyone has their
pages. With this step part two is complete.

**What was built**
- The amounts a host suggests (migration 0037), and the sentences a contributor sees before
  paying, with the box for a monthly contribution (`wording.ts`).
- `start.ts`: who may contribute, starting (one contribution for one press, the agreement kept),
  and making a payment ready to be paid by hand. `monthly.ts`: each month written on its day,
  "Stop contributing", and letting one payment go. `ending.ts`: a block, an account paused or
  closed, a suspended host page and the end of a project end the contributions between those
  people in the same step. `switch.ts`: what saving the founder's switch does. `emails.ts`: nine
  emails, each written in the step it reports.
- Pages: "Contribute" on a project's diary, the summary before paying, the card step and a
  contribution's own page, "Projects you support" on the account page, the host's amounts,
  contributors, "Let it go" and "Refund", and the founder's lists with "Hold back", "Release",
  "Let it go" and "Refund".

**What the reviewers found**
- A security check that runs on saved changes: a payment could still be made ready, and a month
  written, after a block or a pause. Both closed.
- Astra, five rounds on the code, the last one "ready to open a pull request". Its first review
  had six points that had to be fixed. A month written down just before the helper stopped could
  be charged weeks late. Saving the switch at the moment a first hold was accepted could miss
  that contribution, and used a stale moment. Fifty contributions that were not due yet could
  keep one that was from being written. Several notices said "nothing was charged" before that
  was known. The founder could not reach an ordinary payment. The later rounds tightened the
  same things: the rule for a late month had to hold on every way to a first hold (the helper's
  try, paying by hand, a hold that arrives) and never against a try already on its way; the
  founder's $1,000 email is sent at the payment that crosses the line; Stripe's own answer to a
  cancellation now says whether a hold was there, so "nothing was charged" reaches also someone
  whose hold the app had not heard of; and the helper waits two minutes after a month's 7 days
  before it gives the month up. All taken, each with a case in the check script. Astra asked for
  nothing to be removed.
- CodeRabbit, on the pull request: two comments, both taken. A late month is not given up while
  Stripe says its payment is still being worked on; and the two "same moment" cases of the check
  script now always hear a failure of the step they started, and let go of their lock first.
  Astra then found my first fix for the former wrong: it asked Stripe a second time and used
  that answer only to look for "still being worked on", so an answer that said "it went through"
  would have been thrown away. Now one look is both recorded and decided from. A payment Stripe
  keeps working on for more than a day past its month's 7 days is said by the watch; nothing
  about the payment itself is changed, so it goes on being checked against Stripe. (A first
  version set it aside for the founder, which Astra showed would have taken it out of those
  checks.)
  CodeRabbit then asked whether Stripe promises that a hold placed in time can always be seen
  two minutes later. No such promise is leaned on, and the answer was left at that: if a look
  were ever wrong, the month is skipped, the hold is let go, nothing is charged, and the
  contributor is told so.

**How it was checked**
- `scripts/contribution-check.ts`, against Stripe's test mode: six new journeys (starting; the
  monthly rhythm; what ends a contribution from outside, and the switch; the emails; Astra's
  findings; the pages). Two of the cases are real "at the same moment" cases: the script holds
  a lock, starts the other step, and goes on only once that step is really waiting for it.
- In the browser, with the local test accounts and Stripe's test cards: contributing once;
  monthly with the card that asks for the bank's confirmation; stopping; the host's list and a
  refund; the founder's page and "Hold back".
- All the earlier check scripts, and the unit tests.

**Still open**
- The terms page is a placeholder until the lawyer writes it.
- One collection holding a call's share, a member's and a contribution's together is still not
  walked by a script. Neither is the moment a collection uses for its count after waiting for
  its locks.
- The two minutes the helper waits before giving a late month up are a wide margin, not a proof:
  Stripe names no longest time for a card payment that is still being worked on.
- The box after a call is part three.

## Projects, part three: the ask after a call, and the whole journey (pull request 47, 19 November 2026)

**What it is.** The last of the five steps of projects (`plans/26-projects-part-3-the-ask.md`):
the two places where a customer meets a host's project without looking for it, and the check
that walks the whole feature the way two real people would. With this step the feature is
built. It adds no table, no money rule and no email.

**What was built**
- `src/lib/projects/ask.ts`, which only reads. `askAfterCall` gathers what is recorded about a
  call and its two people, and one plain rule (`mayAsk`, in `rules.ts`, with a test for each
  condition) decides whether the customer is shown the host's project. `contributionOf` says
  what a visitor is to a project: which kinds of contribution they could start now, and their
  own contribution if it gets a line.
- The box on a call's results, for the customer only: "*Name* is working on *project*", the
  first lines of what it is about, and "See the project". No amount and nothing that pays.
- One line for a signed-in visitor in the project's box on the host's page, and the same line on
  the diary: "You contribute $X a month", "Finish contributing", or "Contribute".
- `scripts/project-journey-check.ts`: 94 checks through the real pages, from a host's first post
  to the founder's switch.

**What building changed in the plan** (written into plan 26)
- "The call's record is final" is judged as the charge judges it: the room is confirmed closed,
  too.
- A project with no suggested amounts takes no contributions, so it has no box after a call
  either.
- "Finish contributing" is shown only while contributing is possible and that card step can
  still be finished (its 30 minutes are not over). Someone who already
  contributes every month is not offered a second monthly contribution in the diary, which
  would only be refused.
- The "Your earnings" part of the Hosting page is drawn only for a host with a payout account.
  The journey's host borrows one for the collecting step alone, so outside that step the script
  reads her earnings from the function that part is drawn from.

**What the reviewers found**
- Astra, three rounds on the code, the last one "ready to open a pull request". Its first review had two points that had to be fixed.
  "Finish contributing" could lead to a card step whose 30 minutes were over, with nothing left
  to finish: the line is now shown only while that step can be finished. And a payment that was
  cancelled at Stripe itself (in Stripe's own pages, not by Connect) just after its hold was
  placed lost the note that a hold had been there, so its contributor would not have been told
  "nothing was charged" and could have been asked again after a call: that note is now kept,
  as it already was on every other way a hold can end. That second point is in the money code
  of part two, found because this part reads "was ever held".
- The rest was about the journey script, and all of it was taken except two things: checks
  that would have passed on a page that failed to open, a founder's login that fails being
  skipped instead of failing, the collecting step described as a button press, amounts and
  reasons that were only roughly checked, and a clean-up that could leave a hold at Stripe.
  Not done: marking the founder's record lines of a run that was stopped (it would change the
  app for the sake of a test), and making the script safe beside other work on the same test
  database (like the other check scripts, it needs the database to itself).
- Astra asked for nothing to be removed.
- CodeRabbit, on the pull request: two comments, both taken. The diary still offered "Contribute
  every month" to someone whose monthly contribution was at its card step, where pressing it is
  only refused: the form is now left out whenever a monthly contribution of theirs is being set
  up or running. And a step of the journey script's clean-up that fails is now a failed check,
  and emails are removed by their address also when their person is already gone.
- Astra then looked at those fixes and found that the first one opened a gap of its own: for a
  project that takes monthly contributions only, the host's page could say "Contribute" for a
  moment while the diary had nothing left to press. Both pages now ask one function which
  kinds can be offered to this visitor, so the line always leads to a form.

**How it was checked**
- The unit tests of the rule: every condition failing alone, and all of them true.
- `scripts/project-journey-check.ts --payouts`, against the running app and Stripe's test mode.
  Real: sign-up, every page and button of the project, a picture's upload, every contribution's
  payment, the emails. Pretended: the host's approval, that two people had a call, the picture
  checker, the waiting, and in the short cases a pause, a hidden page, a membership and the
  closing of a report. The collecting step is not walked through the pages: its paid call is
  made by the app's functions, and one collection, started by the function behind "Collect
  earnings" with a later clock, sends a contribution's share and a call's share together.
- All 17 earlier check scripts, once more on the finished code.
- In the browser, phone-sized and wide: the box after a call and the "Contribute" line, as a
  signed-in customer. That the host and a visitor who is not signed in see neither was checked
  by the script on the real pages, not by eye.

**Still open, for the whole feature**
- Before it can go live (the rulebook's list): Stripe's word on this exact model, the lawyer's
  terms (the terms page is a placeholder), and the settings of the picture services on the live
  site. The child-safety tool is applied for and switched on when it is approved.
- Microsoft's picture service has no key, so it is not in the queue and its adapter has never
  met the real service.
- A member's share, a call's and a contribution's in one collection: the journey now walks a
  call's and a contribution's together; a member's share with them is still not walked.
- The two minutes the helper waits before giving a late month up are a wide margin, not a proof.

## A later change: a host can prove an Instagram account by signing in at Meta (plan 28, 19 November 2026)

**Why.** The founder asked for "Connect your Instagram", the part of plan 16 that was never
built because Meta closed the simple "log in with Instagram" to new apps.

**What it is.**
- **For a host:** a button, "Connect your Instagram", on the Hosting page. The host logs in at
  Meta, picks a business portfolio and the Instagram account to share, and comes back with the
  account confirmed. The code in the bio stays as a second way.
- **What "confirmed" means,** said openly in the plan: this host runs this account. Sharing an
  account through Meta, like placing a code in its bio, can also be done by a manager. The
  founder's look at each profile before approval is what guards against someone passing as
  another person.
- **Which account is taken** when a host shares several: the one whose number is already on
  their page, else the one with the name on their page if exactly one has it, else none. A name
  the host typed is never confirmed unless Meta listed it.
- **What Connect asks Meta for:** one permission; one question (which accounts were shared, by
  number and name). The key is used once and dropped. Meta lists Connect among the apps
  connected to the host's business portfolio until they remove it there; the privacy page says
  so.
- **Settings:** `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET`, `INSTAGRAM_LOGIN_CONFIG_ID`. On only
  when all three are there and the site's address is `https`. No change to the database.
- **Small:** the signed note that remembers who started a sign-in is now one piece of code for
  TikTok and Instagram (`login-note.ts`); a note written by the old code is a test, so TikTok's
  notes are the same, byte for byte. A sign-in that our own set-up made fail is written under a
  name of its own, so it never uses up the bio check's limits.

**Tried for real (19 November 2026),** with the founder's own Instagram account: it works. Meta
asked for one thing only ("Access profile and posts"), two screens and two clicks; "Cancel" is
answered with "You did not connect Instagram. Nothing was changed." The details are at the end
of plan 28. That morning Meta had locked the founder's developer account ("Account confirmation
needed"), which also stopped the automatic check of a code in an Instagram bio; the founder
confirmed the account and both work again.

**Said plainly: it works, and it is not switched on for real hosts.** Meta lets a new app be used
only by people with a role on it. For everyone else it wants its review of the app, the app set
to "live", and a verified business. Until then hosts confirm Instagram with the code.

**What the reviewers found.** Astra checked the plan twice ("not ready", then "ready with
changes") and the code twice (the second: "ready for the real try"). The points that mattered:
the plan had changed what "confirmed" means without saying so; "name or number" was not yet a
rule and could have mixed up a renamed account with another that took its old name; a refused
sign-in would have used up the bio check's limits; and in the code, a damaged answer from Meta
could have been taken for a full list of one account. All taken. Astra asked for nothing to be
removed.
CodeRabbit, on pull request 48: one comment, taken. If the person could not be read from the
database on the way back from Meta, the host got an error page; they now land on the Hosting
page with the plain sentence. Tried once more for real after it (Meta's "Cancel").

**How it was checked:** 532 automatic tests (32 new); `scripts/accounts-check.ts` with a new
part of 38 checks with Meta's side pretended (203 in all); the real try above; and every other
check script once more.

**Still open.** For real hosts: Meta's business verification, its review of the app, and the app
set to "live". Not seen in the real try: a host without a business portfolio, a personal
account, several accounts shared, logging in with Instagram instead of Facebook. The Hosting
page in every state of an Instagram entry, and the founder's alert as it is drawn, are not
checked by a script.

## A later change: hosts outside the United States (plan 27, pull request 49, 19 November 2026)

**What it is.** Until now only someone based in the United States could be a host. Now a host
can be based in 33 countries: the United States, the United Kingdom, Canada, Switzerland and 29
more countries of Europe. Customers could already be anywhere. Plan: `plans/27-hosts-abroad.md`.

**What the founder decided (19 November 2026).** Hosts abroad from day one, in "any countries
that we can easily do". Prices stay in US dollars. A host abroad receives what Stripe turns
their dollars into, in their own money, and is told so before applying.

**What Stripe allows, tried in its test mode before anything was built.** The payout account as
the app opened it is accepted for US hosts only. With "card payments" also asked for, a share
sent the app's usual way (a charge on Connect's account, then a transfer that names it) was
accepted for the UK, Germany, France, Spain, Switzerland and Canada, and arrived in the host's
own money. It was refused for Australia, Singapore and Mexico; accounts in Argentina, Chile,
Colombia, Peru and Uruguay cannot receive our money; an account in Brazil cannot be opened from
a US account. So the list is every country Stripe's rule names (the United States, the United
Kingdom, the European Economic Area, Canada, Switzerland), without Iceland, which Stripe's own
table leaves out. Australia, Singapore and Latin America need Stripe's sales team or another
product, not code.

**What was built**
- The list of countries (`src/lib/profiles/countries.ts`) and the country on a host's profile
  (migration 0038; `'US'` for every host there was).
- The sign-up form asks "Where are you based?" in place of the tick box, with one sentence for
  hosts outside the US about dollars and Stripe's exchange rate.
- The payout account is opened for the host's country (`host-account.ts`, `hosts.ts`). For the
  United States the request to Stripe is exactly what it was. For other countries it also asks
  for "card payments", and hands Stripe "private video calls" and, when Connect runs on a
  public https address, that address, so the host is not asked about a website or a line of
  business.
- One rule: Connect never links, sets up or pays a Stripe account in another country than the
  host's profile. Payout setup needs a host profile first; someone who set payouts up before
  applying can only apply from the United States; Stripe is asked for an account's country
  before it is used or kept; and a host whose account is elsewhere counts as not ready.
- Wording for a host abroad under "Getting paid" and in the earnings part; the founder sees
  each host's country.
- `scripts/abroad-check.ts`.

**What the reviewers found**
- Astra, twice on the plan ("ready with changes" both times). The first plan had no rule that
  kept the profile's country and the Stripe account's country together: "Set up payouts" could
  be pressed before applying, opened a US account, and a later application from abroad would
  have reused it. It also missed two check scripts that apply as a host through the app's own
  function, and its checks claimed more than they showed.
- Astra, four times on the code, the last one "ready for its checks". The first found the app's
  country rule sound and asked for small things in the app (the profile comes before any payout
  button, also for someone who already had an account; say so when Stripe cannot be asked;
  messages that claim only what is known). Everything else, in all four rounds, was in the new
  check script: a test of the country rule that would also have passed without the rule (it
  used an account Stripe had not activated), a clean-up that could lose track of an account at
  Stripe, and a second form of the script that could have collected, and then removed, someone
  else's earnings. All taken. Astra asked for nothing to be removed.
- Astra once more after the checks had been run: the merge with "Connect your Instagram" lost
  nothing of either change. One more thing in the check script (it opened its five test
  accounts side by side, and when one failed the clean-up could start while another was still
  being opened), and the new sentence on the Hosting page said "Stripe is still checking" in
  states where the app cannot know that. Both taken.
- CodeRabbit, seven points, six taken. The one that mattered: "ready" only asked Stripe whether
  the account can receive our transfers, not whether it can pay the host's bank. Tried in
  Stripe's test mode before it was taken: an account with a checked person and no bank account
  had the first and not the second, in the US and in the UK, so a host who left Stripe's form
  before the bank details could have counted as ready. Now both are needed, for US hosts too
  (the shared test host's account has both). Also taken: the label sent to Stripe for a host
  abroad names the country, so a US account opened earlier under the plain label and never
  saved cannot block theirs for as long as Stripe remembers that label; Connect's address is not handed to Stripe when it is
  `127.0.0.1` or `[::1]`; the check script counts the accounts in Stripe's own list after two
  presses, works out what it will remove before it removes anything at Stripe, and says that
  it needs projects switched on for every host. Not taken, written down instead: a way to tell
  apart two local databases that share one Stripe test account. The script needs that account
  to itself, as it needs the database.
- Astra on those fixes: "ready to merge", nothing that must be fixed. Taken: two sentences that
  said "not ready to receive money" or "finish your payout setup" where the account may now be
  waiting only for the bank side or for Stripe's check; the count of accounts after two presses
  watches Stripe's list for fifteen seconds and says that is all it shows; and the plan said
  readiness is asked "before a hold is placed", which is true of the holds the app places by
  itself, not of the customer's own "pay" step (that was so before, and is left as it is).

**What building changed** (also at the end of plan 27)
- An account made the older way could not be read the newer way for minutes after it was made
  (Stripe: "try again shortly"), and the newer way is the only way the app asks. So the check
  script's test accounts are opened with what the app's own request builder gives, with a test
  web address and no Stripe dashboard, which lets a script fill in Stripe's test details. The
  account payout setup itself opens can only be filled in by its host, on Stripe's form.
- In the test, Stripe took about a minute to check a UK host's details after the form (a US
  test account was ready at once). How long it takes for a real host is not known. The pages
  used to say "Stripe still needs some details from you" during that time; they now say that
  Stripe may still be checking, that the setup can be continued if Stripe needs more, and to
  write to support if it cannot be.

- The last full run found one more thing, in the check script. Its Canadian test host could
  receive our transfers and could not pay a bank, although it had a bank account: Stripe asks
  a person in Canada for a title first, which its form asks the host. So until then that
  test had "collected" into an account that could not pay out, and nothing had noticed. With
  the stricter "ready" the script stopped there; the test host now has a title, and Stripe
  made the account able to pay out in about a minute.

**How it was checked**
- Unit tests of the list and of the request to Stripe (the US request compared field for field
  with what it was): 543 tests pass in all.
- `scripts/abroad-check.ts`, 45 checks against Stripe's test mode: Stripe opens the account in
  all 33 countries; the country rule in every way that was thought of; and a real collection of
  a paid test call for hosts in the UK, Germany, Switzerland, Canada and the United States,
  which arrived in pounds, euros, francs, Canadian dollars and dollars. For the UK host a
  contribution's share went out in the same collection.
- All 18 earlier check scripts, the last time on the finished app code (commit 0754de2), after
  both reviews. The new script's last run, all 45 checks, was on the commit after it
  (bd5dd30), which differs only in that script.
- In the browser, phone-sized and wide: a fresh person applied from the United Kingdom through
  the form, pressed "Set up payouts", went through Stripe's own test form (which asked for no
  website and no line of business), and came back "ready". Then
  `scripts/abroad-check.ts --setup-host=<that host>` collected one paid test call into that
  very account: it arrived in pounds. (This was before "ready" also asked for the bank side.
  It was not repeated: an account completed on Stripe's form has a bank account, and the
  shared test host's account, made that way, has both.)

**Still open**
- What Stripe keeps when it turns dollars into pounds or euros was not found on its pages; its
  price list says from 0.25% for paying out across a border, which Connect carries. To ask
  Stripe, together with its approval of hosts abroad and the question about Australia,
  Singapore and Latin America.
- The law in each country, and tax papers for hosts abroad: for the lawyer and the accountant.
- Stripe says its ID check cannot read Greek or Cyrillic letters. Greece, Cyprus and Bulgaria
  are in the list; a host there can use a passport. To be tried with a real host from there.
- A real host abroad, before launch: apply, pass the ID check, open the payout account, collect.
- Stripe asks for different details in different countries (in Canada also a title). Its own
  form collects them; a script filled them in for five countries only.
- How long a first payment to a bank abroad takes was not measured.
- On a developer's computer the web address handed to Stripe is the temporary public address
  of that computer. On the live site it is the site's own.
- Transfers were tried for six countries abroad; the other 26 rest on Stripe's rule and on the
  account being opened there.

## A later change: a host's photo, taken from their Instagram (plan 29, part one, 19 November 2026)

**Why.** The founder's idea: instead of hosts uploading a profile photo, use the profile picture
of the social media account they have confirmed. And then: show it in the "Find a host" results
too.

**What it is.**
- **For a host:** a new part of the Hosting page, "Your photo", with "Use my Instagram photo",
  "Update" and "Remove". Nothing is uploaded. It works for an Instagram account confirmed either
  way (the code, or signing in at Meta), with the key that already reads bios.
- **Where it shows:** on the host's page and beside the host in the "Find a host" results, in
  place of the first letter of their name, whenever the page is open to everyone. On a page
  that is hidden, waiting, declined or suspended, only the host and the founder get it.
- **Connect keeps its own copy.** Meta's link to a picture stops working after a few days, so
  the picture is fetched once and copied the way a diary picture is.
- **Checked before anyone sees it,** by the same outside services as a diary picture. A photo is
  never shown after only Connect's own checker has looked. A photo a service refuses is not
  kept; its fingerprint is, so the same picture is refused again without asking.
- **Tied to the account.** The photo remembers the account's name and Meta's number for it. If
  that account is removed from the page or replaced by another, the photo goes in the same
  step. An account renamed and proven again by signing in keeps its photo.
- **Limits:** five tries in any 24 hours for each host, one at a time; and photo tries count
  against the hourly limit for everyone's requests to Instagram.
- **For the founder:** the page for hosts and accounts lists every host's photo, with "Remove"
  and "Remove and report". The second is the same as for a diary picture: nobody is handed the
  photo again, it is kept exactly as it is with the host's page as it was at that moment,
  nothing deletes it afterwards, and the host can take no other. A report of a host's page now
  says which photo was showing.
- **Closing an account** deletes its photo (not one that was removed and reported).
- **Database:** two new tables, `host_photos` and `host_photo_tries` (migration
  `0039_host_photos`).
- **Small:** the list of checking services, their turns and what an answer means for a service
  moved out of the diary's queue into `checks/services.ts`, so the photo uses the very same
  code; the queue behaves as before. The "one picture is opened at a time" place is now shared
  by every copy of that file in the running server.

**One press is three steps:** a short start that writes the try down (under the host's locks),
the outside work with no database step held open (Meta, the picture, the copy, the services),
and a short finish that writes the photo only if the try is still running and the account is
exactly as it was at the start. Removing the photo, changing the account and closing the account
stop a try that is under way, so a late answer never brings a photo back.

**Tried for real (19 November 2026),** on this computer as the test host, whose Instagram entry
was confirmed by signing in: the real request to Meta, the real fetch from Meta's picture server,
the real check by OpenAI. The photo was saved in 3.3 seconds, as a copy of 729 by 729 points and
55 KB, and Meta's number for the account was the same as the number the sign-in had given.
"Update" gave a new photo. The host's page and the search results showed it, phone-sized and
wide. On the founder's page, "Remove and report" without the tick changed nothing, and "Remove"
deleted the photo and wrote it into the record.

**The child-safety tool, said plainly.** It is not set up yet (plan 23), so no picture is
compared with the list of known pictures today, a diary picture no more than a host photo.
Before that tool is switched on, host photos have to be brought under it: the queue that asks
the tool only reads diary pictures. That is written in the plan with what "done" means, and as a
note where the tool would be switched on.

**What the reviewers found.** Astra checked the plan twice ("ready with changes" both times)
and the code twice ("not ready", then "ready with changes"). It asked for nothing to be removed.
The points that mattered, all taken:
- *The plan:* what "under a lock" meant (now the three steps); which account a photo belongs to
  (name and Meta's number, which was then compared with the sign-in's number for real); many
  photos opened at once (the diary's one place is shared); a refused photo tried again for a
  better answer (the fingerprint is kept); "Remove" destroying a suspected photo ("Remove and
  report"); an account changed and changed back during a try; a diary picture the founder holds
  blocking every host's photo for ever; a reported photo keeping nothing of the page around it.
- *The code:* a refusal that was lost when a database write failed right after it; a photo
  handed out from a decision made a moment earlier; a photo sent to a service just after the
  try was stopped (now one read right before each request; a request on its way cannot be
  called back); and mistakes in the new check script (two limits counted wrongly, "the last
  try" not always the last, checks that claimed more than they proved). In the second round: a
  refusal still lost if its own write failed, and the reports page calling a kept photo "not
  kept".
- *Not taken, on purpose:* a "hold as suspected" state; `*.cdninstagram.com` as an allowed
  picture server (never seen); repeated tries of the last write when the database is down (such
  a try counts as stopped at the host's next press); stronger rules in the database for the two
  tables; a membership made by hand, and an admin login with the second step, inside the check
  script (the code that decides is checked directly, and the two lines that tie it in are read
  from the source).

CodeRabbit, on pull request 50: five comments, four taken. The plan's first line still said
nothing was built; a photo removed just after a page was drawn showed as a broken picture (the
letter now takes its place); Meta's answer was decoded slightly differently from before; and a
refused copy could still become the photo when two tries for the same picture overlapped. For
the last one a refusal is now written with the locks every finish holds, the finish looks for a
refusal of the very copy before it writes, and a refusal takes down a photo that is that very
copy. **That changed one rule:** when a host presses "Update" without a new picture and a
service now flags it, their photo is taken down and they are told so (before, it would have
stayed). Not taken: keeping a refusal when the database fails for both of its writes at that
very moment, which would mean locking hosts out of their own picture for a fault of ours; the
diary's queue has the same limit. Tried once more for real after it ("Update"). Three more
comments were in the body of the review (the founder pointed them out): that a browser which
already has a photo may keep showing it for up to five minutes after the page is hidden
(decided: accepted, as for a diary picture, and the plan says so now); that a service's "not
now" can be written down a moment late (not taken: at worst five minutes' pause); and a tidy-up
in a test (taken).

**How it was checked:** 565 automatic tests on the code with hosts abroad merged in (22 of them
new here); a check script of its own, `scripts/photo-check.ts`, 134 checks with Meta, its
picture server and the checking services pretended; the real tries above; and all 20 check
scripts on the merged code. The database change is number 39 (`0039_host_photos`), after hosts
abroad's.

**Still open.** Part two, TikTok (the picture can only be had at a sign-in there, and TikTok's
sign-in waits for TikTok's approval). Before the child-safety tool is switched on: host photos
under it. For the lawyer and Meta's review: Connect keeps a copy of a profile picture at the
host's request. Not seen in the real try: a personal Instagram account, an account Meta does not
show, a picture a service refuses. The Hosting page's "Your photo" in every state and the
founder's "Remove and report" with the tick are checked by the script's code, not in a browser.


## A later change: following hosts, part one (plan 30, 19 November 2026)

**What it is.** A customer can follow a host. A followed host who is available right now is at
the top of the customer's home page ("Talk now"), and a new page, "Hosts you follow", lists them
with who is available and when the next call with each is. After a call that really took place
the customer follows the host by itself. Plan: `plans/30-following.md`. Part two, the emails to
followers, is `plans/31-following-part-2-emails.md` and is built next.

**What the founder asked for (19 November 2026).** Following; a followed host who is online on
the home page; a list with their online status and the next appointment; the home page showing
all upcoming appointments and the rooms that can be entered now; and that a customer follows a
host automatically after a conversation.

**What was decided differently from what was first discussed, and why.**
- **A host sees nothing about their followers, not even a number.** The founder liked "14
  followers will be told you are online". Astra showed that even a rough number gives single
  people away: every customer follows after a call, so a follower who is missing or gone points
  at the customer who reported the host, asked for a refund, blocked them or unfollowed. It can
  come back once hosts have followers in the hundreds.
- **A low rating does not remove the follow.** The builder had suggested it; it would have tied
  something visible to the stars a customer gave. Instead the page after a call offers "Don't
  follow", and "Unfollow" is on every page that has the button.
- **Only what the customer did stands in the way of the automatic follow** (their report, their
  block, their request for a refund). What the host did does not. Found while building: with a
  host's block stopping it, a blocked customer saw "Follow Anna" where anyone else sees "You
  follow Anna". Such a follow is quiet: the host never shows as available to someone they have
  blocked.

**What was built.**
- One table, `follows` (one line per follower and host, for good; an ended line also means
  "never follow this host for me by yourself"), and one column, `calls.follow_checked_at`.
- The rules as plain functions (`src/lib/follows/rules.ts`), reading and writing in
  `src/lib/follows/follows.ts`. Everything that writes a person's follows takes one lock named
  after the follower, always last; a block takes the locks of both people.
- The always-on helper decides, once per call and about two minutes after the room closes,
  whether the customer follows the host. Calls from before this are never looked at.
- The Follow button on a host's page and on the results of a call (missing only for someone who
  has themselves blocked that host), the page `/following`, "Following" in the top bar, and the
  home page in three parts: "Talk now", "Coming up", "Earlier calls". The list and the home page
  ask again once a minute while the tab is in front.
- When a follower blocks a host their follow ends for good. When a host blocks a follower the
  follower's list stays as it was, and the host is never available on it.

**What the reviewers found.**
Astra, on the plan, three rounds (16, then 7 points, then "build as is"). Taken: no follower
number; one rule for the button on every page; "Don't follow" before the automatic follow
exists; a hidden host stays on the list by name so they can be unfollowed; the lock per
follower, for both people in a block; "available" promised only as what the host's own page
shows. Not taken: making the filing of a report wait for the decision.
Astra, on the code: three points, all taken. The database change filled the new column line by
line while the table was locked (now a default that is taken away again, which does not rewrite
the table); the race tests did not really force both orders (they now hold the lock and let the
two steps go in a chosen order); a member of a host who hides their page lost "Unfollow" on that
page.
CodeRabbit was at its limit when the plans were ready, and the founder said to go on without
it: the plans (pull request 51) were merged on Astra's three checks. It did review the code
(pull request 52): five small comments, four taken. The follow decision now runs in a loop of
its own in the helper, so that waiting for a follower's lock can never hold up closing a room
or the money work; the home page stays fresh for a quarter of an hour after a call, so the host
appears on it once the follow is decided; a race test now fails if the order it means to force
was not forced; and the README says to stop the helper before running the check script. Not
taken: asking for several hosts' availability in one question instead of one after the other,
which CodeRabbit itself rated a poor trade unless it proves slow (only the few followed hosts
who say "available" at that moment are asked).

**How it was checked.** Unit tests of the rules (14). `scripts/follow-check.ts`: about 90
checks against the local database, with the races forced in each order, and, with `--app=`, the
pages themselves asked of the running app as the seeded test customer. In the browser,
phone-sized and wide: following from a host's page, the list with the host available, "Talk
now" on the home page, unfollowing. All 21 check scripts on the code with the host's photo merged
in; one check of `scripts/photo-check.ts` reads a line of the host's page that this change
extends, and was updated to the line as it now reads. The database change is number 40
(`0040_follows`).

**Still open.** Two people on two real devices, one switching "Available now" on and the other
watching it appear within a minute. Whether the home page's new order reads well to a real
customer. Part two (emails), then "tell me when a time opens" and suggestions as plans of their
own.

## A later change: following hosts, part two: emails to followers (plan 31, 19 November 2026)

**What it is.** A follower can ask, for each host separately, for two emails: "Anna is available
now" (with hours of their own choosing, "only between 6 pm and 10 pm") and "Anna wrote in her
diary". The home page also gets "New in diaries", the latest posts of the hosts a person follows.
Plan: `plans/31-following-part-2-emails.md`.

**It is built switched off.** These emails are advertising in the eyes of the law, and US law
asks that such an email carries the sender's postal address. There is no registered company
yet. So the switch is that address: the setting `FOLLOW_EMAILS_ADDRESS`. While it is empty the
choices are not shown and nothing is written or sent. "New in diaries" is not an email and is
on.

**What was decided differently from what was first discussed, and why.**
- **"Tell me when a time opens" is not built**, although the founder liked it. It needs a waiting
  state of its own that can be cancelled and asked for again, and "an open time" is not one
  thing (a 15-minute time is no use to someone who wants an hour). It gets a plan of its own.
  "Notify me if a host is available at a certain time" is covered by the hours.
- **The host is not shown how many followers will be told**, for the reason in part one.
- **The emails never carry what a host wrote**, only the host's name: otherwise a host could put
  any text or link into every follower's inbox under Connect's name.

**What was built.**
- For each follow: the two ticks, the hours, and when the last email of each kind was written.
  For each account: one switch for all of these emails, which the stop link in every such email
  turns off with one press, without logging in. It never turns anything on, and it leaves
  reminder emails alone (and the other way round).
- A host who switches "Available now" on is announced a minute later, if their page still shows
  them as available. Switching off inside the minute, or accepting a call, announces nothing;
  extending announces nothing new.
- A diary post is announced half an hour after it was written, if it is still there.
- Every email is written by one small step for one follower, under that follower's lock: at
  most one per host and kind in 20 hours, at most 5 in 24 hours. Never across a block, never to
  a closed or paused account, never about a host who is paused or whose page is not open.
- Right before an email is sent, everything is asked again; an email that no longer holds (the
  host has gone, the hours are over, the post was removed) is dropped, not kept for later.
- Taking a yes back (unfollowing, clearing a tick, the account's switch, the stop link, a block)
  drops the emails that were still waiting.
- Under each host on "Hosts you follow": the ticks, the hours and "Save". On the results of a
  call: "Email me when Anna is available now". On the account page: the switch.

**What the reviewers found.**
Astra, on the plan, three rounds (the first two "not ready", then "build as is"). Taken: no
number for the host; "tell me when a time opens" into a plan of its own; one small locked step
per follower, so the limits hold when two things happen at once; no calendar is held while many
emails are written, and an announcement is known by its moment and emptied only if unchanged;
the last look before sending asks everything again; a yes taken back drops what was waiting;
the rules of "New in diaries" written down; built switched off, the switch being the postal
address; and nothing about the time it was off is announced after switching on. Not taken, with
the reasons in the plan: an exact count of five at the very moment of sending (it is exact where
emails are written; the count at sending stops a pile of late ones); and treating an email that
follows a yes given a second time as a problem.
Astra, on the code: three points, all taken (they are listed at the end of the plan): an email a
helper had already picked up is closed too when a yes is taken back; an announcement is kept for
the next round when writing to one follower failed; a post is looked at again for each follower.
CodeRabbit, on pull request 54: nine comments, seven taken (an email that was already written
does not start a follower's 20 hours again; the question after a call is not asked of someone
who switched these emails off, and names the real limit; a host who extends is announced with
the new end; an email to an address the follower no longer has is not sent; an index; two
stricter tests). Not taken, with the reasons at the end of the plan: a lock on the outbox while
the sending service is asked, and the 20 hours per host again at the moment of sending.

**How it was checked.** Unit tests of the hours, the numbers and the switch (10 new). The
database change is number 41 (`0041_follow_emails`). All 22 check scripts on the final code,
with a host's notes (pull request 55) merged in. `scripts/follow-emails-check.ts`: about 100 checks against the local database, reading the
outbox and sending through a pretend sending service, with the races made to happen (two hosts
at the same moment for someone one short of five, two posts at once, a host switching off and on
while a round is under way, a failure in the middle of a round). In the browser, with the switch
on: the choices and the hours under a host on "Hosts you follow", phone-sized and wide; "New in
diaries" on the home page; the account's switch; the page behind the stop link.

**Still open.** For the founder: the postal address (the switch), and the lawyer's look at these
emails before it is set. The sending account, as for every other email. Not tested: real
delivery and its speed; how a mail program shows its own "unsubscribe" button; whether a
follower finds an "available now" email useful at the speed it arrives. Later, as plans of
their own: "tell me when a time opens", a number of followers for hosts once they have hundreds,
and suggestions.

## A later change: a host's notes, after and before each call (plan 32, 19 November 2026)

**Why.** The founder asked whether a host, after rating a customer, gets a notepad to write down
what they want to remember, whether it is one continuous notepad from call to call, and whether
the host sees it again as a review before the next call. The notepad existed (plan 8, one note
per host and customer) but only on the page of a single request and on "People you have talked
to". It was not where the founder expected it.

**What it is.**
- **After a call:** on the results page, under the rating, the host has "About {name}" to write
  in. It does not depend on the rating: it is there after a cancelled or missed call too.
- **Before a call:** on the call page the host sees "About {name}" to read while waiting, before
  the room opens and in the camera check. It shows only when the notepad has something in it,
  which covers "not before the first call" and "not when empty" with one rule.
- **Never while in the room.** The call screen has a "Share screen" button, so the note is off
  the page for as long as the host is in the call. It is back while they wait to join again.
- **With a request:** the note is shown, to read, in the list of waiting requests (plan 8 said it
  would be; it never was) and on the "Available now" panel.
- **One name everywhere:** "About {name}", "Your private notes. Only you can see them."
- **5,000 characters** instead of 1,000. The box says how much room is left near the end.
- **A save never silently wipes newer text.** The same notepad can be open in several places. A
  save goes through only if the stored note is still what that page was showing; the comparison
  is part of the write itself. A page that is out of date is refused, and it keeps what was
  typed.
- **The box answers in place,** saved or refused, and what was typed is never lost over a
  refusal, also when the login ran out while typing.
- **Who may see and write is unchanged** (plan 8): only that host; not across a block either way;
  not for a closed account. The note is fetched only for the host; nothing of it is in what any
  other person's browser gets. A founder looking at someone else's call sees none of it.
- **Database:** no change.

**Decided by the builder.** The size (5,000). That the note is off the call screen altogether
rather than folded. That a note changed elsewhere is told apart by comparing its text, not a
time: nothing about clocks can go wrong, and a note changed and changed back is rightly no
conflict. That writing during a call is not built now.

**What the reviewers found.** Astra checked the plan twice, then the code.
- *Plan, first check ("build with changes", ten findings).* Taken: the out-of-date check must be
  part of the write; every place a note is written must take part; folding the note during the
  call does not protect a note the host opens again; the lists do not leave out blocked or
  closed customers by themselves, so the lookup for several customers asks every rule itself;
  notes must not depend on whether a call can be rated; a long note must not push Accept and
  Decline away. Not taken: comparing the time of the last save (the text is compared instead); a
  screen-share warning beside every note.
- *Plan, second check ("build with changes", four clarifications, all taken).* What exactly the
  box remembers after a save and after a refusal; the two empty cases; that the box must stay
  put when a save goes through; that the note shows again while waiting to rejoin.
- *Code ("ship with changes", four findings).* Taken: a database error was logged whole, and
  such an error carries the statement's values, here the typed note and the stored one; now only
  the kind of error is logged. A login that ran out sent the browser to the login page and lost
  the draft; now the box says so and keeps it. After a refusal the room-left count was off by
  one for each line break; fixed. Not taken: keeping the typed text for a browser with
  JavaScript switched off when, while the host was typing, the customer blocked them or closed
  their account. That is three rare things at once, and the note could not be saved anyway.
  Astra found no way for a note to reach anyone but its host.
- *The builder's own check, in place of CodeRabbit.* CodeRabbit was asked for a full review on
  the pull request; the founder then said not to wait for it and to have the builder check the
  code instead. Three things came of that: the privacy page said nothing about a host's notes,
  and now says in plain words that a host can keep them, who can read them, and when the host no
  longer can; "Saved." is now announced to someone using a screen reader; and "About {name}"
  above a note that is only read is no longer a heading, because it sits inside lists and under
  headings of different levels. Nothing else was found.

**How it was checked:** 583 automatic tests on the code with following (plan 30) merged in (4 of
them new here, for how a note is stored); `scripts/ratings-check.ts`, 90 checks, 17 of them new
(the limit at 5,000 and 5,001, every kind of
out-of-date save, two saves at the same moment, the lookup for several customers with blocked
and closed ones among them); `scripts/now-check.ts`. In a browser, with the test accounts on
this computer: the host wrote and saved the note on the results page; saw it on the call page
before the room opened and in the camera check; joined the call and saw it gone, with "Share
screen" on the screen, and back after leaving; saw it in the waiting list and on the "Available
now" panel; a second tab changed the note and the first tab's save was refused with its text
kept; a note typed but not saved survived sending a rating; on the contacts page saving one box
left another box's unsaved text alone. Logged in as the customer, and as the founder looking at
the call as admin, each page and the data behind it were searched for the note's words: nothing.
After Astra's code check the save was tried again in the browser, and so was a save after
logging out. No outside service is touched by this change.

**Still open.** For the lawyer's list: a host's note is information about a customer, and in the
UK and the EU a customer can ask what a company holds about them; whether these notes are
covered, and what hosts should be told about writing them. The built-in browser has no camera,
so the host joined the test call without one; a call with camera and sound on two real devices
was not part of this try. Not built: writing or reading notes during the call.

## A later change: a host's photo from TikTok (plan 33, part two of plan 29, 19 November 2026)

**Why.** Plan 29 promised two sources for a host's photo. Instagram came first; this is TikTok.

**What it is.**
- **For a host:** a second button under "Your photo" on the Hosting page, "Use my TikTok photo",
  for a host with a confirmed TikTok account. Connect keeps no key from TikTok, so the button
  sends the host through TikTok's sign-in once more, and the picture comes back with it.
  "Update" does the same. TikTok asks for nothing new: the same screen as "Connect your TikTok".
- **A sign-in for the photo never changes the account on the host's page.** The account the host
  signs in with must be the confirmed one (by TikTok's number when the page's entry has one,
  otherwise by its name), and must not be another host's.
- **Everything else is plan 29's:** one photo at a time, checked by an outside service before
  anyone sees it, a refused picture stays refused, five tries in any 24 hours, the founder's
  "Remove" and "Remove and report".
- **The picture is asked for only at a photo's sign-in.** An ordinary "Connect your TikTok"
  reads the account's number and name and nothing else, exactly as before.
- **How a try survives the trip to TikTok:** it is written down at the press and its id travels
  inside the signed note in the host's browser. One return takes the try up before anything is
  asked of TikTok, so the same return arriving twice does the work once. Whatever removes the
  photo or changes the account while the host is away stops the try.
- **Database:** one new field, `host_photo_tries.returned_at` (migration
  `0042_host_photo_try_return`).
- **Small:** the sentences a host is told after a photo button now live in one file
  (`photo-words.ts`), for both networks.

**Said plainly: until TikTok approves the live site, only the founder can use it,** as with
"Connect your TikTok" itself. At launch the photo will in practice come from Instagram.

**Tried for real (19 November 2026),** in TikTok's test mode with the founder's own account, as
the local test host: "Connect your TikTok", then "Use my TikTok photo". TikTok showed the same
screen both times. The photo was saved 2.6 seconds after the host came back, fetched after the
key had been handed back to TikTok. On the way the five-a-day limit was met for real (the test
host had used its five on Instagram) and answered as it should. Details at the end of plan 33.

**What the reviewers found.** Astra checked the plan once and the code once, "ready with
changes" both times, and asked for nothing to be removed.
- *The plan:* the same return arriving twice (now one return takes the try up); and a genuine
  note that belongs to another browser tab, which must not end that tab's try (a try is ended
  only after the note, the value TikTok sent along and the person all fit, and only by the
  return that took it up).
- *The code:* something of ours breaking after a return had taken its try up left the try
  hanging and the host with an error page; and the account becoming another host's while the
  picture was being checked. Both fixed.
- *Not taken:* keeping a newer note when an older tab's return does not fit (a host who
  overlaps two sign-ins presses the button again); a lock against two hosts signing in to the
  very same TikTok account in the same instant.
- *CodeRabbit did not review this one.* It answered "review limit reached", and the founder
  said not to wait and to check the code instead. The builder read the whole change once more,
  line by line, and changed three small things: a host who took more than ten minutes at TikTok
  was told "TikTok was not connected" instead of being told about their photo; a needless type
  cast; and the sentences a host is told had no test.

**How it was checked:** 591 automatic tests on the code with following merged in; a new journey
of 50 checks in `scripts/photo-check.ts` with TikTok pretended (184 in all);
`scripts/accounts-check.ts` unchanged and passing (the ordinary sign-in is as it was); the real
try above.

**Still open.** TikTok's approval of the live site, and the return address at TikTok set to the
live site's (it holds a temporary address now). Not seen for real: a custom TikTok picture, a
different account signing in, "Cancel" during a photo's sign-in. Everything plan 29 left open
stays open.


## A later change: the languages a host speaks (plan 34, 19 November 2026)

**Why.** The founder asked: "Each host should have a language field right? so people know what
language the host speaks?" A customer pays for a live call, and since hosts can be based in 33
countries (plan 27) it is no longer obvious which language that call will be in.

**What it is.**
- **A host ticks the languages they can hold a call in,** from a fixed list of 51: the languages
  of the countries a host can be based in, the most spoken languages of the world, and two sign
  languages (American and British; the calls are video calls). One to five, when they apply and
  each time they save their profile.
- **Everyone sees them** as one line, "Languages: English, Spanish": on the host's page (also
  the hidden page a member can open), in each search result, and on the founder's page where
  profiles are approved. The Hosting page names the saved ones above the tick boxes.
- **Hosts from before this change have none.** Their pages show no line; nothing is guessed and
  English is never assumed. The Hosting page asks them to choose, and their next save needs at
  least one.
- **Changing languages needs no new approval.** Only a new display name sends an approved
  profile back, as before.
- **Saved as codes, not names** (`en`, `es`, `zh`), in the list's own order, so a name can be
  reworded without touching any host. A language taken out of the list later is no longer shown
  and drops from a profile at its next save.
- **Database:** one new column, `host_profiles.languages` (a list of text, empty by default),
  migration `0043_host_languages`. The codes are checked where a profile is written, as the
  country is.

**Decided by the builder** (the founder can change any of it). That it is required, not
optional. The list itself, and that the two sign languages are in it. Five as the most. No
levels and no "main language". That a report about a host and the record of a removed photo, which
keep a copy of the name, handle and "about" text, do not also copy the languages. Not built:
searching or filtering by language, which needs a decision about browsing hosts first.

**What the reviewers found.** Astra checked the plan, then the code.
- *Plan ("ready with changes").* Two things had to change: one caller of the function that saves
  a profile was missing from the plan (`scripts/membership-check.ts`), and the line the tick
  boxes fold behind was meant to name what is ticked, which plain HTML cannot keep up to date; it
  is fixed text now, with the saved languages named above it. Also taken: no single box may be
  marked "required" (that asks for all of them); a host whose only languages were later taken
  out of the list must get no empty "Languages:" line and must be asked to choose; the forms are
  built in the same step as the rule that needs them; more checks (exactly five, a refused save
  changes nothing, the hidden page for a member, each refusal by its own words). Removed on
  Astra's advice: the promise that filtering by language later is "a small step".
- *Code ("ship", no blocking findings).* One small point, taken: three refusals were tested in
  one combined check, so a failure of the first would have hidden the other two; each is its own
  check now. Astra found no loosened access rule, no missed caller, and nothing over-engineered.
- *The builder's own check, in place of CodeRabbit.* CodeRabbit was asked for a full review on
  pull request 57 and answered that its review limit was reached. The founder's rule for that
  case is not to wait, so the builder read the whole change line by line instead. Found and
  changed: the names of the saved languages were worked out three times on the Hosting page and
  twice on the host's page (once each now); the line the tick boxes fold behind was centred
  in a way older browsers do not know (plain spacing now). Looked at and left: the privacy page
  does not list what a host's page shows, so it needs no new sentence; no rule in the database
  for "at most five", as planned. One thing noticed and written under "Still open": a host who
  sends the form with no language ticked gets the refusal and has to fill the form in again.

**How it was checked:** 616 automatic tests on the code with the emails to followers (plan 31)
and the photo from TikTok (plan 33) merged in, 11 of them new here (the list, and what a host
ticked). On this computer, against the local database: `scripts/accounts-check.ts`, 217 checks,
12 of them new (applying with none, six, or a made-up language is refused in its own words and
writes nothing; the languages are saved once each in the list's order; changing them keeps an
approved page public; a refused save changes nothing; the public reader and the search give
them; a host written without languages is still found and shown, with no line);
`scripts/journey-check.ts`, 60 checks; `scripts/photo-check.ts`, 184 checks. On the code one
merge earlier (before the photo from TikTok came in, which touches neither): `scripts/abroad-check.ts`,
45 checks, against Stripe's test mode, and `scripts/membership-check.ts`, 466 checks, one of
them new (a member who opens a hidden page is given the host's languages, a stranger nothing).
That every host from before the change has an empty list was read in the local database after
the migration ran (3,173 hosts, none missing). In a browser, wide and phone-sized, with the
test accounts: a person applied as a host with two languages and the list folded shut; the
host saw them named on the Hosting page; sending with nothing ticked gave the refusal; changing
them showed on the host's page and in the search at once; the founder's page showed them for
the waiting profile and "no languages chosen" for the others. After the last merge the Hosting
page was opened once more. The trial profile was removed; the local test host keeps English
and Spanish. No outside service is touched by this change.

**Still open.** For the founder: the list of languages, the two sign languages, and whether the
field stays required. A host who sends a profile form with no language ticked is refused and has
to fill the form in again, as for every refusal on that form; a small script could stop the
form before it is sent, if that proves a nuisance. Not built: finding hosts by language.

## A later change: a failed card, a full day's deadline and one reminder (19 November 2026)

**Why.** The founder asked what happens when the customer's card has a problem at the moment
the money is held, 2 days before a call, and proposed: tell the customer at once, and cancel
the call if it is not fixed 24 hours before. The app already did nearly that (plan 4, decision
3): one try on the saved card 2 days before, an email at once when it fails, the customer fixes
it on the call's page, and an unpaid call is cancelled for free at a cut-off. Two things were
different or missing, and the founder said yes to both.

**What changed.**
- **The cut-off is 24 hours before the call for every host.** It was 12 hours, or 24 for a host
  whose free cancelling ends 24 hours before. A host whose call falls through now always has a
  full day to fill that time. The rule that a failed card can never get a customer out of the
  host's cancelling rule is kept: the cut-off is still never later than the end of the free
  cancelling.
- **One reminder email to the customer** ("Reminder: your call with … still needs your card"),
  12 hours before the cut-off, with the deadline and a link to the call's page. If the card
  failed late (a call booked less than 2 days ahead), the reminder waits until 6 hours after the
  first email, and is left out if the cut-off comes first. It is never sent once the money is
  held or the call is cancelled, never for an instant call, and never twice.
- **A paid time can be asked for until 32 hours before it starts** (it was 20 hours for hosts
  with a shorter cancelling rule). This follows from the first point: the 8 hours kept for the
  host's answer and for fixing a card are counted back from the cut-off. The host's answer is
  due at least 30 hours before the call.
- **Bookings made before the change keep their own cut-off,** the one their customer was shown.
- Not changed: one automatic try on the card; the first email; instant calls (2 minutes to pay);
  memberships. The host is still only told when the call is actually cancelled.

**What was built.** `payCutoff` and `earliestStartFor` in `src/lib/booking/rules.ts` (one number
for both), `cardReminderDue` beside them, the job `remindAboutCards` in `src/lib/booking/jobs.ts`
(it asks Stripe first, so nobody is reminded about a hold that is in place; the email's own key
keeps it to one), the email in `src/lib/booking/emails.ts`. No change to the database. The page
where a customer asks for a call already showed the cut-off as a date, so it shows the new one
by itself; the wording the customer agrees to did not change.

**What the reviewers found.**
- *Astra, on the code (two rounds).* Three points in the first round, two taken. Taken: a
  reminder could still reach a customer who paid, or whose call was cancelled, in the moments
  between writing the email and sending it, so the payment is read again as the email is
  written, and the email is stopped at sending time when the booking is no longer open or the
  money is held. Taken: with the cut-off now a day before the call, the "Tomorrow: your call"
  reminder fell on the very moment an unpaid call is cancelled, so no call reminder is written
  for an unpaid call that is past its cut-off (`src/lib/notifications/reminders.ts`). Not taken:
  counting the 6 hours from when the first email was actually sent instead of from when the card
  failed; emails leave within seconds, and the only cost in an email outage is two emails close
  together. Astra found nothing else that still assumed 12 hours, and nothing over-engineered.
  The second round, on the fixes, had no findings.

**How it was checked.** 621 automatic tests on the code, 5 of them new (the reminder's moment)
and 3 changed (the cut-off and what follows from it). On this computer, against the local
database and Stripe's test mode, after Astra's fixes: `scripts/booking-check.ts`, 123 checks, 8
of them new (the cut-off is 24 hours before for a host whose free cancelling runs until 1 hour
before; no reminder more than 12 hours before the cut-off; one reminder, also with two helpers
at once, with the link and the deadline; none for a customer who fixed the card; a reminder
written just before paying, or still waiting when the call is cancelled, is not sent);
`scripts/notifications-check.ts`, 35 checks, 2 of them new (no call reminder for an unpaid call
past its cut-off; one for an unpaid call whose own, older cut-off has not come). Before Astra's
fixes, which touch none of their code: `scripts/verified-check.ts` (30), `scripts/now-check.ts`
(74), `scripts/extend-check.ts` (114). In a browser, as the test customer: the test host's page
offers paid times from 32 hours ahead, and the page for asking shows "you can fix it until" a
day before the call. Not tried by hand: receiving the reminder as a real email.

**Still open.** For the founder: whether a host should also be told when a customer's card
fails (today the host hears only if the call is cancelled, now a day before). The wording of
the reminder is the builder's.

## A later change: the home page (plan 36, 19 November 2026)

**What the founder asked for.** "What should the customer see? probably all the upcoming bookings
that he has with different hosts. maybe the status of his followed hosts if they are online, the
countdown of the room that he can enter for the next call with the host, also probably the new
things the hosts have done in their projects as the newsfeed like on facebook. also possibly some
hosts suggestions." And about the order: the countdown first, then the next calls. The suggested
hosts are plan 37 and are not part of this change.

**What was decided** (the builder's; all of it in `plans/36-customer-home-page.md`).
- One home page for everyone who is logged in, designed for the customer first. From top to
  bottom: the next call with its countdown, "Waiting for you", the next calls grouped by day, the
  hosts the person follows, news from those hosts.
- The countdown runs to the moment the room opens, five minutes before the start. At zero it
  says "Checking…" and asks the server; "Enter the room" is shown only on the server's answer,
  and it is only a link: the call's own page decides who may enter. A call that is not paid yet
  gets "Open the call".
- A list grouped by day ("Today", "Tomorrow", the date), not a week calendar.
- News: ten posts from the last 30 days (it was five from seven days), each with the host's
  photo and the post's first picture that everyone may see.
- Calls that are over are on a page of their own, `/calls` ("Past calls"), 50 to a page.
- The page asks the server again every minute for everyone who is logged in.
- The link in the top bar is "Home".

**What was built.** The plain rules in `src/lib/home/rules.ts` (which calls are not over, the
next call, the countdown's words, the days). Two parts that run in the browser:
`src/components/countdown.tsx` and `src/components/calls-by-day.tsx`. The logged-in half of
`src/app/page.tsx`, written anew; the visitor's front page in the same file is untouched, letter
for letter. `src/app/calls/page.tsx`. The money line of a call moved, as it was, to
`src/lib/home/payment-line.ts`. `diaryNews` gives ten posts from 30 days and the host's id. No
change to the database, and drawing the page writes nothing.

Different from the plan as first written, and said in the plan since: with a single call coming,
the list is left out (the call is in the card above); between one and two days the countdown
says "in 1 day 4 hours"; the page greets the person by first name.

**What the reviewers found.**
- *Astra, on the plan (two rounds, "ready with changes" both times).* Taken: "not over" is
  defined in one place and `/calls` holds exactly the rest; an unpaid call does not promise the
  room; the page refreshes for everyone, because a page that no longer loads past calls cannot
  tell who has just finished one; the countdown counts with the browser's steady counter and the
  server confirms at zero; two check scripts looked for more than the plan had listed. Not taken:
  a request of its own only to ask the server's time.
- *CodeRabbit, on the plans' pull request (59).* It answered that its review limit was reached.
  By the founder's rule for that case the builder reviewed the pull request himself and corrected
  five places where the plan's words and the page's words differed.
- *Astra, on the code (two rounds).* First round, "ready with changes", five points. Taken: a
  call that began late yesterday and is still running was listed under "Today" with last
  night's time; it now stands under the day it really began. Taken: the list of followed hosts
  asked about each available host one after another; it now asks five at a time. Taken: the
  check script's labels promised more than they tested (the order of the news, the age limit,
  the length of the excerpt); they now test it, and both scripts have a 20-day-old post that
  must be shown. Taken: the countdown's moments that only happen in a browser were tried there
  (below). Not taken: reworking how calls waiting for a rating are found, which this change did
  not touch. Astra confirmed that the front page is unchanged letter for letter, that the home
  page and "Past calls" never show the same call or miss one, and found no leak of a name, photo
  or picture.
  Second round, on the fixes: nothing that must be fixed; one more check made exact (the news
  excerpt is compared letter for letter).

- *CodeRabbit, on the code's pull request (61).* Two points, both taken. Past calls showed their
  date without the year, so two calls a year apart could look alike: the year is shown there
  now. And the countdown counted from a time taken before the page had read its data, so it ran
  behind by however long the reading took: the time is now taken after the reading. After these
  two fixes `scripts/home-check.ts` (44) and `scripts/journey-check.ts` were run again; both pass.

**How it was checked.** 642 automatic tests on the code, 21 of them new (which call is next, the
countdown's words, how long ago a start was, days on both sides of midnight and on the day the
clocks change). On this computer, against the local database, after Astra's fixes:
`scripts/home-check.ts` (new), 44 checks against the running app, with people it signs up itself
(someone new; the next call among cancelled, reported and finished ones; an open room; a call
that is not paid; someone who hosts; followed hosts, also for a follower the host has blocked;
the news with its limits and pictures; nobody else's calls; 51 past calls over two pages);
`scripts/follow-emails-check.ts`, 99 checks, 2 of them changed and 1 new (ten at most, 30 days,
a 20-day-old post); `scripts/follow-check.ts`, 90 checks; `scripts/journey-check.ts`, all passed,
with the founder's pages skipped because the test admin's login is not set up here. Before
Astra's fixes, which touch none of its code: `scripts/accounts-check.ts`, all passed.

One run of `follow-emails-check` had one failed check (about sending an email) while another
session's check script was running on the same test database. Run again alone, all 99 pass.

In a browser, as two test people, at phone size and desktop size: the page with several calls,
grouped as "Today", "Tomorrow" and a date; a countdown watched from 1:00 down to zero,
"Checking…", then "The room is open" and "Enter the room" after the server's answer; a call
whose booked end passed, the card moving on to the next call by itself, with two requests to the
server in 80 seconds; "Past calls" with the call that had just ended. Not tried: a device whose
clock is wrong (the countdown does not read the device's clock, it counts from the server's
time), and a real phone.

**Still open.** For the founder: the order of the page and the list instead of a week calendar
are the builder's choices and easy to change now that the page can be looked at. The suggested
hosts are plan 37, the next change.

## A later change: uploading a photo, part one: hosts (plan 35, 19 November 2026)

**Why.** A host's photo could only be the profile picture of a confirmed Instagram or TikTok
account (plans 29 and 33). A host with a personal Instagram account gets nothing from Meta, and
TikTok's sign-in is not open to real hosts yet, so those hosts kept the circle with a letter.
The founder asked on 19 November 2026 whether hosts, and customers too, should be able to
upload a photo, and said "Yes, plan both", then "Yes, build it". This turns round one line of
plan 29, which had left uploading out on purpose.

**What it is (part one, hosts).**
- **"Upload a photo"** in the part "Your photo" of the Hosting page: a file field and a button,
  for every host with a profile, whether or not they have a confirmed account. The buttons for
  Instagram and TikTok stay beside it.
- **The same rules as a photo from a network:** checked by an outside service before anyone
  sees it, never shown after only Connect's own checker; a refused picture stays refused; the
  old photo stays until the new one has passed; one photo at a time; five tries in any 24
  hours, counted together with tries from Instagram and TikTok; diary pictures first.
- **What is kept:** only Connect's own copy, a square cut from the middle of the picture, at
  most 512 points on each side, never enlarged. A JPEG, PNG or WebP of up to 10 MB can be sent.
- **An uploaded photo belongs to no social account.** Removing or changing a confirmed account
  leaves it alone; a photo taken from an account still goes with its account.
- **A picture refused or locked in the host's diary is refused as a photo too.** A diary keeps
  the whole picture and a photo keeps a square, so their fingerprints differ; an upload makes
  the diary's kind of copy as well, only to compare, and throws it away.

**The builder's decisions** (the founder can change any; all ten are in plan 35): one photo for
each account; no mark on the public page for where a photo came from; no cropping tool; the
tables keep their names (`host_photos`, `host_photo_tries`) although they will hold customers'
photos in part two.

**What was built.**
- **Database:** migration `0044_photo_uploads`. Both tables take `upload` as a source; the
  account's name and number may be empty, and the database allows that only for an upload.
- **`src/lib/profiles/photo.ts`:** `uploadPhoto`, the same three steps as a network's try. The
  start asks for no confirmed account. "Fetch the picture" became "get the original", which for
  an upload reads the file out of the request, only after the start has said yes, and while the
  server's one place for pictures is held. The finish compares no account.
- **`src/lib/projects/copy.ts`:** `makeCopy` takes one option, a square.
- **`src/app/photo/route.ts` (new):** the address a photo is uploaded to, built like the
  diary's: only from Connect's own page, a logged-in person who is not paused, a file form that
  does not say it is too large. Where the browser is sent afterwards is decided on the server.
- **`src/lib/projects/upload-body.ts` (new):** reading one file out of a request, moved out of
  the diary's address so both use the same code. The diary's address behaves as before.
- **The pages:** the Hosting page's form and words; "Uploaded" in place of the network and
  account on the Hosting page and the founder's page; one paragraph on the privacy page; one
  sentence on the rules page.

**Said plainly: what this does not protect against.** Nothing compares an uploaded face with
anyone: a host could upload someone else's picture. The founder approves every host's page,
sees every photo on the admin page and can remove one. And the child-safety tool is still not
set up (plan 23): an uploaded photo comes straight from a person's device, as a diary picture
already does, and no picture is compared with the list of known pictures of child abuse.

**Tried for real (19 November 2026),** on this computer, as the local test host, in the
built-in browser on a test server of its own:
- A real JPEG of 4,032 by 3,024 points and 1.9 MB was uploaded through the form. OpenAI's real
  check passed it in 1.5 seconds. What was kept is a square of 512 points, 16 KB. The host was
  sent back to "Your photo" with "Your photo passed the check and is saved", and it replaced
  the photo the host had from TikTok.
- The host's page and "Find a host" showed it in place of the letter; phone-sized (375 points
  wide) the form fits the screen.
- A second upload at the five-a-day limit was refused with its sentence, and the browser
  followed the answer although the 1.9 MB it was sending were never read.
- The test host's own photo and tries were put back afterwards.

Not seen for real: a picture a service refuses, a file over 10 MB sent from a real phone, and
the founder's page with an uploaded photo (the check script covers all three).

**What the reviewers found.**
- *Astra, on the plan:* "ready with changes", five points, all taken. The two that mattered: a
  square photo and a whole diary picture never share a fingerprint, so the rule "refused in the
  diary, refused as a photo" would have stopped working for uploads without anyone noticing;
  and the rule plan 32 uses for a host's notes lets in a member's booking that is still waiting
  for its payment, which part two must not reuse unchanged.
- *Astra, on the code:* "ready", nothing that had to change. Two of its three suggestions were
  taken, both tests: a request that stalls is given up on and let go of; and the diary picture
  in the check now really goes through the diary's own upload step. The third was first left
  out and then taken in one direction, when the automatic security review of the commit raised
  it too: a picture refused as a photo from Instagram or TikTok is now also refused when the
  very same file is uploaded (a host can save their own profile picture and upload it). Not
  taken: the other direction, a picture refused as an upload and then set as the Instagram
  picture. Instagram makes its own file of what it is given, so the two would not match.

- *CodeRabbit did not review this one.* It answered that its review limit was reached for the
  next 50 minutes, and the founder's rule for that case is not to wait. The builder read the
  whole change once more, line by line, and found only comments in the code that still said a
  host's photo comes from a social media account alone; they now name uploads too.

**How it was checked:** 628 automatic tests on the code (new: the square copy, and the
sentences after an upload); three new journeys of 71 checks in `scripts/photo-check.ts` (255 in
all): each way an upload can end, a start that says "no" never reading the file, a refused
picture staying refused (also one refused in the diary, sent through the diary's own upload
step), an upload while the photo is removed, the account closed or paused, or a confirmed
account changed, and the upload's address through the running app; `scripts/project-check.ts`
passing (311), with the diary's address now on the shared reader; all 22 check scripts once
more, taking turns with another session on the shared test database; the real try above.

**Still open.** Part two (customers). The founder's ten decisions in plan 35. The lawyer: the
privacy page's new words. Before the child-safety tool is switched on, uploaded photos have to
be brought under it with the others (plan 29's list).

## A later change: suggested hosts (plan 37, 19 November 2026)

**What the founder asked for.** "Also possibly some hosts suggestions - the suggestions should
have an algorithm, not sure what's the best algorithm for that, maybe if other people who also
talk with the hosts existing user talked to, some other hosts these other users talk to, we can
use those as a suggestion?" The founder asked for research into how TikTok, Instagram, YouTube
and Facebook do it; the builder and Astra each did that separately before the plan was written.

**What was decided** (in `plans/37-suggested-hosts.md`).
- *The founder's:* the "people who follow the same hosts" idea is built in from the first day,
  with a bar of three different people. Astra had advised ten and switched off at the start.
- *The builder's:* up to six hosts the person does not know yet, who have open times. The order
  comes from three kinds of points: being free sooner (20 now, 10 within a week), people behind
  the host (3 each from three people on, 20 at most), and ratings (1 to 5, a new host counts as
  4). Places 3 and 6 are kept for the hosts whose card was seen by the fewest different people
  that week. A person's suggestions are made once a day and stay the same that day. An X hides a
  host for good. The row never says why a host is there.
- Changed on the way, and told to the founder: a call does not count for more than a follow.
  Telling a call that took place from a booking nobody came to needs the whole attendance
  record, and one person's call would have moved a host up or down.

**What was built.** Three small tables (`suggestion_days`, `suggestion_shows`,
`suggestion_hides`; database change 0045). The plain rule in `src/lib/suggestions/rules.ts`.
Reading and writing in `src/lib/suggestions/suggestions.ts`. The row
(`src/components/suggested-hosts.tsx`) on the home page. A small part that runs in the browser
(`src/components/suggestions-watch.tsx`) asks for the day's suggestions to be made a moment after
the page is there, and reports each card that is at least half on the screen; drawing the page
never writes. The helper deletes what was suggested after 90 days; an X is kept.

Different from the plan as first written, and said in the plan since: only a host who was
really suggested to a person can be hidden by them; a host for whom the person once hosted a
call is left out too; the check script can limit which hosts are looked at and whose old lines
are deleted, because the test database is shared.

**What the reviewers found.**
- *Astra, on the plan (two rounds, "ready with changes" both times).* Taken: equal points for
  every person instead of more for a call; a day's suggestions are made by a request from the
  browser and written in one step under a lock, never while a page is drawn; "seen" is kept per
  card; closed and paused accounts and blocked follows do not count; the working out happens
  before the locked step, so it cannot wait for a database connection that other locked steps
  hold. Not taken: checking each customer's own limits for every suggested host.
- *Astra, on the code, first round ("ready with changes", six points), all taken.* A host who
  had blocked the viewer still counted as one of "your hosts", because a block leaves the follow
  standing: left out now. The check script deleted old lines of everybody and said it touched
  nobody else's data: it now deletes only its own. The X accepted any handle, so made-up
  requests could pile up lines: only a suggested host can be hidden now. The part that asks for
  the day's suggestions could get stuck after midnight or after a failure: it starts afresh
  each day and tries three times. A card that only touched the edge of the screen counted as
  seen: half of it must be there now. Three checks proved less than their labels said: they
  now use a person for whom the day's own order would give the opposite result on equal points.
  Also taken: "available now" is only asked of a host who says so, which saves about a third of
  the reads for a row. Astra found no leak of names or counts and no half-written day.
- *Astra, on the code, second round.* All six points resolved, nothing that must be fixed. One
  tidy-up taken: the part that asks for the day's suggestions now notes whether it is still on
  the page when the answer comes, and clears its one timer when it leaves.

- *CodeRabbit, on the pull request (63).* Its review limit was reached, so the builder reviewed
  the pull request line by line himself, by the founder's rule for that case. Two things found
  and changed: a paused person no longer gets an empty day written (they would have had no
  suggestions on the day their pause ended), and the plan now says what the row costs in
  questions to the database.

**How it was checked.** 661 automatic tests on the code, 19 of them new (the points from people
below and above the bar and at the cap, the rating pulled toward 4, the three steps of open
time, the six places with few, exactly six and many hosts, the same order for the same person
on the same day and another one the next day). On this computer, against the local database,
after Astra's fixes: `scripts/suggestions-check.ts` (new), 87 checks: the plan's example; who
counts as a person behind a host (once, not with an ended follow, a closed or paused account,
or a block, also the viewer's own); fifteen kinds of host that must never be suggested; the
kept places and what "seen" counts; once a day, also with three requests at the same moment;
what changes during the day; marking cards as seen; what is deleted when; and the real page
(drawing writes nothing; no name or count of the people behind a suggestion).
`scripts/home-check.ts` (44), `scripts/journey-check.ts` and `scripts/accounts-check.ts` again
with the row in place: all pass (the founder's pages in the journey are skipped here, as
before).

In a browser, as a test person, at phone size: the row appearing by itself a moment after the
page; six cards with photo letter, name, "New on Connect", price and next open time; after
scrolling so that two cards were at least half on the screen, exactly those two marked as seen
in the database; the X removing a host, with a short notice, and its place staying empty; and,
by chance, hosts whose accounts a check script deleted meanwhile disappearing from the row.
Not tried: a failure of the request that makes the day (the three tries), and a tab left open
over midnight.

**An automatic security review of the pushed code** raised one point: with two made-up accounts
a person can supply two of the three people behind a host, and then learn from their own
suggestions that at least one more person follows the same two hosts (not who). Nothing in the
code was changed for it: the bar of three is the founder's decision. It is written into the plan
as an accepted risk, with two small ways to tighten it later, and into the lawyer's file.

**Tightened the same day.** Told of that point in plain words, the founder said: "we can tighten
it a bit now if it has no harm". An account now counts as one of the people behind a host only
once it is at least three days old (`SUGGEST.minAccountDays`; the rule's version is 2 from here), so accounts made for the purpose are worth nothing
at first. The cost: a new person's follows start to count three days after they joined, and in
the first three days after the app opens this part gives no points. The trick is slower, not
impossible; the bar of three is unchanged. `scripts/suggestions-check.ts` has four more checks
for it (91 in all), one of them to the millisecond. Its first run failed: a date was handed to the
database in a form it does not take inside a hand-written question, so the count could not be
asked at all; fixed before anything was merged. Astra reviewed the change ("ready with changes"):
taken, the rule's version goes from 1 to 2, the exact boundary is checked, and the documents say
"at least three days old"; Astra confirmed that nothing in the app can reset or backdate when
an account was made, and that "tightened a little, not closed" is an honest description.

**Still open.** For the founder: every number of the rule is a starting value in
`src/lib/suggestions/rules.ts`, to be adjusted when there is something to learn from; the bar
of three is the founder's to raise. With few people the row is mostly open times, ratings and
the kept places. For the lawyer (`docs/for-the-lawyer.md`, sections 4 and 7): the two EU rules
about explaining suggestions and ranking, and using follows for suggestions. Not built:
bringing a hidden suggestion back, a switch to turn personal suggestions off, and filters.

## A later change: hosts cannot set free calls (plan 40, 19 November 2026)

**What the founder decided.** Asked whether hosts could be free, and told that a host could set a
price of zero: "no. hosts must charge something, and that something should cover our expenses
with livekit." Then, with the numbers below: "we keep $5 per 15 minutes as the minimum for now,
hosts can't set free calls." This changes decision 9 of `plans/02-payments.md`.

**The numbers the founder was given** (LiveKit's own pricing page on that day; Stripe's standard
US fees as in plan 2). A 15-minute call at $5: Connect's fee about 55 cents (4.9% and 30 cents),
Stripe's card fee about 45 cents, Stripe's share of the payout about 1 cent, the video about 6 to
9 cents once LiveKit's monthly allowance is used up (the $50 plan includes 150,000 minutes and
250 GB a month; then $0.0005 a minute for each person and $0.12 a GB). About 0 to 3 cents are
left. The video figure is the builder's estimate of the data a call uses, not a measurement.
Nothing is left for the monthly costs: LiveKit's plan, hosting, and Stripe's $2 in a month in
which a host is paid (an inactive host costs nothing). Two ways to make every call cover its
video were offered, a small video charge in the fee or a higher minimum; the founder chose
neither for now.

**What was built.** The two places where a host's price is set (applying, and saving the
profile) refuse a price under $5, zero included (`hostPriceProblem` in
`src/lib/payments/pricing.ts`). The Hosting form says "at least $5" and its field takes no less.
Two sentences for customers no longer speak of "booking a free call". No change to the database.
The rules for a call without a price stay in the code: a call keeps the price it was made with,
and the check scripts use them to try calls without Stripe; no new host can reach them.

**What the reviewers found.** *Astra* (plan and code together, one round): "ready", nothing that
must be fixed. It went through every way a price is set or copied and found each closed for a
new host, found no check script that was missed, and judged it sound to leave the rules for
calls without a price in place while the live database starts empty. One point taken: the
sentence for a host at zero says more clearly what changes.

**How it was checked.** 671 automatic tests, 3 of them new (the lowest price, zero, not a whole
number of cents). On this computer, against the local database: `scripts/accounts-check.ts`, 218
checks, one of them new (a price of zero is refused, with its sentence); `scripts/journey-check.ts`,
60 checks (the founder's pages skipped here, as before); journey 17 of
`scripts/membership-check.ts` (a host with a membership cannot go to zero either). In a browser,
as the test host: the form says "at least $5" and refuses 0. Not seen in a browser: the sentence
for a host who is at zero, because no test host that can be logged in as is at zero. That
sentence was reworded after the scripts ran; they do not read it.

**Still open.** Before launch: test hosts and their requests must never be copied into the live
database. For the founder: whether a $5 call should later carry a small video charge, once real
calls show what the video costs.

## A later change: uploading a photo, part two: customers (plan 35, 19 November 2026)

**Why.** The second half of plan 35. The founder: "Customers also can upload photos yes? I
think that would be good."

**What it is.**
- **For a customer:** a new part "Your photo" on the Account page, with a file field, "Upload a
  photo" and "Remove". It is optional. The rules are part one's: checked by an outside service
  before anyone sees it, a refused picture stays refused, one photo at a time, five tries in 24
  hours, a square from the middle of at most 512 points.
- **Who sees a customer's photo:** only hosts that customer has really asked for a call (a
  request that was sent, or a member's booking whose call was made), the customer, and the
  founder. It stops for a host when either of the two blocks the other, and when the
  customer's account is closed. No browser may keep such a photo.
- **Where a host sees it:** a small circle beside the customer's name on the list of requests,
  on the "Available now" page, and on the page of one request or booking. The first letter of
  the name when the customer has no photo.
- **One photo for each account.** A host's photo is on the Hosting page as before, and the
  Account page of a host points there. A host who asks another host for a call is shown there
  with their host photo; the Hosting page says so. A customer who becomes a host keeps their
  photo, and it is shown to everyone once their page is open to everyone.
- **For the founder:** the list of photos on the page for people now has everyone's, with "(not
  a host)" beside a customer. "Remove", "Remove and report" and "I have made the report" work
  for a customer's photo as for a host's. A report made from a call or a request keeps the id
  of the photo the reported person had.

**The founder asked, while it was being built,** whether hosts a customer follows see the photo
too. They do not: hosts never see who follows them (plan 30), so there is no place for it, and
following is a light step that should not show a person's face to anyone. The founder was told
so and that showing hosts their followers would be a feature of its own.

**What was built.**
- **`hasAskedHost` in `src/lib/people/contacts.ts`:** the rule a host's notes already went by
  (plan 32), now under a name of its own and used for photos too. **Made stricter for both:** a
  member's booking counts only once its call exists. Such a booking is written down before the
  month's payment has gone through, and the host cannot see it until then.
- **`src/lib/profiles/photo.ts`:** an upload no longer needs a host profile (a photo from a
  network still does). `photoFor` hands a photo that is not open to everyone to its owner, the
  founder, and a host the owner has asked. `photosForHost` gives a host's pages the ids of the
  photos that host is handed, and of no others. `photosForAdmin` can list everyone's.
- **`src/app/photo/route.ts`:** sends a person without a host profile back to the Account
  page. Which page is decided from the login.
- **The pages:** the Account page and its "Remove"; the requests list, "Available now" (its
  list gains `photoId`) and the booking page; the Hosting page's one new sentence; the
  founder's pages for people and for reports; the privacy page.
- **No change to the database.**

**What the reviewers found.**
- *Astra, on the code:* "ready with changes". One point had to change: the page of one booking
  asked for the customer's photo id without asking the rule, so a host the customer had
  blocked, or a host in a founder's test call, could have seen whether the customer has a
  photo and when they change it. All three host pages now go through `photosForHost`. Also
  taken: the Account page and the privacy page said "nobody else" sees a customer's photo,
  which left out Connect's own staff; they now say so. And two checks were made real: what the
  "Available now" page asks for is now read through the running app, and a customer's report
  of a host is checked against a host who has a photo. Not taken: logging in as the founder
  through the running app to fetch a photo; the script already reads that the photo's address
  counts a founder only with the second login step.

- *CodeRabbit did not review this one either.* It answered "review rate limited", with the next
  review 56 minutes away, and the founder's rule for that case is not to wait. The builder read
  the whole change once more, line by line, and changed one name in the upload's address.

**Tried for real (19 November 2026),** on this computer, in the built-in browser on a test
server of its own, with OpenAI's real check:
- As the local test customer: "Your photo" on the Account page, a real photograph uploaded
  through the form, passed by the check in about a second, kept as a square of 512 points, and
  the customer was sent back with "Your photo passed the check and is saved. Hosts you ask for
  a call see it beside your name."
- Not logged in, the photo's address answered "not found". Logged in as its owner it answered
  with the picture and "do not keep".
- As the local test host, whom that customer had asked before: the page of that request showed
  the customer's photo beside "Request from Cory Customer", also phone-sized (375 points wide,
  nothing wider than the screen), and the photo's address answered the host with "do not keep".
- The Account page of the host said "Your photo is on your Hosting page", and the Hosting page
  carried the new sentence.
- The test customer's photo and try were removed afterwards.

Not seen for real: the list of requests and "Available now" with a waiting request (the script
reads both through the running app), a block, and the founder's page with a customer's photo.

**How it was checked:** 650 automatic tests on the code; a new journey of 29 checks in
`scripts/photo-check.ts` on who is and is not handed a customer's photo, and 10 more through
the running app (293 in all); `scripts/ratings-check.ts` and `scripts/member-calls-check.ts`
passing with the stricter rule for notes; `scripts/verified-check.ts` with the new field; all
23 check scripts once more, taking turns with another session on the shared test database.
One check of `scripts/project-check.ts` fails on main since the home page (pull request 61)
and has nothing to do with photos; the session that built the home page corrected it in pull
request 66.

**Said plainly.** A customer's photo proves nothing about who they are; "ID confirmed" stays
the only sign of that. Nothing compares an uploaded face with anyone. The child-safety tool is
still not set up. A host who was asked can keep seeing the photo until the customer removes
it, blocks the host, or closes the account.

**Still open.** The founder's choices in plan 35, above all "one photo for each account" and
"no mark for where a photo came from". The lawyer: the privacy page's new words, and keeping
customers' photos at all. Before the child-safety tool is switched on, every photo has to be
brought under it. Left out on purpose: the photo on the home page's list of calls, the
contacts page, the list of members, the call screen and in emails; the host's photo on the
customer's own pages.

## A correction after the home page: one check of the project script (19 November 2026)

`scripts/project-check.ts` keeps a list of the pages that may use the code of projects, posts and
pictures, and fails when any other page does. The home page (plan 36) shows the first picture of
a diary post and so uses `picturesOf`; the list did not name it, and that one check failed on
`main` from pull request 61 on. The builder had run the scripts that read the home page, not this
one; the session building photo uploads found it in its own full round and said so.

Corrected: the home page is on the list of the reader's pages, with the reason, and a new check
beside it: the home page takes exactly one thing from that code, the reader's question about
pictures, and never asks it as the host. The page itself did not change. Checked: journey 18 of
`scripts/project-check.ts`, all pass; the other journeys of that script passed in the other
session's round. Learned: after a page starts to use code of another feature, run that feature's
own check script too, not only the scripts that open the page.

CodeRabbit reviewed the correction and made two points about the new check, both taken: it now
reads every import from that code whichever quotes it is written with, and it refuses the word
`forHost` anywhere on the home page instead of trying to read the call. Journey 18 passes again.

## A later change: suggested hosts, fewer at once, rotating, and no ceiling (plan 41, 19 November 2026)

**What the founder asked for.** After seeing how the row works: ten people behind a host should
come before three; "maybe not too many suggestions, this way the home page is not noisy and
overwhelming"; and "we periodically rotate the suggestions", because a customer who has seen a
suggestion probably does not want to see it again, unless they opened it. Told that the points
stopped at seven people: "why? why even a ceiling". About interest: "this happens each time if
someone shows interest". Then: "Yes, build them".

**What was decided** (`plans/41-suggestions-fewer-and-rotating.md`). The founder's: fewer at
once, resting what was seen, interest brings a host back every time, no ceiling. The builder's
numbers: three shown and "Show more" for the other three; a host rests when the person saw the
card on two different days without opening it, for as long as those days are no more than
fourteen back; nine points at three people and six more for each doubling.

**What was built.** The row shows places 1 to 3 and keeps 4 to 6 in a closed "Show 3 more"; a
card in the closed part is not counted as seen. Pressing a host's name on a card is written on
that card's line (`suggestion_shows.opened_at`, database change 0046). When a day's suggestions
are made, the person's own lines of the last two weeks say who rests; resting hosts are left out
and fill the row only when fewer than three fresh hosts fit. `peoplePoints` has no ceiling. The
rule's version is 3. The explanation under the row has two more sentences.

**A correction to what the founder was told.** The builder had said that a host with a hundred
people behind them "cannot bury" a host who is available now. Too strong: a hundred people are
worth about 39 points, "available now" 20. True is: being available now is worth as much as ten
times the people, and two of the six places are kept for hosts shown less. The founder was told.

**What the reviewers found.** *Astra* (plan and code together), "ready with changes", six
points, all taken. An opening was counted on the day of the card and not on the day of the
press, so an older card pressed later did not answer the sightings in between: the day of the
press counts now. When resting hosts filled a row, the third could be the one seen the least
instead of the one with the most points: fillers are the most points first now. A press of the
right mouse button counted as an opening: no longer. Checks that proved less than their labels;
the limits of the look-ups and softer words in the plan; and rounding that made 894 and 895
people worth the same. Astra found the day arithmetic sound and nothing that lets one person
learn about another. Its first run was cut short because the builder switched the working folder
to another branch to resolve a merge conflict; it was run again from the start.

**How it was checked.** 681 automatic tests, 13 of them new or changed for this (the points at
3, 6, 12, 24 people and that they always grow; resting after two sightings, not from cards that
never came into view, free again after an opening every time, the fourteen days to the day, an
older card pressed later; fillers by points). On this computer, against the local database and
the running app, after Astra's fixes and after merging `main`: `scripts/suggestions-check.ts`,
110 checks, 23 of them new (resting, interest on successive days, the two weeks, a thin row
filled, a row of only resting hosts, a late press, openings and what made-up arguments can do,
"Show more" closed with three cards behind it); `scripts/home-check.ts` (44); journey 18 of
`scripts/project-check.ts`. In a browser at phone size, before Astra's fixes: three cards and
"Show 3 more"; with it closed, only the first three cards marked as seen; after opening it, the
other three marked too; pressing a host's name opened the page and was written on that card.
Not tried in a browser after the fixes: the middle and right mouse buttons, and a press on a
card of an older day (both are covered by the script or by reading the code, not by hand).

**Still open.** For the founder: the numbers are starting values. Without a ceiling, made-up
accounts can push a host further than before (seventy accounts about 36 points, where the
ceiling was 20); the bar of three and the three-day rule slow it. For the lawyer: openings are
now recorded (`docs/for-the-lawyer.md`, section 4).

## A later change: the home page, as a host sees it (plan 38, 19 and 20 November 2026)

**What the founder asked for.** "the host's home page would see all her upcoming schedules and
customers' information yes? what's the best homepage for hosts in your opinion? also see what
astra thinks". Until now the answer was no: a host saw her calls with the customer's name and
nothing else about them, and answered requests on another page. Later: "I think hosts should
have different home pages than the customers don't you think?", and then: "of course after a
host logs in, she should see something different, the host's home page, not the customer's home
page. but my question is that since a host can also be a customer, so the home page should
probably have a combination of both?"

**What was decided** (`plans/38-host-home-page.md`). The plan went through three shapes: the
details on the shared home page; a page of the host's own with its own address; and, after the
founder's last words, one home page on which a host sees more. The founder's: a host sees
something different, and a combination of both. The builder's: which details (the customer's
photo, what they wrote when asking, "ID confirmed", "Your member", the calls before, her own
note); the note folded wherever it is in a list, also in the list of requests, where plan 32
showed it open; no star rating beside a booked call (Astra's point); the requests answered on the
home page; a line of shortcuts; nothing at all across a block or for a closed account.

**What was built.** No change to the database.
- `src/lib/home/customer-details.ts`: for the calls a person hosts, and for no others, what she
  is shown about the customer. Nothing for a test call, nothing across a block or for a closed
  account. It is asked on the server with the logged-in person as the host; a call the person is
  the customer of never gets details, whatever its row looks like.
- `src/lib/people/contacts.ts`: the rule for "a call that counts" is written once (`talked`) and
  used by "People you have talked to" and by the new count (`talkedBefore`). The check behind a
  note and a customer's photo answers for several people in three questions (`haveAskedHost`);
  the single check is that same code. `openAndUnblocked` says whose account is open and
  unblocked. `photosForHost` and `hostNotesAbout` use them, so the requests page and "Available
  now" ask less than before.
- `src/components/customer-details.tsx`, and a row of `src/components/calls-by-day.tsx` that can
  carry the details; the card of the next call shows them too. `AboutCustomer` can be drawn
  folded. `LocalTime` can show a day without a time.
- `src/app/host/requests/request-list.tsx`: the list of requests, moved out of the requests page
  and used by it and by the home page (the first five times asked for). Accept and Decline come
  back to the page they were pressed on (`src/app/bookings/[id]/back-to.ts`, a fixed list of
  three pages).
- `src/app/page.tsx`: the shortcuts (Available now, Your calendar, Earnings, Settings, her
  page), for anyone with an approved profile, a hosted call that is not over, or a request
  waiting.
- Left out, on purpose: a page of the host's own; landing somewhere else after logging in; the
  sums of her earnings on the home page (too many questions for a page that refreshes every
  minute; the shortcut leads to them).

**What the reviewers found.**
- *Astra, before any plan,* asked the founder's question without the builder's view: no page
  gives a host her calls with anything useful about the customer; start on the page people land
  on; show the calls before; keep the rating for the moment of deciding; never the email or the
  ID name. All taken.
- *Astra, on the plan (two rounds, the first two shapes).* "Ready with changes" both times.
  Taken: the label "You host this call" must never decide who gets details; a block or a closed
  account does not always cancel the call, so say what is shown then; an exact meaning for "Your
  member" (a month held or running); do not promise a number of questions the note's check
  cannot keep; no words for calls right now and member calls; an approved profile is not the
  same as having hosting to do; the sums of the earnings are not cheap. The third shape was not
  sent as a plan: it is the first shape with these points worked in.
- *Astra, on the code (two rounds).* "Ready with changes", four points. Taken: a request that
  was still waiting from a closed account or across a block showed the rating, "ID confirmed"
  and the customer's words, so the list now shows nothing about such a customer but the name,
  on both pages. (The second round asked whether the name should go too. It stays, as it does
  for a call across a block: the host has to know whose request she is declining. The plan said
  "time, length and price only" in one place; that was corrected.)
  Taken: the check script compared the new check for several people with the single check,
  which is now the same code; it now compares both with the old single check written out in the
  script, and covers a test call of a real customer, a customer's photo, an empty list, a
  duplicate, and an unfinished transaction. Taken in part: the script said it tested the
  minute's refresh; it tests what the first page hands to the browser, and says so; the refresh
  itself was tried by hand. Not taken as proposed: avoiding one question to the database for
  someone who hosts nothing. The page asks for the person's own host profile by its key, because
  an approved host with nothing booked must get the shortcuts too; the plan now says so plainly.

- *CodeRabbit* answered "Review limit reached" on pull request 69. By the founder's rule for
  that case, the builder did not wait and read the whole change line by line instead. One
  thing found and changed: the details of the next call, with the folded note, were on the
  page twice (in the card, and again in that call's row of the list). The row now goes without
  them.

**How it was checked.** 685 automatic tests on the code, 4 of them new (the words for the calls
before; where Accept and Decline go back to, also for a made-up page). On this computer, against
the local database, after Astra's fixes: `scripts/home-check.ts`, 86 checks, 42 of them new (part
8), run again after the builder's own review. Before those fixes, which touch none of their code: `scripts/ratings-check.ts`,
`scripts/journey-check.ts` and `scripts/photo-check.ts` (293 checks), all passing. In a browser,
on a phone-sized window, as the test host: the shortcuts; a hosted call with the customer's
words, "ID confirmed", "4 calls before, the last on Nov 17, 2026" and the folded note; a note
opened and still open after the page had refreshed itself; a request with Accept and Decline;
Accept pressed, back on the home page with "Accepted. The call is booked…", the request gone.
As the test customer: the home page as before, nothing about himself.

**What the automatic checks cannot test, and what was not tried.** How the page reads on a real
phone. A refusal on Accept, and Decline, pressed from the home page (the same code decides where
they return, and its rule has tests). The number of questions to the database is read in the
code, not counted by a check.

**A slip while checking.** The builder started `home-check` while another session's `now-check`
was running on the shared test database. `home-check` stopped early on an error of its own and
removed what it had made. If that session saw an odd failure at that time, this is the likely
cause.

**Still open.** For the founder: the details, the folded note in the list of requests, and no
rating on booked calls are the builder's choices. Next, asked for by the founder on 20 November:
a calendar on the home page that looks like a real calendar (a week across, the hours down the
side, "‹ Today ›"), with the calls she hosts, the calls she booked, and the finished calls with
what she earned. It gets a plan of its own.

## One person who is a host and a customer, and 2 minutes after every call (plan 42, 20 November 2026)

**What the founder asked.** "a person can be a host and a customer at the same time. So what
happens then?", with the idea of one shared schedule. Then: "shouldn't there be a 2 minutes gap in
between booked calls?" The builder advised 5 minutes; the founder turned that down, because the
shortest call is 5 minutes and a forced pause as long as the call "seems unreasonable". Then:
"Yes, build it".

**What was already there.** The shared schedule (module 4): one list of taken times per person,
whichever side of a call they are on, guarded by the database. Also: nobody can book, follow,
invite or support themselves; ratings are kept by role; one ID check counts for both roles.

**What was decided** (`plans/42-host-and-customer-in-one.md`). The founder's: 2 minutes after
every call, for everyone. The builder's: her own break also follows a call she booked herself,
but only for what customers can ask of her; requests to her that her own call makes impossible
end at once, and their customers read only "no longer free at that time"; her own waiting
request keeps closing her page; a list on her calendar page; one more sentence where she asks.

**What was built.** No change to the database.
- A call taken as a customer takes that person's time until 2 minutes after its end
  (`AFTER_CALL_MINUTES`, `takenUntil`): written where a request is sent, where a call right now
  is accepted, where a member books and where a call gets more time. More time leaves those 2
  minutes before the customer's next call. The checks before a card is entered say "or within 2
  minutes of it".
- The shortest break a host can choose is 2 minutes. A host stored at 1 counts as 2 for every
  new request (`offerOf`).
- `takenAsHost`: what others may ask of a host. After a call she booked herself, her break of
  today counts when it reaches past the 2 minutes. It reads her break itself.
- When a call is fixed (accepted, booked by a member, made longer), waiting requests to its
  *customer* as a host that it overlaps end as "passed over" with a reason of their own. The
  booking's page, the home page and the email choose their sentence by that reason.
- The calendar page: "Taken by your own bookings". The pages for asking: the 2 minutes, and
  "You are a host too" for a person with an approved host profile.

**What the reviewers found on the plan.** Astra, twice, "build with changes" both times; all in
the plan. The ones that mattered: two decisions contradicted each other about a request for the
minute her own call ends; her break must not be read from the offer that the card step hands
on; a host stored at 1 minute would have kept giving 1 minute to new requests; and the reason
plan 4 gave for a 1-minute least break (a room takes a minute to close) is out of date, since a
room closes at the booked end. The builder had repeated that reason to the founder twice and
corrected it.

**What Astra found in the code.** "Ready with changes", no defect in the code itself. Two
points about the checks, both taken: nothing looked at the minutes after her own call is over,
when the stored 2 minutes have passed and her longer break still runs (now checked for what she
is taken for and for her calendar list); and the call-now journey could not tell the times of
the accepted call from the ones kept while the request waited (a second request, for after the
real call, must now stay).

**What CodeRabbit found.** One point, taken: the two places that read a host's break of today
(`takenAsHost` and the calendar list) took a stored break of 1 minute as it is, where the offer
already counts it as 2. With an old test call, written before the 2 minutes, such a host could
have been offered a time 1 minute after her own call. Both now count at least 2. The body of its
review had nothing further.

**A check that failed for a reason of its own.** After that fix, one older check in
`scripts/booking-check.ts` failed twice (journey 7, "a reminder written just before they paid is
not sent"). Not this change: an email's "send from" time is the database's clock to the
microsecond, and the script read the clock in whole milliseconds straight after writing it, which
can be the earlier of the two, so the email was not picked up. The script now asks one second
ahead in the two places that do this. Run twice more: 144 of 144 both times.

**How it was checked.** 692 automatic tests after merging `main`, 7 of them new (the break after her own call, the
2 minutes not counted twice, a request for a call right now, the times offered around her own
call, more time, the break choices). On this computer against the local database:
`scripts/booking-check.ts` (144 checks; 21 new: a customer and the 2 minutes on both sides of a
call; a host with three requests waiting who books a call herself, before and after it is
fixed; her page with a break of 5 and of 15 minutes, also in the minutes after her call is
over; a break of 1 refused; a host stored at 1), `scripts/now-check.ts` (76),
`scripts/extend-check.ts` (115) and `scripts/member-calls-check.ts` (244), each with a new
journey for a request to the customer as a host. The booking and call-now scripts were run again
after Astra's points, and all four after CodeRabbit's. In a browser, as the test host who books a temporary second host: the two sentences
on the request page and on the call-now page; the list on her calendar page while her request
waited and after it was accepted, with "booked again from" five minutes after her call; her own
page offering nothing between her call and the end of her break; the passed-over request as she
sees it ("A call you booked yourself took this time.") and as its customer sees it, on the
request's page and on the home page ("no longer free at that time"); the break choices.
Tried in a browser after the merge, on the founder's word (20 November): the sentence for a host
who books as a member. As the test customer, with the demo membership of
`scripts/member-calls-check.ts --demo` and a hidden host page of his own for the moment, the
booking page said "You are a host too: nobody can book you during this call, and requests to you
for that time end." Without the host page the sentence was gone. Both were taken away again.

**A mistake during the try.** A throwaway helper for the browser try removed, by a rule that was
too wide, the booking records of five finished free test calls of 13 November between the two
test accounts in the local test database. The calls are still there; the five records cannot
be brought back. Nothing outside the local test database was touched. The founder was told.

**Still open.** For the founder: the three choices above that are the builder's. Old test calls
keep what was saved with them, so two of them may sit closer than 2 minutes. When the home page
for hosts (plan 38) is built, it should show her own bookings too.

## A later change: a calendar on the home page, part one (plan 43, 20 November 2026)

**What the founder asked for.** "so the homepage calendar shows the week's schedule (also maybe
there is a monthly view or next button for next week) where you see your calls that you booked,
the calls someone booked to call you (you as a host) and the complete calls (and how much you
earned in those calls)". Then, with a picture of a week in a calendar app: "shouldn't the
calendar looks like something like this? an actual calendar look that people are used to". And
after a picture of the plan: "each completed call square inside of the calendar shows the dollar
earned for that call". Then: "Yes, build it".

**What was decided** (`plans/43-calendar-on-the-home-page.md`). The founder's: a real week
calendar; both kinds of calls and the finished ones; the amount earned inside the block of each
finished call. The builder's: three days at a time in a narrow window; no month view; the week's
first day follows the browser's language; a switch between the calendar and a list of the same
days; two pull requests. This is the first: the grid, the arrows, tapping a call, what a
finished call earned, the list. Requests on the calendar, the total for the days in view and a
line for "now" are the second.

**What was built.** No change to the database.
- `src/lib/home/calendar.ts`: the plain rules. Which days are in view; where a call sits in a
  day in the viewer's time zone, also across midnight and in the hour that comes twice when the
  clocks go back; calls that would cover each other stand side by side; which hours are drawn;
  reading the day from the address; and the stretch of time the server loads (nine days either
  side of the day asked for, which holds every week in every time zone).
- `src/lib/home/earned.ts`: what a finished call earned its host: her share of each charge of
  that call, by the one rule for a share (`currentSplit`), after a refund. No figure while
  nothing is charged; "so far" while part of the money is not settled.
- `src/components/calls-calendar.tsx`: the calendar, laid out in the browser. Blocks are
  buttons that say in words what they are. `src/components/call-row.tsx`: the row of one call,
  moved out of the old list, which can now say "Finished", "You earned …" and lead to the
  results. The old list by day (`calls-by-day.tsx`, and `byDay`) is gone; before the page runs
  in the browser the plain list of the coming calls is shown, as before.
- `src/app/page.tsx`: reads the day from the address; loads the calls around it (never a
  cancelled one), at most 500, the nearest to that day first; works out what each finished call
  she hosted earned; hands the calendar only the words and numbers it draws. The page no longer
  loads every coming call a person has: the soonest few for the card, and the ones around the
  day in view.

**Changed after seeing it in a browser.** The hours drawn without any call are 9 in the morning
to 6 in the evening, not 8 to 8: the empty grid was taller than a phone's screen. A block is as
tall as its call is long, so the site's least size for a button (44 pixels) is set aside for the
blocks; the list has full-size rows.

**What the reviewers found.**
- *Astra, on the plan (one round):* "ready with changes". Taken: the figure earned is before the
  collection charge and can rightly differ from the earnings page, so the proof compares how one
  charge is worked out; only what is drawn is sent to the browser; a day in the address does not
  tell the server the week or the width, so it sends nine days either side; what is chosen is
  kept by its id; "calls before" beside a finished call would count that call; short calls
  close together would cover each other; two pull requests. Not taken: telling the server the
  browser's zone and width after loading; an index on calls by time.
- *Astra, on the code (two rounds; the second was written down here with part two, after the
  merge):* the second round, on the fixes, said "ready": the four fixes correct, no new bug.
  One limit it named, kept: when more than 500 calls touch the days, "nearest" is measured on
  the world's clock, so a call on the edge of the day asked for could lose to one just outside
  it. The first round said "ready with changes", seven points; no leak and no
  wrong figure found. Taken: the list left out a call that began the day before the first day
  in view; the page still loaded every coming call, so the cap of 500 did not bound what it
  sent; when more than 500 calls touch the days, the earliest were kept instead of the nearest
  to the day asked for; a call that ended while the page was loading could keep its customer's
  photo; the check for "a finished call has no details" looked only at what is drawn before the
  calendar is laid out, and now searches everything the page hands over, with a customer whose
  only call is over; "so far" is now in the block too. Taken as a correction of the plan's
  words: seven or three days are chosen by the width of the window, which the calendar's own
  width follows. Not taken: fixtures in the check script for a member's call, added time and a
  call ended with a report; the rule for the figure has its own tests, and those payments need
  several more tables to set up.

- *CodeRabbit* had reached its review limit again (the founder: "code rabbit is at its limit so
  you can do it instead, as usual"). The builder read the whole change line by line. Two small
  things changed: the words shown when more than 500 calls touch the days said "the first 500"
  although the nearest are kept now; and the clock for the blocks was made anew for every
  block, where once is enough for a week that can hold hundreds.

**How it was checked.** 708 automatic tests on the code, 27 of them new (the calendar's rules,
the figure earned) and 4 removed with the old grouping. On this computer, against the local
database: `scripts/home-check.ts`, 103 checks, 17 of them new (part 9, what the calendar is
handed, and one in part 7), and `scripts/journey-check.ts` (60), both run again after Astra's
fixes; `scripts/suggestions-check.ts` (98), before them. In a browser, as the test host,
in a wide window and at phone size, before Astra's fixes: a past week with calls that were
paid, refunded in part and in full, held, booked with another host, three calls of five minutes
side by side, and one across midnight; a coming week with hosted and booked calls; the amount in
the block; tapping a call; the arrows (the address changes, the page stays the same page);
"Today"; the list.

**What the automatic checks cannot test, and what was not tried.** How the calendar looks and
feels. After Astra's fixes the browser try was not repeated; the check scripts were. The list
with a call that began the day before, and "so far" in a block, were not seen in a browser.
The week's first day in a browser whose language starts the week on Monday. A real phone.

**Still open.** For the founder: three days on a phone, no month view, and the week's first day
are the builder's choices. The second pull request: requests on the calendar, the total, "now".

## A later change: a calendar on the home page, part two (plan 43, 20 November 2026)

**What this is.** The three things left for the second pull request of plan 43.
- **Requests on the calendar** (decision 10). A time people have asked a host for, and that she
  has not answered, is a dashed block with "1 request" or "3 requests", which leads to the
  requests page. People who asked for the same start are one block, as long as the longest of
  their calls. A block that would cover a call stands beside it.
- **The total** (decision 9), in a line over the calendar: "4 calls hosted in these days · earned
  $94.20 so far". The calls she hosted that are over, among the days in view, each once; "so
  far" while the money of any of them is not settled. Not shown when she hosted none of them.
- **A red line for "now"** in today's column (decision 11), set from the server's time at every
  refresh of the page.

**What was built.** No change to the database. `asksByTime`, `hostedTotal` and `dollars` in
`src/lib/home/calendar.ts`; `unsettled` in `src/lib/home/earned.ts`. The home page hands the
calendar, for each time asked for, its start, its end and the number of people, and nothing else
about them (who they are and what they wrote is in the list of requests above the calendar, as
before). Each finished call she hosted is also handed with what it earned as a number, and
whether its money is still open, so the browser can add up the days it shows; the server cannot,
because it does not know which days those are.

**What the reviewers found.**
- *Astra, on the code (one round):* "ready with changes", five points; nothing reaches the wrong
  person. All taken. A host whose first requests arrive before she has had any call got no
  calendar, so they could not be on it: the calendar is now also shown when a request waits.
  When more than 500 calls touch the days, the total could leave earnings out without saying
  so: it then says "from the calls shown". The three new checks would have passed with wrong
  data (a wrong number, extra fields, a figure on the wrong call): they now read the list of
  times back from the page and compare it exactly, and look at what is handed over call by
  call. The line for "now" could sit just under the grid at the last hour drawn. And the spoken
  name of a request that runs past midnight named the wrong day on its second part, which the
  builder's own review had found too.
- *Astra, a second round on the fixes:* "ready with changes". Four of the five fixes complete.
  Taken: the stronger checks still searched the page's words and could pass on wrong data, so
  they now put the page's data back together, read what the calendar is handed as what it is,
  and look at each call and each time asked for field by field. Doing that found one thing the
  looser checks had not: a coming call was handed to its customer with an empty place for
  "about the customer". It held nothing, but the place is no longer sent. Taken: the line for
  "now" could still stand a pixel under the grid in the last minute drawn.
- *CodeRabbit* was at its limit; the builder read the change line by line. One thing found, the
  spoken name above.

**How it was checked.** 725 automatic tests on the code, 10 of them new (the times asked for,
the total, money written as elsewhere, money that is not settled). On this computer, against the
local database, after Astra's fixes of both rounds: `scripts/home-check.ts`, 110 checks, seven of them new in
part 9 (a time two people asked for is handed over as exactly one block with the number 2; a
finished call with its figure, one with its money still held, and a call she booked, each with
exactly what belongs to it; a host with a request and no call yet; the person who asked is
handed an empty list and no figures). In a browser, as the test host, in a wide window: two people asking for one
time ("2 requests") and one asking for a time beside a booked call (side by side); the line
"4 calls hosted in these days · earned $94.20 so far" for a week with three paid calls and one
held; the red line at the right height in today's column.

**What the automatic checks cannot test, and what was not tried.** Pressing a dashed block was
not tried: it is a plain link to the requests page. (This entry first said the three additions
were not tried at phone size. They were, after it was written and before the merge: at 375
pixels wide, the dashed blocks beside a call, and the total for the three days in view,
"3 calls hosted in these days · earned $56.46 so far".)

**Still open.** For the founder: a month view was left out; say if you miss it.

## A small change after the calendar: a note under the plain list (20 November 2026)

**Why.** The first of Astra's two second looks at part one of the calendar lost its connection
and answered only after everything was merged. It had read an older state of the code. Of its
three points, two were already dealt with (the words "the first 500", and "nearest" being only
close to right when more than 500 calls touch the days). The third was new: before the calendar
is drawn, the page shows a plain list, and since part one that list holds only the soonest
three calls and the calls of the days around today, without saying so. It stays on the page if
a browser never runs the page's scripts.

**What was changed.** A line under that list: "These are your calls of the coming days. The
calendar, which shows every week, appears here in a moment. If it does not, scripts
(JavaScript) are switched off in your browser, and the calendar needs them." The first sentence
is left out when the list is empty. The line is gone with the list when the calendar is drawn.
The founder was asked first and said "Yes, tidy up". Words only, so it was not sent to Astra
again.

**What the reviewers found.** The builder's own reading: the line spoke of "your calls" also
when there were none. *CodeRabbit* reviewed this pull request (74), the first of the day it did
not answer with its limit: one point, taken. The line promised the calendar "once the page has
finished loading", but in a browser with scripts switched off the page finishes loading and the
calendar never comes; the line now says what it needs.

## A tip after a call (plan 44, 20 November 2026)

**What the founder asked for.** "should we have the tip feature? so after the customer's call,
if the customer rates full 5 stars, the tip button shows up with the tip amount?" Then: "Yes,
write the plan", and "after the plan, actually build this feature with the workflow". About the
fee: "customer keeps 100% tip minus stripe fees", "because we need to have this feature in
mobile", and, shown three ways to pay Stripe's card fee, "Customer pays it on top"; then
"research about it to make sure" and "do what you think is the best, if that is
customer-pays-fee-on-top, so be it." And: "tip feature and host project feature should be on a
feature flag so I can turn them on and off... I want this flag works for mobile too."

**What was decided** (`plans/44-tips.md`). The founder's, on the builder's advice: not "5 stars
only". The box is there before the customer rates and after 4 or 5 stars, and gone after 1, 2 or
3, so that a tip never gives a rating away and nobody rates lower to avoid being asked. The
founder's: the host gets the whole tip, and what the card payment costs (2.9% plus 30 cents) is
added on top for the customer ($5 costs $5.46); Connect keeps nothing. The builder's: $2, $5, $10
and another amount, from $2; one tip for each call; one box on the page (the project's box wins);
the customer types their card again; a hold for three days and then the money, as for a
contribution made once; Connect carries the extra 1.5% of a card from outside the United States;
the 25-cent collection charge stays; tips are not in the phone apps until a store has said yes.

**What the research found** (decision 18 of the plan, with its sources). Apple and Google both
ask that 100% of a money gift reach the receiver, and neither says whether a card fee may come
off first; the two cases found (Clubhouse in 2021, Insight Timer) both gave the receiver the full
amount. What Apple looks at most is what a tip is attached to: in 2024 it charged 30% on tips at
classes although all of them went to the teachers, and left tips from a teacher's profile page,
and one-to-one gifts, free. So "on top" is the proven way, and only a store's review can say yes.

**What was built.** One change to the database (`drizzle/0047_tips.sql`): a contribution may have
no project, and gets a call and a tip amount when it is a tip; the smallest amounts; at most one
tip for a call that has not ended or was paid; the founder's tips switch.
- A tip is kept in the contribution's books (kind `tip`), so the hold, the taking, letting go,
  refunds, a dispute, the host's share and "Collect earnings" are the code that exists. Its
  payment is written with fee terms of its own, so the host's share is the whole tip.
- `src/lib/contributions/tip-rules.ts`: the plain rules, with tests: what a tip costs
  (`chargeFor`), reading a typed tip, who may give one (`whyNoTip`), the sentences before paying.
  `tips.ts`: what the pages and the start read, all through one reader, so the page can never
  offer what the server refuses. `tip-start.ts`: `startTip`, in the app's one order of locks.
- Widened: one question, `takingOnFor`, in place of the projects switch wherever the money code
  asks "may anything new be done?"; `saveTipsSwitch` and the helper's own net; the project is
  read only where there is one; a tip's own words in the four emails; the founder's lists.
- Pages: the box and the tip's line on a call's results; `/tips/new`, the summary; the tip's own
  page (`/contributions/[id]`, in a tip's words); "Tips you gave" on the account page; "Tip for
  the call on ..." among a host's earnings; the tips switch and "Every tip" on the founder's
  projects page.
- Changed for contributions too, because the same code serves both: a card step whose time is
  over is ended only if the payment still waits for a card when it is locked, and not while
  Stripe's answer is unfinished; the watch says so when a card step has no outcome after a day; a
  refund form sent twice is told the amount that is really owed; "Stop contributing" refuses what
  is not monthly; the line about what is ready to collect names tips and contributions (it
  called every share without a call "expired member time").

**The switches, and the phone apps.** Tips have a switch on the founder's page, as projects have
since plan 23. Both are kept on the server, so they work for the phone apps too: the rule for the
app (it asks the server each time and never carries the answer inside the app) is in plans 44
and 39.

**What the reviewers found.**
- *Astra (gpt-6.2-astra), on the plan, two rounds:* "ready with changes" both times. It agreed
  with keeping a tip in the contribution's books. Taken from the first: the database rule alone
  lets a second tip start while the first is still being cancelled; the start must ask
  everything the box asks; the order of locks; switching off must reach an open card step and
  the helper; five more places that read contributions. From the second, after the founder's
  decision about the fee: it confirmed the sums for every tip from $2.00 to $97,099.70; the
  card step that runs out while Stripe's answer is unfinished; what switching off means for a
  card form that is already open; what a refund costs Connect before and after collecting.
- *Astra, on the code, four rounds:* "not ready" each time, with fewer and smaller points each
  round; none was money going to the wrong place on the ordinary path. Taken: the race when a
  card step runs out; unfinished and failed looks at Stripe keeping others out of the helper's
  batch; a tip accepting a card that is saved for a booking, now refused with a reason of its
  own and asked of our own lines too; the call's page claiming outcomes before they were known;
  a host's action confirming a tip that never had a hold; a refund form sent twice; and many
  ways the check script proved less than it said or could touch what it had not made. Not taken,
  and Astra agreed with the reason: the project page's actions still answer differently for a
  host's own tip that never had a hold, but only to someone who sends its payment id, which
  nothing ever shows her.
- *The other check scripts* found three lists that had to learn of the new files (which pages
  may reach the money code, which may reach the project code, how many actions the founder has).
- *CodeRabbit* had reached its review limit on this pull request (76: "Next included review
  available in 37 minutes"), so, as the founder has asked for that case, the builder read the
  whole change line by line in its place. Three small things changed: the founder's tips switch
  now reads its form strictly (anything that is not "on" counts as off, the safe side, as the
  other switches do); "Tips you gave" says when a paid tip was paid back; and one paragraph of
  the tip's page was laid out wrongly in the code.

**How it was checked.** 743 automatic tests on the code, 18 of them new (what a tip costs, for
every tip from $2.00 to $3,000.00 and the largest; reading a typed tip; who may give one; the
sentences). On this computer, against the local database and Stripe's test mode: the new
`scripts/tip-check.ts`, 139 checks, with collecting (`--payouts`): the box and every case
without it; the server refusing what the page would not offer; one tip from the box to the
host's collection ($5.46 paid, $5.00 hers, $4.75 sent after the collection charge); cancelling
and letting go; one tip for each call, also when two start at once and when a cancelled tip's
money was taken after all; the card step that runs out; a saved card refused; refunds; a block,
a pause, a closed account and a suspended page; the $1,000 rule across tips and contributions; a
dispute; ratings untouched; both switches; the founder's page. Every other check script of the
app once, before Astra's rounds on the code: 25 scripts, about 3,300 checks. After Astra's
fixes and after bringing in `main`, the real checks again: `tip-check` (139),
`contribution-check --payouts` (292), `project-check` (312), `project-journey-check --payouts`
(94), `home-check` (110), `journey-check` (63); and after the second round also
`payments-check` (77). In a browser, before Astra's last small fixes, as a demo customer with a
demo host: the box with its three amounts and totals, the summary, Stripe's own card form with
a test card, "$5.46 held, taken on ...", the tip's line on the call's page, and "Tips you
gave"; and, with the seeded test people, the project's box taking the tip box's place and an old
report keeping both away.

**What the automatic checks cannot test, and what was not tried.** A real card and a real bank;
a real payout; what Stripe really charges Connect for a tip; how customers take the added fee
and typing their card again. A tip was not tried in a narrow (phone-size) window.

**Still open, for the founder.** Stripe's word should now cover tips. For the lawyer
(`docs/for-the-lawyer.md`): the payment fee added on top (the United Kingdom, the European Union
and US debit cards have rules against adding a charge for paying by card); and that the 25-cent
collection charge can fall on a collection that holds only a tip. The builder's own choices
listed above can each be changed. A refund of a tip after its money was taken costs Connect
Stripe's fee (46 cents on $5), and all of it once the host has collected.

## A legal review, and four small faults it found (20 November 2026)

**Why.** The founder asked for the app to be read as a lawyer would, for the areas that still
need covering, and for Astra to do the same. Both reads were of the whole app, not of one
change. They agreed on the order: a company first, then who the seller is and who holds the
money, then child safety.

**What it produced.** `docs/for-the-lawyer.md` grew from eight sections to fifteen. Sections 9 to
14 are the builder's 30 points; section 15 holds the 23 that Astra added, each checked against
the code before it was written down. The file names the place in the code for each point. The
review also found that the repository is public on GitHub, with the plans and that file in it;
the founder said they will make it private later.

**Four faults that were not questions for a lawyer, and were fixed** (the founder: "Yes, fix
them"):

1. *An identity check that came back "a real person, under 18" did nothing.* The result was
   saved, but the gate looks only at the two boxes ticked at sign-up, so such a person could
   still book any host who does not ask for ID. Now `refreshIdentity` calls the new
   `pauseUnderage` (`src/lib/safety/reports.ts`): the account is paused exactly as by the
   founder's own pause (requests ended, calls that have not started cancelled at no charge,
   memberships and contributions ended, put out of a call in progress). The person is told why
   and where to write. The founder is told by email and sees the account under "Paused accounts"
   with the reason "Nobody under 18. An identity check gave an age under 18." If a call could
   not be ended, a second email says so. The founder's pause and this one share one function,
   `pause()`. Both identity pages send a paused person to the page that says why.
2. *The booking form said "only the host sees" the customer's note.* A report copies the note
   for the founder. It now says the host sees it, "and Connect only if one of you reports the
   other".
3. *The identity page said Stripe tells Connect "only" real person, 18 or older, and the name.*
   The server reads the date of birth to work out the age and does not keep it. The page now
   says so.
4. *The tick box for a monthly contribution promised "three days later each time".* A bank can
   shorten a hold. The box and the email that repeats it now add "or sooner if my bank shortens
   the hold"; two summaries say "normally". The wording's version is now `2026-11-20`.

**Four more, from Astra's review of those fixes** (the founder: "fix the four still open before
launch too"):

5. *The result of the check and the pause are written in one database step*
   (`saveIdentityResult` in `src/lib/safety/identity.ts`, handed to `pauseUnderage`). Both are
   there or neither. One check pauses at most once, so a pause the founder lifted is never made
   again by the same check, and a slower look at Stripe never writes over a final answer.
6. *A pause or a closure that was interrupted finishes by itself.* The account is marked first
   and its requests and calls are ended after; a server that stopped in between left them
   there. About once a minute the helper now looks for a paused or closed account that still has
   a waiting request or a call ahead, and ends them with the same step
   (`finishPausesAndClosures` in `src/lib/profiles/closing.ts`). It leaves alone an account
   paused or closed in the last two minutes, whose own step may still be at work. This covers
   the founder's pause and closing an account too, where the gap had always been.
7. *No pass for a call after a pause.* The join step read "paused" before it took its lock, so a
   join under way at the very moment of a pause could still get a pass. It now reads the person
   again inside the step, holding their line (`src/app/api/calls/[id]/token/route.ts`). Either
   the pass comes first and the pause that follows makes it stop working, or the pause comes
   first and no pass is handed out. This too covers every pause and closure.
8. *The email that confirms a monthly contribution quotes the box the person ticked*, word for
   word, in the wording of their own agreement (`BOXES` in `src/lib/contributions/wording.ts`
   keeps every version). Before, it retold today's wording in other words.

**The builder's own choices** (each can be changed):
- *A pause, not a closed account.* An ID can be misread, and a pause can be lifted by the
  founder. **The founder's decision, not only the builder's:** asked on 20 November 2026 whether
  such an account should be closed for good instead, the founder said "Keep the pause" (and,
  just before: "no one under 18 is allowed in principle"). Whether a pause is enough in law is
  still a question in the lawyer file.
- *Not written in the admins' record.* That record needs an admin, and no admin did this. The
  check's own line (verified, not an adult, when) is the record.
- *An admin's own account is not paused by it* (as with the founder's pause); it is logged, and
  the result is still written.
- *A closed account is paused too*, so that opening it again does not give back the use of the
  app (Astra's point).
- *An account paused already for another reason keeps that pause and its reason*; the founder
  is told about the result, so the pause is not lifted without knowing it.
- *Two minutes* before the helper touches what a pause or closure left, and *about once a
  minute* for its look.

**What the reviewers found, round one.** *Astra* (GPT 6.2 Astra, effort high, read-only)
reviewed the first commit. It found the founder's own pause unchanged for every caller, and no
way to pause the wrong person. Taken at once: a closed account is paused too; the two identity
pages read the pause after the look at Stripe and give it first place; "we use the date of
birth once" promised an exact count and became "only to check whether you are 18 or older"; the
founder's email no longer says the calls "are cancelled" before that has happened; three
sentences of the lawyer file that said more than the code does. Four more were first left for
later and then built at the founder's word: points 5 to 8 above. One was not taken: *people
already recorded as under 18 are not paused afterwards.* The app has no real users; the only
such lines are made by the check scripts, so before real users there is nothing to bring in.

**What the reviewers found, round two.** Astra reviewed the second commit (points 5 to 8). It
found the one-step write sound: a competing look at Stripe loses cleanly, a later failure takes
back both writes, and the lock on the person's line does order a pass against a pause. Taken:
- *The helper could have ended a call that should be free of charge too late.* A call that was
  still ahead when the account was marked, but reached its start before the helper came by, was
  only "a call under way": the paused person put out, the other person waiting, and waiting can
  cost money. Such a call is now cancelled at no charge as of the moment the account was marked.
- *A pass made in the same second as the removal kept working.* The video service cancels a pass
  whose starting second lies before the given moment, and the app gave it the current second.
  It now gives the next one (`passCutoff` in `src/lib/video/livekit.ts`), for every removal.
- *The helper reads the account again just before it acts*, so a pause lifted a moment ago is
  respected; and its check in the script looks only at the script's own person, not at every
  account of the shared test database.
- *Two endings of the same call at once* (the founder's step and the helper) no longer count as
  "a call could not be ended": the one that lost looks again and sees it is cancelled.
- *The join step reads other calls with its own connection* instead of asking for a second one
  while it holds its locks.
- *A closed account that is paused for its age gets no email* saying it "can still log in".
- The checks: the result and the pause are now tried with a step that fails halfway; the test
  admin's line is removed whatever happens; the check of the join step says it reads the code.
  Three sentences of the lawyer file corrected.
Not taken: *two accounts that each have a waiting request with the other, both being cleaned
up in the same instant*, can make the database stop one of the two steps. It was there before
(the founder's pause and closing), the helper works through accounts one at a time, and what
was stopped is tried again a minute later. And one check Astra called optional (sending an old
agreement through the email in the script; the automatic test covers the old sentence).
The helper's re-read is not a lock: between it and the ending there are a few thousandths of a
second in which a lifted pause could still lose a request made in that same instant.

**What the reviewers found, round three.** Astra looked once more, at the third commit, and
found one fault in it. *A call cancelled after the fact could have been a call that was really
held.* A room opens five minutes before a call's start, so both people can be in it before the
start; if the account was marked then, and the server stopped before putting the person out,
the helper would have cancelled the call at no charge and the host would have lost the time.
The helper now cancels after the fact only a call whose room was **not yet open** when the
account was marked; any other call that has started keeps its record of who was there, and that
record decides the money. Also taken: when a started call cannot be cancelled for a reason
other than being a member's call, the person is put out and the call is still counted as "not
ended", so the founder hears of it. Astra found the new cut-off for passes sound for ordinary
joins, reconnects and connection tests. Not taken: *a call whose whole time has passed before
the helper comes by* (the server down for longer than the call) is settled by the usual rule,
which can charge a customer for the host's waiting. The founder can give that money back; a
rule of its own for it would reach into how every call is settled. *CodeRabbit* answered with
its review limit, as on other pull requests of this day, so the builder read the whole change
line by line in its place and found nothing further.

**How it was checked.** 746 automatic tests on the code, 3 of them new (the tick box of every
version of the wording). On this computer, against the local database and Stripe's test mode,
all on the final code unless said: `scripts/safety-check.ts`, 75 checks, 15 of them new (an
under-18 result pauses and says why; the result is written with the pause, and neither is
there when the step fails halfway; the call ahead is cancelled at no charge; the person and the
founder are told once; one check never pauses twice, also after the founder lifted the pause;
an account paused already keeps its reason; an admin's and a closed account; the helper leaves
a fresh pause alone, finishes an interrupted one, cancels at no charge a call that reached its
start meanwhile but not one whose room was open already, and leaves a lifted pause's calls
alone); `contribution-check --payouts`, 292;
`project-journey-check --payouts`, 94; `journey-check`, 63, which joins real calls through the
changed join step (these three ran before the last small change to the helper, which they do
not use). `membership-check`, 466, ran on the first commit only (it uses the founder's
pause, whose behaviour did not change after that). In a browser, as the test customer: the
booking form shows the new sentence about the note, and the identity page opens.

**What the automatic checks cannot test, and what was not tried.** A real answer of "under 18"
from Stripe: Stripe's test mode gives no such answer on request, so the step the app takes on
it is called directly in the check. The new sentence on the identity page was not seen in a
browser (the test customer has passed the check, and the page then shows "Done"). Two people
joining and being paused in the same instant, and a pass made in the same second as a removal,
cannot be made to happen on purpose; the code for them was read by Astra, not run. The helper
itself (`worker/closer.ts`) was not run beside the check scripts, which share one database; its
new step was called from the check.

**Still open, for the founder.** The repository is public; the founder will make it private.
Everything in `docs/for-the-lawyer.md`, sections 9 to 15, is a question for a lawyer; the first
three are a company, who the seller is, and the report of child abuse to the authorities, which
is still made by hand. The founder then asked for the agreements themselves to be drafted
(terms, host agreement, privacy and the rest); that is a change of its own, in `docs/legal/`.

## The legal agreements, as drafts (20 November 2026)

**Why.** After the legal review above, the founder said what they had meant by it: "what legal
agreements we should write for customers and hosts to accept... You will write the legal
agreement. I know that you are not a lawyer, this is just for me to see what's the best you can
come up with." And: "have astra do the same."

**What was written.** `docs/legal/`, eight texts and a map. Nothing in the app changed: the
pages `/terms`, `/privacy` and `/rules` still show their placeholders, and nothing here is in
force.
- `README.md`: which documents there are, who accepts each and how, the blanks to fill in, the
  founder's decisions, where the app would have to change (14 points), and how Astra's drafts
  differ.
- `terms-of-service.md` for everyone; `payment-terms.md` (holds, charges, cancelling, refunds,
  memberships, contributions, tips); `community-rules.md` (today's nine rules, completed to
  twelve); `host-agreement.md` for hosts only; `privacy-policy.md`; `copyright-policy.md`
  (copyright, other complaints about content, requests from authorities);
  `identity-check-notice.md` (the notice and consent for comparing a face with an ID).
- `astra-drafts.md`: Astra's own full set, unedited, written from the same code without seeing
  the builder's.

**The founder's decisions.**
- *One set of terms for everyone, and one more agreement for hosts.* The founder asked what is
  best when a person is both; this was the builder's answer.
- *"Include the big boy clause and basically make it maximum protection for us."* The clause
  (each person decides for themselves, relies on nothing Connect said, and accepts the risk) is
  in the Terms (16.4), the Host Agreement (18.5) and the contributions section of the Payment
  Terms. Where Astra's drafts were more generous to users, the stricter version was kept.
- *Acceptance is implicit, "like how we did it for electionssimplified.com"*: one sentence
  beside the "Create an account" button, naming and linking each document, no tick box, the
  version saved, and no single clause called out beside the button.

**The builder's own choices** (each can be changed; the README lists them): the host sells the
call and Connect takes the payment as the host's agent (Astra chose the same); three things stay
tick boxes (18 or older, the Host Agreement, every payment that repeats); arbitration with a
30-day opt-out; a cap of US $100 or the fees of 12 months; a booked call treated as a leisure
service with a set date, outside the 14-day rule of the United Kingdom and Europe; the periods
proposed for keeping records.

**How the two drafts were put together.** Both were written separately and then compared. They
agree on the frame. Taken from Astra: a wider ban on recording; the court option for claims of
sexual assault or harassment; a way to court for a claim that waits too long in a mass
arbitration; "not a bank"; no pressure on customers to add time or to tip; what data a host can
get; a written statement before money is taken back from a host; the identity notice; and three
corrections of fact about charges. Nine points where Astra is more generous to users are set
side by side in the README, section 8, for the founder to choose.

**How it was checked.** Every rule about money, time and data was taken from the code or from
what the app's pages tell customers today. Three statements describe the app as it would have
to be (thirty days' notice of new terms, closing your own account, hosts saying whether they
host as a business); the README names them. The law was written from the builder's and Astra's
knowledge and was not looked up again: the names of laws, the 48-hour rule for intimate
pictures, the 14-day rule and its exception, and the notice periods need a lawyer. No code
changed, so no check script was run.

**Still open, for the founder.** A company, without which "claims against the company only"
protects nobody; a lawyer's reading of every document; the blanks; the nine choices; and the
14 changes to the app, none of which is built.

## The phone apps, part 01: the door for the app (plan 45, 20 November 2026)

**What this is.** Nothing a person can see. Until now almost everything the server does could
only be asked for by the website's own pages. This part gives the phone app its own, small set
of addresses on the server (they all start with `/api/app/`), and one gate that every one of
them goes through. Every later part of the phone apps stands on it.

**What was built.**
- *The gate* (`src/lib/app-door/`). In this order: the request must come the app's way (the
  app's own header, and none of a browser's marks); this copy of the app must not be older than
  the oldest the founder still allows; and the person must be someone this address is for
  (anyone; signed in with a confirmed email; also done with "18 and terms"; also not paused).
  Each refusal has a fixed code and a sentence the app shows.
- *The sign-in travels in a header of the app's own,* and an address for the app never reads a
  browser's cookie. A page on Connect's own site cannot read the login cookie, so it has nothing
  to put there.
- *The opening address* (`GET /api/app/start`): must this copy update, what is switched on for
  the apps, and who is signed in.
- *Four switches for the apps* on the founder's page ("The phone apps"): memberships (on, use
  only, off), tips, "available now", and the oldest version still allowed. Tips reach the
  apps only when the website's own tip switch (plan 44) and the apps' tip switch are both on;
  the apps' one is born off, and stays off until a store has said yes. The app is told afresh
  each time it opens, so either switch works without a new version of the app.
- *Signing in from an app* through the login tool, without taking its kit on the server: the
  app's name is accepted as where a request comes from, and the links in emails can only lead
  to the website.
- *Thirty days from last use holds on a phone:* the app's addresses read the sign-in without
  extending it; only the phone's own request to the login tool extends it.

**What the building changed.** Listed in the plan (`plans/45-phone-apps/01-the-door.md`). Two
of them change the website too, for the better: a closed account's sign-in is answered exactly
like a wrong password, and which addresses count as "the website" for an emailed link is
stricter.

**What the reviewers found.**
- *Astra, on the plan (two rounds):* the first draft made signing up impossible (the "18 and
  terms" step sat behind the gate it opens) and credited the protection to the wrong thing.
- *Astra, on the code (three rounds):* a page on Connect's own site could have added the app's
  header (hence the sign-in in a header of its own); paths that the login tool tidies into
  another site; a closed account told apart by its answer; the check script could have run
  against the wrong database. All taken.

**How it was checked.** On `main` with the tips merged: 775 automatic tests. `scripts/app-door-check.ts`, 95 checks at the end
of this part (119 with part 03's), against a database made for checking only (it refuses any
other). The database change (`0048_app_switches`, four columns on the row of switches) was applied with
every earlier one to an empty database. The website's own `accounts-check` passes unchanged
there (218 checks); `safety-check` and `journey-check` passed before the tips were merged in.
The founder's form for the switches was tried by hand in a browser.

**What the automatic checks cannot test.** A real phone. A real store build talking to a real
server address.

## Two sentences the agreements need (20 November 2026)

**Why.** The founder asked for the changes that let the drafted agreements go live
(`docs/legal/README.md`, section 7), and said small ones need no plan of their own. These two
are words only.

**What was changed.**
- *The 14-day sentence* (change 9). The tick box a customer ticks when saving a card for a call
  ends with: "Where a 14-day right to cancel applies to me (in the United Kingdom and Europe): I
  ask for this call to take place as booked, also within those 14 days, and I understand that
  the right ends once the call has taken place." It is said to everyone, so the app does not
  have to ask where a person lives. The wording's version is now `2026-11-c`; the card is
  handled exactly as under `2026-11-b`. The sentences before joining a membership say the same
  for a new membership.
- *The renewal sentence* (change 13). Before joining a membership the first sentence now ends
  "It renews by itself every month until you cancel", and the tick box ends "It renews every
  month until I cancel." The wording's version is now `2026-11-20`.

**How it was checked.** 746 automatic tests, type check and lint. Words and two version names
only, so it was not sent to Astra, and no check script was run for it; the next change that
touches these pages runs them.

**Still open.** The other changes of that list follow in plan 46.

## The phone apps, part 02: the app's frame (plan 45, 20 November 2026)

**What this is.** The empty app. It opens on the Android test phone, looks like Connect, has its
four places at the bottom (Home, Search, Calls, Account), and talks to the server through part
01's door. It is also where the biggest unknown was settled first: the four kits the app stands
on (LiveKit for video, Stripe for paying, better-auth for signing in, the phone's secure store)
work together in today's versions, in the everyday test build and in a build made the way a
store build is made.

**What was built.** A new folder `mobile/`, a project of its own inside the repository (React
Native with Expo 58): its own libraries, its own checks, and a second job on GitHub that runs
them for every pull request. The website does not depend on it.
- *One way of asking the server* (`mobile/src/lib/api.ts`): it adds the app's name and version
  and the sign-in, and sends them to Connect's own server only, to an address of the door, over
  a locked connection, and never on to wherever a redirect points.
- *Opening:* "Opening Connect…", then the app; or "Cannot reach Connect" with "Try again"; or
  "This version is too old" with no way on. Coming back to the app with no connection keeps the
  screen the person was on.
- *The look* (`mobile/src/ui/`): the website's warm colours and shapes, in light and dark,
  growing with the phone's text size.
- *Two test screens,* only in a test build. `mobile/README.md` says how to start the test phone
  and how to try a store-style build.

**What the building changed.** Nine things, listed in the plan. The ones that matter most: a
store build of the Android app stopped twice on a part of Stripe's kit that Connect does not
use, and a small piece of build code deals with that; the sign-in cannot follow a redirect;
outside a test build the app sends nothing over a connection that is not locked.

**What the reviewers found.**
- *Astra, on the code (first round):* "not ready", nine points, all taken (a redirect could
  have carried the sign-in elsewhere; any answer at all opened the app; plain `http` in every
  build; two pages of the tools outside the app's frame).
- *Astra, second round:* "ready with changes", four points, all taken (the test build copied
  every request to the developer's computer; "too old" must be understood even in an answer
  this copy cannot otherwise read).

**How it was checked.** The app's own type check, lint and tests; Expo's health check 18 of 18.
On the Android test phone, with pictures: opening, the server's answer, a restart, the five
kits alive, dark mode, large text, "cannot reach Connect" and "Try again", the too-old screen.
A store-style build with the test screens (opens, reaches the server, all kits pass), and one
without (no test screens; with a plain address in its settings it sends nothing).

**What cannot be tried here.** The iPhone build (this Mac's Xcode is too old). A real phone.

**Left for part 20:** two small things seen on the test phone, noted in that part's plan.

## The phone apps, part 03: signing up and signing in (plan 45, 20 November 2026)

**What this is.** A person installs the app and gets to the home page: by signing in to the
account they already have, or by making one. It is the same account as on the website.

**What was built.**
- *The screens:* first opening ("Sign in", "Create account"); create account; "Check your
  email" (remembered on the phone, so it is still there after the app was closed); sign in;
  the two-step code or a backup code, for anyone who has it; forgot password; "18 or older and
  terms" with the time zone; sign out on the Account page. A paused account is told why inside
  the app. A closed account gets the ordinary "did not match" sentence.
- *The "18 and terms" step for the app* (`/api/app/welcome`), on one function shared with the
  website's form (`src/lib/welcome.ts`), which now also refuses to write for an account closed
  in that very moment.
- *The sign-in client* (`mobile/src/lib/auth.ts`): the login tool's own kit for phones, asked
  as carefully as the door (only Connect's server, no redirect, a time limit, one request at a
  time). The phone keeps the sign-in and nothing else.

**What the building changed.** Twelve things, listed in the plan. Among them: the phone's own
time zone is offered if the server accepts it, with a search otherwise; signing out shows the
first screens at once, with or without a connection.

**What the reviewers found.** Astra looked at the code five times. Its points were all about
what happens at bad moments: signing out with no connection; a renewal answered late putting an
old sign-in back; the phone's secure store failing or being unreadable (as after restoring a
phone from a backup), which could have locked a person out; a sign-out shown as done before the
phone had done its part. All taken. The fifth look said "ready with changes"; one point lies
inside a library and is noted in part 20's plan.

**How it was checked.** 778 automatic tests on the website, 41 on the app. `app-door-check`,
119 checks, 24 of them new. The website's `accounts-check` passes unchanged. On the Android
test phone, with pictures: a new account from first opening to Home; the app closed and opened
again at "Check your email"; a wrong password; an unconfirmed account; "Send it again"; forgot
password to a new sign-in; an admin's two-step code, a wrong code and a backup code; sign out
(the server's session is gone), also with no connection, also with the app closed a second
later; a paused account; a closed account; the sign-in renewed on opening (a session made to
look two days old went from 20 days left to 30); the too-old screen.

**What cannot be tried here.** A real email arriving on a real phone. The pages of the website
opened from the app (the test phone's browser asks to agree to Google's terms first; that was
not done). The iPhone.

## The phone apps, part 04: the home page (plan 45, 20 November 2026)

**What this is.** The first screen after signing in: the website's home page on a phone. The
next call with its countdown, what is waiting for the person, their calendar, their own
requests, the hosts they follow, and suggested hosts. One page for everyone; a host sees more
on it. No diary, no project, no tip.

**What was built.**
- *One gathering for both.* What the home page is made of is now put together in
  `src/lib/home/gather.ts`, and the website's page and the app's address both call it. The
  website's page is unchanged for everyone who looks at it (its own check, 110 points, passes
  untouched). The app never asks for the diary, and then nothing of one is read.
- *The app's answer* (`GET /api/app/home`), built field by field: no customer's email, no
  account's number, nothing about a customer except for the host of that call while it is not
  over.
- *Suggested hosts* in four small steps (make, seen, opened, hide), and *photos* through an
  address of the door that asks the website's own "may this person see this photo?" each time.
- *The screen:* a live countdown that follows the server's clock and never decides by itself
  that a room is open; a three-day calendar laid out by the website's own rules in the phone's
  time zone; pull down to refresh.

**What the building changed.** Nine things, listed in the plan. Rows do not lead anywhere yet:
each later part wires in the screen it builds.

**What the reviewers found.** Astra looked at the code four times. Most serious: a host who has
to accept the terms again was still handed a customer's photo; a photo kept for one person
could be shown to the next person on the same phone, and stayed on a screen after its owner
hid her page; when the server refused, the old home page stayed on the screen; the calendar
said "No calls in these days" of days it had not loaded yet. All taken. The fourth look said
"ready with changes".

**How it was checked.** 778 tests on the website, 53 on the app (a call across midnight, phones
in other time zones). `scripts/app-home-check.ts`, 75 checks: the nine rules the home page's
builders left for a phone version, each by name. `home-check` and `suggestions-check` pass
unchanged. On the Android test phone, with pictures, as a host and as a customer.

**What cannot be tried here.** The iPhone (one measure, where the page ends above the bar at
the bottom, is to be looked at on a real iPhone in part 20).

## The phone apps, part 05: search, a host's page, following (plan 45, 20 November 2026)

**What this is.** A customer finds a host and reads her page: photo, name, what she says about
herself, her confirmed social accounts, her languages, her rating, her price, her cancellation
rule, her open times in the phone's own time zone, whether she is available now, and what a
member or an invited person sees. They can follow her. As on the website, all of it can be
looked at without an account. Her project box and diary are left out.

**What was built.**
- *One gathering for both.* What a host's page is made of for whoever is looking is now put
  together in `src/lib/profiles/host-page.ts`, and the website's page and the app's address
  both call it. The page's own sentences are in one place.
- *The app's addresses:* the search, a host's page, follow, unfollow, and the choices about
  emails (which never touch the choice about diary emails).
- *The screens:* Search (also for someone not signed in, from "Look for a host first"), and a
  host's page with Follow, "Share this page", the lengths and the open times.

**What the building changed.** Eight things, listed in the plan. Choosing a time, "available
now", a membership's screens, "Confirm your ID" and "Report" do not lead on yet: each is wired
in by the part that builds it.

**What the reviewers found.**
- *The automatic security review of the saved code, and Astra:* unfollowing answered a little
  differently for a name that exists than for one that does not, which would have told which
  hidden hosts exist. Answered to the letter the same now.
- *Astra, on the code:* "available now" could stay on a page long after the host had left (the
  page is now read again every minute while in front, and the words are taken away when they
  are older than a minute and a half); with memberships switched off for the apps a member
  could still open a hidden host's page. All taken.

**How it was checked.** `scripts/app-hosts-check.ts`, 73 checks. The website's `follow-check`
(90), `suggestions-check` (110), `journey-check` (51) and `home-check` (110) pass unchanged.
On the Android test phone, with pictures: a search, a host's page signed in and as a guest,
Follow and Unfollow, another length, "Available now".

**Not tried here:** `verified-check`, `photo-check` and `membership-journey-check` (they need
Stripe set up for the test host, or the shared server). A member whose month can be booked from
(part 13 checks that).

## The agreements in the app, and proof of who accepted what (plan 46, part 1, 20 November 2026)

**Why.** The founder: "build the 14 changes so the agreements can go live. do what you think is
the best." The plan is `plans/46-agreements-live.md`; this is its first and largest part. It
covers changes 1, 2, 3, 8 and 10 of the list in `docs/legal/README.md`, section 7, and settles
4. Changes 9 and 13 went in before it (pull request 80).

**What was built.**
- *The documents live in the app.* `src/legal/documents/<name>/<version>.ts`, one file for each
  version, listed in `src/legal/versions.ts`; the seven drafts moved there from `docs/legal/`
  as version `2026-11-20`, marked a draft. Seven pages show them: `/terms`, `/payment-terms`,
  `/rules`, `/host-agreement`, `/privacy`, `/copyright`, `/identity-notice`. Each says which
  version it shows, "Draft. Not in force yet." for a draft, and lists the other versions;
  `?version=` shows one by name. A blank that is not filled in is drawn so that it stands out.
  Both footers link all seven. A small reader of the app's own (`src/legal/parse.ts`) turns
  the texts into pages; no package was added.
- *Proof of acceptance.* A new table, `agreement_acceptances`: one line for each person,
  document and version, written once. One writer for every acceptance (`src/legal/accept.ts`).
  A person's own line keeps a short stamp of the three general documents, which the gate of
  every page compares with the versions in effect at that moment.
- *The last step of sign-up.* One tick, "I am 18 or older". Beside the button: "By finishing
  sign-up you agree to the Terms of Service, the Payment Terms and the Community Rules", each a
  link to the exact version, and under it a line about the privacy policy, which is shown and
  not accepted. The form carries the versions it showed, and the server refuses others.
- *Hosts.* Applying to host needs a tick for the Host Agreement and an answer to "business or
  private person"; both are written in the same step as the profile. A host from before sees a
  box near the top of her Hosting page with the same two things, and is not locked out. A
  host's page, and the two pages where a call is asked for, say how she offers calls; for a
  host who has not said, they say nothing.
- *A reason for a decision.* Declining or suspending a host page needs the rule and a sentence.
  It is saved with the decision, emailed in the same step, and shown on her Hosting page; the
  same decision given again changes nothing; sending a declined page in again clears it.
  Closing an account from the admin pages takes a reason too and emails it. Five controls ask
  for it: decline and suspend on the People page, suspend on the Reports page, close on both.
- *The identity check.* The Identity Check Notice is shown in full above the button, the button
  says "I agree, continue to Stripe", and pressing it is written down before Stripe is asked;
  each check's own line keeps the notice's version.
- *The short rules list* (`RULES`) keeps its nine names and gains three, to match the Community
  Rules. One migration, `0049_agreements`.

**The founder's decisions** are in the plan: acceptance by the button, as on
ElectionsSimplified; the most protection. **The builder's own choices** (each can be changed):
three things stay tick boxes (18 or older, the Host Agreement, repeating payments); a box and
not a lock for hosts from before; the first version of every document is a draft, and a
published version is frozen and has no blanks; closing an account without a reason is still
possible in the code (only check scripts do it); the texts are code files and not files read
from disk.

**What the reviewers found.** Astra checked the plan twice before building, "not ready" both
times; what each check changed is in the plan's last two sections. The largest: blanks read
from settings would have rewritten archived agreements, so a published version is frozen; the
words beside the button had to fit the moment (an account exists before the last step); the
stamp is asked for when it is needed, not kept from when the server started.

*Astra then reviewed the code of this part* and said to hold the merge. The website's own
acceptance was sound: the stamp and its three lines are written together or not at all. Taken:
- **The phone app's sign-up step, which the phone-apps work had merged in the meantime, could
  have let a person in with no line of proof.** It sent a plain "yes" and no versions. The two
  sides now use one writer (`src/lib/welcome.ts` calls `acceptGeneralAgreements`): the app's
  address tells the app which documents and versions to show, the app sends back the ones it
  showed, and a request that names none writes nothing and is told to show the step again. The
  app's own screen (`mobile/src/app/(welcome)/index.tsx`) was changed with it.
- A second press, or two requests at once, no longer rewrite the first acceptance's moment or
  time zone: everything is judged with the person's line locked.
- The check for blanks in a published version missed a blank wrapped over two lines and a
  number still to be settled ("[12]"); both are found now.
- Closing an account at its owner's own wish no longer has to name a broken rule.
- A host page suspended by a closing shows the closing's reason, not an older one. The Reports
  page carries the same 30-day reminder as the People page. An application to host that was
  under way when the account was closed writes nothing.
- An identity check can no longer be started without the notice's version, and the request to
  Stripe is tied to it.
- `?version=` given twice is "not found", not today's text. A link inside a coming version
  leads to the other document as it will stand on that version's day.
- Three statements of the documents were corrected before they were merged: who has to take the
  identity check (also for a call that costs nothing), where the consent to the face comparison
  is given (on Connect's own page), and what closing an account does to booked calls (cancelled
  at no charge).
- Two check scripts removed people without first removing their new lines; both do now.
Not taken: *closing an account must always have a reason, also in the code.* The founder's two
buttons always give one. About twenty calls in check scripts close an account without, and
giving each a reason would send an email into checks that count emails.

*Astra's second review*, of the fixes above and of the merge with the phone apps' sign-in and
home page: "hold the merge", for one line in a check script. Taken, all four:
- The phone door's check had a case named "only a yes to the terms" that sent the right
  documents, so it finished sign-up where it meant to be refused. It sends the old "yes" now.
- A request that waited for a person's line across the midnight a new version takes effect could
  still have written the old stamp. The clock is now read after the line is locked.
- On the phone, the step asked again after a refusal put the time zone back to the phone's own,
  so a second press could have saved a zone the person had not chosen. A zone chosen by hand
  stays.
- The safety check named the notice's version by its date; it compares with the version in
  effect now, so it does not fail on the next notice.
Astra also read the locks of four paths that touch a person and her host page (closing, pausing,
a decision on the page, joining a call) and found no way for two of them to wait on each other
for ever; and found nothing of the phone apps' parts 03 and 04 lost in the merge.

**How it was checked.** Type check, lint and the automatic tests (802) pass, and so do the phone
app's own type check, lint and 53 tests. Seven real check scripts were run against a running copy
of the app and the real test accounts at Stripe, all on the final code:
`agreements-check` (new, 46 checks: the pages, the stamp, a new version taking effect, two
requests at once, the reasons, the identity notice), `accounts-check` (218), `journey-check`
(60; the founder's pages skipped as always, the test admin's login is not set up),
`safety-check` (76), `membership-check` (337), `contribution-check`, and `app-door-check`, the
phone door, against a database of its own. In a browser, as the test host: the last step of
sign-up with its three links, the box on the Hosting page, the line about how a host offers
calls, and the notice above the button to Stripe. The test host was put back as she was.

**What cannot be tested here.** Whether these words hold up in a court: that is the lawyer's
(`docs/for-the-lawyer.md`). The phone app's screen on a real phone: it was type-checked and its
rules tested, not run. A real version change at midnight: the check makes up a version and moves
the clock instead.

**After this merges, every open branch needs `npm run seed` once**: the seeded test accounts hold
the old stamp, and the app would send them to the last step of sign-up.

## Phone apps, part 06: asking for a call, saving a card, the ID check (plan 45)

**What was built.**
- *One gathering and one set of sentences, for the website and the app.* The booking page, a
  request's page and the ID check now take what they show, and their sentences, from shared
  files. The website's three pages were moved onto them, word for word as before.
- *The app's addresses:* the summary before sending; send; the request's page; the card step
  (what Stripe's sheet needs); "the card is saved" (the server asks Stripe); take back; where
  the ID check stands; start it.
- *The screens:* what is read before asking (with the box about the card for a paid call), the
  request with Stripe's own card sheet, taking it back, and "Confirm who you are". Choosing a
  time on a host's page now leads on. A visitor who picks a time signs in and is taken back to
  that host. "Your requests" on the home page open the request.
- *One new page on the website:* `/identity/done`, where Stripe sends someone who did the ID
  check from the app. It needs no sign-in, shows nothing about anyone, and changes nothing.

**What the building changed.** Nine things, listed in the plan. The main ones: the once-only
key is made by the server (as the website's page makes it); Stripe's key for the sheet comes
from the server; only the customer's side of a request is answered (the host's side is part 07).

**How it was checked.** `scripts/app-booking-check.ts`, 116 checks, with test cards saved at
Stripe (test mode). The earlier checks of the app's addresses pass unchanged (119, 75, 73), and
the website's unit tests (753). On the Android test phone, with pictures: a paid request with a
refused card, a card needing the bank's approval, the app closed in the middle of that approval
and opened again, taking a request back, the ID check's start and return, a free request.

The website's own `booking-check` (144), `verified-check` (30), `payments-check` (77) and `safety-check` (60) pass on the scratch database.

**What the reviewers found.** *Astra, on the code ("not ready", thirteen points, all taken):* a tick of the card box could outlive a change of price; an answer arriving late could act for someone who had left the screen; paid requests at the card step were not counted by any limit (now 5 at a time, 20 a day, on the website too); an older reading could put back what a step had changed; the 30 minutes for the card were not enforced until the helper came by (now they are, on the website too); and smaller ones, listed in the plan.

**Not tried here:** Stripe's own ID page inside the phone's browser sheet (the test phone's
browser first shows Google's terms screen, which is the founder's to press); a real pass of the
ID check (needs `STRIPE_IDENTITY_KEY`, not set on this Mac); the iPhone.

**For the founder.** Every start of an ID check uses one of the three tries, also when the
person closes Stripe's page without finishing (the website's rule too). Two new limits with
the builder's numbers, on the website too: at most 5 paid requests standing at the card step
at one time, and 20 paid requests started in 24 hours (`src/lib/booking/rules.ts`).

**Added after Astra's eighth look.** A "no" for good uses the request's once-only key up
(new table `spent_request_keys`), so a first sending held up on its way can never make a
request after the app was told none was made. The wait limit for a key is for the app only;
the website waits as before, and opens a request that was written down before a failure
instead of saying nothing was sent. `scripts/app-booking-check.ts` now has 136 checks.

**Added after Astra's ninth look.** The website no longer says "nothing was sent" when it
cannot tell; a paid request without its card step gets one when its page is opened; used-up
keys are kept for a day and limited to 200 a person.

**Added after Astra's tenth look.** A key for the app carries the moment it was made and
makes a request for half a day; a used-up key is remembered for a day, so a forgotten "no"
can never come back to life.

**Added after Astra's eleventh look ("ready with changes") and the move onto the newer main.**
A used-up key is kept for as long as it could still make a request; the day is counted by the
database's clock; the website's form takes no key of the app's kind. The legal change of
20 November (#78, #80) changed three sentences this part had moved into shared files (the note,
the card box with the 14-day sentence, what the ID check tells us): the shared files carry the
new wording, so the website and the app say the same. A paused account is told that it is
paused at the app's two ID-check addresses (an "under 18" result pauses the account). The new
table comes with `drizzle/0050_spent_request_keys.sql`.

**Added after the agreements change (#85) merged first.** The ID check in the app now shows the
Identity Check Notice in full above its button, as the website does; the button reads "I agree,
continue to Stripe", the app says which version it showed, and the server writes the agreement
down before Stripe is asked for anything (one shared function with the website). A host's
"business or private person" line is shown in the app too: on her page and before asking.
`scripts/app-booking-check.ts` now has 144 checks.

## A yearly statement for hosts (plan 46, part 5, 20 November 2026)

**Why.** The founder, after the research on tax forms (`docs/research/tax-forms-for-hosts.md`):
"we can build an automated system according to these laws to give these 1099 as a downloadable
form, like uber/lyft/airbnb right?" The official form comes from Stripe's own tool on the
company's account, and needs no code. What a host can use from Connect today is a clear summary
of her year, and that is this part.

**What was built.** On her Hosting page every host has a link, "Your yearly statement". The page
(`/host/statement`) shows one calendar year month by month and in total: paid by customers,
given back, Connect's fees, payment fees on tips, her share, sent to her, collection charges;
then what customers paid for (calls, membership months, contributions, tips) and what each
column means. A refund Connect paid itself, because she had already collected, is shown beside
the refunds. It is made for printing, and the same numbers come as a file for a spreadsheet
(`/host/statement/csv`). It says at the top that it is a summary for her own records and not a
tax form, that amounts are in US dollars, and that each is counted in the month it was written
into the books, in UTC. Made from the books the app already keeps; no new table, no migration.

**The builder's own choices:** UTC and the day of the books (the plan says why); disputes are
left out and the page says so; two columns more than the plan listed (her share, collection
charges); the page opens on last year.

**What the reviewer found.** Astra said to hold it for one point: the five questions to the
books could each see a different moment. They are now asked in one read-only step that holds its
first look. Also taken: a column for the part of a refund Connect paid itself, the breakdown in
the file, and stronger checks. The list is in the plan.

**How it was checked.** 10 tests of the sums (a refund in the next year, midnight at New Year, a
tip with its fee, a member's month and its unused time, a refund Connect paid, the months add up
to the year, the file, the year asked for). A new real check, `scripts/statement-check.ts`, 15
checks: it writes a call paid by card and collected, one whose first collection was refused, a
payment a second before New Year refunded at midnight, a member's month with one call and unused
time, a tip, a contribution refunded after collection, and another host's call, and reads the
statement and the file back to the cent. In a browser as the test host: the page with her real test numbers
(paid less given back was exactly fees plus her share), the file, and "not found" for a year
before her profile and for two years at once. The test host was put back as she was.

**What cannot be tested here.** A host with real bank disputes, and a host paid in another
currency, who sees US dollars here and her own money at her bank.

## Thirty days' notice of new terms (plan 46, part 2, 20 November 2026)

**Why.** Change 5 of the list in `docs/legal/README.md`: the Terms (23.2) and the Host Agreement
(19.2) promise 30 days' notice of a new version, and nothing sent one.

**What was built.** `src/legal/notices.ts`. Everyone a coming version concerns is written one
email: the day, what changes, links to the new text and to the one held today, and what the
person has to do. The helper writes them about once a minute for the people who are there;
someone who finishes signing up or applies to host meanwhile is written to in that same step. The
email's key holds the document, the version, the day and the person, so nobody is written to
twice and a moved day is announced again by itself. Right before sending, the email is asked
whether it is still true: not to a closed account, not for a day that was moved, never after its
day. When the 30 days are at risk the founder gets an email, once for each problem, and the
founder's Emails page shows for every announced version how its emails went, with a button that
sends refused ones again. The Hosting page and the last step of sign-up say a coming version
before a person agrees. No migration.

**The builder's own choices** (each can be changed): one email for each document, not one for
all; a person who has not finished signing up is not written to; a bounced address or a closed
account is not counted as a failed notice; the warning goes to the founder by email and to the
Emails page, not into the health report that watches money (this changes a sentence of decision
12, and the plan says why); the first published version after the draft owes no 30 days.

**What the reviewer found.** Astra read the first build and said to hold it, and said the same of
the rework. Its points, and what was done about each, are in the plan ("What Astra's review of
part 2 changed"). The largest of the first round: only the next version of a document was
announced; a person joining in the last minute before the day could be missed; a helper running
older code during a release could give a good email up for ever; the warning sat on the money
alarm. Of the second: taking an email up again, or sending a refused one again, could have sent
an email twice when an earlier answer of the sending service was lost; "last told another day"
was judged by emails written, not by emails sent. A third look left two narrow cases, both
about a lost answer of the sending service; both are closed (the plan says how).

**How it was checked.** 15 tests of the rules (who is told, every future version, the key, the
words for each kind of document, which failures can be sent again) and 2 new ones of the version
list. `agreements-check` grew to 71 checks; its new part uses three made-up versions and a
stand-in for the sending service: everyone concerned is written to once over several rounds and
with two helpers at once; nobody closed or unfinished; someone who signs up or applies to host
meanwhile is written to in that step; an email whose time ran out, or to an account closed since,
is never handed to the sending service, also when the time runs out while emails are being sent;
a refused email is said, the founder is written to once, the button sends again exactly the ones
asked once and refused outright; an email wrongly given up is taken up again, and one whose
earlier try may have gone through is not sent a second time; a moved day is announced again; fewer than 30 days left is said for an email not out and for one
sent late, and not for a person who only signed up today; a day moved back to one announced
before is said, also when the order of two emails cannot be known; the health address says
nothing of it. `accounts-check` was run again, and `notifications-check` (35 checks) after the
sending rule changed. In a
browser, with a temporary coming version that was taken out again: the note on the Payment
Terms' page, on the last step of sign-up, and on the Hosting page.

**What cannot be tested here.** A real email leaving through the sending service (the check uses
a stand-in). The new part of the founder's Emails page was type-checked and its numbers are
checked by the script, but it was not looked at in a browser: the test admin's login is not set
up. Whether this way of giving notice holds in law: `docs/for-the-lawyer.md`, section 17.

## A later change: a higher top price for one host (plan 48, 20 November 2026)

**What the founder decided.** Asked whether $1,000 per 15 minutes is too low for a very big
celebrity, and advised to keep $1,000 for everyone and raise it by hand for one host, the
founder answered two questions. The highest price ever allowed for a host the founder has
checked: **$2,500 per 15 minutes** (offered: $10,000, $5,000, $2,500, $25,000). And when a
raised limit is later lowered below the host's price: **the price drops at once**, the host is
told by email, and calls already booked keep their price.

**What was built.** On the admin page "Hosts and accounts" there is a new part, "A higher top
price for one host": choose a host, type a top price between $1,000.01 and $2,500, save. A
second button, "Put back to $1000.00", takes it away. Below it is the list of hosts who have
one. That host, and only that host, can then save a price up to it; her Hosting page says so in
one line. Every other host is refused above $1,000 exactly as before, now with the sentence
"Your price can be at most $1000.00 per 15 minutes." No host can set a top price themselves:
only the founder's step writes that field, and the database refuses a value outside the range.
Each change is written into the founder's record, in the same database step as the change.

**Lowering.** If the host's price is above the new top price it comes down to it in the same
step, and the host gets an email with the old and the new price. Requests and calls already
made keep their price. One thing stops a lowering: a regular price is never below what a member
pays, so the top price cannot go below a member price that is offered or running; the founder
is told how far it can go now.

**Said plainly: how large can a payment get.** The longest call (6 hours) at $2,500 per 15
minutes costs $60,000, and that whole amount is held on the customer's card (it was $24,000).
Stripe takes up to $999,999.99 in one payment, and the app's numbers hold far more than that. A
membership month could already cost up to $400,000 (100 hours at $1,000); that is now a rule of
its own, because at $2,500 a month of 100 hours would cost more than Stripe takes at once. A
test holds these limits together.

**What cannot be tested here.** Whether a bank allows a hold that large on a card; what Stripe
does with very large payments on a new account (worth asking Stripe before the first host is
raised); and what a lost bank dispute over such a call costs Connect, which is the whole
amount. The Host Agreement names only a lowest price; whether it must name a highest one, and
Connect's right to lower a price, is a point for the lawyer (`docs/for-the-lawyer.md`, section
18).

**What the reviewer found.** *Astra* (gpt-6.2-astra, the code and the plan together, one
round): "ready with changes". It found no way for a host to get a price above her limit, to
give herself a top price, or to make a month above $400,000, and no unsafe sum. Taken: the
founder's step now locks the person before the profile (it could have waited for ever against a
host answering the Host Agreement box at the same moment); the founder is told when no email
went out because the account is closed; the typed amount is read by the app's one strict reader
of dollars and cents, in a plain text field ("$2,000" is read, "20,00" is refused); the refusal
speaks of "a member price" and not of "members"; the host's email no longer promises "any
price up to"; the migration was made again on top of main as number 0051. Not taken: the check
script removes every "topprice-" account, not only its own run's, as the other check scripts
do; two runs at once on one database are already ruled out. Astra also asked whether "one
host" means one at a time across Connect: it does not, several hosts can each have a top price
of their own.

*CodeRabbit* did not review: it answered that its limit was reached. As agreed for that case,
the builder read the whole change line by line instead. One thing came of it: a comment in
`setTopPrice` named the wrong locks and was corrected.

**How it was checked.** Type check, lint and the automatic tests (842 after merging main, 11
of them new) pass. After Astra's changes and the last merge of main, the check script was run
again (42 checks, on a fresh database built from all migrations), and the founder's form was
tried in a browser again: "20,00" is refused, "$1,500" is read and brings a price of $1,800
down with the email, and "Put back" works with other text left in the field. A
new check script, `scripts/top-price-check.ts` (42 checks), goes through the app's own
functions on a real database: the limit for everyone, a raise for one host, the other host
still refused, the founder's record, the lowering with its email, the member price that stops
a lowering, taking it away, and the database refusing a wrong value. It ran on a test database
of its own, not the one the other sessions share, because the new field is not in that one
until this merges. In a browser, on the same database: as the test admin, a raise to $2,000, a
lowering to $1,500 with the host's price coming down from $1,800, "Put back", and an empty
field refused; as the raised test host, the line on the Hosting page and a price of $2,400
saved.

## Bank disputes, part 1: the record, the Messages page, and telling everyone (plan 47, 20 and 21 November 2026)

**What this is.** A customer can ask their bank to pull a payment back (a chargeback; the app
says "bank dispute"). Until now the app froze the money and told nobody. After this part it
keeps a record of every dispute, tells the host, the customer and the founder when one opens
and when it ends, and has a "Messages" page where a person reads what Connect wrote to them.
It does **not** answer the bank yet and takes nothing back from a host: those are parts 2 and
3 of the plan, which the founder has paused. Every sentence a person reads says only what the
app does today.

**The founder's decisions** (20 November 2026; the full list is at the top of the plan): no
manual handling of disputes; the host chooses within 24 hours and "fight" is the default; a
message center in the app; and, asked about the one kind of dispute that costs 500 dollars to
fight, "do the $5,000 line": the app fights those only from 5,000 dollars. Then: "pause after
part 1".

**What was built.**
- *A fault in the existing code, mended.* A bank can dispute one charge more than once. For a
  call's card payment the app looked only at the dispute the latest message was about, so a won
  dispute could unfreeze money a second dispute still held. A call's payment now gets its flag
  from all disputes on its charge (`refreshPaymentDispute` in `src/lib/payments/disputes.ts`),
  as a membership's month and a contribution already did. Which of Stripe's statuses hold money
  back is now one rule for all three (`blocksMoney` in `src/lib/disputes/status.ts`); a status
  the code does not know holds the money, where before it let it go for months and
  contributions.
- *The record* (`disputes`, one row per dispute at Stripe, `src/lib/disputes/record.ts`): whose
  money, who paid, how much, the bank's reason, whether it is a bank's question or a chargeback,
  where it stands, the bank's deadline, how it ended. It is written after the money is
  protected, in a step of its own; a fault in it never leaves Stripe's message unhandled (an
  unhandled dispute message keeps every host from collecting). When the record sees something
  new, the money is looked at once more.
- *Telling people.* The host and the customer get a message in the app and the same words by
  email (`tell` in `src/lib/messages/messages.ts`: one step, one key, never one without the
  other). Each admin gets an email. When a stage begins (a bank's question; a chargeback; a
  question that became a chargeback) and when it ends. A dispute first seen when it had already
  ended is recorded and nobody is told old news.
- *Pages.* "Messages" in the top bar with the number not yet read; `/messages`; `/disputes/[id]`
  for the host whose money it is and for an admin login; a "Bank disputes" list on the admin
  page; the host's earnings line about a disputed payment leads to the dispute's page.
- *The helper* (a loop of its own, so Stripe's list never delays the money work): every open
  dispute is asked about again once an hour; Stripe's own list of the last 7 days is read every
  hour and of the last 130 days once a day, for any dispute the app does not have or has out of
  date.

**What the building changed from the plan.**
- The founder is told by email and on the admin page, not on the Messages page. What the
  founder is told names both people, and the Messages page opens with any login of the account;
  the admin page and the dispute's page ask for the admin login.
- The record locks its own row, not the owner (the payment, the month, the contribution's
  payment). It needs no owner lock: it changes nothing of the owner. A row that exists is read
  from Stripe again after it is locked, so an older answer never lands on a newer one.
- Messages count as read when the person's own browser says it has shown them, not while the
  page is drawn (a page can be drawn without anybody looking at it).
- The two new tables are deleted with the money or the person they belong to. The app itself
  never deletes those; the check scripts do, with their own test data.
- Handling a message from Stripe only notes the dispute (a first sight is written from what
  was just read; a known one is marked). The helper reads Stripe again and writes the rest.
- The migration is number 52: main took 50 and 51 while this was built.

**What the reviewers found.** Astra (gpt-6.2-astra, effort high) read the plan three times
before any code ("not ready", "not ready", "ready with changes"; the plan lists each round).
Then it read the code four times: "not ready" three times, and "ready with changes" at the
fourth, narrow look:
- *First look.* Eight points, all taken. The serious ones: the money step and the record each
  read Stripe on their own, so lost money could stay collectible for a moment; the founder's
  message named both people and sat behind an ordinary login; sentences that promised more than
  one dispute establishes ("can be collected again"); a bank that takes no answer was told to
  the founder as "answer by hand"; messages were marked read while the page was drawn.
- *Second look.* The newest message could stay "New" for good: the database keeps a time to the
  microsecond, the app to the millisecond, so "mark as read up to this one" left out the very
  message shown. The builder's own check script failed on the same thing in the same hour.
  Fixed inside the database. Also taken: the record is no longer written while Stripe's message
  is handled (no host can collect meanwhile), but by the helper within the minute; money is
  never released on a list from Stripe that omits a dispute the app knows; the earnings line
  links to the dispute that actually holds the money.
- *Third look.* Four points taken: a look that fails half way marks the dispute and is tried
  again a minute later; the helper waits at most 8 seconds, once, for Stripe while it holds a
  dispute's row; "returned the disputed amount" where a bank may have disputed only part; the
  right words for the founder when a dispute is first seen in an appeal.
- *Fourth look.* "Ready with changes", four small ones, all taken: a hard 8-second deadline
  around the read made while a row is held (Stripe's own library can try once more after a
  broken connection); a failed catch-up waits a minute before the next try, like a failed look;
  not being able to note one dispute's turn no longer stops the others; the demo mode says so
  when a dispute could not be ended, and leaves its messages.
- *Not taken, with the reason.* A counter on each payment that orders two readings of Stripe
  (the money steps keep the loop they always had: ask, write, ask again until it says the same;
  Astra agreed this was there before this part). The 300-item limit in the month's and the
  contribution's own dispute code (earlier, merged modules; no charge has 300 disputes). Three
  cases that need two rare faults in the same moment: Stripe's list leaving out a dispute just
  as the database fails right after it worked; an appeal that begins and ends within a minute
  (nobody is told of an appeal that changed nothing); a dispute that Stripe decides between two
  readings milliseconds apart (the two messages are then both true, in order).

CodeRabbit read the pull request (number 94) once, in full: eight comments, all taken, three in
another form than it proposed.
- *The one that matters.* Two readings of Stripe at the same moment could, for a short time,
  write an older answer over a newer one and leave disputed money collectible. Astra had named
  the same thing three times and the builder had answered that it heals by itself within the
  minute. With a second reviewer saying it, it is closed: Stripe is now read with the payment's
  row held, so readings stand in a line and a later writer has always read later. (CodeRabbit
  proposed a counter on the payment; holding the row needs no new column, and collecting and
  refunding, which take the same row, wait for the dispute check instead of racing it.)
- *What counts as read.* Exactly the messages that were on the page; when the page was full,
  also everything older than it. Before, a message written in the same moment could be marked
  read without having been shown, and an unread one older than the page could never be cleared.
- *Words.* A lost dispute is "the bank decided for the customer", not "the bank returned the
  money to the customer": the bank pays its customer when it pays. "General" is a word Stripe
  files several reasons under, not "no particular reason". The founder is no longer asked to
  answer by a date that has passed (taken from the date itself; CodeRabbit pointed at a field of
  Stripe's that means something else), and an appeal says whether the bank waits for an answer
  or is already looking at one.
- The check script's clean-up now brings the money up to date too, not only the record.

Astra then read that last change once more ("not ready", three small gaps, all closed): a
dispute Stripe's list does not show yet is asked for with the row held, and a message about an
open dispute freezes the money first, whatever happens to the reading after it; whether the
Messages page was full is counted on the server; an appeal never asks for an answer by a date
that has passed or from a bank that takes none.

**How it was checked.** 868 tests (26 new: every status Stripe has, two disputes on one charge in
every mix, and the wording, which must never say the app answers the bank or takes anything
back). `scripts/disputes-check.ts`, new, 72 checks with real disputes in Stripe's test area (run
again after each round of review changes, the last time after CodeRabbit's):
recorded once however often the message comes; two messages at the same moment; lost and won;
a bank's question; a dispute no message announced, found from Stripe's own list; a known
dispute that changed with no message; a fault in the middle of telling people, which undoes the
whole step and leaves the money protected; two disputes on one charge, one won and one open:
the money stays held. It takes only the money of its own calls and cleans up by the exact ids
it made. The check scripts that touch disputes pass with a few checks added to each:
`payments-check` (77), `membership-check` (470), `contribution-check` (281), `tip-check` (128).
In the browser, with one test dispute (`--demo`), as the host, the customer and the admin: the
number in the top bar, "New" on the first visit and read on the second, the dispute's page for
the host and the admin and "not found" for the customer, the earnings line, the admin list.

**What cannot be tried here.** A real bank. Everything about disputes was tried with Stripe's
test cards, which open a dispute at once and decide it on a magic text. How long real banks
take, and what they send, is not known from this.

**Still open.** Parts 2 and 3 of plan 47, paused by the founder. Until they are built an open
dispute still has to be answered by hand in Stripe, and a share a host collected before a lost
dispute is settled by hand. The phone apps do not show messages yet (the phone-app session was
told what exists). Registering Stripe's two extra message kinds for a live account is a step
for go-live.

## Phone apps, part 07: a host's requests (plan 45)

**What was built.**
- *One place decides what a host may know about each waiting request,* and the website's list
  is drawn from it. The sentences about requests and about blocking are shared too.
- *The app's addresses:* the host's list of requests; a request's page now also answers for
  its host; accept, decline, save the note, block.
- *The screens:* the list (requests for the same time together, Accept and Decline on each), a
  request as its host sees it (who is asking as far as she may know, her private note, Block),
  and the home page's waiting requests now lead on.

**What the building changed.** Nine things, listed in the plan. The main ones: in the app,
nothing personal is shown about a customer whose account is closed or across a block, at every
stage of a request (stricter than the website's page for one request); a call asked for "right
now" is listed but answered elsewhere (part 11); the buttons are on the list and the request's
page, not on the home page itself.

**How it was checked.** `scripts/app-requests-check.ts`, 68 checks. Part 06's check and the
website's own checks pass unchanged. On the Android test phone, with pictures: the list, a
request's page, Accept with its question, Decline, the note, Block.

**Not built here:** the payout set-up screen (part 14b) and Report.

**For the founder.** Should the website's page for one request follow the app's stricter rule
(no rating shown about a customer whose account is closed or who is blocked)?

## Phone apps, part 08: a call's page, paying, cancelling, and the Calls place (plan 45)

**What was built.**
- *One gathering and one set of sentences for a call's page,* for the website and the app; the
  website's page and pay panel were moved onto them, word for word.
- *The pay steps as one function each,* called by the website's addresses and the app's.
- *The app's addresses:* the coming and the past calls, a call's page, confirm-and-pay (a
  hold), "where does the hold stand", cancel.
- *The screens:* the Calls place, and a call's page with its countdown, the confirm-and-pay
  step in Stripe's sheet, and cancelling.

**What the building changed.** Seven things, listed in the plan. The main one, on the website
too: cancelling now compares what the person was shown with what it means at that moment; if
it has turned from free to charged, nothing is cancelled.

**How it was checked.** `scripts/app-calls-check.ts`, 74 checks, with real holds at Stripe
(test mode). `home-check` (110) and `app-home-check` (75) pass unchanged. On the Android test
phone, with pictures: the Calls place, a hold placed, the countdown, both kinds of cancelling.

**Not built here:** Join and the room (part 09), a call's results (part 10), the connection
check (part 09c). **Not tried:** a member's call; the iPhone.

**Added after Astra's look at the code.** What cancelling means is decided, compared with what
was shown, and written down in one step (on the website too); the website's cancel form
always says what its page showed; a card approved after a call was cancelled or over does not
count; a member's call in a frozen month says so; a hidden host is named without her photo
(on the website's home page too); a call that is over is "ended" for the app. Twelve points
in all, listed in the plan.

**Added after Astra's second look.** Stripe is asked in the very step that cancels (a hold the
bank placed a moment before is never missed); a card approved before "End call and report"
is kept for the founder's review; the helper cancels a call as unpaid only if it still is; a
frozen month's late cancellation says what happens when it is freed.

**Added after Astra's third look.** A refusal of a cancellation no longer undoes a hold that the
same step had just found; a card still being confirmed decides nothing; Stripe has a short
time to answer while a call is locked.

**Added after Astra's fifth, sixth and seventh looks (the last: "ready with changes").** The
helper that closes the payment of a finished call nobody paid for now closes it only if, under
the payment's lock, it is still waiting on the very card step Stripe was asked about: a hold
written down in between is not let go (on a call stopped for safety it stays with the review);
a card step that changed while Stripe was being asked is "not known yet"; and a payment that
somebody else charged, closed or let go meanwhile is "no longer unpaid", never taken for the
helper's own doing. `scripts/app-calls-check.ts` now has 79 checks.

## End dates for emails and login records (plan 46, part 4, 20 November 2026)

**Why.** Change 7 of the list in `docs/legal/README.md`: the draft Privacy Policy gives periods
for what Connect keeps, and nothing in the app ended any of them except three older clean-ups
(connection notes, refund texts, suggestions).

**What was built.** `src/lib/retention.ts`, run by the helper about once an hour. Two years after
an email was sent (or written, if it never went), its address, subject, text, extra headers,
error note and the sending service's number are removed, and its key is replaced by one that
names nobody; its kind, its times and whether it was sent or failed stay. An email still waiting
to be sent, or being sent, is never touched. A login record is deleted twelve months after it ran
out, and so are the login library's one-time codes. The login library's counters of repeated
attempts are deleted seven days after the last attempt. No migration, no page changed.

**The builder's own choices:** the one-time codes are included; months are counted on the
calendar; seven days for the counters; no new version of the Privacy Policy, because the draft
already proposes these two periods; what the first published version has to add is listed in
`docs/legal/README.md`.

**What the reviewer found.** Astra said to hold it for one point: an emptied email kept its key,
and a key can name both people an email was about, while the Privacy Policy promises that what is
kept names nobody. The key is now replaced. Also taken: the check's waiting email is not due, so
a helper running beside the check cannot send it; the counters of repeated attempts get an end
date; the plan no longer says the draft policy "already matches" without saying what it leaves
open. Not taken: a year-zero date in the month arithmetic, and a notice of new terms announced
more than two years ahead.

**How it was checked.** 4 tests of the dates (a leap day, a month that is too short). A new real
check, `scripts/retention-check.ts`, 13 checks: old emails emptied, their keys replaced, and what
stays; one sent last year but written long ago left alone; waiting ones never touched; younger
emails keep their keys (the refund clean-up needs that); login records, codes and counters
deleted or kept by their day; nothing done twice.

**What cannot be tested here.** Two real years passing: the check writes rows with old dates.
Whether the periods are right is the lawyer's (`docs/for-the-lawyer.md`, section 19).

## Bank disputes, part 2: the host's choice, the app's answer to the bank, and the customer (plan 47, 21 November 2026)

**What this is.** Part 1 recorded a dispute and told everyone. After this part the app answers
the bank by itself. The host of a disputed payment gets two buttons, "Fight it" and "Give the
money back", and 24 hours to choose; no choice means fight (the founder's rule). To fight, the
app puts together a letter from its own records (what was paid for, the price, who was in the
call and when, any refund request and its answer) and sends it to the bank through Stripe. And
a customer whose bank has an open dispute cannot start anything new that costs money until it
has ended. Nothing is taken back from a host yet: that is part 3.

**The founder's decisions** (20 November 2026): no manual handling; the host chooses, and
silence after 24 hours means fight; "the best customer experience yet preventing abuse" for the
customer; for the kind of dispute that costs 500 dollars to fight, "do the $5,000 line". On 21
November: "continue with part 2 and 3".

**What was built.**
- *The rules, in one place with no database in it* (`src/lib/disputes/rules.ts`): what the app
  does about a stage that waits for an answer (asks the host about a chargeback; answers a
  bank's question at once; leaves alone a dispute whose bank takes no answer and a compliance
  dispute under the founder's line); until when the host can choose (24 hours, and never closer
  than 3 days to the bank's deadline; with less time than that nobody is asked and the app
  fights at once); what is due to be sent; and when a dispute keeps its customer from paying.
- *The letter* (`proof.ts`, a plain function, and `evidence.ts`, which reads the record for
  it). It answers the bank's own reason first. It says only what the record shows: a late
  cancellation is never called a call that took place; a call whose record changed after the
  money was taken gives both records; an agreement is named only if a published version was
  accepted before the payment (today every version is a draft, so none is named). It has no
  link, no device and no internet address in it. A bank's question gets the same facts, shorter.
- *The host's choice* (`choose.ts`): one locked step; the first choice stands; only that
  dispute's host, only for a chargeback that waits, only in their time.
- *Sending it* (`answer.ts`, run by the helper after its look at open disputes). An answer to a
  bank cannot be taken back, so it follows the app's rule for such requests: first the request
  is written down with its label, then Stripe is asked with that label, then the reply is
  recorded. A request left without a reply is sent again under the same label, which gives the
  first reply back and never sends twice. "Give the money back" tells Stripe the dispute is not
  contested. The record says whose answer it was: the app's proof, the app giving in, somebody
  else's (answered in Stripe by a person), or not known (a request of the app was written down
  and somebody else answered meanwhile).
- *The customer* (`paying.ts`). While a chargeback of theirs is open, and after one the bank
  decided for them although the app had sent its proof, a customer cannot make a NEW agreement
  to pay: a paid call (booked or "now"), added time paid by card, joining or resuming a
  membership, switching renewals back on, taking a host's new offer, a contribution, a tip.
  Everything already agreed runs on: booked calls are paid and held, months renew, a member
  books from their membership. A bank's question stops nothing, and neither does a loss the app
  did not fight (the host gave the money back, or a person answered in Stripe). After a loss
  that followed the app's own proof it stays off until the founder presses "Allow paying
  again" on the dispute's page; that press is written down as an admin action.
- *Pages.* The dispute's page has the two buttons with what each means, then what was chosen
  and what was sent. The founder sees the letter as Stripe received it and the "Allow paying
  again" button. The admin list says which disputes are left to the founder.
- *Messages.* The host's first message now says they choose and by when; the email with it is
  not sent any more once their time is up. The customer is told what they cannot do meanwhile
  and what stays. The founder is told "Nothing is needed from you", or, for a compliance dispute
  under the line, that it is left to them. One day before the bank's deadline a dispute with no
  answer is a fault: the founder gets an email that says so, and the health address shows it.
- *Disputes that part 1 recorded and that still wait*: on the next look their host gets one
  message that they can now choose.

**The setting.** `DISPUTE_COMPLIANCE_FIGHT_FROM_DOLLARS`: from which disputed amount the app
fights a compliance dispute (each costs Connect 500 dollars to fight). Not set means 5,000, the
founder's line. `never` means the app never fights one.

**What the building changed from the plan.**
- The plan put the two changed sentences into the legal drafts in this part. The drafts are
  kept by the legal work (plan 46) with versions of their own, so this part does not edit
  them; the point is in the lawyer's file, section 16, and must be carried into payment terms
  9.7 and host agreement 9.1 before they are published.
- The lawyer's file had said the letter carries the internet address and device a payment was
  made from. It does not (the plan leaves them out); the lawyer's file now says what is sent.
- The label of a request carries the attempt's number from the start
  (`dispute:<id>:<stage>:<kind>:<attempt>`), so a new request after a closed one never reuses
  an old label.
- The letter says less about a membership than the plan had it: nothing about whether or when
  the member stopped. A dispute ends the membership, and the ending clears the marks such a
  sentence would be read from.
- The compliance line is a setting, not a number in the code.
- The checks are a script of their own, `scripts/dispute-answers-check.ts`, and every "new
  agreement" place is walked inside that feature's own check script, where a real call, a real
  membership or a real project is already set up (`scripts/stopped-customer.ts` gives a
  customer an open dispute for one step).

**What Astra found** (gpt-6.2-astra, effort high, the code before the pull request; "block").
It found no way to send the wrong kind of answer (fight never becomes "give in") and no way
past the page's checks. What it did find, and what was done:
- *A request written down whose reply was lost was only recovered while the dispute still
  waited.* If the helper came back after the bank had moved on, the request stayed "being sent"
  for good and a lost dispute did not count as "lost after the app's own proof". Now every
  request that is written down is settled, whatever its dispute has become, and the record does
  not write an ending (or tell anyone) while one is unconfirmed; that is settled within the same
  pass, at the latest after 23 hours.
- *A question the app answered, next seen as a chargeback already decided, kept the question's
  answer.* A loss would then have kept the customer from paying after a chargeback the app
  never fought. Everything that belongs to a stage is now cleared on every stage change.
- *What the app does was judged on its own row, not on Stripe's fresh answer.* It is now judged
  on what Stripe shows in the read right before sending (a bank that stopped taking an answer,
  a dispute newly marked as a compliance one, another amount), also for a repeat that might be
  the first time Stripe really does it. A reply that shows another stage than the request was
  written for is not called the app's own.
- *The job took the first 50 waiting disputes.* Fifty that are left to the founder could have
  kept a due one out. It now takes all of them; one that is not due costs one look at its row.
- *The letter could say more than the record shows:* "no cancellation on record" for a
  membership (the marks are cleared by the dispute itself); the whole length of a call made
  longer, for the first payment; "the customer did not join" when a leaving with no joining is
  on record; "the host's time is paid for" where only time together is; "the record was
  incomplete" for every reviewed charge (a report also causes a review); "a later message
  changed the record" for a charge the app cannot explain; "refunded before this dispute"
  without dates; "the host answered" when the founder did; a refund request offered for a call
  cancelled late, which has none; a host's or project's name with a link or an address in it;
  "never disputed" (now "no dispute on Connect's record"); an unbounded list of joinings. Each
  is narrowed, with a test.
- *The membership rule reached too far.* It sat in the check every promise goes through, so it
  also stopped a host from withdrawing an offer and keeping the member, and refused an
  invitation before the customer agreed to anything. It is now asked only where a new agreement
  is written: joining, resuming, renewals back on, taking a new offer (as the plan says).
- *A false "this one needs you" email* for a dispute answered in the very pass that found it
  close to the deadline. The row is read again after the try.
- *Smaller ones, all taken:* the customer is told "this dispute no longer keeps you from
  starting new bookings and payments" (another dispute may still be open), and "that changes
  nothing about calls you have already booked"; a founder who is also the dispute's host sees
  the founder's tools too; "Allow paying again" and its line in the record of admin actions are
  one step; the job's clock moves on while it works through its list.
- *Its second look* confirmed those fixes and found more, all taken: a request left without a
  reply is never sent again once the dispute is in an appeal (it could have been a first answer
  to the appeal); when what the app does about a waiting dispute changes on Stripe's side (it
  becomes a compliance dispute, or stops being one), the stage is begun afresh, the host gets
  their time if it is now theirs to choose, and the founder is told what the app now does; a
  call cancelled late carries no "day of the service"; a refund given after a request counts as
  its answer; a charge whose amount is not on record yet waits, and one the app has no totals
  for is given with its amount and the room's record and no rule; the letter answers the
  bank's reason as Stripe shows it at that moment; any web or internet address in a name puts
  plain words in its place; no "this one needs you" email while the row is marked to be read
  again; the money is looked at once more also when the record waits; the history says "not
  known" for a request that was never confirmed; the customer of a disputed membership is told
  that it ends; a test dispute that cannot be ended is cut loose in the test database, so it
  is not written again.
- *A third, short look* at those changes found two more, both taken: the founder is told that
  a dispute is now theirs also when the host had already chosen (the choice stands, the app
  sends nothing); and the "this one needs you" email is held back only when Stripe was read
  and showed the dispute answered, never because Stripe could not be read. Also: a stage begun
  afresh keeps the count of the app's requests, so no label is used twice; no day of the
  service without somebody in the room on record.
- *Kept against its advice:* Stripe is not read a second time between writing the request down
  and sending it (the read is the step right before, and no read can close that gap); Stripe's
  own mark of who submitted (`submission_method`) and its "past due" are not kept; every clear
  "no" waits the same hour.

**What CodeRabbit found** (16 comments; 14 taken). The admin list now says that an appeal in
which the bank waits for an answer is the founder's (the app sends nothing in an appeal). The
letter never gives a scheduled price as money taken: a month or a contribution whose taken
amount is not on record yet gets no letter until it is. A refund that answered a request but
was of another payment of the same call is said as that. A dispute nobody was asked about,
whose host now could be (the founder moved the line for compliance disputes while it waited),
gets its host's time before anything is sent. A request stuck without a clear answer from
Stripe keeps what Stripe said on record, and when the bank's deadline is a day or less away
and the dispute still waits after an hour, it is closed as not sent and written anew (a
dispute that still waits has no answer at Stripe, and Stripe takes only one). The letter's
facts are read through the step that holds the dispute's row; the "charged twice" opening
claims nothing about other payments; a bank's question gets the accepted terms too; the
job's clock is read after the look; the tests and the check script no longer depend on this
machine's own setting; the demo's clean-up is one step. *Not taken:* keeping test notices from
a real founder's address (the scripts run only against the local test database, whose admins
are test accounts; part 1's script works the same way).

**How it was checked.** 924 tests (56 new: the rules, the letter for every kind of money and
every reason for a charge with what it never says, the wording).
`scripts/dispute-answers-check.ts`, new, 91 checks with real disputes in Stripe's test area,
run again after each round of review changes: the host fights (Stripe shows one submission with
the app's own fields); nobody answers (nothing a second early, sent at the moment); the host
gives back; won; lost, with the customer kept from paying until the founder's button; the press
and "time is up" at the same moment; a bank's question; a question that became a chargeback; a
question the app answered that is next seen as a decided chargeback; a dispute recorded before
this part; a dispute the app leaves alone; answered from outside; a request that never left; a
reply that was lost, also when the bank has decided before the helper comes back; the late
fault, and no false one. Each place where a customer with an open dispute is refused is walked
inside that feature's own check script, with a real call, membership or project
(`scripts/stopped-customer.ts`), and so are a free call, free added time and a host keeping a
member, which must go through: `booking-check` (145), `now-check` (77), `extend-check` (116),
`membership-check` (474), `contribution-check` (282), `tip-check` (130; its own test dispute
now has a customer of its own, because the one it used tips again later and is rightly refused).
Also run and passing:
`disputes-check` (72), `payments-check` (77), `member-calls-check` (244), `refunds-check` (112).
In the browser, with one test dispute: the host's two buttons and what the page says after
"Fight it"; the customer refused on a contribution with the sentence that says why; the founder's
view with the letter as Stripe received it, and "Allow paying again".

**What cannot be tried here.** A real bank, and a real compliance dispute (Stripe's test card
for one needs a card number typed into a form, which the scripts do not do; the row is marked
by hand). Stripe's test area decides a dispute only on two exact texts, so the app's own letter
was sent once to see that Stripe takes every field, and "won" and "lost" were tried with those
texts in the letter's place.

## Bank disputes, part 3: taking back a share a host had collected (plan 47, 21 November 2026)

**What this is.** A host can collect their share of a payment before the customer's bank
disputes it. If the dispute is then lost, the bank has taken the money from Connect and the host
still has their share. Until now that was settled by hand. After this part the app tells the
host in writing, waits 14 days, and then asks Stripe to take that amount back out of the
transfer that carried it. Never while a dispute is open, never more than was sent, and never the
bank's fees.

**The founder's decisions** (20 November 2026): the host pays back what they collected for a
payment the bank took back ("from later earnings"), and only after a dispute is lost, never
while it is open. On 21 November: "continue with part 2 and 3". That it is done by reversing the
transfer at Stripe, the 14 days, and "the founder can cancel" are the builder's, from the plan.

**What was built.**
- *The record* (`host_debts`, migration 54): one row for a dispute and a share. The share is
  the payment whose transfer carried the money: a call's own payment, or the payments under a
  membership's month or a contribution's payment.
- *Finding what is owed* (`src/lib/disputes/takeback.ts`, a look the helper repeats): every
  lost dispute, every share under it that was really sent and has no row yet. With the share's
  payment held, Stripe is asked what the dispute and the transfer show now, and the amount is
  worked out (`takeback-rules.ts`): the whole share when the bank took the whole payment, the
  same part when it took a part, never more than is left of the transfer, and with other
  take-backs on the same share counted. A share that owes nothing gets a row that says so, so
  Stripe is not asked every pass. The host gets a message in the app and by email; each admin
  gets an email.
- *Taking it*: 14 days after the notice, a money action of a new kind ("take_back") on the
  share's payment, through the same steps as every money action (written down under a label,
  asked of Stripe with that label, recorded). First Stripe is asked whether the dispute is
  still lost. The reversal carries the take-back's id, so it can be found again. A clear "no"
  puts the row back to its notice with what Stripe said; it is tried again a day later, and
  after 30 days of refusals the founder is told once.
- *When the helper stops in the middle*: the check of unfinished money actions knows the new
  kind. The same request again while that is safe; after that the transfer's own list of
  reversals, searched for the take-back's id. Every way the action can end as "not done" puts
  the row back in the same step, so a row never stays "being taken".
- *The founder's "Cancel this take-back"* on the dispute's page, while the host only has their
  notice. Written down as an admin action; the host is told. That is how an objection is
  honoured.
- *The bank decides the other way after all*: a take-back that only has its notice is called
  off by itself; one that is being taken waits for its action; one that was taken is not given
  back by the app, and the founder and the host are told once.
- *Pages*: the dispute's page lists the take-back for the host and the founder; the host's
  earnings show what is owed, from when, and what was taken. The messages about a lost dispute
  now say what really happens to a share that was collected. The host's yearly statement counts
  a take-back as that much less sent.

**What the building changed from the plan.**
- A share that owes nothing gets a row with the status "nothing" (the plan: no row). Without
  it the look would ask Stripe about the same share on every pass.
- The words are in a file of their own (`takeback-words.ts`), and the check is a script of its
  own (`scripts/dispute-takeback-check.ts`).
- The yearly statement was not in the plan: a take-back is a line of its own in the money
  record (`host_takeback`), counted as less sent.

**How it was checked.** 960 tests (24 new: the amount in every mix, when it is due, who can
cancel, every sentence people are told). `scripts/dispute-takeback-check.ts`, new, 50 checks
with real charges, disputes, transfers and reversals in Stripe's test area: one take-back
however often the look runs; nothing a second before the 14 days and taken at them; the
reversal is real at Stripe, the right amount out of the right transfer; never taken twice; two
lost disputes on one charge (Stripe's test card disputes a part with each): each takes the same
part, together never more than was sent; a share that was not collected, one whose collection
sent nothing, and a dispute Stripe does not show as lost make no take-back; a transfer that
went through only after the loss is found later; the founder's cancel, and that a take-back
being taken or taken cannot be cancelled; a dispute won before anything was taken, while a
reversal is under way, and after it was taken; Stripe refuses (the row is back at its notice,
tried again a day later under a new label, the founder told after 30 days); the helper stops
before Stripe and after Stripe (found by repeating, and found in Stripe's list when too old to
repeat). In the browser, with one test take-back: the dispute's page and the earnings as the
host, the message, and the founder's cancel.

**What Astra found** (gpt-6.2-astra, effort high, before the pull request; "block"). The
ordinary paths held: a cancelled take-back is never taken, no row stays "being taken" after a
plain refusal, the pages show nothing to the wrong person. What it found, all taken:
- *A look-up at Stripe that failed was taken for "Stripe refused".* After a lost reply, a
  search of the transfer's reversals that could not be read would have marked the take-back as
  not done, and the next try, under a new label, could have taken the amount a second time.
  Now a failed look-up concludes nothing, as for every other money action.
- *A repeat could be the first time Stripe really does it.* It is now sent only while the
  dispute is still lost, in the record and at Stripe; otherwise the list is searched. And the
  row is judged again at the moment it is claimed, with its payment held: its 14 days, the day
  after a refusal, and that the dispute is still lost.
- *"It did not happen" is concluded only after 24 hours* (a repeat is sent up to 23), so one
  helper cannot conclude it while another is still sending.
- *The 14 days* count from the moment the notice is written, not from when the look began.
- *Never more than the bank took back*: where a refund Connect paid for itself had made the
  charge smaller than the host's share, the host does not owe more than the bank's loss. With
  no charge to read, nothing is worked out on a guess.
- *An amount set aside for a dispute that is then cancelled*: another dispute over the same
  share that had been told "nothing is owed" for that reason is worked out afresh, with a
  notice of its own. (One that was told a smaller amount for that reason keeps it.)
- *Smaller ones:* both reads of Stripe happen under one limit of time while the payment is
  held, and the dispute is marked afterwards; the "30 days of refusals" email is judged again
  on the row as it is; the words say "asks Stripe to take back" and speak of "this take-back",
  not of the whole payment; the yearly statement explains the new line; the founder's cancel
  names its dispute; the earnings show every open take-back and the latest ten that were taken.
- *Its second look* found three more, all taken: a repeat that brings no reversal, whatever
  Stripe said to it, settles nothing by itself (Stripe's list does); the clock is read right
  before a repeat goes out, and "it did not happen" needs a search that began after the 24
  hours; and all shares under one dispute together never owe more than the bank took back (a
  membership's month has several shares).
- *CodeRabbit* had no review left for this pull request (its limit for the hour was used), so,
  as agreed for that case, the builder read the whole diff once more instead. Nothing further
  was found.
- *Not taken:* the check script's use of the helper's own check of unfinished actions, which
  looks at every such action in the shared test database (the other check scripts do the same).

**What cannot be tried here.** A host whose Stripe balance is empty when the amount is taken
(the test account always has money): what Stripe then does, and how fast, is Stripe's. A
dispute that Stripe itself turns from lost to won (written into the local record instead).

**Still open.** The yearly statement shows a take-back as less money sent, but does not show the
payment the bank took back as given back; an accountant should say how a lost dispute belongs
in it. A share that was never collected stays held back after a loss, as before; a dispute
over only part of such a charge is still settled by hand (the plan's "leftover 1").

## Phone apps, part 09: the call itself (plan 45)

**What was built.**
- *One join check and one reading of "where the call stands",* each in one place, for the
  website's addresses and the app's.
- *The room's sentences and the report form's sentences in one place each;* the website's call
  screen and report page were moved onto them, word for word.
- *The app's addresses:* what the call's screen needs before anyone enters, the entry pass,
  where the call stands, "End call and report", and the report form.
- *The app's screens:* the camera check (the phone asks for camera and microphone once, after
  two plain sentences on why), the call (the other person large, oneself small, five buttons,
  the time left, "End call and report"), the end, and the report form.

**What the building changed.** Ten things, listed in the plan. The ones that matter most:
leaving the call's screen by any way leaves the call; the app only hands its camera and
microphone to a video service on a locked address; screenshots of a call show black on
Android.

**How it was checked.** `scripts/app-room-check.ts`, 59 checks, against the real video service.
A real call between the Android test phone and the website in Chrome with a real camera,
with pictures: seeing each other, muting, leaving and coming back, a second device taking
over, a short network cut, "End call and report" with the report, and a call running out.

**Not built here:** a locked phone, connection grades, more time, the chat (part 09b); the
connection check (part 09c); a call's results (part 10). **Not tried:** a real phone's camera
and microphone, an iPhone, a long loss of connection, saying no to the camera.

**Added after Astra's two looks at the code.** Nothing of a call is drawn with another screen in
front; "ended for both" is only said once the room is written down as closed; report links
on a host's page and on a request; a form of its own for each place; the camera and
microphone asked once; the join check reads the call last (on the website too).

**Added after Astra's third and fourth looks, and the move onto the newer main.** The sentence
shown while the closing of a room is not yet confirmed promises nothing that is not known; a
person enters with the camera and microphone choice of that very moment (said at the press,
not after the next redraw); the one join check looks for a block before anyone is taken out
of another room and again before the pass, reads the clock last, and reads a call whose time
looks up once more before refusing it. From the newer main (the legal change #78): the join
check reads the person's own account again while holding their line, so an account paused or
closed in that moment gets no pass. `scripts/app-room-check.ts` now has 59 checks.

## Taking money back from a host: the notice really sent, and her objection (plan 46, part 3a, step 1, 21 November 2026)

**Why.** Part 3 of plan 46 (`plans/46-part-3-money-owed.md`) lets the founder refund a customer
after the host collected, and the host then owes her share. The founder, asked which way such a
debt should be recovered and told the builder's recommendation: "do what you think is the
best". So it is recovered the way plan 47 already recovers a lost bank dispute: Stripe is asked
to take the amount back out of what it sent her. Part 3a is built in two steps; this is the
first, and it changes how that existing way treats a host. Refunds come in the second step.

**What was built** (decision 6 of that plan, and the lock of decision 4), for the debts there
are today, all from lost bank disputes:
- **The 14 days count from the notice email's arrival**, not from the moment the app wrote the
  debt down, **and there is a day only once that email has provably arrived**: the sending
  service reported it as delivered, and never as bounced. "Arrival" is the later of sent and
  reported as delivered. One rule works the day out, afresh on every pass, from the emails
  themselves: 14 days after the notice arrived; never earlier than a day an earlier notice
  named; none while that email waits, failed, bounced, or
  was never reported as delivered. When there is no day because something is wrong, the founder
  is told once for that email, the host's pages say so, and the founder can send the notice
  again. The notice itself says "14 days after this message was sent to you by email"; her
  pages show the day once it is known.
- **Delivered and bounced are recorded on the email they are about** (the sending service
  names it), in one place (`src/lib/notifications/provider-events.ts`), and never emptied
  again, so the order of the service's reports cannot matter. A report about an email the app
  does not know is looked for a few times and then let go.
- **"I think this is wrong."** On the dispute's page a host can say why, while the take-back
  has only its notice. It is then "objected" and nothing is taken. The founder is told with her
  words and either calls it off or answers in writing and has it taken after all ("answered"):
  never earlier than its notice's own 14 days, and never earlier than 3 days after that answer
  arrived. She cannot object a second time in the app. The founder can also hold a
  take-back for an objection that came by email; the notice says plainly that an email stops
  the taking only once a person has read it.
- **The taking looks once more** at the emails, under its own lock, at the last moment; and a
  request to Stripe that got no answer is not repeated once its notice has failed.
- A dispute that is won after all calls off a take-back that is objected or answered too. A
  reversal Stripe refuses puts an answered take-back back to "answered".
- **One lock for a dispute** when what its shares owe is worked out: two helpers on two shares
  of one disputed membership month can no longer count the same room.
- **Take-backs from before this change wait for a fresh notice:** whether their old email
  arrived cannot be shown any more. The migration takes their day away; the founder is told and
  sends the notice again.
- Migrations `0055_host_debt_notice`, `0056_email_bounced`, `0057_email_delivered`,
  `0058_host_debt_fresh_notice` and `0059_email_report_indexes`.
- **For going live:** the sending service's reports must be switched on (the webhook and its
  secret). Without them no notice is ever reported as delivered and no take-back is ever taken;
  the founder is told after two days.

**The builder's own choices:** the objection form is on the dispute's page (linked from "Your
earnings"), not on the earnings page itself; an objection needs at least a sentence; an answer
cannot be withdrawn; a day needs a report of delivery, which is stricter than the plan's
decision 6 as first written; two days without that report before the founder is told.

**What the reviewer found.** Astra said to hold it, for five points that all came to one
thing: money could have been taken before the host had truly been told (an early objection
moved the day from 14 days to 3; a bounce was judged by the address and could lose a race with
the taking; an old take-back kept its day while its email had not gone out; the notice promised
that an email to support stops the taking). All are fixed. Its second look found the rule for
the day right and asked for more certainty about bounces; that led to the stricter rule above
(a day only after a report of delivery) and to "send it again". Its third look asked for
three narrow things: the helper's repeat of an unanswered request decides under the lock,
older take-backs wait for a fresh notice, and a notice sent again fits where the take-back
stands. A fourth look closed four small gaps. CodeRabbit then asked that the days count from
the arrival and not from the sending, that an unknown report is not refused for ever, and three
smaller things; all taken. Every list is in the plan.

**How it was checked.** Type check, lint and the automatic tests (the rule of the due day, of
objecting and answering, and every new sentence). The real script against Stripe's test mode,
`scripts/dispute-takeback-check.ts`, 115 checks: plan 47's own still pass, with the due days
coming from the helper's real pass, and the new part covers: no day and never taken while the notice
has not gone out; a failed notice told to each admin once; the day from the moment of sending;
sent but not yet reported as delivered gives no day; a bounce of this very email, reported
through the same door the real reports use, takes the day away for good and is told, a later
report of delivery does not bring it back, and a bounce of another email at the same address
does not count; the founder sends the notice again and the days count from that one; an objection a second before the day stops it for good; the
founder's answer and its 3 days; an answer that comes early, or on day zero before any day was
given, never makes it earlier than the notice's 14 days; no second objection; taken for real at
Stripe after an answer; a real refusal by Stripe leaves an answered one answered; a won dispute
calls an answered one off; held for an email, then called off; no objection while it is being
taken; of two unanswered requests that are really due, the helper sends one again and does not
send the one whose notice bounced meanwhile; a day on the row is not enough when the notice is
not confirmed as delivered; an email never reported as delivered is told to the founder after
two days; with the notice and the answer both failed, the founder is told about each, and a
notice sent again to a host whose objection was answered repeats the answer and points to no
button. `disputes-check` (72 checks) passes too. In a
browser as the test host: the notice with its day, the objection, and what the dispute's page
and "Your earnings" then say.

**What cannot be tested here.** The founder's side of the dispute's page (the answer, the
hold) was type-checked and its actions are checked by the script, but not looked at in a
browser: the test admin's login is not set up. A real email going out, and a real bounce
reported by the sending service: both are stood in for by writing them into the database.

## A refund after the host collected, and what she then owes: calls (plan 46, part 3a, step 2a, 21 November 2026)

**Why.** The draft Host Agreement lets Connect refund a customer in the host's place, also
after she has collected. Until now the app refused every refund once a share had been sent
("this has to go through support"), and nothing could bring that share back. This is the
second step of part 3a of `plans/46-part-3-money-owed.md`, for a call's payment. Contributions,
tips and the yearly statement are the next pull request (2b).

**What was built.**
- **The founder's refund page** (`/admin/refund`, linked from the admin page): find a payment
  by the call or by the customer's email address, see whether the host has collected, choose
  one of six grounds (the Host Agreement's 8.3 and 8.4, in short words) and add a sentence. It
  shows an estimate of what the host will owe before the button is pressed, and afterwards says
  what Stripe really did: paid back, on its way, or refused. The host's own refund button, and
  the founder's ordinary one, still refuse after collection.
- **What the host owes** is written by the helper within a minute: what her share of that
  payment lost to this refund, never more than was really sent to her, and never more than is
  left on the transfer. Several refunds give several debts that together never pass what was
  sent. A share that carried the collection charge owes what was sent, not the charge.
- **It is taken back like a lost bank dispute** (step 1's rules): a written notice in the app
  and by email with the reason; 14 days from the email's arrival; "I think this is wrong"
  holds it until the founder answers; Stripe is then asked to reverse that amount of that
  transfer. A refund and a lost dispute on the same share never ask twice for the same money:
  the dispute starts from what her share still had after the refunds.
- **Only under a published Host Agreement accepted before the charge.** Otherwise the debt is
  "waiting": written down, told to her and to the founder, and never taken by the app. All
  hosts are in this state today, because the agreements are drafts.
- **The founder's list of take-backs** (`/admin/debts`) and **a page for each** (`/debts/...`,
  for the host and the founder): answer an objection, hold, send the notice again, call it off
  (Connect carries it, booked once as Connect's cost), or "Settled outside the app" (what she
  paid back, and only the rest as Connect's cost). The host's earnings page lists refund debts
  with their cause, also waiting and settled ones.
- **A refund that fails after all.** Stripe can confirm a refund and say later that it failed
  (the customer's bank sent it back). The app then undoes its record of the refund, calls the
  host's take-back off at no cost to anyone, and tells the founder that the customer got
  nothing. It asks Stripe whether the refund still stands before it writes a debt and again
  before it takes any money. If the host had already paid, nothing is sent back by itself: she
  and the founder are told.
- **A reversal made by hand at Stripe.** While a transfer has a reversal the app did not make
  and nobody has said what it was for, the app takes nothing more from that transfer and tells
  the founder. The founder says on the take-back's page whether it paid this take-back (then
  it is counted, and only the rest stays owed), was meant for one that had already ended (the
  host paid twice and is owed it back), or had nothing to do with one. One reversal can pay
  two take-backs. **Hold a take-back on its page before reversing anything by hand for it.**
- **The same for a lost bank dispute's take-back:** the founder's waiver is booked as Connect's
  cost, "Settled outside the app" is offered (from the dispute's page), and if the bank later
  decides the other way the cost is taken off again and what she had paid is flagged.
- **True answers.** After a refund the founder (and a host using the call page's own button)
  is told what was written down: given back, accepted by Stripe and on its way, not answered
  yet, or refused with Stripe's reason.
- Migrations 0060 and 0061: the refund's line keeps her share and the fee before and after,
  what her share lost, its place among the payment's refunds, and Stripe's reason when it
  failed; a take-back can come from a refund; the states "waiting" and "settled"; what was
  counted from a reversal by hand, and what the books hold as Connect's cost; a table of the
  reversals made by hand that the founder has accounted for.

**The founder's rule:** recover by the reversal at Stripe ("do what you think is the best",
after the builder recommended it). **The builder's own choices:** the six grounds and their
wording; "accepted strictly before the second of the charge"; the debt is written by the
helper and not in the click; a waiting debt cannot be objected to in the app (nothing will be
taken); the note for "settled outside" needs at least a few words; the page for a refund's
take-back is its own (`/debts/...`), a dispute's stays on the dispute's page.

**What the reviewer found.** Astra said to hold it. Two of its points could have cost a host
real money: a refund that Stripe confirms and later fails would still have been taken from
her, and a reversal somebody made by hand at Stripe could have paid a debt that the app then
took in full a second time. Both are fixed as described above, and both are now in the real
check (the first with Stripe's own test card for it). It also found that the helper could
call a real refund failed (it read only the first 100 of a charge's refunds), that the
founder's answer could say "accepted" before Stripe had answered, that a lost dispute's
take-back could not be waived or settled with the books right, and smaller things. All 16
points were taken; the list is at the end of the plan.

Its second look said to hold it again, with 17 points, mostly rare races around the same two
things: a refund's failure arriving at an awkward moment (while money was being taken, or
before the app had recorded Stripe's answer), and reversals made by hand (one made before the
take-back was written was taken off twice; one meant for two take-backs; one made after it had
ended). It also found that the cap across the shares of one dispute forgot shares that were
settled or paid by hand. All taken; the list is at the end of the plan.

Its third look said to hold it once more, with 13 narrower points: a failure arriving in the
moment between a helper's reading "paid" and writing it; a take-back that had become larger
than what was left on its transfer after the founder recorded a payment outside the app; one
reversal by hand that belonged partly to an open take-back and partly to an ended one; and
several amounts and labels on the pages. All taken; the list is at the end of the plan.

Its fourth look was asked to name only what loses money, takes it twice, makes the books wrong
or tells someone something false. It named nine such cases; the plainest was a form for a part
of a reversal that, sent twice, was counted twice. All taken; the list is at the end of the
plan.

Its fifth look named nine more, mostly amounts and words on pages that did not agree with the
emails. Seven are taken. Two are not closed, on the builder's own judgment, and are written
down at the end of the plan: a case that needs two helpers with different rights at Stripe in
the same second, and a one-cent rounding in a lost dispute's take-back after a refund that
fails later. After five rounds the change goes to the pull request and to CodeRabbit.

CodeRabbit read the pull request and left nineteen points, none of them a stop. The most
useful: the set-up script for Stripe's messages did not ask for the three new kinds, so the
app would never have been told of a failed refund or a reversed transfer; and the notices said
"14 days after this message was sent" where the rule counts from its arrival. Seventeen are
taken; the two that are not are in the plan, with the reasons.

**How it was checked.** Type check, lint, the automatic tests (1030, with the sums and every
new sentence). A new real script against Stripe's test mode, `scripts/owed-check.ts`, 148
checks; what it covers, its two stand-ins and what it leaves to the rules' tests are listed at
the end of the plan. Plan 47's scripts still pass (`dispute-takeback-check` 124, with the
new checks for a waiver, a settlement and a win afterwards; `disputes-check` 72), and
`payments-check` (77).

In a browser, as the test host and as the test admin (`owed-check.ts --demo` makes the two
take-backs): the take-back's page for both, "Your earnings", the founder's list, the refund
page with its search and its estimate, a real refund of $1.00 through the form with its true
answer, and "Record as settled". That look found three things, all fixed: a doubled word, a
customer's email address in the page's address (the search now leads to an address with the
account's number), and an answer that said "nothing was given back" when Stripe had not yet
replied (the answer is now always read from what was written down).

**What cannot be tested here.** A real email going out is stood in for. A part dispute cannot
be made in Stripe's test area.

**Before going live.** The sending service's delivery reports must be switched on (step 1), or
no take-back ever gets its day. And Stripe's messages to the app must include the two about
refunds, `refund.failed` and `refund.updated`, and the one about a reversed transfer,
`transfer.reversed` (in Stripe, under the webhook's events). `scripts/stripe-webhook-setup.ts` now asks for them. Without the first two, a refund that
fails later is noticed only when the helper is about to write its take-back or to take money
for it. The helper does NOT look again at every confirmed refund on each pass: a failure of a
refund whose take-back waits for the founder, or has already ended, would then never be
noticed. Without the third, a reversal made by hand is noticed only when the app is about to
take from that transfer, or when the founder opens the take-back's page.

## The yearly statement after take-backs (plan 46, part 3a, step 2b, 22 November 2026)

**Why.** Since step 2a a host can owe a share back after a refund, and it can be taken back,
paid back by her outside the app, or carried by Connect. The yearly statement took a take-back
off "Sent to you", so a share sent in December and taken back in January made January's "Sent
to you" a minus, and a payment she made outside the app was not in it at all.

**What was built.** "Sent to you" is what was sent. A new column, "Taken back or paid back",
holds what went back from her, in the month Connect wrote it into its books. "Of that, paid
by Connect" is now "Carried by Connect": a contribution's or a tip's refund that Connect gave
from its own money, and what Connect waived of a share owed back after a call's refund or a
lost bank dispute, with its sign. On the page (`/host/statement`) and in the file. No migration.

**What was left out, and why (the builder's own judgment).** The plan also said that a
contribution or a tip refunded after collection should make the host owe her share, like a
call. That is not built: such a refund stays Connect's own cost, as before. It asks nothing
of a host, but it is not what the draft Host Agreement describes (a refund lowers her share and
the fee), so it is a question for the lawyer. Building it would mean building the take-back
machinery a second time for the contributions' own kind of refund, and the call's side alone
took five rounds of review. Such a refund can be large. It is written at the end of the plan
as a part of its own for the founder to decide.

**What the reviewer found.** Astra found the sums right and asked for five corrections of
words: "Carried by Connect" also holds what was waived after a lost bank dispute; the new
column counts by the month Connect recorded a line, not the day the money moved; "a tip is
small" was untrue; the draft agreement does describe a refund lowering the host's share; and
the plan still said this step built contributions and tips. All taken, with a sentence on the
page that the columns are a record of the year and not a balance. CodeRabbit asked for two
small things, both taken: the page now says that a contribution's or a tip's refund does not
lower "Your share", and two older lines of the plan no longer promise them for this step.

**How it was checked.** Type check, lint, the automatic tests (the sums for a call that is
taken back, paid back, waived, and a waiver taken off again; the file's columns). The real
script `scripts/statement-check.ts`, 17 checks, with a share that goes back the year after it
was sent. Not looked at in a browser: only two sentences and one column changed on the page.

## Earnings not collected for 12 months (plan 46, part 3b, 21 November 2026)

**Why.** The draft Host Agreement (7.7) says that earnings a host does not collect for 12
months are sent to her without being asked. Until now nothing was ever sent without a press,
so a host who forgot would have left her money with Connect for good.

**What was built.** The always-on helper has a loop for it. About once a day it looks at every
host who has a share whose date has come. One whose last collection that went through is more
than 12 months ago (or who never had one, and whose oldest such share is more than 12 months
old) gets a try: a line in `uncollected_tries`, written under her lock before Stripe is asked
anything. The try then runs what her own button runs (`collectEarnings`), under the try's own
id, with nobody as the one who pressed; `collections.started_as` (worked out by the database
from who pressed) says "helper". What decides is asked in the step that accepts the
collection: the account is open, the try is still open, and the 12 months hold for the shares
that are really ready, and no collection of the last 12 months is still without its answer;
the try is marked "collected" in that same step. A try that makes no collection is written
down with the reason, and the next one is at the first daily round at least seven days later. About once a
minute, in a loop of its own, the helper runs a try again that it stopped in the middle of,
and, in another, tells a host whose shares all have their answer what was sent, what the
charge was, what was not sent and what is still being checked (from 26 hours after the
collection also with something still open). Her Hosting page says beside her last collection that Connect started it.
Migration 0062.

**What was not built.** No page for the founder that lists the tries that sent nothing. No
warning before the 12 months are over. Nothing about the law on unclaimed property (in the
lawyer's file, section 22).

**How it was checked.** Type check, lint, the automatic tests (the 12 months to the moment,
the week between tries, every sentence of the message). The real script
`scripts/payments-check.ts --payouts` (all of it passes, 183 checks; section 29 is new), against Stripe's
test mode: a host at 11
months is left and at 12 months and a day is sent everything, once; one whose collection in
between sent nothing counts from the one before; a refused try is written down and tried again
after a week and not before; two helpers at once and her own button in the same minute make
one collection; a closed account and a held-back share are left; an old share that is held
back does not get a fresh one sent early; one try run by two helpers at once makes one
collection; a share that only carries the charge keeps the message back until it is answered;
her own collection whose answer was lost keeps the helper away;
the message names a transfer that did not go as not sent and an unanswered one as still being
checked.

**What the reviewer found.** Astra said "hold the merge" with nine points, all taken (the list
is at the end of the plan). The ones about money: an account closed during the accepting step;
the 12 months judged before the shares were locked; two helpers on one try; and an older
weakness in the recovery of a transfer whose answer was lost, which the button had too. Its
second look held the merge again with five points: a "no" to a repeated transfer was still
taken as final too early; a collection of the last days whose answer was lost did not count as
"collected"; two points of words; and the documents. All taken but one part of the first,
which is left as it is on the builder's own judgment and written in the plan (a "no" to the
very first request still ends the transfer at once). No third look was asked for. CodeRabbit
found seven points, all taken (the list is in the plan): among them, a notice with something
still open is now counted from the collection and goes at 26 hours; telling has a loop of its
own; a daily round that fails is tried again in ten minutes; and a failure while writing down
a "no" from Stripe no longer stops the round's other money work.

## Cancelling a new membership within 14 days (plan 46, part 3c, 26 November 2026)

**Why.** The draft Payment Terms (12.3) give a member 14 days to cancel a new membership. There
was no way to do that in the app. The plan first had only a button for the founder, for members
in the United Kingdom and Europe who write in. The founder then decided two things: the member
cancels themselves, and every member has the 14 days, wherever they live.

**What was built.** One action (`src/lib/membership/fourteen-days.ts`) with two ways in.
"Cancel within 14 days" on the member's own membership page, shown for a new membership in its
first 14 days. And a form on the founder's Memberships page for a request that came in writing,
with the day it arrived. The action refuses, with a sentence for whoever pressed: after the 14
days; someone still at the card step (nothing was paid); a membership that was resumed or is
the two people's second; a first month that has ended; a month a bank has a question about, or
whose payment has a problem; and a form drawn for another month. Calls still to come are
cancelled first, and the membership is ended only then, so no call can start and be charged
between the ending and its clean-up. Otherwise it ends the membership with a reason of
its own and runs the clean-up every ending has: the hold let go, calls still to come cancelled,
unused money back to the card. Time used and a charged late cancellation stay paid for; the
member's email names them. The sentence before joining is the new one, for everyone, with a new
version. No migration.

**What was not built.** A cancellation after the first month has ended (the founder, by hand).
Anything that works out a sum of its own. A button in the phone apps.

**What the reviewer found.** Astra said "hold the merge" with ten points, all taken, two of
them in another way than it proposed (the list is at the end of the plan). The ones about
money: a month of which Stripe took only a part would have been called "nothing charged"; a
call starting seconds after the cancellation could still have been charged; and the clock was
read before the month was locked. No second look was asked for. CodeRabbit made two points,
both taken: the first answer to that call (a refusal for 10 minutes) was not enough, so the
coming calls are now cancelled before the membership ends; and the page check requires the
founder's form before posting it.

**How it was checked.** Type check, lint, the automatic tests (the days, to the day; every
sentence of the note; a sentence for the member and one for the founder for every refusal; the
calls the note lists). The real pages and forms, in `scripts/membership-journey-check.ts` (118
checks in all): the button on a member's page, a stranger's post, a form for another month,
her own press, and the founder's form posted with another month and with a day that cannot be.
The action itself, in `scripts/member-calls-check.ts`, a journey of its own (38 checks), against
Stripe's test mode: only held; still to be paid; paid and nothing used; paid with one call used, one
cancelled late and one to come; the member's button on day 20; a written request of day 15, of
a future day, of a day before joining, and of day 14 handled on day 20; the first month ended; a
resumed membership; a second membership; a bank on the month; a payment with a problem; a call
in five minutes (cancelled) and one under way (worked out as usual); the card step; somebody else's membership; pressed twice; the sentence and its
version.

## Messages between a host and a customer, part 1: the conversation (plan 49, 26 November 2026)

**The plan:** `plans/49-messaging.md` (pull request 104). It records the founder's decisions of
26 November and the four checks by Astra. This part is merged with messages **switched off**:
nobody can send, and nothing new shows to anyone. Part 2 brings reporting and turns them on.

**What was built.**

- Two tables: a conversation for each pair of "this host, this customer", and its messages, each
  with a number that only goes up. One more of the founder's switches, which starts at off.
- The rules as plain functions with tests (`src/lib/conversations/rules.ts`): around a call both
  may write; outside one, the host if the two have talked, and the customer only while her
  latest message is less than 7 days old; the customer's switch for one host; and the limits
  (10 a minute and 100 a day for a person, 5 in a row without an answer, 20 quiet conversations
  woken in a day).
- The facts for those rules, read in one place for the pair in its roles
  (`src/lib/conversations/facts.ts`). After "End call and report" between the two, only a request
  begun after it and accepted by the host counts.
- The step that sends (`src/lib/conversations/send.ts`): both people's calendar locks first, the
  same ones blocking and booking take, then the conversation's row, then the clock. A press sent
  twice makes one message.
- The pages: the conversation (the messages, the box, the customer's switch, "Book a time", and
  for a quiet conversation "Book a call to write to her again"), the list of conversations on
  "Messages" above what Connect wrote, and the top bar's number, which counts both.
- The ways in, shown only while messages are on: "Write to …" on an agreed call's page, on the
  page after a call, and for a host beside each past customer.

**Changed against the plan while building.**

- The conversation's page is not in `scripts/journey-check.ts`'s walk as a page of its own: it
  needs a conversation. The walk has "Messages" and a conversation that is not there (not found,
  and the login first for a visitor); the page itself is in the new script.
- The list on "Messages" shows at most 200 conversations, those with something new first.
- Decision 29 of the plan said that with more than 500 new messages the older ones would count
  as shown. They do not: they stay new until the person has paged back to them. It cannot happen
  through the pages anyway (nobody can send more than five in a row without an answer).

**What the reviewer found.** Astra read the code and said "do not ship", with nine points, all
taken. None was a way to read or write in someone else's conversation; it found that side sound.
The ones that mattered: what a person had typed was lost when the conversation closed while they
typed (the box is now always there and keeps the words to be copied); a paused host could tell a
block from the customer's switch, because the two were said at different places (they are now
said at the same place); an account that closed while its own message waited could still send
it; "Show earlier" never reached the oldest of more than 500 messages; the booking button did
not ask whether her page can be opened; a form sat inside a paragraph; and several checks in the
script could have passed with broken code (they now hold the locks themselves and choose the
order of things). Not taken: the script still clears the local "too many attempts" counters at
its start and end, as the other check scripts do.

Astra then looked a second time: "ship with changes", six points, all taken, and no third look
asked for. When the server's answer to "Send" is lost on the way, the words now stay in the box
and pressing "Send" again cannot send them twice. A host whom the customer had switched off
could still tell that from a block after an "End call and report" between the two. "Show
earlier" did not move for someone whose browser had not yet said what it showed. Two people with
a conversation in each direction were named the same in both lines of the list. And in the
script: the confirmation link is opened only on the app the script was pointed at, a held lock
is always let go, and the order of two waiting steps is read from the database, not hoped for.
Not taken: calling the button "View host page" where only her page, not a free time, is
certain. "Book a time" is the founder's wording, and her page says what can be booked.

CodeRabbit then read the change and made ten points, all taken, two of them in a simpler way
than it proposed. The two it called major: a page that held the latest 500 of more than 500 new
messages would have marked the older ones as shown without showing them (a page now never marks
anything while a new message lies before its first one, whichever way it was asked for); and
after a lost answer, words that had been changed were called "sent" under the key of the first
words (a key now belongs to its words, in the box and on the server). The others: spaces inside
a message are kept on the page; a stretch asked for past the last message goes back to the usual
page; the booking button asks the booking code's own question, so not for a paused host or one
with no hours; a message is counted in characters as the database counts it; the one character
the database cannot store is taken out (CodeRabbit proposed refusing the message; nobody types
that character on purpose); after "End call and report" a request counts only when it was begun
more than a minute after the press, because the two moments are written by two clocks
(CodeRabbit proposed writing both by one clock, which would have meant changing the safety and
booking code); and in the script, one run at a time, and the top bar's number worked out on its
own.

**What the check script found.** The mark "New" in the list of conversations was never set. A
column put into an inner question by reference was written without its table's name, and inside
the inner question the bare name meant the message's own column. The automatic tests could not
see it; the script did, on its first run. The two inner questions now name the table themselves.

**How it was checked.** Type check, lint, 1,099 automatic tests (35 new, for the rules: every
case of who may write at its edges to the second, each limit, each sentence). The new script,
`scripts/conversation-check.ts`, 128 checks against the local database with real pages:
opening; both writing around a call; what is new and what has been shown, with 60 new messages
and with 600 in all; the host waking a quiet conversation and the customer not; a message that
waits while the 7 days run out; a cancelled first call; a host whose page is hidden; the
customer's switch; a block and a message in each order; each limit, also its last free place
asked for twice at once; "End call and report"; a paused and a closed account; and the founder's
switch. The scripts of what this touches, run again and passing: home, journey, ratings, safety,
booking. By hand in a browser, as the test customer and as the test host: the list, a message
each way, the words kept in the box when the conversation went quiet under them, the switch on
and off, the phone's width, and a "Send" whose answer was made to fail (the words stayed, and
the second press sent them once).

**What the checks cannot cover.** Two real people writing at the same time from two devices.

**Still open.** Part 2 of the plan. Until it is merged, messages stay off.

## Messages between a host and a customer, part 2: reporting, keeping, and switching them on (plan 49, 26 November 2026)

**The plan:** `plans/49-messaging.md`. Part 1 (the conversation) is recorded above. With this
part messages are **on for everyone** (the founder's decision: on from day one). The founder's
switch is now on the "Reports and safety" page, as an emergency stop.

**What was built.**

- **A report made from a message.** Beside each message of the other person there is "Report".
  It leads to the form that exists, with its reasons, and blocks, as every report about a person
  does. Only one of the conversation's two people can do it, only about a message of the other
  one, and only while that message still exists. It works while messages are switched off, and
  for a paused person.
- **What is kept with it** (`src/lib/safety/kept-messages.ts`, table `report_conversations`): the
  reported message, up to 100 before it and up to 50 after it, each with its number, its writer,
  its time and its exact words, and how many older ones were left out. Written in the report's
  own database step, under the conversation's lock. Not in the report's own copy
  (`reports.snapshot`), because the founder's list reads every open report whole.
- **The founder's look.** The list of reports says that messages are kept with a report and how
  many. A button, "Read the kept messages", shows them. The press is written into the record of
  admin actions in the same database step, before anything is given back; when that cannot be
  written, nothing is given back. A second look is written down again. The words are in no log,
  no email and no record.
- **The receipt after a report.** The block that follows a report can stumble after the report
  is saved. The reporter is now told what is true, always with the report's number: blocked;
  blocked but a future call could not be cancelled yet; not blocked yet; or that the block could
  not be confirmed. In the last three cases a receipt page (`/report/saved`) shows it with a
  "Block" button for that person. Before, the reporter read "something went wrong" and could
  report twice. This holds for every kind of report about a person, not only one from a message.
- **Deleting after 12 months** (`deleteOldConversationMessages` in `src/lib/retention.ts`, run by
  the helper about once an hour). The conversation's own row stays, with the customer's switch
  and the number of its last message, so a number is never used twice. What is kept with a
  report is not touched.
- **The switch.** A third box under "Stop switches": "No messages between hosts and customers
  (they can still read their conversations, and report from them)". The migration turns messages
  on once; after that only the founder moves the switch.
- **For the lawyer** (not in force, and not in the app): proposed wording for the Terms, the
  Community Rules and the Privacy Policy in `docs/legal/messages-proposed-wording.md`; a draft of
  what the founder does when a report suggests a child or exploitation in
  `docs/legal/when-a-report-suggests-a-child.md`; and the questions in `docs/for-the-lawyer.md`,
  section 8.
- Two log lines that wrote out a raw database error after a failed report (which can hold what
  the reporter wrote) now write only what kind of error it was.

**Not built, on purpose.** An email about a waiting message (the founder: not for now). New
versions of the legal documents (they would send every account back to the welcome step; the
wording waits for the lawyer). Conversations in the phone apps (the founder: later). The founder
sending anything to NCMEC or the police through the app: that is done by a person.

**What the reviewer found.** Astra read the code: "ship with changes", six points, all taken,
and no second look asked for. It found the founder's promise sound: on every path it followed,
the kept words reach the founder only after the recorded press. The six: the helper deletes old
messages without the conversation's lock, so a report could have been saved with its own message
missing from what was kept (what is kept is now read in one question, and the message must be in
it); a block that stood after the step had stumbled was followed by the clean thank-you although
the calls still to come might not have been cancelled; a stop switches form from before the new
box existed would have switched messages back on; the receipt's button took the person from the
page and not from the report (it now names only the report, and the receipt has an address of
its own, so its sentence is signed for it alone); the sentences told the phone app's users to
press a button their screen does not have; and three of the checks did not prove what they said.
From its smaller points: the script's "only these conversations" can no longer mean "all of
them", a conversation whose messages are gone says so, and two sentences in the drafts were
corrected (pressing "Report" opens the form; pausing an account emails that person).

CodeRabbit was at its limit when the pull request was opened ("review limit reached", the next
one 21 minutes away). As agreed for that case, the builder read the whole change in its place,
line by line, after Astra's points were in, and found nothing more to change.

**How it was checked.** Type check, lint, 1,109 automatic tests (10 new: the sentence a
reporter reads for each outcome of the block, with no sentence naming a button; the stop
switches form with and without the new box; messages on where no switch was ever saved, and a
saved stop read as a stop). `scripts/conversation-check.ts` now has 163 checks, 35 of them for
this part: who can report which message; what is kept, to the message, for the last message of a
long conversation and for one in its middle; that the report's own copy and the founder's list
hold none of the words; the look written down before anything is given back, nothing given back
when it cannot be written, a second look written again; a message that goes between "it is
there" and the keeping; deleting after 12 months with what is kept untouched and the next number
never an old one; a report made with messages switched off, by a paused person; the "Report"
links, the form and the receipt in the real pages. The scripts of what this touches, run again
and passing: retention, safety, ratings, journey. By hand in a browser: as the test customer,
"Report" beside the host's message and the form it opens (not sent, because a report blocks, and
the two test accounts must stay as they are); as the test admin, a report made from a message
between two throwaway people: the page held none of the kept words before the press, the four
messages after it with the reported one marked, "kept messages read" in the record, and none of
the words in the page again after loading it anew; and the third stop switch.

**What the checks cannot cover.** Two real people writing at the same time from two devices. A
real report to NCMEC. The helper deleting a message that is really a year old.

**Before Connect opens to real people** (the founder's, not code): register with NCMEC; have the
lawyer read the proposed wording, the procedure and section 8 of `docs/for-the-lawyer.md`; choose
a contact address for the police. And one change that was found on the way and is still open:
"End call and report" blocks only when the form after it is sent, while the written rules say it
blocks at the press (plan 49, "Found on the way").

## Cancelling within 14 days: a press in time can always be finished (plan 46, part 3c, 26 November 2026)

**Why.** "Cancel within 14 days" works in steps: a look, then the coming calls are cancelled,
then the membership is ended. If the database failed for one call, nothing was ended and the
member was asked to press again. A next press after the last of the 14 days was refused as too
late, and the button was gone: the member had pressed in time and was left with cancelled calls
and a membership that ran on. CodeRabbit found this while reading the phone apps' plan (pull
request 107). It needs the database to fail at that very moment, so it is rare.

**What was built.** The first press that passes every rule is written down on the membership
before anything is cancelled: its moment, its month, and for the founder's form who entered it
and the day of the request (migration 0065, four columns on `memberships`). With that on
record, a later press by the member is not asked about the 14 days again, and the founder's
form has the day filled in. Every other rule is asked again at the later press. The helper
finishes such a request by itself, as whoever asked it, after leaving the press a minute. The
member's page keeps the button, and says from which day it counts. The founder's Memberships
page lists what is not finished and what stops it. A press made while the month's money was
being taken, which was also answered "try again in a minute", is on record in the same way.
All of it is in `src/lib/membership/fourteen-days.ts`; the full account is at the end of
`plans/46-part-3-money-owed.md`.

Whoever asked first stays who asked: a later press only finishes the request, and never
changes whose it was or its day. The button cancels the calls of its own month only.

**What the reviewer found.** Astra said "hold the merge" with eight points, all taken (the list
is at the end of the plan). The ones that mattered most: a retry could have cancelled a call
booked from the next month; a request could vanish from the founder's list exactly when the
first month ended and the founder was needed; a later press could change who had asked and on
which day; and the founder could still read "Nothing was changed" after calls had been
cancelled.

**How it was checked.** Type check, lint, the automatic tests (8 new: the request on record,
its month, who asked, the sentences). `scripts/member-calls-check.ts`, journey 11 (77 checks,
39 of them new), against Stripe's test mode, with a trigger of the script's own that makes the
database refuse, or take two seconds, to cancel one call: a press on the last day finished on
day 15; the helper finishing one by itself, behind an older one that a rule stops; the
founder's form finishing a member's request and the other way round; two presses at the same
moment; a month that ends first, the membership ended later by the host, and "Settled by
hand"; a press during the taking of the money; a press that was too late. The whole of that
script once (303 checks at the time). The real pages in `scripts/membership-journey-check.ts`
(125 checks, 7 new).

**What the checks cannot cover.** A real database fault in the middle of a real press. The
helper's own loop over many days (its job is called directly, with the clock moved).

CodeRabbit made seven points, all taken (also listed there). The ones that changed what the
app does: a request that ran out of its month stays on the founder's list until the founder
presses "Settled by hand" (new; it writes a line on the founder's record and moves no money);
the member's page says that a request is on record also while a rule stops it; and the check
no longer moves the clock for anybody else's data in the shared test database.

**What was not built.** A cancellation after the first month has ended (still the founder, by hand, also when a
request in time is on record). The phone apps' button (plan 45, part 13c), which will use the
same piece of the server.

## A tip or a contribution refunded after collection is owed back by the host (plan 50, part 1, 26 November 2026)

**What the founder decided.** "The host also pays, connect shouldn't pay for this." Until now a
tip or a contribution that Connect refunded after its host had collected it was paid entirely
from Connect's money, and she kept her share.

**What was built.** The plans are `plans/50-giving-back-after-collecting.md` (the rulebook) and
`plans/50-part-1-gifts-owed-back.md`.

- The founder's refund of a collected tip or contribution no longer writes a line of
  "Connect's own money". The line is marked "after collection". When Stripe confirms it, the
  share shrinks (her share and our fee, in proportion), nothing is booked as Connect's cost,
  and **the share gets a refund line of its own** in `refunds`, done at once, with her share
  before and after and what it lost.
- From that line the take-back that calls already have does the rest: the helper writes what
  she owes (never more than was sent, never more than is left on the transfer), she is told on
  her Messages page and by email, has 14 days from the notice's arrival and "I think this is
  wrong", and then the app takes it out of her transfer at Stripe. Without a published Host
  Agreement accepted before that payment it is written down and told, and waits for the
  founder.
- Where the take-back's code asks about "the payment", a share of a tip or a contribution
  now answers through its contribution (the host, the charge, Stripe's total of refunds, the
  words "a tip for the call on ..." and "a contribution to ..."). A lost bank dispute over a
  contribution compares Stripe's total of refunds with the app's before it works anything
  out, as a call's already did.
- A refund Stripe confirms and later says failed is undone as a call's is: the share is whole
  again, the take-back is called off, what went back is written back once under the
  contribution's payment, and the contribution's line is over ("failed"). It is not sent
  again by itself.
- The founder's form for a share that was sent says what the host will owe at most and how
  it is taken. A form drawn before she collected and pressed after it refunds nothing.
- The host's pages say that a refund by Connect would make her owe her share back; her
  project's page shows what was really sent beside her share as it now stands; the yearly
  statement's explanation is put right.
- Lines written the old way keep the old treatment to their end.

**What was left out.** A button for the host herself to give money back after collecting
(Astra's check of the first plan: "not ready"; the reasons are in the rulebook). A member's
time given back after collection (part 2). The phone apps.

**Known, and left as it is.** The contribution machine's own follow-up of an unanswered
refund is weaker than a call's and could, on a part refund, pay a customer twice; it is so
today for every contribution refund, and this part adds no new try (a fix of its own was
proposed). What a host had already paid for a refund that then failed is not sent back by
the app.

**What the reviewer found.** Astra checked the rulebook ("not ready": the host's own give-back
was taken out), then this part's plan ("not ready", the idea sound: reworked), then the code:
"merge after fixes", seven points. Six were taken (a take-back and another refund of the same
gift could each start while the other was unanswered; a failed refund whose two records did
not fit was half undone; a refund with no line on its share that failed late was never
noticed and would have held up later take-backs; the form could be sent without saying what
it showed, and showed 5.00 where 4.75 was sent; two sentences and two email links; the
checks). One is written in the plan and left: it needs a line written the old way, which
exists only in test data. CodeRabbit then found three more, all taken: the form promised a
smaller take-back for every part refund; refunds held up by a take-back could fill the
helper's batch of 50; and a take-back that was already written was still taken while
Stripe's total of refunds was not the app's (now it is not, for a call's refund too).

## "End call now": ending and reporting are two things, and the money settles by itself (plan 51, 26 November 2026)

**The plan:** `plans/51-end-call-now.md`. It answers what plan 49 found on the way ("End call and
report" blocked only when the form after it was sent, while the written rules said it blocked at
the press).

**What the founder decided (26 November 2026).** "ending call and report should be 2 separate
things. instead of 'End call and report', it should probably be 'End call now' then the options
for report and block."

1. One button in the call, "End call now". It ends the call for both at once and nobody can
   rejoin.
2. Right after it one screen with "Report [name]", "Block [name]" and "Neither". Reporting still
   blocks.
3. For a booked call: "if host pressed the end ... charged based on the minutes ... if customer
   pressed it, his entire booking time is still charged".
4. "Available now" calls keep their own rule (the time both were in the call). The rule of
   point 3 also holds for a call paid from a membership.
5. Nobody decides by hand: "a better automatic way ... instead of me manually deciding it". If
   the customer reports the host after the call ended, he is charged only for the minutes that
   happened. A host's report changes nothing about the money. A report can only lower a charge.
   Nothing goes on the review list because of the button or a report.
6. A plain "End call now", with no report and no block, does not close the messages between the
   two.
7. A guard against a customer who reports again and again to save money: the founder asked for
   one ("maybe after 3 consecutive times or something like that we freeze his account? not sure
   what's the best algorithm"), said that someone who does it once in a while must not be
   caught, and then: "do what you think is the best".

**What is the builder's own choice, and can be changed by the founder.**

- **The guard (decision 16 of the plan), all of it.** Look at the customer's last 5 booked calls
  (this one and the 4 others nearest to now; only calls that were really charged or that carry a
  lowered report of his, never "available now" calls or calls that cost nothing). If 3
  of the 4 before it ended with him pressing "End call now", reporting the host, and having the
  charge lowered by that, this report does not lower the charge. Not "3 in a row", which one
  cheap normal call would reset. A report about a host whom another person has also reported,
  from a call with her that was really paid for, is lowered and not counted. Past the line nothing
  lowers the charge. No automatic freeze: the founder is told once when the line is crossed
  (3 of 5), and decides. The customer is told at once when a report does not lower his charge.
  **What it cannot stop:** two cheap, real, booked calls push two old ones out, and then a report
  lowers a charge again. Someone set on it can keep paying less on about three calls in five.
  Each time he reaches 3 of 5 again the founder is told again; pausing the account is the
  founder's answer.
- **What "his whole booked time" means.** The time the host was really in the call before he
  pressed, plus the rest of the booking. Not the minutes he waited for her. If the host was not
  in the call when he pressed (her connection ended more than 60 seconds before), the rest is
  not charged either: a customer who waits for a host who never comes and then presses the red
  button pays nothing. Pressed before the booked start, it is charged as his cancelling at that
  moment would be. Astra's check points out that this is less than "his entire booking time"
  when she came late. That is so, on purpose; the founder can ask for the stricter reading.
- **Only a customer who was told.** The words a customer ticks when he books now say the rule
  (a new version of them, "2026-11-d"), and so do the confirm-and-pay step and a member's booking
  page. A booking made under the earlier words is charged by the host's time, whoever ends the
  call: its customer agreed to nothing else. Only the booking's words decide this, never the page
  or the address a press comes from.
- **The guard counts the switch, not the dollars.** A report counts when it changed a call from
  "the whole booking" to "the minutes", whatever that saved in the end.
- **No sentence promises an amount before it is known.** Whether the host was in the call at
  the press is only known when the call's record is final, so the pages say "the whole booked
  time is charged: ... and, if [the host] was in the call at that moment, the rest of the
  booking".
- **What a customer at the line can infer.** A report about a host whom somebody else has also
  reported is not counted. A customer who stands at the line can see from his next call's screen
  whether an earlier report was counted, and so learn that somebody else has reported one of
  those hosts (not which, not who). Closing this fully would mean dropping "does not count".
- **Saying openly that a report lowers the charge.** The screen after the press tells a customer
  who ended the call: "If you report [name], this call is charged only for the time it lasted."
  Hiding it would leave someone who was really treated badly believing they must pay for the
  whole booking. It also tells a dishonest customer how to pay less, which is what the guard is
  for. The founder may prefer it unsaid.
- **The host is never told that she was reported.** Her pages say only which rule the charge
  follows.
- **Ratings, the automatic follow, the tip box and the project box stay off** for a call ended
  with the button, as before. "Book another call" and "Write to" stay on after a plain end.
- **Calls ended with the old button** keep their place on the review list and the old cut for
  messages.

**What was built.**

- **The press** (`src/lib/safety/calls.ts`). It takes the call's row first, the row that adding
  time, cancelling and closing the room also hold, and then writes when, who, and in which role
  (`calls.endedNowBy`, new: "host", "customer", or "customer_untold" for a customer whose
  booking's words never said that it costs the whole booking). If a press is already written, the answer says
  whose it was: ended by you, ended by the other person a moment earlier, already over, or not
  open yet. No payment is marked for review. The room is then closed by the helper's own step,
  and no screen says "nobody can come back in" before the video service has confirmed it.
- **The amount in one place** (`src/lib/payments/owed.ts`, with the rules in
  `src/lib/payments/ended.ts`). The helper's first look, the taking of the money, the member's
  call and the call's own page all ask it. A charge that includes "the rest of the booking" is
  written with the reason `customer_ended`.
- **The customer's report** (`src/lib/safety/end-report.ts`, called inside the report's own
  database step). It writes on the call when the report was made and what it did:
  `minutes`, `minutes_uncounted` or `whole` (`calls.endReportAt`, `calls.endReportEffect`, new).
  The money step holds the same row, so a report comes before it or after it, never in the
  middle. After the money was taken a report changes nothing by itself.
- **The guard** (`src/lib/safety/end-guard.ts`), a plain function with tests at its edges.
- **The booking words.** A new version ("2026-11-d") with one more point: "If you end the call
  yourself with 'End call now', you pay for your whole booked time: the time the host was in the
  call, and the rest of your booking." A member's booking now records which words its page showed.
- **A hold that is recorded after the press** only counts when Stripe dates the bank's approval
  before the press. One without a date used to be kept for the founder's review; with nobody
  reviewing, it no longer counts, and is let go.
- **The screens.** The call room's button and its question, which says what the press costs the
  person who presses. A new page, `/calls/[id]/ended`, with who ended the call, what that means
  for the money, and the three choices, each with what it does. The call's page says who ended
  it. The report form says what a report does to the charge. The founder's report list says how
  the call ended.
- **Messages.** Plan 49's decision 21 was rewritten: a call ended with "End call now" counts
  like any other call; only a call ended with the old button still cuts the two off.
- **A bank dispute's evidence** has its own true sentence for a whole-booking charge.
- **The phone app** (still paused, not in any store): the button, its question, and a new screen
  with the same three choices; on the server one new reading and one new step ("Block" from that
  screen, which names only the call). The old step's address still answers.
- **For the lawyer** (not in force, not in the app): proposed wording for the four documents in
  `docs/legal/end-call-now-proposed-wording.md`, and the questions in `docs/for-the-lawyer.md`,
  section 25. **The documents in the app still describe the old button.** They are drafts; a new
  version would send every account back to the welcome step, so the wording waits for the
  lawyer, as with messages.

**What the reviewers found.**

- **Astra on the first draft of the plan: "not ready", twelve points.** The ones that changed the
  most: a customer had never agreed to pay for a whole booking (so the booking words now say it,
  and only bookings made under them are charged that way); a press just after the old end, while
  added time was being saved, could have been told "too late" (the press now holds the call's
  row); "ended" is not "both are out" (no screen says so before the video service confirms it);
  a hold that lands after the press, and a report made before it lands; reports made newest
  first; calls that cost nothing pushing reports out; the customer's message saying "is blocked"
  before the block existed; and the phone app having no way to the choices later.
- **An automatic security check of the commits: four points, all taken.** Another person's
  report only counts from a call that was really paid for; calls that cost nothing are not among
  "his last 5"; what a customer sees must not depend on other people's reports; and the button's
  old address must not decide the charge (a customer could have paid less by sending the press
  there).
- **Astra on the plan and the code together: "not ready", fifteen points.** Eleven taken, among
  them: a member's booking recorded words its member may never have seen; a host in the room at
  the press could be read as absent when he pressed in the first second; a hold recorded after
  the press was judged by our own clock; a payment that could never be paid counted as "can
  still change"; reports that were not lowered on calls that cost nothing cleared the guard;
  sentences promised "the whole booking" before that was known; a block that stands was shown as
  proof that every call was cancelled; the phone was left without the choices when the video
  service fails; and several checks would have passed with the protection broken. Four not
  taken, each written into the plan under "What stays as it is": the helper's first look, which
  can let a hold go outside the step that holds the call (as it always could); a charge recorded
  as failed that Stripe later reports as made; the two readings behind "may these two write"
  (only the old button could fall between them); and a backlog of unsettled calls reported after
  newer ones were settled.
- **Astra's third look, at what had changed: "not ready", eight smaller points.** Six taken: a
  new member booking sent without the words' version was recorded under the earlier rule; a host
  who joined in the very second of the press was read as absent; the backlog case, where the
  builder's reason for leaving it had been wrong (a customer's history is now read in the order
  in which calls came into it, by report or by charge, not by when they took place); six
  sentences that were still wrong in an edge case; the other person's screen offering "join
  again" when the server did not answer, a slow video service leaving the phone without the
  choices, and a too-old copy of the app not learning that the other person had ended the call;
  and the sentence under "You have blocked". Two not taken, both in the plan under "What stays as
  it is": a hold recorded in the very instant of the press, and a card step cancelled at Stripe
  and not yet tidied away. Astra was not asked a fourth time: the points had become edge cases
  of edge cases, and the pull request's own reviewer reads the whole change next.

- **CodeRabbit read the whole pull request (#111): five points, four taken.** The booking words
  said "you pay for your whole booked time" with no word about a press before the booked start,
  where the page after it can say "nothing is charged" (the words now add: "If you end it before
  its booked start, that is charged as cancelling it at that moment would be"). "The amount is on
  the call's page a few minutes after the call" was wrong for a call ended early: the record is
  final after the BOOKED end. The page after the press called the money "settled" while a charge
  for added time was still waiting. And a customer could have been shown the host's account name
  where a host has no page (now "the host", as everywhere else). Not changed: its one "major"
  point, that the phone's question is fixed when it opens while the server judges the press by
  when it is confirmed. The question shown before the start was reworded for exactly that in
  Astra's third round ("Ended before its start, it is charged as cancelling it would be; once it
  has started, your whole booked time is charged"), so what is shown holds on both sides of the
  start.

**How it was checked.** Type check, lint, 1,162 automatic tests (new: the rule for "the rest of
the booking" at its edges, the guard at 2 and 3 of 5 and with a sixth call, a report that does
not count, every sentence in every case it is shown in, and the bank dispute's text), and the
phone app's own lint, types and 102 tests. A new script, `scripts/end-now-check.ts`, with 103
checks against the local database, the running app and Stripe's test area:

- who pressed is what was written: a second press, the other person in the same moment, a press
  after the room closed, before it opened, on a cancelled call, by a stranger, and during time
  that was added a moment before;
- the money with real holds and real charges at Stripe: the host ends (her 10 minutes, $13.33);
  the customer ends (the whole $40.00); the host came 2 minutes late ($37.33); the host never
  came (nothing, and the hold let go); an "available now" call ($12.00); under 50 cents (nothing);
- the edges in our own record: the host had left 5 minutes before; her connection dropped 40
  seconds before; a press before the start under both cancelling rules; time added, then ended,
  by each of the two; a booking made under the earlier words;
- the report: it lowers a real charge at Stripe to $13.33; one after the host's press, one by the
  host, one from her page, one after the money was taken, one about a call that was never paid,
  and a second one for the same call change nothing; a call ended with the old button keeps its
  review and its ceiling;
- the guard: 2 of 5; 3 of 5 with the founder told once, in the app and by email, with no detail
  of a report; the next one not lowered and the customer told at once; normal paid calls pushing
  old ones out; "available now" calls and calls that cost nothing not doing so; reports made
  newest first; three reports in the same moment; another person's report counting only from a
  call that was really paid for;
- the screens, read from the real pages as the test host and the test customer: the three
  choices with what each does, who ended the call, what it costs, that the host's pages never say
  she was reported, the button's old address, and "nobody can come back in" only once the room
  is written down as closed.

The scripts of what this touches were changed to the new rules and run again, all passing:
`safety-check`, `extend-check`, `member-calls-check` (a new journey: the member ends, the host
ends, the member ends and reports, the member ends before the start), `conversation-check`
(journey 9: a plain end closes nothing, a block does, the old button still cuts), `payments-check`
and `refunds-check` on the shared test database; `app-room-check` and `app-calls-check` on a
scratch database of their own.

By hand in a browser, in two test calls between the test host and the test customer: the
customer joined, pressed "End call now", read the question ("Your whole booked time is still
charged, except time the host was not in the call"), confirmed, and landed on the page with the
three choices; the report form opened from it said what a report does to the charge (it was not
sent, because a report blocks, and the two test accounts must stay as they are); "Neither" led to
the call's page, which said who ended the call and still offered "Book another call" and "Write
to". The host did the same on the second call ("You are paid for your time up to now"), and her
page of the first call said that the customer ended it. The browser has no camera, and each
person was alone in the room.

**Tried with two people in one call, after the merge (27 November 2026).** Two browsers on one
computer, the customer in one and the host in the other, both in the same room and each seeing
the other's tile (no camera picture: only one of the two browsers has a camera). The customer
pressed "End call now": he landed on the screen with the three choices, and within about four
seconds the host was out of the room and saw "This call has ended." with a link to her own
screen ("Cory Customer ended this call for both of you"). On a second call the host pressed, and
the customer was put out the same way and read "You pay only for the time Hana Host was in the
call up to that moment". Both calls were closed about two seconds after the press, and opening
the call's page again offered no way back in. One thing seen: the person who did not press is
not taken to the screen with Report / Block / Neither by itself; they get there through a link
that is named "See the results".

**What the checks cannot cover.** A real call between two people on two devices, far apart, with
camera and sound (the try above was two browsers on one computer). The phone app's new screen on a phone (the app is paused; its code is typed,
linted and unit-tested). Whether "the host was in the call when he pressed" reads right on a bad
connection. The helper taking the money a real day later (the scripts move the clock).

**Before Connect opens to real people** (the founder's, not code): the four draft documents still
describe the old button, and wait for the lawyer's words (`docs/legal/end-call-now-proposed-wording.md`,
`docs/for-the-lawyer.md` section 25). The app and its helper must be put out together: an older
helper would charge a call that a customer ended by the minutes.

### After the merge: the other person's screen, ratings, and both reporting each other (27 November 2026)

Three points that came out of the try with two people and of the founder's questions about it
(`plans/51-end-call-now.md`, decisions 25 to 27).

- **The person who did not press now lands on "Report", "Block", "Neither" by itself**, on the
  website and in the phone app. Before, only the presser's screen went there; the other person
  saw "This call has ended." and a link named "See the results". The screen goes on once the
  server says the call was ended for both, and only for someone who has been in the call on
  that screen (`src/app/calls/[id]/call-room.tsx`, `mobile/src/app/room/[id].tsx`). Someone
  still at the camera check keeps a link, now named "See what you can do now".
- **Both people can rate a call ended with "End call now"**, under the usual rules (2 minutes
  together inside the booked time, a final record, 7 days). Before, neither could, which made
  the button a way to never be rated. The rating opens a few minutes after the BOOKED end, not
  after the press: the call's record is final only then, and the charge reads the same record.
  The page with the three choices says so. The tip box, the project box and the automatic
  follow stay off; the tip box used to follow the rating's state and now has its own line
  (`src/lib/ratings/rules.ts`, `ratings.ts`, `src/lib/contributions/tips.ts`). A call ended
  with the old button stays without ratings.
- **The founder's list of reports says when the two reported each other**: "Both reported each
  other from this call" (or "this request"), or how many reports the other person has made
  about the reporter from somewhere else. Open and closed reports count. Nothing follows from
  it automatically, and the money still goes by who pressed (`openReports` in
  `src/lib/safety/reports.ts`, `reportedBackWords` in `report-words.ts`).

**Why both people get the choices.** Who pressed says nothing about who behaved badly. A report
punishes nobody by itself, blocks the two from each other, and changes money in one case only
(the customer's report after his own press, which has its guard). So a false report gains
nothing, and hiding the choices from the one who did not press would sometimes hide them from
the victim.

**Astra's check (Codex, effort high): "not ready", 15 points, 4 of them medium.** Taken: the
screen could miss going on when its own asking near the end of a call learnt of the press
before the video service put the person out (now one step that follows the server's answer,
however it was learnt); a retry after a lost connection could pull someone back who had already
gone to another page (the step now lives and dies with the call screen); the plan claimed the
phone app already took the other person on, which was true only for the presser (now built);
a new check would have moved an average another check relies on (it has its own people now);
two reports from one request were called "something else"; the id of a call was compared as it
was spelt; and five checks that would have passed with wrong code were made sharper (time
after the press is not time together; a room closed at the press does not open the rating
early; the tip box is asked for itself; a closed report counts; her report changes nothing
about his charge, compared before and after). Not taken, and why: the call's own page, opened
later, still leads to the results ("See the details") rather than to the three choices, and
the plan now says so; a call ended with the old button goes on the same way, and none can be
made any more; the results page says "you can rate this call a few minutes after its booked
end" before it is known whether the two were together for 2 minutes, as for every call.

**Checks.** 1,165 automatic tests, lint and types; the phone app's lint, types and 102 tests.
Against the local database and the running app, after Astra's points were in:
`ratings-check` (all passed, with 9 new checks), `safety-check` (all passed, with 7 new),
`end-now-check` and `tip-check` (all passed).

**Tried in two browsers, both in one call.** The host pressed "End call now". Her screen and,
within a few seconds and with no click, the customer's screen showed the three choices; his
said "Hana Host ended this call for both of you" and, under the choices, that he can rate her a
few minutes after the booked end. "Neither" led to the call's page, which said the same about
rating and showed no tip box. Not tried: the phone app on a phone, and the founder's list in a
browser (it is covered by `safety-check` and the word tests).

## A tip's or a contribution's refund can no longer be paid twice after a lost answer (plan 50, part 1, follow-up, 27 November 2026)

**What it is about.** Not a new feature and no decision of the founder's: a weakness Astra
found on 26 November while reading plan 50, part 1, left there and fixed here. When Stripe's
answer to a refund of a tip or a contribution was lost, the app's follow-up could wrongly
conclude "it was not made" and send the refund again an hour later. On a part refund the
contributor could then get the money twice.

**What was built.** The follow-up now works as a call's refund already did
(`plans/50-part-1-gifts-owed-back.md`, "The refund's follow-up, hardened"):

- whoever sends a refund first has 30 seconds to do so, as one request; after that it is
  left to the helper, so the helper never has to guess whether a first request is still on
  its way;
- when the helper repeats the request, it no longer believes the answer as it comes back
  (Stripe returns the first answer, which can be out of date): it asks about the refund by
  its own number and books what it is now;
- when Stripe says "no" to the repeat, the helper first searches Stripe's complete list of
  that charge's refunds. A refund that is there is booked once. Only if it is not there is
  the refund owed again;
- after 23 hours, when nothing can be repeated, "not on Stripe's list" only counts after 24
  hours. Until then the refund stays open and is looked at again;
- and as a last safeguard: before a refund is ever sent a second time, the app looks at
  Stripe's list for the first sending. If it is there after all, it is booked and nothing
  is sent. (Added after Astra's review: it covers two helpers working at the same moment,
  and the Stripe library quietly sending a request twice.)

Nothing else behaves differently. No change to the database.

**How it was checked.** Type check, lint, 1,162 automatic tests. A new journey in
`scripts/contribution-check.ts` (17 checks, real refunds in Stripe's test area, with the
script answering in Stripe's place only where the test area cannot be made to refuse). The
main case was first run against the old code, where it failed as feared: the contributor got
5.00 twice. With the new code the contributor gets it once. The whole script with `--payouts`, and the
call's own `owed-check` and `refunds-check`, were run again and pass.

**Astra's review** said "merge after fixes", with eight points: four taken (among them the
last safeguard above), four left and written down with the reason
(`plans/50-part-1-gifts-owed-back.md`, at the end). The ones left were so before this change
and are the same for calls.

**What the checks cannot cover.** A real lost answer from Stripe and a real refusal of a
repeat: both are made up by the script, in the place where Stripe's answer comes in. Two
helpers really working at the same moment: the script sets up the state they would leave.

**Left for later.** A membership's pay-back has the same weakness in its follow-up
(`src/lib/membership/recover.ts`). It was not asked for here and is proposed as its own fix.

## A member's time given back by Connect after the host collected (plan 50, part 2, 27 November 2026)

**What it is.** Until now a member call's time could be given back only until the host had
collected her share of that call; after that nobody could, the founder included. The plan is
`plans/50-part-2-member-time-owed-back.md`.

**What was built.**

- The founder's refund page (`/admin/refund`) also finds a member's calls. With a ground and
  a sentence the founder gives time back, before or after the host collected.
- After collection the money for that time always goes to the member's card, never into the
  membership again: time that is free again could be booked a second time, and the month's
  one charge cannot carry the host's share of it twice (Stripe sends no more from a charge
  than was charged). Before collection nothing changes.
- The line that `giveTimeBack` writes in `refunds` then carries what a card refund's carries
  (her share before and after, what it lost, its place). From it the take-back that exists
  does the rest: notice, 14 days, "I think this is wrong", then a reversal of that call's
  transfer at Stripe. For a member's call the Host Agreement is proved by the time of the
  month's charge, and its line "stands" without a refund at Stripe.
- A form drawn before the host collected and pressed after it gives nothing back. The same
  press again answers with what the first did. The founder's answer says that it was the
  member's time and that its money is owed to the member's card.

- Nothing is asked of the host before the member's money has really gone back to their card:
  her take-back is written only then, and it is not taken while a pay-back that failed after
  all is owed again, or while a bank dispute keeps it from being sent.
- A month's pay-back that Stripe confirms and later says failed is noticed now (for every
  pay-back of a month, not only these): it is owed again and sent again by the month's job.

**What the reviewer found.** Astra checked the plan ("not ready": time that is free again
could be booked twice from one payment, so after collection the money goes to the card) and
the code ("merge after fixes", five points, four taken). Left, with a task of its own
proposed: the month's pay-back can be sent twice when its answer is lost and the repeat is
refused; it is so today for every pay-back of a month.

**Known, and left as it is.** Connect carries the amount until the host's share is back (as
for a card call). A bank dispute lost on a part of the month while a pay-back of that month
is on its way can be worked out a little differently than a moment later (so today). The
founder's page action itself is not pressed by a check. The phone apps have none of it.

## A membership's pay-back can no longer be paid twice after a lost answer (plan 20, follow-up, 27 November 2026)

**What it is about.** Not a new feature and no decision of the founder's: the weakness that
the entry on a tip's or a contribution's refund (plan 50, part 1, follow-up, two entries
up) left for later. When Stripe's answer to a membership's pay-back was lost, the
app's follow-up could wrongly conclude "it was not made" and send the pay-back again an hour
later. A pay-back is nearly always a part of the month's charge, so the member could then get
the money twice.

**What was built.** The follow-up now works as a call's refund and a tip's or contribution's
refund already do (`plans/20-memberships-part-1-the-money.md`, "The pay-back's follow-up,
hardened"):

- whoever sends a pay-back first has 30 seconds to do so, as one request; after that it is
  left to the helper, so the helper never has to guess whether a first request is still on
  its way;
- when the helper repeats the request, it no longer believes the answer as it comes back
  (Stripe returns the first answer, which can be out of date): it asks about the refund by
  its own number and books what it is now;
- when Stripe says "no" to the repeat, the helper first searches Stripe's complete list of
  that charge's refunds. A refund that is there is booked once. Only if it is not there is
  the pay-back owed again;
- after 23 hours, when nothing can be repeated, "not on Stripe's list" only counts after 24
  hours. Until then the pay-back stays open and is looked at again;
- before a pay-back is ever sent a second time, the app looks at Stripe's list for the first
  sending. If it is there after all, it is booked and nothing is sent;
- the hour before a second sending starts when the "no" is written down.

The search of Stripe's list is now one piece of code for contributions and memberships
(`src/lib/payments/refund-tries.ts`). One more small thing, from Astra's review: a pay-back
that cannot be sent right now (its month has an action without an answer) no longer takes a
place among the 50 the helper tries per round. Nothing else behaves differently. No change
to the database.

**How it was checked.** Type check, lint, 1,168 automatic tests. A new journey (29) in
`scripts/membership-check.ts` (33 checks, real refunds in Stripe's test area, with the
script answering in Stripe's place only where the test area cannot be made to refuse or
fail). The journey was first run against the old code, where the main case failed as feared:
the member got 5.00 twice. With the new code the member gets it once. The checks added
after Astra's review were each run once against code broken on purpose in the matching
place, and each failed as it should. The whole script (507 checks) and the contribution's
own journey 19 were run again after the last change and pass. So was the collecting journey
of `scripts/member-calls-check.ts`, which came in with plan 50, part 2 while this was being
built: there the script only says that a pay-back failed, and the next try now finds the
refund Stripe had really made and books it, where it used to pay a second time. Its check
now says so.

**Astra's review** (gpt-6.2-astra, effort high) said "merge after fixes", with five points:
three taken (the batch above, and stronger checks: the order of things with a slow search, a
refund of the same line and another try, a refund that fails while a line waits on it), two
left and written down with the reason (`plans/20-memberships-part-1-the-money.md`, at the
end). Of the two left, one is being built by plan 50, part 2 (a pay-back that fails days
after Stripe confirmed it), and one is the same for calls and contributions and is proposed
as its own fix for all three (a helper that stands still for over an hour at one exact
step).

**CodeRabbit** answered "Review limit reached" on pull request 116, so by the standing rule
the diff was read line by line by me in its place. Two small things came of it, neither a
change in behaviour: an import in `recover.ts` made plain, and the shared search's comment
now also names the other reason a new try can exist since plan 50, part 2 (a confirmed
refund that failed later; it is failed on Stripe's list and is passed over). The pay-back
journey was run again afterwards and passes.

**What the checks cannot cover.** A real lost answer from Stripe and a real refusal of a
repeat: both are made up by the script, in the place where Stripe's answer comes in. Two
helpers really working at the same moment: the script sets up the state they would leave.

**For going live.** The app and its helper are put out together: a sender from before this
change has no last moment for sending.


## An account paused by the app itself, and an average from 5 people that is a rolling one (plan 52, 27 November 2026)

**What it is.** Two things the founder asked for on 27 November 2026 (`plans/52-automatic-pause.md`).

**1. The rating average.** It is shown once 5 different people's ratings count (before: 3), then
moves three people at a time, and it is now a rolling average: only the most recent whole groups
count, as many as hold at most 50 people. A bad start can be repaired, and a good past no longer
hides a bad present (`shownAverage` in `src/lib/ratings/rules.ts`). In use.

**2. A pause the app makes by itself. Built, and SWITCHED OFF.** The helper looks about every 10
minutes for accounts that reached one of two lines (`src/lib/safety/auto-pause.ts`, the numbers
and sentences in `auto-pause-rules.ts`):

- *Reports:* 5 different people reported the account within 90 days, each had a call with it in
  that time that was really paid for, and they are at least 1 in 10 of all the people it had
  paid calls with in that time. A report does not count when its reporter's account is closed,
  when the two reported each other, when a bank took the call's money back, or when a person on
  the team closed it. Money the host gave back does not take a report out.
- *Ratings:* an average of 2.0 or lower from 11 or more different people, counting paid calls
  only. At 2.5 or lower the person gets a warning email (each role has its own), and a pause
  comes no sooner than 14 days after that email was really sent.

The pause is the founder's own (`pauseByItself` beside `pauseUnderage` in
`src/lib/safety/reports.ts`). The person is told the rule, never who reported or rated them and
never a number of their own; the founder gets an email with the numbers. Lifting a pause is a
fresh start (`user.auto_pause_from`): earlier reports and ratings no longer count, and "Lift the
pause" now lifts only the pause the page showed. Whatever a round acts on is counted a second
time inside the step that pauses or warns.

**Why it is switched off.** A pause ends the account's memberships and monthly contributions for
good. Told so, the founder wrote "instead of ending the memberships, maybe we should pause the
memberships". Until that is built, the helper runs the round only where `AUTO_PAUSE=on` is set.
Nothing else waits for it.

**Whose decisions.** The founder's: an automatic way, harder to reach than the first proposal,
low ratings as a second reason, 5 people for an average, memberships paused rather than ended.
Every number and detail is the builder's: 5 people, 90 days, 1 in 10, 2.0 from 11 people, the
warning at 2.5 and the 14 days, the 50 people of the rolling average.

**Reviews.** The automatic security check found three things, all taken (ratings of free calls
counted; a count made out of date by a lifted pause; a host could pay complaints away by giving
money back). Astra (Codex, effort high) said "not ready" twice, with 22 and then 18 points; what
was taken and what was not is at the end of the plan. Left as it is, and said to the founder:
one person with five accounts that each pay for a call can have a host paused. CodeRabbit: 10
points, 9 taken (among them: a dispute on added time, a warning for each role, "11 people"
where the groups of ratings make "10" untrue); the one not taken is at the end of the plan.

**Checks, after the last fixes.** 1,176 automatic tests, lint and types.
`scripts/auto-pause-check.ts` (new, 54 checks, all passed): the fifth reporter pauses; eleven things
that take a report out and three that must not; the share; a customer is paused like a host; an
admin and a closed account never; lifting, a second press, and a page showing an older pause;
the warning, an email that never left, the 14 days, a call across the fresh start; a count that
no longer holds at the moment of the pause. `ratings-check` (its part about averages rewritten
for 5 people) and `safety-check` (pause and lift by hand, against the running app): all passed.
The account page's new sentence was read in a browser.

**What was not tried.** The helper running the round by itself (it is switched off; the check
script calls the same function). The founder's page with a paused account, in a browser.

**Before it is switched on** (the founder's, not code): memberships paused instead of ended (the
next piece of work); the lawyer's answers in `docs/for-the-lawyer.md` section 26 (a machine
deciding, what the Terms must say, five accounts of one person); a real support address, since
writing to it is the only way to appeal.

## Messages in the phone apps: the plan (plan 45, part 17b, 27 November 2026)

**What it is.** A plan only, on the founder's word ("build the plan for now"). Nothing was
built, and the phone build stays paused. The plan is
`plans/45-phone-apps/17b-messages-between-two-people.md`; the build plan's list of parts and
part 12 (notifications) each got a line that points to it.

**What it says, in short.** The apps get a fifth place at the bottom, "Messages", with the
list of conversations and a number; one conversation's screen with the box, "Report" beside
each message, "Block", the customer's switch and a button to book; "Write to …" on an
accepted request; and, once notifications exist, "You have a new message." on the phone.
Every rule of who may write when is plan 49's, asked of the server each time; the app holds
none. It needs only parts 01 to 09, which are built.

**What the reviewer found.** Astra checked it twice. First "not ready", 16 points: among
them, a message whose answer was lost could later be called "not sent"; the switch for the
apps and reporting contradicted each other; the answer could give away what the website
hides; a second message could lose the only alert; after a report whose block failed the app
had no way to block. Then "ready with changes", 8 smaller points. All are worked in or
answered; the plan's last section lists each. CodeRabbit had reached its limit of reviews
on pull request 118 and was not waited for; the builder read the whole change once more
instead (three small things put right, listed in the plan).

**Open, and the founder's.** Whether the fifth place, the nameless notification and its
switch are wanted as planned. (Settled the same day: the app words one sentence differently
from the website, not "Book a call to write to Hana again", which a store could read as
selling messages, but "You can write to Hana again around your next call." The founder was
asked and left it to the builder; the website keeps its words.) And three things a store
will ask about: a real support address, who reads reports and how fast, and that Connect has
no filter on what people write (Apple's rule asks for one; only its review shows whether
report, block and limits are enough). The last is in the lawyer's file too.

**Found on the way.** The website's own box can say "What you wrote was not sent" after an
answer that never came, when the conversation closes before Send is pressed again; the
message may have been sent. A small change of its own, proposed, not made.

## A helper that stood still can no longer send an old refund request (plans 20 and 50, follow-up, 27 November 2026)

**What it is about.** Not a new feature and no decision of the founder's: the one point the
two entries above left for a fix of its own, for all three kinds of refund at once (a call's
refund, a tip's or a contribution's refund, a membership's pay-back). Two helpers work at
once. The first reads that a refund request is still unanswered and then stands still for a
long time (its machine was put to sleep, say). Meanwhile the second helper finds out that
the request was never made, and the money goes out again as a new request and is paid.
Then the first helper wakes up and sends the old request, and Stripe pays that too. The
customer has the money twice and the app's books show it once.

**What was decided** (`plans/50-part-1-gifts-owed-back.md`, "A helper that stood still",
with the reasons and what was looked at and not built):

- A helper's repeat of a refund request now only leaves from a look at the request that is
  a moment old. As the last things before it sends, the helper looks once more (that look
  waits, 8 seconds at most, for anybody who is writing an outcome down at that moment),
  then reads the clock: if more than 5 seconds have passed, it stood still, and it sends
  nothing. The next pass, a few seconds later, looks afresh. The repeat itself is sent
  with a limit of 10 seconds, and the Stripe library is told not to send it again by
  itself.
- That cannot close the last instant between reading the clock and the request leaving, or
  the Stripe library's own second sending after a closed connection. Nothing in the app
  runs after its own last check. So what is left is at least made known: a helper that
  holds a refund Stripe made, while the app's books carry no refund or another one for
  that money, changes nothing, writes it to the error log, and sends every founder one
  email with the money, Stripe's number for the refund, what Stripe shows for it, what the
  books have, and what to compare.
- Not built: a regular comparison of every charge's refunds at Stripe with the app's lines.
  It would ask Stripe for a list per refunded charge again and again, for a case that needs
  several unlikely things at once.

One piece of code for all three, in `src/lib/payments/refund-tries.ts`
(`repeatFromFreshLook`, `sayIfRefundNotInBooks`), used by `src/lib/payments/jobs.ts`,
`src/lib/contributions/recover.ts` and `src/lib/membership/recover.ts`. One line in
`src/lib/payments/operations.ts`: the step that books an outcome takes hold of the
action's own row before it writes anything, so that the helper's look waits for it. No
change to the database's tables and nothing a customer or a host sees.

**What stays as it is, and is named.** The last instant, above. If the waking helper dies
before it hears Stripe's answer, or the database cannot be reached at that very moment,
nobody is told. A call's refund that Stripe paid although the app calls it failed is not
repaired by the app: the founder's email says not to refund it again before looking. A
tip's, a contribution's and a membership's money that is still waiting to go out again
repairs itself: the next try finds the refund on Stripe's list and counts it. If the money
had already gone out again and both refunds stay paid, the second amount is Connect's cost.

**How it was checked.** Type check, lint, 1,179 automatic tests, the build. New cases
against Stripe's test area in `scripts/membership-check.ts` (journey 29, part 11),
`scripts/contribution-check.ts` (journey 19, part 8) and `scripts/owed-check.ts` (part 11,
a call's refund). The script takes hold of the request's own row in the database and first
makes sure the helper's look is really waiting for it; then it keeps the row too long (the
helper sends nothing), or writes "not made" while the helper waits (the helper sees it and
sends nothing), or writes "not made" in the instant the request leaves (Stripe pays, the
books stay as they are, each admin gets one email). All three scripts pass (49 checks in
the membership journey, 26 in the contribution's, 154 in the call's script). The cases
that go through the helper were also run against the follow-up code as it is on main, and
fail there (11 checks in the membership journey, 7 in the contribution's, 6 in the call's
part): the old request reaches Stripe from a helper that stood still, a call's customer is
paid for a refund the app calls failed, and no email is written. Because the
step that books an outcome changed by one line for every kind of money action, the whole
of `membership-check`, `contribution-check`, `payments-check` (77 checks) and
`refunds-check` (112) were run with that line in and pass.

**Astra's review** (gpt-6.2-astra, effort high), two rounds, both "merge after fixes". The
first: seven points, among them a look that could wait for ever on a row somebody holds
(now 8 seconds at most) and a false alarm for a call. The second found the guard right and
had six points, all on the email and the checks; they were settled by one change of idea
(the email asks whether the books carry this refund, not whether the request was called
"not made"). One point not taken, with the reason: storing a refund's number so that a
lost email can be tried again later. Both rounds are written out at the end of
`plans/50-part-1-gifts-owed-back.md`.

**CodeRabbit** could not read pull request 121: its limit of free reviews was reached, with
the next one an hour away. As agreed for that case, the builder read the whole change in
its place (every call of the new notice in the ordinary, successful path; the order of
locks; the email's words) and found nothing to change. After that read, the whole of
`membership-check` (522 checks) and `contribution-check` (309) were run once more on the
final code and pass.

**What the checks cannot cover.** A machine that really stands still: the script holds a
row in the database instead, which is where the helper's last look waits. A real refusal
from Stripe and a real lost answer are made up by the script in Stripe's place, as before.
Two helpers really running at once: the script writes what the second one would write.

**For going live.** Nothing new to set up. The email goes to every admin.

## A paused account pauses its memberships; the pause by the app is switched on (plan 53, 27 November 2026)

**What it is.** Until now every membership of a paused account ended for good. The founder:
"instead of ending the memberships, maybe we should pause the memberships"
(`plans/53-memberships-paused-with-an-account.md`). Now, in the same step as the account's
pause, each membership it has (as a host and as a member) is paused with the reason "one of the
two accounts was paused" (`pauseForAccount`, `pauseMembershipsOf` in
`src/lib/membership/state.ts`). The month is settled exactly as after an ending
(`src/lib/membership/ending.ts`): coming member calls cancelled at no charge, the time not used
in a month that was paid for paid back to the card, a month that was only held given up. The
member keeps their place, their own price and their own time, and resumes by themselves once
the account's pause is lifted; they get an email then (`liftPause`). Resuming is a new agreement
and a new month, as from any pause, and waits until the old month is settled.

An invitation nobody accepted still ends. A closed account, a block, a suspended host and a
bank dispute still end a membership for good. Monthly contributions to a project still end with
a pause.

**The pause the app makes by itself (plan 52) is switched on.** The `AUTO_PAUSE` switch is gone;
the helper runs the round about every 10 minutes. Before it was switched on, the shared test
database was looked at (read only): nobody in it is at either line.

**Also changed.** The tidying-up after any pause ends only requests and calls that were there
at the moment of the pause (a booking made after a lift is never ended by it). A cut in a
host's hours leaves a membership alone that was paused or ended in the same instant.

**Whose decisions.** The founder's: memberships are paused, not ended, and after that the
automatic pause is switched on. The builder's: everything else (which memberships, the money as
after an ending, who is told what, that resuming is the member's own step, that contributions
still end).

**Reviews.** Astra (Codex, effort high): "not ready", 14 points; 11 taken, 3 not, with reasons
at the end of the plan. CodeRabbit: see the pull request.

**Checks.** The automatic tests, lint and types. `scripts/membership-check.ts`: journey 14 (now
expects a pause for a paused account) and a new journey 27 against Stripe's test area: paused
not ended, the member keeps their terms, the money back and the books agreeing with Stripe, a
held month let go, an invitation ended, the emails, no resume during the pause or before the
old month is settled, the lift and its email, the resume, a late clean-up beside a resume, a
second pause in the new period, a member who never resumes at the month's end, the member's
own account paused, and an ending after such a pause. The whole membership check, `safety-check`
and `auto-pause-check` were run again after Astra's points.

**What was not tried.** The pages in a browser (the member's page and the host's member list
with a membership paused this way). The helper running the automatic round by itself for days.

**Before real people use it** (the founder's): the lawyer's answers in `docs/for-the-lawyer.md`,
sections 26 and 27; a real support address.

## A paused account pauses its monthly contributions (plan 54, 27 November 2026)

**What it is.** The founder: "should monthly contributions be paused too instead of ended?",
then "Yes, pause them too" (`plans/54-contributions-paused-with-an-account.md`). Until now a
paused account ended every contribution it had. Now a monthly contribution that has begun
waits: it is marked with the moment of the pause (`contributions.account_paused_at`, migration
0071), a payment of it that was not taken is given up and its hold let go, and no month is
written while the mark stands (`src/lib/contributions/account-pause.ts`, `monthly.ts`). When
the pause is lifted, in the same step, the months whose day passed are skipped for good, the
mark is cleared, and the contribution is charged again by itself from its next day; the
contributor is told at the pause and at the lift, each time with the way to stop. A
contribution made once, a tip, and a monthly one still at its first card step end as before.
A closed account, a block, a suspended page, the end of the project and a bank dispute still
end a contribution.

It works like the founder's projects switch (plans/25, choice 13), with a mark of its own; a
month is written only when neither mark stands.

**Whose decisions.** The founder's: paused, not ended, and carrying on by itself after the lift
(the builder's suggestion, accepted). The builder's: which contributions, the skipped months,
who is told what, the helper's two nets.

**Reviews.** Astra (Codex, effort high): "not ready", 12 points; 9 taken, 3 not, with reasons at
the end of the plan. CodeRabbit: see the pull request.

**Checks.** The automatic tests, lint and types. `scripts/contribution-check.ts`, journey 15,
against Stripe's test area: paused not ended, the hold let go and the taken month untouched, a
single payment ended, the emails' words, no month while paused, the lift with a skipped month,
the next month held again with the saved card, a host's pause with the real lift, both accounts
paused, stopping while paused, the helper's two nets, and both marks together. The whole
contribution check, `safety-check`, `auto-pause-check` and the membership journeys about a
paused account were run after Astra's points.

**What was not tried.** The pages in a browser.

**For the lawyer** (`docs/for-the-lawyer.md`, section 27): charging again after a pause without a
new yes from the contributor.

## After a pause with an account, a member comes back at their old price (plan 55, 27 November 2026)

**What it is.** Resuming a paused membership has always given the member the host's membership as
it is on that day. Since plan 53 a membership can be paused because one of its two accounts was
paused, which the member did not choose. The founder: "members keep their old prices when they
resume yes?" (`plans/55-old-price-on-resume.md`). Now a member who resumes after a pause with an
account comes back with the time they had, at the lower of two prices: the one they had and the
host's member price of that day, exactly the sum a renewal does. After any other pause nothing
changes. One rule, `resumeTerms` in `src/lib/membership/rules.ts`, is used by the page that
shows the terms and by the step that writes the agreement and the new month
(`src/lib/membership/join.ts`).

**How it came up.** The builder had told the founder that a paused member "keeps their price".
The code did not do that; CodeRabbit's point on plan 53's wording brought it out, the founder
was told, and asked for it.

**Whose decisions.** The founder's: the old price is kept. The builder's: only after a pause
with an account; the lower of the two prices; the old time as well.

**Reviews.** Astra (Codex, effort high): "not ready", 6 points; 4 taken (among them: a page left
open could record a yes to other terms than the ones it showed, so the page now sends what it
showed and the step checks it), 2 not, with reasons at the end of the plan. CodeRabbit's review
limit was reached, so the builder read the whole change again instead.

**Checks.** Unit tests for `resumeTerms`. `scripts/membership-check.ts`, journey 27, against
Stripe's test area: the host raises her price and halves the time during the pause, and the
member comes back as they were, with an agreement that says so; she lowers her price, and the
next member gets the lower one with the time he had. Journey 26: an ordinary pause still gets
the host's membership as it is then.

**What was not tried.** The resume page in a browser.


## A time a host keeps for one person (plan 56, 28 November 2026)

**What it is.** The founder: "a feature where Hosts can make a time just for one specific
customer" (`plans/56-a-time-for-one-person.md`). On "Your calendar" a host picks someone who has
been her customer in a call, a start and a length. That is a kept time (a new table,
`kept_times`, migration 0072). While it is open nobody else can ask her for anything that
touches it: `takenAsHost` in `src/lib/booking/bookings.ts`, the one place that says what others
may ask of a host, now also returns her open kept times, so the open times on her page, a
member's booking and a call "now" all follow, and so do the phone apps, which were not changed.
The yes to an older request and more time in a call under way look at kept times themselves.
The person is told once (a message and an email), sees a box on the host's page, and books
through a link that carries only the kept time's id. Booking it is an ordinary request in
everything (price, card step, identity rule, limits), except that the call is fixed in the step
that sends it: at once for a free call, when the card is saved for a paid one. She can remove a
kept time as long as it is not booked.

The host's yes (`accept`) was split so that its inner work can run inside a step that is already
running; an ordinary request is accepted exactly as before. One rule, `keptTimeToBook`, says
whether a kept time can be booked right now, for the box, the booking page and the sending.

**Whose decisions.** The founder's: a host can make a time for one specific customer. The
builder's: everything else (who it can be for, that it is booked at once, the usual price, the
limits of 10 and 2 and 90 days, that weekly hours and time off do not limit it, no helper job,
members book it as an ordinary request, nothing in the phone apps yet). The founder was asked
about a special price for a kept time and has not answered; the usual price is used.

**How it was built.** By a terminal Claude paid from the founder's API credit (a first build and
one round of corrections, about $16), with the desktop session as the checker: it wrote the
plan, read every change, ran the checks, looked in the browser and took the reviews.

**Reviews.** Astra's check of the plan: "ready with changes", 8 points and 2 smaller; what was
taken and what was not is at the end of the plan. Astra's check of the code: "ready with
changes"; it found no fault with money, double booking or who can see a kept time. Its two
must-fix points (two pages could promise a booking that would then be refused) and six of its
seven smaller ones (an email that could come too late, two sentences, three checks that could
not fail) were taken; one was not (what an older ordinary request's page says after the host
keeps that time for someone else). CodeRabbit's review limit was reached on the pull request,
so the checker's own reading of the whole change stands in its place; it found nothing more to
change.

**Checks.** Unit tests for the rule of the start, the limits and the sentences. A new script,
`scripts/kept-time-check.ts`, against a database of its own and Stripe's test area: keeping a
time outside and inside her hours and in her time off; what a stranger, the person, a real member
and a call "now" can ask for; a stranger with the link; a link with another start and length;
the call fixed at once, free and paid; the emails; every refusal when keeping; removing, also
while the person is at the card step; the person taken elsewhere while entering the card; the
yes to an older request and to a call "now"; more time in a call under way; a pause and a block.
It deletes what it made, also at Stripe. Lint, types and the automatic tests.

The checker ran the new script and the older ones for booking, a call "now", more time and
member calls on the shared test database: all passed. In a browser, as the test host and the
test customer: keeping a time on the calendar page, the box on the host's page (and none for a
visitor who is not signed in), and the booking page with its own sentences.

**What was not tried.** Entering a card in the browser for a kept time (the script plays the
paid booking against Stripe's test area). The phone apps: nothing was changed there, and a
kept request opened in the app at its card step still reads "enter your card to book the
call" after the kept time was removed (saving the card then ends the request safely). (A paid kept request that the fixing itself
refuses after every look has passed is played by the script since the first round of
corrections: an account is paused in the middle of the step.)

**For the lawyer** (`docs/for-the-lawyer.md`, section 29): a kept time is booked without a second
yes from the host at that moment.

## The phone apps, parts 09a to 20: the whole build (plan 45, 27 to 30 November 2026)

**What it is.** The iPhone and Android apps, built from one set of code in `mobile/`, on the same
server and the same database as the website. Parts 01 to 09 have their own sections above. From
part 09a on, each part wrote what was built into its own plan, under "As built", and nothing
here. This section is the one record of the rest: it says what was decided and points to each
part. The rulebook is `plans/45-phone-apps-the-build.md`; the parts are in `plans/45-phone-apps/`.
**Every part of plan 45 is merged,** the three parts of deleting an account among them (19, 19b
and 19c; their paragraphs are below). Part 20's walk on the phones was begun on 30 November 2026 (money
owed back, a bank dispute, and deleting an account); the rest is still to do. It is written into
part 20's plan, under "As walked".

**What was decided.**

- *The rule for the apps* (the founder, 20 and 27 November: "keep the first reading"). Nothing in
  the apps is about a project, a contribution, a diary or a tip: no screen, sentence, link, entry
  or notification. A host's money from them is counted in full on her earnings screen as "Other
  earnings", a group without a name. A thing about a call is shown as it truly is. Words a person
  at Connect typed freely are not sent to the apps.
- *The switches,* turned on the founder's page without a new app version: memberships in the apps
  (on, use only, off; born off), tips in the apps (born off; no tip screen is built), "available
  now", messages (born on), and the oldest version of the app still allowed. A thing that is off
  is not shown and is refused by the server. Part 19 added one more, for the website and the
  apps together: "Delete my account", born off.
- *The founder's own decisions on the way:* a notification "Connect has written to you." and a
  bank dispute's own page in the apps (27 November); "Other" minutes for more time, asked from 2
  minutes before the end (28 November); a time kept for one person stays in the apps (29
  November); a link from the app to a project's page waits for the court's ruling in the Apple
  case (27 November).

**What was built, part by part.** Each line names the pull request; the part's plan has "As
built", what was tried on the phones, and the reviews.

- **09a**, what was already built, put right (#126): plan 51's "End call now" screens walked on
  a phone; six faults put right, three of them words about a project that reached a phone.
- **The iPhone app builds** (#127): Stripe's kit needs dynamic frameworks.
- **09b**, during the call (#128, and "Other" minutes in #130): a locked phone, connection
  grades, more time, the chat.
- **09c**, the connection check (#129): the app's check sends the camera's picture and starts
  only when pressed.
- **10**, after a call (#131), and **10b**, refunds (#134).
- **11**, "available now" (#135): its first step only. A period has a name and the place that
  started it, on the website too. "Available now" on a locked phone is not built.
- **12**, notifications (#139, #140, #141): the rows, the sending loop, the phone's side. Nothing
  is really delivered until the founder's accounts exist.
- **13**, memberships for a member (#136); **13c**, "Cancel within 14 days" (#137); **13b**, a
  host's memberships (#138).
- **14**, becoming a host (#142, #143, #144): the profile, social accounts by hand, the photo.
- **14b**, outside pages (#145): the payout account from the app; for proving an account by
  signing in, the server's half only.
- **15**, a host's hours (#146); **15b**, a time kept for one person (#147).
- **16**, a host's earnings (#148); **16b**, money owed back (#149); **16c**, a bank dispute's
  screen (#151).
- **17**, contacts and following (#150); **17b**, messages between two people (#153).
- **18**, the account page (#152).
- **19**, deleting your own account: the request and the lock (#154); **19b**, settling the
  money (#155); **19c**, removing the person's details (#157). See the three paragraphs below.
- **20**, the whole journey: the sweep that keeps projects and tips out of the apps
  (`scripts/app-sweep-check.ts`), the list of everything the app can ask
  (`src/lib/app-door/addresses.ts`, held by a test on GitHub), the rule "an answer may only
  grow" in `mobile/README.md`, and this section. The sweep's first run passed 72 checks, and
  `tip-check --payouts` passed 151, both before Astra's look at the code. After the changes that
  look asked for, `tip-check --payouts` passed 153; and with every part merged the sweep passes
  72 again (it has part 19's screen among its reads now).

**Part 19: deleting your own account, the request and the lock (#154).** Written from the plan's
last revision and the merged code; the plan (`plans/45-phone-apps/19-deleting-your-account.md`)
had no "As built" section of its own when this was written.

- *What it is.* A person deletes their own account, on the website (`/account/delete`, which
  can also be read signed out, as the page Google asks for) and in the app (a screen reached from
  Account and from the "18 and terms" step). Both stores require it. **Nobody sees it yet:** it
  sits behind the founder's switch "Delete my account", which is born off and stays off until
  the lawyer has answered (parts 19b and 19c are merged since).
- *The one idea.* Deleting is the founder's own closing of an account, done by the person
  themselves, with one more mark that never comes off (`deleted_by_owner_at`). So every gate that
  refuses a closed account refuses this one, and the founder's "Open again" refuses it too. Much
  of what the plan first wanted to do differently from a closing was not built: every coming call
  is cancelled at no charge, as the Terms (24.1) say, and nothing is worked out per call; a
  person who deletes during a call is put out of it, and is told so before the press.
- *Who can, and how.* Whoever is signed in with a confirmed email address, a paused account and
  one whose terms are out of date included. The account is always the one that is signed in:
  nothing sent can name another. The press needs the tick "I understand that this cannot be
  undone", the password, and the code of a second step where the account has one. An admin's
  account is refused.
- *What the screen says.* What happens now (calls cancelled, memberships ended, signed out
  everywhere), what is removed later, and sentences that are the same for everyone about debts,
  deadlines and bank disputes. For a membership still inside its 14 days it shows the
  membership's own words and the way to its page; the deletion asks nothing in the member's
  name. In the app a host reads her uncollected earnings as two true totals, with nothing that
  says what they came from, and no debt or dispute is listed there.
- *Reviews.* Astra read the plans of the three parts together and said "not ready" three times,
  then found part 19 ready; each revision is at the end of the plan. Its points for this part:
  the account must be chosen by the server alone, a second step must be asked for, someone with
  old terms must still be able to delete, and the 14 days must be said in the membership's own
  words.
- *Checks.* `scripts/app-delete-check.ts`, and part 20's sweep reads the screen as one of the
  app's reads.
- *Not in this part:* a deleted host's last earnings (part 19b) and the removal of a person's
  details about 30 days later, with its second email (part 19c).
- *For the lawyer* (`docs/for-the-lawyer.md`): whether "cancelled at no charge" is the wording
  to keep when a customer deletes shortly before a call.

**Part 19b: settling the money when a person has deleted their account (#155).** Written from the
plan's last revision (`plans/45-phone-apps/19b-settling-money.md`), section 30 of the lawyer's
file and the merged code. Still behind the switch that is off.

- *A host's last earnings reach her without her.* Maya deletes her account with $29.36 ready and
  $31.16 not ready yet. Once a day the helper sends what is ready to her own payout account at
  Stripe. Nobody signs in and nobody at Connect presses anything. No collection charge is taken,
  and 25 cents or less is sent too, as the Host Agreement (7.7) says. She is told by email each
  time, only of what Stripe has confirmed. Her own press, and the founder's button, are refused
  for an account its owner deleted.
- *Money that cannot be sent* (a payout account never finished, a bank dispute holding the
  share) stays in the books as owed to her, and is tried again every day. Her payout account at
  Stripe is left open; the app never closes it.
- *Money she owes back does not go away.* A take-back runs on as before: the notice by email,
  14 days from its arrival, then the taking at Stripe. She can no longer press "I think this is
  wrong", so she writes to support, and the founder enters her email on the take-back's page
  **with the day and time it arrived**; that moment counts. Money taken after an objection that
  arrived in time is not given back by the app: it goes onto the founder's list.
- *"Owed by hand".* A new list on the founder's debts page, one line for each amount the app has
  worked out and cannot send by itself. The app moves no money for these and works nothing out:
  the founder pays by hand and closes the line with a note.
- *The founder's choices (30 November 2026).* A debt that first begins after a host's details
  are removed is carried by Connect: the founder calls it off, and nothing of hers is kept "just
  in case". The founder's own "final collection" for an account the founder closed no longer
  takes the 25 cents either. The earlier rule stands (26 November): Connect never pays for a tip
  or a contribution, so a take-back for one of those is never called off, also after a wipe.
- *Reviews.* Astra read the plan four times with parts 19 and 19c ("not ready" three times, then
  "ready with changes"); the last revision made the plan smaller, not bigger.
- *For the lawyer:* section 30. How long unsent money may be kept; whether her payout account
  and her email address may be kept while something is open; whether an email to support is a
  fit way to object; who should carry a debt that begins after she has left.

**Part 19c: removing a person's details (#157).** Written from the plan's last revision
(`plans/45-phone-apps/19c-wiping-an-account.md`), section 31 of the lawyer's file and the merged
code (`src/lib/profiles/wiping.ts`). Still behind the switch that is off.

- *When.* Ben deletes his account on 1 December. His screen and his email promise that his
  details are removed within 30 days. The helper looks once a day and takes an account from 29
  days after the deletion, so the first removal always starts inside the promise.
- *What goes at that first round, always.* His sign-ins and password, his photo, a host's page
  and hours, follows, notes, blocks he made, the messages he wrote, requests that never became
  a call, the note he typed when booking, the texts of refund requests, the name on his ID, a
  project's words and pictures, and the text of every email to him or filed under a record of
  his. Stripe is asked to delete his saved cards and what an ID check collected.
- *What stays, without his name.* The records of calls and money, reports, the founder's record
  of actions, ratings as rows, acceptances of the legal documents, and the marks that the
  account is closed and was deleted by its owner. The other person of a past call sees "A
  deleted account". When nothing is kept any more, his name and email address are emptied and a
  last email says so, once.
- *What holds a wipe.* While something of his is open, three things are kept until it is
  closed, and only these: his name and email address; the records of that one payment or call;
  and, for a host with an open bank dispute, her shown name. Each case lets go by itself.
  "Open" is: a payment not finished (a hold, a refund on its way); a host's earnings not yet
  sent, any cent; a collection Stripe has not answered; money a host owes back that is not
  settled; a bank dispute; a refund request with no answer; a membership month not finished; a
  request to cancel within 14 days that is on record; an open line on "Owed by hand" that names
  him; what the helper still has to write down after a refund or a lost dispute; and a tip's or
  a contribution's payment marked for Connect to settle by hand (nothing in the app clears that
  mark). A case about a payment keeps the details of both of its people.
- *The founder's choices (30 November 2026).* A membership month that a lost bank dispute froze
  for good does not count as open. A debt that begins after the wipe is Connect's (part 19b).
- *Not built, on purpose.* The end dates far away (3 years for reports and pauses, 7 years for
  money records; nothing reaches them before 2029, and they wait for the lawyer's numbers).
  Anything that recognises a person who comes back with the same email address: the address is
  freed, and it gets a new, empty account. A bank dispute that arrives after the wipe is
  answered with a proof that has no name of his and says that the account was deleted.
- *Reviews.* Astra read the plan four times with parts 19 and 19b, then the code. After its
  look at the code the sentence on the screen and in the email was widened, so that it is true
  for a customer whose details are kept for a host's take-back on his payment.
- *For the lawyer:* sections 4 and 31. Whether 30 days may be promised; what must be erased
  after all and how long each kept thing may stay; a longest time for an open case; the proof
  without a name; a returning person. **The founder turns the switch on only after a lawyer has
  looked at sections 4, 30 and 31.**

**Checks for the three parts together, on the merged code.** `app-delete-check`: 230 passed, with
payouts and real test money at Stripe. Beside it: `dispute-takeback-check` 124, `payments-check`
185, `refunds-check` 114, `app-refunds-check` 60, and part 20's sweep, `app-sweep-check`, 72.
On a phone, the request and the lock were walked (part 20's plan, "As walked"); the two wipes
were not yet.

**What the reviewers found.** Astra read every plan before it was built and every part's code
after; CodeRabbit read each pull request, and where its limit was reached the builder's own
reading stood in its place and said so on the pull request. Each plan ends with the points, what
was taken and what was not. In short:

- *09a:* five looks at the code, "not ready" each time, narrower each time; the looking was
  ended when what was left was older behaviour of the website. *09b:* two looks. *09c:* "not
  ready", four points and six smaller.
- *10, 10b, 11:* "not ready" at the first look each (five, six and eight points). Most were
  about a screen after a slow or lost answer.
- *12:* the plan and each of its three pieces "not ready" at first: retries, a look before each
  sending, a phone's registration tied to its sign-in.
- *13:* "not ready", ten points. *13c:* "ready". *13b:* "not ready", six points (a pause must
  name the offer its row showed).
- *14:* its three pieces "not ready", then twice "ready with changes". *14b:* "ready with
  changes"; proving an account by signing in is not switched on in the app, because a plain test
  address cannot prove the hand-over to the app.
- *15:* "not ready", six points (a change that would touch a member is refused under the
  calendar's lock). *15b, 16, 16b, 16c, 17:* "ready with changes".
- *17b:* the plan twice, the code-level plan (five points) and the code (six points): a send
  whose answer was lost, and what a report's receipt may do.
- *18:* five points on the plan, four fixes in the code.
- *20:* the plan, "ready with changes": a check must prove that the hidden thing really
  happened, and compare what the phones are told before and after, not search for words. The
  code, "ready with changes": the sweep could still pass with a leak (the first reading was
  taken after the project existed, too many fields were left out of the comparison, the
  host's earnings were checked only as a sum), and the address test could miss a route.
- *The plans themselves* (27 November): five rounds, in which the builder first let the rule
  for the apps grow into "a phone must behave as if the other money did not exist". That was
  withdrawn; the account is in the build plan.

**What could not be tried.** A real camera and microphone; two real phones in two places; a
phone call coming in during a call; headphones; a weak mobile connection; a notification that
really arrives, on a locked screen, with its sound; the iPhone's screen reader; Stripe's own
pages inside the Android test phone's browser until its first-use screen was passed; proving a
TikTok or Instagram account from the app (it needs Connect's real address and the apps' real
identities); and what Apple and Google say to memberships and to messages, which only their
review shows. **Part 16b's and part 16c's screens were walked on the Android test phone on 30
November 2026,** after they were merged, with a take-back and a bank dispute written for the
walk by `scripts/walk-fixtures.ts`: a "waiting" take-back with no objection button, a "told"
one with "I think this is wrong" pressed, a dispute's screen with "Fight it" chosen, and a
membership month's dispute read with the apps' memberships switch off. Neither was looked at on
the iPhone, and nor were part 16 and part 17b. What was walked and what is still to do is in
part 20's plan, under "As walked".

**Where the app is not the website,** as it stands after part 18:

- *Left out to keep the 4.9%:* projects, wholly; tips; and memberships while their switch is off.
- *The founder's tools, on the website only:* the admin pages.
- *On the website and in email only:* messages "From Connect" (the phone says "Connect has
  written to you." for a few kinds); the yearly statement (the app says where it is); everything
  about a contribution or a tip, money owed back and bank disputes about them included.
- *Opened on the website from the app:* the legal documents, the Host Agreement among them. The
  one exception is the Identity Check Notice, whose text is shown inside the app.
- *Said in the app as "done on Connect's website for now":* proving a TikTok or Instagram account
  by signing in, and a host's photo taken from TikTok.
- *Not built:* signing in with Google; sharing the phone's own screen in a call; "available now"
  on a locked phone; Apple Pay and Google Pay (a decision for the founder).
- *Built, not switched on:* notifications.

**The builders' own choices that nobody has confirmed.** The small ones about wording and layout
are in each plan under "The builder's choices (small, unconfirmed)" (parts 15b, 16, 16b, 16c, 17,
17b and 18). These are the ones that change what a person can do or is told:

- *Part 06:* a customer can have at most 5 paid requests at the card step at one time, and can
  start at most 20 in 24 hours, on the website too.
- *Part 09a:* a call that cannot go ahead (one of its two people may no longer act, or the host's
  page is suspended) is cancelled free before its start, whoever cancels, on the website too.
- *Part 09c:* the connection check starts only when pressed.
- *Part 12:* a notification names nobody and nothing; the only choice a person has is the
  reminders switch that exists, and the phone's own settings.
- *Part 13b:* in "use only" and in "off" a host still sees her members and can pause or end each
  one. A host's copy of the email "the membership has ended" no longer names a member's bank
  dispute.
- *Part 13c:* the last day of the 14 days is written as a day "(UTC)"; showing it as a moment in
  the reader's own time is proposed, not built.
- *Part 14:* the Host Agreement is opened on the website and accepted in the app with its name
  and version; the yes before a first photo is kept on the phone only.
- *Part 16b:* a notification about a membership month's take-back is made in every position of
  the membership switch.
- *Part 17:* a paused person sees nobody as "available now" in the app.
- *Part 17b:* "Messages" as a fifth place at the bottom; the alert "You have a new message.",
  on at first, with a switch of the person's own; the apps' own switch for messages, born on.
- *Part 18:* the reminders switch also stops the phone's reminders, and the app says so in a
  sentence of its own.

**For the founder and the lawyer.** The list of what stands between this build and the two
stores, with who can do each point, is in `plans/45-phone-apps/20-the-whole-journey.md`, "The
list for the founder, brought up to date". The lawyer's points are in `docs/for-the-lawyer.md`.

## Earnings wait for the host: the 12-month send is switched off (plan 59, 30 November 2026)

**What it is.** Since plan 46, part 3b, the helper collected for a host with an open account who
had not collected for 12 months. The founder: "if hosts never collect the money (what she earned
or tips) the money should just sit with us until the host collects"
(`plans/59-earnings-wait-for-the-host.md`). Now the helper's daily round
(`src/lib/payments/uncollected.ts`) looks only at hosts who deleted their own account (plan 45,
part 19b, unchanged). A host with an open account is never sent anything without her press, and
the founder's final collection for an account the founder closed is as before. The 12 months and
everything that counted them are out of the code, and so is the option "only for an open
account" in `collectEarnings`, which only that collection used. No change to the database or to
the phone apps' own code.

**What was already started.** A collection the helper started before is still told to its host.
A try that was written down and not run ends with "nothing".

**The words.** The draft Host Agreement, section 7.7, no longer speaks of 12 months: "While your
account is open, we do not send them to you ourselves: they wait until you collect them." The
email about a collection Connect started, and the line beside one on the website and in the
phone apps, now say what happened and that "Connect no longer does this".

**Whose decisions.** The founder's: the money waits; a deleted account and a closed account are
as before; nothing promises the 12-month send. The builder's: the draft Host Agreement was
edited in place (no real host has accepted it; a new version would send every host back to
accept again); section 7.7 now also names long-uncollected money beside the law on unclaimed
property; old collections keep a true sentence.

**For the lawyer.** `docs/for-the-lawyer.md`, section 32: money held with no end date and the
law on unclaimed property. Section 22 is marked as switched off.

**Checks.** Type check, lint, and the unit tests of the changed files. Updated and **not run**
in this change: `scripts/payments-check.ts` (journey 29, rewritten: an open account is left
alone after 12 months and after three years, her own press then collects with the usual charge,
a closed account is not touched, a left-over try ends with nothing, a collection started before
is told once), `scripts/tip-check.ts` (the tip-only collection is now a left-over one) and
`scripts/app-delete-check.ts` (two lines). They have to be run before this is merged.

**What was lost in the checks.** Journey 29 used to try the helper's mechanics through the
12-month collection (two helpers at once, a try stopped in the middle, a share with no answer).
Those cases cannot happen for an open account any more. For a deleted account they are covered
only as far as `scripts/app-delete-check.ts`, journeys 9 and 10, go.

## A word filter for messages (plan 60, 30 November 2026)

**What it is.** Apple asks an app in which people write to each other for "a method for
filtering objectionable material", besides report, block and a contact address, which Connect
had. The founder asked for "the simple word-list filter" (`plans/60-message-word-filter.md`),
and the same day for "some kind of existing tried and true standard open source thing" in
place of a list written by hand. Now a message between a host and a customer in which the
filter finds a word is not sent. The sender reads "Your message was not sent. It has words
that Connect does not allow. Please take them out and send it again.", and what they typed
stays in the box. Nothing of a refused message is saved, and nothing else happens to the
sender.

**Where the words come from.** The open-source package `obscenity` (by jo3-l, MIT licence),
pinned at exactly version 0.4.6 in `package.json`, is the base: its English word set and its
recommended English way of matching. It runs on Connect's server; no outside service, no AI.

**Tuned for Connect, by the founder's rule "I don't want to restrict people".** As it comes,
obscenity refuses all swearing, the word "sex" and even "room 455". A host and a customer are
adults who booked a paid call, and report and block exist for anything abusive. So the filter
refuses only what is almost never part of a natural, friendly conversation, and lets a word
through when in doubt. It is tuned in the one file `src/lib/conversations/filter.ts`, with
obscenity's own means (`removePhrasesIf`, `addPhrase`, allowed terms):

- *Still refused:* slurs (the n-word, "chink", "kike", "fag", "tranny", "abo" and a few rarer
  ones); the crude names that degrade a person ("cunt", "slut", "whore", "cocksucker"); crude
  words for sex acts ("blowjob", "handjob", "deepthroat", "gangbang", "cum", "jizz",
  "fisting").
- *Taken off, 43 of obscenity's 69 words:* ordinary swearing, "fuck" and "bitch" included;
  the words people need for real life ("sex", "rape", "porn", the body and health words, also
  "cock", "pussy", "tits"); and words with an everyday meaning or a name ("retard", "negro",
  "spastic", "scat", "dyke", "hooker", "dick").
- *Let through as phrases:* "cum laude", "cumin", "Cummings", "cummerbund", "a chink of
  light", "a chink in the armour", "ABO blood", "a fag end", "fagioli", "slut-shaming". The
  word by itself stays refused.
- *Added, as whole words:* "spic", "gook", "paki", "wetback", "beaner", "raghead",
  "towelhead", "shemale", "trannies", "jizz", "cocksucker".
- *One step left out:* the one that reads digits and symbols as letters. No whole number and
  no email address is refused for it; a digit in place of a letter ("5lut") is not caught.

The plan lists every sentence that was tried and each borderline call with its reason, and
the unit test holds each sentence.

**Where it is asked.** One place: `sendMessage` in `src/lib/conversations/send.ts`, through
which the website and the phone apps both send, after the "same press again" answer and the
writing rules. The sentence is in `src/lib/conversations/words.ts` and reaches both through
`refusedWords`, so no page and no app screen changed.

**Whose decisions.** The founder's: a filter in our own code, no outside service and no AI;
`obscenity` 0.4.6 as the base; the rule (refuse only slurs and the few crude sexual words
used mainly to degrade or harass a person; ordinary swearing and the words for real life go
through; in doubt, let through); no strike counting and no automatic pause. The builder's,
because the founder said "you decide the list": every single word. The calls that could have
gone the other way: "bitch", "cock", "pussy", "dyke", "negro", "spastic" and "retard" go
through; "cunt", "slut", "whore", "fag", "kike" and "cum" stay refused. Also the builder's:
digits and symbols are not read as letters; the sentence does not name the word.

**What it still gets wrong.** Three innocent uses are refused because the word is a slur or
stays refused: "a fag" (a cigarette in the UK), "Kike" (a Spanish short name) and "a
kitchen-cum-diner". No word about disability is refused, because both that obscenity knows
are also ordinary words. It knows English only.

**Reviews.** Astra, on the hand-made list: "ready with changes", 5 points, all taken. The
filter is asked after the "same press again" answer and the writing rules, so a message that
went through earlier is still answered "sent"; the note for Apple asks for a conversation
that already holds a message and says only that people agree to the terms before they can
send messages. The change to `obscenity` and its tuning came after that review.

**For Apple.** The plan has the text for the review notes, and the three things that must be
true before it is sent (two test accounts with a conversation that already holds a message, a
real support address, who answers reports and how fast). Whether Apple finds a word filter
enough, only its review shows.

**For the lawyer.** `docs/for-the-lawyer.md`, section 33. The proposed Privacy Policy wording
said "we do not scan them"; that sentence was changed in
`docs/legal/messages-proposed-wording.md`.

**Checks.** Unit tests for the filter and the sentence (run, they pass).
`scripts/conversation-check.ts` and `scripts/app-conversations-check.ts` each have the case "a
message with a refused word is not sent, and nothing is saved", and the first one "the same
press again of a saved message gets its number back". The random ids that
`scripts/conversation-check.ts` and `scripts/app-notices-check.ts` put into test messages are
now written in letters that make no word: a random id can spell a refused word by chance.

**What was not tried.** The check scripts were not run in this build, and the box was not
tried in a browser or on a phone.
## One time zone on a screen: a bank dispute, a take-back and a host's earnings (plan 58, 30 November 2026)

**What it is.** On the phone's screen of one bank dispute the call's time stood in the time zone
saved on the account ("2:15 AM EST", a sentence the server writes) and "Opened" and "Choose by"
in the phone's own zone ("PST"). The founder decided on 30 November 2026 that every time on that
screen is in the account's own zone, the one the website and the emails use, with the zone's
short name. The plan is `plans/58-one-time-zone-on-a-screen.md`.

**What was built.**

- *The phone's screens of one bank dispute, of one take-back, and of a host's earnings.* The
  server writes every time out for the account's zone, with the writer the emails use
  (`whenFor`): "Tuesday, December 1 at 2:15 AM EST". The app is sent words where it was sent a
  moment, so nothing in `mobile/` changed but comments, and an installed app shows the new
  words at once. (`src/lib/app-door/account-time.ts`, new; `disputes.ts`, `owed.ts`,
  `earnings.ts` and `earnings-shown.ts` beside it.)
- *The website's page of one bank dispute and of one take-back,* for the host and for the
  founder: the same, where the browser used to write every time but the call's in its own zone
  (`src/app/disputes/[id]/page.tsx`, `src/app/debts/[id]/page.tsx`,
  `src/components/owed-parts.tsx`).
- *After Astra's check:* the founder's box "When the host's email arrived" on those two pages is
  named and read in the same zone the page writes its times in (`zoneFor` in
  `src/lib/booking/emails.ts`; an account without a saved zone was read as UTC there and shown
  New York time beside it). "What was sent to the bank" stays word for word as it was sent, in
  UTC, and its heading now says so.
- *Left as they were,* because nothing is mixed there: the line about a waiting dispute on the
  phone's home screen (the phone's zone, like the rest of that screen) and the website's Hosting
  page (the browser's zone throughout).

**Whose choices.** The founder's: one zone on the dispute's screen, and that it is the
account's. The builder's, unconfirmed: that the times read as in the emails, with the weekday
("Tuesday, December 1 at 2:15 AM EST") and not in the short form the phone used ("Dec 1, 2:15
AM"); that the phone's take-back screen, which was all in the phone's zone and mixed nothing,
now reads in the account's zone like the two screens that lead to it; that the whole earnings
screen changed and not only its two lists; and that the website's take-back page was put right
with the dispute's page.

**How it is checked.** `app-disputes-check` reads a dispute's screen with New York and then with
Los Angeles saved on the account: every time must be in that zone, and none may be left for the
phone to write. `app-owed-check` and `app-earnings-check` expect the written times, and the unit
test of the earnings lines was brought in line. The type check, the lint and that unit test pass.
The three scripts were changed and not run by the builder; the reviewer runs them.

**For the lawyer.** Nothing new: no deadline moves, only the zone a moment is written in.

## Stand-in hosts, part 1: the report, the money, the pause (plan 62, 30 November 2026)

**What it is.** The founder's decisions of 30 November 2026 (`plans/62-stand-in-hosts.md`): one
real creator can end up as a host page run by someone else, and no person at Connect is to
approve every host any more. Part 1 is the guard that has to be there first. An example: Lena
books "Mia" and gets Tom, Mia's manager, on the call.

- **A seventh report reason, "Someone else took my call"** (`stand_in`, urgent, so staff are
  emailed in the report's own step). Only the customer of a call can choose it, from that call,
  once, and only when the room's record shows him and the host in the room at the same moment
  (`wereTogether` in `src/lib/attendance/together.ts`: a connection with no "disconnected" yet
  counts as lasting until now, so a report made seconds after the call is not turned away).
  Everyone else is not shown the reason, and the server refuses it: "This reason is for a call
  you were in together with the host."
- **The money waits.** In the report's own step, with the call's row and then its payments
  held in the order the money step uses, every payment of that call that is on hold gets the
  review mark that exists, with one fixed sentence that names the report ("A customer reported
  that someone else took this call (R-123)."). No new column: that sentence is how the money is
  found again. A charge already on its way to Stripe is left alone. Money already taken stays
  taken until staff decide. A member's call waits the same way.
- **Staff decide with one of two buttons, and that closes the report.** "Someone else took this
  call": every hold is let go and money already taken is given back in full, with the calls the
  founder's refund page makes. "The host took this call": the mark comes off and the helper
  takes the money as for every call. The customer is emailed what was found. There is no plain
  "Close" for this reason. Undecided at the cut-off that exists (3 days after the call, or a
  day before the card hold runs out), the helper lets the hold go: never charged.
- **A second customer pauses the host at once.** Right after such a report is saved the app
  counts the different customers with such a report about her that is open or that staff
  confirmed, each from a call with a price, since her last lifted pause. At two, the pause that
  exists runs (`pauseByItself`), counting again inside its own step. She is told "customers
  told us that someone other than you took their calls", never who or how many. A report of
  hers about the customer changes nothing, here and in plan 52's count of five.
- **The words.** Where a customer may make this report, "A report does not change what this
  call is charged" goes on with the one exception. The thank-you, the call's page for each of
  the two, and the pause's email have their sentences (`stand-in-words.ts`,
  `auto-pause-rules.ts`, `end-words.ts`).
- **Staff's pages.** The report's card adds the time the two were in the call together (worked
  out when the card is opened) and the cut-off for the money, or that the money was let go, or
  what was already taken. On `/admin`, a payment held for this reason shows "Decide on report
  R-123" with a link, in place of the amount and release forms.
- **The phone app:** nothing was changed in `mobile/`. The reason, the sentences and the
  thank-you all come from the server.

It is plan 57's rule with one exception made on purpose; plan 57 has a dated note.

**Whose decisions.** The founder's: the reason and who can make it, that the money waits and
what each outcome does to it, never charged when undecided, the pause at the second customer,
that a host's report back cancels nothing, and staff's card. The builder's (the plan's and this
build's): one such report per customer and call; no plain "Close"; nothing else follows from a
confirmed report by itself; the sentences; the review list's link; and the points under "Part
1, as built" at the end of the plan (a file of its own for the money, the closed report's note
as the record of staff's decision, the thank-you when part of the money was already taken, the
email when the money was let go before staff decided, the refund's reason, that the pause is
counted only right after a report).

**How it was built.** By Claude Fable 5.2 as the builder, from a brief, on a scratch database
of its own (`influencer_app_standin`) with its own website on port 3410. Nothing was committed
by the builder.

**Checks (30 November 2026, all on the scratch database and Stripe's test area).**

- New: `scripts/stand-in-check.ts`, 100 checks after Astra's two rounds and CodeRabbit's review
  (90 before), "All checks passed." Real holds of $40.00: a
  report makes the hold wait; "someone else" lets it go at Stripe; "the host" takes $40.00 as
  usual; nobody decides and it is let go at the cut-off; a report after the charge, then
  "someone else", refunds $40.00 at Stripe; a customer who was never in the room with the host
  is refused; the late "disconnected"; a second customer pauses the host, one customer twice
  does not, a free call does not count, the host's report back changes nothing, a lifted pause
  is a fresh start, a confirmed report still counts and one closed as "the host" does not; a
  member's call all three ways; any other reason costs what it did; and the form, the screen
  after the call, the call's page and staff's two pages, read through the running website.
- Run again, each "All checks passed.": `safety-check` (83), `auto-pause-check` (54),
  `end-now-check` (91), `payments-check` (77), `refunds-check` (112), `member-calls-check`
  (326), `app-room-check` (86, with six new checks: the reason, the sentence at the top of the
  app's form, the refusals and the thank-you, sent the phone app's way), `app-calls-check` (98),
  and `app-conversations-check` (151), whose list of reasons was brought in line.
- Unit tests: 102 files, 1,536 tests passed, among them new ones for "were they together", the
  sentences, the receipt of a payment that waits and the pause's words. Lint and the type check
  are clean.

**Astra's look at the code and the automatic security scan (30 November 2026).** Astra: "request
changes", seven points. The builder read each against the code and decided.

Taken, each in its smallest form:

- *A decision a minute late could charge the customer after the cut-off* (Astra 1). True:
  between the cut-off and the helper's next round, "The host took this call" took the mark off,
  and the helper then took the money. Now a payment whose cut-off has passed stays marked, the
  helper lets it go, and the customer's email says "Nothing is charged for this call."
- *A hold that was under review already could be charged from the review list while the report
  was open* (Astra 2). Now the report's sentence is put before the payment's own reason. The
  review list then shows "Decide on report R-123" in place of "Charge", and if staff find it was
  the host, the payment goes back to its own review with its own reason. The server still does
  not refuse a "Charge" sent to it directly: the page no longer offers one.
- *A refund Stripe answers with "failed" closed the report as given back* (Astra 3). Now the
  report stays open and staff are told; the next press tries again. A refusal by Stripe, and an
  answer that never came, already kept it open.
- *A member's time could be left waiting for good* (Astra 4). True: a member in the room in the
  minutes before the booked start reports, the block that follows cancels that call, and
  nothing ever gave the time set aside back (the cancelling step passes over money under
  review, and the cut-off passes over a cancelled call). Now a call cancelled at no charge
  gives such time back at once (`settleCancelledMemberIn`). A card hold was let go already.
- *A plain "Close" was still taken by the server for this reason* (half of Astra 6). Now
  refused inside the closing step.
- *The new check moved the clock for the whole database* (Astra 7). On the shared test
  database that could settle another session's test calls days early. The script now moves its
  own calls into the past and runs the helper by the real clock.

Not taken, with the reason:

- *A charge that was on its way when the report came, and then fails, can be tried again by
  the helper* (Astra 5). Two rare things at the same moment. The plan says such a charge is
  left alone and counts as taken; "Someone else took this call" still lets the hold go or
  gives the money back.
- *Staff who get "try again" from one button and then press the other* (the other half of
  Astra 6). It needs a new place to keep the first decision; staff would be changing their own
  mind. Written down under "What is open".
- *The scan: count a report toward the pause only when its call was really paid.* Nobody can
  enter the room of a call with a price without a hold placed (or membership time set aside),
  and the report is only taken from someone who was in the room, so a call that was never paid
  for cannot count. "Really charged" cannot be asked: this report is what keeps the call from
  being charged. A higher line for new accounts would change the founder's rule (two different
  customers pause at once).

**Astra's second round (30 November 2026):** "request changes", six points; not shorter than
the first, so each was weighed harder.

Taken, each a few lines:

- *More time added in a call, whose hold is not finished being written down, was not marked*
  (round 2, point 2). Such a hold can be accepted by the host (`extend.ts`); the report passed
  over every payment with anything unfinished on it. Now only money on its way OUT is left
  alone.
- *The check filed a real report between the two shared test accounts* (point 3). Its block
  would cancel every coming call between them, and end a membership, that another session's
  check had made. The report for the website's pages is now written straight into the
  database, with its mark on the money and without a block.
- *Staff's card did not say what was already taken while another hold of the call still
  waited* (point 4). It now says what was taken whatever else is true.
- *Staff's own message after "The host took this call" always said "charged as usual"*
  (point 5), also when the money had been let go. It now says only that the report is closed
  and the customer was emailed.

Not taken, with the reason:

- *A refund that Stripe first answers with "pending" and that fails later* (point 1). This is
  every refund Connect makes, not this report's: when it happens, the founders get the email
  that exists ("A refund failed after Stripe had confirmed it"), with the customer and the
  amount, and refund again from the refund page. The customer's email ("the money is on its
  way back to you") was true when it was sent. Holding the report open until Stripe's last
  word would need a new waiting state for a case that is rare twice over (a card refund that
  is pending, and then fails).
- *The report form says nothing about the money for a call that is not over yet* (point 6).
  A customer who reports from the room before or during the call is not shown the exception
  sentence on the form; he is shown it in the thank-you, and the money waits all the same. An
  edge of an edge (the same few minutes as round 1's point 4).

**CodeRabbit's review of pull request 163 (30 November 2026):** 5 comments on code lines, 1
outside the changed lines and 17 small ones in the review's own text. Each was read against
the code.

Taken:

- *The review list's "Charge" and "Release" still worked on the server for a payment that
  waits for a report* (line comment 1). Left out twice before, because the page no longer
  offers them. CodeRabbit's case holds: a page drawn before the report came still has the
  buttons. Both now answer "This payment waits for report R-123. Decide it there."
- *A decision form with a missing or wrong value was read as "The host took this call"* (line
  comment 2). Now only the two decisions are taken; anything else changes nothing.
- *Staff's card said "its money settles by itself"* for a call ended with "End call now" whose
  money waits for the report (outside the changed lines). Left out for this reason.
- *"You are not charged while Connect looks into it" was also shown for a call that was already
  charged.* The sentence is now shown only while money of the call is still on hold; the
  thank-you says what holds for money already taken.
- *Staff were told "nothing was changed" when a decision stopped half way.* Money is settled
  before the report is closed, so the message now says the decision may be only partly done.
- Wording: the review list's opening sentence, "a call with a price" on the pause's
  explanation, and two sentences for the lawyer (a charge that was on its way; the host's
  report back in both pause rules).
- The check script: its pretend charges are closed also when a part stops half way, and two
  checks that could pass for the wrong reason were made strict.

Not taken:

- *Two opposite decisions at the same moment* (line comment 3), and *a charge on its way that
  fails and is tried again* (line comment 5, with the thank-you's "already charged" for it):
  decided against in Astra's rounds, and nothing new in fact.
- *More time accepted after the report* (line comment 4). The step that accepts more time
  refuses a blocked pair (`whyNot` in `extend.ts`), and a report blocks the two.
- *A member who cancels late after such a report.* A late cancellation cannot follow: the
  report's block cancels the call at once and at no charge, and a blocked pair's cancellation
  is always free.
- *Each hold's own cut-off on the card; "Decide on report" for the minute between a late
  decision and the helper's round; the button text when the money was let go already:* the
  card names the earliest cut-off, which is the one to keep, and says in the line above the
  buttons when a decision only closes the report.
- *"The second report triggers a pause attempt" for the lawyer; the late decision in plan 57's
  note; "use a database of its own" in the README:* the first is in "What is open" here, the
  second is said in plan 62, and the script no longer moves the clock for anyone else.

**What was not tried.** The two refusals on the review list and a decision form with a wrong
value (they are answers of page forms, which the scripts do not send). A refund that Stripe
answers with "failed" (Stripe's test area has no
card that does this at once). The walk by hand on the website and on the Android test phone (end a
call, report with the new reason, read the thank-you and the call's page as both people):
the scripts read those pages and send the report the app's way, but nobody looked at a screen.
Staff's two buttons were pressed through their functions, not through the page's forms. The
three phone-app checks only run on a database whose name ends in "_check"; they were run from
throwaway copies that also accepted the builder's scratch database.

**What is open.**

- If the server stops between saving a second report and pausing the host, she is not paused
  until a third such report (staff were emailed about each report). The ten-minute round could
  count this too; it was left out as more machinery than the case is worth.
- Two staff who press the two different buttons on the same report in the same second can
  leave the money let go and the report closed as "The host took this call". The same if
  "Someone else took this call" stops half way (one payment let go, another still being
  confirmed with Stripe) and staff then press the other button instead of the same one again.
- A charge that was already on its way to Stripe when the report came, and then fails, has no
  review mark: the helper can try it again while the report is open.
- A refund that Stripe first calls "pending" and that fails later leaves the report closed;
  the founders get the email that exists for a failed refund, and refund again by hand.
- A customer who reports before the call is over is not shown the exception sentence on the
  form, only in the thank-you.
- The review list's "Charge" and "Release" refuse a payment that waits for a report, but they
  look before the money step takes its lock. If a payment is already under review because its
  record did not add up, and staff press an old "Charge" in the very instant the customer's
  report is saved, the charge can still go through (CodeRabbit's second look, not taken).
  "Someone else took this call" on the report then gives that money back in full.
- A host is told nothing while Connect looks, and has no form to object with. The plan's open
  points 3, 4 and 5 (does a confirmed stand-in pause by itself, who decides at weekends, is the
  host told) are the founder's.
- Parts 2, 3 and 4 of the plan are not built. No person stops approving hosts until part 3.

**For the lawyer** (`docs/for-the-lawyer.md`, section 34): holding a customer's charge on his
word alone and never charging it when staff do not decide in time; pausing a host on two
reports with no person deciding and no warning; that a host's own report changes nothing here.

## Stand-in hosts, part 2: the picture, the legal versions, the staff tools, the tick (plan 62, 30 November 2026)

**What it is.** Part 2 of `plans/62-stand-in-hosts.md` (decisions 13 to 23). An example: Lena
reported that Tom, the manager, took her call with "Mia". Part 1 made her money wait. Part 2
gives staff what they need to decide, and the tools for what they find.

- **One picture with a report.** After a report about a person, the website's thank-you is now
  on the report's own page, `/report/saved/[reference]`. There the reporter, a customer or a
  host, can add one picture while the report is open (`src/lib/safety/report-picture.ts`, the
  upload address `src/app/api/report/[reference]/picture/route.ts`). Only the reporter, only
  one, only while it is open. A report for "Someone under 18" or "Nudity or sexual content"
  shows no form, and the server refuses one. What is kept is Connect's own clean copy
  (`makeCopy`), in a new table `report_pictures` (migration 0081). Only an admin login with its
  second step can load it. No machine compares it with a face.
- **Deleted 30 days after the report is closed** (the founder's decision), by the hourly
  clean-up that exists (`runRetention` now also calls `deleteOldReportPictures`).
- **The phone app.** The black-out stays. The app's thank-you has one more button, "Add a
  picture on the website", which opens the report's page in the phone's browser; the person
  logs in there if the browser does not know them.
- **New versions of five documents,** all still drafts, named 2026-11-30 and in effect from
  that day: the Terms (7.2), the Community Rules (rule 7) and the Host Agreement (4.8) allow
  "one still picture" sent "only to Connect with a report"; the Privacy Policy says what the
  picture is, that only staff see it, and the 30 days; the Identity Check Notice says that
  staff may look at a host's ID picture in Stripe's dashboard after a report that someone else
  took a call, and holds the sentence of the tick. The ID page's "We never see or keep the
  photos" changed with it.
- **Hosts agree again.** The Terms and the Rules through the welcome step that exists; the Host
  Agreement through the box on the Hosting page, on the website and in the app. A host who
  passed the identity check under the earlier notice gets the new notice in that same box, one
  tick for both.
- **Staff's card for "Someone else took my call"** now has the three things to compare: the
  reporter's picture, links to the host's confirmed accounts, and a plain link "Open this
  host's ID check in Stripe", built from the check's Stripe number. The link is only there when
  the host has agreed to the new notice; otherwise the card says not to open her picture.
- **"Take this account off this profile"** (`takeAccountOff`), a button beside each confirmed
  account on `/admin/people`: the account's line is deleted, with a photo taken from it; if it
  was the last confirmed account, an approved page goes back to "pending", which hides it. The
  host is emailed. Nothing moves to anyone by itself.
- **"The ID check was done by someone else"** (`setIdentityAside`), on the same page: the page
  is suspended and the passed check gets the status "set_aside". It no longer counts as passed
  or as a used try, and is never read from Stripe again, so the check can be taken again. Staff
  approve by hand once the person customers see has passed.
- **The tick before the identity check.** An unticked box above the button: "I am doing this
  check myself, with my own ID. If I host calls, I am the person customers will see on them. If
  someone else manages my page, they must hand this step to me." Without it no check starts, on
  the website and in the app. The sentence is part of the new notice, whose version is written
  on each check's own line, so nothing new is stored.

**Whose decisions.** The founder's: one optional picture, from a customer or a host, on the
website only; not for the two reasons; staff only and never face-matched; deleted 30 days
after the report is closed, by the clean-up that exists; new versions and hosts agreeing again;
staff looking at the ID picture at Stripe, with no viewer in the app; the three things on
staff's card; the two staff buttons; the sentence and tick before the check; the phone app's
one button. The builder's (the plan's and this build's): that the picture is a second step on
the report's page; the words of the five drafts, of the box and of the two emails; and the
points under "Part 2, as built" at the end of the plan (the versions take effect at once;
which reports take a picture; one address for the upload and for staff; no record of a look and
no list of closed reports; the link to Stripe only for a host who has agreed; "I am sure" on
both buttons; what each button does to a page that is not approved; that the box, not the
application form, takes the new notice).

**How it was built.** By Claude Fable 5.2 as the builder, from a brief, on the scratch database
`influencer_app_standin` with its own website on port 3410. Nothing was committed by the
builder. The scratch database's test host had no payout account, which `verified-check` needs;
one was opened for it in Stripe's test area, the way `abroad-check` opens its own.

**Checks (30 November 2026, all on the scratch database and Stripe's test area).**

- New: `scripts/report-picture-check.ts`, 46 checks after Astra's look (45 before), "All checks
  passed." It needs no Stripe.
  Only the reporter can add a picture, a stranger and the reported person cannot, and their
  file is not even read; a file that is no picture is refused; the copy that is kept is a JPEG
  with nothing hidden in it; a second one is refused; a closed report takes none; the two
  reasons and a diary post take none, the five other reasons do; the picture stays while the
  report is open, is still there 29 days after closing and is gone after 30; it goes with its
  report. (That the hourly clean-up calls this step is a unit test; see Astra's point 7.) Through the running website, with people the
  script signs up: the report form is pressed and leads to the report's page with the thank-you
  and the picture form; the upload from another website is refused, from the reported person
  and a stranger "not found"; the reporter's upload is taken and a second is refused; nobody
  logged in, a stranger, the reported person, the reporter and an admin without the second
  step cannot load the picture, staff can, and staff's card shows it; and a report sent the
  phone app's way answers with the button and the report's page.
- Grown: `scripts/stand-in-check.ts`, 142 checks after Astra's three rounds and the review of
  the pull request (133 before them, 100 before this part), "All checks passed." New parts
  10 and 11, with staff's buttons pressed through the page's own forms: an account taken off
  (the photo from it goes, the host is emailed, the last one hides the page, nothing moves by
  itself); the box before the identity check (without the tick nothing starts and nothing is
  written; with it a real check starts in Stripe's test area under the new notice); staff's
  card with the picture, the accounts and the link to Stripe, and without the link for a host
  who has not agreed; the check set aside (the page is suspended in the same press, it counts
  neither as passed nor as a used try, the old result does not come back when Stripe is asked
  again or from a late answer, staff cannot approve meanwhile, the check can be taken again,
  and then staff approve by hand).
- Run again, each "All checks passed.": `agreements-check` with the website's document pages
  (85, with four new checks for the box and the new notice), `retention-check` (13),
  `verified-check` (30), `accounts-check` (219), `photo-check` (293), `safety-check` (83),
  `conversation-check` (169), and, from throwaway copies that also accept the scratch
  database, `app-hosting-check` (82 after Astra's look), `app-delete-check` (208),
  `app-room-check` (86), `app-booking-check` (200 after Astra's look, with four new checks for
  the tick sent the app's way) and `app-conversations-check` (152).
- Unit tests: 103 files, 1,556 tests passed, among them new ones for which reports take a
  picture, the box's words, the link to Stripe, and that the documents in effect hold the
  sentences this part relies on. Lint and the type check are clean.
- The phone app (`mobile/`): the type check and lint are clean; 28 test files, 334 tests
  passed, with new ones for the button's answer and the tick's sentence.

**Astra's look at the code (30 November 2026).** "Request changes", seven points, and its word
on the automatic security scan of part 1. The builder read each against the code and decided.

Taken, each in its smallest form:

- *"The ID check was done by someone else" pressed from a page left open* (point 1). True: the
  form named only the host. If one admin had set the check aside and the creator had passed
  her own check since, another admin's old page would have suspended her page for good and set
  her own check aside. The form now names the passed check staff were looking at. If that is
  no longer her passed check, nothing at all is done, and staff are told to reload. Only that
  one check is set aside.
- *"Take this account off this profile" could take another account off* (point 3). True: when a
  host connects another Instagram or TikTok account, her line for that network keeps its
  number. The form now also names the account as staff saw it, and nothing is taken off when
  the name has changed. This is how the bio-code buttons on the same page already work.
- *A paused host could not tick the box* (point 4). True, and it met two of the founder's rules
  head on: the app pauses a host at the second report, and staff may only open her ID picture
  at Stripe once she has accepted the new notice. The box, and only the box, is now also for a
  paused account, on the website and in the app. Her pause stays as it is. A closed account
  still cannot.
- *An upload lost the "Block" button* (point 5). True: after a block that needed another try,
  the report's page has both the picture form and "Block", and the upload led back to the
  page without the button. The upload now carries the mark on.
- *A copy of the phone app from before the box was told to tick a box it does not have*
  (point 6). The start of a check now answers "please update" when the app says nothing about
  the box, and keeps the tick's sentence for an app that sends "not ticked".
- *The new check ran the whole hourly clean-up* (half of point 7). On the shared test database
  that could empty or delete another session's aged test rows before its owner looked. The
  script now only calls the deleting step for its own reports. That the hourly clean-up calls
  that step is a unit test instead (`src/lib/retention.test.ts`).

Not taken, with the reason:

- *The two steps of point 1 in one database step, and approval reading the ID result under the
  profile's lock.* The order is on purpose: the page is suspended first, so it is hidden
  whatever becomes of the rest, and the same button finishes a press that stopped half way.
  The approval's look at the ID result a moment before its lock is older code and two admins
  in the same instant.
- *An earlier unfinished check of the manager's could still pass after the set-aside* (point 2).
  Retiring those attempts would close nothing: the manager holds the login and can start a
  fresh check with his own ID at any time. What keeps him out is that a suspended page stays
  suspended until staff approve it by hand, with the name on the ID in front of them. If a
  check of his passes again, staff press the same button again. Written down under "What is
  open".
- *The check empties the counts of sign-ups and logins* (the other half of point 7). More than
  thirty check scripts in this folder empty the whole table of counts; this one empties two
  kinds. The script's heading now says so.
- *The automatic scan of part 1: take "Someone else took my call" only within about 48 hours
  of the call, and count only recent calls toward the pause.* Not taken, and Astra says the
  same. The plan lists "a time limit for making this report" under "Not built", and the
  pause at the second customer is the founder's rule. A cut-off would turn away an honest
  customer who reports late. Each of the two must have been in a call with a price together
  with the host; staff are emailed about every such report and can lift the pause; and the
  count starts afresh after a lifted pause. That two customers who lie together can pause a
  host is in the plan under "What this cannot stop".

Checks after these changes, each "All checks passed.": `report-picture-check` (46),
`stand-in-check` (136), `app-booking-check` (200), `app-hosting-check` (82), `agreements-check`
(85), `accounts-check` (219), `conversation-check` (169). Unit tests: 103 files, 1,556 tests.
Lint and the type check are clean. Nothing in `mobile/` was touched.

**Astra's second round (30 November 2026):** "request changes", four points (seven in the
first round), all about staff's two buttons.

Taken, each a few lines:

- *Staff could approve a suspended page on an ID result they never saw* (point 1). True, and it
  is the step decision 22 ends on: after a check is set aside, staff approve by hand once the
  person customers see has passed. The row with "Approve" showed no name from the ID and did
  not say which check staff had seen, so a page opened while nobody had passed could approve
  a pass by the manager under his own name. The row now shows whose ID passed, or that none
  has, and sends that back; an approval is refused when it is no longer what the page showed.
- *A press that stopped half way could leave future calls booked* (point 2). The check was set
  aside before her requests and calls were ended, and the button is only there, and only
  works, while the check still counts as passed. The order is now: suspend, end her requests
  and calls, set the check aside. A press that stops anywhere before the end can be made again.
- *Staff were told "the check can be taken again" while a second passed check remained*
  (point 3). Someone who starts a second check while the first is still being looked at can
  pass twice. Staff are now told that another passed check remains, to look at its name, and
  to press again. Only the check staff saw is set aside, as before.

Not taken, with the reason:

- *A different account under the very same name on the same line* (point 4): the account
  "@mia" moves to another TikTok account, the host connects that one, and staff press an old
  page's button. Three rare things at once, and staff decided to take "@mia" off this page:
  that is what happens. Written down under "What is open".

Checks after these changes, each "All checks passed.": `stand-in-check` (140, with four new
checks: no approval on an ID result the page never showed, the name beside "Approve", and two
passed checks set aside one after the other), `accounts-check` (219), `agreements-check` (85).
Unit tests: 103 files, 1,556 tests. Lint and the type check are clean. Nothing in `mobile/`
was touched.

**Astra's third round (30 November 2026):** "request changes", two points, both in the
second round's changes.

Taken:

- *An "Approve" form that does not say which ID result it showed* (a page from before the
  field existed) was let through without the comparison. It now gets the same answer as a
  page that showed no passed check: reload and look again. One line.

Not taken, with the reason:

- *Set the check aside only when every request and call could be ended.* When a call cannot
  be cancelled by itself, staff are told so in the same message, with how many, and to cancel
  those by hand: exactly what every suspension says. Holding the set-aside back for that
  would leave the manager's check counting as passed until staff come back, and add one more
  half-way state to a button that has two already. The second round's promise stands as it
  was meant: a press that stops half way can be made again. Written down under "What is
  open".

Checks after this change: `stand-in-check`, 141 checks (one new: an approval from a form that
does not name the ID result is refused), "All checks passed." Unit tests: 103 files, 1,556
tests. Lint and the type check are clean.

**The review of pull request 166 (30 November 2026).** CodeRabbit had reached its limit, so a
separate run of Claude Fable 5.2 read the whole diff in its place: "nothing blocking", three
small points. Each was read against the code. All three taken:

- *Staff were told "The host was emailed the reason" when no email went out.* True: a page that
  is suspended already gets no second email, and keeps the reason it was given then. When "The
  ID check was done by someone else" is pressed for such a page, staff are now told that the
  host was not emailed again, and to write to them that the check must be taken again. (The
  same holds for the second press when a person had passed twice.)
- *The link to Stripe led to its test area for a restricted live key.* The link counted only a
  key that starts with "sk_live_" as live; the app itself takes every key that is not a test
  key. The link now goes by the same rule.
- *"You can also come back to this page and add it later" had no way back.* Nothing on the
  website links to a report's page after the thank-you. The sentence is gone. (Someone who
  reported in the phone app still reaches the page through the app's button.)

Checks after these changes, each "All checks passed.": `stand-in-check` (142, one new: the
second press on a page that is suspended already says that no second email went out),
`report-picture-check` (46). Unit tests: 103 files, 1,557 tests. Lint and the type check are
clean. Main was merged in first (1857ef84); it brought no migration, and 0081 is still the
next number. Nothing in `mobile/` was touched.

**Check scripts that had to follow.** `agreements-check` named the first version by its date in
several places and now asks which version is in effect. `app-booking-check` sends the tick.
`app-room-check` and `app-conversations-check` expect the new part of the thank-you.
`conversation-check` opens the report's page as the report's own step now leads to it when
the block needs another try.

**What was not tried.** The walk by hand, in a browser and on the Android test phone: report
in the app, press "Add a picture on the website", choose a picture in the phone's browser, see
it on staff's card. The scripts send the same requests, but nobody looked at a screen or used
a phone's file chooser. Nobody opened the link to Stripe's dashboard, so its address is as
Stripe documents it and not seen to work. The other checks of part 1 (`auto-pause-check`,
`end-now-check`, `payments-check`, `refunds-check`, `member-calls-check`, `app-calls-check`)
were not run again: this part does not change what they exercise.

**What is open.**

- **Before or right after merging, on the shared test database:** migration 0081 has to be
  applied, and `npm run seed` run once, or the four test accounts are sent to the welcome step
  (they hold the earlier Terms and Rules). Every other test person is asked to accept again at
  their next visit, and every test host sees the box.
- A picture that shows something illegal: there is no "remove and report" step for a report's
  picture, and no checking service sees it. Staff can only close the report and let the 30
  days run. For the lawyer.
- The reporter cannot remove or replace a picture once it is added.
- After the thank-you, nothing on the website leads back to a report's page: a reporter who
  closes it and wants to add a picture later needs the page's address. A list of one's own
  reports is not built.
- A look by staff at a report's picture is not written into the admins' record, and there is
  no list of closed reports: a closed report's picture is reached by its address only.
- A page hidden by "Take this account off this profile" keeps its booked calls, memberships
  and contributions. If staff want those ended, they suspend the page.
- A host who never ticks the box keeps hosting; staff then have no link to her ID check.
- After "The ID check was done by someone else", the person who holds the login can pass a
  check again with their own ID (a fresh one, or an older attempt that was never finished).
  The page stays suspended until staff approve it, and staff see the name on the ID; they
  press the button again if it is the manager's.
- If one of a host's future calls cannot be cancelled by itself when "The ID check was done by
  someone else" is pressed, the check is set aside all the same, and staff are told to cancel
  that call by hand, as after every suspension. The button is then gone for that host.
- "Take this account off this profile" goes by the account's name as staff saw it. If that
  very name has moved to another account at the network, and the host has connected it since
  staff opened the page, an old page's button takes that one off.
- "The ID check was done by someone else" leaves the account with whoever holds its login.
  The creator takes the check on that same account. Moving a page to another login is not
  built.
- Until part 3, a page that went back to "pending" needs staff's "Approve" again after an
  account is confirmed.
- Parts 3 and 4 of the plan are not built.

**For the lawyer** (`docs/for-the-lawyer.md`, section 34): one still picture of a call sent to
Connect, and whether the other person must be told or agree; the 30 days, and a picture that
shows something illegal; staff looking at a host's ID picture at Stripe, the hosts who passed
under the earlier notice, and whether a look by eye is "biometric" anywhere; whether the tick
is enough to hold a manager; taking an account off and setting a check aside on staff's
judgment; and that the new drafts took effect on the day they were written.

## Stand-in hosts, part 3: approval by itself and the heading (plan 62, 30 November 2026)

**What it is.** Part 3 of `plans/62-stand-in-hosts.md` (decisions 24 to 28c). Parts 1 and 2 built
the guard that replaces the person: the report "Someone else took my call", the money that
waits, the pause at the second customer, and staff's tools. With that in place, the person who
approved every host page by hand is taken away. An example: Mia fills in her host profile,
passes Stripe's identity check and proves her YouTube account. Her page is public the moment
the second of those two is done.

- **A page goes live by itself** (`approveIfReadyIn`, `src/lib/profiles/profiles.ts`). A page
  that is not live yet becomes "approved", and its host gets the email that exists, when its
  owner has passed the identity check (a real person, 18 or older), has at least one confirmed
  social media account, and has an account that is neither paused nor closed. It is asked
  inside the same database step as each thing that can make it true: an account proven by
  signing in at TikTok or at Meta, or by Connect reading a bio (as first built, also by a
  person on staff reading it: see decision 25 below); an adult identity result saved; a
  profile made; a pause lifted by staff. Nobody compares
  a name with anything. A declined or a suspended page is never touched.
- **Only an automatically proven account counts** (decision 25, the founder's, given after the
  pull request was opened; see "The founder's two decisions" below): an Instagram, YouTube or
  TikTok account proven by signing in or by Connect reading the bio itself. An account a
  person on staff confirmed by reading its bio (X always) is an extra: shown, never counted.
  (As first built, such an account counted too.)
- **An edit changes nothing** (decision 26). A rename no longer sends an approved page back to
  waiting, and an edited declined page stays declined, with its reason.
- **Staff's waiting list is gone** (decision 27). `/admin/people` lists every host page in one
  table. A page that is not live says what is missing. "Suspend" is offered for a live page
  and for one that is not live; "Approve" for a suspended or a declined one.
- **The heading** (decision 28; `hostHeading`, `src/lib/profiles/heading.ts`). Wherever a
  customer chooses or books, the big line is the network and the account the host proved
  first ("YouTube @miacooks"), and the name she typed sits below it ("Mia"): on her page and
  in its title, on a search card, on a suggestion card, and above the title of the three pages
  where a call is asked for, started now, or booked as a member; on the website and in the
  phone app. The Connect handle is no longer written as "@handle" there; a host reads "Your
  Connect address: /h/mia-cooks". Signing in again with the same account keeps the day it was
  first proven, so the heading does not move.
- **Two plain facts on staff's card of "Someone else took my call"** (decision 28b): "Mia was
  paid by 14 different people in the last 90 days." and "This customer has made 2 earlier
  reports of this kind, about 2 hosts." Nothing is decided, sorted or coloured by them.
- **"Calls together" counts only really paid calls,** on every report's card (decision 28c),
  by plan 52's rule, which now lives in `src/lib/safety/paid-call.ts` with both of its halves.
- **One migration, 0082:** the one-time approval of pages that are ready on the day this is
  merged. It changes no table and sends no email.
- **The phone app** (`mobile/`): the heading on a host's page, in search, on a suggested host
  and at the top of the three booking screens; "Your Connect address" on the two Hosting
  screens; and "Create my host profile" in place of "Send for approval". It refuses an answer
  that comes without a heading.

**Whose decisions.** The founder's: no person approves every host; no name matching; the proven
account as the heading with the typed name below it; the Connect handle not looking like an "@"
account; a rename no longer sending a page back; and, kept as it is, two different customers
pausing a host at once. Fable's, at the founder's request (decisions 28a to 28d): no track
record in the rules, the two facts on staff's card, paid calls only in "calls together". The
builder's (the plan's and this build's): that a declined or suspended page stays so after an
edit; which pages and screens
show the heading, and that the lists of followed hosts keep the typed name; "the account
proven first"; and the points under "Part 3, as built" at the end of the plan.

**Astra's four points on the plan** (its second look, `e175b213`). All four were wording, and
all four were taken, each in its smallest form:

1. *The sentence staff read after taking a last account off* said the page "waits for approval
   again". It now says that the page goes live again by itself as soon as an account is
   confirmed, and to suspend it now if it must stay down. The text above the tool says the
   same.
2. *Two more sentences a host reads:* the declined line of "Getting started" ("Change your
   profile below and we look at it again") now says to contact support, and the hint under the
   display name ("Changing your display name sends your profile for approval again") now says
   what the name is for. The plan's decision 26 names them.
3. *TikTok's by-hand way* (a code in the bio that staff read while TikTok's sign-in is not set
   up) is named in decision 25 and in open point 2. Nothing had to be built: `confirmSocialName`
   is the one step for every account staff confirm.
4. *Open point 2a's reason* was wrong: a customer can press "Follow" on a call's results page,
   which names the other person by the typed name, and Connect can follow a host for them after
   a call. The plan now rests the choice on what holds: the heading is shown again on her page
   and on every page where a call is asked for or booked.

**Where the code's reality was followed.**

- The plan put the heading helper into `host-page-words.ts`. That file imports the money
  helpers, which open the database, so a unit test of it cannot run alone; the helper is in
  `heading.ts`, and `host-page-words.ts` hands it on.
- Three proving steps were one bare write each. Each is now a short database step that takes
  the person's and the profile's locks first (the order everything in `profiles.ts` uses), so
  that the proof and the page going live cannot come apart if the server stops between them.
- An identity result cannot be made to pass by a script in Stripe's test area. The saving of
  an adult result became a named step, `saveAdultResult`, which the look at Stripe calls and
  the check scripts call with a pretended answer (as `safety-check` does for a result under 18).
- The Host Agreement (2.1) still says "We decide whether to approve a page", and names
  Instagram, TikTok and YouTube but not X. No legal text was changed in this part; both are
  written down for the lawyer.

**How it was built.** By Claude Fable 5.2 as the builder, from a brief, on the scratch database
`influencer_app_standin` with its own website on port 3410. Nothing was committed by the
builder. The check scripts ran from throwaway copies (the port swapped, and the scratch
database accepted where a phone-app check asks for a name ending in "_check"); every copy was
deleted.

**Checks (30 November 2026, all on the scratch database and Stripe's test area).** Each ended
with "All checks passed."

- Grown, the ones the plan names:
  - `accounts-check`, 240 checks (219 before). A new part 6f: the two steps in either order (the
    identity check first and then an account staff read; an account first and then the adult
    identity result); an account Connect read itself, and one proven by signing in at TikTok
    and at Meta; someone who has both when the profile is made; the email, once each time; not
    for a paused account, and lifting the pause then makes it live; not for a declined page
    (also after its host edits it) and not for a suspended one; staff's "Approve" still brings
    a suspended page back; the last account taken off hides the page, a newly confirmed one
    brings it back, unless staff suspended the page meanwhile; the account proven first is the
    heading, signing in again with the same account keeps its day, a different account gets a
    new one. And in part 5: a rename leaves the page approved and public, with the confirmed
    account as its heading, the new name below it and in the page's title, and no "@handle".
  - `verified-check`, 36 (30): the identity half. While Stripe is still checking, the page
    waits; the adult result makes it live in the same step, with one email; a result under 18,
    a check staff set aside, and no check at all never do.
  - `stand-in-check`, 159 (142). Part 12: Mia has paid calls from three people (one of them
    twice), a call cancelled late that was charged, a call nobody paid for and a paid call from
    100 days ago, and staff's card says "paid by 3 different people"; Lena's second report,
    about another host, says "1 earlier report of this kind, about 1 host"; "calls together"
    counts only the paid ones; a report with another reason shows neither sentence; and the
    second customer still pauses Mia, although three people paid her. Part 13, through staff's
    own page and its forms: the waiting list, its sentence about the name and "Decline" are
    gone; a page that is not live says what is missing and can be suspended; the sentence
    after a last account is taken off; a newly confirmed account brings the page back, and
    staff are told; a page staff suspended while it was not live stays down; a paused account
    with both steps done; and a page with nothing missing that is still not live (staged, as
    the app cannot make one) is offered "Approve".
  - `home-check`, 124 (118): the search finds two hosts who typed the same name, each card
    headed by her own confirmed account, which leads to her Connect page; the account proven
    later is listed and not the heading; a host with no confirmed account keeps her typed name
    as the big line; on her own page the heading is a link to the account; the list of
    followed hosts keeps the typed name.
  - `suggestions-check` with the home page itself, 115 (110): the same on the cards of
    "Suggested hosts", with an account that was only claimed never shown.
  - `booking-check`, 151, run again unchanged: it reads no page. The heading on the website's
    booking pages is checked where those pages are read: `app-booking-check` (asking),
    `app-now-check` (calling now) and `app-membership-check` (booking as a member).
  - From throwaway copies that also accept the scratch database: `app-hosts-check`, 75 (71:
    the heading in search and on a host's page with where it leads, two hosts with the same
    name, and a hidden page opened by a member still shows the typed name alone and none of
    her accounts); `app-home-check`, 93 (90: a suggested host's heading, two with the same
    name, the followed list without one); `app-booking-check`, 203 (200); `app-hosting-check`,
    88 (82: the fourth line of "Getting started" in each state, a rename and an edit after a
    decline that change nothing, and becoming a host through the app's own addresses with
    nobody approving, the pause lifted as the last step).
- Grown because they pinned what changed: `app-now-check`, 87 (85); `app-membership-check`,
  100 (97), with the heading for a member on a public page and the typed name alone on a
  hidden one; `journey-check`, 63, where the new host's page now goes live by itself;
  `agreements-check` with the document pages, 86 (85), where an edited declined page stays
  declined.
- Run again unchanged: `safety-check` (83), `auto-pause-check` (54, the paid-call rule moved to
  its own file), `photo-check` (293), `app-sign-in-check` (32), `top-price-check` (42),
  `membership-journey-check` (125).
- Unit tests: 104 files, 1,564 tests passed, with new ones for the heading
  (`heading.test.ts`), the two sentences on staff's card, the Hosting sentences and the
  declined email. `npm run typecheck` and `npm run lint` are clean.
- The phone app (`mobile/`): the type check and lint are clean; 28 test files, 339 tests
  passed, with new ones for the heading in each answer the app reads.
- The migration was tried on the scratch database with four staged pages: the one that was
  ready became live; the one without an account, the paused one and the declined one stayed
  as they were; no email was written. The four were put back afterwards.

**Check scripts that had to follow.** `accounts-check`, `app-hosting-check` and
`agreements-check` each held a check that a rename or an edit sends a page back to waiting;
each now checks the opposite. `journey-check` approved its new host by hand and now only
confirms her account. `app-hosts-check`, `app-home-check`, `app-booking-check` and
`app-now-check` list the exact parts of an answer, which now include the heading. The
clean-up of `accounts-check`, `app-hosting-check`, `home-check`, `suggestions-check`,
`app-home-check`, `app-booking-check`, `app-membership-check` and `verified-check` also
removes the confirmed accounts and the admins' record lines their new checks make.

**Astra's look at the code (30 November 2026).** "Request changes", six points and a word on
the shared test database. The builder read each against the code and decided.

Taken, each in its smallest form:

- *The one-time approval could undo a decline* (point 1). True: until today a declined page
  that its host edited went back to "pending" with its reason cleared, for a person to look
  again. That person is gone, so 0082 would have approved such a page if it had both proofs,
  and its host's next proof would have published one that had not. The migration now has one
  statement before the approval: a pending page whose latest decision in the admins' record is
  a decline is declined again. Its reason is not known any more (the edit cleared it). Tried
  on four staged pages: declined-then-edited with both proofs, declined again; the same with
  one proof, declined again; declined, then approved by staff, then renamed, approved; never
  decided and ready, approved.
- *Staff could approve a suspended or declined page while its owner's account is paused*
  (point 2). True, and older than this part, but it sat badly beside the new rule that a page
  never goes live by itself on a paused account. `decideProfile` now refuses it under the
  person's lock, with "This account is paused. Lift the pause before approving its profile."
  The button is still shown; the sentence says what to do. Pressing "Approve" on a page that
  is approved already still changes nothing.
- *The card step showed only the typed name* (point 5). Saving the card is what sends a paid
  request, and for a time a host keeps it books the call. The customer's card step now shows
  the host's confirmed account above its words, on the website's request page and in the
  app, and nothing when her page shows no account (hidden from the public). It is gathered in
  the one place both read (`cardHeading` in `src/lib/booking/request-page.ts`). And the
  phone's screen "your request may or may not have arrived" shows the heading it showed
  before the press.
- *A count called later reports "earlier"* (point 6). True, and older than this part: the
  number on every report's card is of every other report about the person, whenever made. It
  now reads "1 other report about this person." The new sentence beside it, about the
  customer's earlier reports of this kind, does count only those made before.

Not taken, with the reason:

- *A second staff member approves a page in the seconds while a first is pressing "The ID check
  was done by someone else"* (point 3). This is part 2's button, and the same point was
  weighed in both of its rounds: the page is suspended first on purpose, so that it is hidden
  whatever becomes of the rest, and the same button finishes a press that stopped half way.
  It needs two staff acting against each other on one host within one press. A page never
  goes live by itself in that gap: it is suspended. Written down under "What is open".
- *Run the migration only after the old servers have drained, with changes paused* (point 4).
  A procedure for a launch with real hosts; there are only test accounts. What it guards
  against cannot leave a page stuck: a page that became ready between the migration and the
  new code shows on staff's page as "Nothing is missing, and it is still not live", with
  "Approve", and its host's list tells her to contact support. The order is written down
  under "What is open" (corrected in the second round, below: the migration comes first).
- *The check scripts can change another session's data on the shared test database* (the
  review's last paragraph). True of these scripts as they have always been (they empty the
  attempt limits, run the money helper, put the founder's switches back). Nothing was changed:
  this build ran every one of them on its own scratch database with its own website, which
  is what the review asks for.

Checks after these changes, each "All checks passed.": `accounts-check` (241, one new: no
approval of a suspended page while the account is paused), `stand-in-check` (160, one new: "1
other report about this person"), `app-booking-check` (206, three new: the card step with no
heading, with one in the app and on the website, and none while her page is hidden),
`app-now-check` (87), `app-membership-check` (100), `journey-check` (63), `safety-check` (83),
`auto-pause-check` (54), `agreements-check` (86), `membership-journey-check` (125). Unit tests:
104 files, 1,564 tests. `npm run typecheck` and `npm run lint` are clean. The phone app: type
check and lint clean, 28 files and 339 tests, with the card step's heading in its check of a
request's answer.

**Astra's second round (30 November 2026):** "request changes", two points (six in the first),
both about migration 0082 and the order it is applied in. No code and no migration was changed.

Taken, as a correction of this record:

- *The order was written the wrong way round* (point 1). The first round's note said to apply
  0082 "together with the new code or after it". True as Astra says: with the new code first,
  a page that was declined and then edited is still "pending", and its host's last proof
  publishes it before the migration has put the decline back. The note under "What is open"
  now says: the migration first, then the new code. What the first round worried about (a
  page that becomes ready in between) is the milder case, and staff's "Approve" covers it.

Not taken, with the reason:

- *A decline from before the admins' record existed has no line in it* (point 2). Read against
  the history: profile decisions came with pull request 4 and the admins' record with pull
  request 7, both on 6 November 2026, so the gap is part of one day of building, long before
  anyone but test accounts. (A check script that calls the step directly writes no line
  either.) Such a page cannot be told from an approved page that was renamed, so the
  migration cannot decide it; a marker for it would be machinery for test data. The query
  that lists such pages is written under "What is open", for whoever applies the migration.

Checks after this round: nothing that runs was changed, so no check script was run again.
`npm run lint` and `npm run typecheck` are clean; unit tests: 104 files, 1,564 tests passed.

**The founder's two decisions (30 November 2026), given after pull request 168 was opened.**

1. *A page goes live only on an automatically proven account:* Instagram, YouTube or TikTok, by
   signing in or by Connect reading the bio itself. An X account, or any account a person on
   staff confirms by reading the bio, can be added as an extra, but does not count toward
   going live. ("If we want automatic host approval, we can't have this right?") This turns
   the builder's choice of decision 25 round. What changed:
   - One helper says which account counts (`countsForLive` in `src/lib/profiles/profiles.ts`:
     confirmed, and by nobody at Connect), and everything that asked "has she a confirmed
     account?" for the page being live now asks it: going live by itself; staff's "Approve";
     the rule that a live page keeps one such account (an extra can always be removed);
     staff's "Take this account off" (a page left with only extras is hidden).
   - Staff's "The code is there: confirm" is the plain step it was before this part: it
     confirms the account, which is then shown, and makes nothing go live.
   - Migration 0082 approves only a page with such an account.
   - What a host reads: "Instagram, TikTok or YouTube" in place of "one social media account"
     in the list and its sentences; the text above her accounts says that an X account, or one
     Connect has to look at itself, is shown but does not count; such an account's own line
     says the same. Staff's page says it above the accounts to check and in what a page is
     missing.
   - The heading is an account the page stands on: the automatically proven accounts come
     before the extras, so an X account that was confirmed first is listed and is not the
     heading. (The builder's; it follows from "an extra".)
2. *The private "Following" list keeps the host's typed name;* the heading stays only where
   customers choose or book. As built; nothing changed.

The plan's decision 25 and its open points 2 and 2a carry both, marked as the founder's.

**CodeRabbit's review of pull request 168 (30 November 2026):** four comments on lines, and
nothing more in the review's own text. Each was read against the code.

Taken:

- *The migration's note left out the old code still running after it* (on this record). True:
  under the old code an edit of a declined page still sends it back to "pending", after the
  migration has looked, and the new code would then publish it. The note under "What is open"
  now names both wrong orders and the right one: stop the old code, apply 0082, start the new
  code. How the old code is stopped is the deploy's own step.
- *`app-now-check` could leave a confirmed account behind when its new part stopped half way,*
  and the clean-up then could not remove the person. Its clean-up now removes the confirmed
  accounts of its own people first. (`app-hosting-check` got the same for the line that
  Connect's own reading of a bio writes.)

Not taken, with the reason:

- *Write staff's "account confirmed" record in the same database step as the page going live.*
  It no longer applies: by the founder's first decision above, an account staff confirm makes
  no page go live, and the step is again the one it was before this part.
- *Count a closed account among what a page is missing.* A page that is not live cannot belong
  to a closed account: closing an account suspends its page in the same step
  (`src/lib/profiles/closing.ts`), opening it again leaves the page suspended, and a closed
  account can neither apply nor prove anything. The row CodeRabbit describes cannot come about.

Checks after these changes, each "All checks passed.": `accounts-check` (245: an account a
person confirmed does not make a page live and staff cannot approve on it; the same account
then confirmed by signing in does; an extra beside it can always be removed and the account
the page stands on cannot; taking that one off hides the page although the extra is still
there), `verified-check` (38, two new: an adult result with only an X account a person
confirmed, and then with an automatic one beside it), `stand-in-check` (162: staff's own
"confirm" form changes nothing but the account, and the page says what is missing),
`app-hosting-check` (89: the app shows the extra as confirmed and not counting, the list still
asks for one of the three, and the heading is the account the page stands on), `journey-check`
(63: Connect reads the new host's YouTube code itself), `photo-check` (293), `app-now-check`
(87), `home-check` (124), `suggestions-check` with the page (115), `app-hosts-check` (75),
`app-booking-check` (206), `safety-check` (83), `agreements-check` (86). The migration was
tried again on four staged pages: declined and then edited, declined again; only an X account
a person confirmed, left waiting; an automatically confirmed account, approved; both kinds,
approved. Unit tests: 104 files, 1,565 tests passed. `npm run typecheck` and `npm run lint` are clean. Nothing in
`mobile/` was touched in this round.

**Astra's look at the commit with the founder's first decision (30 November 2026).** Five
points. The builder read each against the code and decided.

Taken, each a line or two:

- *An account staff had confirmed, proven by signing in afterwards, kept the day staff read its
  bio* (point 2), and so could take the heading from an account that was proven automatically
  before it. It now counts from the sign-in: the earlier day is kept only when the account was
  proven automatically already.
- *The accounts check wrote an X account as confirmed by nobody* (point 3), which the app never
  does. The fixture now uses an Instagram account.
- *Staff were told "now shown on the host's page" for a page that may not be public* (point 5).
  The notice now reads "The account is confirmed. It is shown on the host's page whenever that
  page is public."

Not taken, with the reason:

- *Send every approved page with no automatically proven account back to waiting, in the
  migration* (point 1). Nobody is a real host. On the test databases almost every approved
  page is one a script or the seed wrote straight in, with no account at all: `host@test.local`
  itself has none. That statement would hide all of them, for every session, and break the
  checks that use them. It stays under "What is open", for the day real hosts are let in.
- *Ask for one of the three networks as well as "confirmed by nobody", wherever an account
  counts* (the other half of point 3). The app cannot write an X account as confirmed by
  nobody: the one step that confirms an X account always writes who did it. A second
  condition in four places would guard against the check scripts only.
- *A YouTube, Instagram or TikTok account that staff confirmed while Connect's key was missing
  has no way to be checked again once the key is there* (point 4): its line says it does not
  count, there is no "Check now", and typing the same name again changes nothing. True, and
  only where Connect has run without its keys, which is the local test set-up; with them,
  such an account never goes to staff. The host can remove the account and add it again.
  Written down under "What is open".

Checks after these changes, each "All checks passed.": `accounts-check` (246, one new: an
account staff had confirmed, then proven by signing in, counts from the sign-in, and the
account proven automatically before it keeps the heading) and `stand-in-check` (162). Unit
tests: 104 files, 1,565 tests passed. `npm run typecheck` and `npm run lint` are clean. Nothing
in `mobile/` was touched.

**What was not tried.** Becoming a host from nothing by hand, in a browser and on the Android
test phone, with no admin: the scripts do every step through the website's forms and the app's
own addresses, but nobody looked at a screen, so how the heading looks (a long account name on
a narrow phone, say) is unseen. An identity result that really passes at Stripe and then makes
a page live: Stripe's answer is pretended. The migration on a database with real pages: the
scratch database had no page that was ready, so four were staged for it. `npx expo export` for
the phone app was not run: nothing was added to the three folders its bundler reads.

**What is open.**

- **The order on the shared test database (and at any real launch): stop the old code, apply
  migration 0082, start the new code.** No page that staff declined may become public without
  a staff decision, also during that step, and each other order has a hole:
  - *The new code before the migration:* a page that was declined and then edited is still
    "pending", and its host's last proof would publish it before the migration has declined it
    again.
  - *The old code still running after the migration* (CodeRabbit's point on pull request 168):
    under the old code an edit of a declined page still sends it back to "pending", after the
    migration has looked, and the new code would then make it live at its host's next proof.
  With the old code stopped first, neither can happen. How the old code is stopped is the
  deploy's own step; the repository does not hold one, and there is one server today. A test
  page that is "pending" and was last declined is declined again by the migration; every
  other pending page with a passed identity check and an automatically confirmed account
  becomes public, with no email. How many test pages this touches on the shared database was
  not counted.
- **A decline that is not in the admins' record is not put back.** The migration knows a
  decline only from that record. Two kinds are not in it: a decline made on 6 November 2026
  between the merge that brought profile decisions (#4) and the one that brought the record
  (#7, the same day), and a decline a check script made by calling the step directly. Such a
  page, edited back to waiting, cannot be told from an approved page that was renamed (both
  carry a decision's date and nothing else), and with both proofs 0082 approves it. There are
  only test accounts. To look first, on the database it is applied to:
  `select p.handle from host_profiles p where p.status = 'pending' and p.decided_at is not
  null and not exists (select 1 from admin_actions a where a.target_user_id = p.user_id and
  a.action like 'profile %');` and suspend any page in that list that should not be public.
- Two staff who act against each other on one host in the same seconds (one pressing "The ID
  check was done by someone else", the other "Approve" on the page that the first has just
  suspended) can leave the page approved on a check that is then set aside. Staff press the
  first button again.
- A page that is declined again by the migration has no reason to show: the edit that sent it
  back to waiting cleared it.
- **While Connect's own key or sign-in for a network is missing, nobody can go live on that
  network** (its accounts are read by staff then, and are extras). The local test set-up has
  none of the three, so a test host goes live there only through a check script that pretends
  the network's answer, or through staff's "Approve" on a page the app could not make live.
- **A page that is live today with no automatically confirmed account stays live.** Nothing
  takes such a page down, and its host can remove an extra and stay public; only staff's
  "Take this account off" and "Suspend" hide it. Today these are test pages only (most are
  written straight into the database with no account at all, the seeded test host among
  them), which is why the migration leaves them. Before real hosts are let in, look:
  `select p.handle from host_profiles p where p.status = 'approved' and not exists (select 1
  from social_accounts s where s.user_id = p.user_id and s.confirmed_at is not null and
  s.confirmed_by is null);`
- **An account staff confirmed while Connect's key for its network was missing** does not
  count, and is not checked again by itself once the key is there: the host removes it and
  adds it again. Only where Connect has run without its keys.
- **The email still says "Your Connect page is approved".** It is the email that exists, and
  the founder's own word ("approved by the app"). Say if it should say "is live".
- **The search boxes still say "@handle"** ("Name, @handle, or Instagram, TikTok, YouTube or X
  name"): a Connect handle can still be searched for, with or without the "@".
- **Staff's own pages still write "@handle"** beside a host's typed name.
- **A page declined before today** stays declined until staff approve it; its host is told to
  write to support. Nothing declines a page any more.
- **An older copy of the phone app** shows a host as before (typed name and "@handle"): it does
  not read the new part of the answer. A copy from this build refuses an answer without it.
- **A host cannot choose which account is her heading** (the plan's "Not built"): it is the
  one proven first.
- Part 4 of the plan (the face check) is not built.

**For the lawyer** (`docs/for-the-lawyer.md`, section 34): that no person approves hosts, and
what "confirmed" now means; the Host Agreement's "We decide whether to approve a page" and its
list of networks without X; the rename with nobody's yes; a network's name and an account's
name as the heading, and whether it suggests that the creator herself is on the call; and the
customer's earlier reports shown to the person who decides.

## The walk's findings put right (plan 61, 30 November 2026)

**What it is.** The walk of plan 45 on the Android test phone (30 November 2026) ended with
about thirty findings. This change fixes them in one go, each the simple way; the plan,
`plans/61-walk-findings.md`, lists every finding with what was done, and what was left and why.
The founder's rules for it: no live push and no timer, one wording for one thing, say a refusal
early where the app already knows the state, and leave what needs new server work.

**What changed, in short.**

- *Safety.* Every form that takes a password or an email address posts (`method="post"`), so a
  form pressed before the page has come alive never writes what was typed into the address
  (`src/components/auth-forms.tsx`, `src/app/admin/secure/secure-form.tsx`). A follow is refused
  for a blocked pair, whoever blocked (`follow` in `src/lib/follows/follows.ts`,
  `FOLLOW_REFUSED`); the automatic follow after a call is as plan 30 left it.
- *The app reads again.* The opening question (`/api/app/start`) is asked whenever one of the
  places at the bottom comes into view, and when Home or Account is pulled down. A pause, its
  lifting, and the switches for "available now", messages and "Delete my account" then show
  without reopening the app. An unchanged answer keeps the same object, so nothing is redrawn
  (`openingAfter`).
- *Nothing happens silently.* The asking screen says the answer to a press at its top and goes
  there. Every "Try again" screen opened from another screen has "Back". "Please update" names
  the store in one line (no button: the app has no store address yet). When a person is sent
  home because "Messages" or "Delete my account" was switched off under their finger, Home says
  why, once (`mobile/src/lib/home-word.ts`). A host's page tells a paused person at its top that
  they cannot follow or ask.
- *One wording.* "Sign in" and "Sign out" on the website and in the apps (the page's address
  stays `/login`; the admin pages and the legal documents are unchanged). "Nobody can come back
  in." "Finished" or "Cancelled" on a call's row, one of them. Weekly hours in the 12-hour clock,
  with "midnight" for the end of a day (`clockWords`, `hoursLine`). Time zone names with a
  space. "write to support@…" in the two Account sentences. Amounts with a thousands mark, from
  one writer (`moneyText` in `src/lib/format.ts`, used by `formatMoney`, `dollars` and the small
  local helpers). A customer who blocks a host reads the sentence the right way round
  (`END_WORDS.blockWhat`, third part).
- *Said only when true.* "The booked start was …" only once the server's own time has reached
  the start (`startLine`); in between "The call starts now." and one more question to the
  server. No host rating line for someone with no host profile. A paused person's home says
  "You have no call coming up." "Write to" is not offered across a block, and neither it nor
  "Report or block" for a person whose details have been removed (`detailsRemoved`). The app
  says "Pull this page down to update." where the website says "Refresh this page".
- *Largest text.* On Android the tab bar shows icons only from 1.3 times the ordinary text size;
  the names under the call room's round buttons and the tick in its box keep their size; the
  words inside the home calendar's grid grow to 1.3 times at most.
- *Order.* "Back" stands first on "Report" and "Test your connection".

**What the app's answers changed.** `AppResults`: `afterEnd`, `report` and `block` can now all
be null together (a person whose details were removed); the app's own check of the answer
allows it. `AppAccount.ratings.lines` has one line for someone with no host profile. No new
address, no new field, no migration.

**Left as it is.** Saying the requests stop and the joining stop at the top of a page: the app
is not told those two stops outside the refusal itself, and telling it is new server work. The
developer-only "Tools" button and the seeded customer's test bank disputes. Why "was just now"
showed early was not found in the code; the new rule cannot say it early, and the phone's count
is to be looked at on the next walk.

**Checked.** The type check, the lint and the unit tests of the website (1,518) and of the app
(337) pass. The check scripts that pin changed words were brought in line and not run, and
nothing was tried on a phone: both are still to do before this is relied on. The points for the
lawyer are in `docs/for-the-lawyer.md`, section 35.

### Second round: the review's points and the two later walks (plan 61, 30 November 2026)

**The review.** The money writer moved to `src/lib/home/money.ts`, a folder the phone's bundler
reads (`mobile/metro.config.js`); `src/lib/format.ts` hands it on. The asking screen goes to its
top after a lost answer too. A pause met on the asking screen is told to the whole app, and a
host's page asks the opening question whenever it comes into view. The delete refusal is the
deletion's own sentence (`DELETE_WORDS.off`) and is said on Home or on the "18 and terms" step.
The website's results page offers no "Write to" across a block. `BLOCK_WORDS` and the unblock
sentence no longer say who asks whom. A call's words in the home calendar keep their size.

**New on the server.** `setAvailableNow` refuses switching on while a call of hers is under way
(`NOW_WORDS.callUnderWay`). A calendar page says how far ahead a kept time must start
(`keptIntroWords`). The app's results say when a call can no longer, or never, be rated. A
receipt and a refund answer speak to their reader. After "Accept" the app's notice is
`WAITING_WORDS.acceptedOthersTold`. The website's countdown follows the app's rule for "The
booked start was …".

**New in the app.** `EXPO_PUBLIC_STORE_PAGE` (a button on "Please update"; one sentence without
it). Titles grow to 1.5 times at most. A day and a time are joined with a comma (no "at" on an
iPhone). The chat box is emptied at the press. Radio buttons carry "checked". A phone signed out
from elsewhere says so on its first screen (`SIGNED_OUT_HERE`). Times on forms are read in the
12-hour clock (`clockRead`); "Remove" for a kept time asks first; its answers are said beside
the button. The report form shows the message it is about. Collecting asks "Are you sure?".

**Left, with the reason,** is in the plan under "Second round": what needs a real iPhone, what
needs new server work (a saved card for paying by hand and for adding time), what is a decision
(what an app may say about joining a membership elsewhere; "Member since"), and what the code
already does by email while the walk's helper was off (an invitation taken back, a pause lifted).

**Checked.** Type check, lint and unit tests of the website (1,518) and of the app (337); the
Android bundle builds (`npx expo export --platform android`), so the bundler resolves every file
the app imports. No check script and nothing on a phone was run.

## The rest of the walk of the phone apps (plan 45, part 20, 30 November 2026)

**What it is.** The rest of part 20's walk, on the Android test phone and the iPhone simulator
(steered with idb, installed for this), against the test website on that day's `main`. Nothing
was built. The whole record is in `plans/45-phone-apps/20-the-whole-journey.md`, under "As
walked, the rest": each step of section 3 with its proof, every finding with where it went, and
what is still owed.

**Walked.** Steps 1 to 25 of section 3, some with gaps: signing up, following, asking, accepting
and paying (on the iPhone with the card that needs the bank's approval); the call and its chat;
a refund; "available now" both ways; "End call now" six times; messages, reports and blocks;
memberships in each position of the switch, the 14 days, and a paused member's "Resume";
becoming a host; hours and a kept time; earnings with "Other earnings" on the iPhone; the
password change with two sign-ins; a paused account; the switches one by one; the two wipes;
every screen in dark with the largest text; the refused states. People were made for the walk
and removed, and everything was put back.

**What it found** went into plan 61 (pull request 164), which fixed most of it and lists what
was left and why. The founder's decisions of the same day are plans 58, 59 and 60 (pull requests
159, 160, 161). A few small notes of the walker are in neither list of plan 61; the plan names
them.

**Still owed.** A real iPhone (VoiceOver, the camera and microphone, "Return to the Connect
app", the bottom edge under the tab bar). The video service reaching the server (a count of
time, a charge, a rating, added time, a member's call). The ID key (a real age result). Four
decisions of the founder left open by plan 61. And for the walker alone: a store-style build
(step 26), the legal pictures as a step (step 27), and plan 61's fixes looked at on a phone.

## Three small decisions: "Member since", the hold line, the folded list (plan 63, 30 November 2026)

**What it is.** The founder's decisions of 30 November 2026 on the points plan 61 left open.
The plan is `plans/63-three-small-decisions.md`.

**"Member since" is the first joining.** `memberships.since` is written once, when the first
month's hold is accepted, and a "Resume" no longer overwrites it (`recordIntent` in
`src/lib/membership/charge.ts`). Everything that reads the date follows without a change: the
host's list of members on the website and in the app (`HOST_WORDS.memberSince`), the order of
places at a renewal (`placesKept` in `src/lib/membership/rules.ts`), and the suggestion of whom
to pause when a host offers fewer hours (`workOutCut` in `src/lib/membership/room.ts`). This
replaces "counted from their last joining or resuming" in row 11 of plan 19's rulebook. A
membership that ended and begins again with a new invitation is a new row with a new date. Rows
resumed before this change were not repaired (test accounts only). No migration.

**After the hold, the customer is told what is held.** `CALL_WORDS.held`: "$40.00 is held on
your card. You are charged after the call." `gatherCallPage` decides it once, as `heldWords`:
the customer, a call paid by card, the payment "held", the page in the state "room", and the
booked start not yet reached (time added during a call is held on its own). The website's page
hands it to the call room (`heldWords`), which draws it under the countdown and on the camera
check and hides it at the booked start by its own clock, so a page left open drops it too (a
point of the review). The app is sent it as the page's `words`, which the call's screen already draws above
the countdown, so installed copies show it. The app's countdown hides it at the booked start by
its own count (`Countdown` in `mobile/src/app/calls/[id].tsx`, a point of CodeRabbit's review).
The host is never sent it.

**A long "Not ready yet" list is folded in the app.** With more than six lines
(`WAITING_LINES_AT_ONCE` in `mobile/src/lib/earnings-rules.ts`, the number of the website's
earnings box, which already closes its list above six) the earnings screen shows the total and
one button, "Show all 30 lines" / "Hide the list". The server's answer is unchanged.

**Decided, not built.** With the apps' memberships switch on "use only", the app says nothing
about an open invitation (`shownInApp` in `src/lib/app-door/membership.ts` stays as it is): a
pointer to the website to pay risks Apple's rules, and the invitation email reaches the person.

**Checked.** Type check, lint and unit tests of the website (1,552) and of the app (339).
`membership-check` and `app-calls-check` were brought in line and not run; nothing was tried on
a phone.

## A card typed in again is kept for the call (plan 64, 30 November 2026)

**What it is.** The founder's wish of 30 November 2026, from the iPhone walk: a customer whose
saved card could not be held pays by hand on the call's page ("Hold $X and confirm the call"),
and "Add time" was then refused because that card "was not saved". The typed card is now kept
for the call like a saved card. The plan is `plans/64-a-card-typed-in-again-is-kept.md`.

**Keeping it.** `startHold` in `src/lib/payments/hold.ts` (the website's and the app door's one
by-hand step) tells Stripe to keep the card that pays the hold (`keepTypedCard`:
`setup_future_usage: "off_session"` on the PaymentIntent, which already carries the customer),
before the card form's secret is handed out. Only for a call's own payment, and only for a
booking whose words say the card is kept until the call is over (`cardKeptForTheCall` in
`src/lib/booking/rules.ts`).

**First the try, then the form.** Stripe refuses a background try on a hold that carries that
mark. So `startHold` hands out no card form while the booking's saved card is still to be tried
or is being tried (`byHandStepOf`: a try is over when its action is written down and no longer
under way, or the customer was told the card failed). It throws `CardTriedFirstError` with
`CALL_WORDS.payCardTriedFirst`; the website's pay panel asks again every 3 seconds, the app
shows the sentence. The try itself (`confirmWithSavedCard`) is unchanged. A side effect: while
a host's payout account is not ready, no try is made, so the customer cannot pay by hand either.

**Writing it down.** `applyHeld` writes the kept card on the booking
(`bookings.stripe_payment_method_id`) through `keepTypedCardForCall` in
`src/lib/membership/cards.ts`, under the card's lock and with a line in `booking_cards`
(`bookingCardSeen`), before it judges whether the hold counts. Letting a hold go does the same
(`keptCardOf` and `applyReleased` in `src/lib/payments/actions.ts`, and the helper's finish of
a release in `src/lib/payments/jobs.ts`): a hold the bank approved just before a host cancelled
still has its card written down. So a card Stripe keeps is always removed. A card a membership
or a contribution has is left theirs.

**Removing it.** `removeSavedCards` in `src/lib/booking/jobs.ts` picks a booking that has a card
set-up or a card written on it, and removes both cards (the one from the set-up, the typed
one). When it runs is unchanged: the call over, cancelled, or the request ended. It clears the
booking only if the card it read is still the one written there.

**"Add time".** `savedCardOf` in `src/lib/extend/extend.ts` is unchanged in what it does: it
uses the card of the call's own hold when Stripe keeps it for the customer, which the typed
card now is. A bank that wants approval for the extra amount ends the request with the sentence
that was there before.

**Words.** One new point at the confirm-and-pay step, `CARD_KEPT_RULE` in
`src/lib/call-page/words.ts`, shown when `cardKept` (`src/lib/call-page/gather.ts`) is true, on
the website and in the app (the app draws the server's points). Stripe's card form adds its own
line about future payments. The ticked box of a request is unchanged, and so is its version.
`docs/for-the-lawyer.md`, section 36.

**The same step elsewhere.** A membership month paid by hand, "Resume" and a monthly
contribution already kept the typed card. A one-time contribution and a tip use it once, by
design. Nothing was changed there.

**Checked.** Type check, lint and unit tests of the website (1,560), and the type check of the
app. `scripts/extend-check.ts` (journey 9) walks the real case: a saved card that cannot be
held, no card form before that try, a second card typed in, more time held on the typed card,
both cards removed after the call. The check scripts passed on the first build; they were not
run again after the three points of Astra's review were taken (the gate, the release, journey
9). No migration.

## A host picks her heading (plan 62, "Heading choice", 30 November 2026)

**What it is.** The founder's decision of 30 November 2026: a host with two or more
automatically proven accounts (Instagram, YouTube, TikTok) can pick which one is her heading.
The plan is the section "Heading choice (after part 3)" at the end of
`plans/62-stand-in-hosts.md`. A host who picks nothing keeps the heading part 3 gave her: the
first automatically proven account.

**Stored.** One yes/no mark on the account's own line: `is_heading` on `social_accounts`
(migration 0083, "no" by default). At most one of a host's accounts carries it.

**The order.** `FIRST_PROVEN` in `src/lib/profiles/profiles.ts` now reads: the accounts
confirmed automatically before the extras, among them the picked one first, then the one
proven first. Her page and its title, search, suggestions, the booking pages and the phone
all read this one order, and were not changed. Because the extras always come last, an X
account can never be the heading, whatever is marked.

**The step.** `chooseHeading(userId, accountId)` in `profiles.ts`, with her profile locked. The
account must be hers ("That account is no longer on your profile.") and must count
(`countsForLive`; `HEADING_MUST_COUNT` otherwise). One write puts the mark onto it and takes
it off every other account of hers. No limit on switching, no email, nothing in the admins'
record.

**Falling back.** A removed account (by her, or by staff's "Take this account off") loses its
line, and the mark with it. `addSocialName` (another name typed over it) and `writeConfirmed`
(a different account signed in on that network) write the mark as "no". Signing in again with
the same account keeps it. The heading is then the first automatically proven account again.

**Which buttons there are.** `headingChoice` in `src/lib/profiles/heading.ts`: nothing while
fewer than two of her accounts count; otherwise which one is the heading and which others can
be picked. The same order as `FIRST_PROVEN`, in plain code.

**The website.** `src/app/host/page.tsx`: under the account that is the heading, the sentence
`ACCOUNT_WORDS.isHeading`; beside each other account that counts, the button "Use as my
heading" (action `pickHeading` in `src/app/host/actions.ts`).

**The phone.** Each account in the Hosting answer has two new fields, `heading` (the sentence
or nothing) and `asHeading` (the button's label or nothing) (`src/lib/app-door/hosting.ts`,
`types.ts`; the app's own check of the answer in `mobile/src/lib/hosting-rules.ts`). The step
is `POST /api/app/hosting/accounts/[id]/heading`, next to `ready` and `remove`. The screen is
`mobile/src/app/hosting/accounts.tsx`.

**For the lawyer.** The sentence in `docs/for-the-lawyer.md`, section 34 (part 3, point 2),
that said the heading is not the host's choice now says what she can pick.

**Checked.** Type check, lint and unit tests of the website (1,572) and of the phone app (341).
`scripts/accounts-check.ts` (257 lines, all ok) and `scripts/app-hosting-check.ts` (96 lines,
all ok), each against a test website on a scratch database: no button with one account that
counts; an X account and someone else's account refused; picking changes her page, its title,
the search and her page in the app; a replaced, a removed and a retyped account fall back.
Suggestions and the booking pages read the same order and were not walked again. Nobody
looked at a screen: the button was not pressed in a browser or on a phone.

**After Astra's review (30 November 2026).** One point taken, three not.

- *Taken: the phone app takes an answer without the two new fields.* The app's check of the
  Hosting answer (`mobile/src/lib/hosting-rules.ts`) asked for `heading` and `asHeading` on
  every account. If the website is ever put back to a state from before this change, a host
  with an account could not open Hosting in the app at all. A missing field is now taken as
  "nothing"; the screen draws no line and no button for it.
- *Not taken: a button on an old screen can pick the account that has since taken that
  line.* Mia's phone still shows TikTok @old; on the website she has connected @new, which
  keeps the same line. Pressing the button beside @old makes @new her heading. Both accounts
  are hers, the screen reads everything again and shows which one is the heading, and one
  press puts it back. "Remove" and "Check now" beside the same line behave the same way.
- *Not taken: the server does not ask for two accounts that count.* A mark on her only
  account that counts changes nothing anyone can see: that account is the heading anyway, and
  it stays the heading when a later one is added, as the first proven would.
- *Not taken now, to do before real hosts: pages approved before part 3 with no account that
  counts.* An automatic security scan of part 3 found that such a page (approved with only an
  X account, or with none) can remove its last confirmed account and stay live, under the
  typed name alone. No page can get into that state any more: going live, staff's "Approve",
  removing, replacing and "Take this account off" all ask for an account that counts. Only
  test accounts from before part 3 are in it, and the shared test data relies on approved
  pages with no accounts, so nothing was changed. **Before the first real host: look for
  approved pages with no automatically confirmed account, and put them back to waiting.**
## Approve with the saved card, without typing it again (plan 65, 30 November 2026)

**What it is.** The founder's wish of 30 November 2026: "Not having to type the whole card again
when paying by hand or resuming a membership." When the background try on a booking's saved card
is answered "the cardholder must approve", the call's confirm-and-pay step now offers to approve
with that card ("Visa ending 3184", "Approve with your bank", "Use a different card") in place
of the card form. The plan is `plans/65-approve-with-the-saved-card.md`. Built for a call's
hold only; memberships are listed there as not built.

**The rule.** `onlyApprovalMissing` in `src/lib/payments/rules.ts`, plain logic. It reads a
PaymentIntent and the booking's saved card. True when the status is `requires_action` with that
card on the intent; or the status is `requires_payment_method` and `last_payment_error` names
that card with the code `authentication_required` or `payment_intent_authentication_failure`,
or the decline code `authentication_required`; or there is no `last_payment_error` and the
intent's metadata carries `approveCard` (`APPROVE_NOTE`) with that card's id. An error always
wins over the note. `cardShown` gives the brand and last 4 digits of a card that is still
attached to a customer.

**The pay step.** `startHold` in `src/lib/payments/hold.ts` is unchanged up to and including the
gate of plan 64 (`CardTriedFirstError` while the saved card's try is not over). Then, only when
the booking has a card written on it (`byHandStepOf` now hands that card back), the intent is
retrieved and the rule is asked, **before** the update that sets
`setup_future_usage: "off_session"`: Stripe clears `last_payment_error` on an update. The same
update writes the note into the metadata, so the next request still knows. `cardToApprove` then
retrieves the payment method for its brand and last 4 digits; if that fails, it is logged and
the card form is offered. Nothing about a hold being written down changed: an approved saved
card comes through `applyHeld` like any card, and `keepTypedCardForCall` does nothing for a card
that is the booking's already.

**One card, two bookings.** A customer can confirm one booking's hold with the saved card of
another of their bookings. `bookingMayRemoveCard` in `src/lib/membership/cards.ts` now answers
false while another booking names the card in `bookings.stripe_payment_method_id`, under the
card's lock; `removeSavedCards` then clears only its own booking's reference, and the last
booking's clean-up detaches the card. `keepTypedCardForCall` does not write down a card whose
line in `booking_cards` is marked removed. After CodeRabbit's review the same guard
(`bookingCardRemoved`) is in `finishCardStep` in `src/lib/booking/bookings.ts`: a request whose
card another booking's clean-up has just removed ends at its card step with a card message and
is not sent. That also covers a booking whose card is so far only on its set-up at Stripe; the
clean-up does not read other bookings' set-ups. The app now asks "pay" again after a failed
approval, and the website's `afterNotApproved` moves on when the money is held after all.

**What travels.** `startPaymentFor` in `src/lib/payments/steps.ts` turns `approve` into
`AppApprove` (`src/lib/app-door/types.ts`): `paymentMethodId` and five sentences from
`approveWords` in `src/lib/call-page/words.ts` (`cardName` makes "Visa ending 3184"; an unknown
brand is "Card"). Both addresses pass it on: `src/app/api/calls/[id]/payment/start/route.ts`
and the "pay" step of `src/app/api/app/calls/[id]/[step]/route.ts`. No card number, month or
year is ever read or sent.

**The website.** `ApproveStep` in `src/app/calls/[id]/pay-panel.tsx` calls
`stripe.confirmCardPayment(clientSecret, { payment_method })`, which shows the bank's step, and
then asks `/payment/sync`, also after an error (the hold may be in place all the same). After
an error the panel asks `/payment/start` again (`afterNotApproved`): if the server no longer
offers approval (the card was declined), the card form is shown with the error above it. "Use a
different card" switches the panel to the card form on the same secret.

**The app.** `approveOf` in `mobile/src/lib/call-rules.ts` checks the offer; an installed copy
without it ignores the extra field (`isPayStep` does not mind it) and shows the sheet.
`approveHold` in `mobile/src/lib/card.ts` calls the kit's `confirmPayment` with
`paymentMethodData.paymentMethodId`. In `mobile/src/app/calls/[id].tsx`, `pay` takes a way:
"start" (the page's button; with an offer it only puts the choice on the screen), "approve" and
"other" (the sheet). Every press asks "pay" anew. For the approval the kit is started with
`urlScheme: APP_SCHEME`, so on an iPhone a bank's own app or page comes back through
"connect://safepay" (the kit makes that address). `useCardReturns` hands it to
`handleURLCallback` (`isBankReturn` in `call-rules.ts`), and
`mobile/src/app/+native-intent.ts` (`redirectSystemPath`) answers null for it, so the router
opens no screen. The card sheet's own start-up is unchanged.

**Checked.** Type check, lint and unit tests of the website (1,569) and of the app (343).
`scripts/extend-check.ts` has a new journey 9b (the saved card is swapped for
`pm_card_authenticationRequired` before the try; it ends with one card on two bookings) and one
more check in journey 9; `scripts/booking-check.ts` one more in journey 7. The first build was
run: `extend-check` failed three lines, all from the cleared `last_payment_error`, and
`booking-check`, `payments-check --payouts`, `app-booking-check` and `app-calls-check` passed.
After Astra's review (all points taken: the cleared error, the iPhone return address, the card
on two bookings, the website's refresh after a refusal) they were run again: `booking-check`,
`payments-check --payouts`, `app-booking-check`, `app-calls-check` and `membership-check`
passed; `extend-check` stopped at journey 8, because the shared test host had open calls of the
run before at nearly the same pretend times (plan 61: no "available now" during a call). The
script now moves its times until none of her open calls is in the way, and marks its own calls
closed at the end. Journeys 9 and 9b have not run with the fixes yet. The
bank's own step cannot be clicked by a script: that the money is then held on the saved card,
and a different card after an unfinished approval, are to be looked at by eye. No migration.
`docs/for-the-lawyer.md` is unchanged: no words a customer agrees to changed, and no card is
kept anywhere new.


## Stand-in hosts, part 4: the automatic face check (plan 62, 30 November 2026)

**What it is.** A host about whom a report "Someone else took my call" is open must pass a face
check before entering each call she hosts, until staff close the report. Nobody else is ever
asked. Amazon Rekognition says whether a live person is in front of the camera, and compares
one picture from that moment with the picture of her face from her identity check, which the
server fetches from Stripe then. Connect stores no picture and no measurement: one line for
each check (who, which call, how it came out, when). The plan is part 4 of
`plans/62-stand-in-hosts.md`; what was chosen while building is in its "Part 4, as built".

**Switched on, and not set up.** The founder decided that the check is on when merged. The
switch is `faceCheckOff` in `src/lib/safety/switches.ts` (false unless staff set it; the box
"The face check is on" on `/admin/reports`). There are no Amazon keys yet. While a setting is
missing (`faceCheckConfigured()` in `src/lib/safety/face-services.ts` says no), a host who is
asked cannot enter her calls, no agreement is taken, and each admin gets one email for each
such call; staff's switch lets hosts in meanwhile. (First built the other way round; see
"After Astra's review" below.)

**Stored.** Migration 0084: the table `face_checks` (id, user, call, outcome, when; the outcome
is "passed", "failed" or "by_eye"), the occasion "face_check" for an agreement, and the switch.

**The rules** are in `src/lib/safety/face-check.ts`:

- `faceCheckState(host, call)`: not needed (no open report, or switched off); done (this call
  has a "passed" or a "by_eye" line); no tries (3 "failed" lines for this call); or needed,
  with the tries left.
- `faceCheckAtEntry(host, call)`: asked by the join check (`src/lib/video/enter.ts`) for a
  host, after everything else has said yes and before a pass is made. It gives the sentence
  that keeps her out, or nothing. The refusal's reason is "face_check" (status 403). The
  website's address sends that reason along; the app's address answers "not_valid" with the
  sentence and a new part of a refusal, `page` (`src/lib/app-door/types.ts`), which is
  `/face-check?call=…`.
- `startFaceCheck`: only for the call's host, only while one is needed and the call's room is
  open. Without her agreement to the Face Check Notice in effect nothing is started: the tick
  is written first (`acceptFaceCheckNotice` in `src/legal/accept.ts`), then Amazon is asked
  for a session. The answer is Amazon's number for it, the try's own number, and a mark made
  with the server's secret from the host, the call and those two (`markFor`).
- `finishFaceCheck`: checks the mark, asks Amazon how the video came out, fetches the ID
  picture of her newest passed identity check from Stripe, has Amazon compare the two, and
  writes the line, one at a time for each host and call, under the try's own number. Under 90
  for "a live person" or for "the same face" is "failed" (both marks are settings). No usable
  ID picture at Stripe: no line, she stays out, and each admin is emailed once. The third
  "failed" line emails each admin once, and a call that has not started is then cancelled by
  Connect at no charge (`cancelCall`, as for a paused host's calls).
- `enterWithoutFaceCheck`: for a host based where she may say no (`mayDeclineFaceCheck` in
  `face-words.ts`: the 27 countries of the EU and the United Kingdom). Writes "by_eye" for
  that call and emails each admin once.
- `tellHostOfFaceChecks`: the one email to the host, in the report's own step
  (`createReport` in `reports.ts`), while the check is switched on.

**Amazon and Stripe** are behind `src/lib/safety/face-services.ts` and nowhere else: a liveness
session made with no storage place and no audit pictures; its result; the picture of the face
from a Stripe identity check (the check's last report, its `selfie` file, a link that runs out
after 30 seconds, read at once); and the comparison. The settings are listed at the top of
that file. The Amazon keys have names of their own (`FACE_CHECK_AWS_…`), so the server never
uses Amazon keys that are set in its surroundings for something else.

**The pages.** `src/app/face-check/page.tsx` (the notice, the box, "Start the face check", and
for a host who may say no the second button), with `face-check-steps.tsx` (the browser's side
of the steps) and `liveness.tsx` (Amazon's ready-made screen, loaded only there and only in the
browser). Two addresses, `POST /api/face-check/start` and `/finish`. The website's call screen
(`src/app/calls/[id]/call-room.tsx`) shows the sentence and the link.

**The legal texts.** A new document, the Face Check Notice (`face-check-notice`, a draft, in
effect 30 November 2026, page `/face-check-notice`, not in the footer). Third drafts of the
Identity Check Notice and of the Privacy Policy, in effect 1 December 2026. Two sentences that
said Connect never receives the photos now say that it never keeps them
(`identity-words.ts`, `book-words.ts`).

**The phone app.** `mobile/src/app/room/[id].tsx`: after such a refusal, the sentence and two
buttons stand in place of the camera check, "Do the face check" (opens the page in the phone's
browser, `mobile/src/lib/website.ts`) and "I have done it: join the call"; entering is tried
again when the browser is closed. `mobile/src/lib/api-rules.ts` keeps a refusal's `page`.

**Packages added.** `@aws-sdk/client-rekognition`, `@aws-amplify/ui-react-liveness`, and
`aws-amplify`, which the second requires beside it. `npm audit` names nothing in them (its 14
findings are in the test and build tools that were there before).

**Not built, on purpose.** The lines on staff's page (the emails say what staff need); a button
to take the consent back (by email, and by hand); tying a pass to one device (see the plan's
"What this cannot stop"); a pretend mode inside the server (the check script hands pretended
answers to the functions instead).

**Checked.** Type check, lint and unit tests of the website (1,574) and of the phone app (342),
and a production build (Amazon's screen bundles for the browser).
`scripts/face-check-check.ts` (76 lines, all ok), against a test website on a scratch database
and Stripe's test area, with Amazon's and Stripe's answers about a face pretended: nobody is
asked without an open report; with one, both ways into a room refuse, also when asked
directly; no tick, no check, and Amazon is not asked; a pass lets her in for that one call and
does not close the report; a check started for one call is refused for another; three fails
keep her out, email staff once and pause nobody; the customer's real $40.00 hold for that call
is let go by the helper, at Stripe too; a host in Germany may say no and enter, a host in the
United States may not; no ID picture at Stripe is "by eye"; the switch; the missing keys; the
closed report; one check writes exactly one line in one table, and neither pretended picture
is in any column of the database. For that script the test website was started with pretended
Amazon settings, so that its join check counts the face check as set up; nothing the script
asks of the website reaches Amazon.
Run again on a test website with no Amazon settings, as it will be when this is merged:
`stand-in-check` (162), `app-room-check` (86), `end-now-check` (91), `agreements-check` (76),
`safety-check` (83), all ok.

**Not done.** Nobody has seen Amazon's screen run, and no real face was compared: there are no
Amazon keys, and no restricted Stripe key on this Mac. How Stripe hands out the picture of a
check (a file link that runs out after 30 seconds, and a key tied to a fixed address for a
picture older than 48 hours) is from memory and from the types that ship with Stripe's
package, not from Stripe's guide. Which Amazon regions offer Face Liveness was not looked up.
The phone app's button was not pressed on a phone. The first try with real keys is the
founder's (the plan's "Open, for the founder").

**After Astra's review (30 November 2026).** Eight points. Four taken, one taken in part, three
not. The founder's rules were kept as they are: switched on, the "no" only for the EU and the
UK, no automatic pause.

- *Taken (1): a missing setting, or a picture Stripe does not hand over, let her in.* As first
  built, a host with an open report entered with only an email to staff when an Amazon
  setting was missing, and a check ended as "by eye" (she enters) when Stripe gave no
  picture, also when Stripe merely answered with an error at that moment. Now nothing but a
  pass, or an EU or UK host's "no", opens the door. Not set up: she is asked and stays out, no
  agreement is taken, staff are emailed once for each call, and staff's switch is the way to
  let hosts in. Stripe not answering, or the picture not loading: "try again", no try
  counted. Stripe clearly has no picture (or Amazon cannot read it): she stays out, no line
  is written, staff are emailed once for that call, and decide the report or have her do the
  identity check again. "by_eye" is now written only for a host who said no.
- *Taken (2): after three fails the customer could still be charged.* A customer who
  cancelled late himself, or pressed "End call now" before the booked start, in the minutes
  after the host's third fail, would have paid the late price. Now `finishFaceCheck` cancels a
  call that has not started, as Connect, at no charge, with `cancelCall` (the step that
  cancels a paused host's calls): the hold is let go at once and the customer gets the email
  that Connect cancelled. A call that has already started cannot be cancelled and is left to
  its record: "End call now" charges a customer the rest only if the host was in the call,
  and she was not. If the cancelling itself fails, it is written to the log and she is kept
  out all the same. That staff closing the report makes earlier fails stop counting is meant:
  the report is what asks for the check.
- *Taken (5): one try could be counted twice.* Each try now gets a number of its own when it
  starts (part of the mark the server makes), and that number is the id of its line. The
  same try's result asked for again answers what was written and asks Amazon nothing. No
  new column, and Amazon's own number is still not kept.
- *Taken (6): the "no" reached beyond the EU and the UK.* Iceland, Liechtenstein and Norway
  were on the list as the builder's addition. They are off it: the 27 member states and the
  United Kingdom, as the founder said. The Face Check Notice and the Identity Check Notice's
  third draft say so; whether those three or Switzerland must be added is asked of the lawyer.
- *Taken in part (7): the notice says the Amazon opt-out is on before it is.* The sentence
  stays, because it will be true before any real check: the Amazon account does not exist
  yet, and the opt-out is switched on when it is made. So that this cannot be forgotten, the
  check counts as set up only when a fifth setting, `FACE_CHECK_AWS_OPT_OUT_ON=yes`, says
  that it was done; until then no check is made and no agreement is taken (before, a host
  could tick the box while the check was not set up). The two blanks, how long Amazon keeps a
  check's data and the privacy address, stay: every legal document here is still a draft
  with blanks, and they are in the lawyer's file.
- *Not taken (3): a pass on one device lets every device of the account in.* True, and said
  in the plan under "What this cannot stop". The check stops a stand-in who acts alone, and
  makes one who has the ID-checked person's help need her before every call. Tying a pass to
  the joining device needs a secret kept with each check, a cookie for the website and a
  hand-over from the phone's browser back to the app. The plan's decisions 29 and 35 say one
  pass counts for the call, from wherever she enters. It is the founder's to decide, as a
  plan of its own.
- *Not taken (4): an entry pass handed out just before the first report still works.* A host
  who pressed "Join" in the minutes before a customer's report about an earlier call is filed
  can still connect with that pass. The pass is good for ten minutes and is not used up by
  one connection: within those ten minutes it can be used again (wording corrected after
  Astra's second round). Once it has run out she is asked. A host who is already in a call
  when the report comes is not put out either. A rare case, accepted.
- *Not taken (8): the check script empties the attempt limits, sets switches and runs the
  helper for every call that is due.* So do the scripts it is modelled on. It refuses any
  database whose name does not end in "_check", and was run on a scratch database of this
  session's own.

**Checked again after these changes.** Type check and lint of the website, its unit tests
(1,574), and a production build. `face-check-check` (84 lines, all ok) on a test website with
pretended settings: besides what it showed before, Stripe not answering is "try again" and
keeps her out; no ID picture, and a picture Amazon cannot read, keep her out with no line and
one email to staff; the third fail cancels a call that has not started and lets the real $40.00
hold go at Stripe at once; a call that has started is not cancelled and is settled at nothing
by the helper; a try asked for twice is counted once; Norway, Iceland and Liechtenstein may
not say no; without the Amazon key, and without the opt-out setting, she is kept out, no
agreement is taken and staff are told once. On a test website with no Amazon settings:
`stand-in-check` (162), `app-room-check` (86), `end-now-check` (91), `agreements-check` (76),
all ok. `stand-in-check` had one line changed: "the host is told nothing about the report"
now allows the one email about face checks, which names neither the customer nor the call.
The phone app was not touched.

**After Astra's second round (30 November 2026).** Four points and one correction. Three points
taken, one not. The founder decided meanwhile that tying a pass to one device (round 1, point 3)
is left for now.

- *Not taken (1): the customer can still be charged in the instant after the third fail.* The
  third failed line is saved first, and the call is cancelled right after it, as a second
  step. If the customer presses "End call now" before the booked start in the moment between
  the two, the call counts as ended by him, the cancelling passes it over, and the rule for a
  press before the start can charge him the booking. Closing this means deciding the third
  fail and the cancelling in one step with the call held, which the cancelling step
  (`cancelCall`, shared by every way a call is cancelled) is not built for; or teaching the
  money rule for "End call now" about face checks. The gap is a few thousandths of a second,
  and needs a customer who presses that one button in it. Accepted and written down; staff
  are emailed about every third fail and can give the money back.
- *Taken (2): a result asked for twice could cancel a call after one fail.* Lena's host fails
  once, then passes; a second copy of the request for the failed try arrives late. It found
  the failed line, read "no tries left" from the fact that the call was already done, and
  cancelled the call. Now only the request that itself writes the third failed line cancels
  (`writeLine` says so with `lastTryFailed`), and a try asked for again answers how things
  stand for the call, from its lines alone: "passed" once a line lets her in, otherwise
  "failed" with the tries left. Asking never changes anything.
- *Taken (3): the finish did not ask again whether the check is set up.* A try begun while
  everything was set could be finished after the opt-out setting had gone (or on a server
  without it): pictures fetched and compared all the same. `finishFaceCheck` now asks
  `faceCheckConfigured()` before anything is asked of Amazon or Stripe.
- *Taken (4): an ID picture Amazon finds no face in used up her tries.* Amazon answers such a
  comparison with an error, which was read as "not the same face": three tries against the
  same picture, and the call was cancelled. It is now read as "the picture cannot be used",
  like a picture that is too large: no try is counted, she stays out, and staff are told.
  (The same error would come if no face were found in the live picture; that picture has
  just been judged to show a live face, so this is taken to be about the ID picture.) This
  mapping sits in the real Amazon step, which no test here runs; the check script plays "the
  picture cannot be used" with its pretended Amazon.
- *The correction:* taken, in round 1's point 4 above.

**Checked again.** Type check and lint. `face-check-check` (87 lines, all ok) on a test website
with pretended settings, with three new lines: a failed try asked for again after a pass
answers "passed", cancels nothing and adds no line; and a try begun before the Amazon key, or
the opt-out setting, went missing cannot be finished, with nothing asked of Amazon or Stripe.
`stand-in-check` (162) and `agreements-check` (76) on a test website with no Amazon settings,
all ok. These last runs were made after midnight UTC, so with the third drafts of the Identity
Check Notice and the Privacy Policy in effect. Unit tests of the website: 1,574 passed in each
of four runs; in one run before those, started in the second the test website was being
stopped, one test failed. Its name was not caught, and it did not fail again.

**After the review of the pull request (1 December 2026).** CodeRabbit had reached its limit,
so a separate Fable 5.2 run read the diff in its place. Its verdict was "ready", with three
small points and one thing for the first real try. (Astra's rounds on this part that the
builder was given are the two above.)

- *Taken (1): the wrong sentence while the check is not set up.* That is the state at merge.
  Mia ticked the box, pressed "Start the face check" and read "…could not be made just now…
  Please try again", which never helps. She now reads "The face check is not available right
  now, so you cannot enter this call yet. Our team has been told. You can also write to
  (support address)." (`FACE_WORDS.notSetUp`), at the start and at the finish of a try.
  Staff are emailed at that step too, once for each call, in case she came to the page
  without pressing "Join" first.
- *Taken (2): buttons that led nowhere after three fails.* The join check now gives the reason
  "face_check" only while a check can still be done (`canCheck` from `faceCheckAtEntry`).
  After the last failed try it gives the sentence with the plain reason "not_now": the
  website shows no "Do the face check" link, and the app is sent no page, so it shows the
  sentence above its usual camera check and not the two face-check buttons.
- *Not taken now (3): Amazon's style sheet has rules for the whole page* (the font on `html`,
  line spacing on `body`, box sizing on everything). It is loaded only on the check's page,
  and stays until the next full page load. Nobody has seen Amazon's screen run here, so
  whether it changes the look of the page, or of the call screen after "Back to your call",
  cannot be told yet. **To look at in the first try with real keys;** pin the site's own font
  only if it shows.
- *Taken, the thing for the first real try: Stripe keeps refusing the picture.* When Stripe
  answers the download of the picture with a refusal (any "4xx" answer, as the 48-hour rule
  may give), it is now treated like "no picture": she stays out, no try is counted, and
  staff are emailed once for that call. Before, she read "try again" for good and only the
  log knew. A "5xx" answer is still "try again". This sits in the real Stripe step, which no
  test here runs.

**Checked again.** Main's migrations applied to the scratch database. Type check and lint.
Unit tests of the website: 1,583 passed. `face-check-check` (87 lines, all ok) on a test
website with pretended settings; three of its lines now also ask that after the last failed
try neither the reason that shows the website's link nor the app's page is sent, that a host
is not told to try again while the check is not set up, and that staff are told at that step.
No style was touched, so no build was made.
## Approve a membership's month with the saved card (plan 66, 30 November 2026)

**What it is.** The founder's wish of 30 November 2026: the same "Approve with your bank" button
for a membership's monthly payment. When a try on the membership's card in use was answered "the
cardholder must approve", "Pay now" now offers to approve with that card, in place of the card
form (website) or the card sheet (app). The plan is `plans/66-approve-the-membership-month.md`.
"Resume" and the joining step are unchanged: there is no card in use then.

**The pay step.** `payNow` in `src/lib/membership/charge.ts` reads the membership's card in use
(`cardInUse`), retrieves the month's PaymentIntent and asks plan 65's `onlyApprovalMissing`,
**before** its update that sets `setup_future_usage: "off_session"` (Stripe clears
`last_payment_error` on an update). When there is a card in use, that same update writes the
metadata note `approveCard` (`APPROVE_NOTE`): the card's id, or an empty value, which removes
it. A month is tried again on later days, so a note from an earlier "Pay now" must not outlive
a later try that was refused outright. Without a card in use the update is the request it was.
`secretToPay` (the page that is only being loaded) asks the same rule of the intent it reads
already and changes nothing. Both return `approve` (`CardToApprove`: the payment method's id,
brand, last 4 digits) through `cardToApprove`, which is now exported from
`src/lib/payments/hold.ts`. Nothing else in `charge.ts` changed: an approved saved card comes
through `recordIntent` like any card, and `takeCardForMembership` returns the card that is in
use already. No new failed try is counted for an approval that is begun or fails (`tryFinished`
looks for an action of the current try number, and there is none).

**What travels.** `approveOffer` in `src/lib/payments/steps.ts` turns the card into `AppApprove`
with plan 65's `approveWords`; `startPaymentFor` uses it too. `payCurrentMonth` in
`src/lib/membership/member-steps.ts` returns it, and the "pay" step of
`src/app/api/app/memberships/[id]/[step]/route.ts` passes it on as `AppMembershipPay.approve`.
The website's page builds it from `secretToPay`.

**The website.** `ApproveStep` moved from `src/app/calls/[id]/pay-panel.tsx` to
`src/components/approve-step.tsx`; in place of a call's id it takes `held`, a function that asks
the server. The call's panel passes its `/payment/sync` question. `MembershipPayStep` in
`src/app/h/[handle]/membership/card-form.tsx` passes the membership's `/sync` question, and
after an approval that did not go through it keeps the bank's message and calls
`router.refresh()`: the page then comes back with the offer (the step stays) or without it (the
card form, with the message above). `CardForm` takes `otherCard`, so that a payment left in
`requires_action` by an unfinished approval does not turn "Use a different card" into "Continue
to your bank". `src/app/memberships/[id]/pay/page.tsx` renders `MembershipPayStep` and leaves
out `payNowSmall` when the month's `needsAction` is set. The joining page still renders
`MembershipCardForm`.

**The app.** `mobile/src/app/memberships/[id].tsx`: `card` takes a way ("start", "approve",
"other") as `pay` does on a call's screen; the offer is kept with its month and shown only
while that month is the one to pay. `approveOf` (`mobile/src/lib/call-rules.ts`) and
`approveHold` (`mobile/src/lib/card.ts`, now typed for any step with a secret and a key) are
plan 65's. The way back from a bank ("connect://safepay") was already handled for every screen.

**After Astra's review.** `saysApprovalMissing` in `src/lib/payments/rules.ts` is the one
reading of `last_payment_error` (the code `authentication_required` or
`payment_intent_authentication_failure`, or the decline code `authentication_required`).
`onlyApprovalMissing` uses it, and so does `recordIntent` for `months.needs_action`, which the
failed-payment email and the pay page's wording go by: before, `card_declined` with the decline
code `authentication_required` was offered for approval and worded as refused. In the app,
`card` asks "pay" anew after every step that did not finish while an offer was on the screen
(not only after a failed approval), so an offer does not outlive a different card refused in
the sheet. `app-membership-check` compares the handed-out client secret with the renewal's own
at Stripe before it confirms anything.

**After CodeRabbit's review.** `recordIntent` also sets `needs_action` when
`onlyApprovalMissing` is true for the card in use: that covers a "Pay now" whose update cleared
`last_payment_error` between a try's answer and its being recorded, leaving only the note; an
error on the intent still wins over the note. In `payNow` and `secretToPay` the reads for the
offer (`cardInUse`, `cardToApprove`) now come before the final look at the month and its
deadlines, so that look is again the last thing before a secret is returned.

**Checked.** Type check, lint and unit tests of the website (1,583) and of the app (346); the
Android bundle builds. `scripts/membership-check.ts` (the approval journey and the refused-card
journey), `scripts/app-membership-check.ts` (new part 11, one more line in part 9) and
`scripts/membership-journey-check.ts` (one more line in part 9) passed on the first build, with
`extend-check`, `app-booking-check` and `tip-check --payouts`; `membership-check` and
`app-membership-check` were changed again for the review and not run since.
The bank's own step cannot be clicked by a script; the plan lists what to look at by eye. No
migration. `docs/for-the-lawyer.md` is unchanged: no words a member agrees to changed, and no
card is kept anywhere new.

## Projects off and out of sight (plan 69, part 1, 1 December 2026)

**What it is.** The founder's decision of 1 December 2026 (`plans/69-home-page-in-order.md`,
decision 6): projects are off for now, and while they are off nothing of them is visible. The
existing switch on `/admin/projects` is used; no new table.

**Where the switch starts.** Off: the column's own start (migration `0085_projects_start_off`,
which changes only that) and `switches()` where no switch was ever saved
(`src/lib/safety/switches.ts`). A saved switch is not touched by the change: it is switched off
with the button on `/admin/projects`, which also lets go of payments that were only held.
`projectsCover` is the same question as `projectsOnFor` for a page that asks about several hosts
and reads the switch once.

**What is hidden while projects are not on for a host** (each asks `projectsOnFor`, so the
middle position, "only the hosts I name", shows a named host's project as before):

- Her diary's two addresses answer "not found", and the box on her page is not drawn: `diaryFor`
  (`src/lib/projects/projects.ts`), which both ask.
- The box after a call: `askAfterCall` (`src/lib/projects/ask.ts`) treats her as a host without
  a project. A tip's start asks that same function, so the tip offer is there instead.
- A diary picture's address answers "not found" to everyone but the founder's signed-in admin
  session (`pictureFor`, `src/lib/projects/pictures.ts`); the founder's page loads its pictures
  from that address. Such an answer is never one a browser may keep (`no-store`).
- A post cannot be reported: `publicPost` (`src/lib/projects/posts.ts`), which the report form
  now also asks before it is drawn for a post, so its address answers "not found".
- "News from your hosts": `diaryNews` (`src/lib/follows/follows.ts`) reads nothing with the
  switch off, and only the named hosts with "named".
- A diary email is neither written nor, if it was already in the queue, sent: `standingOf`
  (`src/lib/follows/emails.ts`), which both steps ask, answers "projects are switched off".
  So a post that waits for its half hour when the switch goes off uses up none of a follower's
  five emails a day.
- Starting a contribution (`/contributions/new`) answers "not found".
- "Your project" in hosting settings is not drawn, and `/host/project` and a post's own page
  answer "not found", also for the host herself.
- "Following": the tick box "When they write in their diary" is not drawn for such a host, and
  `saveChoicesAction` then leaves the saved tick as it is (it used to write "off" whenever the
  box was not sent). The unsubscribe page names the diary only while the switch is not "off".
- The yearly statement and its file leave out "Contributions to your project" while that amount
  is $0.00 (`sourcesShown`, `src/lib/payments/statement.ts`). With money on it the line stays,
  whatever the switch says; no sum changed. The explanations of the columns under the table
  were not reworded.

Nothing is deleted, and what a host could still do while off (remove a post, end her project)
is unchanged in the library; only her pages for it are gone. Not changed: a contributor's own
pages (`/contributions/<id>`, "Projects you support"), since nobody has contributed; the
founder's page; tips; the phone apps, which never read anything of a project.

**The check scripts.** New: `scripts/projects-hidden-check.ts` (needs the app started with
`FOLLOW_EMAILS_ADDRESS` set, the Stripe test key, and the test admin's second login step).
Changed: `project-check.ts` and `project-journey-check.ts` expect "not found" where they
expected a readable diary while off; `home-check.ts` and `follow-emails-check.ts` name their own
hosts on the switch for their run and put back what they found; `statement-check.ts` has one
more line. `follow-emails-check.ts` also had a check that failed about every other run on its
own (an email written and sent within one millisecond); it now asks a second later.
`tip-check.ts` is unchanged and only runs where projects are on for everyone.
`abroad-check.ts` names its UK host on the switch for its run and puts back what it found.
Three source-text checks in `project-check.ts` had gone stale before this part (the home page
and a host's page now read through `gather.ts` and `host-page.ts`; a report's picture shares
the one place for working on a picture; the report code no longer has the line the check
looked for) and were brought up to date.

**Checked** (against a private test database, the app on port 3269, after the review's fixes
where a script was touched by them): type check, lint, unit tests (1,584).
`projects-hidden-check` 41 of 41, `follow-emails-check` 103, `project-check` 316,
`project-journey-check` 88 and `abroad-check` 45 (both with Stripe's test area). Before the
review and not touched by its fixes: `home-check` 124, `statement-check` 18, `tip-check` 138
(with the switch at "everyone" for its run). Not walked by hand in a browser.

**Astra's review of the build (1 December 2026): "ready with changes".** Each point was read
against the code.

*Taken:*

- *A picture handed only to the founder could be kept by the browser for five minutes.* While
  projects are off for the host, the answer is now `no-store` (`pictureFor` no longer calls it
  "open").
- *The report form still opened for a hidden post.* It asks `publicPost` first and answers "not
  found". The check looked for words the form never shows; it now expects "not found".
- *A hidden post's email was written and only dropped at sending,* which used up one of the
  follower's five a day. The switch is asked in `standingOf`, for writing and sending alike.
- *`abroad-check` failed on every run with Off as the start.* It names its own host.
- *The three failures of `project-check` were older than this part.* Brought up to date, so the
  script passes whole again.
- *The new check could pass after skipping the founder's login.* A missing login now fails.

*Not taken, with the reason:*

- *`no-store` for every diary picture.* A visitor's own browser may keep a picture it was
  rightly given for five minutes; that is the same after a post is hidden, and was decided in
  plan 24.
- *"Not found" before the login for a signed-out visitor's contribution link.* The login step
  answers the same for every address and says nothing of a project; after login it is "not
  found".
- *Hide the two sentences about her project on "Delete my account".* Only the host herself reads
  them, about her own project, on the page that must say what deleting removes. Leaving them out
  would make that page say less than what happens.
- *A "Following" form left open while the founder switches projects on, then saved, loses the
  diary tick.* Needs an open tab at the very moment of the switch; one tick, which she can set
  again.
- *A visible post for the phone's home check.* Part 5 names it.
- *Pressing Off on the shared test database.* Left to the founder's own session: this build
  worked on a private database only.

**Astra's second review of the build (1 December 2026): "ready with changes", four points.**
Each was read against the code again.

*Taken:*

- *Three check scripts could open other hosts' projects for their run.* Off keeps the founder's
  old list of named hosts, and `abroad-check`, `home-check` and `follow-emails-check` copied
  that list when they named their own hosts. They now name only their own hosts, and carry the
  old list along only when the switch already stood at "named".
- *The phone's host-page check had lost its meaning.* `app-hosts-check.ts` makes a host with a
  diary and checks that the app is sent nothing of it; with Off as the start that passed
  whatever the app was sent. It now names that host on the switch for the part (its switches
  are put back at the end as before) and first checks that her diary opens on the website.

*Not taken, with the reason.* The three are one kind: a general sentence that lists
contributions among other things. What part 1 hides is every place where a project can be seen,
reached or paid for; none of these leads to one.

- *The explanations under the statement's table.* They explain the columns for every host and
  every year, also a year in which a contribution was refunded but none was paid. Plan 69 asks
  for the one line; the wording is with the lawyer (section 37 of `docs/for-the-lawyer.md`).
- *"Any membership or monthly contribution between you ends" before a block, after "End call
  now".* It says in advance what blocking ends, and stays true while projects are off (a monthly
  contribution that is only paused would end). Dropping two words would mean handing the switch
  through the one sentence the website and the phone app share.
- *The email about a bank dispute lists "no contribution".* A rare email, and the list is what
  the person cannot do, which stays true.

**Checked after the second review** (private database, port 3269): type check and lint.
`follow-emails-check` 103, `home-check` 124, `app-hosts-check` 79 and `abroad-check` 45 (Stripe's
test area), started with the switch at Off and an old name left on its list: afterwards the
switch stood exactly as before. `app-hosts-check` only runs against a database whose name ends
in "_check"; it was run from a throwaway copy that accepts the private database's name.

**The pull request's reviews (#178, 1 December 2026): CodeRabbit, four points, and a fresh
Fable review, one point.** Each was read against the code. All five were taken; each is a line
or two.

- *The founder's list of projects still linked to "The diary as visitors see it" for a host
  whose diary is "not found"* (CodeRabbit, outside the diff). The link is drawn only while
  projects are on for that host. "Every post" stays.
- *The switch's description said that nothing of a project is shown to anyone but the founder.*
  A contributor still sees their own contribution, with the project's name, on its page and on
  their account page; that was left as it is on purpose (nobody has contributed). The
  description now says so.
- *A "Following" form left open while the founder switches projects on, then saved, lost the
  diary tick.* Astra's first review raised this and it was not taken then, as too rare. Raised a
  second time, with a fix of two lines: a hidden field says that the box was on the form, and
  the choice is only read when it was. Taken now.
- *The new check depended on the tips switch as it was saved.* It sets tips to on for its run
  and puts the switch back.
- *`app-sweep-check.ts` still copied the founder's old list of named hosts* (the Fable review;
  the one script the second round missed). It names only its own host unless the switch already
  stood at "named".

**Checked after these** (private database, port 3269): type check, lint, unit tests (1,584).
`projects-hidden-check` 44 of 44, started with tips saved as off and an old name on the list,
both put back afterwards; it has three new lines (the founder's list, a form sent after the
switch, the box saved both ways). `app-sweep-check` 72 and `project-journey-check` 88, both with
Stripe's test area; the first from a throwaway copy that accepts the private database's name.

**Left for the founder.** Press Off once on `/admin/projects` on the live site, and on the
shared test database, where a switch is already saved. `docs/for-the-lawyer.md` has one new
section (37): the agreements still describe projects.

## The home page in order, rating on "Past calls", the email that waits (plan 69, part 2, 1 December 2026)

**What it is.** The founder's decisions 1, 2, 5 and 7 of `plans/69-home-page-in-order.md`: one
order on the home page for everyone, the email about a new request that waits while a call is
near, the rating moved to "Past calls", and one line for a member's unused time. No database
change. The website only; the phone apps' screens follow in part 5.

**The one number.** `HOME.urgentMinutes` (15) and `urgent(call, now)` in `src/lib/home/rules.ts`:
a call is urgent from 15 minutes before its booked start until its booked end. The home page's
card and the email job both ask it (the job says the same to the database).

**The home page** (`src/app/page.tsx`), from top to bottom: the greeting and the hosting
shortcuts; the card of the next call, only while that call is urgent ("Your call starts soon",
and "It is time for your call" once its booked start has passed); "Requests for you"; the calendar; "Your
member time"; hosts you follow; news (only where projects are on); suggested hosts. Gone: the
card that was always there, "Waiting for your rating" and the list "Your requests". Someone with
no call coming, no request alive either way and nobody followed still gets the search box, with
the welcome line (choice C), or with "You have no call coming up" when they have asked before.

- *Requests, newest first.* `byTime` in `src/lib/booking/waiting-list.ts` is the one place that
  orders them: the time whose latest request is the newest comes first, and inside a time the
  newest request. The home page, `/host/requests` and the phone's requests address all go
  through it; the phone's home (`src/lib/app-door/home.ts`) used to pick its five times by
  itself, soonest first, and now takes them from there too.
- *Her own requests on the calendar.* `gatherHome` hands over the requests she sent that are
  still alive (waiting for the host, for her card, or for a member's month's payment) as
  `ownAsks`: the id, the host's name as on her page, the time, and how it stands in words.
  `CallsCalendar` draws each as a dashed block, "Asked: Maria"; a tap shows how it stands and
  the link to `/bookings/<id>`. They are also in the List view and in the plain list shown
  before the calendar is drawn, and one on a day that is not in view is named in a line under
  the calendar with its link. The calendar is drawn for someone who has nothing but such a
  request.
- *The next call's details.* The calendar is told which call is next only while the card is
  shown, so without the card that call's row keeps the customer's details (choice F4).
- *Member time.* `memberTimeOf` in `src/lib/home/gather.ts`: one line for each host where
  `memberBookingView` gives a month, there is no block either way, and at least one of her
  lengths still fits. "Emma: 45 minutes left until Dec 14, 2026 · Book a time", to her page.

**"Past calls"** (`src/app/calls/page.tsx`) has the column "Your rating": the stars this person
gave, or "Rate" (a link to the call's results) while it can still be rated, or nothing.
`ownRatingsOf` in `src/lib/ratings/ratings.ts` reads only this person's own ratings, and looks
at the record only of calls from the last seven days that are not yet rated.

**The email that waits** (`tellHostsAboutNewRequests` in `src/lib/booking/jobs.ts`): a host who
has a call, as host or as customer, that starts within 15 minutes or is under way is passed over
on that run. Nothing is stored: her requests stay "not yet told", and the first run after the
call tells her if one still waits. The alert for her phones is written in the same step, so it
waits too. The function is now exported, with a host's id as a second argument, for the check.

**What the phone apps get.** Nothing new reaches a phone except the order of requests. The
gathering still reads the calls to rate and the whole list of requests for the app's home,
which shows them until part 5. Two plain files the phone bundles were touched (`rules.ts`, and
a type in `calendar.ts`); neither imports anything.

**The builder's small choices** (the founder can change any): the card's two headings; the
welcome line is also left out for a host who has requests waiting, so nothing stands above
"Requests for you"; the words "Your request: …" in a request's row and "Your requests on other
days:" under the calendar; stars are written as words ("5 stars").

**Left as it is, for part 5:** the phone's own home screen still has its card, "Waiting for
your rating" and "Your requests". (Its line "And 2 more, for later times" lost the last three
words in the review round below.)

**For the lawyer.** Nothing new in this part: no new information is kept, shown to anyone new,
or charged.

**The check scripts.** `scripts/home-check.ts`, extended: the card at 16 and 15 minutes, during
the call and after its end, for a hosted and a booked call and for someone with both; requests
newest first on both pages, with Accept and Decline; her own requests (waiting, at the card
step, a member's that waits for its payment, never an ended one) in what the calendar is handed
and in the plain list; the details in the row when there is no card; the member-time line and
each case without one; the rating column; the email in six cases. Changed:
`scripts/journey-check.ts` (the rating reminder on the home page became "Rate" on "Past calls",
and a call days away has no card), `scripts/app-requests-check.ts` (expects newest first, with
request times set so that the order differs from both "soonest" and "latest"), and
`scripts/app-home-check.ts` (one new check: with six times asked for, the five sent to the
phone are the newest). New unit tests: `urgent` (`src/lib/home/rules.test.ts`) and the order
(`src/lib/booking/waiting-list.test.ts`).

**Checked** (private database `influencer_app_p69`, the app on port 3269): type check, lint,
unit tests (1,590). `home-check` 170 of 170, `journey-check` 52 (its paid part skips itself
without the seeded test host), `app-home-check` 94, `app-requests-check` 80, and
`app-notices-check` 91 (it runs the email job); the three phone checks and the journey check
from throwaway copies (the private database's name, the port). The phone app's own lint, type
check and tests (347), and `npx expo export` for iPhone and Android. A look in a hidden Chrome
at one person who is host and customer, wide and phone-sized, 14 points: the order of the page,
the card counting down, her own request as a dashed block, its row and link on a tap, the line
for a request on another day, the List view, the member line. Not run: `booking-check`, which
needs the seeded test host with Stripe payouts, and the private database has none.

**Astra's review of the build (1 December 2026): "ready with changes", five points.** Each was
read against the code.

*Taken:*

- *A request at the card step for a kept time said "card details needed to send it", also after
  the host had removed that kept time.* The phone already had the right words. They now come
  from one place for both, `requestStanding` in `src/lib/home/gather.ts`: "card details needed
  to book it" while the time is kept, and once it is over the request is not on the calendar at
  all (it can no longer be booked; the helper ends it soon after). The phone's own list is
  unchanged.
- *The urgent call's customer details showed twice once the calendar was drawn:* in the card,
  and again in that call's row when it was tapped or in the List view. Only the plain list left
  them out. `CallsCalendar` now leaves them out of that call's row in every view, while the
  card is shown.
- *The phone's home said "And 2 more, for later times".* With the five chosen by newest request
  that is no longer true. It says "And 2 more." (one sentence in
  `mobile/src/home/sections.tsx`; the screen itself stays for part 5).
- *The calendar's links were only checked in what the server sends.* New:
  `scripts/home-browser-check.ts`, which opens the home page in a hidden Chrome and looks at
  the calendar as it is drawn: her own request as a dashed block, its row and link on a tap,
  the link in the List view and in the line for other days, another week, a phone-sized
  window, and the urgent call's details once in every view. With the fix above taken out for a
  moment, two of its checks failed, as they should.
- *From the first point: the check ended a request by writing its stage by hand.* It now uses
  the steps that really do it: the host's Decline, and the helper's own step for requests whose
  time to answer has passed (only the deadline is moved by hand).

*Not taken, with the reason:*

- *Read the clock again after taking the host's lock, because the helper's round may have begun
  a while before.* True: the helper takes its clock once per round, before the payment work. So
  a host whose call was a little more than 15 minutes away when the round began can get the
  email a little inside the 15 minutes. That needs a slow round at that very moment, and what
  goes wrong is one email a minute or two early: no money, nothing shown to anyone else. The
  plan left the same kind of case alone for the email's delivery. The job is judged by the
  clock it is handed, as every booking job is, which is also what lets the check scripts run it
  at a time of their choosing.
- *From the same point: skip requests whose time to answer has passed by that fresh clock.* The
  step that ends such requests runs just before this one in every round, by the same clock, so
  the two agree. That was so before this part and is not changed by it.

**Checked after this round** (private database, port 3269): type check, lint, unit tests
(1,590). `home-browser-check` 12 of 12, `home-check` 172 of 172 (two more: the kept-time
request while kept, and after its removal), `app-home-check` 94 and `app-booking-check` 206
(both from throwaway copies that accept the private database's name; the second checks the
phone's kept-time words, which now come from the shared place). The phone app's lint, type
check and tests (347), and `npx expo export` for iPhone and Android.

**Astra's second review of the build (1 December 2026): "ready with changes", four points.**
Each was read against the code again.

*Taken:*

- *"Your call has started" claimed more than the page knows.* The heading changed at the booked
  start, also when nobody had joined or the call was not paid. The countdown below already
  takes care to say only "The booked start was 5 minutes ago". The heading now says "It is time
  for your call", and leaves the room and the payment to the countdown. ("Your call starts
  soon" before the start is the founder's picture and stays.)
- *The check's expiry step ended overdue requests of every host in the database.* On the shared
  test database that could reach into another session's run. `endUnanswered` takes a host's id
  as a second argument, for check scripts, as `endInstantRequestsOfAbsentHosts` beside it
  already does; `home-check` hands in its own host.
- *The browser check would fail on a correct calendar late on a Saturday,* when a request two
  and a half hours ahead falls into the next week. Each look now opens the week of the very
  thing it is about, by its day in the browser's time zone, and no check counts on two things
  being in one week (only on the far request being in another).

*Not taken, with the reason:*

- *Leave a request off the calendar once its 30 minutes at the card step are over, before the
  clean-up has run.* The helper ends such a request in every round, as its first job, so the
  gap is a few seconds; inside it the request's own page already refuses the card. One more
  look at the clock on the home page for those seconds is not worth its lines.

**Checked after the second round** (private database, port 3269): type check, lint, unit tests
(1,590). `home-browser-check` 12 of 12, `home-check` 172 of 172, and `app-notices-check` 91
(from a throwaway copy; it runs the expiry step through the helper's round). Not run:
`now-check`, the one other script that calls the expiry step, which needs the seeded test host
with Stripe payouts; its call is unchanged (the new argument is left out there).

**The pull request's review (#179, 1 December 2026): CodeRabbit, three points.** Each was read
against the code. All three were taken; each is a few lines.

- *Someone whose only request had ended got a nearly empty home page.* The welcome box counted
  ended requests of the last seven days, which are no longer drawn anywhere, so a person whose
  first request was declined had no calendar and no search box. The box now looks at the
  requests that are alive. For someone who has asked before it says "You have no call coming
  up. Find a host to ask for one.", as the old card did, not "Welcome to Connect".
- *The List view and the plain list put every call above every request of the same day.* A
  request for 9 am stood under a call at 6 pm. Calls and her own requests are now one list of
  rows by start time (`rowsInOrder` in `src/components/calls-calendar.tsx`), in both.
- *The browser check could hang for good if Chrome stopped answering,* and then never removed
  the person and calls it had made. Each command to Chrome now gives up after 20 seconds, so
  the tool ends and cleans up.

**Checked after these** (private database, port 3269): type check and lint. `home-check` 174 of
174 (two more: the order of the plain list, and the page of someone whose only request was
declined) and `home-browser-check` 12 of 12. Unit tests: 1,590 pass run on their own. One test
that this part does not touch, `src/lib/projects/copy.test.ts` ("lowers the quality until a very
detailed picture fits under 1 MB"), runs into its five-second limit when the computer is busy:
it failed once right after the browser check, and every time when four runs were started at
once. Left as it is here, and named for the founder.

## Dated notes (plan 69, part 3, 1 December 2026)

**What it is.** The founder's decision 3 of `plans/69-home-page-in-order.md`: a host can write a
note with a date about one customer ("Sam has an exam on 12 Dec, wish him luck"). It shows on her
calendar that day, and only she sees it. The one notepad per customer stays as it is. The website
only; the phone apps follow in part 6.

**The table.** `host_dated_notes` (migration `0086_dated_notes`): the host, the customer, the day,
the text, when it was written. The day is a plain day, "2026-12-12", stored as text like the other
plain days in the database: it has no clock time, so no time zone can move it.

**The rules** (`src/lib/people/dated-notes.ts`, and the plain ones in `note-rules.ts`):

- *Who may.* The notepad's own check, and nothing else. The part of `saveHostNote` that holds both
  calendars' locks and asks "has this person really asked her, no block either way, both accounts
  open" was taken out into one function, `holdForNote` (`src/lib/people/contacts.ts`), which the
  notepad and a dated note now both start with. Every read asks `haveAskedHost` again, so a note
  is hidden for exactly as long as her notepad about that person is, and is back when the block is
  gone. A paused host can write one, as she can write the notepad.
- *The limits.* A day today or later; up to 300 characters; at most 50 notes that are not yet
  past for one host (`DATED_NOTE`). The count is taken under her calendar's lock, so two notes
  written at one moment are counted one after the other.
- *Remove.* By the note's id and her own id together: another host's note is "no longer there".
  Behind the notepad's check too, in the same step (see the review below): a note that is hidden
  from her cannot be removed from a page she left open. No editing: remove and write again.
- *Never anywhere else.* No email, no reminder, no notification. The table is named in three
  files only: the schema, its own file, and the wipe of an account
  (`src/lib/profiles/wiping.ts`), which deletes the notes she wrote and the notes about her, in
  the same line as the notepad.

**Where she writes it.** A small form under the notepad (`src/components/dated-notes.tsx`: a day,
one line of text, "Add note") on the call's results page and on "People you have talked to", with
her notes about that person that are not yet past, each with "Remove". The two actions are in
`src/app/contacts/actions.ts`; each comes back to the page it was sent from, with a line that
says what happened.

**The calendar.** `gatherHome` reads her notes for the days the calendar was loaded for
(`datedNotes`), and `CallsCalendar` draws them in a thin row at the top of each day, only when
there is one. The row says only "Note: Sam"; a tap shows the text, whom it is about and "Remove"
under the calendar. The List view has the same, under the day's heading. A note is matched to its
column as the plain day it is, never through a time zone. The calendar is also drawn for someone
who has nothing on it but a note, on whatever day (choice F2; `hasNotes`, see the review below).

**What the phone apps get.** Nothing. The phone's home is handed over field by field
(`src/lib/app-door/home.ts`), and that file was not touched. No file the phone bundles was
touched either (`gather.ts` is a server file), so the app was not built again for this part.

**The builder's small choices** (the founder can change any):

- *"Today" without a time zone.* The server does not know where the host is, so a day counts as
  past only once it is over everywhere in the world (`earliestToday`). Her own today is never
  refused; for someone far to the east a day that ended a few hours ago is still taken.
- *The list under the notepad shows only notes that are not yet past.* An older note stays on the
  calendar of its day, where it can be removed.
- *A refusal does not keep what was typed.* The page comes back with the sentence and an empty
  form. A note is one short line; the notepad, which can be two pages long, keeps its draft.
- *Folded means not drawn.* The text is in what her own browser is sent with the page and appears
  on a tap, as the notepad beside a call does (plan 38).
- *The words:* "Notes with a date", "Add note", "Note: Sam", "The note was saved. It will show on
  your calendar on that day.", "The day of a note must be today or later.", "You can keep 50 notes
  with a date at a time. Remove one first."
- *Not in the plain list* that stands in for the calendar before it is drawn, or with scripts off.

**For the lawyer.** One new point in section 4 of `docs/for-the-lawyer.md`: more information a
host keeps about a customer, with the notepad's two questions.

**The check script.** New: `scripts/dated-notes-check.ts`. It needs the app running, Google
Chrome, the test admin's second login step, and (since the review below) a database whose name
ends in "_check". Three people sign up for real and the rest are
written to the database; it removes what it made. It proves: who may write and who may not; each
limit; her three pages show the note, and a past one only on its day; none of the customer's
pages, another host's or the founder's holds a word of it, nor the form; the phone app's home,
people and results, asked as the same host, hold nothing; the code that reads the table is the
short list above; across a block (either way) and with the account closed it is neither shown nor
writable, and it is back afterwards; nobody else can remove it by its id; in a hidden Chrome set
to three time zones (Kiritimati, New York, Pago Pago) the note is under its own day and no other,
folded, with its text and "Remove" on a tap, in the List view and phone-sized; the form writes a
note for a paused host, refuses a past day with its sentence, and both "Remove" buttons work;
wiping the customer's account deletes the note about him and leaves her other note, and wiping
the host's deletes hers. New unit tests for the plain rules (`note-rules.test.ts`).

**Checked** (private database `influencer_app_p69`, the app on port 3269): type check, lint,
unit tests (1,594). `dated-notes-check` 51 of 51; with the hiding rule and the wipe's line taken
out for one run, six of its checks failed, as they should. `home-check` 174, `home-browser-check`
12, `ratings-check` 100 (the notepad, whose check was moved). From throwaway copies that accept
the private database's name: `app-home-check` 94, `app-people-check` 87, `app-results-check` 83
(the notepad saved through the phone's addresses) and `app-delete-check` 210 (the wipe; its part
with real test payouts skips itself). A look at two screenshots of the calendar, wide and
phone-sized. Not run: `npx expo export` and the phone app's own tests, since nothing the phone
reads was changed.

**Left for the founder.** Nothing to press. The migration `0086_dated_notes` has to be applied to
the shared test database and to the live one with the next release; this build applied it to the
private database only.

**Astra's review of the build (1 December 2026, commit 999f1c8a): "ready with changes", five
points.** Each was read against the code. Astra found no leak to another person, nothing
forbidden reaching the phone, and no change to bookings, kept times, payments or memberships.

*Taken:*

- *"Remove" on a page left open worked after the customer had blocked her or closed their
  account.* The delete only asked whose note it was. The plan puts removing behind the notepad's
  check like writing. `removeDatedNote` now finds the note, asks `holdForNote` and deletes, in
  one step; a hidden note is "no longer there" and is still stored when the block is gone.
- *A host whose only call was cancelled and whose only note is next month lost the calendar,*
  and with it the arrows to reach the note. The cancelled call's results page does have the form,
  so the case is real, and choice F2 says a note alone draws the calendar. `gatherHome` now hands
  on `hasNotes`: a note in the days loaded, or, only when she has no call at all, any note of
  hers (`hasDatedNotes`, one small question). Not narrowed to notes she may read right now: a
  host whose only note is hidden gets an empty calendar, which shows nothing to anyone.
- *The check script emptied everyone's attempt limits on any local database.* It signs four
  people up, so it needs them empty; it now only runs against a database whose name ends in
  "_check", with the guard of `app-home-check.ts`. (`home-check.ts` and `home-browser-check.ts`
  of part 2 do the same on any local database; not changed here.)
- *"No email" was only shown by which files import the notes' file.* The script now gives Maria
  and Sam a registered phone, counts the emails, the messages "From Connect" and the phone
  alerts for its people before the first note and after the last form, and looks for a note's
  words in every email and message: nothing may have been added, and nothing holds them.

*Not taken, with the reason:*

- *Use the host's saved time zone for "today" (a New York host can save a note for yesterday
  until 7 in the morning, and yesterday's notes count toward the 50 a little longer).* What goes
  wrong is that a host who picks yesterday on purpose gets a note on yesterday: no harm to
  anyone. The other way round is worse: a saved time zone can be missing or stale (a host who
  travels), and then her real today would be refused. It would also hand a time zone through
  three functions, both pages and the phone's steps of part 6. Left as the builder's choice
  named above.

**Checked after this round** (private database, port 3269): type check, lint, unit tests
(1,594). `dated-notes-check` 56 of 56, from a throwaway copy that accepts the private database's
name; run as it is, the guard refuses that database. Five new lines: "Remove" while blocked and
while the account is closed, Olga with a cancelled call before and after a note 30 days ahead,
and the three queues. With the two fixes taken out for one run, those checks failed, as they
should. `home-check` 174, `home-browser-check` 12 and `app-home-check` 94 (the gathering was
touched; the last from a throwaway copy).

**Astra's second review of the build (1 December 2026, commit 0f2434cf): "ready with changes",
one point.** It found the first round's fixes to match the plan, and no new fault in the app.

*Taken:*

- *The browser part of the check accepted any answer of a form.* After the refusal of a past day,
  the results page already carries that sentence; "Remove" on the same page could then be read
  before its own answer had come, and a working "Remove" would fail the check now and then. The
  check now waits for the sentence it expects from each of the four forms, and reports what the
  page says if it never comes. Only the script changed.

*Not taken:* nothing.

**Checked after the second round** (private database, port 3269): type check and lint.
`dated-notes-check` 56 of 56, twice in a row, from a throwaway copy that accepts the private
database's name. No file of the app was changed, so no other script was run again.

## Propose another time (plan 69, part 4, 1 December 2026)

**What it is.** The founder's decision 4 of `plans/69-home-page-in-order.md`: when people ask a
host for a time, she can propose a different time to any of them. Her proposal is "a time for one
person" (plan 56) that expires. The person's request for the old time ends at once (the founder:
"Yes, end it"), and when they book the proposed time the call is fixed with no further step by
her. The website only; the phone apps follow in part 6. A customer's phone already gets a
proposal as a kept time, with no change to the app.

**The database.** `kept_times` gets `expires_at` (migration `0087_kept_time_expiry`). A kept
time with an expiry is a proposal; an ordinary one has none. It does not point back to the
request it replaced (Astra's second check, point 1: such a link would stop an account's wipe).

**The one question** (`keptOpenAt` in `src/lib/booking/bookings.ts`, choice R): "is this kept
time still open now": not booked, not removed, its start still to come, and, for a proposal, not
expired. It is one condition on the row, and the five places that each asked by themselves now
ask it: her taken times and her list (`openKeptTimesOf`, and so `takenAsHost`), booking it
(`keptTimeToBook`), the card step's page (`keptTimeOver`), removing it (`removeKeptTime`), and
more time for a call under way (`minutesFitting` in `src/lib/extend/extend.ts`, which is now
handed the clock). An expired proposal is simply no longer open: nothing ends it, no message is
sent, no helper job was added.

**Proposing** (`proposeTime` in `src/lib/booking/kept-times.ts`, choices O to S):

- It starts from one waiting request of hers and takes the person and the length from it, never
  from a form. So it works for someone she has never talked to, who still cannot be given an
  ordinary kept time (`peopleToKeepFor` is unchanged).
- Refused: a request that is not waiting any more (answered, taken back, or past its time to
  answer), a request for a call right now, the very start that was asked for ("That is the time
  they asked for. Accept the request."), a host whose account is paused or closed, two people who
  may no longer act with each other, a length she no longer offers, and everything an ordinary
  kept time is refused for (too soon to be booked, more than 90 days ahead, touching a call of
  hers, her break or another kept time, 10 open for a host, 2 for one person). After a refusal
  nothing is kept and the request still waits.
- In one step, under both calendars' locks: the request ends through the code that ends every
  waiting request (`endWaiting`, by way of `endForProposal`), as "passed over" with the reason
  "the host proposed another time". So the customer's time at the old slot is free, and the card
  saved for it is removed by the usual clean-up. The usual "another request was accepted" email
  is not written for this reason. Then the kept time is made, and the customer gets the one
  message and email: "Maria cannot do (old time), and has kept another time for you instead:
  (new time), for 30 minutes. It is kept for you until (expiry)."
- The shared part of keeping a time (the rules of the start, what she is taken for, the limits,
  the row and the message) was taken out of `keepTime` into `keepInStep`, which both use.
- It expires 24 hours after she proposes it, or at the last moment it can still be booked by the
  clock, whichever comes first (`proposalExpiresAt` in `rules.ts`). The email and the phone
  notice about it are not sent after that.
- A replaced request is left out of the count of the customer's requests of the last 24 hours
  (`checkMayAsk`), so someone who asked her three times that day can still book what she offers.
- The old request's page says "The host proposed another time." to the customer and "You
  proposed another time." to her (`request-words.ts`); the short words for the phone app's list
  of requests say the same (`src/lib/home/words.ts`).

**Where she does it.** `src/app/host/requests/request-list.tsx`, which draws the requests on the
home page and on the requests page: under Accept and Decline, a folded "Propose another time"
with a day and time (read in her calendar's time zone), on every waiting request but one for a
call right now. Where several people asked for one time, a line says: "Accepting one ends the
others. To offer someone a different time, propose it before you accept." (choice O3). The
action is `proposeAction` beside Accept and Decline, and comes back to the page it was sent from.

**The calendar (choice H).** `gatherHome` reads her open kept times, proposals included
(`keptTimes`), and `CallsCalendar` draws each as a dotted block, "Kept: Ben", which leads to her
calendar page, where "Remove" is. The calendar is drawn for a kept time alone too (choice F2).
The phone's home is handed over field by field and gets none of this until part 6.

**The builder's small choices** (the founder can change any):

- *The host reads "You proposed another time."* The plan gives one sentence, "The host proposed
  another time", for both people; said to the host about herself it reads oddly, so she gets it
  in the second person, as for "You accepted another request for that time."
- *A request past its time to answer cannot be proposed for,* also in the moments before the
  helper has ended it, as Accept refuses it.
- *One field for day and time* (the browser's own), as on "A time for one person", and not two.
- *A kept time on the calendar is in the grid only,* not in the List view or the plain list, as
  the requests to her are. Tapping it leads to her calendar page; it has no row of its own.
- *The words:* "Propose another time", "Propose this time", the hint under the form, "Proposed.
  Their request for the old time has ended, and they were told about the time you are keeping for
  them.", and the refusals in `kept-words.ts`.
- *Not built:* a sentence on the booking page or in the box on her page that says until when a
  proposed time is kept. The message and the email say it. Part 6 names such a sentence for the
  apps; it can be added to both then.

**For the lawyer.** Section 29 of `docs/for-the-lawyer.md` has a second paragraph: a proposed
time is booked without a second yes, now also by someone she has not talked to before, and the
old request ends by her proposal alone.

**The check scripts.**

- `scripts/kept-time-check.ts`, extended by three journeys and a few lines (it needs no running
  app; Stripe's test area for the paid parts; it now runs the booking helper's pass once, for the
  saved card). It proves: a time is proposed to someone she never talked to, with the request's
  own length, and not from another host's request, an unknown id or by another host; not for a
  call right now, not at the very start asked for, not by a paused host; that person still gets
  no ordinary kept time; proposals that touch each other, a call or its break are refused; a
  request taken back, declined, accepted or past its time cannot be proposed for, and nothing is
  kept; the limits of 2 and 10 stay; the old request ended as "passed over", its page's sentence,
  the customer's free time, the one message and email and no other; booking fixes the call with
  no step by the host, free and paid; the saved card of the old request is removed, also at
  Stripe; the replaced request does not count in the day's limit; with three people asking, two
  proposals and then Accept leave three calls and nobody told "another request was accepted";
  an account is wiped after an open proposal and after a booked one; after 24 hours the proposal
  cannot be booked, also from the card step, the slot is open to others, it is off her list and
  no longer shortens added time; an ordinary kept time still has no expiry.
- `scripts/home-check.ts`: the line "propose before you accept" only where two people asked for
  one time; the button and its form on both pages, not on a request for a call right now; a
  proposed time is handed to her calendar (its id, the name, start and end, nothing else), to
  nobody else's, and no longer once expired. One older check counted the word "Accept" on the
  list and now counts the buttons.
- `scripts/home-browser-check.ts`: the dotted block "Kept: Ben" in a wide and a phone-sized
  window, its link, and gone once expired.
- Unit tests: the expiry rule, the two sentences, the message.

**Checked** (private database `influencer_app_p69`, the app on port 3269): type check, lint,
unit tests (1,616). `kept-time-check` 170 of 170, with the paid bookings against Stripe's test
area; with the expiry, the day's-limit rule and the missing email taken out for one run, 4 of
its checks failed, as they should. `home-check` 180, `home-browser-check` 15,
`member-calls-check` 327. From throwaway copies that accept the private database's name:
`app-booking-check` 206, `app-requests-check` 80, `app-calendar-check` 71, `app-notices-check`
91, `app-home-check` 94. The phone app (one file its bundler reads, `src/lib/home/calendar.ts`,
got a new type): its type check, lint, tests (347) and `npx expo export` for iPhone and Android.
A look at four pictures of the home page, wide and phone-sized: the requests with the form open,
and the calendar with the kept block.

**Not run here.** `booking-check`, `now-check`, `extend-check` and `verified-check` need the
seeded test host with Stripe payouts (`host@test.local`), which the private database does not
have; each stops at "Set up payouts for host@test.local". They are run on the shared test
database. Proposing a time by hand in a browser was not done; the form's fields and its way back
are checked from the page, and the step behind it by the script.

**Left for the founder.** Nothing to press. The migration `0087_kept_time_expiry` has to be
applied to the shared test database and to the live one with the next release; this build
applied it to the private database only.

**The four older booking checks (the founder, 1 December 2026).** The founder gave the private
database's `host@test.local` the shared test host's Stripe test account, so `booking-check`,
`now-check`, `extend-check` and `verified-check` now run on the private database too. The founder
ran all four on commit de603488: all passed. This replaces "Not run here" above.

**Astra's review of the build (1 December 2026, commit de603488): "ready with changes", four
points.** Each was read against the code. Astra found no leak to another account and nothing
about a project, contribution, diary or tip in what the phone's home is sent.

*Taken:*

- *2. The host could propose the wrong hour.* The form shows her calendar's time zone beside the
  field, and the step read whatever zone her calendar had when she pressed. Had she changed the
  zone in another tab meanwhile, what she typed would have been read as another hour, and the
  old request would have ended all the same, which cannot be undone. The form now sends the zone
  it showed; if her calendar has another one, nothing is proposed and she is told: "Your
  calendar's time zone has changed since this page was opened. Nothing was proposed. Check the
  time and propose it again." (`proposeAction`, `request-list.tsx`).
- *3. The saved-card check ran the whole booking helper.* The clean-up takes 25 requests a pass,
  so on a database with many old ones it could miss the very card the check looks at. The
  clean-up (`removeSavedCards`) can now be asked for one request, as other helper jobs can be
  asked for one host, and `kept-time-check` asks it for its own request only. The script again
  runs no helper pass.
- *4. The check of the expired link never opened the link.* `home-check` now opens the link from
  the customer's message as the customer: while the proposal is open the page offers the booking
  of that very time; once it has expired the same link says "That time is no longer open", with
  no form and no button. The line in `kept-time-check` now says only what it proves (the rule).
- *From its closing note: the walk of two proposals and then Accept, in a browser.*
  `home-browser-check` now plays it through the real form in a hidden Chrome: three people ask
  for one time; a form that shows an older time zone proposes nothing; she proposes 3:00 PM to
  the first (kept at 3:00 PM in her calendar's zone); a time that touches it is refused for the
  second, then 4:00 PM is kept; she accepts the third; both proposals stay open and are on her
  calendar, and neither of the two was told "another request was accepted". Until now nothing
  played the step behind the button (`proposeAction`).

*Not taken, with the reason:*

- *1. Read the clock after the locks, as Accept does* (a host could replace a request a moment
  after its time to answer, and a customer could book a free proposal a moment after it expired).
  The locks are held for one short database step each (Stripe is asked outside them), so the
  wait is a fraction of a second, and neither case harms anyone: no money moves when she
  proposes, and a booking that lands a moment after the 24 hours is a booking of a time she
  offered. A paid booking is already judged by the clock after the locks (`finishCardStep`).

**Checked after this round** (private database, port 3269): type check, lint, unit tests
(1,616; in some runs one of them, the picture test "lowers the quality until a very detailed
picture fits under 1 MB" in `src/lib/projects/copy.test.ts`, ran out of its 5 seconds while the
computer was busy; it passes alone, and this part does not touch it). `kept-time-check` 170 of
170. `home-check` 182 (two new lines for the link, one more
field in the form's line). `home-browser-check` 22 (seven new lines); with the time-zone rule
taken out for one run, 4 of them failed, as they should. `booking-check` 153, and from throwaway
copies `app-booking-check` 206 and `app-notices-check` 91 (the three that run the helper whose
clean-up was changed). No file the phone bundles was changed in this round.

**Astra's second review of the build (1 December 2026, commit 33221719): "ready with changes",
two points.** It found the first round's fixes for the saved card and the expired link in order,
no new leak, and no change to what the phone's home is sent. Both points were read against the
code. Both are rare cases, and neither was taken; no file of the app or of a check changed in
this round, so no check was run again.

*Taken:* nothing.

*Not taken, with the reason:*

- *1. Clear what she typed when her calendar's time zone changes under the open form* (she
  types 3 PM, changes the time zone in another tab, comes back, the page refreshes, and her 3 PM
  is still in the field). After that refresh the words beside the field name the new time zone:
  they and the zone the form sends come from the same reading of her calendar. So what she sees
  when she presses is what is proposed, and the customer's message names the real time. The
  first round closed the case where the page still showed the old zone. What is left needs a
  host who changes her calendar's time zone, which few ever do, in the middle of a proposal she
  has typed and not sent, and who then does not look at the line beside the field. If she does
  propose a time she did not mean, she removes it on her calendar page and the customer is told.
- *2. Refuse a clock time that does not exist* (on the one night a year the clocks go forward,
  "2:30 AM" is read as 3:30 AM). That is one hour of one night a year, for a call in the middle
  of the night. Every form of the app that takes a day and time reads it this way (a kept time,
  time off, the founder's forms), and the customer's message, her list and her calendar all show
  the real time.

## Open times as a month calendar on the website (plan 70, part 1, 1 December 2026)

A host's page now shows her open times as a month calendar with the chosen day's times beside it (under it on a phone), in place of the day-by-day list and "Show more days", for ordinary and member times alike: the rules are in `src/lib/home/month.ts` (18 tests; the phone apps will read the same file in part 3), the drawing in `src/components/slot-picker.tsx`, the look in `src/components/warm-ui.css`; nothing in the database and no rule about which times are open changed (`plans/70-open-times-calendar.md`).

## "Copy your link" on the website (plan 70, part 2, 1 December 2026)

A host whose page is approved and not hidden now has a "Copy your link" button on the Hosting settings page (beside her address, now written out in full) and on the home page beside "Your page: /h/…": the button is `src/components/copy-link.tsx` ("Copied" for two seconds; the full address shown beside it when the browser refuses to copy), and the address comes from one rule, `hostPageAddress` in `src/lib/profiles/host-page.ts` (the public address `PUBLIC_APP_URL` first, the sign-in address only when that is not set; 2 tests), which the phone app's "Share this page" now uses too; `scripts/journey-check.ts` and `scripts/app-hosts-check.ts` expect the full public address (edited, not run here); the hidden-browser proof of the plan is still to do (`plans/70-open-times-calendar.md`).

## Open times as a month calendar, and "Share your link", in the phone apps (plan 70, part 3, 1 December 2026)

A host's page in the apps now shows her open times as the same month calendar, with the chosen day's times under it, for ordinary and member times alike (`mobile/src/hosts/open-times.tsx`, on the website's own rules in `src/lib/home/month.ts`; the chosen day stays while it still has times when the screen reads the times again or another length is chosen; `slots.tsx` stays for a membership invitation's short list), and a host whose page is approved and not hidden has a "Share your link" button on the Hosting screen and the home screen that opens the phone's share sheet with her page's full address: the server sends it as `shareUrl` in the two answers (`src/lib/app-door/hosting.ts`, `home.ts`, from `hostPageAddress`), and the app's checks of those answers accept it, also when a server from before sends none; `scripts/app-home-check.ts` and `scripts/app-hosting-check.ts` are extended, and both were run after the build against a scratch database with the server on the same addresses: each ended "All checks passed". Walked on the iPhone simulator in English (the calendar, a chosen day, the day kept through the one-minute reading); still to do: the Android test phone, each phone's screen reader, and a phone set to German, where the week should start on Monday (if the phone cannot say its first weekday, the apps show Sunday first) (`plans/70-open-times-calendar.md`).

## The phone apps, the home screen in order (plan 69, part 5, 1 December 2026)

**What it is.** The founder's decisions 1, 5, 7 and 8 of `plans/69-home-page-in-order.md` for
the phone apps: the home screen in the website's order, the rating moved to the Calls place, and
the member-time line. No database change, no new address. The app and its address change
together: no copy of the app is in anyone's hands yet.

**What the phone is sent** (`src/lib/app-door/home.ts`, `types.ts`), from the same gathering as
the website's page:

- *Urgent or not.* `next` carries `urgent`, the server's yes or no by its own clock
  (`urgent(call, now)`, the one rule of part 2). The phone never works it out.
- *Her own requests* that are still alive, in `calendar.own`: the id, the host's name as on her
  page, the time, and how it stands in words. Exactly what the website's calendar is handed. The
  calendar is shown for someone who has nothing but such a request.
- *Member time,* `memberTime`: one line for each host, by the apps' own rule (choice X). No line
  while memberships are off for the apps. `book` says whether the app may offer a booking, asked
  of the one rule the app's host page asks (`mayInApp`): with "use only", not from a month whose
  money is only held. For that, the gathering's lines now say whether the month is only held.
- *The welcome line* (`noCall`) is now for the same people as on the website: no call coming, no
  request alive either way, nobody followed. Everyone else gets none.
- *Taken out:* the calls to rate (`toRate`) and the old list of requests (`requests`), with the
  screen that read them. The gathering no longer reads the calls to rate at all.

**Past calls** (`src/lib/app-door/calls.ts`): each past call carries `ownRating`, from the
function the website's "Past calls" asks (`ownRatingsOf`): the stars this person gave, or "open"
while they can still rate it, or nothing. Never what the other person gave.

**The screens** (under `mobile/src/`):

- *Home* (`app/(tabs)/index.tsx`, `home/sections.tsx`, `home/next-call.tsx`), from top to
  bottom: the card of the next call, only while the server says it is urgent ("Your call starts
  soon", then "It is time for your call"); the welcome line for someone with nothing yet;
  "Requests for you"; the calendar; "Your member time"; hosts you follow; suggested hosts. Gone:
  the card that was always there, "Waiting for your rating" and the list "Your requests".
- *The calendar* (`home/calendar.tsx`, laid out in `lib/home-rules.ts`): her own request is a
  dashed block, "Asked: Carla"; a tap shows how it stands and "Open", which leads to the
  request's own screen. It is in the list view too, in one list with the calls by start time,
  and one on a day not in view is named under the calendar with its link (choice F3). The
  calendar is told which call is next only while the card is shown, so without the card that
  call's row keeps the customer's details (choice F4).
- *Calls* (`app/(tabs)/calls.tsx`): under each past call, "Your rating: 5 stars", or "Rate",
  which opens the results screen that exists.

**The builder's small choices** (the founder can change any): the words "Your rating: 5 stars"
under a past call's row; "Rate" stands under the row, not inside it, so a screen reader reads it
as its own link ("Rate your call with David Kim"); a member line that may not be booked from in
the app shows the time left and no link, with no sentence about why (her page in the app has
that sentence); the welcome line is words only, since search is its own place in the bar.

**The phone bundler.** No new file, and no file the phone bundles imports anything new from
outside its three folders. The phone's own plain rules (`mobile/src/lib/home-rules.ts`) got the
laying out of her own requests, the rows in order, and the words for stars.

**For the lawyer.** Nothing new in this part: no new information is kept, shown to anyone new,
or charged. A person's own stars and their member time were already theirs to see on the
website.

**The check scripts.**

- `scripts/app-home-check.ts`, extended (94 checks before, 129 now). The same person is signed
  in on the website and in the app, and the two are compared: 16 and 15 minutes before a call,
  during it and after its end; a sooner call she booked; three requests at two times in the same
  order; the calendar's calls, times asked for and her own requests, never an ended one; someone
  with nothing but a request, and after it was declined. The member line in each position of the
  apps' switch, with a paid month and one only held, across a block, and when no length fits.
  The home says nothing about rating; past calls show a person's own stars, "open", or nothing,
  never the other person's, and each matches the website's "Your rating". The check for "nothing
  of a project" now runs with projects switched on for a followed host who has written a post
  with words found nowhere else: the website's home page shows them, the app's answer does not
  hold them. It names only its own hosts on the projects and memberships switches and puts both,
  and the apps' switch, back.
- `scripts/app-booking-check.ts`: three checks read a person's request from the home answer's
  old list. They now read the calendar's, where a request for a kept time that is over, and one
  that has ended, are no longer found (as on the website).
- `scripts/app-calls-check.ts`: a call's row has the new part, empty for a coming call.
- The phone's own tests: the answer's new shape, her own requests in the calendar and in the
  list's order, the words for stars, a past call's rating (352 tests, 5 new).

**One fix outside this part, one line.** `scripts/dated-notes-check.ts` failed one check
("Remove" on the calendar) for a reason that is not this part's: "Copy your link" (plan 70,
part 2) put a status line of its own above the home page's notice, and the script read the first
status line on the page. It now reads the page's notice. Proven first from a throwaway
copy.

**Checked** (private database `influencer_app_p69`, the app on port 3269): type check, lint,
unit tests (1,618). From throwaway copies that accept the private database's name:
`app-home-check` 129 of 129, `app-booking-check` 206, `app-calls-check` 100, `app-sweep-check` 72
(every answer of the app handed to the phone's own readers), `app-disputes-check` 92,
`dated-notes-check` 56. `home-check` 182 (the website's page, unchanged). The phone app's lint,
type check and tests (352), and `npx expo export --platform ios --platform android`.

**The walk on both phones** (the Android test phone and the iPhone 18 Pro simulator, the app
loaded from this branch, one test person who is host and customer): requests first with no call
near; the calendar with her hosted call, a booked call, the times asked for and her own request
as a dashed block; the row and "Open" on a tap, and the request's own screen; the line for a
request on another day; the customer's details in the call's row while there is no card; the
card once the call was 14 minutes away, and that row then without the details in the list view;
"It is time for your call" with the room open; no card again with the call 40 minutes away; the
member line with "Book a time", and without it with "use only" and a month only held; in Calls,
"Your rating: 5 stars" and "Rate", which opened the results, and after 4 stars were given, "Your
rating: 4 stars". The test person was removed afterwards and the apps' switch put back.

**Not done.** The walk used one test person written into the database, not a real booking from
a second phone. Whether the screen reads well in this order is for the founder to say.

**Astra's review of the build (1 December 2026): "ready with changes", five points.** Each was
read against the code.

*Taken:*

- *1. With no card, nothing on the home screen opened a call.* The card used to be the way to
  the call's own page (paying, cancelling, the room). More than 15 minutes before a call it is
  gone, and the calendar's rows led nowhere, though the website's rows end with "Open" or
  "Results". The phone's rows now do too, in the row under the calendar and in the list view
  (`mobile/src/home/call-row.tsx`, an optional link; the Calls place is unchanged).
- *2. Two people asking for one time were two rows with the time repeated.* The founder's
  decision 1 says "grouped by time slot". "Requests for you" now has one heading for each time
  asked for, with "2 people asked" when it is more than one, and each person's row under it.
  The phone only puts the server's rows under headings (`byTimeAsked` in
  `mobile/src/lib/home-rules.ts`, with a test); the order is still the server's.
- *4. The check for "never the other person's stars" looked only at the one part named for a
  rating.* It now also compares everything he is sent, his five past calls and the calls on his
  home, before and after the host rates two of them: both must be the same part for part.
- *5. `ratings-check` still tested the list of calls to rate "for the home page",* which no
  screen reads since this part. The three checks are gone, and so is the function itself
  (`callsToRate` in `src/lib/ratings/ratings.ts`), which nothing else called. Whether a call
  can be rated is still checked there (`ratingStateOf`), and what the two screens show is
  checked by `home-check` and `app-home-check`.

*Not taken, with the reason:*

- *3. A member's booking that waits for its month's payment says "open it to finish the
  booking" on the calendar, also where the app may not finish it ("use only", or off).* True,
  and rare: such a booking is made on the website, and it stands at that step only while the
  payment is being taken or waits for the bank's approval. The words are the ones the app's old
  list had before this part, the request's own screen says plainly that the payment is being
  taken, and nothing can be paid by mistake. Other words for that one moment would need the
  gathering to hand over more than words.

**Checked after this round** (private database, port 3269): type check, lint, unit tests
(1,618). `app-home-check` 130 of 130 (one more, from a throwaway copy) and `ratings-check` 97.
The phone app's lint, type check and tests (353, one new), and `npx expo export --platform ios
--platform android`. A look on the iPhone simulator with a test person: "Dec 3, 6:30 PM · 2
people asked" over the two people's rows, and in the calendar's list "Results" on a finished
call and "Open" on the coming ones, each leading to its screen. The Android test phone was in
use by another session and was left alone.

**Left for the founder.** Nothing to press. No migration.

## The phone's own first day of the week in the apps' month calendar (plan 70, part 4, 1 December 2026)

The month calendar of open times in the phone apps now starts its weeks on the day the phone itself names, and on Sunday when the phone names none: the add-on `expo-localization` 58.0.5 asks the phone (`useCalendars` in `mobile/src/hosts/open-times.tsx`, asked above the line that draws nothing), and one small function turns its count (1 Sunday to 7 Saturday) into the calendar's (`weekStartOf` in `mobile/src/lib/host-rules.ts`, 2 tests). The website does not change, and no file under `src/` changed. The installer added one line to `mobile/app.json`; left alone it would keep the Android app running when the phone's language changes, with names in the old language left on the screen (Astra's check), so it is set not to (`allowDynamicLocaleChangesAndroid: false`): Android restarts the app on a change of language, as before the add-on. The app's script grew by 3.5 kilobytes on each phone. `npx expo install --check` named the same seven packages one small step behind before and after, none of them the add-on; they are not touched here. Type check, lint and tests of the website (1,618) and the app (351), and `npx expo export` for iPhone and Android, all pass. Still to do: the rebuild of both test apps (the add-on has a part in the phone's own code; a test app from before fails on a host's page) and the walk on both phones (`plans/70-open-times-calendar.md`).

## The phone apps, dated notes and "Propose another time" (plan 69, part 6, 1 December 2026)

**What it is.** The founder's decision 8 of `plans/69-home-page-in-order.md` for parts 3 and 4:
a host's notes with a date, and "Propose another time", are now in the phone apps too. No
database change and no new address: only new steps on addresses that exist, each on the very
function the website's form calls.

**Dated notes.**

- *The two steps.* `dated-note` { day, text } and `dated-note-remove` { id }, on the two
  addresses the notepad is saved at: `/api/app/calls/[id]/…` (the results screen) and
  `/api/app/contacts/[key]/…` ("People you have talked to"). Both are in
  `src/lib/app-door/dated-notes.ts` and call `writeDatedNote` and `removeDatedNote`. Who may keep
  a note about whom, the day, the 300 characters and the 50 notes are decided there. A refusal is
  that function's sentence with the website's "Nothing was saved." after it. A paused host can
  write one, as she can write her notepad.
- *The words in one place.* The form's words and what its steps answer were written out in the
  website's form and its two actions. They are now `DATED_NOTE_WORDS`
  (`src/lib/people/note-rules.ts`), read by the website and by the app's door, so the two cannot
  come to say it differently. No word changed.
- *What the two screens are sent.* `datedNotes` beside `note` in the answer of a call's results
  and of each person on the list: the form's words, and her notes
  about that person that are not yet past (each with its day written out by the server). Null
  wherever the notepad is null, so never for a customer.
- *The calendar.* The home answer's calendar has `notes`: her notes of the days around the day
  in view (`gatherHome`'s own reading, by her own id), each with the day, the customer's name,
  the text, and the mark of the person it is about (`key`, the mark her list of people sends; no
  account id). The calendar is now also shown for a note alone (choice F2).
- *"Remove" on the calendar.* It goes to `/api/app/contacts/[key]/dated-note-remove` with the
  note's id. Her calendar shows a note about anyone she could write one about, also someone
  whose only call with her was cancelled (that call's results screen has the form), who is not on
  her list of people. So this one step does not ask whether the mark is on her list: it names
  the note by its id, and `removeDatedNote` got one optional question, "is this note about the
  person this address names" (`about`). A note about anyone else is "no longer there". The
  website's own "Remove" is unchanged.

**Propose another time.**

- *The step.* `propose` { start, zone } beside `accept` and `decline` in
  `/api/app/bookings/[id]/[step]`. `start` is the day and time as she set them
  ("2026-12-05T17:00"), `zone` the time zone her screen named beside the field.
- *One function for both.* The website's action read her calendar's time zone, refused when the
  form had shown another one, and turned what she typed into a moment. Those three lines are now
  `proposeAsTyped` (`src/lib/booking/kept-times.ts`), which the action and the app's step both
  call before `proposeTime`. So the rule about a changed time zone holds in the apps too.
- *Who may.* The door lets a paused host through, and `proposeTime` refuses her in the website's
  sentence ("Your host profile is not active, so you cannot propose a time."). Her request's
  screen offers her neither the form nor Accept.
- *What the screens are sent.* `propose` inside the host's `answer` (the words of the button and
  the form, the field's label with her calendar's time zone, and that time zone to send back);
  null for a call asked for right now, and on a request's own screen for a paused host (the list
  sends it to her as it sends Accept; a press is refused). The list of requests has
  `proposeFirst` for a time several people asked for: "Accepting one ends the others. To offer
  someone a different time, propose it before you accept." (choice O3).
- *The customer.* Nothing new was needed: a proposal reaches the app as a kept time, which it
  already announces and books. One sentence was added, as part 4 left it for this part: under a
  proposed time in the box on her page, "Kept for you until" and the moment it expires. The
  server sends it (`until` in the kept list); the website's box has the same line.
- *Her kept times on the calendar* (choice H): `kept` in the home answer's calendar, her open
  kept times with proposals, each with whom it is for, its start and its end. The calendar is
  also shown for one alone.

**The screens** (under `mobile/src/`):

- `requests/dated-notes.tsx` (new): the small form under the notepad on the results screen and
  on "People you have talked to": her notes with "Remove", a day, one line of text, "Add note".
  The day is chosen with the phone's own chooser (`ui/when.tsx` got a third kind, a day alone).
- `requests/propose.tsx` (new): "Propose another time" under Accept and Decline, on the list of
  requests and on a request's own screen: folded, then the day-and-time field the calendar
  screen has for a kept time, the server's hint, and "Propose this time".
- `home/calendar.tsx`: a thin row of notes at the top of their day ("Note: Sam"), the text and
  "Remove" on a tap, the same in the list view; a dotted block "Kept: Ben" that opens her
  calendar screen, where "Remove" for a kept time is.
- The app decides nothing. A past day, a note too long, a proposal that touches a call: the
  server refuses and the app shows its sentence. No rule was copied into the app, and no file the
  phone bundles imports anything new from outside its three folders.

**The builder's small choices** (the founder can change any):

- *A tapped note opens right under the row of notes,* not under the whole calendar as on the
  website. On a phone the hours are a screen long, and the text would open out of sight (seen on
  the walk).
- *A refused proposal is said beside its form* on the list of requests, not at the top of the
  list (seen on the walk: the sentence was out of sight).
- *After a refusal the note form keeps what was typed.* The website's form comes back empty.
- *"Your note" on "People you have talked to" now reads "Your notes":* it unfolds the notepad and
  the notes with a date.
- *"Remove" on a note is not asked a second time,* as on the website.
- *A kept time on the phone's calendar is in the grid only,* not in the list view, as on the
  website.

**For the lawyer.** No new point. Two sentences were added to points that exist, to keep them
true: the notes with a date (section 4) are now also in the phone apps, for the same host only;
and the question about a proposed time (section 29) now names the apps and the new sentence
"Kept for you until".

**The check scripts.**

- `scripts/app-home-check.ts`, extended (130 checks before, 160 now). A note written in the app
  is on the website's calendar and results page; one written with the website's function is on
  the app's calendar, results and list of people, and both calendars are handed the same notes;
  no account id travels. The customer and another host of his are sent no word of a note. Nobody
  else can write or remove one, and her own note goes only through the mark of the person it is
  about. A past day, no day, no text, a note too long, the 51st note and a block are each refused
  in the sentence the website's function gives (the script asks that function first, then the
  app). A paused host writes one. "Remove" works from the calendar, the results and the list. No
  email, message or notification was written, and none holds a note's words. A host with nothing
  but a note 30 days ahead, about someone whose only call was cancelled, gets the calendar and
  can remove the note there. Her kept times are on the app's calendar as on the website's, an
  expired proposal on neither, and on nobody else's.
- `scripts/app-booking-check.ts`, extended (206 before, 224 now). Two people ask for one time:
  the line and the form's words. Six refusals in the website's own sentence, with nothing kept.
  Only the host it was sent to. A paused host, and a request for a call right now. Then a
  proposal: the old request ended, not as a decline; the kept time at the hour she set on her
  calendar's clock; one message and one email to the customer and no other; his phone's
  notification; his free time; her calendar. He finds it on her page with "Kept for you until",
  books it in the app, and the call is fixed with no step by the host.
- Older checks brought up to date: `dated-notes-check.ts` (it said that nothing of a note
  reaches the phone app; now: only as its host), `app-results-check.ts` and
  `app-people-check.ts` (one more part in an answer), `home-check.ts` (one line for the
  website's "Kept for you until").
- The phone's own tests: the new parts of five answers, a note's plain day in three time zones,
  a kept time beside a call, a day in words (356 tests, 1 new).

**Checked** (private database `influencer_app_p69`, the app on port 3269): type check, lint,
unit tests (1,618; in two runs, while another session kept the computer busy, the picture test
"lowers the quality until a very detailed picture fits under 1 MB" ran out of its 5 seconds
again, as part 4 noted; this part does not touch it, and the last run passed whole). From
throwaway copies that accept the private database's name:
`app-home-check` 160 of 160, `app-booking-check` 224 (with Stripe's test area),
`dated-notes-check` 57, `app-results-check` 83, `app-people-check` 87, `app-requests-check` 80,
`app-hosts-check` 76, `app-calendar-check` 71, `app-calls-check` 100, `app-sweep-check` 72 (every
answer handed to the phone's own readers). As they are: `home-check` 183, `home-browser-check` 22
(the website's propose form, played in a hidden Chrome, now through the shared function),
`kept-time-check` 170 (Stripe's test area). The phone app's lint, type check and tests (356),
and `npx expo export --platform ios --platform android`.

**The walk on both phones** (the iPhone 18 Pro simulator and the Android test phone, the app
loaded from this branch, test people made for it and removed afterwards).

- *iPhone, as the host:* the list of requests with "propose before you accept"; "Propose this
  time" with nothing chosen ("Enter the day and time the call starts."); a time chosen on the
  wheels and proposed ("Proposed. …"); the dotted "Kept: Ben" on the calendar, which opened her
  calendar screen; on the results of a past call, "Add note" with nothing filled in ("Choose the
  day for this note. Nothing was saved."), then a day, a text and the note saved; "Note: Sam" on
  the calendar, its text and "Remove" on a tap, the same in the list view; the note under "Your
  notes" on "People you have talked to".
- *Android, as the host:* the note written on the iPhone on the calendar, removed there ("The
  note was removed."); on a request's own screen, a proposal for the hour already kept for Ben
  ("You are already taken at that time: …"), then for the next day ("Proposed. …"); a note added
  on "People you have talked to" with Android's own day chooser.
- *Android, as the customer:* on the host's page "Maria Walk has kept a time for you … Kept for
  you until Dec 2, 7:00 AM PST."; "Book this time", "Book this call", then "Accepted. Your call
  is booked." The database had the call, the kept time as booked, both old requests ended as
  "the host proposed another time", and one message to each customer.
- *Back on the iPhone:* the booked call with Ben on the host's calendar where "Kept: Ben" had
  been, and "Kept: Carla" on the next day.

**Seen on the walk, not changed.** The day-and-time wheels on an iPhone name days by the world's
clock: in the evening in America, tomorrow is called "Today" on the wheel. The line above the
wheels says the right day ("Wed, Dec 2, 2026, 9:00 AM"), and that is what is sent. The field is
plan 45's (the calendar screen uses it too), so it is left for a fix of its own.

**Not done.** The customer's side was walked on the Android phone only. No screen reader was
run. The requests in the walk were written into the database, not sent from a second phone.

**Left for the founder.** Nothing to press. No migration.

**Astra's review of the build (1 December 2026, commit 04aa59ae): "ready with changes", five
points.** Each was read against the code.

*Taken:*

- *1. A proposal could go out under another time zone than the one she chose her time under.*
  The list of requests reads the server again every 15 seconds, and a request's own screen does
  too. Had she changed her calendar's time zone elsewhere while a form was open with a time
  chosen, the form would have kept the time and quietly named the new zone, and the server would
  have taken it. The website's form was left as it is for this case in part 4, because there the
  page only changes when she reloads it. On the phone it changes by itself, and a proposal cannot
  be undone. Each screen now draws the form with the time zone as its `key`: when the zone
  changes, the form starts again, empty and folded (one word on each screen).
- *3. "Remove" on a note, answered with "you are not signed in", left the open note on the
  screen* until the next reading of the home page, and for longer if that reading did not get
  through. The home page has its own handler for such a refusal, "whichever request of the page
  met it" (`use-home.ts`); the suggestions' steps already hand their answers to it. The
  calendar's "Remove" now does too, so the page is emptied at once.
- *5. A long text pasted into the note form was cut to 300 characters without a word,* because
  the field had a limit. The plan says the server refuses a note that is too long and the app
  shows its sentence. The limit is gone from the field: the whole text is sent, the server
  refuses it ("A note with a date can be at most 300 characters. Nothing was saved."), and the
  text stays in the form to be shortened. Nothing read `max` any more, so it is out of the
  answer too.
- *From 4: the check tried the block only through the call's screen.* It now also writes from
  the list's address and expects what that address answers.

*Not taken, with the reason:*

- *2. Run the customer's name on the calendar's notes and kept times through the rule that
  hides a name that is an email address.* The home answer has sent a customer's name as they
  typed it since part 04: on a call's block and row, and on a request. A note or a kept time
  names the same person on the same calendar, and the website's calendar shows the same name.
  Hiding it in these two parts only would have one calendar call one person "Cory" in one place
  and "A customer" in another, and would hide nothing the host does not read a line away. If
  such a name should never be shown on the home page, that is one rule for the whole home
  answer, website included, and a change of its own.
- *4. Across a block, the list's address answers "not found" where the website's form gives the
  rule's sentence, and the sentence should stay on the screen after the person has left the
  list.* True, and it is how that address answers for the notepad beside it, on purpose: every
  step there is only for someone who is on her list at that moment, so a refusal tells her
  nothing about anyone else. It needs a block that arrives while she is typing a note about that
  very person. She then sees "not found", and the person is gone from the list at the next
  reading, which is what happened. Keeping a sentence on the screen for a card that is no longer
  there would be new state on that screen for this one moment.

**Checked after this round** (private database, port 3269): type check, lint, unit tests (1,618).
From throwaway copies that accept the private database's name: `app-home-check` 160 of 160 (one
check has a new clause), `app-results-check` 83, `app-people-check` 87, `app-sweep-check` 72 and
`dated-notes-check` 57 (the answers of those screens lost `max`). The phone app's lint, type
check and tests (356), and `npx expo export --platform ios --platform android`. Not walked on
the phones again: the three fixes are a `key`, one call to the page's own handler, and a limit
taken off a field.

**Astra's second review of the build (1 December 2026, commit 6d338b0b): "ready with changes",
three points.** It found the first round's fixes in place. Each point was read against the code.
All three were taken; each is a few lines.

*Taken:*

- *1. On the results screen, a note step answered with "you are not signed in" left her notes on
  the screen* until the next reading, and for longer if that reading did not get through. The
  same case as the calendar's "Remove" in the first round, on the other screen with the form.
  The results screen now has one small function for what follows a step of either note box
  (`afterNote` in `mobile/src/app/results.tsx`): such a refusal takes the page off the screen at
  once and asks the opening question, as "People you have talked to" does; anything else reads
  the page again, as before. The notepad beside the form uses it too, since it is the same line.
- *2. `scripts/app-conversations-check.ts` listed the exact parts of a person on the Contacts
  list without `datedNotes`,* so its "Write to" check failed on any list with someone on it. The
  builder had not run that script. The list has the new part now. The builder then looked through
  every exact list of parts in the other app checks: no other names an answer this part changed.
- *3. The check of the customer's phone alert only looked for the host's name.* It would have
  passed with the customer's name or the proposed time in the alert. It now compares what was
  handed to the phone with the one sentence, "Connect has written to you."

*Not taken:* nothing.

**Checked after the second round** (private database, port 3269): type check, lint, unit tests
(1,618). From throwaway copies that accept the private database's name:
`app-conversations-check` 152 of 152 and `app-booking-check` 224 (with Stripe's test area). The
phone app's lint, type check and tests (356), and `npx expo export --platform ios --platform
android`. Not walked on the phones again: the app's one change is what the results screen does
after a refusal that takes the person to the sign-in.

**The pull request's review (#193, 2 December 2026, commit e68874fd, after merging main): a fresh
Fable review, standing in for CodeRabbit, which was rate-limited.** It found no real bug and
three small points. Each was read against the code. All three were taken; each is a line or two.

*Taken:*

- *1. After "Remove" on a note on the calendar, the removed note stayed open until the home page
  had been read again,* with its button back on: a second press put "That note is no longer
  there." over "The note was removed." The note is now closed as soon as the server says it was
  removed (`mobile/src/home/calendar.tsx`).
- *2. A comment and this record said a paused host is sent no "Propose another time" form.*
  That holds on a request's own screen only. The list of requests sends it to her as it sends
  Accept, as the website's list does, and a press is refused in the server's sentence. The
  comment (`src/lib/app-door/types.ts`) and the sentence above now say so. Nothing in the code
  changed.
- *3. A comment stood above the wrong function* in `mobile/src/lib/calendar-rules.ts` (the one
  for `stampWords` above the new `dayRead`). Moved down.

*Not taken:* nothing.

**Checked after this round:** type check, lint and unit tests of the website (1,635, with the
tests main brought in); the phone
app's lint, type check and tests (356), and `npx expo export --platform ios --platform android`.
No check script was run again: the one change to what the app does is closing a note on the
phone's screen, which no script reaches, and nothing on the server changed but a comment.

## A real preview when a host's link is posted (plan 71, 1 December 2026)

A host's public page (`/h/<handle>`) now carries the tags a chat app makes a card from (title "YouTube @mayacooks (Maya)", description "Book a video call with Maya. $20.00 per 15 minutes.", site name, kind, and a picture with its size), only for a page that is open to everyone; every other case returns what it returned before (`generateMetadata` in `src/app/h/[handle]/page.tsx`). The picture is its own address, `/h/<handle>/preview?v=<code>` (`src/app/h/[handle]/preview/route.ts`): always made as a stranger would see the page, the same plain "Not found." for every page that cannot be shown, the photo only from `photoFor` asked with no viewer, a JPEG of 1200 by 630 sent with `private, max-age=300`, drawn afresh each time. The words, the rule for what the picture can draw and the code in the address are plain rules in `src/lib/profiles/preview-words.ts` (15 tests); the drawing is `src/lib/profiles/preview-picture.tsx` (2 tests, one of which draws every letter of the list with the network blocked, so a newer framework with another built-in font cannot pass unseen). The list was settled against the built-in font (Geist Regular): English, the accented letters of western and central Europe, Vietnamese and Cyrillic; a name outside it is left out of the picture and stays in the text under it. `priceWords` now takes its money text from `src/lib/format.ts`. No migration, no new package. One step away from the plan's list of files: the drawing sits in a file of its own and the route is `route.ts`, so that the drawing can be called without a database. Lint, type check and unit tests pass. `scripts/link-preview-check.ts` was not run by the builder (it needs the app and a database); the coordinator ran it on a private scratch database (app on port 3271): all checks passed. The four pictures for the founder were drawn with the real drawing and a made-up photo. Lawyer points: section 38 of `docs/for-the-lawyer.md`.

**Astra's review, and what was taken.** Astra found no way for a hidden, unknown or closed host to show through the tags or the picture. Three points about the checking. *1. The check script could run on the shared database.* Taken: it now runs only on a database named on the command line, and refuses the one of `.env.local`. (Second round: it also refuses an address without a database's name, and a run where the database of `.env.local` cannot be read.) *2. The checks of pages that cannot be shown would pass with an empty title, or with a description that named the host.* Taken: each such page must have a title, the site's general description, and nothing of the host (name, account, a price) anywhere in it; the member's hidden page must have the general description too. Not taken as written: one fixed "not found" title. For a page that is not found the framework chooses the title itself, so the check asks for what matters (a title that is there, the same for all six, and names nobody). *3. The checks over the wire had not been run.* The coordinator runs them on the scratch database. Taken from it: the script's usage now gives `PUBLIC_APP_URL` an address that is not the app's own, and the script says so when the two are the same. **Checked after the review** (by the coordinator, on the private database `influencer_app_p71`, app on port 3271, `PUBLIC_APP_URL=https://connect.example`): `link-preview-check` passed after every change, the guard for an unnamed database included, which also refused the shared database as it should; `journey-check`, `accounts-check`, `photo-check` and `home-check` passed. The founder was shown the sample picture with a photo. Still to do: only the real try through a public address, which waits for the founder's yes.

## Visits to a host's page: counting on the website, the switch, the line and the texts (plan 72, part 1, 1 December 2026)

A host can now read, under "Copy your link" on her home page, how often her page was opened:
"Last 7 days: 42 visits to your page · 3 call requests · 1 new member", the 7 days before, and
"Visits are an estimate." The counting has a switch of the founder's and it is **off**: until
it is turned on nothing is counted, no signal is sent, and no host sees the line. The phone
apps are part 2 and are not built.

**What it does**

- **One visit is one browser opening one host's page on one day** (a day by the world clock).
  Nothing is stored on the visitor's device. The server makes a scrambled mark from the day,
  the host, the visitor's internet address and the browser's name with its own secret
  (`visitMark` in `src/lib/visits/rules.ts`), and counts only when the mark is new: in one
  database step the mark is written and, only if it was not there, the host's number for today
  goes up by one (`countVisit` in `src/lib/visits/count.ts`). Two openings at the same moment
  count once.
- **Only a signal from a real browser counts.** The host's page draws a piece that shows
  nothing and sends one small POST once the page is in front of the visitor
  (`src/components/visit-signal.tsx`, to `src/app/api/visits/route.ts`). A page loaded ahead of
  time or sitting in a background tab sends nothing until it is shown. The address takes the
  signal only from one of our own pages and always answers with nothing, whether it counted or
  not.
- **What does not count:** the host herself while she is logged in; a robot's name (names with
  "bot", "crawler", "spider", "headless", and the named preview fetchers; an empty name too),
  while Instagram's and TikTok's built-in browsers count as people; a page that is hidden,
  waiting or declined; and a visit whose internet address cannot be believed.
- **The internet address** is read by the login tool's own rule (`getIPFromHeader` from
  `@better-auth/core/utils/ip`, the package the login tool itself is built on), never by taking
  the first entry of `x-forwarded-for`. A header with exactly one valid address is believed;
  one with several only once the hosting company's machines are named in the login tool's
  settings. A long (IPv6) address is cut to its network part. The address goes into the
  scramble and is written nowhere, also not to a log.
- **The line** (`src/lib/visits/line.ts`): visits are a sum over at most 14 rows; call requests
  are every request really sent to her in those days, whatever became of it, by the same
  conditions as "has this person asked this host" (now written once, `sentToHost` in
  `src/lib/people/contacts.ts`); new members are memberships whose first month began in those
  days. The members part shows only while she offers a membership (her own offer is on, and
  the founder's memberships switch covers her) or one of the two member numbers is above zero. In the first 14 days after switching on there is one period only, all
  three numbers start at the moment of switching on, and the small line adds "Counted since
  December 10."
- **The switch** is a tick box "Count visits to host pages" on the founder's page, under
  "Deleting an account", and is written into the record of the founder's actions. The moment
  of switching on is written only when it goes from off to on (`setPageVisits` in
  `src/lib/safety/switches.ts`); saving again keeps it.
- **The clean-up:** the helper's hourly round deletes every mark from a day before today
  (`deleteOldVisitMarks` in `src/lib/retention.ts`). The totals stay, with no end date. When a
  host deletes her account, her totals go with the rest of her host page (one line in
  `src/lib/profiles/wiping.ts`).
- **The texts:** a fourth draft of the Privacy Policy
  (`src/legal/documents/privacy-policy/2026-12-02.ts`) takes back "We do not use advertising or
  analytics trackers" and says how visits are counted. The third draft took 1 December, so this
  one is named for, and in effect from, 2 December 2026. `docs/for-the-lawyer.md` has the new
  section 39 with the nine questions, and a pointer at "Cookies" in section 12.

**The database:** migration `0088_page_visits`: `page_visit_days` (host, day, number),
`page_visit_marks` (the mark and its day, nothing else), and `site_switches.page_visits_on_at`
(empty means off). It was applied to a private database made for checking
(`influencer_app_p72_check`), and to no other: not to the shared test database.

**Checked:** type check, lint and unit tests (1,642, of them 24 new in
`src/lib/visits/rules.test.ts`: the mark, the day, the two periods, robots and people, the
address, every form of the lines). The tests that watch the legal documents pass with the new
draft. On the private database, with the app running on it (port 3272), both check scripts
printed "All checks passed": `scripts/visits-check.ts` (new; it needs a database made for
checking, the app on it, and Chrome), with its part in a real hidden browser, and
`scripts/app-delete-check.ts` (two lines more: a wiped host has no totals left). The check
scripts were run by the coordinator after Astra's points were taken, not by the builder.

**Astra's review, and what was taken.** Astra found five points. Three were taken. *The check
script's guard:* it now refuses a database address with overrides in its query string and asks
the database itself for its name before anything is written, as `app-delete-check` does. *"0
new members" when nobody can join:* the members part needs her own offer to be on and the
founder's memberships switch to cover her; real joins still show it. *A host who must accept
new terms first:* her own page asks the login itself whether she is the host, as the counting
does, so it no longer sends a signal that the server would throw away. Astra's second round
said "Ready to merge".

*Not taken, with the reason:*

- *A lock, so that no visit is counted in the milliseconds after the founder switches the
  counting off.* The visit was made while counting was on, and counting it harms nobody.
  Over-engineering for a rare press by the founder.
- *Keeping the periods apart when the switch goes off and on again within one day.* True: the
  visits from earlier that day stay in today's number. Putting it right needs one more stored
  value and another migration, for something that only happens when the founder flips the
  switch twice in a day. The plan accepts it (open point 7), and the line says "Visits are an
  estimate."

**The stand-in review** (in place of CodeRabbit, pull request 192) found no bug and three
points about wording and records, all taken: this record said the checks had not been run; a
comment and the go-live line said a visit without a believable address is simply not counted,
which is not the whole truth on the real site (see the go-live line: Next writes the header
itself when it is missing); and the top of the clean-up file did not name the visit marks.

**Left for the founder.** Run the migration on the shared test database and, at go-live, on the
real one. The switch stays off for real visitors until the
lawyer has answered points 2 and 3 of section 39; turning it on for trying things out is the
founder's call. Before real visitors, at the hosting company: which header carries the
visitor's true address, and name the company's machines in the login tool's settings. The
helper must be running, because its clean-up is what deletes the marks the next day.

## Visits to a host's page: the phone apps (plan 72, part 2, 1 December 2026)

Opening a host's page in the iPhone or Android app now counts as a visit too, and a host reads
the same three lines on the app's home screen, under "Share your link". The founder's switch of
part 1 rules both: while it is off the app sends no signal, nothing is counted, and the home
screen shows no lines. No add-on and no rebuild of the test apps: only the app's script
changed. No migration.

**What it does**

- **The app's signal.** A new address of the apps' door, `POST /api/app/hosts/[handle]/visit`
  (`src/app/api/app/hosts/[handle]/visit/route.ts`), for anyone, signed in or not. It hands on
  to the one counting of part 1 (`countVisit`, told that the signal came from an app, so the
  robot names are not asked). The "browser's name" is what the app says about itself: the kind
  of phone and the app's version. The internet address is read by the same rule as on the
  website. It always answers the same, an empty answer in the door's usual form
  (`answer({})`), counted or not. The address is on the list of the door's addresses
  (`src/lib/app-door/addresses.ts`, played by `visits-check`).
- **When the app sends it.** A host's page tells the app whether to (`tellVisit` in
  `src/lib/app-door/host-page.ts`): only while the switch is on, the page is open to all, and
  it is not her own page. The screen (`mobile/src/app/h/[handle].tsx`) sends the signal once,
  with the first reading that brings the page in front of the person, and not again by the
  reading every minute or on coming back to the app. A page that arrives after the person went
  back, or while the app is not in front, sends nothing. It is not tried again and nothing
  waits on it. Leaving the page and opening it again sends it again; the server's mark stops
  the repeat.
- **The lines.** The home answer carries them for a host whose page is open to all
  (`hosting.visits` in `src/lib/app-door/home.ts`), written by the same function as the
  website's (`visitLinesFor`); the app works nothing out and shows them as they are
  (`mobile/src/app/(tabs)/index.tsx`). While memberships are switched off for the apps, the
  app's lines name no members, whatever the numbers (`membersNamed` in `visitLines`; choice K).
  With "on" and "use only" the members part is the website's.
- **An older server.** The app's own checks of the two answers accept the new fields and still
  take an answer that has none (`isHome` in `mobile/src/lib/home-rules.ts`, `isHostPage` in
  `mobile/src/lib/host-rules.ts`): then no signal is sent and no lines are drawn.

The lines say nothing about a project, a contribution, a diary or a tip, so the apps' rule
holds.

**Checked:** the website's type check, lint and unit tests (1,660; one new for the lines
without members); the app's type check, lint and tests (357; three new); `npx expo export` for
iPhone and Android. Two existing check scripts hold an answer's exact list of fields and were
given the new field each (`scripts/app-home-check.ts`: `visits`; `scripts/app-hosts-check.ts`:
`tellVisit`), or they would fail. **Run by the coordinator, not by the builder** (they need a
database made for checking and the app running on it; the results are under "Checked by the
coordinator" below): `scripts/visits-check.ts`, extended for the apps (the
app's home answer carries the very lines of the website's home page at every step, and no
member words while the apps' memberships switch is off; the page tells the app to send the
signal only while the switch is on and it is not her own; the app's signal counts once; her
own page, a hidden page, a waiting page, a handle nobody has and a signal with no address that
can be believed count nothing; every signal is answered the same; a request that does not come
in the app's way is turned away), `scripts/app-home-check.ts` and `scripts/app-hosts-check.ts`.
The walk on the two phones is under "The walk" below.

Lawyer points: section 39 of `docs/for-the-lawyer.md` now says how the apps count, and its
question 5 (the Apple and Google privacy forms) says that this is built.

**Astra's review, and what was taken.** Four points. *1. The phone could count a page the
visitor never saw: someone who went back, or left the app, while the page was still loading.*
True. Taken: the signal is sent only when the page arrives while its screen is in front and the
app is active; if the person comes back to it, the next reading sends it. *2. A host with new
terms still to accept was told to send the signal on her own page.* True (her number stayed
right: the signal's address hands the login itself to the counting, which drops a host's own
visit; that is read from the code, and the check script holds it only for a host whose terms
are in order). Taken: the page now compares the host with the
login itself, as the counting does, and the check script has the case. *3. Nothing proves that
the screen sends once per opening, since the server's mark hides a repeat.* True. Not taken as
asked: a test that draws the screen. The app has no such tests and no tool for them, and
building that for one line is more than this part needs. Instead the walk looks at the server's
own list of requests while Cory stays on Mia's page for two minutes: exactly one
`POST /api/app/hosts/<handle>/visit` must be there. *4. The check of what one visit from the
app writes could pass without the host's number going up.* True. Taken: it now looks at the
number itself.

**Checked by the coordinator** on the private database `influencer_app_p72_check` (app on port
3272): `visits-check`, `app-home-check` and `app-hosts-check` all passed before Astra's fixes,
and all three passed again after them. Astra's second round: ready to merge.

**The walk** (by the coordinator, counting switched on in the private database only).

- *The Android test phone, as the host* (a test host with the page `/h/walkhost`): her home
  screen showed the three lines under "Share your link", with 39 visits, and 40 after the
  customer's visit. She opened her own page and no signal was sent.
- *The iPhone simulator, as the customer:* he opened `/h/walkhost`. Over 75 seconds the server's
  list of requests showed one `POST` of the visit and two readings of the page: the page
  refreshed itself and sent no second signal. The day's number went from 0 to 1.
- *Shorter than the plan asked.* Each phone played one part only: the Android phone was not
  walked as the customer, and the iPhone not as the host. The customer stayed 75 seconds, not
  two minutes; that still took in one of the page's own readings every minute. Leaving the
  page and opening it again was not walked: the app then sends a new signal, and that a repeat
  from the same phone on the same day counts nothing is held by `visits-check`.

**The stand-in review** (in place of CodeRabbit, on pull request 194) found no problem in the
code and four small points. *1. This record was out of date about the check scripts and the
walk, and the walk was shorter than the plan's.* True. Taken: the three places are rewritten
with what was really run and what was left out. *2. The Privacy Policy says "your browser's
name", and the app uses the kind of phone and the app's version instead.* True. Taken as a
question for the lawyer (section 39, question 1); the policy's text is left alone. *3. Nothing
checks that a signal from a host with new terms still to accept counts nothing.* True, and not
taken: it is one more line in a script for a rare case, on code that the same script already
plays for a host whose terms are in order. The sentence about it above now says that it is
read from the code. *4. One check on the pull request had no result yet.* The coordinator's to
look at before merging.

## "Continue with Google" inside Instagram and TikTok (plan 73, 1 December 2026)

A link in an Instagram or TikTok bio opens in a browser built into that app, and Google refuses
a sign-in that comes from there ("Error 403: disallowed_useragent"). The sign-in page and the
sign-up page now read the browser's name on the server and, inside such a browser, show a note
where the Google button stood: "Google sign-in may not work inside Instagram.", then "use your
email below, or open this page in Safari or Chrome", a "Copy link" button (the address of the
page the person is on, with the page they were heading for) and a small "Try Google anyway".
The email form is untouched, and an ordinary browser sees no change.

**What was decided.** The founder asked for the fix "the best way" and nothing more. Every
choice is the builder's: the check runs on the server only; a list of nine apps by name
(Instagram, Threads, Messenger, Facebook, TikTok, Snapchat, LinkedIn, Pinterest, X) plus two
general marks (Android's `; wv)`, and an iPhone or iPad name without `Safari/`), the app's own
mark asked first; the note replaces the button; "Try Google anyway" so that a wrong answer
locks nobody out; no button that tries to open Safari or Chrome (not possible on an iPhone,
blocked by some apps on Android). Nothing for the lawyer: the browser's name is read for that
one page and not kept.

**Where.** `src/lib/in-app-browser.ts` (the rules and the note's words, with tests);
`src/app/login/page.tsx` and `src/app/signup/page.tsx` read the name and tell the form;
`GoogleNote` in `src/components/auth-forms.tsx`; `src/components/copy-link.tsx` takes other
words and, with no address given, copies the page's own. The Google button exists nowhere
else, and the phone apps have no Google sign-in.

**Astra's check of the plan, and what was taken.** *1. The hint "use Forgot password?" would
lose the booking,* because that path comes back without the page the person was heading for.
Taken: the note no longer names it. *2. The note was more certain than the check, and TikTok on
an iPhone can carry `Safari/`.* Taken: "may not work", the app's mark comes first, and that
name is a test.

**How it was checked.** `src/lib/in-app-browser.test.ts`: 19 built-in names and 10 ordinary
ones, the note's words, and that the forms and both pages use them. Two of the names are real
ones from the project's tests; the rest are written by the builder in the shape the apps send.
`scripts/google-in-app-check.ts` reads both pages from the running app under four browser
names, with Google's keys set and without; it writes nothing.

**Astra's check of the code, and what was taken.** *1. WeChat writes "MicroMessenger" and was
taken for Messenger.* Taken: "Messenger" must begin a word, so WeChat gets "inside this app".
*2. The check script's "no Forgot password?" line read the whole page and only for one
phrase.* Taken: it now reads the note alone, and the sign-in form must keep its own link.

**What cannot be tested automatically.** Real Instagram, TikTok, Facebook and Snapchat on a
real iPhone and a real Android phone: whether each still writes the mark the list expects,
whether "Copy link" is allowed inside it, what its menu item is really called, and whether
Google still refuses there. That needs the site on a public address (the tunnel try of plan
71, which waits for the founder).

## "Share your link" on the website (plan 74, 1 December 2026)

The website's "Copy your link" is now "Share your link", as in the phone apps. Where the host's
browser offers a share menu, a press opens it with her page's full address and nothing else.
Where it offers none, or sharing fails, the link is copied and "Link copied. Paste it in your
bio." stands beside the button for four seconds. Where copying is refused too, the full address
is written out to copy by hand, as before. Under the button, always, one small line: "For your
Instagram, TikTok or Linktree bio, copy your link and paste it there." The button stands in the
same two places as before, for the same hosts (page approved and not hidden): the home page's
"Hosting" strip and the hosting settings page. The phone apps did not change.

**What was decided.** The founder chose one "Share your link" button, share where the browser
can and copy where it cannot, nothing copied when the host closes the menu, the link written
out when copying is blocked, and one quiet tip line. The builder's choices: the button asks the
browser and does not guess "phone or computer"; only the address is shared; the tip's words,
and that it is always shown in both places (on a phone the share menu covers the page at the
tap, and shows Instagram's icon, which sends a message and fills no bio); four seconds; the
Google note's "Copy link" (plan 73) stays copy-only. Nothing for the lawyer: nothing new is
collected, and Connect does not learn whether or where she shared.

**Where.** `src/lib/share-link.ts` (the rule `shareOrCopy` and the words, with tests);
`ShareLink` beside the copy-only `CopyLink` in `src/components/copy-link.tsx`;
`src/app/page.tsx` and `src/app/host/page.tsx`. `scripts/journey-check.ts` and
`scripts/visits-check.ts` expect the new words.

**Astra's check of the plan, and what was taken.** *1. The plan named the wrong browsers
(Chrome on a Mac can share; a browser built into an Android app may not), and the check script
counted on this computer's Chrome having no share menu.* Taken: the plan speaks only of what
the browser offers, and the script switches sharing off in the page for the copy checks. *2.
"AbortError" means "the host closed the menu" and also "nowhere to share", and the page cannot
tell which.* Taken: quiet on that word, copy on every other error; both are tests.

**How it was checked.** `src/lib/share-link.test.ts` (10 tests): shared, closed, a press while
the menu is open, failed, no menu, copy refused, no clipboard at all, and that both pages use the button with the tip while
the Google note keeps its own. `npm run typecheck`, `npm run lint` and `npm test` pass.
`scripts/share-link-check.ts` (a hidden Chrome with stand-ins for the share menu and the
clipboard, on both pages, wide and phone-sized; a hidden page has no button; the Google note's
button only copies) was run against the app with Google's made-up keys on: 23 checks, "All
checks passed", and nothing left in the database. `journey-check` and `visits-check` were
edited and **not run**.

**Astra's check of the code, and what was taken.** *1. The Google check passed even with "Copy
link" gone,* because a missing button was read as "no Google keys". Taken: the script asks the
ordinary sign-up page for "Continue with Google" first, and then requires the note's button.
*2. The script emptied the whole table of sign-in and sign-up counters.* Taken: it no longer
touches them, and stops with a plain sentence when sign-up is refused (ten an hour from one
computer). Also fixed: its clean-up left the test host behind, because the settings page
writes a line of host settings for her (`host_settings`) that has to go before her account.
The two hosts left by the first two runs were removed by hand.

**What cannot be tested automatically.** A real share menu: on a real iPhone, on the Android
test phone, inside Instagram's and TikTok's own browsers, and on a computer whose browser
offers one. Also whether a browser still allows copying after a share that failed (if not, the
link is written out), and how often a device has nowhere to share to.

## A host's page on a phone (plan 75, part 1, 1 December 2026)

Most people meet Connect on a phone, from a link in a creator's profile, and the price and the
calendar were further down a host's page than the first screen. The page now runs in this
order, on the website and in the apps: the heading, a time she keeps for the person looking, the
price box with one button "See open times", "Follow", the about text, her accounts, (the
project box,) the membership boxes, "Available now", "Ask for a call", and "Report this page"
last. (The "business or private" line follows the about text, in the apps too.)

**What was decided.** The order and every choice are the builder's (plan 75, choices A to E);
the founder saw them in the plan. "See open times" leads to the member's calendar when the
membership box offers a length to choose, else to "Ask for a call" when that offers one, and is
left out when the host takes no calls right now. It goes by "is there a length to choose", not
by "are there times": the page loads the times of one length only. On the website a host with
six lengths or fewer gets a button per length, a plain link that shows its times at once; with
more it is a drop-down that sends itself when a length is picked. Either way the page is loaded
again, so the calendar opens on the first open day (plan 70, choice I). "Show times" is gone. The "Call now" form keeps its drop-down and its button.
"Report this page" stays one tap and is now shown only on a page that is open to everyone, as
in the apps: from a hidden page the report was refused. Each "@name" link to her accounts, the one in the heading too, is 44
pixels tall.

**Where.** `src/app/h/[handle]/page.tsx` (the order, `Lengths`, where the button leads);
`src/components/length-choice.tsx` (new: the drop-down that sends itself);
`src/lib/profiles/host-page-words.ts` (`SEE_TIMES`, and the number six as
`LENGTH_BUTTONS_MOST`); `src/components/warm-ui.css` and `warm-ui.ts` (the look of a length
button, `warm-length`). In the apps: `mobile/src/app/h/[handle].tsx` (the same order);
`mobile/src/lib/host-rules.ts` (`timesPlace`: where the button leads, with tests);
`mobile/src/ui/pieces.tsx` (`Page` takes `place`, how far down to go, and goes there each time
a new one is given; `Card` can say where it begins). What the server sends the apps did not
change, so an installed app keeps the old order until it is updated.

**Different from the plan.** The length buttons say "15 minutes, $20.00", the words the apps
and the old drop-down use, not "15 min, $20.00" as in the plan's drawing. The look of the
buttons needed a few lines in `warm-ui.css`, which the plan lists for part 3 only.

**How it was checked.** `scripts/phone-size-check.ts` (new): a hidden Chrome 375 pixels wide
opens five hosts' pages, as someone not signed in and as a customer who is a member of two of
them. It measures the order, presses "See open times" (which must bring "Ask for a call", or
the member's box, into view), presses a length button and picks from the drop-down (the times
must change with no second press), and looks for "Report this page" (last on a public page,
missing on a hidden one and for someone not signed in). It makes its people itself, asks Stripe
for nothing, and removes them. `scripts/app-hosts-check.ts` still passes. Whether the
price is inside the first screen is measured in part 3, once the top bar is one line.

**Astra round 1: taken 5, not taken 0** (the fifth in a smaller form). *1. A length button kept
the page as it was, so a drop-down could show one length over another length's times, and the
calendar kept its chosen day.* Taken: the buttons are plain links that load the page again.
*2. "See open times" lost its words under the pointer.* Taken: one style rule, for every link
that looks like the main button. *3. In the apps the "business or private" line stood in the
price box, above the button.* Taken: it follows the about text, as on the website. *4. The
account link in the heading was under 44 pixels.* Taken, and the check measures it. *5. The
check emptied every attempt counter in its database.* Taken in part: it now puts back only the
counter of sign-ups, before it signs up, and nothing at the end. Without that, the eleventh
run in an hour would be refused at the sign-up.

**What cannot be tested automatically.** That "See open times" lands on the calendar in the
apps, and how the new order reads on a real phone: the walk on the iPhone simulator and the
Android test phone.

## Open times: steady, grouped, one width (plan 75, part 2, 1 December 2026)

Three things about a host's open times, on the website and in the apps. The spacing itself did
not change (the founder's answer 1: one call length plus the break, so 9:00, 9:35, 10:10).

**The fault that is fixed.** For a host whose hours run through midnight, the times were counted
from the start of her "today". So at midnight in her time zone every later time moved by a few
minutes: Hana, open all day, had Thursday at 5:00, 5:35, 6:10 before midnight and at 5:40, 6:15,
6:50 after. Now hours that were already running when today began are counted from where they
really began (Friday 9:00, for hours from Friday morning to Sunday night); the rule finds that
by looking back over the fourteen days before today. Hours that never stop all week have no
beginning, so they are counted from one fixed moment (midnight on 1 January 2024 in her own time
zone). Hours that begin and end
on the same day give exactly the times they gave before.

Time off was the second half of it. A host's time off was forgotten the moment it ended, and
inside a long stretch that moved the later times once more. So the rule is now also handed her
latest time off that is already over, and keeps counting from its end. Only the rule for open
times sees that entry (`timeOffLastOver`); the list of time off a host looks at is as before.

**The headings and the width.** A day with more than eight times has them under "Morning"
(before noon), "Afternoon" (noon to 5 PM) and "Evening" (from 5 PM), by the visitor's own
clock; a part of the day with no times has no heading, and a day with eight or fewer has none
at all. Nothing is folded. All time buttons have one width: on the website they stand in
columns (three in a row on a phone 375 pixels wide); in the apps three in a row, and two when
the phone's letters are set large or the times say which clock they mean (the night the clocks
go back).

**What was decided.** All of it is the builder's (plan 75, choices F to I); the founder saw it
in the plan. On the day this goes live, the times of a host whose hours never stop move once,
by a few minutes, and then stay put; the same can happen once to a host in the middle of a long
stretch that day. Someone who has her page open at that moment and presses an old time is told
"That time is no longer open." and picks again. A request already sent, and a booked call, are
not touched: a time is checked against the rule only when it is asked for.

**Where.** `src/lib/booking/slots.ts` (`hoursAsStretches` looks back two weeks and names the fixed
moment; `memberStarts`, the times a member can book; `openStarts` steps over the times that are too early in one go, which gives the same
times); `src/lib/booking/bookings.ts` (`offerOf` reads the latest time off that is over,
`slotInput` hands it to the rule); `src/lib/home/month.ts` (`partOfDay`, `timesInParts`, and
the number eight as `TIMES_WITHOUT_HEADINGS`; the file still imports from its own folder only,
`./calendar` and `./rules`); `src/components/slot-picker.tsx`; `mobile/src/hosts/open-times.tsx`.
No database change.

**Different from the plan.** Nothing in what is built. One thing in how: the plan's drawing has
the heading beside its times; it stands above them, so three times still fit in a row on a
phone.

One line of `scripts/member-calls-check.ts` was changed, though the plan only says it must
still pass. Its check "the same time is still open one hour before the notice begins" took the
fourth general time and assumed nobody had booked it. For about half an hour each night (around
2:30 AM in New York) that is the very time the member booked a few lines above, because a paid
request needs 32 hours and a member only the host's 24. The check now takes the third time in
that case. The rule gives the same times for that host before and after this part.

**How it was checked.** Unit tests in `slots.test.ts`, with 30-minute calls and a 5-minute
break: a day has the same times asked just before and just after the host's midnight, for hours
that never stop and for hours from Friday morning to Sunday night; a shift from Monday 10 PM to
Tuesday 2 AM keeps its times after midnight and from one week to the next; Saturday's times are
the same before and after Friday's time off ends; hours from 9:00 to 17:00 give exactly the old
times whenever they are asked; no time touches another call or its break. (Run against the rule
as it was, the tests of the fault fail and the others pass.) Unit tests in `month.test.ts`:
11:45 AM is morning, noon is afternoon, 5 PM is evening, by the visitor's zone and not the
host's. `scripts/phone-size-check.ts`, extended: a day with seven times has no headings, the
same day with twelve has "Morning" and "Afternoon" and no "Evening", a day open all day has all
three with each time under the right one, and all time buttons are equally wide, three in a
row, with no words cut. `scripts/booking-check.ts`, `member-calls-check.ts`,
`kept-time-check.ts` and `suggestions-check.ts` still pass; so do the apps' tests and `npx expo
export`.

**Astra round 1: taken 2, not taken 0.** *1. A member could lose a time the public can still
book.* Taken, and a little further than asked. Where member-only hours run straight into
general hours (Friday 10 PM to midnight for members, the weekend for everyone), a member's
times were counted from Friday 10 PM and the public's from midnight, so the two lists never
met: a member could not spend membership time on Sunday 9:15, and every time of hers carried
the star "A time for members only". That was so before this part whenever it was asked before
the midnight, and for member-only hours right before general hours on one day; this part made
it so on every day. Now (`memberStarts` in `slots.ts`, used by the member's list, the
invitation's preview and the check when a member books) a member gets exactly the public's
times inside the general hours, and the other layout only adds the times the general hours
alone could not hold; those carry the star. Astra's own proposal, both lists together, would
have shown two sets of times five minutes apart, half of them wrongly starred. *2. The spring
clock change could still move times at midnight.* Taken: a host closed only on Sundays from 2
to 3 AM has no stop in the week that hour is skipped, and one week of looking back took her
hours for hours that never stop. The rule now looks back two weeks (the plan says one). Tests
for both are in `slots.test.ts`; the clock-change one fails on the rule as it was. Rerun after
the fixes: lint, typecheck, all unit tests, `booking-check`, `member-calls-check`,
`kept-time-check`, `suggestions-check` and `phone-size-check`.

**Review in CodeRabbit's place: taken 2, not taken 0** (CodeRabbit was rate-limited on pull
request 200; a fresh Fable review stood in and found no bug, only two optional points). *1.
Hours that never stop were counted from 1 January 1970 in world time, so in a time zone half an
hour off (Adelaide, India, Newfoundland) hour-long spacing gave 9:30 and 10:30.* Taken: they
are counted from midnight on 1 January 2024 in the host's own time zone, one line, with a test
for Adelaide. *2. A comment in `slot-picker.tsx` stood above the wrong line.* Taken. Rerun
after: lint, typecheck, all unit tests, `booking-check` and `phone-size-check`. For the phone
walk: a starred member time ("12:30 PM ★") on a phone 320 pixels wide is the tightest case; the
check measures unstarred times at 375 pixels.

**What cannot be tested automatically.** How the headings and the buttons look in the apps, on
the iPhone simulator and the Android test phone, also with the phone's letters set large.

## The website on a phone, and small words (plan 75, part 3, 2 December 2026)

On a phone the website's top bar took three lines for a signed-in person, "Past calls" was a
table wider than the screen, and several small links were hard to hit with a finger. Now:

- **The top bar is one line on a phone** (under 640 pixels wide). A signed-in person sees
  "Connect" and one button, "Menu" ("Menu (2)" with two unread messages). Pressing it shows the
  links one under the other ("Admin" too, for the founder), then the person's name and "Sign
  out". A visitor sees "Connect", "Sign in", "Create an account"; "Find a host" is left out
  there, because "Connect" leads to the search. The front page's own bar says "Create an
  account" in place of "Sign up" and fits one line too. On a computer nothing changed.
- **"Past calls" is a card per call on a phone**: when; who, and "you were the customer"; how
  it ended and its money; "Your rating: 5 stars" and the link. On a wider screen it is the
  table as before. The link "Results" is called "Details", there, on the home page and in the
  apps' home screen. "Rate", "Details" and the Following page's "Find a host" are 44 pixels
  tall.
- **"Charged $0.00" is gone.** A call's money line says "Refunded in full" when the card was
  really charged something and all of it was given back, and "Not charged" otherwise. It goes
  by every card payment of the call together: a call whose own payment was given back while
  time added during it was charged still says "Charged $13.33". The apps get the line from the
  server, so they changed with it.
- **Small words.** The search hint is "Name or @handle" on the search page and in the home
  page's welcome box (the visitor's front page keeps "Who would you like to talk to?"). On
  "Your account" the support address is a link that opens the email app, in the two sentences
  that name it.

**What was decided.** Every choice is the builder's (plan 75, choices J to M); the founder saw
them in the plan. Three more were made while building. (1) "Menu" is the browser's own fold
(`<details>`) with nothing inside it: the links stand after it in the bar, once, and the styles
show them in a row on a computer and, on a phone, only while the fold is open. So it opens with
scripts switched off, and no link is on the page twice. (2) A press on a link closes the menu;
without that, "Home" pressed on the home page left it open. (3) On a member's call, where a
card pays only for added time, the line ends "Card charge refunded in full" or "Not charged by
card" (it read "Charged $0.00 by card"); the plan named only the ordinary call. That wording is
in the lawyer's file, section 40.

**Where.** `src/components/site-page.tsx` (the bar), `src/components/menu-fold.tsx` (new: the
fold, and closing it on a press), `src/components/warm-ui.css` and `warm-ui.ts` (everything for
a phone is one block at the end of the stylesheet: the bar, the menu, and the cards of "Past
calls", `warm-calls`); `src/app/calls/page.tsx` (each cell says what it is, `data-cell`; the
words a card adds, "· you were the", "Your rating:", are written by the styles, so the page's
own words are those of the table); `src/components/call-row.tsx` and
`mobile/src/home/call-row.tsx` ("Details"); `src/lib/home/payment-line.ts` with a new
`payment-line.test.ts` (it now takes its money words from `./money` in its own folder, which
is what let it be tested without a database); `src/components/search-box.tsx` and
`src/app/page.tsx` (the hints, and the front page's bar); `src/app/following/page.tsx`;
`src/app/account/page.tsx` (`WithSupportLink`).

**Different from the plan.** `src/lib/account/account-words.ts` was not changed: the page puts
the link into the sentence it already reads from there, so the apps' words stay the same. A
card's third line says "Finished", the word the table always used, where the plan's drawing
says "Ended". The member's wording above is new.

**How it was checked.** `scripts/phone-size-check.ts`, extended (sections 9 to 13, after part 2's section 8): at 375
pixels the bar is one line for a visitor (on the front page and on a host's page) and for a
signed-in person; "Menu (1)" counts an unread notice, opens, shows the six links one under the
other with the name and "Sign out", closes on a second press, every link leads to its page with
the menu closed there, and it opens with scripts switched off too; "Past calls" is no wider
than the screen and has each call once, as a card of four lines with "Details" and "Rate" 44
pixels tall and the money lines "Charged $26.03", "Refunded in full" and "Not charged"; the
search hints are not cut; on a host's page the price and "See open times" end inside the first
667 pixels (at 433), for a visitor and signed in; at 1280 pixels the bar is one row with no
"Menu", and "Past calls" is a table whose cells say only their own words. Unit tests for the
money line. `scripts/journey-check.ts` and `scripts/accounts-check.ts` now look for "Create an
account" on the front page; `scripts/app-delete-check.ts` reads the account page's sentence
with the link in it. `home-check`, `app-home-check` and `app-calls-check` needed no change:
none of them looked for "Results" or "Charged $0.00".

All of it ran on the private database `influencer_app_p75`, with the website on port 3330.
Passed: `phone-size-check`, `home-check`, `journey-check`, `accounts-check`, `app-calls-check`,
`app-account-check`, `app-delete-check`. `app-home-check` on that database: 151 passed and 2
failed, both about suggested hosts ("a host with an open time is among them", and her
heading). Five old hosts of that database (`hana_host` and four left by a check run of 19
November, all approved, visible and with weekly hours) held the six places, so the script's
own host was not among them. On a fresh database it passes: see Astra's point 4 below. The four
phone-app checks ask for a database whose name ends in "_check"; on `influencer_app_p75` they
were run from throwaway copies that also accepted this one database, and `journey-check` and
`accounts-check` from copies with the port swapped. Every copy was deleted.

**Astra round 1: taken 2, not taken 2.** *1. On a phone the table's heading row is hidden from
screen readers too.* Not taken: once a row is drawn as a box, browsers no longer treat it as a
table, so hidden headings would be read once as loose words, not with each cell; each card
says its own words ("you were the customer", "Your rating:"). *2. `payment-line.ts` and its
test still import a type from outside `src/lib/home`.* Not taken: the apps read only
`calendar.ts`, `month.ts` and `rules.ts` of that folder; `gather.ts` and `list-calls.ts` beside
it import the database itself. This part made the file import less from outside, not more.
*3. The check of the sentence "To close your account…" compared it without its spaces, and
would have passed a plain address.* Taken: `app-delete-check` now reads the paragraph word for
word and asks for the address as an email link. *4. `app-home-check` had not passed.* Taken:
the unchanged script was run on a fresh database, `influencer_app_p75_check`, with a second
app on port 3331: all 160 checks passed. `app-delete-check` passed there too (210). The
database was dropped afterwards. (Next runs one dev server per folder, so the second app ran
from a copy of the code in a scratch folder, which was deleted.)

**CodeRabbit: taken 0, not taken 2** (pull request 201; two minor points, both about a
support address with an unusual sign in it). *1. `app-delete-check` should decode the page's
HTML before comparing the address (an address with "&").* Not taken. *2. The email link on
"Your account" should encode the address (an address with "?").* Not taken. The address is the
company's own, set once by the founder (`SUPPORT_EMAIL`), and an ordinary one has neither sign.
The link is written exactly as on the four other pages that have it (paused, a debt, a bank
dispute twice), which the plan asked for; changing one of five would only make them differ.

**What cannot be tested automatically.** Whether "Menu" is found by someone new, and how the
cards read on a real phone: the founder's eyes. In the apps only one word changed ("Details" on
the home screen); the walk on the two phones shows it.

## Hours for several days at once (plan 75, part 5a, 2 December 2026)

A host who is free Monday to Friday from 9 to 5 had to fill in "Add hours" five times, once
for each day. Now the form has a tick for each day, and the same hours are added on every
ticked day in one go. The form also moved: it stands above the list of her hours, on the
website and in the apps, so a new host meets it first.

**The rule.** It is all or nothing (choice R). Mia ticks Monday to Friday, 9:00 to 17:00, and
already has Wednesday 4 PM to 6 PM: nothing is saved for any day, and the sentence names the
day, "Those hours overlap hours you already have on Wednesday. Nothing was saved." When all
days fit, the sentence names them: "Those hours were added on Monday, Tuesday, Wednesday,
Thursday and Friday." For one day it is the sentence as before. Several days can be ticked only
when hours are added (choice Q); "Change these hours" stays one day at a time, because a change
can take time away from members and has its own careful step.

**What was built.** One new step in `src/lib/booking/calendar.ts` (`addWeeklyHoursOnDays`): it
holds the calendar's lock and adds every day inside one step of the database, so one refused
day undoes the others. It uses the very check a single day has always gone through. Adding
hours never makes a week shorter, so no member is looked at. The website's form
(`src/app/host/calendar/page.tsx`, `actions.ts`) sends every ticked day under the one name
"weekday"; the action reads them as a list, so one day sent the old way is simply a list of
one. The apps' step (`src/lib/app-door/calendar.ts`) takes `add.weekdays`, a list, and still
takes `add.weekday`, one day, which an app that is already installed sends. The app's screen
(`mobile/src/app/hosting/calendar.tsx`) shows a tick for each day with the day's full name, and
`mobile/src/lib/calendar-rules.ts` builds what is sent. The new sentences are in
`src/lib/booking/calendar-words.ts`. No change to the database.

**Small things that differ from before.** The sentence about overlapping hours now always names
the day and ends with "Nothing was saved.", also when one stretch is changed (it said "on that
day"). No day is ticked to start with (the drop-down started on Monday); pressing "Add hours"
with no day ticked answers "Choose a day of the week." On the website the days are written
short ("Mon", "Tue"), each read out by its full name; the apps write them in full, one under
the other.

**How it was checked.** Unit tests: the sentences word for word, that the website's form sends
a tick per day and the action reads a list (`calendar-words.test.ts`), and what the app sends
(`mobile/src/lib/calendar-rules.test.ts`). `scripts/app-calendar-check.ts`, extended: hours
added for five days are five stretches; if one day overlaps, nothing is saved and that day is
named; a day that is none among the days saves nothing either; no day ticked is refused;
"Members only" ticked for several days is refused for a host who may not keep such hours, as
for one day; a day sent twice is one stretch; one day sent the old way still works; and a
stretch cannot be changed onto several days. Its word-for-word sentence about overlapping
hours was brought up to date. `scripts/membership-journey-check.ts` still passes: it presses
the website's "Add hours" with one day sent the old way. The website's form with several days
ticked was tried once by hand through the running site (five days added; one overlapping day
refused with its name; no day ticked; two days for members only). Lint, typecheck, all unit
tests of the website and the apps, and `npx expo export` pass.

**Astra round 1: taken 2, not taken 0.** *1. In the app, a day could still be ticked while
"Add hours" was on its way, and was lost when the saved form was emptied.* Taken: the day ticks
and "Members only" in the add form do not answer while a step is on its way, like the time
fields beside them. *2. The check for an overlapping day never proved that an earlier day is
undone: of the days it sent, the overlapping one was looked at first.* Taken: it now sends
Monday (free) and Tuesday (overlaps), 9:30 PM to 10:30 PM; the refusal names Tuesday and
Monday is not saved. Rerun after: the apps' typecheck, lint, tests and `npx expo export`, and
`scripts/app-calendar-check.ts`.

**Review in CodeRabbit's place: taken 3, not taken 0** (CodeRabbit was rate-limited on pull
request 202; a fresh Fable review stood in and found nothing that blocks). *1. A space was lost
by accident in `calendar-words.ts` (`zoneWords =(`).* Taken. *2. The refusal for a day that
already has six separate stretches named no day and did not say that nothing was saved.*
Taken, for the reason the overlap sentence names its day: "That is a lot of separate hours for
Wednesday. Remove some first. Nothing was saved." *3. In the app, the ticks also ignored a
paused host, with nothing to show that they are off.* Taken: they stand still only while a
step is on its way, which was Astra's reason; for a paused host they tick as "Members only"
did before, and the button stays off. Rerun after: lint, typecheck and all unit tests of the
website, the apps' typecheck, lint, tests and `npx expo export`, and
`scripts/app-calendar-check.ts`.

**What cannot be tested automatically.** How the seven ticks look in the apps, on the iPhone
simulator and the Android test phone: five days added in one go, and the form standing above
the list.

## The home page's calendar (plan 75, part 4, 2 December 2026)

On a computer the home page's week was squeezed into a narrow column, a pressed call showed
its details out of sight, and someone with no calls got a tall empty grid with a key that said
"You host". Now:

- **The home page is wider on a computer**: up to 896 pixels (it was 672). Every section grows
  with it. At 1280 pixels a day's column is 108 pixels wide. On a phone nothing changed.
- **No hours for empty days.** When the days in view hold nothing the calendar shows (no call,
  no request to her, no request of her own, no time she keeps for someone, no dated note), the
  hours are not drawn: the month, the arrows, "Today", "Calendar" and "List", and one line, "No
  calls in these days." A week with only a kept time or only a note keeps its hours. The same
  on the website and in the apps. Who gets a calendar at all did not change.
  *(Replaced on 2 December 2026 by plan 76: empty days now get a short grid with a box in the
  middle. See the entry "An empty week still looks like a calendar".)*
- **The key names a kind of call only when one is in view**: "You host", "You booked" and
  "Finished" each appear only while such a call is in the days shown, as the three dashed and
  dotted kinds already did. Website and apps.
- **A pressed call's row is brought into view.** On the website a click on a call, on her own
  request or on a note scrolls the page just far enough for the row under the calendar to be
  in the window (gently; at once for someone who has asked their computer for less motion). A
  press that leads to another page (a request to her, a kept time) is left alone. In the apps
  a tap on a call or on her own request brings the page to its row.
- **The hint says "Choose a call to see it."** on the website. The apps keep "Tap a call to
  see it."
- **On Android the names under all five icons are shown**, not only under the open one. At the
  phone's largest text sizes they stay hidden as before, because they would be cut.

**What was decided.** Every choice is the builder's (plan 75, choices N to P); the founder saw
them in the plan. Two more were made while building. (1) The website's second hint, for
someone who has only a request of their own in view, says "Choose your request to see it."
(it read "Tap your request to see it."); the plan named only the first. (2) In the apps the
row is brought to the top of the screen, which is what the page's "go to this place" of part 1
does; the hours above it leave the screen. On the website the page moves only as far as
needed.

**Where.** `src/app/page.tsx` (the width); `src/components/calls-calendar.tsx` (the empty
state, the key, the scroll, the hints); `mobile/src/lib/home-rules.ts` (`calendarView` now
says whether the days in view are `empty`) with `home-rules.test.ts`;
`mobile/src/home/calendar.tsx` (the empty state, the key, and `onShow`, which tells the home
screen where the row is); `mobile/src/app/(tabs)/index.tsx` (hands that place to `Page`);
`mobile/src/app/(tabs)/_layout.tsx` (the names under the icons). Nothing in `src/lib` changed,
so nothing the server sends the apps changed. No database change, and nothing for the lawyer.

**Different from the plan.** Nothing was left out. The two choices above are the only
additions.

**How it was checked.** `scripts/home-browser-check.ts`, extended (sections 7 and 8, with a
second person signed up): at 1280 pixels each of the seven days is at least 100 pixels wide
(108); the hint says "Choose a call to see it." and the key names "You host" for a call she
hosts; in a window 700 pixels tall the row under the calendar starts below the window, and
after a click on a call it is inside it; a week that holds only a kept time keeps its hours
and its key says only "Kept for one person"; a week that holds only a dated note keeps its
hours, its key names no kind of call, and a click on the note brings its text into the
window; someone whose one call was ten days ago sees no hours and no key, the one line once,
"You host" nowhere on the page, the arrows and "Today" still there, the same line in the List
view, and "The week before" leads to the week of the call, where the hours are back and the
key says only "Finished"; at 390 pixels the same empty state, three days, nothing wider than
the screen. A unit test in the apps for `empty`: each of the five kinds alone keeps the hours,
and all of them on other days do not.

All of it ran on the private database `influencer_app_p75`, with the website on port 3330.
Passed: `home-browser-check` (33 checks), `home-check`, lint, the type check and the unit tests
of the website (1708) and of the apps (363), and `npx expo export` for both phones.
`app-home-check` (from a throwaway copy that also accepted this one database, deleted
afterwards): 151 passed and 2 failed, in two runs, and the two were different each time, all
four about suggested hosts (first run: "the second person has a line for that host" and "a
stranger's steps leave it exactly as it was"; second run: "a host with an open time is among
them" and her heading). That database holds 58 old approved, visible hosts with weekly hours,
so the script's own host is not always among the six drawn; part 3 met the same and passed on
a fresh database. This part changed nothing the server sends.

**Astra round 1: taken 3, not taken 1.** *1. In the apps, with a note open over the hours, a
tap on a call brought the page to where the row was before the note closed, so the row could
end above the screen.* Taken: with a note open, the page waits until the row has its new place
and goes there. *2. On the website the keyboard's place stays on the pressed call, so "Tab"
goes to the next call and not to the row's link.* Not taken: it was so before this part, and
moving the keyboard's place away would take someone who goes from call to call out of the
hours at every press; the List view has every row with its link in order. *3. With no hours
drawn there are no day names, so a press on an arrow inside one month changed nothing a person
could see.* Taken: over days that hold nothing the heading names the first and the last day
("Nov 29 – Dec 5, 2026"), on the website and in the apps; with hours it is the month as
before. `home-browser-check` asks for it (now 34 checks, all passed), and the apps' tests have
it (364 passed). *4. `app-home-check` had no passing run.* Taken: the unchanged script was run
on a fresh database, `influencer_app_p75_check`, with a second app on port 3331 started from a
copy of the code in a scratch folder: all 160 checks passed. The app was stopped, and the copy
and the database were removed. After the fixes lint, both type checks and the website's unit
tests (1709) passed again.

**Review in CodeRabbit's place: taken 5, not taken 0** (pull request 203; CodeRabbit was
rate-limited, so a fresh review by Fable 5.2 stood in; it found nothing that blocks the merge
and made five small points). *1. In the apps' rules the new `datesOf` stood between `monthsOf`
and its comment.* Taken: it stands below `monthsOf` now, each with its own comment. *2. A test
line looked for "20" in a heading whose year, 2026, always has it.* Taken: the year is taken
out before the first day is looked for. *3. `scripts/dated-notes-check.ts` drives the same
calendar and was not run.* Taken: run on the private database from a throwaway copy that also
accepted this one database (deleted afterwards): 56 passed, among them every line about the
calendar, and 1 failed, "the founder opens the call's results and the admin pages, and none
contains a word of a note", because the test admin's second login step is not set up for that
database. Setting it up writes the admin's secret into the shared accounts file, so it was
left; this part touches no admin page. *4. With all five names under the icons on Android,
"Messages" may be cut just under the text size from which the names are hidden (1.3).* Taken
as a point for the walk, below; the number is lowered only if a name is cut. *5. The heading's
dates were written out inside the website's markup.* Taken: they have a name, `dates`, beside
`months`. Afterwards lint, both type checks, the apps' tests (364), `npx expo export` and
`home-browser-check` (34) passed again.

**What cannot be tested automatically.** Whether the wider page looks stretched (plan 75, open
point 2), and everything in the apps but the rule for "empty": the empty home screen, the key,
the page going to a tapped call's row, and the names under all five icons on Android (also
with the phone's text size at 1.3, the largest at which they are shown: is "Messages" cut?). Those
are the walk on the two phones.

## Clearer names, jump links, telling people apart (plan 75, part 5b, 2 December 2026)

Three small things for hosts, from points 4.1, 4.2 and 4.4 of the walk. "Your calendar" meant
two different things: the calendar of calls on the home page, and the page where a host sets
her weekly hours. The Hosting page is long, and a host had to scroll to find a section. And
two customers with the same name looked the same in the list of "A time for one person".

**The rules.** The page of weekly hours is now called "Hours and time off" (choice S): its
title, every link and button that leads to it, and the sentences that send a host to it by
name ('Please look at "Hours and time off" again.', 'You can make it on "Hours and time
off".'). As a name, "Your calendar" now means only the calendar of calls on the home page.
Sentences that use the everyday word stay ("Set up your calendar: your time zone…", "your
calendar's time zone", "Your calendar settings were saved."). The home page's shortcut
"Settings" is "Hosting settings". The Hosting page has one row of links at its top, "On this
page:", that jump to its sections (choice T); it is not split into several pages. Beside every
name in "A time for one person" stands the day of the last call, in the host's calendar time
zone (choice U): "Sam Lee (last call Nov 30, 2026)".

**What was built.** The names: `src/lib/booking/calendar-words.ts` (the title, the "back" link
of the step for a cut, the two sentences), `src/lib/profiles/hosting-words.ts` (only the
checklist's link word), `src/app/host/page.tsx`, `src/app/host/calendar/page.tsx`,
`src/app/host/calendar/cut/page.tsx`, the shortcut line in `src/app/page.tsx`, and in the
apps `mobile/src/app/hosting/index.tsx` and `mobile/src/app/hosting/calendar.tsx`. The jump
links are in `src/app/host/page.tsx`, website only: a link for each section that is drawn (no
"Social accounts" and "Photo" before there is a profile, no "Project" while projects are off),
and three sections got a name to jump to ("Confirm who you are", "Your cancelling rule", "Who
can ask you for a call"). The date: `peopleToKeepFor` in `src/lib/booking/kept-times.ts` hands
on the start of the last call, which it had and dropped; `KEPT_WORDS.personLine` writes the
line, `dayInZone` in `src/lib/booking/calendar.ts` the day. The website's page writes it in the
drop-down; `src/lib/app-door/calendar.ts` sends the apps the finished words in the field that
held the bare name, so an app that is already installed shows them at once. Which person is
chosen is still the hidden key each line carries, never the words. No change to the database.

**Small things that differ from the plan.** The sentence "Please look at your calendar again."
is also written in three places the plan does not list (two refusals in
`src/lib/booking/calendar.ts`, one on the step for a cut); they were changed too, so the same
sentence does not read two ways. The Hosting page's link keeps a short hint, "Hours and time
off (and call lengths)": it was the only pointer to where call lengths are set. In the apps the
button is "Hours and time off" (it was "Your calendar: hours and time off").

**How it was checked.** Unit tests: the new names word for word, and that the old ones are
gone from the two pages (`calendar-words.test.ts`); the checklist's link word
(`hosting-words.test.ts`); the line with the date (`kept-words.test.ts`).
`scripts/kept-time-check.ts`, extended: two customers named "Sam Lee" are listed with
different last-call days, and a time kept for the one whose call is older reaches that one,
while the other is told and offered nothing. `scripts/app-calendar-check.ts` finds a person by
how their line begins, and checks the day beside the name in the host's zone.
`scripts/journey-check.ts` looks for the checklist's new link word.
`scripts/app-hosting-check.ts` and `scripts/home-check.ts` still pass. New:
`scripts/hosting-browser-check.ts`, a hidden Chrome: on a computer and on a phone there is one
jump link for each section drawn, in order, each high enough for a finger, and a press on each
lands on its section; the names on the Hosting page, the home page and the page itself; and
two customers with one name in the drop-down, each with their own day and their own key (the
browser is set to Tokyo, the host's calendar to New York, and the day follows the calendar). Lint,
typecheck, all unit tests of the website and the apps, and `npx expo export` pass.

**Astra round 1: taken 4 (one in part), not taken 2.** *1. A long name with its date made the
website's list of people wider than a phone's screen.* Taken: the list and its label are never
wider than the screen. The browser check now gives both customers a long name; before the fix
the page was 497 pixels wide on a screen of 390. *2. The apps' home calendar still read a kept
time out as "…Open your calendar."* Taken, now that Part 4 is merged: "Open Hours and time
off." (`mobile/src/home/calendar.tsx`). *3. No jump link to "Getting started" and to the box
for an agreement a host owes.* Taken in part. No links: both stand right under the row, and
the row is for what is further down. But the browser check now says so: any other section
without a link fails it. *4. `app-door/calendar.ts` imports `dayInZone` from outside its
folder.* Not taken: that file runs on the server only and already imports ten names from the
same file; the rule is for the files the phone reads, and `types.ts` still imports nothing.
*5. The check worked out the expected day with the page's own helper.* Taken: one customer's
call is at a fixed moment, 2:00 by the world clock on January 15, and the check looks for
"Jan 14, 2026" written out, the day in New York. *6. The browser check empties the attempt
limits.* Not taken: every check script that signs someone up does, they only run on a local
test database, and without it repeated runs are refused. Rerun after: lint, typecheck and all
unit tests of the website, the apps' typecheck, lint, tests and `npx expo export`, and
`scripts/hosting-browser-check.ts`.

**What cannot be tested automatically.** The new names in the apps, and the date beside a name
there, on the iPhone simulator and the Android test phone.

## The booking page, folded (plan 75, part 6, 2 December 2026)

From points 3.2 and 5.3 of the walk. Before the button "Continue to card details", a customer
read nine points (ten for someone who is a host too), then the consent paragraph. On a phone
the button was far below the screen's edge.

**What was decided.** That the points are folded is the founder's (answer 2 of plan 75, 1
December 2026: "Fold them now"). Which three stay in view, and every other detail, is the
builder's (choices V, W and X); the founder saw them in the plan.

**The rules.** Three points are in view; the others are under one line, "Full details", which
opens them in the same place, in the same words and the same order. Nobody has to open it
before pressing the button. The consent paragraph and its tick stay in full and in view. No
word of any point or of the consent paragraph changed, so the version kept with each tick is
the same as before. The three in view (choice V): for a paid request, "This is a request, not
a reservation", "Nothing is held or charged now" and the cancelling rule; for a free request,
"This is a request, not a reservation", by when the answer comes, and the cancelling rule; for
a paid time the host keeps for the person, "Your call is booked as soon as your card is
saved", "Nothing is held or charged now" and the cancelling rule. A free kept time has only
three points, so all are in view and there is no "Full details". The point for someone who is
a host too is always folded. The page on which a member books with membership time is not
folded (choice X): the first booking of a month takes the month's money at that moment. In the
apps the "Call now" summary on the same screen is not folded either.

**What was built.** One small rule, `pointsInView` in `src/lib/booking/book-words.ts`, beside
`bookPoints`: it names three places in that list. `bookPoints`, `cardTermsWords` and the
version are untouched. The website's page (`src/app/h/[handle]/book/page.tsx`) draws the three,
then the others inside the browser's own fold (`<details>`): they are on the page from the
start, and the fold opens with scripts switched off too. The apps are sent every point as
before and one new thing, `inView` (`src/lib/app-door/booking.ts`, `types.ts`); the screen
(`mobile/src/app/book/[handle].tsx`) draws the three and "Full details", which opens the rest
in place (`foldedPoints` in `mobile/src/lib/book-rules.ts`). An app that is already installed
does not know `inView` and goes on showing every point. No change to the database.
`docs/for-the-lawyer.md`, section 40, now says what was built: also the free call's three
points, the free kept time, and that Connect keeps no record of whether "Full details" was
opened.

**Small things that differ from the plan.** None in what a person sees. Two things the plan
does not speak of: while a request is on its way from the app, or when the app cannot tell
whether it arrived, the app shows what was sent with every point in view, as before (that
screen was left alone); and a new app that is not told which points are in view (a website
from before this change) shows every point, as it used to, so the order in which the website
and the apps go live does not matter.

**How it was checked.** A new unit test, `src/lib/booking/book-words.test.ts`: for a paid
request, a free one, a paid kept time and a free kept time, each also for a customer who is a
host too, three points are in view and they are the right three; every point of `bookPoints`
is there exactly once, in view or folded; both keep the list's order; and "Full details" is
missing only for a free kept time of someone who is not a host. The apps' tests
(`book-rules.test.ts`): each point is drawn once, a call right now is not folded, and a
summary that names a point twice, out of order, or one that is not there is refused.
`scripts/phone-size-check.ts`, extended (a hidden Chrome, 375 pixels wide): on the booking page
three points and "Full details" (44 pixels tall) are in view and the other six are on the page,
not in view; the consent paragraph and its empty tick are in view with nothing opened, word
for word; one press opens the rest without loading a page; every one of the nine points is
then there word for word, each once, the six in the order they had; the button stands higher
than with every point in view (1282 pixels from the top, 1778 before); a second press folds
them again; and the member's booking page has no fold. `scripts/app-booking-check.ts`, brought
up to date with the one new thing the apps are sent, and checking `inView` for a free call, a
paid call and a free kept time. `scripts/booking-check.ts` and `scripts/kept-time-check.ts`
still pass: a request is sent and the tick is recorded with the same version. All of it ran on
the private database `influencer_app_p75`, with the website on port 3330
(`app-booking-check` from a throwaway copy that also accepted this one database, deleted
afterwards). Lint, typecheck, all unit tests of the website and the apps, and `npx expo
export` pass.

**Astra round 1: taken 2, not taken 0.** Astra compared all eight cases with `main` and found
every point and the consent paragraph word for word the same. *1. Section 40 said the point
for a host is folded "in every case", though "Call now" shows every point.* Taken: one
sentence says where the fold applies and where it does not. *2. A new app against a website
that does not send `inView` could not open the booking summary.* Taken, the smallest way: when
it is missing, the app shows every point unfolded; one that is there and wrong is still
refused. Rerun after: the apps' typecheck, lint, tests and `npx expo export`.

**Review in CodeRabbit's place: taken 2, not taken 0.** CodeRabbit was rate-limited on pull
request 205, so a fresh review by Fable 5.2 stood in. It read the code, ran nothing, and
worked all eight cases through by hand. *1. Section 40 read as if all five points of a free
call were folded.* Taken: it now says three of the five are in view and two are under "Full
details". *2. In the apps "Full details" looked like a fourth point.* Taken: the words are
underlined, as on the website. Rerun after: the apps' typecheck, lint, tests and `npx expo
export`.

**What cannot be tested automatically.** In the apps, on the iPhone simulator and the Android
test phone: that "Full details" opens and closes, and that the button is reached with less
scrolling.

## A few hosts to look at (plan 75, part 7, 2 December 2026)

Someone who was not signed in saw a search box and nothing else: to look around, they had to
know a name already (points 3.7 and 5.7 of the walk). The founder decided on 1 December 2026
that such a visitor may see some hosts. Now up to six hosts stand under the search box, under
the heading "Hosts to explore": on the website's front page, and on the apps' Search screen
while nothing is typed. The search bar itself is unchanged.

**The rules.** Which hosts and how many are the builder's choices (Y and Z). A host can be in
the list only if the search can find her: her page is approved and not hidden, her account is
neither paused nor closed, and there is no block in either direction with the person looking.
That rule is now one piece of code that the search and the list both use, so the two can never
differ. On top of it she has weekly hours that are open to everyone (hours for members only do
not count), and if she charges she has getting paid set up. A signed-in person in the app is
never shown their own page. Hosts who are available right now come first; the other places
are filled by a draw that is the same all day and made anew the next day (the day of the
world clock). Ratings, followers and price play no part, and nothing about the visitor is
used. Nothing is stored: the list is worked out each time, so a host who is paused at noon is
gone at noon. When no host fits there is no heading and no empty box.

**What was built.** `src/lib/profiles/search.ts`: the rule for who can be found is taken out
into `canBeFound`; `hostsWhoFit` reads every host who fits, in one question; `hostsToExplore`
orders them and reads the cards of the six. "Available now" is asked the cheap way the
Following page uses: one read of who has it switched on at this moment, and the full rule of
the host's own page (`instantOffer`) only for those few, five at a time and only until six are
found. The draw and the order are plain logic in `src/lib/profiles/search-rules.ts`
(`dailyDraw`, `exploreOrder`; the number six is `SEARCH.explore`). The search's card moved
into `src/components/host-card.tsx`, with one switch, "short", which leaves out the languages,
the line of social accounts and the about text; the search page draws the full card exactly
as before, and `src/app/page.tsx` draws the short ones, two across on a computer and one under
the other on a phone. For the apps, the answer to a search with nothing typed carries a new
part, `explore` (`src/lib/app-door/host-page.ts`, `types.ts`, `src/app/api/app/search/route.ts`),
whose "Available now" follows the apps' own switch. `mobile/src/hosts/search.tsx` asks for it
each time the Search screen comes in front, shows the cards while the box is empty, takes them
away at the first letter and brings them back when the box is emptied. No change to the
database.

**Small things worth knowing.** An answer to a typed search, one letter included, has no
`explore` part at all: it is exactly what it was. An app that is already installed never asks
without typed text, so it stays as it is. The words "Available now" on an app's card are sent
by the server, like the heading. If the app cannot read the list, it shows none, so an old
"Available now" is never left standing. The question for the lawyer (must the terms
describe this order?) was already in `docs/for-the-lawyer.md`, section 7; it now says "built".

**How it was checked.** A unit test for the draw (`search-rules.test.ts`): the same day gives
the same order whatever order the hosts came in, available hosts stand first, never more than
six. The apps' check of the answer takes the new part, missing, empty or full, and refuses a
broken one (`mobile/src/lib/host-rules.test.ts`). New: `scripts/look-around-check.ts`. A host
whose page is hidden, waiting, declined or suspended, whose account is paused or closed, who
has no weekly hours or only hours for members, or who charges without getting paid set up, is
never in the list; a paused host is gone from the list and from the front page at once and is
back when the pause is lifted; a host who stands behind the first six of the day's draw moves to
the front when she switches "Available now" on; with the apps' switch off nobody is marked; never more than six; the
front page draws exactly the hosts the reader gives, as short cards under the search box; a
signed-in host is not shown her own page, the host she blocked or the host who blocked her.
`scripts/phone-size-check.ts`, extended, in a hidden Chrome: the search box is still the first
thing on the front page and on the first screen, the cards stand under it and its hint, one
under the other on a phone and two across on a computer, and a press on a card leads to that
host's page. `scripts/app-hosts-check.ts`, extended: the list is there while nothing is typed,
as short cards with no account id; one letter still answers "too little"; a typed search
answers exactly the parts it did before; a blocked pair and one's own page are left out; with
the apps' switch off no card says "available now". `scripts/home-check.ts` still passes: it
reads the search page's cards. Lint, typecheck, all unit tests of the website and the apps,
and `npx expo export` pass.

**Astra round 1: taken 6, not taken 1.** *1. In the app, someone signed in who still has new
terms to accept was treated as a guest, so the list could show them a host with a block in
either direction, or their own page.* Taken: the list goes by whoever the gate knows, "18 and
terms" done or not. A typed search keeps its old rule. `app-hosts-check.ts` now tries exactly
this. *2. The app could show an old list again (after the box was emptied, after coming back
from the background, or for a moment after coming back to the screen), with a host who had
been hidden, paused or blocked since.* Taken: the list is dropped at the first letter, when
another screen comes in front and when the app goes to the background, and read anew each
time the empty Search screen is in front. No timer. *3. Every visit reads every host who fits
and sorts them, to show six.* Not taken: it is one small read of ids, and Connect will have
few hosts for a long time; doing the draw inside the database would rewrite the part that was
just tested and drop the unit test the plan asks for. Worth doing once there are thousands of
hosts. *4. The front page said "Available now" while the founder has stopped new requests.*
Taken: nobody is put forward as available then, as in the apps. `look-around-check.ts` tries
it and puts the switch back. *5. A long account name ran out of its card on the front page.*
Taken: it breaks onto a second line. `phone-size-check.ts` has a host with a 30-letter name,
and fails without the fix. *6. A screen reader read only the name of a short card in the
app.* Taken: it reads the rating and the price too. *7. The check of the apps' switch
compared with a list read earlier.* Taken: it compares with the day's draw, worked out at that
moment. `scripts/phone-size-check.ts` was merged by hand with part 6's: the booking page is
its section 13, "Hosts to explore" its section 15. Rerun after: lint, typecheck and all unit
tests of the website, the apps' typecheck, lint, tests and `npx expo export`,
`scripts/look-around-check.ts`, `scripts/phone-size-check.ts` and `scripts/app-hosts-check.ts`.

**Review in CodeRabbit's place: taken 2, not taken 1** (CodeRabbit was rate-limited on pull
request 206; a fresh Fable review stood in, read the code only, and found that no hidden,
paused, unapproved, closed or blocked host can appear). *1. In `app-door/types.ts` the
comment of `AppSearch` had ended up above the new `AppExploreHost`.* Taken: it stands over
`AppSearch` again. *2. A comment in `look-around-check.ts` said the list ends at the line
"Every host's ID is checked…", while the code cuts at the end of the section.* Taken: the
comment says what the code does. *3. Optional: if reading the list fails, a visitor gets the
error page and not the search box.* Not taken, as the review itself advised: the search needs
the same database, and hiding the error would hide a real fault. Only comments changed. Rerun
after: lint and typecheck of the website, and the apps' typecheck.

**One check that could not be run.** "With no host that fits, the front page has no heading
and no empty box" needs a database in which no host fits. The private test database already
held 58 such hosts, and a check script only touches hosts it made. `look-around-check.ts` runs
that check when the database allows it and says "not checked here" otherwise. The page's code
draws the section only when the list is not empty.

**What cannot be tested automatically.** Whether six hosts make the front page look alive or
thin, which needs the founder's eyes; and the cards on the apps' Search screen, on the iPhone
simulator and the Android test phone: there while the box is empty, gone at the first letter,
back when it is emptied.

## No time zone question at sign-up (2 December 2026)

**What the founder asked.** "Instead of asking for the time zone during sign up, why not just
use the autodetect one? and the user can change the time zone later in settings. to make sign
up process as easy as possible." For the website and the phone apps.

**What was built.** The last step of signing up no longer shows a time zone. On the website the
list is gone from "One last step"; on the phone the "Your time zone" card is gone, and the
button waits only for the "18 or older" tick. The browser, or the phone, sends its own time
zone along without showing it. The tick, the sentence beside the button and its links are
exactly as they were. The time zone can still be changed on the website's "Your account" page
and on the apps' Account screen, and a host's calendar keeps its own list.

**The rule on the server** (`zoneAtSignUp` in `src/lib/time-zones.ts`, used where the step is
written, `src/legal/accept.ts`). A time zone the person has saved already stays. This also
covers someone who comes back to accept new terms: until now that form wrote their zone again.
Otherwise the zone that was sent is saved if it is on our list. Otherwise none is saved, and
emails use New York time, as they already do for anyone without a zone. Sign-up is never
refused over the time zone, so the sentence "Please choose your time zone from the list." is
gone from this step (the account page keeps its own).

**Older copies of the app** still show their list and send the chosen zone. They keep working:
the server still sends them the list, and saves their choice for someone who has no zone yet.
One difference: someone with an older copy who comes back to accept new terms and picks
another zone on that screen keeps the zone they had. They can change it under Account.

**Checked automatically.** A unit test of the rule (`src/lib/time-zones.test.ts`): the sent
zone for someone with none, the saved zone whatever is sent, none when the sent one is empty
or no zone. The apps' test of the helper that picked the first zone to offer went with the
helper. Lint, typecheck and all unit tests of the website and the apps, and `npx expo export`,
pass. Two check scripts were changed to fit and NOT run here (they need the shared test
database): `scripts/app-door-check.ts` no longer expects a refusal for a bad zone; it expects
the step to be done with no zone saved, and the saved zone to stay when new terms are accepted
from a phone in another zone. `scripts/agreements-check.ts` got the same two checks.

**What is not covered by automatic checks.** That a real browser fills in the hidden field
before the button is pressed (someone who presses within the first instant, or has scripts
switched off, gets no zone saved and New York time in emails until they choose one). That the
phone's own name for its zone is one the server accepts, on a real iPhone and a real Android
phone. And how the two shorter screens look.

**Astra round 1: taken 1, not taken 0.** *1. If the browser's own time zone lookup fails with
an error, the welcome form breaks as it loads and cannot be sent, also for someone who has a
saved zone and only came to accept new terms.* Taken: the hidden field catches the error and
sends nothing, as the phone app's helper already does. Rerun after: lint, typecheck and the
unit tests of the website.

**Review in CodeRabbit's place: taken 2, not taken 0** (CodeRabbit declined pull request 208;
a fresh Fable review stood in, read the code only, and found nothing wrong). *1. The app still
refused the server's answer for this step unless it carried the saved time zone and the list
of zones, which the screen no longer reads. If the server ever stops sending them, the step
would say "cannot reach Connect".* Taken: the app no longer asks for the two. *2. A comment
and a test title said "every part the screen reads", which was no longer true.* Taken: true
again with point 1. Rerun after: the apps' typecheck, lint and tests.

## A calmer, more familiar look (2 December 2026)

**What the founder asked.** "the user interface, I think it can be better in terms of how it
looks. People are more used to Instagram so maybe we make the text, color, font more like
Instagram". For the website and the phone apps.

**What Fable and Astra advised.** Borrow Instagram's habits, not its look: the device's own
font, calmer text sizes, one button that stands out, and the person first on her page. Never
its brand: no logo, no rainbow, no Instagram blue, no Instagram font. The founder accepted
this and said "Yes, keep cream": the cream page, the white cards, the near-black words,
Connect's name and its orange all stay.

**What was built.**

1. *The font.* The website no longer loads a font of its own (Plus Jakarta Sans). Every page
   is in the device's own font, the one people read all day in their other apps; the list is
   in `src/app/globals.css`. The phone apps already did this.
2. *Calmer text.* A page's title, and a host's name on her page, were 30 points and extra
   bold. They are 26 and plain bold, on the website (`warm-ui.css`) and in the apps (`type`
   in `mobile/src/ui/theme.ts`, and the screens that draw their own title). On the website's
   host page and the page where a call is asked for or booked, ordinary sentences are 16
   (they were 14) and captions stay 14, as the apps already had it.
3. *One button stands out.* "Follow" and "Sign in to follow" are a quiet outline with nothing
   inside, as wide as their words, and never turn orange: on the website wherever the Follow
   button stands (a host's page, and the page after a call), and on the apps' host screen,
   where it was a filled button as wide as the screen. "See open times" is the one filled
   orange button at the top of a host's page.
4. *The host first.* Her photo on her page is 80 across (it was 64), on the website and in
   the apps. On a phone the website's host page starts 16 higher and the price box sits 8
   closer under her photo; from 640 pixels wide the page is as it was. In the apps the price
   card has less room around its lines and the cancelling rule sits right under the price.

**Left as it was, on purpose.** The front page's big sentence "Go from following to talking."
and the name "Connect" in the top bar stay extra bold. The countdown card keeps its big
numbers. Other pages of the website keep their 14-point sentences: only the two pages a
visitor walks through were changed. Links on the website stay near-black and underlined;
in the apps they are orange, as before. Outlined buttons other than "Follow" still turn
light orange under a mouse pointer. Dark mode in the apps uses the same colours as before.
In the apps, "Follow" on the screen after a call stays the ordinary plain button: it stands
inside a white card beside another plain button, and is not next to the page's main button.

**Checked automatically.** Lint, typecheck and the unit tests of the website and of the apps.
No check script compares a line that was changed, and none was run in the building step.
`scripts/phone-size-check.ts` measures exactly these two pages at a phone's width (the price
box inside the first 667 pixels, links 44 tall, the top bar on one line); it is for the
coordinator to run before merging. The three folders the phone's bundler reads were not
touched.

**What automatic checks cannot see.** How any of this looks, which nothing here has looked
at: the device's font on an iPhone, an Android phone, a Mac and a Windows computer (each has
its own, and "Connect" in extra bold may come out a little different on each); whether a
title of 26 and sentences of 16 feel right; whether the outlined "Follow" is still easy to
find and to press; whether the bigger photo, the price and "See open times" are together on
the first screen of a small phone, on the website and in both apps, in light and in dark;
and whether a long host name still breaks well beside the bigger photo.

**Astra round 1: taken 3, not taken 1.** *1. On the website, "Sign in to follow" could be
less than 44 tall: a link is not a box by itself, so the least height did not hold for it.*
Taken: the link is now a box, and at least 44 tall. *2. The outline of the website's "Follow"
was too faint: about 2.5 to 1 against the page, and with nothing inside the button the line
is all that shows it is a button.* Taken: the line is now the apps' own darker grey
(#8f8883), a little over 3 to 1 against the cream page, a white card and the grey it turns
under a pointer. *3. In the apps, a host's name that is a link to her account became less
tall to press, because the title's line went from 36 to 32.* Taken: the link is now at least
44 tall, like the links to her other accounts. *4. Someone the host keeps a time for still
sees filled orange "Book" buttons above "See open times"; make them outlined while the
calendar button is there.* Not taken: for that one person, booking the time she keeps for
them is the main thing to do on the page, which is what the orange is for; the founder's
wish was about "Follow". It would also add a rule of its own for a rare case. Rerun after
points 2 and 3: lint, typecheck and the unit tests of the website and of the apps. Rerun
after point 1, which was handed over later: the website's lint and typecheck (no unit test
reads that button).

**Review in CodeRabbit's place: taken 4, not taken 1** (CodeRabbit did not answer pull
request 211; a fresh Fable review stood in, read the code only, and found nothing that blocks
the merge). *1. In the apps, "Follow" on the screen after a call is still the plain button,
while the website's page after a call got the quiet outline.* Not taken as a change, written
down instead under "Left as it was": there the button is inside a white card, so it already
looks like an outline, and it stands beside another plain button that would then look
different from it; the founder's wish was the host's page. *2. The record said no check
script compares a changed line, which is true, but `scripts/phone-size-check.ts` measures
these two pages and nobody had run it.* Taken: the record now says so, and that the
coordinator runs it before merging. *3. On the booking page the box to tick sat about 2
pixels too high beside the bigger words.* Taken: it is a little lower. *4. A leftover
wrapper in the front page's class name from removing the font.* Taken. *5. A comment in the
apps' theme called 16 "the website's own", though most website pages keep 14.* Taken: the
words are gone. Rerun after: lint and typecheck of the website; typecheck, lint and tests of
the apps.

## The calendar's hours in a window (plan 75, part 8, 2 December 2026)

A follow-up the founder asked for after looking at the home page's calendar on the website:
it was so long that they had to scroll the page, and they asked what the red line was. Every
hour is 60 pixels tall and the calendar grows to hold every call of the week, so one call at
night made it up to 24 hours tall, about two laptop screens. The founder decided: "Yes build
it. we can remove the red line for now." (The word "Check" on the blocks is only the test
customers' first name; nothing changed there.)

- **The hours stand in a window** on the website: 480 pixels tall, which is eight hours. It
  scrolls inside itself; the day names and the thin row of notes stay above it.
- **Where it opens.** While today is in view, one hour before now. In other weeks at the first
  call, or at the earliest thing drawn when there is no call.
- **A pressed call** that is partly or wholly outside the window is brought into it; then its
  row under the calendar is brought into view, as in part 4.
- **The red line for "now" is gone**, on the website and in the apps (plan 43, decision 11,
  is no longer drawn). No "Now" label replaces it.
- **A block's words are at the top of the block** on the website, not in its middle.
- **A call that began the day before says when it began** ("11:30 Ben"), not "… Ben". Website
  and apps.

The List view, the empty week (plan 76 will change it) and everything else are as they were.
The apps do not have the window: that waits for a try on a real phone.

**What was decided.** The six points are the founder's. Four smaller ones are the builder's.
(1) "The first call" of a week is the earliest by the clock, so the calls later in the day
are in sight under it. (2) The window opens once for the days in view: the page's own reading
of the server never moves what she scrolled to, and neither does "Today" pressed in this
week; another week, or coming back from the List view, opens it anew. (3) 4 pixels of room
inside the window's edges, so the frame around a pressed block is not cut. (4) The website
has the window at phone width too.

**Where.** `src/components/calls-calendar.tsx` (the window, `HoursWindow`; where it opens;
`intoWindow` for a pressed block; no line; the words; the start time);
`mobile/src/home/calendar.tsx` (no line, the start time); `mobile/src/lib/home-rules.ts`
(`calendarView` no longer returns `nowMinute`, which only the line used) with its test taken
out of `home-rules.test.ts`; `plans/75-easier-to-use.md` (a "Part 8" section).
`src/lib/home/calendar.ts` did not change, and nothing else in `src/lib`: nothing the server
sends the apps changed. No database change, and nothing for the lawyer.

**Different from the plan.** Nothing was left out. The day names and the hours are two boxes
that keep the same room for a scroll bar (`scrollbar-gutter`), so each name stands over its
day. A Safari older than 18.2 that always shows scroll bars does not know that rule: there
the names can stand a few pixels beside their days.

**How it was checked.** `scripts/home-browser-check.ts`, extended (a new section 8, eleven
checks): the window is 480 pixels tall with taller hours inside; in this week it opens an
hour before now; it scrolls from the first hour drawn to the last while the day names stay
where they are, outside it, each exactly over its day (0 pixels off); nothing red is drawn in
today's week; in a week with calls at 1:00 PM and 10:00 PM the hours are 9 AM to 11 PM and
the window opens with the 1:00 PM call at its upper edge; that call's words begin at the top
of its block; the 10:00 PM call is outside the window and, pressed, is brought into it, with
its row in sight; her own request's words are at the top too; a call from 11:30 PM to
12:30 AM says "11:30 Ben" in the part after midnight, at 390 pixels and in the week view.

All of it ran on the private database `influencer_app_p75`, with the website on port 3330.
Passed: `home-browser-check` (45 checks), `home-check`, lint, the type check and the unit
tests of the website (1746) and of the apps (367), the apps' type check, and
`npx expo export` for both phones. Not run: `app-home-check` (nothing the server sends
changed) and `dated-notes-check` (its notes row is pressed in section 7 of
`home-browser-check`).

**Astra round 1: taken 4, not taken 1.** *1. With a call from 11:30 PM past midnight and a
call at 1 PM the next day, the window opened at 12:00 AM: the part after midnight counted as
the first call.* Taken: a call's start is what counts; the part after midnight counts only
when no call starts in the days in view. *2. When the page's own refresh brings something
earlier than the first hour drawn, hours are added on top and the window showed another
hour.* Taken: the window moves by as much, so the hour she is looking at stays. *3. A finished
call with earnings shows the amount and the name, no start time, also when it crosses
midnight.* Not taken: such a block never showed a time or "…" on any day (plan 43), and a
time only on calls across midnight is a new rule nobody asked for. *4. Late on a Saturday the
check's own calls are all in a later week, this week is empty, and the check stopped.* Taken:
the check writes a note for today first, so this week always has its hours. *5. The check of
her own request's words used a request "150 minutes from now", whose block is cut short just
before midnight.* Taken: it uses a request at 3:00 PM on a fixed day. Two checks were added
(the 1 PM call after a call across midnight; 9 AM stays at the window's edge when a 7 AM call
comes in). Rerun after: `home-browser-check` twice (47 checks, all passed), lint, the type
check and the website's unit tests. The apps were not touched in this round.

**CodeRabbit: taken 1, not taken 0** (pull request 210; one line comment, nothing else in the
review's body). *When a refresh takes the earliest thing away, hours come off the top; the
browser has by then pulled the window back to what still fits, and the window, counting on
from that number, could jump to the top.* Taken: the window remembers how far she had
scrolled and counts from that. `home-browser-check` has it (she is at the last hour drawn,
the 7 AM call goes, the last hour is still in sight); without the fix that check fails. Rerun
after: `home-browser-check` (48 checks, all passed), lint, the type check and the website's
unit tests.

**What cannot be tested automatically.** Whether eight hours is the right height and whether
scrolling inside the calendar feels right, which needs the founder's eyes in a browser; and
in the apps, on the two phones, that the red line is gone and that a call across midnight
says when it began.

## An empty week still looks like a calendar (plan 76, 2 December 2026)

Cory, a customer with nothing booked this week, saw only the dates, the arrows, "Calendar |
List" and the line "No calls in these days." It did not look like a calendar. Now days that
hold nothing are a short calendar: the day names across, the hours from 9 AM to 5 PM down,
today's column lightly shaded, and in the middle a small box, "Nothing booked this week", with
one button. Cory's button is "Find a host". Maya, a host, gets "Share your link" there, the
same control as at the top of the home page. On the website and in the phone apps (seven days
in a wide window, three in a narrow one and in the apps). A week that holds anything looks
exactly as before, and someone who has never had anything on the calendar still gets no
calendar at all. **This replaces plan 75's choice O** ("when the days in view hold nothing,
the hour grid is not drawn"); the rest of plan 75, part 4 stays. Nothing changed in the
database or in what the server sends.

**What was decided.** The founder decided on 2 December 2026: a short grid with daytime hours
and today's column shaded; the box with the words "Nothing booked this week" and one button;
"Find a host" for a customer and "Share your link" for a host; three days on a phone-sized
window and in the apps; nothing changes for days that hold anything; no calendar for someone
who never had anything on it. Fable's choices (plan 76, A to I): the short grid is 9 AM to 5
PM in rows of 40 pixels, 320 pixels high (the usual grid is at least 540); no red "now" line
in it; "empty" means what it meant before (a week with only a note or only a kept time keeps
the full grid); the same words with three days and for a past or coming week; a host is
whoever has "Share your link" at the top of the home page (page approved and not hidden), and
someone who is host and customer gets that one button; "Find a host" opens the search page
(in the apps the Search place); the List view of empty days keeps the line "No calls in these
days."; the heading over empty days still names the first and the last day; the box holds
only the words and the button, and "Link copied. Paste it in your bio." appears in it after a
copy. One more while building: in the apps the box's words grow with the phone's text size
only up to one and a half times, so that the box stays inside the short grid.

**How it was built.** The short grid's numbers and the box's words are in
`src/lib/home/calendar.ts` (`EMPTY_GRID`), which the website and the apps share; nothing new
is imported there. `src/components/calls-calendar.tsx` draws the short grid with the same
code as the full one (other hours, lower rows, a tint on today's column, the box laid over
the hours) and takes one new input, `shareAddress`, which `src/app/page.tsx` hands it for the
same hosts as the button at the top. `mobile/src/home/calendar.tsx` does the same with
`shareUrl`, which the home screen hands it from what the server already sends; today's column
has the theme's `notice` colour, which has a dark form. The app's rule (`calendarView`) and
its tests did not change: the screen picks the short grid when the rule says "empty".

**Put together with plan 75, part 8,** which was merged first: weeks that hold something have
their hours in the window that scrolls, exactly as part 8 built it. The short grid is all in
sight, so it stands in a plain box of its own with no window and nothing to scroll, under the
same day names. The red "now" line is gone everywhere with part 8, so choice B no longer
needs anything of its own. In `scripts/home-browser-check.ts` part 8's checks are section 8
and this plan's are section 9.

**How it was checked.** `src/lib/home/calendar.test.ts`: the short grid's numbers and the
box's words. `mobile/src/lib/home-rules.test.ts` passes unchanged. Typecheck and lint of the
website and of the apps, and all unit tests of both, pass. `scripts/home-browser-check.ts`,
section 9, was rewritten for a hidden Chrome: for someone whose calls are all over, this week
is one grid with seven day names and the hours 9 to 17 in 320 pixels, all in sight (no window
that scrolls), today's column shaded and no other, no key and no block, the box says "Nothing booked this week" and
its "Find a host" leads to `/search`, and "No calls in these days." is nowhere; the next week
is the same with no shaded column and other days in the heading; the List view still says the
one line, with no grid and no box; "The week before" leads to his call, with the full grid
(the hours 9 to 18 or more, in their window) and no box; phone-sized there are three days and the same words,
and neither the grid nor the box is wider than the screen; and the script's host, in a week
far ahead that holds nothing, has "Share your link" in the box and no "Find a host", and a
press copies her page's full address. The scripts that should pass unchanged are run once to
prove it: `share-link-check`, `journey-check`, `visits-check`, `home-check` and
`app-home-check`.

**Astra round 1: taken 1.** *1. The check of the copied address accepted any site's name in
front of her page's path, so a wrong address could have passed.* Taken, in the simplest form:
the script first presses the button at the top of the same page, whose exact address
`share-link-check` proves, and the box's button must copy the very same. Only the check script
changed.

**What cannot be tested automatically.** The look in the phone apps: a customer and a host in
empty days, in light and dark, and a tap on each button, on the iPhone simulator and the
Android test phone.

## A hidden member records each person's connection (plan 77, part 1a, 3 December 2026)

Tom is a host and Maria is a customer. Until now the only record of how good their connection
was during a call came from their own phones and browsers, and a phone can be made to say
anything. Now a small program of Connect's own can join each call as a **hidden member**. The
video service (LiveKit) then tells that program, every few seconds, how good Tom's connection
is and how good Maria's is: excellent, good, poor or lost. The program passes each grade to the
app, and the app saves it with the call. Tom and Maria do not see the hidden member, and it is
set up so that no sound and no picture of their call is sent to it.

**Nothing changes for anyone yet.** The switch is born "off": the hidden member joins no call
and the app is as it was. The founder can set it to "Record only" at `/admin/connection`; then
grades are saved and shown to the founder on that page, and nothing else happens. No refund is
decided by them: that is part 2, which is not built. The founder's page says to keep the switch
off for real calls until the new Privacy Policy and Terms of Service are in force
(`docs/for-the-lawyer.md`, section 42).

**What was decided.** The founder's decisions are in plan 77 (decisions 1 to 15); the two newest
are of 3 December 2026: the switch has three positions (off, record only, on), and one quiet
line before a call says that the connection is measured. Fable's choices while building:
- Part 1 is two pull requests. This one (1a) is the record. The line before a call (1b) comes
  next, shown only while the switch is not "off". The record on a refund request itself comes
  with part 2, where it is used; until then the founder sees the latest 20 recorded calls on
  the new page.
- The numbers of the program: it asks the app every 5 seconds; repeats each grade every 30
  seconds; gives a sign-up up when anything still arrives 10 seconds after it; leaves a room
  where nobody real has been for 20 seconds; stays away from a call for 20 seconds after its
  connection ended; leaves every room when the app has not answered for a minute.
- The numbers of the app: the entry pass lives 30 seconds, and none is handed out in the last
  30 seconds before a room closes; the program's secret must be 32 characters or more; at most
  500 lines in one batch and 20,000 for one call; grades are removed 60 days after the call,
  like the phones' own notes.
- The table of grades holds "host" or "customer" beside each line and no account, so closing
  an account needs no new step.
- When the program gives up a sign-up, every admin gets one email about that call and person.

**How it was built.**
- *The program* is `quality-member/main.go`, in Go, with `quality-member/README.md` beside it.
  It knows two things: the app's address and one secret. It holds no key of the video service
  and no database password.
- *The app's two private addresses* are `/api/quality-member/calls` ("which calls should I be
  in?") and `/api/quality-member/grades` ("this call, this person, this grade, this time").
  Only the program's secret (`QUALITY_MEMBER_SECRET`) opens them; everyone else gets "not found".
- *Which calls are named* is in `src/lib/quality-member/calls.ts`: only with the switch on
  "Record only", only a call that is not cancelled, not stopped and not closed, whose room is
  open, and that has Tom or Maria in the room by the attendance log. This is what keeps the
  hidden member from bringing a closed room back.
- *The entry pass* is `createMemberPass` in `src/lib/video/livekit.ts`: hidden, a helper
  program, may not send anything, for one room. `closeRoom` was not touched.
- *Which lines are kept* is in `src/lib/quality-member/save.ts` and `rules.ts`: a real call, one
  of its two people, a time while the room was open, each line once.
- *The record* is worked out in `src/lib/quality-member/record.ts` with the phones' own
  counting rule: a grade holds until the next line about that person and at most 45 seconds;
  what is not confirmed is "not known" and is never filled in. It gives the time each person
  spent in each grade, and the time Tom's connection was poor or lost while Maria's was good or
  excellent.
- *The attendance log* (`src/lib/attendance/save.ts`) drops every message about the hidden
  member, so it can never count as a person in a call.
- *The always-on helper* got one line: it removes old grades once an hour.
- *The database* got one table, `quality_member_grades`, and one column for the switch
  (`drizzle/0089_quality_member.sql`).
- *GitHub* now also checks the Go program (format, vet, tests, build).

**One place where the build differs from the plan.** The plan said: if the program cannot send
"switch this stream off", it does not sign up. The video service's Go kit does not report
whether that message could be sent. So the program sends "off", checks that the kit now holds
the stream as off, and only then signs up, on the same line, where messages keep their order.
The guard behind it catches the rest: anything still arriving 10 seconds after a sign-up makes
the program drop the sign-up and tell the founder. The plan says so now.

**A fault the real run found.** The app's test tool passed, and the first real call still saved
nothing: the Go program wrote an empty list as "nothing" (`null`), and the app refused every
batch as unreadable. The program now always writes a list, with a test for it, and the app
takes "nothing" as an empty list. This is why the real run exists.

**How it was checked.**
- Unit tests: `src/lib/quality-member/rules.test.ts` and `record.test.ts` (20 tests), and four
  tests of the Go program. Typecheck and lint pass.
- `scripts/quality-member-check.ts`, the app's side, 43 checks in nine parts: the secret; the
  switch born "off"; which calls are named; which grades are kept; a given-up sign-up told
  once; the attendance door; the record; removal after 60 days; off again.
- `scripts/quality-member-real-check.ts`, the real run, 35 checks: two hidden Chromes are Tom and Maria on
  the real call screen, in a real room at the video service, and the real program joins by
  itself. In order: both get a grade within seconds; at the video service the member is hidden,
  a helper program, and sends nothing; each screen shows two people and no notice or chat line,
  and the video service never sends either browser the hidden member's name; Tom's microphone
  off for 15 seconds and on again does not trip the guard; Tom's browser held still 0.6 seconds
  of every second for 40 seconds is recorded as "poor" (score 1.6) while Maria stays
  "excellent"; the switch set to "off" makes the member leave within seconds while Tom and
  Maria stay, and "Record only" brings it back; when both leave, the program leaves and the
  room closes by itself; Maria joining with the microphone off still gets a grade; after "End
  call now" the room is closed with the member in it and is not brought back.
- How long a room takes to close after both people left was measured with and without the
  hidden member: about a minute both times (59 to 69 seconds with it, 66 without).

**Astra round 1 (gpt-6.2-astra, high effort): "not ready", eight points; six taken, two not.**
*1. The guard counted its 10 seconds from the first thing that arrived, not from the sign-up,
so something that only began to arrive later had 10 more seconds.* Taken: the 10 seconds now
count from the sign-up. *2. An entry pass handed to the program can still be used for half a
minute. If the app closes the room in that half minute and the program joins only afterwards,
the video service makes the room anew.* **Not taken.** The fix would add the hidden member to
the app's room-closing code, which every call uses also with the switch "off"; that breaks
the founder's rule that this feature can be off without touching the rest. What can happen
without the fix: in the second in which a person presses "End call now" just as the program
was handed its first pass, an empty room with only the hidden member exists for a few seconds.
Tom and Maria cannot enter it (their passes are cancelled, and the app hands out no new one),
the program leaves at its next question to the app (5 seconds), and the room goes by itself.
*3. A sign-up that was given up was forgotten when that person left and came back, or when
the program joined afresh.* Taken: given up stays given up for that person in that call.
*4. The video kit has a second "my connection stumbled" signal, for the line the grades come
over; the program did not listen to it and could have repeated an old grade meanwhile.*
Taken: it leaves and joins afresh on that signal too, and repeats nothing once it has left.
*5. A line timed after a call was ended early ("End call now") was still kept, up to the
booked end.* Taken: the room's time ends when the call was cancelled, stopped or closed.
*6. A time value too large to be a moment made the save fail, and the program would have sent
that batch for ever.* Taken: such a batch is refused as unreadable. *7. A join that failed
left a small worker of the video kit running each time.* Taken: a failed join is cleaned up.
*8. The two tools empty the attempt limits and run the 60-day removal on the whole database
they are pointed at.* **Not taken:** they only run on a database made for checking, the other
tools of this kind empty the attempt limits too, and the removal uses the real date, so it
removes only what the helper would remove anyway.

**CodeRabbit's review of pull request 215: seven points, all marked minor; three taken, four
not.** Taken: *a list sent in place of a batch was answered "0 saved" where it should be
refused* (now refused); *the tool's "wrong secret" was the right one whenever the secret ended
in "x"*, about 1 time in 64 (it now always differs); *a hidden Chrome that started was not
stopped when the second one failed to start* (each is now written down as it starts, and one
that cannot be steered is stopped). Not taken: *ask the video service who is really in the
room before every entry pass, in case the message "Tom left" never arrives.* That is one more
question to the video service for every call every 5 seconds. Without it, in that rare case
the program joins the empty room, leaves after 20 seconds, stays away 20 seconds, and so on
until the booked end, when the helper closes the room as always; nobody is in it and no line
is saved. *A pass could work a few seconds past the booked end if signing it took seconds.*
Signing takes a moment on our own server, and the case needs a delay of more than half a
minute. *At the 20,000-line limit a line sent twice uses up a place, and two batches at the
very same moment could save 20,001.* The limit is a safety line about fourteen times above
what a six-hour call writes; one line more or less at that point does not matter.

**What cannot be tested automatically, and is still open.**
- The call screens of the two phone apps: nobody may see a third person there either. This has
  to be looked at on the iPhone simulator and the Android test phone before the switch leaves
  "off" for real calls.
- The video service's real messages about the hidden member reaching the attendance door. On
  the builder's computer the video service cannot reach the app, so the door was tried with
  messages shaped like the real ones.
- Where the program runs when the app is live: a go-live step, like the always-on helper.

## One line before a call says that the connection is measured (plan 77, part 1b, 3 December 2026)

While the hidden member's switch is not "off", Tom and Maria each read one quiet line before
they enter a call: "During the call Connect measures how good each person's connection is. No
sound or picture of your call is sent to Connect." With the switch "off" nothing is measured
and nothing is said: the line is not there, and what the phone app is sent is exactly what it
was before.

**What was decided.** The founder agreed to the line on 3 December 2026 (plan 77, decision 15).
The words were proposed with the legal decisions the same day
(`docs/legal/bad-connection-refund-proposed-wording.md`, point 5); they say "is sent", which
is what the hidden member is set up for, and not "reaches". Fable's choices: on the website
the line stands in the camera and microphone check, under the "Join" step; in the phone apps
it stands on the call's page, under the box that says when the room opens and holds "Go to the
call". It is small grey text in both, with no box and no button. The founder's page
"Connection record" now quotes the line next to the switch, so that the founder knows what
people read once the switch is moved.

**How it was built.** The words and the question "is the switch off?" are in one place,
`connectionLine` in `src/lib/quality-member/switch.ts`. The call's page on the website
(`src/app/calls/[id]/page.tsx`) asks it and hands the words to the camera check
(`call-room.tsx`). For the phone apps the server sends the words with the call's page
(`src/lib/app-door/calls.ts`, a new optional `note` in `room`); the app shows whatever
sentence it is sent (`mobile/src/app/calls/[id].tsx`) and refuses an answer whose `note` is
not a sentence (`mobile/src/lib/call-rules.ts`). An app from before this change ignores the
new part.

**How it was checked.** `mobile/src/lib/call-rules.test.ts` (the note is a sentence or is left
out). `scripts/quality-member-real-check.ts` got a part 0: with the switch "off" the camera
check has no such line and the phone's answer has no `note` at all; on "Record only" the
camera check shows the line word for word, and the host and the customer are both sent the
same line for the phone. The rest of the real run passes as before (39 checks in all).
`scripts/app-calls-check.ts`, the phone apps' own tool for the call's page, passes unchanged
(100 checks, switch "off"). Typecheck, lint and all unit tests of the website and of the phone
apps pass.

**Astra round 1: "ready with changes", five points; three taken, two not.** Taken, all in
the real-run tool: *the check of what the phone is sent would have passed an empty line or a
list* (it now asks that there is no place for a line at all while "off", and exactly the line
on "record only"); *the tool compared the line with the app's own copy, so a changed copy
would have passed* (the decided words are now written out in the tool); *a line that is in
the page but not drawn would have passed* (the tool now asks that it is really drawn). Not
taken: *a person whose call page was already open at the moment the founder moves the switch
sees the line only after the next reload.* The switch is moved a few times in the app's life;
the Privacy Policy and the Terms say the same thing, and the line is a notice, not a consent.
*The founder's page quotes the line also while the switch is "off".* That is on purpose: the
founder reads there what people will read before moving the switch.

**One real run failed, and what was done about it.** The real run was made four times for
this part. Runs 1, 3 and 4 passed all 39 checks. Run 2 failed three, all in part 1a's ground
and none about the line: after two grades nothing more was saved about the host, so his
choppy connection was not recorded; after the switch came back to "record only" no grade
arrived within 40 seconds; and the count of the program's joins was not 2. The cause could
not be established, because the tool did not keep the program's own lines for that run. The
likeliest reading is a stumble of this computer's own line: the program then leaves and
joins afresh, as it should, and the tool counts that as a third join. Three things were done.
(1) Reading the video kit's code showed one real weak spot: the kit tells the program that
someone left late and out of line, so when a person dropped and came back at once, the late
word could remove the program's note about the person who was already back, and nothing
more would have been recorded about them in that call. The note is now tied to the
connection it is about (`quality-member/main.go`, test
`TestForgetKeepsAPersonWhoIsBackOnANewConnection`). (2) The tool now prints what the program
wrote whenever a check fails, and two checks say what they saw (which grades arrived after
the switch came back and after how many seconds; who was in the room and how often the
program joined). (3) The video service's own code was read for when it sends grades
(`connectionQualityWorker`): only when someone's grade changes or someone new enters. Run 4
shows that the hidden member, entering in the middle of a call, is itself the "someone new"
and is told both grades at once ("host excellent +17s, customer excellent +17s"). If the
fault shows again, the program's lines will now say why. What it can cost is known: time
without a grade is "unknown", and with too much unknown time part 2 decides nothing and the
host answers as today.

**What cannot be tested automatically.** How the line looks on the two phones (light and
dark, large text). It is one more `Words` line in the app's own soft style, like the line
above it; it is to be looked at together with the call screens (see part 1a).

## A refund the app decides by itself (plan 77, part 2, 3 December 2026)

With Tom as the host and Maria as the customer. Maria asks for a refund after a call and says
"The connection was bad". If the hidden member's record shows that Tom's connection was "poor"
or "lost" while hers was fine, for at least a quarter of the time the two were in the call
together and never less than 2 minutes, the app answers "charge nothing" by itself, at the
moment she sends. Tom is not asked. Both are told at once, with the record, on the call's page
and by email; Tom's phone gets a notification. In every other case nothing new happens: the
request goes to Tom as it always did. The app never refuses a request by itself.

It only works on the switch's third position, "On" (`/admin/connection`). The switch is born
"off", and the founder's page says to leave "On" alone until the lawyer has answered and the
new Host Agreement and Payment Terms are in force.

**What was decided, and by whom.** The founder's decisions are in plan 77 (3 December 2026):
the two numbers, the whole call, "the host cannot undo it", the email copy, both people told
with the reason and the evidence, the three-position switch. Fable's choices in this part:

- *The answer is saved inside the step that saves the request,* with the locks that step
  already holds. So there is never a moment in which Tom is asked and then told the app
  answered.
- *The record the app decided by is saved with the request* (time together, bad time, between
  which minutes, the grades, how the call ended). The notices are written from it, so they
  read the same after the grades are removed at 60 days. It is removed with the request after
  a year.
- *"Write to" is Connect's support address,* in both notices. Nothing is built behind it; a
  person answers by hand. The 14 days for Tom are words in his notice.
- *Maria's notice offers the same way,* without a limit of days.
- *Minutes in the notice are counted from the booked start of the call,* and more than four
  bad pieces are not read out one by one ("... and at 3 other times").
- *Tom's phone notification names nobody and no amount.*
- *The founder's page of waiting requests shows the server's record* on a request about the
  connection that the app left to the host, so the founder sees why.
- *The app decides once, when Maria sends.* It does not look again later.

**What was built.**

- `src/lib/quality-member/decide.ts`: the rule, with no reading in it; 9 tests.
- `src/lib/quality-member/words.ts`: what was saved and every sentence of the two notices, for
  the website, the phone apps and the emails alike; tests.
- `src/lib/quality-member/auto-answer.ts`: the other conditions (the switch is "on", every
  charge still open, no frozen membership month, no block before the call's end, the
  attendance final), and the founder's list of requests the app answered.
- `src/lib/refunds/requests.ts`: `askForRefund` answers "sent", "changed" or "answered"; with
  "answered" it saves the request as decided by Connect with no person named, "charge nothing"
  for every charge and the record, queues both notices, and then lets the code that settles a
  host's answer settle the money. Asking opens right after "End call now" (plan 77, place 4).
- `src/lib/refunds/emails.ts`, `src/lib/notifications/phone-words.ts` and `phone-notices.ts`:
  the two emails and Tom's phone notification (kind `refund_decided`).
- `src/lib/call-page/refund-words.ts`, `refund.ts`, the website's action and the phone apps'
  address: the page says "Your request was answered at once..." and shows the notice. The
  phone apps need no new build: they show the sentences they are sent.
- `src/lib/call-page/results.ts` and `ended.ts`: on a call ended with "End call now" that the
  app answered by itself, the sentence "Because you ended it, your whole booked time is
  charged" is left out, and the screen after ending says that the call is not charged.
- `src/app/admin/connection`: the third position, the rule in words, the list.
  `src/app/admin/reports`: the server's record on a waiting request.
- One new column, `refund_requests.auto_record` (migration 0090).

**How it was checked.**

- `scripts/auto-refund-check.ts`, new, 52 checks with real holds on a test card in Stripe's
  sandbox: all passed. It plays the clear case (both emails, both phones, the page's words for
  each of them, the founder's list, Tom's own answer refused, the hold let go at Stripe); a
  call Maria ended after 5 minutes and asked about 30 seconds later; a call with time added
  (every charge is answered, or none); every case in which nothing new happens (too little bad
  time, under 2 minutes, both bad at once, holes in the record, a charge under review, a block
  during the call, somebody still connected, the other reason, "Record only", "Off"); and a
  block placed after the call, which does not stop it.
- A real look in the browser as both test people: Maria ended a call early, asked 5 minutes
  later, 25 minutes before the booked end, and read the answer at once; Tom read his notice
  and was offered no form. The look found one thing: the older sentence "your whole booked
  time is charged" still stood above "You will not be charged". Fixed (see above) and read
  again through the page's and the after-ending screen's own code on a played call.
- `scripts/refunds-check.ts`, `scripts/app-refunds-check.ts`, `scripts/quality-member-check.ts`
  and the real run `scripts/quality-member-real-check.ts`: all passed after the change. Unit
  tests: 1792 pass; the type check and the linter are clean.

**What is not covered, said plainly.**

- A member's call and a membership month frozen by a bank dispute are not played through in
  the new script. The code asks for them; "charge nothing" on a member's call is the host's
  own path, which `scripts/member-calls-check.ts` plays.
- If Tom is still connected when Maria asks (his phone never told the video service that he
  left), the attendance is not final, the app decides nothing, and Tom answers as today.
- The grades in the script are written in by the script. That the real program saves real
  grades of a real call is what the real run of part 1 shows.
- The two phone apps' screens were not looked at on a phone in this part. They show the
  sentences the server sends; the look belongs to the look at the call screens (part 1a).

**Astra's check (3 December 2026): "not ready", six points; four taken, two not.** Astra
found no path on which Maria is charged or Tom is paid after the app's answer was saved.

Taken:

1. *A grade ended only at the next grade, not when the person left.* Tom is poor for 100
   seconds, drops out, is back 5 seconds later, and the first grade of his new connection
   arrives 30 seconds after that: the old "poor" was carried into the new connection and the
   rule counted 130 bad seconds, over the line of 2 minutes. Now each person's grades are
   counted stay by stay: a grade ends when the person leaves, and after coming back nothing is
   known until the new connection's own first grade (`gradesWhileThere` in `decide.ts`, two new
   tests; a person who was in the room before the other came keeps the grade they had).
2. *A membership month could be frozen by a bank inquiry in the instant between the app's
   look at it and the saving of the answer.* The request's step now locks the call's months
   first, in the order every step that settles a call uses (one line; nothing for a call paid
   by card).
3. *When Tom himself ended the call, Maria's notice still said "Because of Tom's connection
   you are not charged for the rest either".* The rest of a call the host ended was never hers
   to pay. The sentence is now only said when she ended it.
4. *After a year the saved record is removed, and the call's page would again have said "your
   whole booked time is charged".* The pages now know such a request by who decided it
   (answered as Connect, no person named), which stays.

Not taken, with the reason:

- *A late message from the video service could add time together after Maria asked,* so that
  2 bad minutes of 8 turn out to be 2 of 9. For that, both the "joined" and the "left" of a
  later stay must arrive after she has sent her request, while everything before arrived in
  time; when only one of the two is late, somebody counts as still connected and Tom decides.
  Astra's remedy (measure against the whole booked time until the record is final) would send
  most honest cases to the host for the first minutes. The cost of the rare case is one call
  given free, which the founder accepted for a wrong decision (decision 13).
- *Tom blocks Maria during the call and takes the block back afterwards:* the app then answers
  by itself. That is Tom's own doing and costs nobody but him; a mark on the call for a block
  that no longer exists is more machinery than the case is worth.

After the fixes: 1792 unit tests pass, and `scripts/auto-refund-check.ts`,
`scripts/refunds-check.ts`, `scripts/app-refunds-check.ts` and
`scripts/quality-member-check.ts` were run again and passed.

**CodeRabbit's review of pull request 217 (3 December 2026): ten points; six taken, four
not.** Both the line comments and the body of the review were read.

Taken:

1. *A grade seen between two stays was counted for the new stay.* Tom drops out, the video
   service says "lost" about him a second later, and he comes back: that "lost" was carried
   into his new connection. What is seen between two stays is now left out (it is about the
   connection that had ended); the test of Astra's point 1 has such a line now.
2. *The notice had two clocks.* The bad minutes were counted from the first moment the two
   were together, and "ended the call after 5 minutes" from the booked start. If Tom came 5
   minutes late, bad time in minutes 5 to 7 of the call read "from the start to minute 2".
   Now every minute in a notice is counted from the booked start of the call.
3. *Before sending, the page said only "Tom decides".* While the switch is "On" that is not
   the whole truth. Then, and only then, the sentence before the form goes on: "If you say the
   connection was bad and the video service's record clearly shows that it was Tom's
   connection, Connect's app answers by itself." (The words are Fable's; lawyer file, section
   42, point 17.)
4. *A saved record with a grade that is no grade* is read as no record, like every other
   damaged record, so it cannot stop the founder's page from showing.
5. *A test that would have passed with the earlier grade thrown away* now needs it.
6. *The README said "the same as the script above"* about a script that the new entry had
   moved away from; it names the script now.

Not taken, with the reason:

- *After "End call now", a request can miss the automatic answer while a connection is still
  written down as open.* True, and safe: Tom then decides, as the rule says for anything
  unclear. Closing the room makes the video service send "left" for everybody, normally within
  a second or two, which cannot be watched on this computer (the video service cannot reach
  it). It is an open point in the plan: look at it on the first test address the video
  service can reach.
- *Bad periods shorter than a second can be saved with no length.* Only the list of minutes
  in the notice is touched, never the decision; a piece that short reads "right at the start"
  or "around minute 3".
- *Two points about the check script's clean-up* (when making a test phone fails, or when
  putting the switch back fails): more machinery in a testing tool for failures that have not
  happened; it only runs on a database made for checking.

After the fixes: 1792 unit tests pass, and all five scripts were run again
(`auto-refund-check`, `refunds-check`, `app-refunds-check`, `quality-member-check`, and the
real run with two browsers).

**A note on part 1b's review.** CodeRabbit was at its hourly limit when part 1b's pull request
(216) was opened, so the change was read once more by the builder instead, and nothing was
found to take. That is said in a comment on the pull request.

## The hidden member's switch starts on "On", and the look at the phone apps (plan 77, 3 December 2026)

**What the founder decided.** After part 2 was merged the founder asked whether a customer who
ends a bad call early and asks for a refund now gets it by itself, with both people told why.
The answer was "yes, once the switch is on 'On'; it is still 'off'". The founder: "I want it
to be switched on by default" (plan 77, decision 16).

**What was changed.**

- The switch is born "on": the column's starting value, and what the app reads when nobody
  ever set it (`src/lib/quality-member/switch.ts`). A stored word nobody knows still counts as
  "off", the safe side.
- Migration 0091 also moves a database that still says "off" to "on" (nobody had a reason to
  choose "off" before; a database somebody set to "record only" stays there).
- The founder's page (`/admin/connection`) no longer says "keep this off". It says what must
  be in place before real calls: the new agreements in force, the lawyer's answer, and the
  hidden member's program running.
- `scripts/app-refunds-check.ts` sets the switch to "off" for its run and puts it back: it
  checks the host's own way of answering, and one of its checks reads the sentence before the
  form as it is without the hidden member.

**What "On" does not do by itself.** While the hidden member's program does not run, no new
grade is saved, and a call without a clear record goes to the host, exactly as before plan 77.
(Grades saved before the program stopped still count.) No hosting company is chosen yet, so no
call is measured anywhere today. One thing does show at
once: the line before a call ("During the call Connect measures how good each person's
connection is"), which is shown whenever the switch is not "off". It is only true while the
program runs (lawyer file, section 42, point 18).

**The look at the phone apps.** Made the same day on the Android test phone and the iPhone
simulator, the two in one real call with each other, with the real program in the room: the
line before a call is on the call's page in both apps; neither call screen shows a third
person while the video service lists three members; "End call now" from a phone closes the
room with the hidden member in it, and the program leaves. Plan 77, "The look at the phone
apps", has the details and how it was done.

**The customer's own bad connection.** The founder also asked that the customer's agreement
say that when the customer's own connection was the bad one, the host decides. The app works
that way, and the Payment Terms in force say it (sections 9.2 and 9.3); the proposed new
paragraph now says it in so many words (plan 77, decision 17).

**How it was checked.** With "On" as the starting position in a private test database: the
unit tests (1792), and `app-calls-check`, `app-room-check`, `app-results-check`,
`app-during-check`, `app-refunds-check`, `refunds-check`, `end-now-check`,
`quality-member-check` and `auto-refund-check`. All pass.

**One thing found on the way, from part 2.** `scripts/end-now-check.ts` still said "a refund
cannot be asked for before the booked end, also after the press". Part 2 changed that rule on
purpose (asking opens at the press), and that script was not among those run for part 2. It
now checks the new rule. Nothing in the app was wrong; the test was out of date.

**Astra's check (3 December 2026): "ready with changes", three points; two taken, one not.**
Taken: the founder's page said that without the program "hosts decide every request", which
is not exact (grades saved before the program stopped still count), so it now says that no new
grades are saved and a call without a clear record goes to the host; and two stale words
("born off" in a comment, and a heading in `scripts/quality-member-check.ts`). Not taken:
changing the line before a call to "may measure", so that it is also true while the program
does not run. The words of that line were agreed with the founder; the question is in the
lawyer file (section 42, point 18) with Astra's wording as one possible answer.

**CodeRabbit's review of pull request 218 (3 December 2026): five small points, all taken.**
The README, the plan, the founder's page and a comment said, in different words, that
without the program "the host decides every request"; they now all say that no new grades
are saved and that grades already saved still count. The proposed sentence for the customer's
Payment Terms spoke of "a call in which your own connection was poor"; a call can have both
(the host bad for two minutes, the customer bad later) and still be answered by the app, so it
now speaks of the trouble being the customer's own connection "and the host's connection
alone was not bad for as long as this paragraph asks". And `scripts/end-now-check.ts` now
checks the very moment of the press: no asking one millisecond before it, asking from it.
(A sixth remark, marked by CodeRabbit as not confirmed, was not taken: the founder's page
already says that in every other case the host decides.)

## The line before a call says "may measure" (plan 77, 3 December 2026)

The line a person reads before entering a call now says: "During the call Connect may measure
how good each person's connection is. No sound or picture of your call is sent to Connect."
It said "measures".

**Why.** The line is shown whenever the hidden member's switch is not "off", and the switch
starts on "On". But a call is only measured while the hidden member's program runs. With
"measures", the line would have been untrue for every call during which the program is down,
which today is every call, since no server runs it yet. Astra proposed "may measure" in its
check of the change before this one. The words had been agreed with the founder, so they were
left and the founder was told; the founder answered: "if you think change the line to 'may
measure' is the best, you can do that, or there is a better way. depends on your judgement."

**Why not the other way** (showing the line only while the program really runs). The app
would have to know, at the moment a person opens the page, whether the program will be there
during the call. It cannot: the program can start a minute later, and then a person would
have been measured without having read the line. A line that is true in both cases is the
safer notice, and it needs nothing new in the code.

**What was changed.** One word in one place (`CONNECTION_LINE` in
`src/lib/quality-member/switch.ts`); the website and both phone apps show what the server
sends, so no new build of the apps is needed. The real run's pinned copy of the line, three
comments, one sample in a test of the phone app, the proposed wording
(`docs/legal/bad-connection-refund-proposed-wording.md`, point 5), the plan and the lawyer
file (section 42, point 18) say the same now.

## The picture sent with a report is kept 6 months, not 30 days (plan 80, 3 December 2026)

Maria, a customer, reports a call with Tom, a host, and adds one still picture of the call.
Staff look and close the report. Until now the picture was deleted 30 days after that. From
now on it is deleted **6 months after the report is closed**. The plan is
`plans/80-report-picture-six-months.md`.

**Why.** Maria's bank can still dispute the payment for that call for about four months. With
30 days the picture that shows what happened was gone before such a dispute could arrive. The
founder first asked about one year. The advice was 6 months: it covers the bank's time with
room to spare and has a reason that can be named, while one year was thought harder to defend
in the United Kingdom and the European Union, because the picture can show a person who never
agreed to it. The founder chose 6 months on 3 December 2026.

**What was changed.**

- The clean-up (`deleteOldReportPictures` in `src/lib/safety/report-picture.ts`) deletes a
  picture when its report was closed six calendar months ago or longer. The number is
  `REPORT_PICTURE_MONTHS = 6` in `src/lib/safety/report-words.ts`; it was
  `REPORT_PICTURE_DAYS = 30`. The database counts the months forward from the day and time
  of the closing, in UTC.
- The reporter's page of the report says "It is deleted 6 months after we close the report.",
  before a picture is added and after. Staff's card of the report says "It is deleted 6 months
  after the report is closed". Both sentences are built from the number. The phone apps name
  no time: their button leads to the website's page.
- New draft versions 2026-12-04 of the Privacy Policy (the short version at the top and the
  table in section 7) and of the Terms of Service (section 7.2). The versions of 3 December
  stay readable as they were. A new version of the Terms asks everyone to accept the Terms
  again, as each one does.
- `docs/for-the-lawyer.md`: a new point (section 43, point 18) and a note under the older
  question about 30 days. `docs/legal/lawyer-review-2026-12-03.md`: a dated note under the
  sentence that called 30 days defensible, which says that the sentence did not judge 6 months.

**Choices that are the builder's, not the founder's.**

- "6 months" is six calendar months, not 180 days: a report closed on 1 March loses its
  picture on 1 September, and one closed on 31 August on 28 February.
- Pictures that are there today follow the new time too.
- The documents state the time and no reason. They say that only Connect's staff see the
  picture, and nothing sends it to a bank; whether it ever may be is a question for the lawyer.
- The new versions are named 2026-12-04, because a document cannot have two versions that
  take effect on one day and the review's versions took 3 December. The versions' days are
  counted in UTC, where it was already 4 December, so they are in effect at once.

**One point of the task that was not done, and why.** The task also asked that the copy of
messages kept with a report (`report_conversations`) follow the same 6 months, thinking it was
deleted after 30 days like the picture. It never was: it is kept as long as the report itself,
and the Privacy Policy says so. So it already outlasts the picture. Giving it a deletion after
6 months would have been a new, shorter rule that nobody chose, so it was left as it is.

**What this makes more pressing, and is not built.** Staff still cannot delete one picture
early, and there is no "remove and report" step for a report's picture. A picture that should
not be kept now stays six months, not 30 days. The "keep this, there is a case" mark of the
review is not built either. The founder has asked for none of these.

**What Astra found** (gpt-6.2-astra, high effort; three points, all taken). The first build
counted six months back from "now", which at the end of a month ran a day or more late: a
report closed on 31 August would have lost its picture on 1 March. The months are now counted
forward from the closing. The check script had used the same counting as the code, so it could
not have seen that; it now uses fixed days. And a sentence in the lawyer file that said "six
times as long" was made exact. The fix was checked with the real run again; Astra was not
asked a second time, because the fix is the one it proposed and the run proves it.

**How it was checked.** The unit tests, the type check and lint here; the build runs with
the automatic checks on GitHub. `scripts/report-picture-check.ts` against the running app,
on a private test database (`influencer_app_p80_check`; the shared one is behind `main` and
was not touched), with fixed days: 31 days after the closing the picture is still there; a
minute short of six months it is still there and staff can load it; at six months to the
minute it is gone and the report stays; a report closed on 31 August loses its picture at the
same hour on 28 February, not a day later. The pages `/privacy` and `/terms` show 6
months, and the versions of 3 December still show 30 days at their own addresses.

**The review of the pull request (223).** CodeRabbit was asked and answered that its review
limit was reached. As agreed for that case, the builder did not wait and read the whole
change line by line in its place. Nothing more was found: the new documents differ from the
versions of 3 December in the three sentences that name the time and in nothing else, no
place still uses 30 days for this picture, and a closed report without a closing date keeps
its picture, as before.

## A record stays while something about its call is still open (plan 81, part 1, 3 December 2026)

**What the founder asked for.** Two rules, so that the app does not delete proof in the middle
of a case (`plans/81-do-not-delete-yet.md`). On 3 December the founder said to build them in
small parts. This is part 1: rule 1, the automatic one, for the three timers. Rule 2 (the staff
button), the wipe of a deleted account, and the words in the documents and on the screens are
parts 2 to 4 and are not built yet.

**What changed.** Three timers delete by themselves: the texts of a refund request after one
year, the picture sent with a report 6 months after the report is closed, and emails after two
years. Until now each looked only at the date. Now each first asks one shared question
(`stillNeeded` in `src/lib/still-needed.ts`): is anything about the same call still open? Open
means a refund request that still needs an answer (the same test staff's list of waiting
requests uses), a report staff have not closed, or a bank dispute the bank has not decided.

Maria's example. She asked Tom for a refund in January, and Tom answered. In December her bank
opens a dispute about that call's payment. In January the texts are a year old. The timer sees
the open dispute and leaves the texts, and the emails that quote them. In March the bank
decides. At the next round, within about an hour, the texts are wiped as usual.

While anything about a call is open, everything that is proof about that call stays together:
the texts of its refund request, the picture of every report about it (also of a report that is
itself closed), and the emails that belong to any of them. A report made from a request for a
call is followed to the call. A dispute about a membership month counts for every call paid
from that month. A report or a dispute that names no call has only itself.

**Nothing is stored for this,** and nothing on any screen changed. No change to the database.

**Only the builder's choices (the founder can change them).**

- An email is tied to its record by the first two parts of its key ("refund-request:" and the
  request's number, and the same for "refund-decided", "report", "report-closed" and
  "dispute"). An email about one of these that is one day written under another word is not
  held back until that word is added to the list in `src/lib/still-needed.ts`.
- The emails about a bank dispute that is already decided also stay while something else about
  the same call is open. The plan says "everything about one call stays together"; it did not
  name this case.
- The question is asked afresh at each of the three timers, about once an hour. Between asking
  and deleting there are a few milliseconds in which something new could open. That was left.
- Until part 4, the draft Privacy Policy and Terms still give each time flatly ("deleted 6
  months after the report is closed"). They are drafts and nothing is live. The plan says the
  documents must say it before the rules are switched on for real people; part 4 does that.

**How it was checked.** The unit tests, the type check and lint here; the build runs with the
automatic checks on GitHub. A new check, `scripts/keep-while-open-check.ts`, on a private test
database (`influencer_app_p81_check`; the shared one is behind `main` and was not touched). It
makes records that are all past their time and proves: Maria's example from start to end; a
picture that stays while the refund request for its call still needs an answer, also when the
report was made from the request and not from the call; the picture of a closed report that
stays while another report about the same call is open; a dispute about a membership month;
emails that stay with their record, and emails that belong to no open case and are emptied (one
with no key at all among them); and in every part, a record with nothing open that still goes
on time. The older checks were run again on the same database: `scripts/retention-check.ts`,
`scripts/report-picture-check.ts` against the running app, and `scripts/refunds-check.ts`
against Stripe's test mode (its last part now says: an unanswered request keeps its texts past
the year, an answered one loses them).

**What Astra found** (gpt-6.2-astra, high effort; four points, all taken).

1. A report keeps the number of its call or request as it was sent. A report that spelled the
   number in capital letters was not recognised as being about the same call, so its picture
   could have gone while the call still had something open. The numbers are now compared in
   small letters, both ways.
2. When a report "Someone else took my call" opens, the host gets one email, written under
   "face-check:told:" and the report's number. The first build did not know that start, so the
   email would have been emptied while the report was still open. It is on the list now.
3. The check's part "a dispute that belongs to no call" used a dispute that did belong to a
   call. It now makes a real dispute about a contribution.
4. The check said "the texts are gone" when only one of them was. It now looks at each of the
   four texts, word for word when they must stay and one by one when they must go.

After the fixes the new check and the three older ones were run again; all pass. Astra was not
asked a second time: the fixes are the ones it proposed, and the runs prove them.

Not taken up, on purpose: the email staff get about a face check before a call is written under
the call's number, not a report's. It is not an email "about a report", and the plan does not
name it.

**The review of the pull request (231).** CodeRabbit was asked at once and answered that its
review limit was reached, with the next review about 50 minutes away. As agreed for that case,
the builder did not wait and read the whole change line by line in its place. Nothing more was
found. What was looked at in particular: a failure while working out what is still needed stops
that round's deleting and is tried again an hour later, so it can only keep too much, never
delete too much; an email with no key is still emptied; the lists of numbers are never empty
where the database is asked "is it one of these"; and the other hourly steps go on if this one
fails.

## Staff's button "There is a case, keep this" (plan 81, part 2, 3 December 2026)

**What the founder asked for.** Rule 2 of `plans/81-do-not-delete-yet.md`: when Maria's lawyer
writes a letter, or the police phone about a report, the app cannot know it. Staff tell it with
one small button on the record. While it is on, the timers skip that record. Each press is
written down with who and when.

**What staff see now.**

- **On a report.** The Reports page has a new box at the top, "Find a report by its number".
  Staff type "R-1042" and get that report, also when it was closed long ago: who reported whom,
  when, what was written, when it was closed, staff's note, and a link to its picture. Under it
  is the button. Each open report's card has the same button.
- **On a refund request.** Staff find the call on the "Refund a call" page and follow "The
  call". On that page the refund request now ends, for staff only, with the same button. Maria
  and Tom see nothing of it.
- **Switched off,** it asks one question, "Is there a legal claim, a complaint, or a request
  from the police, a court or another authority that needs this?", with a box for one sentence
  (who asked and when) and the button "There is a case, keep this". Without a sentence nothing
  is kept.
- **Switched on,** it says "Kept for a case since 3 Dec 2026 by Ada. Reason: ..." and has the
  button "The case is over".
- **So that no mark is forgotten,** staff's first page says "3 records are kept for a case. The
  oldest since ..." with a link, and the Reports page lists them under "Kept for a case". A
  mark never switches itself off.

**What a mark keeps.** That one record: the picture of the report, or the texts of the refund
request, and the emails that belong to it. Nothing else. Another report about the same call,
or the call's refund request, still goes on time unless it has a mark of its own or something
about the call is open (rule 1).

**What is stored.** Two new fields on a report and on a refund request: since when it is kept,
and by whom (database change 0094). The reason, and each press on and off, are lines in the
record of staff actions, which is only ever added to. The three timers ask the same shared
question as in part 1; it now also counts the marks.

**Only the builder's choices (the founder can change them).**

- The reason is one sentence of at most 300 characters.
- The found report shows what the reporter wrote and staff's note, also for a closed report.
  Staff could read both while the report was open.
- The button is also on an open report's card, so that staff need not close a report first.
- The list of kept records is a short section on the Reports page, not a page of its own.

**How it was checked.** The unit tests, the type check and lint here; the build runs with the
automatic checks on GitHub. A new check, `scripts/kept-for-case-check.ts`, against the running
app on the private test database (`influencer_app_p81_check`): staff find a closed report by
its number; a number no report has; no reason, nothing kept; staff's form sent with a
customer's login or with none keeps nothing; the press is written down with who, which record
and why; the picture and the two-year-old email of the marked report stay, while another
report about the same call and that call's refund request lose theirs; staff's first page and
the Reports page count and list the mark; "The case is over" is written down and the record
goes at the next round; and the same on a refund request, where the customer and the host see
nothing of the button and cannot press it. One look in the browser as well: the box, the
button, and the line after pressing it.

**What Astra found** (gpt-6.2-astra, high effort; eight points, six taken).

1. A timer worked out what to leave alone, and deleted a moment later. A mark that staff
   switched on in that moment could have been missed, and staff would have been told "kept"
   about something already gone. Each timer now asks about the mark again in the very statement
   that deletes.
2. "The case is over" on a page that had been open for a while could end a newer mark, set
   for another case after the first was ended. The button now ends only the mark the page
   shows; otherwise staff are asked to reload.
3. After a press on a refund request, the sentence "now kept for a case" travelled in the
   address of the call's page. Maria and Tom can open that address too. The answer is now
   shown on staff's Reports page, and nothing about it is in the call's address.
4. The check could have pressed the button of somebody else's report on the same page. It now
   presses only the form of its own record.
5. The check tried "keep this" with a customer's login, but not "The case is over", and not a
   staff login without its second step. It tries all of them now.
6. The check called an email "whole" or "emptied" by its address alone. It now looks at the
   address, the subject and the text.

Not taken: (a) if the mark is switched off and on again in the instant between two readings of
one page, the page could show the new reason with the old date; it is a display only, and a
reload shows it right. (b) The check empties this computer's counts of sign-ups and logins
before it runs; every check that logs in does, and says so at its top.

After the fixes the new check and the older ones were run again on a freshly made private
database; all pass. Astra was not asked a second time.

**The review of the pull request (234).** CodeRabbit was asked at once and answered that its
review limit was reached. As agreed for that case, the builder did not wait and read the whole
change line by line in its place. Nothing more was found. What was looked at in particular:
both buttons ask who is signed in before anything else; where staff land after a press is
worked out from the record, never from what the form sent; a press and its line in the record
of staff actions are written in one step, so there is never one without the other; and a
number typed into "Find a report by its number" can only ever be read as a number.
