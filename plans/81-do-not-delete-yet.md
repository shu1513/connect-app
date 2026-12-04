# Plan 81: a record is not deleted while a case about it is open

**Status:** Built, in four parts, as the founder asked on 3 December 2026 ("build it in
digestible parts"): part 1, rule 1 for the three timers; part 2, the button of rule 2; part 3,
the wipe of a deleted account; part 4, the words in the documents and on the screens. What each
part did, and which points are only the builder's choices, is in `docs/module-record.md`. Written 3 December 2026 by the planner (Fable), from the code as it is on `main`
after pull request 223 and from what the founder asked that day. It follows plan 80 (the picture
sent with a report is kept 6 months). Astra checked it the same day; what was taken is at the
end.

## For the founder: what this is

The app deletes some records by itself when their time is over. A timer does that about once
an hour. Today the timer looks only at the date. It does not look at whether the record is
still needed. Two rules change that.

**Rule 1, automatic: the app stops itself.** Maria asked Tom for a refund 11 months ago. Now
her bank has opened a dispute about that same payment. The app knows about the dispute,
because Stripe told it. Today the timer wipes the refund texts at 12 months anyway, in the
middle of the dispute, and Connect loses its proof. With rule 1 the timer first asks: "is
anything about this still open in the app?" If yes, it leaves the record alone and looks again
an hour later. Nobody presses anything.

**Rule 2, by hand: a person tells the app.** Maria's lawyer sends a letter by post, or the
police phone and ask about a report. The app cannot know that. Staff get one small button on
the record: "There is a case, keep this." While it is on, the timer skips that record. When
the matter is over, staff switch it off and the timer works as usual.

## What the founder decided (3 December 2026)

1. Rule 1: before deleting a record, the timer checks whether anything about it is still open
   in the app. That means a refund request nobody has answered, a report staff have not
   closed, or a bank dispute the bank has not decided. If so, the record stays, and the timer
   looks again later.
2. Rule 2: staff have a button on the record, "There is a case, keep this." While it is on, the
   timer skips the record. Staff switch it off when the matter is over.

Everything below these two points is the planner's reading of the code and the planner's
choices. The choices are listed again near the end.

## Every timer in the app, and whether the two rules apply to it

These are the places where the app deletes or wipes records by itself.

1. **The texts of a refund request, one year after it was asked** (what Maria wrote, the short
   record of the connection, Tom's answer, and the same words inside the emails about the
   request). **Both rules apply.** These texts are the proof of what was said about the money.
2. **The picture sent with a report, 6 months after the report is closed** (plan 80). **Both
   rules apply.** It shows what happened on the call.
3. **Emails, emptied two years after they were sent.** **Both rules apply, but only to an email
   that belongs to a refund request, a report or a bank dispute.** Such an email is kept as
   long as the record it belongs to is kept. Every other email is treated as today.
4. **A deleted account, wiped from 29 days after its owner deleted it.** A narrower form of
   rule 1 is already built there: the wipe keeps a call's records while a bank dispute or
   another money matter about that call's own payment is open. It does not yet look at an open
   report about the call, nor at a dispute about the membership month a call was paid from.
   **The plan makes the wipe ask the same question as the other timers** at the moment it
   clears a call's refund texts and their emails. **Rule 2:** a record with the button on is
   kept by the wipe too, but only that record and its emails. The person's name and address
   are not held back by a mark. The wipe looks once a day, not once an hour.
5. **Messages between a host and a customer, 12 months after they were sent.** **Neither rule,
   in this plan.** When a message is reported, the app already makes its own copy of that part
   of the conversation, and the copy is kept with the report. See choice C.
6. **Connection grades of a call, 60 days after the call** (the usual ones and the hidden
   member's). **Neither rule.** When a refund is asked for or decided, the app saves its own
   short record of the grades with the refund request. That short record is the proof, and it
   is in point 1.
7. **Sign-in records and one-time codes, 12 months; counters of sign-in attempts, 7 days.**
   **Neither rule.** They are no proof of what happened on a call or with a payment.
8. **The scrambled marks of visits to a host's page, the next day.** **Neither rule.** They
   name nobody.
9. **What was suggested to whom, 90 days.** **Neither rule.**
10. **Smaller clean-ups. Neither rule for any of them:** a connection test a person ran before
    a call, a day after it; the saved card of a booking, once the call no longer needs it; the
    file of a diary picture that was removed or refused; and the text of a sign-up or
    new-password email that ran out before it could be sent. None is proof of what happened
    on a call.

Reports themselves, the copy of messages kept with a report, the record of what staff did,
calls and payments have no timer today, so nothing has to stop.

## Rule 1 in detail: what "still open" means

**What ties records together is the call.** Nothing new has to be stored for this:

- A refund request belongs to one call.
- A report that was made from a call names that call. A report made from a request for a call
  names the request, and the request names its call once there is one. A report made from a
  host's page, from a message or from a diary post names no call.
- A bank dispute about a call's payment belongs to that call (the call's own payment, or a
  payment for more time on it). A member's call is paid from a membership month, so a dispute
  about that month counts for the calls paid from it. A dispute about a contribution or a tip
  belongs to no call.

**What counts as open**, in the app's own terms:

- a refund request that still needs an answer. The app already has one test for this, used
  for staff's list of waiting requests, and the timer uses the same one. (The word "asked" on
  the request is not enough by itself: a request also counts as answered once a refund for
  that call has gone through, or when nothing was charged.)
