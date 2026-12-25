# Plan 171, part 4 ("everything else a person sees"): the inventory

Written on 25 December 2026 from the worktree `agent-a5131ad080597bb7f`, branch `feat/languages-4-inventory`,
cut from `011240fe` (part 3 built up to pieces 3r to 3u). Read-only: nothing in the repository was changed but
this file.

**How the counts were made.** The same way as for parts 2 and 3. A small counting script (kept outside the
repository) went over every file under `src` and `mobile/src` and counted text that looks like English a person
can read (quoted sentences, text between tags, thrown sentences), leaving out class names, keys, imports, log
lines and programmer messages. A file that `src/words/areas.ts` already reads was marked as done. Then the
words files of part 4 were read (about 40 files), the big pages by their sentence lines, and every place that
says "part 4" in the code was listed (214 marks in 106 files). Every number below is "about". The script
counts low where a sentence stands on its own line between tags and high in logic files, so the counts were
corrected by eye. The true totals are more likely 10 to 15 percent higher than lower.

**What counts as done.** A sentence is done when it is read through an area of `src/words/areas.ts` (website),
through `useWords` or `wordsNow` (apps), or thrown as a `Refusal` whose sentence stands in an area ending
"-refusals". Everything else a person can read is still to do, and is counted here.

**Not opened whole** (only their sentence lines were listed): `src/lib/membership/charge.ts`, `months.ts`,
`payback.ts`, `calls.ts`, `ending.ts`, `src/lib/contributions/charge.ts`, `src/lib/disputes/takeback.ts`,
`record.ts`, `proof.ts`, `src/lib/safety/reports.ts`, `src/lib/refunds/requests.ts`, the door files, the big
pages (`src/app/host/project/page.tsx`, `src/app/contributions/[id]/page.tsx`, `src/app/disputes/[id]/page.tsx`,
`src/app/debts/[id]/page.tsx`), and the phone screens. **Not opened at all** (part 5, only named in section
4.2): the email files, the notification words and the calendar files.

Paths are from the repository's own folder. "Door" means the addresses for the phone apps under
`src/app/api/app/` and their files under `src/lib/app-door/`. Line numbers are those of 25 December.

---

## 0. Eight things that are true of all of part 4

1. **Most of part 4 stands in server words files, as in part 3.** About 1,075 sentences in server words files,
   about 255 refusals thrown by server code, about 400 written inside the website's pages, about 25 in the
   door, and about 90 written inside the apps. In all about 1,850.
2. **Nothing of part 4 is an area yet, with one exception.** `src/words/areas.ts` has about 125 areas. None is
   for memberships, messages, refunds, bank disputes, money owed, reports, blocks, the face check, a paused
   account, deleting an account, the connection check, projects or contributions. The exception is the tip
   box, moved by piece 2p (`tip`, `tip-terms`, `tip-refusals`: about 64 sentences, done). The tip's own pages
   are not done.
