# Plan 171, part 5 (emails, phone notifications, calendar files): the inventory

Read on 25 December 2026 in the folder `/Users/shu/influencer_app/.claude/worktrees/r2-join`.
Most of it was read at commit `7db8fcc1`; the folder then moved to `ea695758`. I looked at what
changed in between (35 files, part 4's round two): none of the email, notification or calendar files
changed. I found the marks and the key line numbers again at `ea695758`. Read only: nothing in any
repository was changed, nothing was checked out, no server, no database.

All paths below start at that folder. `APP` stands for the app's name (`APP_NAME`).

## How the counts were made

- **Emails**: I counted subject lines. A file's own count is the number of lines that give a
  subject. Where one subject has several texts (variants), the "about" number says so. Depending on
  whether a variant counts as its own email, the app has **about 180 to 210 emails**.
- **Sentences**: a small counting script of my own (kept in the scratchpad, `inv5/count.awk`) counts
  sentence ends inside quoted text in a range of lines. It also counts a ":" as an end, so it runs
  **high**, by perhaps a fifth. I corrected by eye where I saw it. Every number is "about".
- **Scripts and tests**: `git grep` and `awk` line counts, said beside each number.
- **Marks**: `git grep "part 5"` in `src` and `mobile/src`, then sorted by hand into "plan 171" and
  "another plan".

## What counts as done

An email, a notification or a calendar entry is done when: its sentences stand in an area
(`src/words/areas.ts`), it is written with `words(language, area)` and `say(...)`, the language is
the **receiver's** (`languageToWriteIn`), a day and a time are written in that language, and nothing
in the code reads its English words again.

By that measure **3 emails are done** (the sign-in emails). Nothing else in part 5 is.

## The short answer

| | About how many | Done | Stays English |
|---|---|---|---|
| Emails to people | 140 to 165 | 3 | 0 |
| Emails to the founder (admin notices) | 45 | – | all 45 |
| Sentences in emails to people | 1,000 to 1,200 (the counter runs high; 900 would not surprise me) | 11 | – |
| Sentences in emails to the founder | 300 | – | all |
| Phone notification sentences (server) | 21 | 0 | 0 |
| Sentences the phone apps write themselves about notifications | 8 | 0 | 0 |
| Calendar entry sentences | 2, plus 2 stand-in names | 0 | 0 |
| Places where code reads an email's words again | 3 that matter, 5 small ones | – | – |
| Check scripts that look at email words | 107 scripts, about 777 lines | – | – |
| Marks "plans/171, part 5" | about 74 in about 45 files | – | – |

---

## 1. Every email the app can send

Columns: **Who** = receiver. **Written by** = `web` (inside a web request) or `helper` (the
always-on helper, `worker/closer.ts`), or both. **Case** = a, b or c of section 3 (a: for the
signed-in person; b: for another person in a request; c: by the helper). **Glued** = the text is put
together from pieces, has a number that changes the words, or carries a day, a time, an amount or a
name.

Every email is plain text. Every email is written into the table `email_outbox` first (section 4).

### 1.1 Sign-in (done)

| Email | Where | Who | When | Written by | Sentences |
|---|---|---|---|---|---|
| Confirm your email address | `src/lib/auth.ts:150–158`, words in `src/lib/sign-in-emails.ts` | the person signing up | sign-up | web, case a (`languageOfSignUp`) | 3 |
| Reset your password (2 texts: password, Facebook) | `src/lib/auth.ts:110–116` | the person | "forgot password" | web, case a (`languageOfAccount`) | 5 |
| Someone tried to sign up with your address | `src/lib/auth.ts:131–139` | the account's owner | a second sign-up | web, case b (`languageOfAccount`) | 3 |

Area `sign-in-emails`, 7 entries, whole texts with `{app}`, `{url}`, `{button}`. These three are the
only users of `languageOfAccount` and `languageOfSignUp` in the whole code.

### 1.2 Bookings and requests

| Email | Where | Who | When | Written by | Off? | Sentences | Glued |
|---|---|---|---|---|---|---|---|
| The answer to a request and what follows: sent, accepted, declined, passed over, ran out, card problem, card reminder, cancelled unpaid, cancelled by host / customer / Connect, member booked, member not booked. Three branches each: ordinary, "call now", member. About 25 emails. | `src/lib/booking/emails.ts:135–452` `queueBookingEmails` | customer (about 14), host (about 11) | each step of a booking | web and helper (callers: `bookings.ts`, `jobs.ts`, `release.ts`, `membership/book.ts`); case b or c, sometimes a | The customer's "declined", "ran out", "passed over" are **cut from email** (plan 140): written, never sent, and kept as a message. So are "accepted / declined / ran out" for a "call now". | 112 | heavily: `Hi {name},`, `{n}-minute`, amounts, day and time, `HOLD_NOT_CHARGE`, a stored English reason put into the text |
| "This email puts it into your calendar." / "…takes it out of your calendar." (short emails with a calendar file) | same file | the person who acted | accepted, moved, cancelled | web / helper | Runs (the person's switch `calendarEmails` is on by default) | in the 112 | name, day and time in the subject |
| Your payment for a call did not go through (customer) / The payment for your call did not go through (host) | `src/lib/booking/emails.ts:90–132` `queueOwedEmails` | customer, host | a "call now" payment fails after the call | web / helper (`payments/pay-after.ts`) | on | 12 | amounts, name, time |
| You have a new call request / You have N new call requests | `src/lib/booking/jobs.ts:108–122` | host | new requests, gathered | helper, case c | on | 8 | the count changes the subject by hand; ID-check lines from `HOST_ID_WORDS.inEmail…` |
| A time was kept for you / taken away / proposed | `src/lib/booking/kept-words.ts:69–86`, written by `tell` in `kept-times.ts:246, 295` | customer | host keeps or removes a time | web, case b | on | 10 | name, day and time |
| Another time proposed / none of them / taken back | `src/lib/booking/proposal-words.ts:361–362, 398–401`, `tell` in `proposals.ts:137, 300` | customer or host | "Propose another time" | web, case b | on | 6 | name, times |
| A call moved: proposed, moved, none, taken back, ran out; invitation sent | `proposal-words.ts:468–478, 501`, `tell` in `move-call.ts:189, 370, 409` | the other person | "Move this call" | web, case b; "ran out" by the helper, case c | on | 8 | name, old and new time |

About 44 emails, about 155 sentences.

### 1.3 Calls

| Email | Where | Who | When | Written by | Off? | Sentences | Glued |
|---|---|---|---|---|---|---|---|
| Tomorrow: your call with X | `src/lib/notifications/reminders.ts` `writeCallReminders` | both people | a day before | helper, case c | **Cut from email** (plan 140): the phone notification stays | 13 for all four | name, time, the "paid" note, the footer with the stop link |
| You have a call with X today at 2:00 PM EST | same; subject from `reminder-rules.ts:49` (`hourReminderSubject`) | both people | 60 to 30 minutes before | helper | **on**: the only reminder still sent | | time written with fixed "en-US" |
| Your room is open: call with X | same | both people | the room opens | helper | cut from email | | |
| A request for a call runs out soon | same, `writeRequestReminders` | host | before a request runs out | helper | cut from email | | |
| You are not taking calls on APP at the moment (2 texts) / Your hosting on APP is paused again | `src/lib/missed-calls/words.ts:44–80`, sent at `missed-calls.ts:184, 341` | host | two missed booked calls; away for `AWAY_DAYS` days with requests run out | helper, case c | on | 20 | a list glued with ", and ", names, times, a count that changes the words |

There is no email that is only a receipt for one call: I found none. The "accepted" email and the
call's page carry the amounts.

### 1.4 Receipts and money to a host

| Email | Where | Who | When | Written by | Sentences |
|---|---|---|---|---|---|
| We sent you your earnings: X / We are sending… / We tried… | `src/lib/payments/uncollected-words.ts`, sent at `uncollected.ts:311, 425–427` (`tell`) | host | the helper collects for her | helper | 40 |
| We could not send your earnings | same file (`couldNotSendWords`) | host | a send fails | helper | in the 40 |
| You have X waiting at APP | same file (`earningsReminderWords`), `earnings-reminders.ts:65` | host | earnings wait | helper | 9 |
| A payment to your bank came back | `payments/earnings-words.ts:70–90`, `payout-came-back-words.ts`; `payout-came-back.ts:93–95`, `own-account-came-back.ts:115–117` (`tell`) | host | Stripe reports it | helper (from Stripe's news) | 30 |
| You can now receive payments (plan 175) | `payments/payouts-ready-rules.ts:47–49`, `payouts-ready-round.ts:72` | host | Stripe approves | helper | 4 |
| Your highest price was changed | `src/lib/profiles/top-price-email.ts`, `profiles/emails.ts:85`, called at `profiles.ts:349` | host | the founder lowers her ceiling | web (admin), case b | 10 |

About 8 emails, about 95 sentences. All carry amounts.

### 1.5 Memberships

All in `src/lib/membership/emails.ts` (485 lines, about 211 sentences, 30 places that write an
email: 19 to the member, 11 to the host), plus the reminder.

| Function (line) | Who | When | Notes |
|---|---|---|---|
| `queueReceiptEmail` (48) | member | a month is paid | a receipt: amounts, dates |
| `queuePaymentFailedEmail` (64) | member | a month's payment fails | pieces about the bank's reason are glued |
| `queuePausedEmail` (101) | member, host | paused (3 causes) | **line 144 makes the host's text by rewriting the member's English**: `.replace("you cancelled it","they cancelled it").replace("your bank","their bank").replace("your card","their card")`. `PAUSED_WHY` (`member-words.ts:50–52`) **cuts the English start "Paused, because " off a sentence by its length**. |
| `queueCanResumeEmail` (153) | member | he may resume | |
| `queueHostTakesCallsAgainEmail` (175) | member | host is back | |
| `queueEndedEmail` (198) | member, host | ended | a stored English reason is glued in; the 14-day note (`fourteen-days.ts:186–`, about 10 sentences, legal) goes into this email |
| `queuePayBackEmail` (219) | member | money goes back | `payBackReasonFor` is an English look-up |
| `queueInvitedEmail` (244) | the invited customer | host invites | "You are invited to join X's inner circle" |
| `queueInvitationOverEmail` (262) | customer, host | invitation ends | |
| `queueJoinedEmail` (289) | host | he joined | two texts (paid by Connect / own account) |
| `queueRenewalStoppedEmail` (302) | member, host | renewal stopped | |
| `queueRenewalBackEmail` (329) | member, host | renewal back on | about 10 texts |
| `queueLowerPriceEmail` (354) | member | price lowered | |
| `queueLessTimeOfferEmail` (384), `…OutcomeEmail` (403) | member; then member and host | host offers less time | |
| `queueMoreTimeOfferEmail` (426), `…AcceptedEmail` (442), `…OutcomeEmail` (463) | member; then member and host | host offers more time | |
| `queueOfferOffEmail` (475) | member | offer withdrawn | |
| The month reminder: "…renews soon", "…: an offer to answer before your month ends", "…will be paused when your month ends" | member | before the month ends | `src/lib/notifications/membership-reminders.ts` (177 lines, about 31 sentences), helper, case c. **Its words are read again at sending** (section 8). |

About 36 emails, about 250 sentences. Written by web requests (join, offers, cancelling) and by the
helper (charging, pausing, the reminder). Almost every one says what is held, taken, given back or
lost, so almost every one carries agreed money wording (section 9).

### 1.6 Refunds

All in `src/lib/refunds/emails.ts` (249 lines, about 63 sentences). None has a "Hi" line or a footer.

| Function (line) | Who | When | Written by | Notes |
|---|---|---|---|---|
| `queueRequestEmail` (79) | host | a customer asks | web, case b | the deadline has 7 forms; "Reason: Connection issue." / "Something else."; quotes the customer's own note |
| `queueRequestReminder` (109) | host | no answer yet | helper | |
| `queueAnswerEmail` (131) | customer | host answers | web, case b | "full refund" / "partial refund: no more than X is charged" / "no refund"; the row labels come from `refunds/requests.ts:435` (English, marked part 5) |
| `queueAutoAnswer` (162) | customer and host | the app decides by itself (plan 77) | web / helper | the text is `autoNotice` of `quality-member/words.ts:121`: **already sentences of the area `refund`**, the email asks for them in English |
| `queueClosedEmail` (185) | customer | request closed | helper | |
| `queueRefundEmail` (199) | customer | money went back | web / helper (`payments/actions.ts`) | amount |
| `queueTimeBackEmail` (223) | member | member time went back | web / helper (`membership/give-back.ts`) | minutes |

About 9 emails.

### 1.7 Disputes and money owed

| Emails | Where | Who | Written by | Sentences |
|---|---|---|---|---|
| A bank dispute began; "choose what happens" (host); it ended: closed, won, lost | `src/lib/disputes/words.ts` (230 lines): `beganWords`, `choiceWords`, `endedWords`; sent by `tell` in `disputes/record.ts:229, 235` | host, customer | helper (Stripe's news), case c | about 85 for people (129 with the founder's) |
| Money owed and taken back: owed, taken at once, taken, cancelled, leftover, objected, answered, notice again, refund owed / waiting / taken / cancelled / settled, counted by hand, fell away, counted twice, share restored, lowered | `src/lib/disputes/takeback-words.ts` (617 lines, 38 subject lines): about 18 functions for the host; sent by `tell` in `disputes/takeback.ts:261–266, 1989` | host | helper and web (admin actions) | about 200 for the host (349 with the founder's) |

`lostWords` is held equal, by a test, to a sentence of the area `owed`. `reasonWords`
(`disputes/status.ts:104`) is an English look-up, marked part 5. These emails carry objection
deadlines and amounts: legal wording.

### 1.8 Reports, pauses, profile decisions

| Email | Where | Who | Written by | Sentences |
|---|---|---|---|---|
| Your report R-… has been looked at | `src/lib/safety/reports.ts:396`; what was found may be one of 3 sentences in `stand-in-words.ts:121–126` | the reporter | web (admin), case b | 6 |
| A reminder of the APP rules | `reports.ts:444`; quotes a rule's title and text from `RULES` | the reported person | web (admin), case b | 5 + the rule |
| Your APP account is paused | `reports.ts:524`; the reason (`because`) comes from `auto-pause-rules.ts:78, 89, 102` | the person | web (admin) or helper (automatic pause) | 8 |
| Your ratings on APP are low | `auto-pause-rules.ts:95–97`, sent at `auto-pause.ts:185` | the person | helper | 6 |
| A face check before your calls | `safety/face-words.ts:129–145`, sent at `face-check.ts:137` | host | web / helper | 8 |
| The ID you used belongs to another account | `safety/identity-words.ts:78–90`, sent at `id-claims.ts:68` | the account's holder | helper (Stripe's news) | 6 |
| Your page is approved / declined / suspended | `profiles/decision-email.ts`, `profiles/emails.ts:69`, called at `profiles.ts:417, 496` | host | web (admin), case b | 17 |
| A connected account was taken off (2 texts) | `profiles/emails.ts:25–60`, called at `profiles.ts:920` | host | web (admin), case b | 10 |
| Your country on APP has changed | `profiles/hosting-words.ts:139–141`, `tell` in `profiles/move.ts:338` | host | helper | 4 |

About 12 emails, about 75 sentences for people.

### 1.9 Messages

`tell()` in `src/lib/messages/messages.ts` (130 lines) writes one row in `messages` and one email
with the same subject and words, and adds its own end: "Read it in the app" (or other link words), a
link, and `You can read every message from APP under "Messages" in the app:`. About 2 sentences of
its own. 17 places call it, in 10 files (they are named in the tables above). One place writes the message row
without `tell`: `booking/emails.ts:332`.

A message between a host and a customer sends **no email**: only a phone notification
(`new_message`).

### 1.10 Following, "Notify me", the quiet host: all three are OFF today

| Email | Where | Who | Why off | Sentences |
|---|---|---|---|---|
| X is available now on APP | `src/lib/follows/emails.ts:182` `announceAvailable` | follower | no postal address: `followEmailsOn()` is false (`follows/rules.ts:108–112`), and follower emails are the founder's "off" | 4 + a 3-line footer with the postal address |
| X wrote in their diary | `follows/emails.ts:238` `announcePosts` | follower | same | 2 + footer |
| X has a time open: … / X has N times open ("and N more") | `src/lib/waits/rules.ts:160–177`, `tell` in `waits/waits.ts:282` with `noEmail: !address` | the person who pressed "Notify me" | no postal address. The message row and the phone notification are still written. | 6 |
| Your page is still here | `src/lib/profiles/quiet-host-rules.ts:70–82`, `quiet-host-email.ts` | a US host quiet 45 days | no postal address | 5, with "Advertisement. To stop emails like this:" |

All by the helper, case c. About 20 sentences. Also off: emails about a changed agreement (the
founder's decision; `agreement-notice…` keys are cut at sending).

### 1.11 Projects, contributions, tips (website only)

All in `src/lib/contributions/emails.ts` (373 lines, about 124 sentences, 15 subject lines).

| Function (line) | Who | When |
|---|---|---|
| `queueAgreementEmail` (55) | giver | he agreed to a monthly contribution. **Quotes the ticked box word for word, by its version** (`agreementBox`, `contributions/wording.ts:70`). |
| `queueHoldEmail` (84) | giver | a tip or contribution is held ("This email is your receipt."); 2 texts |
| `queuePaymentFailedEmail` (116) | giver | a payment fails |
| `queueNothingChargedEmail` (163) | giver | let go; reasons from `whyLetGo` |
| `queueRefundEmail` (197) | giver | given back; 2 texts |
| `queueAccountPausedEmail` (242), `queueCarriesOnEmail` (262) | giver | his contribution pauses / carries on |
| `queueEndedEmails` (286) | giver, host | ended (reasons from `whyEnded`; the host for 5 of them) |
| `queueProjectEndedEmail` (314) | giver | the project ended |
| `queueNewContributorEmail` (327) | host | a new tip or contribution; 2 texts |

About 16 emails. Written by web requests and by the helper (`contributions/charge.ts`,
`contributions/refund.ts`).

### 1.12 Deleting an account

| Email | Where | Who | Written by | Sentences |
|---|---|---|---|---|
| You deleted your APP account | `src/lib/profiles/delete-words.ts:277–300` `deletedEmail`, sent at `closing.ts:109` | the person | web, **case a** | 20 |
| Your details have been removed from APP | `delete-words.ts:308–` `removedEmail`, sent at `profiles/wiping.ts:749` | the address as it was | helper | 10 |
| Your APP account has been closed | `profiles/closing.ts:75–79` (the text stands in the code, not in a words file) | the person | web (admin), case b | 7 |

One thing to know: `wiping.ts:608` empties the person's `language` when the details are removed. The
last email (`wiping.ts:749`) is written in a later step. So its language must be read **before** the
wipe, or it goes out in English.

### 1.13 The founder's own notices (stay English)

About 45 emails, about 300 sentences. They go to admin addresses. Places:
`safety/reports.ts:264, 514, 533, 627, 686`; `safety/face-check.ts:125`;
`safety/auto-pause-rules.ts` (`founderSubject`, `founderText`, `founderAlready`, three kinds);
`missed-calls/words.ts:84` (`founderEmail`); `quality-member/save.ts:73`;
`payments/refund-tries.ts:217`; `disputes/record.ts:244` with `appealWords`, `lateWords` and the
founder's `beganWords`/`endedWords`; about 16 `…ForFounder` functions in
`disputes/takeback-words.ts` (callers `takeback.ts:281, 330, 531, 656, 824, 827, 910, 1011, 1068,
1266, 1389, 1623, 1769, 1805, 1841, 2004, 2164, 2251`); `tellFounders`
(`projects/picture-steps.ts:21`; callers `contributions/emails.ts:365`, `missed-calls.ts:187`,
`profiles/photo.ts:483`, `projects/checks/services.ts:76`, `projects/pictures.ts:131`,
`projects/queue.ts:204, 280`); the test email of `src/app/admin/outbox/actions.ts:15`.

Two files mix both kinds: `disputes/words.ts` and `disputes/takeback-words.ts` hold the host's
words and the founder's words side by side. A builder moves only the host's and the customer's.

### 1.14 Totals

| Group | Emails (about) | Sentences (about) | For people |
|---|---|---|---|
| Sign-in | 3 | 11 | done |
| Bookings and requests | 44 | 155 | to do |
| Calls (reminders, missed calls) | 7 | 33 | to do |
| Money to a host | 8 | 95 | to do |
| Memberships | 36 | 250 | to do |
| Refunds | 9 | 63 | to do |
| Disputes and money owed | 27 | 285 | to do |
| Reports, pauses, profile decisions | 12 | 75 | to do |
| Following, "Notify me", quiet host | 4 | 20 | to do, off today |
| Projects, contributions, tips | 16 | 124 | to do |
| Deleting an account | 3 | 37 | to do |
| `tell`'s own end, footers | – | 6 | to do |
| **For people, in all** | **about 165** | **about 1,150** | 3 done |
| The founder's notices | about 45 | about 300 | stay English |

---

## 2. The shared email frame

**There is none.** No function builds "an email". Each writer glues its own text.

- **Layout**: plain text only. `src/lib/notifications/amazon-send.ts` sends `Body: { Text: … }` with
  UTF-8 and nothing else. There is no HTML anywhere. So there is **no text direction to set**:
  Arabic, Hebrew, Persian and Urdu are laid out by the mail program from the letters themselves.
  (Mixed lines, such as a Latin name or a web address inside an Arabic sentence, are then ordered by
  the mail program; that is to be looked at once on a real phone.)
- **The greeting**: `` `Hi ${name},` `` stands in bookings, reminders, memberships, follower emails,
  profile decisions, missed calls, deleting. Refund emails have none. The last deleting email says
  "Hello," because the name is gone.
- **Footers**: three shapes.
  1. Plain: `` `—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}` `` (booking, contributions, deleting…;
     each file has its own copy).
  2. Reminders: the same plus `To stop reminder emails: <link>` (`reminderFooter`,
     `src/lib/notifications/unsubscribe.ts`).
  3. Follower emails: three lines with the postal address, `/following`, and the stop link.
  The "Notify me" email ends with `Stop telling me about X:` and `APP · address`; the quiet-host
  email with "Advertisement. To stop emails like this:" and the address line.
- **"Stop these emails" links**: four kinds, `"reminders" | "follows" | "wait" | "marketing"`
  (`unsubscribe.ts`), each also as `List-Unsubscribe` headers for the mail program's own button. The
  page the link opens is done (area `email-choices`, piece 4l).
- **`tell()`'s end**: see 1.9.
- **A subject** is a sentence glued in code like the body. No prefix is added. It is stored finished.
- **The sender's name**: `fromAddress()` in `amazon-send.ts`: the setting `EMAIL_FROM`, or
  `` `${APP_NAME} <notifications@connect.example>` ``. Replies go to `SUPPORT_EMAIL`. The name is the
  app's name: nothing to translate.
- **A calendar file** goes as an attachment `invite.ics`.

For part 5 this means: the frame is about **six sentences** ("Hi {name},", "Hello,", the footer
line, the stop line, `tell`'s two lines) that should stand once, in one area, and be used by every
piece.

---

## 3. How the receiver's language can be known when an email is written

`src/lib/language-kept.ts` (193 lines) has what is needed:

- `languageOfAccount(userId)` (line 144): reads `user.language`, returns English if there is none,
  if the language is closed, or on an error. It never holds an email back. It makes its own
  database read.
- `languageToWriteIn(kept, open)` (line 135): the same rule without a read: give it the person's
  row (`{ language }`) and the list of open languages. There is **no exception for a founder**: a
  founder who chose a closed language is written to in English.
- `languageOfSignUp(headers, userId)` (line 160): for the moment of sign-up.
- The open languages come from `switches()` (`src/lib/safety/switches.ts:103`), which accepts the
  open database step as its reader.

The three cases:

- **(a) For the signed-in person, in a web request.** Rare: the "You deleted your account" email,
  some booking emails to the person who pressed. The request already knows the language
  (`languageOfAsker`). But the same function usually also writes to the other person, so in practice
  case (a) uses the same look-up as (b).
- **(b) For another person, in a web request.** Most emails. The writer already loads that person's
  row for the name, the address and the time zone. `language` is one more column in the same read,
  then `languageToWriteIn(person, open)`.
- **(c) By the helper.** The same: every helper writer loads the receiver's row. The helper can read
  the open languages once per round. `words()` reads its files from disk and works in the helper
  (`src/lib/words.ts:8–11` says so; the helper has 160 MB).

**Where a person's time zone is already looked up for an email** (the language goes beside it):

| File : line | For |
|---|---|
| `src/lib/booking/emails.ts:49` (`people`) | all booking emails |
| `src/lib/booking/jobs.ts:101` (whole row) | new requests |
| `src/lib/booking/kept-times.ts:235, 292` | kept times |
| `src/lib/booking/move-call.ts:123, 167, 186, 361, 362, 402` | moved calls |
| `src/lib/booking/proposals.ts:134, 290` | proposals |
| `src/lib/notifications/reminders.ts:57, 104–106` (whole rows) | reminders |
| `src/lib/notifications/membership-reminders.ts:134` | month reminder |
| `src/lib/membership/emails.ts:37` (`peopleOf`) | membership emails |
| `src/lib/membership/fourteen-days.ts:420` | 14-day note |
| `src/lib/contributions/emails.ts:40` (`partsOf`) | contribution emails |
| `src/lib/refunds/emails.ts:29` (`peopleOf`) | refund emails |
| `src/lib/disputes/record.ts:159` | dispute emails |
| `src/lib/follows/emails.ts:66` | follower emails |
| `src/lib/missed-calls/missed-calls.ts:176` | missed-call emails |
| `src/lib/notifications/check-in-notices.ts:31` | check-in notice (no email) |
| `src/lib/waits/waits.ts` (uses `wait.timeZone`) | "Notify me" |

About 20 places in 16 files. Where a whole `user` row is selected, the language is already at hand.

**The day and the time.** `whenFor(person, moment)` (`booking/emails.ts:35–36`) writes with a fixed
`"en-US"`. It is called about 60 times in about 20 files (refunds 12, memberships 10, bookings 7,
disputes 6, contributions 5, moved calls 4…). Two more fixed-American places: `hourReminderSubject`
(`notifications/reminder-rules.ts:49`) and `timeLine` (`waits/rules.ts:166`). A helper that writes a
moment in a language exists already: `whenSaid(reader, moment, written)` in
`src/lib/disputes/when-said.ts` (piece 4h). It also knows the rule "English while the sentence still
waits for its translation".

**Amounts**: `moneyText` (`src/lib/home/money.ts:12`) is used as it is. **Lengths**: `timeWords`
(`membership/rules.ts:442`) and `lengthWords` (`booking/rules.ts:470`) are English functions; the
area `lengths` exists for screens.

---

## 4. The outbox

- **Table** `email_outbox` (`src/db/schema.ts:194`). Columns: `id`, `to`, `kind`, `subject`, `body`,
  `dedupeKey` (unique), `headers` (JSON text; they are **sent** as the email's headers),
  `calendarFile`, `status` (queued / sending / sent / failed), `attempts`, `firstTriedAt`,
  `nextAttemptAt`, `leaseUntil`, `expiresAt`, `sentAt`, `bouncedAt`, `deliveredAt`, `providerId`,
  `lastError`, `createdAt`.
- **The text is stored finished**: subject and body, as words. There is **no column for the
  language** and **no column for facts**.
- **Writing**: `src/lib/email.ts` (127 lines). `queueEmail(tx, …)` for an event's email, with a key,
  in the event's own database step (a second writing with the same key does nothing).
  `sendEmail` / `sendEmailInBackground` for sign-in emails, limited per address and kind.
- **Sending**: the helper, `deliverEmails` in `src/lib/notifications/delivery.ts` (425 lines): 20 at
  a time, up to 6 tries (after 1 min, 5 min, 30 min, 2 h, 8 h), at most 50 a day to one address. A
  retry sends the **same stored words**: an email is never written again.
- **Dropped at sending**: `cutFromEmail(key)` (plan 140) and `noLongerWanted(email)`. Both decide by
  the **key**, with three exceptions that read the words (section 8).
- **Kept**: two years, then subject, body and address are emptied (`src/lib/retention.ts`). A sign-in
  email's link is emptied as soon as it is sent.
- **The founder's page** `src/app/admin/outbox/page.tsx` (81 lines, English): the latest 50 emails
  with subject, receiver, time, status, last error. It shows the **body only while nothing is really
  sent**; live, only the status. So the founder will see subjects in other languages there. That is
  what the plan says: a written email keeps its words.

---

## 5. Phone notifications

**The server keeps an event, not words.** Table `phone_notices` (`schema.ts:284`): kind, variant,
event key, the thing it is about. The words are chosen when it is sent.

- **The words**: `src/lib/notifications/phone-words.ts` (109 lines). The title is always the app's
  name. One body sentence per kind:

| Kind | Body | To |
|---|---|---|
| `now_request` | Someone is asking for a call now. | host |
| `requests_waiting` | You have a new request for a call. | host |
| `request_expiring` | A request for a call runs out soon. | host |
| `request_answered` | Your request for a call has an answer. | customer |
| `reminder` | You have a call coming up. / You have a call tomorrow. / You have a call soon. / The room for your call is open. | both |
| `card_failed` | Your card needs your attention for one of your calls. | customer |
| `refund_asked` | A refund was asked for after one of your calls. | host |
| `refund_answered` | Your refund request has an answer. | customer |
| `refund_decided` | A refund request on one of your calls was decided by APP's app. (the same words stand a second time in `quality-member/words.ts:103`) | host |
| `membership_needs_you` | A membership of yours needs your attention. | member |
| `connect_wrote` | APP has written to you. / A time you asked about has opened. | both |
| `kept_booked` | A time you kept was booked. | host |
| `new_message` | You have a new message. | both |
| `check_in` | You have a reminder. | host |
| `host_available` | A host you asked about is available now. | customer |

  19 bodies. Two more sentences are shown inside the app after a touch: `WROTE_OPENED` ("APP has
  written to you. The message is in your email, and on your Messages page on the website.") and
  `NOTICE_OVER` ("That notification is no longer open."). **21 sentences**, none glued, none with a
  name, an amount or a time. That is on purpose: nothing private on a locked screen.
- **Where they are written**: `queueNotice` in `src/lib/notifications/phone-notices.ts:119` (786
  lines); 19 callers in 9 files (`booking/bookings.ts`, `booking/emails.ts`, `booking/jobs.ts`,
  `membership/emails.ts`, `refunds/emails.ts`, `reminders.ts`, `check-in-notices.ts`,
  `waits/waits.ts`, and `queueNewMessage` / `queueConnectWrote` in the file itself).
- **Where the words are chosen**: **one line**, `phone-notices.ts:566`:
  `const words = noticeWords(row.kind, row.variant);` inside `deliverPhoneNotices`, run by the
  helper. The row carries `userId`.
- **The push code**: `src/lib/notifications/expo.ts` (131 lines), Expo's service, on only when
  `PHONE_NOTICES === "on"`.
- **How the receiver's language can be known**: the table `app_phones` (`schema.ts:255`) keeps no
  language, and `registerPhone` is given none. The account's language (`user.language`) is one join
  away from `row.userId`. So: `languageToWriteIn` on the account, at line 566. That is case (c). The
  phone's own language setting is not known to the server at that moment, and the plan does not ask
  for it.
- **What the apps write themselves** (none of it uses `useWords` yet):
  - `mobile/src/lib/phone-notice-rules.ts`: three "Your phone will now ask whether APP may send you
    notifications…" sentences (`WHY.host`, `WHY.customer`, `WHY.writer`) and `OVER`.
  - `mobile/src/lib/phone-notices.ts:58–61`: three Android channel names, "Calls right now", "My
    calls", "Messages", made when the app starts. They show in the phone's own settings.
  - `mobile/src/lib/phone-notices.ts:325`: the body of a local notification, "Someone is asking for
    a call now."
  - 8 sentences. The app knows its own language, so these are ordinary app sentences.

---

## 6. Calendar files and invitations

**What is written into a calendar entry** (`src/lib/calendar/ics.ts`, 198 lines):

- the title `Call with {other person} (APP)` (`calendarTitle`, line 58);
- one sentence, `To move or cancel this call, open it on APP.` (`CALENDAR_SENTENCE`, line 55);
- the call's page as the place; the organiser's name is the app's name;
- a stand-in when the other person has no name: "your host" / "your customer" (line 66).

Two sentences and two stand-ins. The same two are used everywhere:

| Way | Where | For whom | State today |
|---|---|---|---|
| A file inside an email (`invite.ics`) | `calendar/way.ts` (`calendarFileFor`), written by `booking/emails.ts` | each of the two people, for a booked call | **Runs.** A person can switch it off (`user.calendarEmails`, on by default). Case b or c. |
| The "Add to calendar" button: a file (`call.ics`) and web links for Google and Outlook | `calendar/button.ts`, `src/lib/call-page/calendar-file.ts` | the signed-in person | Runs. Case a: the request knows the language. |
| A connected Google calendar | `calendar/google.ts:120–123, 174` | the person | **Off** by the setting `GOOGLE_CALENDAR` (plan 145) |
| A connected Outlook calendar | `calendar/microsoft.ts:97–100` | the person | **Off** (`OUTLOOK_CALENDAR`) |
| An Apple feed to subscribe to | `calendar/feed.ts:143–149` | the person | **Off** (`APPLE_CALENDAR`) |

The code for the three off ways is still there, and the helper still runs its round
(`runCalendarRound`, `calendar/round.ts:136`).

The plan says: a call already on a Google or Outlook calendar keeps its words. So an entry is written
once, in the receiver's language at that moment, and not rewritten when the language changes. When
the call moves, the entry is written again (in the language of that moment).

`src/app/calendar/done/page.tsx` (the page after connecting) showed no English sentences to my quick
look; I did not read it whole.

---

## 7. The app's own notices that are written once and kept

- **"From Connect" messages** (table `messages`, `schema.ts:3593`: subject, body, path, key). Written
  by `tell()` and by `booking/emails.ts:332`. Shown **as they were written**: the website's page
  (`src/app/messages/page.tsx:117–141`) and the apps' door (`src/lib/app-door/connect-messages.ts:45–47`)
  pass each through `storedSaid` (`src/lib/home/messages-words.ts:126`), which translates only one
  sentence, "This message was removed." (`profiles/wiping.ts:417, 433` writes it over a message).
  Both places carry the mark "plans/171, part 5".
  So part 5 makes them be **written** in the receiver's language. Old ones stay English. Nothing has
  to change on the two pages.
- **Emails cut by plan 140** are still written as rows and, for a customer's "no", as a message. So
  their words matter even though no email goes out.
- **A reason kept on a record and put into a later email**: `booking.endedReason` (English, compared
  with fixed English strings in `booking/emails.ts`), a membership's ending reason, a pause's
  `because`. Parts 2 to 4 translate these when shown; an email must do the same when it quotes one.
- **Phone notifications**: nothing kept as words (section 5).
- **Calendar entries**: kept on the person's own calendar (section 6).
- **Messages between a host and a customer**: written by people, never by the app. I found no line
  written by the app inside a conversation.

---

## 8. Checks that read English words

### 8.1 `membershipReminderProblem`, exactly

`src/lib/notifications/membership-reminders.ts:161–177`, called from
`src/lib/notifications/delivery.ts:242` just before a month reminder is sent:
`membershipReminderProblem(monthId, email.subject, email.body)`.

It works out again what a reminder would say today, and compares that with the **stored English
words**:

1. If the month had a pause by the host: the body must **contain the sentence**
   "Time you have not used by then goes back to your card." (`UNUSED_GOES_BACK`, line 81).
2. The subject must **end with** the fixed English words of its kind (`SUBJECT_END`, line 35):
   " renews soon", ": an offer to answer before your month ends", or " will be paused when your
   month ends".
3. The body must **contain** each "fact" sentence of `factsOf` in English:
   - renewal: `Your next payment: $X for N minutes`;
   - offer: `go on with N minutes a month for $X` and the link part `?offer=<id>`;
   - pause: `Your membership is paused then, because <reason>.` (the reason is English text from
     `standing()`).

A reminder in Spanish would fail 1, 2 and 3 and never be sent. **This must change first.**

**The facts it could compare instead** (all are known when the reminder is written):

- the kind: renewal, offer or pause;
- for a pause: the reason as a code, not as words;
- for a renewal: the month's total in cents and the minutes;
- for an offer: the offered minutes, the offered total in cents, the offer's id;
- whether "unused time goes back" was said (the month had a host pause).

Nothing is stored beside the email today. Ways to keep the facts, for the builder to choose:

- a new column on `email_outbox` for a short line of facts (and, if wanted, the language). This
  needs a database change, so the founder is asked before the shared database is changed;
- not the `headers` column: those are sent out with the email;
- not the key alone: the key `month-reminder:<monthId>` must stay one per month.

### 8.2 Every other place that reads an email's or a notice's text again

| Where | What it reads | Is it English words? |
|---|---|---|
| `src/lib/profiles/quiet-host-email.ts:102` | the body must contain the postal address line `APP · <address>` | No: an address. It keeps working if the line is written unchanged in every language. |
| `src/lib/waits/waits.ts:384` (`waitEmailProblem`) | the body must contain the postal address | No, same. |
| `src/lib/profiles/wiping.ts:355` | finds emails whose body holds the link `/h/<handle>` | No: a link. |
| `src/lib/membership/emails.ts:144` | makes the host's sentence by replacing English words in the member's | **Yes.** |
| `src/lib/membership/member-words.ts:51–52` | cuts "Paused, because " off by its length | **Yes.** |
| `src/lib/booking/emails.ts` | compares `booking.endedReason` with "the host is no longer available", "declined by the host" and others | **Yes** (a stored reason, not the email). |
| `src/lib/quality-member/words.ts:190` | `.replace(" and ", " or ")` | **Yes**, small; inside sentences that part 4 already moved. |
| `src/lib/home/messages-words.ts:126` (`storedSaid`) | compares a message's text with "This message was removed." | Yes, on purpose. |
| `delivery.ts:96`, `provider-events.ts:56` | only whether the body is empty | No. |

Keys are made from ids, never from words. I found none made from words.

---

## 9. Sentences shared with screens, and agreed wording inside emails

### 9.1 Sentences an email shares with a screen that is already in an area

| Sentence or piece | Where it is today | Used by which email |
|---|---|---|
| "Your bank shows a held amount as pending: that is a hold, not a charge." (`HOLD_NOT_CHARGE`, `booking/request-words.ts:179`) | areas `request-words` / `card-terms` | booking emails |
| The automatic refund notice (`autoNotice`, `quality-member/words.ts:121`) | area `refund` (already whole sentences in every language) | `queueAutoAnswer` |
| The ticked box of a monthly contribution (`agreementBox`; `agreementBoxSaid` exists beside it) | area `contribution-terms` | `queueAgreementEmail` |
| The pause reasons (`PAUSED_WHY`) and membership reasons (`membershipReasonSaid`, `reason-words.ts:98`) | areas `membership`, `membership-reasons` | paused, ended, pay-back emails |
| The 14-day note | area `fourteen-days-terms` holds the screen's words; the email's note (`fourteen-days.ts:186`) is its own English | ended email |
| The ID-check lines (`HOST_ID_WORDS.inEmail…`, `identity-words.ts:148`) | area `id-check` | new-request email |
| "lost" in a dispute (`lostWords`) | area `owed`, held equal by a test | dispute email |
| Refund row labels ("The call itself", "The time added during the call (n)") | area `refund` | refund answer email |
| The button's name in "press "…" on your home page" (`MISSED_CALLS_WORDS.button`) | area `calls-pause` | missed-call emails |
| "This message was removed." | area `messages` | – |
| Lengths ("30 minutes", "30-minute") | area `lengths` | many |
| The "stop these emails" page | area `email-choices` | the link's target |
| Reminder choices | area `reminders` | – |

Where a sentence already has an area, the email should ask that area for it and not get a second
copy. Where a screen says "you" and the email says the same in the past tense, they are two
sentences.

### 9.2 Agreed or legal wording inside emails

These emails say what a person agreed to, what is charged, held, given back or lost, or set a
deadline. By the plan's rule their wording sits in areas of its own ending in "-terms", and
`docs/for-the-lawyer.md` gets a line in the same change (plan 171 is its section 116; `areas.ts` has
about 193 areas today, about 40 of them "-terms").

| Emails | What is legal in them |
|---|---|
| Membership: receipt, failed payment, paused, ended, pay-back, renewal stopped / back, offers, the month reminder, the 14-day note | what renews and when, what is taken, "expires and is not paid back", the 14 days |
| Contributions and tips: the agreement email, the hold receipt, failed, nothing charged, refund, ended | the quoted box, by version; "This email is your receipt." |
| Bookings: accepted, card problem, card reminder, cancelled, the "payment did not go through" pair | the hold, the cut-off, what cancelling costs |
| Refunds: the request with its deadline, the answer, the automatic decision | the deadline to answer, how to object |
| Disputes and take-backs | objection deadlines, what is taken from earnings |
| Deleting: both emails; "account closed" | what is kept and for how long, what deleting does not cancel |
| Follower, "Notify me" and quiet-host emails | the "Advertisement" line, the postal address, the stop link (US law on advertising email) |
| Earnings: collected, came back, waiting | the 25-cent collection charge |

One lawyer question follows from part 5 as a whole: **which language of a notice counts** when an
email that sets a deadline or confirms an agreement is sent in a translation. Section 116, point 6,
already speaks of "notices we owe"; part 5 needs its own point there.

---

## 10. Check scripts and unit tests that pin email or notification text

**Check scripts** (`scripts/`, 144 files). 120 of them read the outbox. Counting lines that name an
email's subject or look into its body (`subject`, `.body.includes(`, `.body ===`,
`.text.includes(`), in scripts that read the outbox, the messages or the phone notices:
**107 scripts, about 777 lines**. The count is rough: some of these lines pin a message on a screen,
not an email.

The largest: `app-delete-check` 40, `home-check` 34, `notifications-check` 26,
`dispute-takeback-check` 22, `language-check` 21, `contribution-check` 21, `accounts-check` 19,
`membership-journey-check` 18, `projects-hidden-check` 17, `project-journey-check` 17,
`face-check-check` 17, `app-calls-check` 17, `kept-for-case-check` 16, `tip-check` 15,
`owed-check` 15, `booking-check` 15, `app-requests-check` 15, `app-home-check` 14,
`move-call-check` 13, `dispute-answers-check` 13, `dated-notes-check` 13, `agreements-check` 13,
`membership-check` 12, `disputes-check` 12, `call-notes-check` 12, `app-conversations-check` 12.
Then 15 scripts with 8 to 11 lines, 35 with 3 to 7, and 31 with 1 or 2.

How they pin: most find an email with `like(subject, "%…%")` and then `body.includes("…")`. Some
compare a whole subject or body (`booking-check.ts:170, 172, 199`; `follow-emails-check.ts:189, 496`).

Calendar files: `booking-check` 22 lines, `calendar-connect-check` 21, `move-call-check` 14,
`notifications-check` 9, and 9 more scripts with 1 to 4.

Phone notices by kind (no words): 25 scripts, 1 to 9 lines each.

**What this means**: these scripts use English accounts. They keep passing as long as each **English
email stays the same to the letter** when its sentences move into an area. That is the rule parts 1
to 4 worked by. Where a glued text must be cut into whole sentences, the English result must come
out the same.

**Unit tests** (295 test files in `src`, 46 in `mobile/src`). Files that hold email, notification or
calendar words, with the number of tests in each (`it(` / `test(` lines):

| File | Tests |
|---|---|
| `src/lib/disputes/takeback-words.test.ts` | 55 |
| `src/lib/waits/rules.test.ts` | 36 |
| `src/lib/notifications/amazon.test.ts` | 27 |
| `src/lib/profiles/delete-words.test.ts` | 25 |
| `src/lib/disputes/page-words.test.ts` | 24 |
| `src/lib/disputes/words.test.ts` | 23 |
| `src/lib/safety/identity-words.test.ts`, `safety-words.test.ts`, `disputes/owed-words.test.ts` | 19 each |
| `src/lib/follows/rules.test.ts`, `mobile/src/lib/phone-notice-rules.test.ts` | 18 each |
| `src/lib/missed-calls/words.test.ts` | 16 |
| `src/lib/payments/uncollected.test.ts` | 14 |
| `src/lib/quality-member/words.test.ts`, `safety/auto-pause-rules.test.ts` | 13 each |
| `src/lib/notifications/reminders.test.ts`, `calendar/button.test.ts` | 10 each |
| `src/lib/calendar/ics.test.ts` | 9 |
| `phone-words.test.ts`, `payouts-ready-rules.test.ts`, `earnings-words.test.ts`, `booking/kept-time-areas.test.ts` | 8 each |
| `quiet-host-rules.test.ts`, `booking/proposal-words.test.ts` | 6 each |
| `payout-came-back-words.test.ts`, `earnings-reminder-rules.test.ts` | 5 each |
| `profiles/decision-email.test.ts` | 4 |
| `sign-in-emails.test.ts`, `top-price-email.test.ts`, `unsubscribe-words.test.ts`, `calendar/microsoft.test.ts` | 3 each |

About 33 files, about 450 tests; not every test in them pins words. **The three biggest email files
have no unit test at all**: `booking/emails.ts`, `membership/emails.ts`, `contributions/emails.ts`,
and `refunds/emails.ts` has none either. Their words are pinned only by the check scripts, which
need a database.

---

## 11. Marks left by parts 1 to 4 that say "part 5"

`git grep "part 5"` gives 221 lines in `src` and `mobile/src`. About 147 belong to other plans (145,
161, 151, 153, 75, 78, 46, 164, 69). For plan 171:

**44 lines name 171 and "part 5" on the same line, in 28 files:**

| File | Marks | What waits |
|---|---|---|
| `src/lib/booking/kept-words.ts` | 6 | the message and email words of a kept time |
| `src/lib/booking/proposal-words.ts` | 4 | the message and email words of a proposal and a moved call |
| `src/lib/booking/move-call.ts` | 3 | the same, where they are written |
| `src/lib/booking/proposals.ts`, `kept-times.ts` | 2 each | the same |
| `src/lib/safety/identity-words.ts` | 2 | the ID-check emails and the lines put into the new-request email |
| `src/lib/quality-member/words.ts` | 2 | the host's phone notice; the email copy of the automatic notice asks for English |
| `src/lib/profiles/move.ts`, `hosting-words.ts` | 2 each | the "country changed" message |
| `src/lib/share-link.ts` (:31) | 1 | `shareSentence`, "Book a one-on-one video call with me: {link}" |
| `src/lib/safety/stand-in-words.ts`, `face-words.ts`, `face-check.ts` | 1 each | report and face-check emails |
| `src/lib/refunds/requests.ts` (:435) | 1 | the row labels in the refund answer email |
| `src/lib/profiles/delete-words.ts` (:267) | 1 | both deleting emails |
| `src/lib/payments/earnings-words.ts` | 1 | the "came back" email |
| `src/lib/missed-calls/words.ts` (:44) | 1 | the missed-call emails |
| `src/lib/membership/rules.ts`, `member-words.ts`, `fourteen-days.ts` (:186) | 1 each | pay-back reasons, `PAUSED_WHY`, the 14-day note in the ending email |
| `src/lib/disputes/status.ts`, `record.ts` | 1 each | `reasonWords`; the dispute messages |
| `src/lib/contributions/wording.ts` (:69) | 1 | the box quoted in the confirming email |
| `src/lib/booking/host-notes.ts` | 1 | a message's words |
| `src/lib/app-door/booking.ts` (:105), `app-door/membership.ts` (:441) | 1 each | a moment "written where the emails write it" |
| `src/lib/app-door/connect-messages.ts` (:45), `src/app/messages/page.tsx` (:117) | 1 each | messages shown as written |

**About 30 more lines mean plan 171's part 5 without naming 171 on the line**, in about 25 files:
`booking/kept-time-areas.test.ts:79`, `kept-words.ts:13`, `proposal-words.test.ts:63, 133`,
`proposal-words.ts:32`, `call-page/refund-words.ts:64`, `disputes/owed-words.test.ts:315`,
`owed-words.ts:24, 144`, `page-words.test.ts:50, 459`, `page-words.ts:26`,
`home/id-check-words.ts:17`, `invite-words.ts:17`, `kept-time-words.ts:9`, `home/refund-words.ts:16`,
`membership/fourteen-days-words.ts:17`, `reason-words.ts:67`, `payments/earnings-box-words.ts:25`,
`earnings-words.ts:16`, `quality-member/words.ts:12, 116`, `refunds/said.ts:7`,
`safety/face-sentences.ts:12`, `face-words.ts:12`, `identity-words.test.ts:127`,
`identity-words.ts:8, 147`, `safety-words.test.ts:335`, `stand-in-words.ts:14`.

**About 74 marks in about 45 files. None in `mobile/src`.** Several of the test lines are tests that
say "this stays English until part 5": they must be turned round, not only deleted.

---

## 12. A proposal for cutting part 5 into pieces

Kept to the plan: no new email, no new feature, nothing translated, every language still closed.

### 12.1 What must come first (one piece, alone): "5a, the ground for emails"

1. **The reminder check compares facts, not words** (section 8.1). `membership-reminders.ts:161–177`,
   `delivery.ts:242`, and where the facts are kept. If a new column is chosen, the founder is asked
   before the shared database changes.
2. **The receiver's language beside the time zone.** One small function that takes a person's row and
   the open languages (it is `languageToWriteIn`), and one way for a database step or a helper round
   to read the open languages once. Each look-up of section 3 then adds the column `language`; the
   look-ups themselves belong to the pieces below, because they sit in the pieces' files.
3. **A moment in a language.** `whenFor(person, moment)` gets a twin that takes the language, built
   on `whenSaid` (`disputes/when-said.ts`). In its own file, so that no piece has to change
   `booking/emails.ts` for it. Also `hourReminderSubject` and `timeLine` later, in their pieces.
4. **The frame sentences in one area**: "Hi {name},", "Hello,", the footer line, the stop-reminders
   line, `tell`'s two lines. Files: a new words file, `messages/messages.ts` (so `tell` takes a
   language), `notifications/unsubscribe.ts` (`reminderFooter`).
5. **The names of the new areas**, written into `src/words/areas.ts` once, so that the pieces do not
   all change that file. (Or, as in part 4, a join at the end collects them.)

About 15 sentences. Website and helper.

### 12.2 Pieces that can then be built side by side

Each piece owns its files. No two pieces touch the same file.

| Piece | Files it owns | Sentences (about) | Runs in | Notes |
|---|---|---|---|---|
| **5b Bookings, requests, reminders** | `booking/emails.ts`, `booking/jobs.ts`, `notifications/reminders.ts`, `notifications/reminder-rules.ts` | 180 | website, helper | the stored `endedReason` comparisons; `HOLD_NOT_CHARGE` from its area; the ID-check lines; plural by hand in "N new call requests"; calendar short emails |
| **5c Kept, proposed and moved times** | `booking/kept-words.ts`, `proposal-words.ts`, `kept-times.ts`, `proposals.ts`, `move-call.ts`, `host-notes.ts` | 25 | website, helper | all through `tell`; 17 marks go |
| **5d Memberships** | `membership/emails.ts`, `notifications/membership-reminders.ts` (the words; the check is already on facts), `membership/member-words.ts`, `membership/rules.ts` (pay-back reasons), `membership/fourteen-days.ts` (the note) | 250 | website, helper | the biggest. The `.replace` at line 144 and the cut-by-length at `member-words.ts:51` become sentences of their own. Mostly "-terms". It could be cut in two (member's emails, host's emails) only if the file is first split in two. |
| **5e Refunds** | `refunds/emails.ts`, `refunds/requests.ts` (labels), `quality-member/words.ts` (the email copy, the host notice) | 65 | website, helper | the automatic notice already has its sentences |
| **5f Bank disputes** | `disputes/words.ts`, `disputes/record.ts`, `disputes/status.ts` | 85 | helper | only the host's and the customer's words; the founder's stay |
| **5g Money owed and taken back** | `disputes/takeback-words.ts`, `disputes/takeback.ts` | 200 | helper, website (admin) | only the host's words; 16 founder functions stay |
| **5h Money to a host** | `payments/uncollected-words.ts`, `uncollected.ts`, `earnings-words.ts`, `earnings-reminders.ts`, `payout-came-back-words.ts`, `payout-came-back.ts`, `own-account-came-back.ts`, `payouts-ready-rules.ts`, `payouts-ready-round.ts`, `profiles/top-price-email.ts` | 95 | helper | amounts everywhere |
| **5i Contributions, tips, projects** | `contributions/emails.ts`, `contributions/wording.ts` | 125 | website, helper | website only (the stores' rule). The quoted box: by its version; `agreementBoxSaid` exists for today's. |
| **5j Safety, pauses, profile decisions, deleting** | `safety/reports.ts` (3 emails to people), `auto-pause-rules.ts` (the warning, the three `because`), `face-words.ts`, `face-check.ts`, `identity-words.ts`, `id-claims.ts`, `stand-in-words.ts`, `missed-calls/words.ts`, `missed-calls.ts`, `profiles/emails.ts`, `decision-email.ts`, `delete-words.ts`, `closing.ts`, `wiping.ts` (line 749), `hosting-words.ts`, `move.ts` | 150 | website (admin), helper | the last deleting email needs the language read before the wipe; the "account closed" text moves out of the code |
| **5k Emails that are off: following, "Notify me", quiet host** | `follows/emails.ts`, `waits/rules.ts`, `waits/waits.ts`, `profiles/quiet-host-rules.ts`, `quiet-host-email.ts` | 20 | helper | off until a postal address. The address line must stay unchanged in every language (two checks read it). "Advertisement" is legal wording. Can be last. |
| **5l Phone notifications, server** | `notifications/phone-words.ts`, `phone-notices.ts` (line 566 and `noticeFor`), `expo.ts` | 21 | helper, apps' door | one area; the account's language at sending |
| **5m Phone notifications, apps** | `mobile/src/lib/phone-notice-rules.ts`, `mobile/src/lib/phone-notices.ts` | 8 | apps | channel names; whether Android renames a channel that exists is to be tried on the test phone |
| **5n Calendar** | `calendar/ics.ts`, `way.ts`, `button.ts`, `google.ts`, `microsoft.ts`, `feed.ts`, `round.ts`, `call-page/calendar-file.ts` | 4 | website, helper | 5b hands it the language through `calendarFileFor`: agree the one new argument before both start |
| **5o The share sentence** | `share-link.ts` | 1 | website, apps | the host sends it to others: in **her** language, a choice to write down. **Taken out on 29 December 2026** with the menu's line "Copy link with a sentence" (the founder; `plans/87-share-menu.md`): the area "share" no longer exists |

**Then a join**: `src/words/areas.ts` if not done in 5a, `docs/for-the-lawyer.md` (one point per
piece with "-terms" wording), the marks of section 11 taken out (the two "shown as written" marks
become plain comments), the tests that say "English until part 5" turned round, and the check
scripts run.

Where pieces meet:
- 5b and 5n share `calendarFileFor`'s signature.
- 5b, 5d, 5e each call `queueNotice`: they only pass an event, so 5l does not touch them.
- 5d's ended email carries the 14-day note: both sit in 5d.
- 5e's automatic notice and 5l's `refund_decided` say the same sentence in two files: one should
  ask the other's area.
- 5j owns `wiping.ts`; nobody else needs it.

### 12.3 What needs no work

- The founder's about 45 notices and the founder's Emails page: stay English.
- The two pages that show "From Connect" messages: they show what was written.
- Old emails, old messages, calendar entries already made: keep their words.
- The outbox, retries, plan 140's cuts: decide by key, untouched (except 8.1).
- The 107 check scripts: untouched as long as the English stays to the letter.

### 12.4 Questions for the founder or the lawyer (not decided here)

1. A new column on the outbox for the reminder's facts: allowed? (A change to the shared database.)
2. An email that sets a deadline or confirms an agreement, sent in a translation: which wording
   counts? (Lawyer; section 116.)
3. `shareSentence`: in the host's language? (The people she sends it to may read another.)
4. The contribution agreement email quotes the box "by its version": the old versions exist only in
   English. Quote old ones in English?

---

## Found, not counted

- `HOST_ID_WORDS.inEmail`, `inEmailPending`, `inEmailNoTries` (`identity-words.ts:148–`): lines put
  into the new-request email. Counted roughly inside 5b.
- The reasons `whyLetGo`, `whyEnded` in `contributions/emails.ts`: counted inside the file's 124.
- `otherPersonNamed` ("your host" / "your customer") is used in email subjects too.
- `refunds/emails.ts` `deadline` has 7 forms; counted as inside the 63.
- The counter did not run over `proposal-words.ts` email lines, `waits/rules.ts`, `reports.ts`,
  `stand-in-words.ts`, `hosting-words.ts`, `messages.ts`, `unsubscribe.ts`: their numbers are by eye.

## What I did not open

- `src/lib/disputes/takeback.ts` (over 2,200 lines): only the lines that write an email.
- `src/lib/disputes/takeback-words.ts` and `disputes/words.ts`: function names, subjects and the
  counter; not each sentence. The split "host / founder" in sentences is an estimate.
- `src/lib/safety/reports.ts`, `face-check.ts`, `id-claims.ts`, `auto-pause.ts`: only around the
  email lines.
- `src/lib/contributions/emails.ts` and `membership/emails.ts`: read, but not every variant text
  counted one by one.
- `src/lib/payments/uncollected.ts`, `earnings-reminders.ts`, `payouts-ready-round.ts`,
  `own-account-came-back.ts`, `refund-tries.ts`: only the call lines.
- `src/app/calendar/done/page.tsx`, `src/lib/calendar/google.ts`, `microsoft.ts`, `feed.ts`,
  `round.ts`: only the lines with the title and the sentence.
- The apps: `mobile/src/lib/now.tsx`, `straight-in.ts`, `ui/pieces.tsx`, `requests/now-box.tsx`,
  `app/room/[id].tsx`, `app/now.tsx`, `app/dev/notices.tsx`. They touch ringing and notifications;
  their on-screen words belong to parts 2 to 4.
- The check scripts: counted by pattern; I read lines of four of them (`notifications-check`,
  `booking-check`, `follow-emails-check`, `membership-check`).
- `docs/for-the-lawyer.md` section 116: found, not read whole. I did not confirm its last point
  number.
- `plans/145` beyond its overview.
- Whether Stripe's own emails (receipts Stripe sends) are switched on: not looked at; they are not
  the app's.
- Nothing was run: no test, no script, no build.