- a report whose status is "open" (staff have not closed it);
- a bank dispute with no outcome yet (the bank has not decided).

**What the timer does.** It asks one question: is anything about this call still open? If
yes, everything that is proof about that call stays together:

- the texts of the call's refund request;
- the picture of every report about that call, also of a report that is itself closed;
- the emails that belong to any of these. An email follows its record: while the record is
  kept, so is the email.

A report that names no call has only its own closing, and rule 2. An email that belongs to a
bank dispute about a contribution or a tip stays while that dispute is undecided.

When the last open thing is closed, the usual time applies again. If that time is already
over, the record goes at the timer's next round, within about an hour (within a day where the
wipe of a deleted account is the one that removes it).

Maria's example again: her refund request is from January, and Tom answered it. In December
the bank opens a dispute about the payment of that call. In January the texts are a year old.
The timer sees the open dispute and leaves them, and the emails about the request with them.
In March the bank decides. At the next round the texts are wiped.

## Rule 2 in detail: the button

- **Where.** In two places, both for staff only:
  - **on a refund request.** Staff find the call on the "Refund a call" page, by its number or
    by the customer's email address, and follow its link "The call". That page already shows
    the call's refund request, also an answered one. Staff see the button there; Maria and Tom
    do not.
  - **on staff's card of a report,** on the Reports page. That page lists only open reports
    today. It gets a small box, "Find a report by its number", so that staff can open a closed
    report when the police quote "R-1042", and press the button on it.
- **What it says.** Off: a button "There is a case, keep this." On: the line "Kept for a case
  since 3 December 2026 by Ada. Reason: letter from the customer's lawyer." and a button "The
  case is over".
- **Who may press it.** Any member of staff who is signed in with the second sign-in step, the
  same people who can open those pages. Nobody else sees it. Maria and Tom are not shown that
  a record is kept.
- **A reason is asked for** when it is switched on: one short sentence, such as "The police
  asked about report R-1042 by phone on 3 December."