3. **Parts 2 and 3 already left their marks.** 214 places in 106 files say "part 4" for this plan
   (`git grep -n "part 4" -- src mobile/src`, without the other plans' "part 4"). Most are on shared screens:
   the receipt (`src/lib/call-page/results-words.ts`, 21 marks), the end of a call (`end-words.ts`, 10), a
   call's page (`call-page/words.ts`, 9), a request (`booking/request-words.ts`, 9), Insights
   (`posts/words.ts`, 9). There, part 4 fills in what was left in English on purpose.
4. **The words files are the old kind.** Objects with functions that glue English around a moment, an amount
   or a name: `MEMBER_WORDS`, `MEMBER_BOOK_WORDS`, the membership's `HOST_WORDS` and `HOST_APP_WORDS`,
   `CONVERSATION_WORDS`, `REFUND_WORDS`, `AUTO_WORDS`, `DISPUTE_WORDS`, `OWED_WORDS`, `REPORT_WORDS`,
   `BLOCK_WORDS`, `FACE_WORDS`, `STAND_IN_WORDS`, `DELETE_WORDS`, `APP_CHECK_WORDS`. They are read in about
   680 places in 95 code files, about 265 places in 14 unit tests, and about 175 places in 17 check scripts.
   With the agreed sentences and the connection words, 24 of the 128 check scripts read part 4's words.
5. **None of part 4's refusals knows its sentence yet.** Part 4 has its own error classes, and all of them are
   plain errors that carry finished English: `MembershipError` (93 throws), `ProjectError` (67),
   `ContributionError` (56), `ReportError` (27), `RequestError` (26), `FaceCheckError` (20),
   `ReportPictureError` (8), `ChoiceError` (4), `BlockError` (2), and 26 `BookingError` thrown by a member's
   booking. About 255 of these are read by a person. The rest (about 60 in memberships alone, and nearly all
   96 `MoneyError`, the 24 `DebtError`, `KeepError`, `OwedError`, `ByHandError`) are read only by the founder
   or the helper and stay English. Messages give their refusals back as words, not as throws.
6. **The apps draw what the door sends.** No screen of part 4 in the apps uses `useWords` or `wordsNow` for its
   own subject. The apps hold about 90 sentences of their own; about 25 of them are the same three ("Not
   found", a line under it, "Back") written again in eight screens. So for the apps part 4 is mainly: every
   door answer gets `language`.
7. **36 of the door's 99 addresses never read `language`; about 25 of them are part 4's.** They are, under
   `src/app/api/app/`: `memberships`, `memberships/[id]`, `memberships/[id]/[step]`,
   `hosts/[handle]/member-book`, `host/membership`, `host/membership/change`,
   `host/membership/members/[id]/[step]`, `conversations`, `conversations/[id]`, `conversations/[id]/[step]`,
   `conversations/alerts`, `conversations/count`, `messages`, `messages/shown`, `calls/[id]/refund`,
   `calls/[id]/refund/[step]`, `calls/[id]/quality`, `hosting/disputes/[id]`, `hosting/disputes/[id]/choose`,
   `hosting/owed/[id]`, `hosting/owed/[id]/object`, `report`, `report/saved/[reference]/block`,
   `account/delete`, `connection-test`. The other 11 are not part 4's subject (`start`, `phones`,
   `phones/end`, `phones/notice`, `photos/[id]`, `posts/seen`, `posts/[id]/pressed`, `hosts/[handle]/visit`,
   `account/accounts/[id]/host-videos`, and the two calendar addresses, which belong to part 5).
   **Door files with no language at all** that are part 4's: `membership.ts`, `host-membership.ts`,
   `conversations.ts`, `connect-messages.ts`, `connect-message-rules.ts`, `refund.ts`, `disputes.ts`,
   `disputes-shown.ts`, `owed.ts`, `report.ts`, `delete-account.ts`. **Door files that take a language but
   still hand part 4's sentences over in English, with a mark:** `booking.ts`, `calls.ts`, `earnings.ts`,
   `home.ts`, `insights.ts`, `now.ts`, `people.ts`, `requests.ts`, `results.ts`, `more-time.ts`,
   `host-page.ts`.
8. **About a fifth of part 4 is website only, and stays so.** Projects, contributions, the diary and the tip's
   own pages have no screen in the apps (about 360 sentences). A few more sentences on shared screens name a
   contribution, a tip or a project (about 30). They go into website-only areas, as `tip`, `account-web`,
   `statement` and `earnings-web` did. Memberships are different: the apps have membership screens, behind
   the founder's switch for memberships in the apps (`src/lib/membership/app-switch.ts`), and today every
   membership sentence reaches the app through the door. Whether the membership areas are sent by the door
   only or also packed into the apps is to decide before the first membership piece starts.

---

## 1. By screen

### 1.1 Memberships, a customer's side

| | Files | About |
|---|---|---|
| Server words | `src/lib/membership/member-words.ts` (481 lines): `MEMBER_WORDS` (about 215), `MEMBER_BOOK_WORDS` (22), `PAUSED_WHY` (12 endings after "Paused, because"), `NOT_CHARGED` (11 endings after "Nothing was charged, because") | 260 |
| | `src/lib/membership/wording.ts`: `agreementSentences` (6) and `agreementBox` (the tick) | 7 |
| | `src/lib/membership/fourteen-days.ts`: the member's sentences about cancelling inside 14 days (lines 112 to 127, 183 to 193, 236 to 247, 573, 574). About 12 more lines here are the founder's and stay | 14 |
| | `src/lib/profiles/host-page-words.ts` (`memberUnusedBack`, `membershipStateWords`, `membershipLinkWords`), `src/lib/home/words.ts` (`MEMBER_REQUEST_LABEL`, `HOME_LIST_WORDS.paying`), `src/lib/home/membership-total.ts`, `src/lib/membership/part-words.ts` ("10 min member time + $6.67") | 17 |
| Refusals | `src/lib/membership/join.ts` (a member's half, about 15), `ending.ts` (about 18), `book.ts` (25, as `BookingError`), `rules.ts` (8), `offers.ts` (4), `part-call.ts` (4), `cards.ts` (3), `months.ts` (1) | 78 |
| Website | `src/app/memberships/[id]/page.tsx` (409 lines, 2 of its own), `actions.ts` (1), `pay/page.tsx` (1) | 4 |
| | `src/app/h/[handle]/membership/page.tsx` (11: "Its 24 hours are over.", "The host took it back.", "This invitation is no longer open"), `card-form.tsx` (10, the card step) | 21 |
| | `src/app/h/[handle]/book/page.tsx` and `actions.ts` (a member's booking screen: all English, marked) | 4 |
| | `src/app/h/[handle]/page.tsx` (the membership lines on a host's page) | 12 |
| | `src/app/page.tsx` ("My member time", "left until", "Book", "Book a time with {name}"); `src/components/invitation-pop.tsx`, `month-total.tsx`, `seller-line.tsx` | 9 |
| | `src/app/api/membership/invitation/route.ts` (1), `src/app/api/memberships/[id]/sync/route.ts` (3) | 4 |
| Door | `src/lib/app-door/membership.ts` (417 lines, hands `MEMBER_WORDS` on), `host-page.ts:287,288` (2 of its own), the four addresses named in section 0 (3) | 5 |
| Apps | `mobile/src/app/memberships/[id].tsx` (3: "Not found", "There is no membership here, or it is not yours.", "Back"), `memberships/index.tsx` ("Open") | 4 |
| | `mobile/src/app/member-book/[handle].tsx` ("My booking", "Open my booking", "Your booking may or may not have been made…", "Full details", "Try again") | 9 |
| | `mobile/src/app/h/[handle].tsx` (12 membership lines written in the screen: "You are invited to join {name}'s inner circle", "A time for members only", "with your membership"), `mobile/src/home/sections.tsx` ("My member time", "Book") | 14 |
| | `mobile/src/memberships/invitation-box.tsx`, `mobile/src/lib/membership-rules.ts` (draw what the door sends) | 0 |

In all about 460.

Special:
- **Glued.** Nearly every long sentence of `MEMBER_WORDS` is given in pieces around a moment and around bold
  words: "…The invitation is open until " + moment + ". Nothing is charged unless you join."; `held`,
  `timeLeft`, `receipt`, `receiptPlaces`, `payBack`. `PAUSED_WHY` and `NOT_CHARGED` are lower-case endings
  put after a beginning. `fourteenAsked` puts a beginning in front of another sentence. `payBack` puts the
  STORED reason of a pay-back at the end of its line.
- **Counts, dates, amounts, names.** Minutes and hours of member time (`timeWords` in `rules.ts:390` writes
  "2 hours 30 minutes" by hand, "hour" or "hours" by a test on 1); the month's price; the day a month ends;
  the host's name. One place fixes American dates (`member-words.ts`, "en-US").
- **English the code compares or stores.** `book.ts:427` (`error.message === WRONG_MONTH`), `book.ts:438`
  (`!== OUT_OF_DATE`), and `endAs(booking, error.message)` in the same file, which saves a refusal's English
  as the reason a booking ended. `rules.ts`: `payBackReasonFor` compares `reason === HOST_CANCELLED_REASON`
  and puts the host's name in; `monthEndReason`, `ENDED_BY_DISPUTE`, and the reasons in `ending.ts:109,207`
  ("the membership ended", "the host ended it") are saved and shown again. `fourteen-days.ts`:
  `FOURTEEN_DAYS_REASON` is saved. `src/lib/app-door/more-time.ts:45` tests a refusal for the English word
  "membership" (a net, kept on purpose by part 2).
- **Agreed, and for the lawyer.** (a) The six sentences and the tick a person agrees to when joining
  (`wording.ts`: the monthly renewal, the hold of 72 hours, cancelling). Their version,
  `MEMBERSHIP_WORDING_VERSION = "2026-12-24"`, is saved with the joining; `join.ts:261,306` refuses an older
  one. (b) The words about a call's charge that a member's booking shows: their version
  (`CARD_CONSENT_VERSION`) is sent by `src/app/h/[handle]/book/page.tsx:205` and `app-door/membership.ts:411`
  and compared in `book.ts:205`. (c) The four cancelling sentences of a member's booking
  (`member-words.ts:440` to `443`). (d) The 14-day sentences of `fourteen-days.ts` (a right by law in the EU
  and the UK). Each of these belongs in an area ending "-terms".

### 1.2 Memberships, a host's side

| | Files | About |
|---|---|---|
| Server words | `src/lib/membership/host-words.ts` (262 lines): `HOST_WORDS` (about 105) and `HOST_APP_WORDS` (25) | 130 |
| | `src/lib/people/people-words.ts` (what part 3 left of `CONTACTS_WORDS`: "Invited to your membership. The invitation is open until", "Take the invitation back", "Member since", "Manage membership", "Invite {name} to my membership", the notices) | 12 |
| | `src/lib/posts/words.ts:220` to `224` (Insights: "members' calls included", "tips included", "your member pays … each month"), `src/lib/visits/rules.ts:112`, `src/lib/safety/identity-words.ts:73` ("Confirm who you are before you offer a membership.") | 6 |
| Refusals | `join.ts` (a host's half: inviting, about 15), `ending.ts` (about 19), `rules.ts` (the price and time checks, 14), `offers.ts` (3) | 50 |
| Website | `src/app/host/membership.tsx` (311 lines), `membership-actions.ts`, `membership/page.tsx` ("My membership: what this change does"), `src/app/contacts/membership.tsx`, `src/app/contacts/actions.ts`; the jump link "Membership" in `src/app/host/page.tsx:257` | 9 |
| Door | `src/lib/app-door/host-membership.ts` (280 lines), `people.ts:152` to `187` (marked), `insights.ts`; the three addresses under `host/membership` | 2 |
| Apps | `mobile/src/app/host-membership/index.tsx` (6: "Not found", "There is nothing here for this account.", "Back", "Less time", "More time"), `change.tsx` (5), `mobile/src/memberships/member-row.tsx`, `member-steps.ts`, `mobile/src/lib/host-membership-rules.ts` | 11 |

In all about 220.

Special:
- **A name clash.** The membership's object is called `HOST_WORDS`, and so is the public host page's object in
  `src/lib/home/host-words.ts`, which is an area already. Nine files import the membership's one.
- **Glued.** Endings such as ", and does not renew." are put after a beginning (`host-words.ts:38` to `41`).
  "Nobody can be invited, join or resume" + " while your membership is off." (line 145).
- **Counts.** Plurals are made by hand in three places of `host-words.ts`: `people(n, "member keeps",
  "members keep")`, "{n} open invitation" or "invitations", "1 member". On the people list and on Insights:
  "1 member", "$40.00 a month".
- **Compared or stored.** `rules.ts`: `HOST_CANCELLED_REASON` is saved and compared (see 1.1).
  `src/lib/booking/calendar.ts:253`, `src/app/api/app/calls/[id]/[step]/route.ts:240` and
  `contacts/[key]/[step]/route.ts:153` pass a membership's own refusal on as finished English.
- **Agreed, and for the lawyer.** What a host is told before she changes or switches off her membership
  ("My membership: what this change does", the question "Switch your membership off?" with what her members
  keep), and what she is told before she ends one member's membership (plan 130). These tell her what money
  goes back, so they are wording a lawyer may want to see.

### 1.3 Messages

| | Files | About |
|---|---|---|
| Server words | `src/lib/conversations/words.ts` (123 lines): `CONVERSATION_WORDS` (42), `APP_CONVERSATION_WORDS` (4) | 46 |
| | `src/lib/conversations/read.ts:60` ("this person"), `src/lib/safety/kept-messages.ts:28` ("That message is no longer there.") | 2 |
| Website | `src/app/messages/page.tsx` (7: "Messages", "From {app}", "You have no messages.", "New", "Open", "These are your latest {n} messages."), `src/app/conversations/[id]/page.tsx` ("Conversation", "All messages"), `actions.ts` (1), `composer.tsx`, `src/components/write-to.tsx` (1) | 11 |
| Door | `src/lib/app-door/conversations.ts` (263 lines), `connect-messages.ts` (`CONNECT_MESSAGES_WORDS`, 4), the seven addresses under `conversations` and `messages` (1) | 5 |
| Apps | `mobile/src/app/conversations/[id].tsx` (7: "Not found", "There is no conversation here, or it is not yours.", "Back", "More", "{report} this message"), `mobile/src/app/(tabs)/messages.tsx` (3 lines for a screen reader), `mobile/src/messages/write-to.tsx` (2), `connect-messages.tsx`, `mobile/src/lib/conversation-rules.ts` | 12 |

In all about 75.

Special:
- **Glued.** "These are your latest " + number + " messages." is written around the number in the page. The
  apps' screen-reader lines are put together from a label, "New" and a full stop.
- **Counts and names.** How many messages in a row and how many letters are allowed (`CONVERSATION.inARow`,
  `maxChars`) stand inside refusals; the other person's name stands inside several.
- **Stored.** `MESSAGE_REMOVED = "This message was removed."` (`src/lib/profiles/wiping.ts:59`) is written
  into a message's own text in the database. The messages the app writes itself ("Connect wrote", in
  `src/lib/messages/messages.ts` and `src/lib/booking/kept-words.ts`) are written once, in the receiver's
  language: part 5.
- **Not sentences.** `src/lib/conversations/filter.ts` is the word filter. It knows English words only. That is
  a rule, not wording; it is named here so nobody takes it for a words file.
- **For the lawyer.** The sentences that say a message was held back by the filter, that a message can be
  reported, and that a paused account cannot write.

### 1.4 Tips (website only)

Done by piece 2p: `tip-words.ts` (49), `tip-terms-words.ts` (10), `tip-refusals.ts` (5).

| | Files | About |
|---|---|---|
| Website | `src/app/tips/new/page.tsx` (8: "Send a thank-you", "A thank-you for", ", once", "your host", "Please pick or type an amount.", "The next step asks for your card. Nothing is held until you have paid there."), `sure.tsx` (3), `src/app/tips/actions.ts` (4) | 15 |
| Refusals | `src/lib/contributions/tip-start.ts` (3) | 3 |
| Shared | the tip's reading of `src/app/contributions/[id]/page.tsx` ("My tip for {host}", ", once: a tip for", "This tip is complete."): counted in 1.5 | |
| Door, apps | none: a tip is made on the website | 0 |

In all about 20.

Special:
- `src/lib/contributions/tip-rules.ts` keeps English copies (`ENGLISH_TIP`, `ENGLISH_TIP_TERMS`) for exactly
  these pages; its own comment says "part 4 of that plan". Two places in it fix American numbers ("en-US").
- **Agreed.** `TIP_WORDING_VERSION = "2026-12-11"` is saved with a tip by `tip-start.ts`. The sentences
  themselves are already in the area `tip-terms`. The line under the amount ("The next step asks for your
  card…") is wording about money and belongs with them.
- `TIP_FOUNDER_WORDS` in `tip-box.ts` is the founder's and stays English.
- A host reads "Tip for the call" and "1 tip" in her earnings (`src/lib/payments/earnings-web-words.ts`, done
  by part 3); a customer reads "thank-you". See "found, not counted".

### 1.5 Projects, contributions and the diary (website only)

| | Files | About |
|---|---|---|
| A host's pages | `src/app/host/project/page.tsx` (419 lines) | 70 |
| | `posts/[id]/page.tsx` (25), `posts/[id]/pictures/route.ts` (14), `post-form.tsx` (3), `actions.ts` (10), `contribution-actions.ts` (5) | 57 |
| The diary | `src/app/h/[handle]/project/diary.tsx` (187 lines), `src/components/diary-picture.tsx` (1) | 26 |
| A contribution | `src/app/contributions/[id]/page.tsx` (254 lines) | 55 |
| | `card-form.tsx` (10), `new/page.tsx` (9), `src/app/contributions/actions.ts` (5) | 24 |
| Server words | `src/lib/contributions/wording.ts` (`summarySentences`, 9, and the tick `agreementBox`), `views.ts` (`endedWords`: 16 reasons a contribution ended) | 26 |
| Refusals | `src/lib/contributions/start.ts` (11), `refund.ts` (16), `rules.ts` (6), `monthly.ts` and `cards.ts` (4) | 37 |
| | `src/lib/projects/projects.ts` (8), `rules.ts` (7), `posts.ts` (6), `pictures.ts` (6), `picture-steps.ts` (1) | 28 |
| On other pages | `src/app/h/[handle]/page.tsx` (6 project lines), `src/app/host/page.tsx:258` (the jump link "Project") and `:901` to `913` ("My project", "You have no project at the moment."), `src/app/page.tsx:900` to `924` ("News from my hosts", "Read the diary"), `src/app/calls/[id]/results/page.tsx:349` to `354` ("is working on", "See the project"), `src/lib/profiles/move.ts:136` | 17 |
| Door, apps | none | 0 |

In all about 340.

Special:
- **Written in the pages.** This is the one group whose sentences stand mostly inside pages, not in a words
  file: about 250 of the 340.
- **Glued.** `src/app/contributions/[id]/page.tsx` builds most of its lines around amounts and moments: "was
  taken on", "of it was paid back to your card.", "This " + "tip" or "contribution" + " has ended.". The
  diary and the project page make plurals by hand (2 places each; the contribution page 3).
- **A shared sentence.** The reasons a picture is refused are already in the area `photo-refusals` (piece 3f);
  `src/lib/projects/copy.ts` still throws them in English for a diary's page, with a mark.
- **Compared or stored.** `refund.ts`: `NO_MORE_REFUNDS`, `COLLECTED_FOR_HOST`. `wiped-names.ts`:
  "A deleted project" is saved as a stand-in name and compared in `src/lib/disputes/evidence.ts:192`.
- **Agreed, and for the lawyer.** The nine sentences before a contribution and its tick
  (`src/lib/contributions/wording.ts`). `CONTRIBUTION_WORDING_VERSION = "2026-12-24"` is saved in
  `contributionAgreements` by `start.ts`. The ticks of older versions are kept by version, because the
  confirming email quotes the one a person agreed to: an older tick must stay as it was, in the language it
  was shown in.
- **Stays English.** `moderation.ts`, `queue.ts`, `child-safety.ts`, `checks/*`, `founder.ts`, and the charge
  and helper files: the founder and the helper only.

### 1.6 Refunds, and her answer

| | Files | About |
|---|---|---|
| Server words | `src/lib/call-page/refund-words.ts` (460 lines): `REFUND_WORDS` | 105 |
| | `src/lib/quality-member/words.ts` (the app's own answer after a bad connection: `AUTO_WORDS`, `autoNotice`, `spanWords`, `whenWords`) | 20 |
| | `src/lib/refunds/status-words.ts` (`REFUND_STATUS`, 5), `src/lib/quality/summary.ts` (`ENDED_WORDS`: 6 reasons a connection ended), `src/lib/home/refund-row.ts` (2: "{name} asked for a refund", "Answer by ") | 13 |
| Refusals | `src/lib/refunds/requests.ts` (16, `RequestError`), `rules.ts` (6), `give-back.ts` (6), `src/lib/call-page/refund.ts` (4), `answer-after.ts` (3) | 35 |
| Website | `src/app/calls/[id]/results/refund-request.tsx` ("Back"), `src/app/calls/[id]/results/page.tsx:59` to `63` (the labels of the connection record) | 3 |
| Door | `src/lib/app-door/refund.ts` (145 lines), `calls/[id]/refund/route.ts`, `refund/[step]/route.ts` (7 refusals of its own), `calls/[id]/quality/route.ts` (1) | 8 |
| Apps | `mobile/src/results/refund-box.tsx` (487 lines; 4 of its own: "Back", "Close"), `mobile/src/home/refund-rows.tsx` (1), `mobile/src/lib/refund-rules.ts` | 5 |

In all about 190.

Special:
- **Glued.** `answerLine` builds "full refund", "partial refund: no more than {x} is charged" or "no refund"
  and puts it after "Charge 2: ". `sureAnswerLine` and `sureAfterLine` put up to three pieces together
  around an amount. "Answer by " + moment. "{who} answered on " + moment + ":". "{name}: connected from " +
  moment + " until " + moment + "." The app's own answer glues "2 minutes and 10 seconds", "around minute 3"
  and "and at {n} other times".
- **Counts, dates, amounts, names.** Every line carries one: the amount held or charged, the moment to answer
  by, both people's names, minutes and seconds of a bad connection.
- **Compared or stored.** `src/app/api/app/calls/[id]/refund/[step]/route.ts:23` decides by
  `error.message === "Call not found."`. `src/lib/refunds/requests.ts` saves a placeholder in place of a
  request's texts after a year ("(Removed: the texts of a refund request are kept for one year, …)"). The
  app's own answer is saved as figures, not as words (`readAutoAnswer`), so it can be said in any language.
  The reason a customer picks ("connection", "other") is a key; what they type is their own.
- **Agreed, and for the lawyer.** The customer's sentence "…you can ask {host} for a refund until {moment}.
  {host} decides."; the questions before an answer about money is sent, which cannot be changed afterwards
  (`sureAnswerTitle`, `sureDecline`, `sureGiveBack`); the app's own answer with its reason, its evidence and
  where the evidence comes from (`AUTO_WORDS.source`, `autoNotice`). The founder's own labels of plan 173
  stand here: "Connection issue", "Call connection", "Full refund", "Partial refund", "No refund".
- **Stays English.** The founder's lines (answering in a host's place, closing a request) and the founder's
  table in `results/page.tsx:470` to `496`.

### 1.7 Bank disputes

| | Files | About |
|---|---|---|
| Server words | `src/lib/disputes/page-words.ts` (153 lines): `DISPUTE_WORDS` with `titleWords`, `openingWords`, `whereWords`, `chooseByWords`, `giveBackWords`, `chosenWords`, `answerWords`, `meansWords`, `homeWords` (a host's side only) | 45 |
| | `src/lib/disputes/status.ts`: `reasonWords` (10 reasons a bank gives, in lower case) | 10 |
| Refusals | `src/lib/disputes/choose.ts` (`ChoiceError`) | 4 |
| Website | `src/app/disputes/[id]/page.tsx` (483 lines): a few host lines ("A bank dispute", "Hosting"); the rest is the founder's view and stays | 3 |
| Door | `src/lib/app-door/disputes.ts` (202 lines), `disputes-shown.ts`, the two addresses under `hosting/disputes` | 1 |
| Apps | `mobile/src/app/hosting/disputes/[id].tsx` ("A bank dispute"), `mobile/src/lib/dispute-rules.ts` | 1 |

In all about 65.

Special:
- **Glued.** "Choose by " + day + ". If you do not choose by then, …"; "Your " + a link + " show when it can
  be collected."; a bank's reason in lower case is put inside a sentence.
- **Amounts and dates** in nearly every line: the disputed amount, the bank's fee, the day to choose by.
- **Agreed, and for the lawyer.** "Fight it" and "Give the money back" are a choice that is saved and cannot
  be changed, with the sentences that say what each means (`meansWords`, `giveBackWords`, `chooseByWords`).
- **Stays English.** `src/lib/disputes/proof.ts` (what is sent to the bank) and the founder's view.
  `src/lib/disputes/stopped-words.ts` is done already (the area `booking-refusals`).
- **Part 5.** `src/lib/disputes/words.ts` (230 lines) and `takeback-words.ts` (617 lines) are messages and
  emails to the host, the customer and the founder: only named.

### 1.8 Reports and blocks, "someone else took my call", the face check

| | Files | About |
|---|---|---|
| Server words | `src/lib/safety/report-words.ts` (161 lines): `REPORT_WORDS` (28), `REPORT_PICTURE_WORDS` (9); 3 founder lines at the end stay | 37 |
| | `src/lib/safety/reports.ts`: `REPORT_REASONS` (7 labels); `src/lib/posts/words.ts:66,67` (said above a report of a video) | 9 |
| | `src/lib/safety/block-words.ts` (`BLOCK_WORDS`) | 10 |
| | `src/lib/call-page/end-words.ts:157` to `259` (what part 2 left: "Report or block {name}", "You have blocked {name}.") | 20 |
| | `src/lib/booking/now-words.ts:134` to `142` ("Decline and block" with its question, "Block again") | 6 |
| | `src/lib/safety/stand-in-words.ts` (`STAND_IN_WORDS`; 3 founder lines stay) | 15 |
| | `src/lib/safety/face-words.ts` (`FACE_WORDS`; its email and 5 founder lines are not counted) | 28 |
| Refusals | `reports.ts` (8, `ReportError`), `blocks.ts` (2 `BlockError`, 2 saved reasons), `report-picture.ts` (5) | 17 |
| Website | `src/app/report/page.tsx` (1), `saved/[reference]/page.tsx` ("My report", "Your report is R-…", "Home"), `src/app/api/report/[reference]/picture/route.ts` (10) | 14 |
| | `src/app/face-check/page.tsx` (2), `face-check-steps.tsx` ("Loading…"), `liveness.tsx` (1), `src/app/api/face-check/start` and `finish` (3), `src/app/calls/[id]/call-room.tsx:804` | 8 |
| | `src/components/block-button.tsx`, `block-sure.tsx`, `src/app/api/bookings/[id]/answer/route.ts:33` (draw the words above) | 0 |
| Door | `src/lib/app-door/report.ts` (65 lines), the addresses `report` and `report/saved/[reference]/block` (1); marked places in `booking.ts:221,318`, `results.ts:56,175`, `now.ts:104,117`, `calls/[id]/ended/route.ts:39`, `bookings/[id]/[step]/route.ts:257`, `hosts/[handle]/[step]/route.ts:37`, `now/[step]/route.ts:82`, `calls/[id]/[step]/route.ts:144` | 1 |
| Apps | `mobile/src/app/report.tsx` (5: "Not found", "There is nothing to report from here.", "Back", "Done", "The message: “{quote}”"), `mobile/src/results/more-menu.tsx` (1), `mobile/src/app/room/[id].tsx:27` to `29` ("Do the face check", "I have done it: join the call") | 10 |

In all about 175.

Special:
- **Glued and counts.** "{n} future call" or "calls" is made by hand in `report-words.ts` (2 places),
  `block-words.ts` (2), `stand-in-words.ts` (2), `face-words.ts` (1). "R-" + the report's number.
- **Compared or stored.** `src/app/report/actions.ts:33` decides by `error.message === POST_NOT_FOUND`.
  `reports.ts:238` puts a reason's label, in lower case, into the founder's email.
  `stand-in-words.ts`: `standInReviewReason` saves an English sentence on a payment, and
  `standInReferenceOf` reads the report's number back out of it with a pattern (`/^A customer reported that
  someone else took this call \(R-(\d+)\)\./`). `STAND_IN_CONFIRMED` ("Someone else took this call.") and
  `STAND_IN_NOT_CONFIRMED` ("The host took this call.") are saved on a closed report and read again.
  `blocks.ts` saves two reasons a call or a request ended ("it can no longer go on", "the request could not
  go ahead"). `src/lib/booking/now-words.ts:289` tests a saved reason with `startsWith("a prepaid card
  cannot be used for a call now")`.
- **Website only inside it.** One reading of the block question says that a "membership or monthly
  contribution between you ends" (`end-words.ts`): the word "contribution" must not reach the apps.
- **Agreed, and for the lawyer.** (a) The face check's tick: "I have read this notice, and I agree that Amazon
  Web Services, for {app}, checks that I am a live person and compares my face with the picture from my
  identity check, as the notice describes." (`face-words.ts:45`), with the lines for the EU and the UK that
  say a person does not have to agree. The Face Check Notice itself is a legal document and stays English.
  (b) What a report does and what is kept of it (`REPORT_WORDS`, the picture, the number). (c) What a block
  costs: "One you can no longer cancel for free is charged in full", and that a membership ends. (d) The
  report "someone else took my call" and what it holds back (`STAND_IN_WORDS`).

### 1.9 A paused account, and the automatic pauses

| | Files | About |
|---|---|---|
| Website | `src/app/paused/page.tsx` (28 lines; all 5 sentences are written in the page: "Your account is paused", "Reason:") | 5 |
| Saved reasons | `src/lib/safety/auto-pause-rules.ts` (`AUTO_PAUSE_WORDS`: 3 reasons beginning "Paused automatically: …"), `src/lib/safety/reports.ts` (the title of a rule from `RULES` in `src/lib/terms.ts`; "An identity check gave an age under 18."), `src/lib/profiles/closing.ts` ("Your account was closed. {reason}", `DELETED_BY_OWNER`) | 7 |
| Door, apps | `src/lib/app-door/door-words.ts` ("Your account is paused.") is an area already | 0 |

In all about 12.

Special:
- **The hard spot is the saved reason.** The page prints `user.pausedReason` after "Reason:". That text is
  written in English at the moment of the pause, by the app or by the founder. What the app writes itself
  (the three automatic reasons, the under-18 line, a rule's title) can be looked up and said in the reader's
  language. What the founder types stays as typed.
- **Refusals elsewhere.** "Your account is paused, so you cannot …" is thrown in messages, contributions,
  projects and the face check; each is counted with its own group.
- **Part 5.** The emails about a pause and a warning in `auto-pause-rules.ts`, `reports.ts`,
  `closing.ts`, `src/lib/missed-calls/words.ts`. Part 3 already moved the box about missed calls.
- **For the lawyer.** The page tells a person their account is paused and why.

### 1.10 Money owed

| | Files | About |
|---|---|---|
| Server words | `src/lib/disputes/owed-words.ts` (239 lines): `OWED_WORDS` with `listEntryWords`, `titleWords`, `fellAwayWords`, `refundedWords`, `refundSumWords`, `byHandWords`, `overpaidWords`, `standingWords`, `disputeEntryWords`, `disputeOverpaidWords`, `leftoverWords`, `lostAtFirstWords` | 70 |
| | `src/lib/payments/collect.ts:61` to `67` (the lines for a closed and for a deleted account) | 2 |
| Website | `src/app/debts/[id]/page.tsx` (402 lines): a few host lines; the rest is the founder's and stays. `src/components/owed-parts.tsx`. The list "owed back" and the list of bank disputes under the earnings box (`src/app/host/earnings.tsx:219`) | 3 |
| Door | `src/lib/app-door/owed.ts` (158 lines), `earnings.ts:175,178` (marked), the two addresses under `hosting/owed` | 1 |
| Apps | `mobile/src/app/hosting/owed/[id].tsx` ("Money owed back"), `mobile/src/app/hosting/earnings.tsx:184,197` (marked), `mobile/src/lib/owed-rules.ts` | 1 |

In all about 75.

Special:
- **The most glued file of part 4.** A list entry begins with an amount and goes on with ": taken back." or
  ": called off. Nothing is taken." after a lead. "From " + day + ", {app} asks Stripe…". "(of which {x} was
  already taken …)". Almost no line is one whole sentence today.
- **Names Stripe.** Several host sentences say "your Stripe balance".
- **Agreed, and for the lawyer.** What is taken from a host's later earnings and from when, and her way to
  object (the address `hosting/owed/[id]/object`).
- **Stays English.** `takeback.ts` (24 `DebtError`), `owed-by-hand.ts`, `GIFT_NOT_SETTLED_SHORT`,
  `GIFT_NOT_CARRIED`: the founder and the helper.

### 1.11 Deleting an account

| | Files | About |
|---|---|---|
| Server words | `src/lib/profiles/delete-words.ts` (173 lines): `DELETE_WORDS`, the screen's sentences in lines 37 to 116 | 55 |
| | `src/lib/profiles/wiped-names.ts` ("A deleted account", "A deleted project": stand-in names), `src/lib/profiles/deleting.ts` ("your customer") | 3 |
| Website | `src/app/account/delete/page.tsx` (167 lines; 3 of its own, two of which name contributions, tips or projects), `actions.ts` | 3 |
| Door | `src/lib/app-door/delete-account.ts` (55 lines), the address `account/delete` | 0 |
| Apps | `mobile/src/app/delete-account.tsx` (179 lines; draws what the door sends), `mobile/src/lib/delete-rules.ts` | 0 |

In all about 60.

Special:
- **Glued and counts.** "Your call with {name} on " + moment + " is cancelled…"; "1 request …" or "{n}
  requests …" and "{count} member" or "members" are made by hand (2 places).
- **Compared or stored.** "A deleted account" and "A deleted project" are saved in place of a name and
  compared in `src/lib/disputes/evidence.ts:83,192`. `DELETED_BY_OWNER` is saved as the reason an account
  was closed.
- **Website only inside it.** The page's own lines about contributions, tips and a project ("Your project is
  taken down.") must stay out of the apps.
- **Agreed, and for the lawyer.** The tick "I understand that this cannot be undone." (`delete-words.ts:94`;
  `deleting.ts:207` refuses without it), and the long lines that say what is kept after deleting and for how
  long.
- **Part 5.** The two emails in lines 138 to 171.

### 1.12 The connection check

| | Files | About |
|---|---|---|
| Server words | `src/lib/connection/words.ts` (36 lines): `checkWords`, `APP_CHECK_WORDS` | 8 |
| | `src/lib/connection/answer.ts`: `WORDS` (four answers, each a title and a line) | 8 |
| Website | `src/app/connection-test/page.tsx` (3), `src/components/connection-test.tsx` (draws the words) | 3 |
| Door | `src/app/api/app/connection-test/route.ts` (refusals of its own) | 3 |
| Apps | `mobile/src/app/connection-check.tsx`, `mobile/src/room/connection-check.tsx`, `connection-run.ts`, `mobile/src/lib/connection-rules.ts` | 0 |

In all about 22.

Special:
- **The apps read these words straight from the website's folder.** `mobile/src/lib/connection-rules.ts`
  imports `src/lib/connection/answer` and `words` (one of the three folders the apps may read). So here the
  apps need the area packed into them, not sent by the door.
- **The same sentence in two wordings.** The website says the camera is not used; the app says "The check
  sends your camera's picture to the video service. Nobody sees it, and {app} does not keep it."
  (`words.ts:23,25`). That is a sentence about a person's picture: for the lawyer.
- Part 3 left a note in `src/components/now-slide.tsx:119`: the link "Test my connection" leads to a check
  that is still English.

### 1.13 Left by parts 2 and 3, by screen

| Screen | Files | About |
|---|---|---|
| The receipt of a member's call | `src/lib/call-page/results-words.ts` (21 marks: "Used from your membership", "Part of the member's month", "Paid from the membership", the endings "was returned to the membership as time" and "being paid back to {whose} card") | 45 |
| A call's page, for a member | `src/lib/call-page/words.ts` (9 marks: "Cancelling now is free. Nothing is charged, and the member time booked for this call is given back."), `src/lib/call-page/ended.ts:101` to `137`, `src/app/calls/[id]/next/page.tsx:93` ("A time for members only") | 19 |
| A request, for a member | `src/lib/booking/request-words.ts` (9 marks: "Booked with your membership."), `src/lib/booking/bookings.ts:822,1466`, `src/components/request-box.tsx:128`, `src/app/host/requests/request-list.tsx:176`, `src/lib/app-door/requests.ts:57` to `66`, `booking.ts:108` | 14 |
| Home | `src/lib/home/home-calendar-words.ts:180` to `190`, `src/lib/home/words.ts:75`, `src/lib/app-door/home.ts:244,358` | 7 |
| "Report", "Block", "Refund" on a call's pages | `src/app/calls/[id]/results/page.tsx:110,158,280` (the words are counted in 1.6 and 1.8) | 0 |
| The people list and one person | `src/app/contacts/[id]/page.tsx:72,139,148` ("Message", "Write to"), `contacts/page.tsx:38`, `src/components/insights-graph.tsx`, `src/lib/posts/results.ts:203` (counted in 1.2 and 1.3) | 0 |
| Hosting | `src/lib/safety/identity-words.ts:148,164`, `src/app/host/earnings.tsx:219` (counted in 1.2 and 1.10) | 0 |
| The apps' own shared pieces | `mobile/src/ui/when.tsx` ("not chosen yet", "Done"), `mobile/src/ui/ask-box.tsx` ("Close"), `mobile/src/ui/photo.tsx` ("Photo of {name}"), `mobile/src/lib/api-rules.ts:101` ("Cannot reach {app}. Check your connection and try again."), `account-rules.ts:130`, `mobile/src/lib/card.ts` ("Card", twice), `mobile/src/hosts/slots.tsx` ("Time zone:", "Show more days"), `mobile/src/lib/hosting-tick.ts` ("Read the {title}"), `mobile/src/app/h/[handle].tsx:631` ("Reserve") | 20 |
| A page reached from an email | `src/app/unsubscribe/page.tsx` (97 lines; no part of the plan names it) | 17 |
| Sign-in | `src/lib/auth.ts:375` ("This password has appeared in a data leak…": one sentence part 1 left) | 1 |
| The frame of a legal page | `src/legal/document-page.tsx` ("Version of", "Draft. Not in force yet.", "This is an earlier version.", "Read the current version", "Other versions"): the documents stay English for good; whether the frame around them does is not written anywhere. Not counted | (12) |
| The 51 language names | `src/lib/profiles/languages.ts`: left open by part 3. Not counted | (51) |

In all about 125 (without the two rows in brackets).

Special:
- Member time on these screens is the same kind of sentence as in 1.1 and must be worded the same way; it
  belongs to the piece that does a member's booking.
- The receipt also holds one founder's line ("Host's share"), which stays.
- **Not for part 4.** `mobile/src/lib/phone-notice-rules.ts:21` to `28` (the sentence before the phone asks
  about notifications) and `mobile/src/lib/phone-notices.ts` (the channel names "Calls right now", "My
  calls", "Messages", and the stand-in texts of a notification) are part 5's subject. The test screens under
  `mobile/src/app/dev/` and the test-build lines in `(tabs)/account.tsx:531` to `539` are never in a build
  for the stores and stay English.

---

## 2. Shared pieces

These files are touched by more than one screen group. Section 5 says which piece owns each.

| File | Who reads it |
|---|---|
| `src/lib/membership/join.ts`, `ending.ts`, `rules.ts`, `offers.ts` | a member and a host: the same refusal file has both readings |
| `src/lib/membership/member-words.ts` | a member's pages (`MEMBER_WORDS`) and a member's booking (`MEMBER_BOOK_WORDS`) |
| `src/app/h/[handle]/page.tsx` | membership lines (12) and project lines (6) |
| `mobile/src/app/h/[handle].tsx` | membership lines (12) and "Reserve" |
| `src/app/page.tsx` | "My member time", "News from my hosts", the refund row |
| `src/app/host/page.tsx` | the jump links "Membership" and "Project", the box "My project" |
| `src/app/calls/[id]/results/page.tsx` | member time, "Refund", "Report", "Block", the project line, the connection record |
| `src/lib/call-page/results-words.ts`, `words.ts`, `ended.ts` | member time; one or two lines about a refund |
| `src/lib/app-door/results.ts`, `booking.ts`, `home.ts` | member time, refunds, reports and blocks |
| `src/lib/app-door/people.ts`, `src/app/contacts/[id]/page.tsx` | a host's members, and "Message" |
| `src/lib/safety/reports.ts` | reports (its refusals and labels) and the saved reasons of a pause |
| `src/lib/profiles/wiped-names.ts`, `src/lib/disputes/evidence.ts` | deleting an account, projects, bank disputes |
| `src/app/account/delete/page.tsx` | deleting, with lines that name contributions and a project |
| The three "Not found" lines in eight app screens | memberships, a host's membership, a conversation, a report, a dispute, money owed |
| `src/words/areas.ts`, `mobile/src/lib/words.ts`, `mobile/src/lib/bundled-words.ts`, `src/lib/app-door/types.ts`, `scripts/language-check.ts` | every piece adds lines |

---

## 3. Hard spots

### 3.1 Sentences glued from pieces

The worst, in this order: `src/lib/disputes/owed-words.ts` (almost every line), `src/lib/membership/member-words.ts`
(every sentence with a moment or a bold word, and the two tables of endings `PAUSED_WHY` and `NOT_CHARGED`),
`src/app/contributions/[id]/page.tsx` (glued inside the page), `src/lib/call-page/refund-words.ts`
(`answerLine`, `sureAnswerLine`, `sureAfterLine`, the connection record), `src/lib/quality-member/words.ts`
(lengths of time and lists), `src/lib/membership/host-words.ts` (endings and hand-made plurals),
`src/lib/disputes/page-words.ts` ("Choose by", the link inside a sentence), `src/lib/profiles/delete-words.ts`.
Parts 2 and 3 already have the two tools these need: one sentence with a named mark for a moment or a link
(`<when></when>`, as in `earnings-web-words.ts`), and a plural written inside the sentence.

### 3.2 Counts

Plurals made by hand in part 4's files: `host-words.ts` (3), `contributions/[id]/page.tsx` (3), `diary.tsx`
(2), `host/project/page.tsx` (2), `delete-words.ts` (2), `block-words.ts` (2), `report-words.ts` (2),
`stand-in-words.ts` (2), `refund-words.ts` (1), `face-words.ts` (1), `quality-member/words.ts` (1),
`membership/rules.ts` (1, `timeWords`). About 22 places.

### 3.3 Dates, amounts and names inside sentences

Nearly every sentence of memberships, refunds, bank disputes and money owed carries an amount, and about a
third carry a moment. Most moments are already given as a piece for the browser or the phone to write in its
own time zone (`Part[]` with `{ time }`), which is the right shape. Only three places fix American dates or
numbers: `member-words.ts` (1) and `tip-rules.ts` (2). Names inside sentences: the host's name (memberships,
tips, contributions, refunds), the customer's name (refunds, a host's membership, blocks), "your host" and
"this person" as stand-ins when a name may not be shown.

### 3.4 English the code compares

| Where | What it does |
|---|---|
| `src/app/api/app/calls/[id]/refund/[step]/route.ts:23` | `error.message === "Call not found."` decides between "not found" and "not valid" |
| `src/app/report/actions.ts:33` | `error.message === POST_NOT_FOUND` |
| `src/lib/membership/book.ts:427,438` | `error.message === WRONG_MONTH`, `!== OUT_OF_DATE` |
| `src/lib/membership/rules.ts` (`payBackReasonFor`) | `reason === HOST_CANCELLED_REASON` |
| `src/lib/app-door/more-time.ts:45` | `/membership/i.test(error.message)`, a net under the names |
| `src/lib/safety/stand-in-words.ts:26` (`standInReferenceOf`) | reads a report's number out of a saved English sentence |
| `src/lib/booking/now-words.ts:289` | `reason?.startsWith("a prepaid card cannot be used for a call now")` |
| `src/lib/disputes/evidence.ts:83,192` | `=== DELETED_NAME`, `=== DELETED_PROJECT` |
| `src/lib/safety/reports.ts:238` | lower-cases a reason's label for the founder's email |

Each stays right only while the compared text stays English. The rule of part 2 holds: the saved or compared
text stays English, and what a person reads is looked up from it.

### 3.5 English the code saves and shows again

- Why a membership or a member's booking ended: `ending.ts:109,207`, `rules.ts` (`HOST_CANCELLED_REASON`,
  `monthEndReason`, `ENDED_BY_DISPUTE`), `fourteen-days.ts` (`FOURTEEN_DAYS_REASON`), and `book.ts`
  (`endAs(booking, error.message)`: a refusal's own English becomes the saved reason).
- The reason on a pay-back line (`MEMBER_WORDS.payBack` prints `line.reason`).
- Why a contribution ended (`views.ts`, `endedWords`: saved as keys, said from 16 sentences) and
  `refund.ts` (`NO_MORE_REFUNDS`, `COLLECTED_FOR_HOST`).
- Why an account is paused or closed (`user.pausedReason`; 1.9).
- The two reasons a block ends a call or a request (`blocks.ts`).
- The stand-in report's sentence on a payment and its two outcomes (1.8).
- "This message was removed." written into a message (`wiping.ts:59`); the placeholder of a refund request
  after a year (`requests.ts`); "A deleted account", "A deleted project" (`wiped-names.ts`).
- The tick of a contribution by version (`wording.ts`): what a person agreed to must be quoted as it was.

### 3.6 Wording a person agrees to, or that could matter to a lawyer

Each of these belongs in an area ending "-terms", and each is a point for `docs/for-the-lawyer.md`, as in
parts 2 and 3:

1. Joining a membership: `src/lib/membership/wording.ts` (6 sentences and the tick), version "2026-12-24".
2. A member's booking: the cancelling sentences (`member-words.ts:440` to `443`) and the words about the
   call's charge (`CARD_CONSENT_VERSION`).
3. Cancelling a membership inside 14 days: `fourteen-days.ts`.
4. A host changing, switching off or ending a membership: the questions in `host-words.ts`.
5. A tip: the line under the amount in `src/app/tips/new/page.tsx:106` (the rest is in `tip-terms` already).
6. A contribution: `src/lib/contributions/wording.ts` (9 sentences and the tick by version), version
   "2026-12-24".
7. A refund: who decides and until when; the questions before an answer that cannot be changed; the app's
   own answer with its evidence (`refund-words.ts`, `quality-member/words.ts`).
8. A bank dispute: "Fight it" or "Give the money back", and what each means (`page-words.ts`).
9. Money owed: what is taken from later earnings, from when, and the way to object (`owed-words.ts`).
10. A report: what it does, what is kept, its number (`report-words.ts`); the report "someone else took my
    call" (`stand-in-words.ts`).
11. A block: what it costs and what it ends (`block-words.ts`, `end-words.ts`).
12. The face check: the tick that names Amazon Web Services and the notice (`face-words.ts:45`).
13. A paused account: the page and its reason (`src/app/paused/page.tsx`).
14. Deleting an account: the tick and what is kept (`delete-words.ts`).
15. The connection check: the sentence about the camera's picture (`connection/words.ts:23,25`).
16. Messages: that a message was held back, and that it can be reported (`conversations/words.ts`).

### 3.7 The phone stores' rule

Words the apps must not show (project, contribution, diary, tip) appear in part 4 only on the website, with
three places to watch: the block question that names a "monthly contribution" (`end-words.ts`), the delete
page's own lines (`src/app/account/delete/page.tsx`), and "tips included" on Insights
(`posts/words.ts:222`). Memberships in the apps hang on the founder's switch (section 0, point 8).

---

## 4. What stays English, and what is only named

### 4.1 Stays English on purpose

- The founder's pages under `src/app/admin`, and the founder's parts of shared pages: most of
  `src/app/disputes/[id]/page.tsx` and `actions.ts`, most of `src/app/debts/[id]/page.tsx` and `actions.ts`,
  the founder's table on a call's results page, `src/components/kept-for-case.tsx`.
- Helper-only and founder-only texts in the server: `src/lib/membership/charge.ts`, `payback.ts`, `months.ts`,
  `calls.ts`, `recover.ts`, `health.ts`, `jobs.ts`; `src/lib/contributions/charge.ts`, `recover.ts`,
  `health.ts`, `jobs.ts`, `founder.ts`; `src/lib/projects/moderation.ts`, `queue.ts`, `child-safety.ts`;
  `src/lib/disputes/takeback.ts`, `record.ts`, `owed-by-hand.ts`, `proof.ts` (what is sent to a bank);
  `src/lib/attendance/calc.ts` (notes on a call's record); `src/lib/health.ts`; the founder's lines at the
  end of `report-words.ts`, `stand-in-words.ts`, `face-words.ts`, `tip-box.ts`, `fourteen-days.ts`.
  About 500 lines.
- The legal documents and the Face Check Notice (`src/legal/`), and `RULES` in `src/lib/terms.ts` where the
  founder's forms and emails use them.
- What Google and chat apps read (`found-words.ts`, `preview-words.ts`, the page titles in
  `src/app/layout.tsx`), as part 2 decided.
- Stripe's own texts, and what people wrote themselves (a message, a note with a refund request, a diary
  post, a reason the founder typed).

### 4.2 Part 5: only named, not counted

`src/lib/booking/emails.ts`, `jobs.ts`, `kept-words.ts`; `src/lib/membership/emails.ts`;
`src/lib/contributions/emails.ts`; `src/lib/refunds/emails.ts`; `src/lib/follows/emails.ts`;
`src/lib/profiles/emails.ts`, `decision-email.ts`, `top-price-email.ts`, `quiet-host-email.ts`;
`src/lib/notifications/*` (with `membership-reminders.ts` and `phone-words.ts`); `src/lib/calendar/*` and
`src/app/calendar/done/page.tsx`; `src/lib/disputes/words.ts`, `takeback-words.ts`;
`src/lib/messages/messages.ts`; `src/lib/share-link.ts:31`; and the emails that stand inside part 4's own
files: `src/lib/safety/reports.ts`, `auto-pause-rules.ts`, `face-words.ts`, `src/lib/missed-calls/words.ts`,
`src/lib/profiles/delete-words.ts:138` to `171`, `closing.ts`, `src/lib/quality-member/words.ts` (its email
copy), `src/lib/safety/identity-words.ts`, `src/lib/payments/uncollected-words.ts`,
`payout-came-back-words.ts`, `earnings-words.ts`, `src/lib/waits/waits.ts`; in the apps
`mobile/src/lib/phone-notice-rules.ts` and `phone-notices.ts`. About 600 lines in all.

Several of part 4's words files hold screen sentences and an email side by side (`delete-words.ts`,
`face-words.ts`, `auto-pause-rules.ts`, `quality-member/words.ts`). A piece of part 4 moves the screen
sentences only and leaves the email where it is.

---

## 5. A proposed cut into pieces

Twelve pieces. Each owns its files alone, so pieces of one round can be built side by side. Files that two
pieces need are named under "shared".

| Piece | What | Owns | About |
|---|---|---|---|
| **4a** | What the others stand on | The error classes of part 4 become refusals that know their sentence (`MembershipError`, `ProjectError`, `ContributionError`, `RequestError`, `ReportError`, `FaceCheckError`, `ReportPictureError`, `ChoiceError`, `BlockError`: the class files only). The nine comparisons of section 3.4 by name, not by text. The apps' shared leftovers (`mobile/src/ui/when.tsx`, `ask-box.tsx`, `photo.tsx`, `mobile/src/lib/api-rules.ts`, `account-rules.ts`, `card.ts`, `hosting-tick.ts`, `mobile/src/hosts/slots.tsx`) and one set of the three "Not found" lines for the eight screens | 30 |
| **4b** | Memberships: a customer's side, and every membership refusal | `member-words.ts` (without `MEMBER_BOOK_WORDS`), `wording.ts`, `fourteen-days.ts`, the refusals of `join.ts`, `ending.ts`, `rules.ts`, `offers.ts`, `cards.ts` (both readings, one refusals area), `src/app/memberships/**`, `src/app/h/[handle]/membership/**`, `src/components/invitation-pop.tsx`, `month-total.tsx`, `seller-line.tsx`, `src/app/api/membership/**`, `src/app/api/memberships/**`, `src/lib/app-door/membership.ts`, the addresses under `memberships`, `mobile/src/app/memberships/**`, `mobile/src/memberships/invitation-box.tsx` | 395 |
| **4c** | A member's booking, and member time on shared screens | `MEMBER_BOOK_WORDS`, `book.ts`, `part-call.ts`, `part-words.ts`, `src/app/h/[handle]/book/**`, the address `hosts/[handle]/member-book`, `mobile/src/app/member-book/[handle].tsx`; the marks of 1.13 in `results-words.ts`, `call-page/words.ts`, `ended.ts`, `request-words.ts`, `home-calendar-words.ts`, `home/words.ts`, `host-page-words.ts`; the membership lines of `src/app/h/[handle]/page.tsx`, `mobile/src/app/h/[handle].tsx`, `src/app/page.tsx`, `mobile/src/home/sections.tsx`, `app-door/host-page.ts`, `app-door/requests.ts` | 200 |
| **4d** | Memberships: a host's side | `host-words.ts`, `src/app/host/membership.tsx`, `membership-actions.ts`, `membership/page.tsx`, `src/app/contacts/membership.tsx`, the membership lines of `people-words.ts` and `posts/words.ts`, `src/lib/app-door/host-membership.ts`, the addresses under `host/membership`, `mobile/src/app/host-membership/**`, `mobile/src/memberships/member-row.tsx`, `member-steps.ts` | 170 |
| **4e** | Messages | `src/lib/conversations/*`, `src/app/messages/**`, `src/app/conversations/**`, `src/components/write-to.tsx`, `src/lib/app-door/conversations.ts`, `connect-messages.ts`, the addresses under `conversations` and `messages`, `mobile/src/app/conversations/[id].tsx`, `(tabs)/messages.tsx`, `connect-messages.tsx`, `mobile/src/messages/write-to.tsx` | 75 |
| **4f** | Refunds, her answer, the app's own answer, "Call connection" | `refund-words.ts`, `src/lib/refunds/*` (not its emails), `quality-member/words.ts`, `quality/summary.ts`, `home/refund-row.ts`, `call-page/refund.ts`, `answer-after.ts`, `refund-request.tsx`, `src/lib/app-door/refund.ts`, the addresses under `calls/[id]/refund` and `calls/[id]/quality`, `mobile/src/results/refund-box.tsx`, `mobile/src/home/refund-rows.tsx` | 190 |
| **4g** | Reports, blocks, "someone else took my call", the face check | `report-words.ts`, the person's lines of `reports.ts`, `report-picture.ts`, `block-words.ts`, `blocks.ts`, `stand-in-words.ts`, `face-words.ts`, the rest of `end-words.ts`, `now-words.ts:134` to `142`, `src/app/report/**`, `src/app/face-check/**`, `src/app/api/report/**`, `src/app/api/face-check/**`, `src/components/block-button.tsx`, `block-sure.tsx`, `src/lib/app-door/report.ts`, the addresses under `report`, `mobile/src/app/report.tsx`, `mobile/src/results/more-menu.tsx`, the three lines of `mobile/src/app/room/[id].tsx` | 175 |
| **4h** | Bank disputes and money owed | `disputes/page-words.ts`, `status.ts`, `choose.ts`, `owed-words.ts`, `src/components/owed-parts.tsx`, the host lines of `src/app/disputes/[id]/page.tsx` and `src/app/debts/[id]/page.tsx`, `payments/collect.ts:61` to `67`, `src/lib/app-door/disputes.ts`, `disputes-shown.ts`, `owed.ts`, the addresses under `hosting/disputes` and `hosting/owed`, the two app screens | 140 |
| **4i** | A paused account, and deleting an account | `src/app/paused/page.tsx`, a look-up for the saved reasons of a pause, `delete-words.ts` (not its emails), `deleting.ts`, `wiped-names.ts`, `src/app/account/delete/**`, `src/lib/app-door/delete-account.ts`, the address `account/delete`, `mobile/src/app/delete-account.tsx` | 72 |
| **4j** | The connection check | `src/lib/connection/*`, `src/app/connection-test/page.tsx`, `src/components/connection-test.tsx`, the address `connection-test`, the four app files of 1.12 | 22 |
| **4k** | Tips' own pages, projects, contributions, the diary. **Website only** | `src/app/tips/**`, `tip-start.ts`, `src/app/host/project/**`, `src/app/h/[handle]/project/**`, `src/app/contributions/**`, `src/lib/contributions/*` (not the three tip files that are done, not its emails), `src/lib/projects/*`, `src/components/diary-picture.tsx`, `src/lib/profiles/move.ts:136` | 360 |
| **4l** | What is left over. **Website only** | `src/app/unsubscribe/page.tsx`, `src/lib/auth.ts:375`; and, only if the founder says so, the frame of a legal page and the 51 language names | 18 |

**Website only:** 4k and 4l as a whole. Inside other pieces, a few sentences go into website-only areas: the
block question that names a contribution (4g), the delete page's lines about contributions and a project
(4i), "tips included" on Insights (4d).

**4k is the largest and can be cut in two** that share no file: the host's project pages with
`src/lib/projects/*` (about 190), and contributions, tips and the diary with `src/lib/contributions/*`
(about 170).

### The order, and which pieces must be joined

1. **4a first, alone.** It touches the class files that 4b, 4f, 4g, 4h and 4k then own, and the apps' shared
   files.
2. **4j at any time.** It shares nothing. It is the smallest, so it is a good first try.
3. **Round one, side by side: 4b, 4e, 4f, 4h, 4k.** They share no file but the five lists every piece adds a
   line to (`src/words/areas.ts`, `mobile/src/lib/words.ts`, `bundled-words.ts`, `src/lib/app-door/types.ts`,
   `scripts/language-check.ts`). Pieces built together are joined into one change there, as parts 2 and 3
   did.
4. **Round two, side by side: 4c, 4d, 4g, 4i.** 4c and 4d come after 4b, because they throw and show the
   membership refusals 4b moves. 4g comes after 4f, because both touch a call's results page.
5. **4l last.**

**Shared files, and who goes first:**

| File | Pieces | How |
|---|---|---|
| `src/lib/membership/member-words.ts` | 4b, 4c | 4b first; 4c takes `MEMBER_BOOK_WORDS` only |
| the membership refusals (`join.ts`, `ending.ts`, `rules.ts`, `offers.ts`) | 4b owns; 4c and 4d read | 4b first |
| `src/app/h/[handle]/page.tsx` | 4c (membership lines), 4k (project lines) | different rounds |
| `src/app/page.tsx` | 4c ("My member time"), 4k ("News from my hosts") | different rounds |
| `src/app/host/page.tsx` | 4d (the link "Membership"), 4k (the link "Project", "My project") | different rounds |
| `src/app/calls/[id]/results/page.tsx` | 4f, then 4g and 4c; 4k (two project lines) | 4f and 4k are both in round one: join them here |
| `src/lib/app-door/results.ts`, `booking.ts`, `home.ts` | 4f, then 4c and 4g | 4c and 4g are both in round two: join them here |
| `src/lib/app-door/people.ts`, `src/app/contacts/[id]/page.tsx` | 4e ("Message"), then 4d (members) | different rounds |
| `src/lib/safety/reports.ts` | 4g (its refusals), 4i (reads its saved reasons) | 4i adds a new look-up file and does not change `reports.ts` |
| `src/lib/disputes/evidence.ts`, `wiped-names.ts` | 4i owns; 4h and 4k read | the saved names stay English, so nothing changes for 4h and 4k |

**The check scripts.** 24 check scripts name part 4's words objects; the most are `face-check-check.ts` (29
places), `app-membership-check.ts` (29), `app-conversations-check.ts` (22), `app-room-check.ts` (21),
`app-people-check.ts` (20), `app-results-check.ts` (18), `stand-in-check.ts` (17), `app-refunds-check.ts`
(14). Each piece brings its own scripts up to date.

---

## 6. Found, not counted

Only named. Nothing here was changed, and nothing is proposed.

1. **"free" beside a call.** Part 4's own files say "A host whose calls are free cannot offer a membership."
   (`src/lib/membership/host-words.ts:66`, `rules.ts:57`). Already in areas from parts 2 and 3: "Free call"
   (`src/lib/home/call-words.ts:51`), "Free calls" (`src/lib/home/host-card-words.ts:17`), "This was a free
   call. Nothing is charged." (`src/lib/home/after-call-words.ts:82`), "…, for free?"
   (`src/lib/booking/host-request-terms.ts:23`), "Before your first free call…"
   (`src/lib/booking/refusal-words.ts:55`, `src/lib/home/booking-words.ts:145`), "up to {n} free calls"
   (`src/lib/booking/refusal-words.ts:62`), "Your calls are free, so…"
   (`src/lib/home/host-profile-words.ts:103`). The door still writes the bare word "free" in place of a price
   for a host's request list (`src/lib/app-door/requests.ts:60`: "30 minutes, free"). The many sentences about
   free cancelling ("You can cancel for free until…") are about cancelling, not about a free call.
2. **"pay" and "paid".** A membership says "Pay now", "Pay now: $40.00" and "Pay for my membership"
   (`member-words.ts:207,365,377`, `src/app/memberships/[id]/pay/page.tsx:20`), and a contribution "Pay now"
   (`src/app/contributions/[id]/page.tsx:158`). These are a month's payment, not a call. The tip page says
   "Nothing is held until you have paid there." (`src/app/tips/new/page.tsx:106`).
3. **"declined".** No sentence of part 4 says "declined" to a customer. Two saved reasons use the word:
   "declined by the host" (`src/lib/booking/bookings.ts:65`, `src/lib/extend/extend.ts:545`). A refund
   request's standing is saved as the key "declined"; the customer reads "{host} answered …: no refund."
4. **"your" on labels and headings, where the rule is "my".** "Your membership is on." and "Your membership is
   switched off." (`host-words.ts:57,224,225`), "Switch your membership off?" and "Change your membership?"
   (`:141`), "Cancel your membership?" (`member-words.ts:410`), "Invited to your membership."
   (`src/lib/people/people-words.ts:39`), "with your membership" (`mobile/src/app/h/[handle].tsx:363,506`), "Your account is
   paused" as a heading (`src/app/paused/page.tsx:9,18`), "Your report is R-…"
   (`src/app/report/saved/[reference]/page.tsx:50`), "Your page" (`src/lib/home/home-host-words.ts:24`,
   named by part 3 already). Some of these are sentences and questions, where "you" is right; they are
   listed so the founder can pick.
5. **Explaining paragraphs on a screen.** The membership page and its card step (several lines of rules), the
   host's project page ("Anyone can read your project diary…"), a contribution's page, the delete page (the
   long lines on what is kept), the last lines of `refund-words.ts` (452, 453), `disputes/page-words.ts`
   (34, 87, 134 to 142), the paused page, `report-words.ts:86`. Several of them are wording a person must
   be told (section 3.6), so they are not all free to cut.
6. **"from the video service's record".** The app's own answer says it twice
   (`src/lib/quality-member/words.ts:110,120`), and the connection record says "the video service recorded
   no connection" and "The video service sent no message…" (`refund-words.ts`, `recordWords`). The founder's
   rule for the refund box is "Call connection", never "the video service's record of the call".
7. **"Stripe" in a host's sentences.** `owed-words.ts` says "your Stripe balance" and "{app} asks Stripe…".
8. **"tip" and "thank-you".** A customer reads "thank-you"; a host reads "Tip for the call" and "1 tip" in her
   earnings, and "tips included" on Insights; a customer's summary page says "My tip for {host}" and "This
   tip is complete." (`src/app/contributions/[id]/page.tsx:71,115`).
9. **Two objects with one name.** `HOST_WORDS` is the membership's object and also the public host page's.
10. **A filter that knows English only.** `src/lib/conversations/filter.ts`.
11. **The unsubscribe page is in no part of the plan** (`src/app/unsubscribe/page.tsx`, about 17 sentences).
12. **The frame of a legal page** ("Version of", "Draft. Not in force yet.", "Other versions") is not said to
    stay English or to move.
13. **One sentence part 1 left** in `src/lib/auth.ts:375` ("This password has appeared in a data leak…").
14. **A decision that is open:** whether the membership areas are packed into the apps or only sent by the
    door (section 0, point 8).

---

## 7. Totals

All numbers are "about".

| Group | Server words | Refusals | Website pages | Door | Apps | In all |
|---|---|---|---|---|---|---|
| 1.1 Memberships, a customer's side | 298 | 78 | 54 | 5 | 27 | 460 |
| 1.2 Memberships, a host's side | 148 | 50 | 9 | 2 | 11 | 220 |
| 1.3 Messages | 48 | 0 | 11 | 5 | 12 | 75 |
| 1.4 Tips (website only) | 0 | 3 | 15 | 0 | 0 | 20 |
| 1.5 Projects, contributions, the diary (website only) | 26 | 65 | 248 | 0 | 0 | 340 |
| 1.6 Refunds, and her answer | 138 | 35 | 3 | 8 | 5 | 190 |
| 1.7 Bank disputes | 55 | 4 | 3 | 1 | 1 | 65 |
| 1.8 Reports, blocks, stand-in, the face check | 125 | 17 | 22 | 1 | 10 | 175 |
| 1.9 A paused account | 7 | 0 | 5 | 0 | 0 | 12 |
| 1.10 Money owed | 72 | 0 | 3 | 1 | 1 | 75 |
| 1.11 Deleting an account | 57 | 1 | 3 | 0 | 0 | 60 |
| 1.12 The connection check | 16 | 0 | 3 | 3 | 0 | 22 |
| 1.13 Left by parts 2 and 3 | 85 | 0 | 19 | 0 | 20 | 125 |
| **Part 4** | **1,075** | **255** | **400** | **25** | **90** | **1,850** |

- **Files:** about 250. About 95 server files (words and refusals), about 70 files of the website's pages and
  components, about 45 of the door (25 addresses, 11 files with no language, 11 that hand English over with a
  mark), about 40 in the apps.
- **Callers:** part 4's words objects are read in about 680 places in 95 code files, about 265 places in 14
  unit tests, and about 175 places in 17 check scripts.
- **Website only:** about 390 of the 1,850 (1.4, 1.5 and about 30 sentences elsewhere).
- **In the apps too:** everything else, about 1,460, of which about 90 are written in the apps and the rest
  is sent by the door.
- **Stays English for good:** about 500 lines for the founder and the helper (section 4.1).
- **Part 5, not counted:** about 600 lines of emails, messages the app writes and notifications that stand in
  or beside part 4's files (section 4.2).
- **Not counted, to decide:** the 51 language names and the 12 lines around a legal document.

**The hardest spots, in this order:**

1. Money owed (`owed-words.ts`): almost no whole sentence, all glued around amounts.
2. A member's sentences (`member-words.ts`): 260 sentences in pieces around moments and bold words, read in
   more than 300 places, with wording a person agreed to in the middle.
3. Reasons that are saved in English and shown again: a membership's and a booking's end, a pause, a
   pay-back, the stand-in report's sentence that the code reads a number out of.
4. Contributions and the project pages: 250 sentences written inside pages, with no words file to begin from.
5. The refund box: three choices, two moments in time (before and after the money is taken), and the app's
   own answer built from figures.
6. About 255 refusals in nine error classes that do not know their sentence yet.