- **What it keeps.** That record (the refund texts, or the report's picture) and the emails
  that belong to it. Nothing else.
- **The record of who and when.** Each press, on and off, is written into the record of staff
  actions the app already keeps: who, when, which record, and the reason. That record is only
  ever added to.
- **So that no mark is forgotten.** Staff's first page gets one line when any mark is on:
  "3 records are kept for a case. The oldest since 3 December 2026." with a link to them. A
  mark never switches itself off.

**What is stored.** On a refund request and on a report: since when it is kept for a case, and
by whom. Empty means there is no case. That is one small change to two tables.

## What the documents must say

Today the documents give each time flatly: "Deleted 6 months after the report is closed",
"1 year; then the texts are removed". With these two rules that is no longer always true, so
the documents must say it before the rules are switched on. Merged versions are never edited;
these are new versions.

- **The Privacy Policy, section 7,** gets a sentence under its table, proposed:
  "We keep the texts of a refund request, a picture added to a report and the emails that
  belong to them longer than their time in two cases. First, while something about the same
  call is still open with us: a refund request that has not been answered, a report we have
  not closed, or a bank dispute that has not been decided. Second, while we know of a legal
  claim, a complaint, or a request from the police, a court or another authority that they
  are needed for. We also keep an email about a bank dispute while the bank has not decided.
  When that is over, the usual time applies again."
  (The line for messages in that table already says "unless the law requires us to keep it
  longer"; it stays as it is.) The short version at the top, which says the picture is deleted
  6 months after the report is closed, gets "unless it is still needed for an open case
  (section 7)".
- **The Terms of Service, section 7.2,** say the same 6 months flatly and get the same few
  words. A new version of the Terms asks everyone to accept the Terms again.
- **Three sentences on the screens** about the picture get the same few words: the two on the
  reporter's page of the report ("It is deleted 6 months after we close the report.") and the
  one on staff's card of the report.
- **The page for deleting an account, its email and the same words in the phone apps** say
  today that Connect keeps the records of a payment only while that payment still has
  something open (money on its way, a bank dispute, or money owed back after a refund), and
  removes the rest within 30 days. With this plan, what a person wrote in a refund request can
  also stay longer when a report about that call is open or staff have switched the button
  on. Those sentences get that added, proposed: "What you wrote in a refund request can also
  stay longer while a report about that call is open, or while we know of a legal claim or a
  request from an authority that it is needed for." The name and the address are still
  removed as promised.
- **The Copyright Policy, section 7,** promises that on a signed request from an authority
  Connect keeps the records it names for 90 days, and 90 more if asked again. It does not
  change. Rule 2 is how staff keep that promise for refund texts and report pictures. Staff
  may also press the button on less than a signed request, such as a phone call from the
  police, as a precaution; that is their choice and not something the documents promise.

## The planner's choices (the founder can change any of them)

- A. **Rule 1 looks at the same call only.** A dispute about another call between Maria and
  Tom does not hold the records of this one. "The same two people" would keep far more, for
  far longer, and is hard to explain in the Privacy Policy.
- B. **Connection grades are not held** (timer 6). The short record saved with the refund
  request is.
- C. **Messages are not covered by this plan** (timer 5). The review of 3 December names
  refund texts, report pictures and emails, not messages, and a reported message is already
  kept with its report. But one gap should be known: the Copyright Policy promises to keep
  the records an authority names in a signed request, and for a conversation nobody reported the app has no way
  to stop the 12 months. If the founder wants that, it is one more button, on a person. It is
  a question for the lawyer below.
- D. **Emails that are legal notices but belong to no record** (a notice of new terms, an
  email about a pause or a closing of an account) are not reached by either rule. The review
  asks for something else for them: a longer fixed time, seven years. That is a separate
  decision and is not in this plan.
- E. **After a bank's decision, money a host still owes back is not counted as "open".** The
  founder named three things; this would be a fourth. The wipe of a deleted account does count
  it. It can be added in one line if wanted.
- F. **No extra waiting time after a case ends.** The record goes at the next round if its
  usual time is over.
- G. **The button is in two places, any member of staff may press it, a reason is required,
  and it never switches itself off.** A line on staff's first page counts the marks, and the
  Reports page gets a box to find a closed report by its number.
- H. **A mark also holds back the wipe of a deleted account,** for that one record and its
  emails only. The person's name and address are wiped as usual.
- I. **The words** of the button, of the line on staff's first page and of the sentences for
  the documents.

## Not part of this plan

- A list of cases, with their papers, dates and people. The button and its reason are all.
- A way for staff to delete one picture early, and the "remove and report" step for a report's
  picture. The review asks for them; they are another piece of work.
- Seven years for emails that are legal notices (choice D).
- Changing any of the times themselves.

## For the lawyer

The questions are in `docs/for-the-lawyer.md`, section 45, added with this plan.

## How it would be built and checked

The plan first said: one part, in one pull request. The founder asked for small parts, so it is
built in four, each with the usual flow: (1) rule 1 for the three timers, with no change to the
database; (2) the button, with the two fields; (3) the wipe of a deleted account; (4) the words.
Until part 4 the draft documents still give each time flatly. They are drafts, and nothing is
live. The steps, as first written:

1. One change to the database: the two fields on a refund request and on a report.
2. One shared question, "is anything about this call still open, or is this record kept for a
   case?", asked by the three timers (refund texts, report pictures, emails) and by the wipe of
   a deleted account. A report made from a request is followed to its call; a request that
   never became a call has none.
3. The button in its two places, the box "Find a report by its number" on the Reports page,
   and the line on staff's first page.
4. The new versions of the Privacy Policy and the Terms of Service, the three sentences on
   the screens, and the sentence on the page for deleting an account and in its email.
5. Check scripts, with the clock moved: Maria's example from start to end (the texts stay
   through an open dispute and go after the bank's decision); a picture that stays past 6
   months while a refund request for its call is unanswered; a record that stays while the
   button is on and goes when it is switched off; an email that stays with its record; and
   that a record with nothing open still goes on time.

## What Astra found (3 December 2026)

Astra (gpt-6.2-astra, high effort) read the plan against the code. Seven points, all taken,
because each was a place where the plan said something about the app that was not quite true:

1. The wipe of a deleted account already keeps a call's records for an open bank dispute, but
   not for an open report, and not for a dispute about a membership month. The plan now makes
   it ask the same question as the other timers. A mark holds only its own record there, not
   the person's name and address.
2. A report made from a request names the request, not the call. And a bank dispute can be
   about a membership month, a contribution or a tip, not only about a call.
3. The word "asked" on a refund request is not enough to call it open. The app's own test for
   "still needs an answer" is used.
4. The first draft could have kept a record and emptied its email, and could have deleted the
   picture of a closed report while another report about the same call was open. Now
   everything about one call stays together, and an email follows its record.
5. Staff could not have reached a closed report or an answered refund request to press the
   button. The plan now says where: the call's page for a refund request, and a box to find a
   report by its number.
6. The list of timers missed four small clean-ups. They are point 10, with neither rule.
7. The Privacy Policy already has an exception for messages; the Copyright Policy's promise
   is for a signed request; and staff's card of a report states the 6 months too.

## What CodeRabbit found (3 December 2026)

The plan was merged before CodeRabbit had read it, so it was shown to CodeRabbit again as one
change (pull request 225, for review only). Three points, all taken:

1. The page for deleting an account and its email promise to remove what a person wrote
   within 30 days, unless a payment still has something open. A mark by staff, or an open
   report, can now keep a refund request's texts longer. Those sentences are now among the
   words that must change.
2. The lawyer file quoted an earlier wording of the sentence for the Privacy Policy. It now
   quotes the plan's wording.
3. The plan keeps an email about a bank dispute over a contribution or a tip while the bank
   has not decided, but the sentence for the Privacy Policy did not say so. It does now.
