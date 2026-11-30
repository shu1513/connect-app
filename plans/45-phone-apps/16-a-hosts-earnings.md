# Phone apps, part 16: a host's earnings

**Status:** built on 30 November 2026 (see "As built" at the end); the check script and the
walk on the phones are still to be done by the reviewer. Written 20 November 2026 by the
builder alone. Part of plan 45. Astra checked it once ("ready with changes"); its points are
worked in (the list is at the end). Brought up to date on 27 November 2026, after the website
changed (that list is at the end too).

## For the founder: what this is

A host sees what she has earned, what is ready, and presses "Collect earnings", as on the
website (plan 14).

## What is there today (read in the code)

`src/app/host/earnings.tsx`, `collectEarningsAction`, and `collectEarnings`, `unsentEarnings`
in `src/lib/payments/collect.ts`:

- A host's share of a call is ready 24 hours after the call ends; with a refund request, 2
  days **at the earliest**, and not before she has answered it. Collecting is possible once
  every 24 hours, costs 25 cents, and needs more than 25 cents to be ready. Nothing is sent
  without her press, except by the 12-month collection described below and by the final
  collection the founder can make for a closed host. Not possible while the payout account is not ready. Also not, for a few
  minutes, while a message from Stripe about any bank dispute has arrived and is not yet
  handled: until the helper has read it, nobody collects (`disputeMessageWaiting` in
  `src/lib/payments/collect.ts`); that says nothing about this host owing an answer.
- The box shows what is ready and what is still waiting, line by line, and the amount she
  will receive beside one button. A collection has a number of its own, so pressing twice is
  one collection; it can go through in part, be refused, or be not known yet. Money for a
  host abroad has its own wording (plan 27).
- **A collection Connect starts itself** (plan 46, part 3b; `src/lib/payments/uncollected.ts`):
  when 12 months have passed without a collection of hers going through, counted as that
  file counts them (from her last collection that went through, or from her oldest share
  that is ready), the helper runs the very collection her button runs, with the usual charge, and she is told what was really sent
  (a message "From Connect" and its email). The box marks such a collection with its own
  sentence (`STARTED_BY_CONNECT`) and does not say "You do not need to press again" for it.
- **What the last collection says** has more cases than before: nothing answered yet, an
  amount still being checked, only the collection charge still being checked, and an amount
  that "was not sent in this collection".
- **In the same box: "Money you owe back, or that was taken back"** (plans 46, 47 and 50).
  That list and its screens are part 16b. A debt does not hold a collection back: nothing is
  kept from "Collect earnings" because of it.
- **The yearly statement** (`/host/statement`, `src/lib/payments/statement.ts`; plan 46, part
  5): for one calendar year, month by month, what customers paid, what was given back, what
  Connect carried itself, Connect's fees, her share, and what was sent to her; then "What
  customers paid for" split into calls, memberships, contributions and tips; and what each
  column means. A summary for her own records, not a tax form. **No part of plan 45 had it.**
- The lines are calls, membership months, and, from the website, contributions and tips
  (plan 44 is merged). **The function that reads them hands back whole records, a
  project's name among them.** (The website's caption names each kind: calls, tips,
  contributions, expired member time. An earlier version of this plan said it called a
  contribution "expired member time"; that is no longer so, and nothing on the website
  needs changing.)

## Decisions (the builder's)

1. **One address for what the box shows, one for "Collect earnings",** on the same functions.
   Every amount, what is ready, and when the next collection is possible come from the
   server.
2. **The app's answer is built field by field.** Money from calls is shown as calls. Money
   from memberships is shown as memberships while memberships are on for the apps, and inside
   "Other earnings" when they are not. **Money from contributions and tips is always inside
   "Other earnings":** one line in "ready" and one in "waiting", an amount each, no name, no
   project, no word about what it was, and no way to it. This is the one place where the app
   shows something that came from a project, and the reason is an honest total: it is her
   money, and she collects it with the rest. The server puts each line in its right group
   itself.
3. **"Collect earnings" asks once more,** with the amount she will receive and the charge as
   the server worked it out (up to 25 cents; less when what is ready is made of very small
   shares). The website has one button; on a phone a touch by mistake is easier. Pressing twice is
   one collection. "In part", "refused" and "not known yet" are shown as that.
4. **Not possible?** The app says which reason the server gave and leads to the payout
   account (part 14b) only when that is the reason.
5. **What "Other earnings" may be, and what it may not** *(added 27 November; rewritten after
   Astra's fourth check, when the rule for the apps was put as a rule about what a thing is
   about: see the build plan)*. "Other earnings" is a group without a name. On this screen
   every statement about her money may count that group in, as an amount: what is ready,
   what is waiting, what a collection sent or did not send, and who started that collection
   (she, Connect after 12 months, or the founder for a closed account; the record names
   which). Nothing ever says what the group is made of, and nothing leads from it anywhere.
   - **A collection is shown as what it was,** with its true amounts split into calls
     (memberships, while they are on for the apps) and "Other earnings". A collection that
     held nothing but other earnings is shown the same way, as a collection of "Other
     earnings". "You can collect again from ..." is the true moment, whatever was in the
     last collection.
   - **A call's figures are the call's true figures.** The charge of a collection is taken
     from its largest share, so a call's own line can read differently when something else
     was collected with it. The app shows what was really sent for the call. It does not
     work out what would have been sent if the other money had not existed.
   - **What is still not shown here, because it is about one contribution or one tip and not
     about her total:** money owed back for one (part 16b), a bank dispute over one, and the
     yearly statement's split by kind (decision 7).
   - While a message from Stripe about a bank dispute is waiting to be read, nobody can
     collect for some minutes. That message can be about anyone's payment, so the app says
     "Collecting is not possible right now. Please try again in a few minutes." and not "a
     disputed charge".
   Nothing in the app starts, stops or delays a collection by Connect or by the founder.
6. **Money owed back is part 16b,** built in the same pull request as this part or in the
   next. If this part is merged first, the app's earnings answer says one plain sentence
   whenever such a list would not be empty **for money owed back about a call** (or about a
   membership, while they are on for the apps): "There is news about one of your past payments. The details are in your
   email, and on your earnings page on the website." (It does not say "call": money owed
   back for a membership month has no call.) (The first wording said "you owe money
   back, or money was taken back"; an entry that was called off before anything was taken
   would have made that untrue.) A debt about a contribution or a tip
   makes no sentence and no entry (part 16b, decision 9).
7. **The yearly statement stays on the website** *(changed after Astra's check; the first
   update of 27 November had put it into the app)*. Its monthly figures, its fees column for
   tips and its split by kind cannot be shown without showing what came from projects and
   tips, and "Other earnings" is a nameless total, never a breakdown (decision 5). The app's
   earnings screen has one line that every host sees, whatever she earned: "Your yearly
   statement is on the website." A statement in the app made only of calls would be possible
   later; it would need its own years, sums and fees worked out from calls alone, and is not
   in this build.

## How it is tried

- `payments-check`, `contribution-check` and `abroad-check` unchanged and green.
- Check script: a host with nothing; with money waiting; with money ready; with exactly 25
  cents; twice within 24 hours; the same collection sent twice; without a payout account;
  with a refund request not answered; a host with contribution money ready and waiting: the
  totals are right, both lines say only "Other earnings", and no project name is anywhere in
  the answer; memberships on and off for the apps; a collection the helper started, one the founder
  made for her while her account was closed (seen after it was opened again), and one she
  pressed herself, each with a call share and a contribution in it and each sent in part:
  the true amounts in the two groups, who started it, and nothing that says what "Other
  earnings" is made of; a collection of nothing but tips (shown as a collection of "Other
  earnings"); a waiting message about someone else's bank dispute (the neutral sentence);
  a host with money owed back for a call while part 16b
  is not built (the plain sentence, and nothing more), and one whose only entry was called
  off before anything was taken (the same sentence, which is still true), and a host whose only debt is about
  a contribution (no sentence); no address of the app answers with a statement, and the
  line about the statement is the same for a host with only calls and a host with only tips.
- On the Android test phone, with pictures: each of those states.

## Keeping the 4.9%

A host collecting her own earnings is a payout, not a purchase. Decision 2 is the point to
watch: the line names nothing and leads nowhere.

## Astra's check (20 November 2026): "ready with changes", worked in

1. *The earnings function carries the project's name and whole records.* Decision 2: field by
   field.
2. *A ready contribution would be called membership time.* Decision 2 puts it right. (On 27
   November: the website's caption has since been put right there; nothing of it is left
   for this part.)
3. *"Other earnings" must cover both ready and waiting, and memberships when they are off.*
   Decision 2.
4. *The real rules:* more than 25 cents, 2 days at the earliest, one collection per number,
   the other outcomes, a dispute waiting. "What is there today"; decision 3.

## Brought up to date (27 November 2026)

Read again against the code on `main` after pull request 123. What changed in this plan:

1. *Connect collects for a host who has not collected for 12 months* (plan 46, part 3b). "What
   is there today"; decision 5.
2. *The box lists money owed back* (plans 46, 47, 50). Decision 6 ties this part to part 16b.
3. *The yearly statement was in no part.* Decision 7: it stays on the website, and the app
   says so in one line.
4. *Tips are merged* (plan 44). They were already planned for, inside "Other earnings".

This plan is read against the code once more on the day it is built.

## Astra's check of this update (27 November 2026): "not ready", worked in

1. *A statement with months, a tips-fee column and a split by kind is far more than two
   amounts.* Decision 7 now leaves it on the website.
2. *A debt, and a collection, can exist only because of a tip or a contribution.* Decisions 5
   and 6 show nothing for those. **(Superseded for collections by the fourth check:** a
   collection of nothing but other earnings is shown, as a collection of "Other earnings";
   decision 5. For a debt about a contribution or a tip it still holds.)
3. *Three descriptions were wrong:* the website's caption (it is right already), what stops a
   collection while a bank dispute's message waits, and how the 12 months are counted. "What
   is there today"; decision 2 no longer changes the website.

## Astra's second check (27 November 2026): "not ready", worked in

*(This note and the next record steps that the fourth check undid; decision 5 as it stands
is described in the last note of this file.)*

1. *One call share in a collection does not show why the collection happened.* Decision 5 now
   asks whether the calls alone would have caused it, and says where the exception ends.
2. *Two summaries still said the opposite of the decisions* ("nothing is sent automatically",
   and the website's caption). Corrected.

## Astra's third check (27 November 2026): "not ready", worked in

1. *"The calls alone" was tested the wrong way:* the helper counts from her last collection
   that went through, and from her oldest ready share only if there was none. Decision 5
   applies that rule to the calls' own history.
2. *Three more ways a hidden collection could show:* a charge carried by a larger share, the
   moment she may collect again, and the sentence about a disputed charge. Decision 5.
3. *"Her own press" needed a meaning,* since Connect and the founder can start a collection
   too. Decision 5.

## Astra's fourth check (27 November 2026): "not ready"; the rule itself was put right

The third check's answers had made this screen pretend that other earnings do not exist: a
collection was to be shown only if "the calls alone would have caused it". The fourth check
followed that idea further (a call's receipt, a debt, the moment a phone rings) and showed
that it has no end. The idea was wrong, and it was the builder's, not the founder's. The
founder's rule is that the project and everything about it stay out of the apps. So
decision 5 now says: the nameless group may be counted in wherever her money is counted,
and nothing may be about one contribution or one tip. The build plan says the same for
every part, and puts it to the founder.

## Read against the code on the day it is built (30 November 2026): the code-level plan

Read against `main` after pull request 146 (part 15). **Where this section and the plan above
disagree, this section wins.** No new package and no migration.

**For the founder, in plain words.** Maya is a host. She opens "Your earnings" in the app and
reads what the website's Hosting page tells her: how much is ready, how much is not ready yet
and why, and what her last collection did. She presses "Collect earnings", the app asks once
more with the amount, and the money goes to her Stripe payout account. Every amount is her
true amount. Money from a tip or from her project is counted in under the two words "other
earnings", and nothing more is said about it.

### 1. What the day's code changes in the plan's decisions

1. *A paused host may collect.* The website allows it on purpose (the note on
   `collectEarningsAction`: "pausing stops new requests and calls, it does not keep back money
   already earned"). So both addresses are for "member". The brief for this section asked for
   "active" on the press; that would be a rule of the app's own, so this section follows the
   website (question 1).
2. *Memberships are never "off" for a host in the apps.* In every position of the switch a
   host sees her members (`mayInApp`, the step "host_see"). So a member's call is shown as a
   call and expired member time is named, always. Decision 2's "inside Other earnings when
   they are not on" falls away, and so does the check "memberships on and off" (question 2).
3. *The website shows a collection as totals only:* what was sent, the charge, what is being
   checked, what was not sent. It has no split by kind. The app says the same sentence with
   the same true totals. Decision 5's split of a collection into calls and "Other earnings",
   "a collection of Other earnings" and "a call's true figures inside a collection" have
   nothing to show, and are not built.
4. *"Ready to collect" is one amount with a short caption, not a list.* Only "Not ready yet"
   has lines. So "other earnings" appears in exactly two places: as words in the caption, and
   as one line among what is not ready yet.
5. *The founder's collection for a closed account has no sentence of its own on the website;*
   only the one Connect starts after 12 months has (`STARTED_BY_CONNECT`). The app says what
   the website says. The check case for the founder's collection falls away.
6. *Money owed back that was called off is not in the website's list* (`debtsOfHost`). So
   decision 6's sentence is said exactly when that list holds an entry about a call or a
   member's time. A host whose only entry was called off reads nothing, as on the website.
   Part 16b is the next part and puts its list in the sentence's place.
7. *Reading only reads.* The screen uses what Connect last knew about the payout account. The
   press asks Stripe afresh before any money moves, as the website's press does
   (`collectEarnings`).

Decisions 3 (the app asks once more), 4 (the reason, and the way to the payout account only
when that is the reason) and 7 (the yearly statement stays on the website) stand as written.

### 2. The build, file by file

**`src/lib/payments/earnings-words.ts` (new, with a test).** The sentences of the website's
earnings box that the app says too, moved word for word. `src/app/host/earnings.tsx`,
`src/app/host/page.tsx` and `src/app/host/actions.ts` read them from there; nothing a host
sees on the website changes.

- The title "Your earnings", and the paragraph of rules from the Hosting page ("You collect
  your earnings yourself, with the button below. ... Our fee is 4.9% plus 30 cents per paid
  call ..., and 25 cents each time you collect."), with its paragraph for a host abroad.
- "Ready to collect: $29.36", and the pieces of its caption: "1 call" / "2 calls", "expired
  member time", and how they are joined ("a, b and c").
- Why she cannot collect now: "That is not more than the 25-cent collection charge, so there
  is nothing to collect yet." "Your payout account at Stripe is not ready yet (see above).
  Once it is, you can collect this." "You can collect again from [time]."
- Beside the button: "$29.36, less the $0.25 collection charge: $29.11 will be sent to your
  Stripe payout account. Stripe then pays your bank." (with the ending for a host abroad),
  and the button's words, "Collect earnings".
- "Not ready yet: $31.16", the two kinds of line ("Call on [time]", with "(added time)";
  "Expired member time, month to [time]") and each reason: "ready on [time]", "a refund is on
  its way", "waiting for your answer to a refund request", "your answer to a refund request
  is being applied", "being checked with Stripe", "the customer's bank is disputing this
  charge", "the customer's bank decided for the customer on this charge", "not ready yet".
- "Your last collection, on [time]:" and one function for everything after it ("$29.11 sent
  to your Stripe payout account, after the $0.25 collection charge.", "Nothing is confirmed
  as sent yet.", "... is being checked. You do not need to press again.", "... was not sent
  in this collection.", and the rest). The sentence for a collection Connect started stays
  in `uncollected-words.ts` and is read from there.
- The two closing paragraphs about Stripe paying her bank (at home, abroad).
- What the press answers: "Your collection was accepted. What was sent is shown ...", the
  ending " Nothing was sent and no charge was taken.", and "We could not confirm what
  happened. ...". The website says "under "Getting paid""; the app says "below".
- **Said by the app only:** "other earnings" (the caption's piece), "Other earnings" (the
  line), "Collecting is not possible right now. Please try again in a few minutes.", the
  payout sentence without "(see above)", "Not now", decision 6's sentence, and "Your yearly
  statement is on the website."

**What stays written in the website's page, and in no file the door reads:** the pieces
"1 tip" and "2 contributions", the lines "Tip for the call ..." and "Contribution to ...",
"held back by Connect for now" (only a contribution's share can be), the website's sentence
about a disputed charge, and the whole list of money owed back. The test of the words file
looks for "project", "contribut", "diary" and "tip" in it and must find none.

**`src/lib/app-door/earnings.ts` (new) and its answer type `AppEarnings` (in `types.ts`).**
It calls the website's own functions (`unsentEarnings`, `wouldCollect`, `lastCollectionOf`,
`disputeMessageWaiting`, `collectEarnings`) and builds the answer field by field:

- `title`; `none` (a sentence when there is no earnings box at all: Stripe switched off, or no
  payout account begun, in the payout screen's own sentences) and `toPayouts` (the button to
  the payout screen, only when the payout account is the reason);
- `rules` (the paragraphs above, when the payout account is ready);
- `ready` (the one sentence) and `why` (the one reason she cannot collect now, or nothing);
- `collect`, only when the website would show its button: the collection's number (made by
  the server for this reading, as the website makes it when it draws the button), the
  sentence with the two amounts, and the words of the buttons;
- `waiting`: the total, and lines of words; a call's line also carries the call's number, so
  the app can open that call's results screen (part 10);
- `last` (the sentence about her last collection), `news` (decision 6's sentence, or
  nothing), `after` (Stripe pays her bank) and `statement` (the one line).

**How anything about a project, a contribution, a diary or a tip is left out.** Each share
has a kind in the database, and the database itself ties the kind to what the share belongs
to. One plain function (with its own test) sorts by that kind and by nothing else:

- "card" and "member_call" are a **call**: its start, "(added time)", the amount, the reason.
- "member_expired" is **expired member time**: the month's end, the amount, the reason.
- Everything else, a kind this code does not know included, is **other earnings**: only its
  amount is read, to be added up. Its project's name, the call a tip was given for, the day
  it was taken, its own reason and its number are never read into the answer.

What Maya then reads. She has two calls and a tip ready, and yesterday's call and a
contribution not ready yet. The website says "Ready to collect: $29.36 (from 2 calls and 1
tip)"; the app says "Ready to collect: $29.36 (from 2 calls and other earnings)", with no
count. Under "Not ready yet: $31.16" the app has two lines: "Call on [time], $12.38: ready on
[time]" and "Other earnings, $18.78: not ready yet". All other earnings that wait are that one
line, with one amount and always those words, last in the list. **The totals are the true
totals:** ready, not ready, the amount beside the button, the charge and the last collection
all count everything, because one collection sends everything. Nothing leads anywhere from
"other earnings".

A disputed call's line says the website's words without a link (the dispute's screen is part
16c). While a message from Stripe about any bank dispute waits, the reading and a refused
press both say the neutral sentence; the website's own sentence is never sent.

For `news`, the website's list of money owed back is read and every entry whose payment is of
the kind "contribution" is dropped first. If anything is left, the one sentence is said.

**Routes.**

- `GET /api/app/hosting/earnings`, gate "member": the answer above.
- `POST /api/app/hosting/earnings/collect`, gate "member" (point 1), with the collection's
  number: `collectEarnings`, exactly as the website's button. Accepted: the sentence for
  that. Refused: the website's reason and " Nothing was sent and no charge was taken." A
  fault after which nobody can say what happened: "We could not confirm what happened ...",
  never "nothing was sent". A number that is not one, or is another host's, gets the door's
  plain "That could not be used. Please try again."

**The app.** `mobile/src/app/hosting/earnings.tsx`, a shape check in
`mobile/src/lib/earnings-rules.ts` (with a test), and a button "Your earnings" on the Hosting
screen for everyone with a host profile. The steps:

1. The screen asks the server each time it comes to the front, and shows the waiting sign
   until the answer is there (as the payout screen does).
2. Maya reads the box. If she cannot collect, she reads the one reason; "Getting paid: your
   payout account" is offered only when the payout account is that reason.
3. She presses "Collect earnings". The app asks once more in the page, with the same
   sentence ("... $29.11 will be sent ..."): "Collect earnings" or "Not now".
4. On yes, the app sends the number it was given. Two quick presses are one request, and the
   same number is one collection in any case.
5. Whatever comes back, or nothing, the app says it and reads again. The screen then shows
   "Your last collection ..." and "You can collect again from ...", and no button. An answer
   that arrives after she left the screen is not said on a later visit.

### 3. How it is tried

**`scripts/app-earnings-check.ts` (new),** through the app's two addresses, with its own
people, removed at the end, and Stripe's test mode for the sending.

- *Each refusal:* signed out, at both addresses; a host with no payout account (the sentence
  and the way to the payout screen; a press refused); a payout account that is not ready;
  nothing ready; exactly 25 cents ready; a second collection within 24 hours; a number that
  is not one; another host's number; a waiting message about a bank dispute (the neutral
  sentence in the reading and in the refusal, and the word "disputed" in neither).
- *Each step:* a call's share not ready yet ("ready on"); with a refund request not answered;
  ready, with the right two amounts beside the button; the press accepted and the share
  sent; the same number sent twice is one collection; read again: the last collection, "You
  can collect again from", no button; a paused host reads and collects; a host abroad reads
  the two sentences for abroad; a collection Connect started (written into the database)
  carries Connect's sentence and not "You do not need to press again"; one share still being
  checked (written into the database) reads as that.
- *What no answer holds:* Maya with a tip ready, a contribution waiting and one call: both
  totals count them; the caption says "other earnings"; there is one line "Other earnings"
  with the right amount. One collection sends the call and the tip together, and the last
  collection's amounts count both. In every answer of the run, refusals included: no project
  name, no contributor's name, not the number of the call the tip was for, none of the words
  "project", "contribut", "diary", "tip", no payment number, no number of Stripe's, no email
  address.
- *Decision 6:* money owed back for a call: the sentence; only for a contribution: no
  sentence; none: no sentence.
- *The statement:* the line is the same for a host with only calls and one with only tips,
  and no address of the app answers with a statement.

**Unit tests:** the words file (the website's sentences to the letter, every case of the
last collection, and none of the four words); the sorting function (a record that carries a
project's name and a tip's call gives an answer with neither); the app's shape check.

**The website's own checks, unchanged and green:** `payments-check` (with `--payouts`),
`contribution-check`, `abroad-check`, and `tip-check`, which reads the earnings box on the
page itself. Lint, the type check and the unit tests, website and app.

**On the phones,** Android test phone and iPhone simulator, with pictures: nothing ready;
money not ready yet with its reasons; money ready, the question, and the collection
accepted; the screen afterwards; a host with other earnings in both places; the payout
account not ready, with the way to its screen.

### 4. Questions for the checker

1. The website lets a paused host collect, on purpose. This section does the same from the
   app (gate "member" on the press), against the brief's "active". Is that right, or should
   the app refuse a paused host and send her to the website?
2. Is it right that expired member time is named in every position of the apps' switch,
   because a host always sees her members in the app? Or should it sit inside "other
   earnings" while the switch is not "on", as the plan first said?
3. The line "Other earnings" always reads "not ready yet", with no day. Would a day (the
   first day some of it becomes ready) still be about her total, or already about one
   contribution or one tip?
4. For decision 6's sentence, is the kind of the payment on the entry itself the right test
   of what money owed back is about, for a refund and for a lost bank dispute alike?

## Astra's check of the code-level plan (30 November 2026)

Astra read the code-level plan against the code and said "ready with changes". It found the
core sound: the app can use the website's own collection and show true totals without saying
what any one tip or contribution was for. Four points had to be put right, and five smaller
ones. All are taken. **Where this section and the code-level plan disagree, this section
wins.**

### The four that had to be put right

1. *The sentence about money owed back could vanish for no reason.* Maya has one settled entry
   about a call and nine newer settled entries about tips. Her app says the sentence. A tenth
   entry about a tip is settled, and the sentence is gone, although nothing about her call
   changed: the website's list keeps only the latest ten that are over, and the code-level
   plan sorted out the tips after that cut. **Now** the app asks one yes-or-no question of its
   own: has this host any entry that the website would show (so none that was called off, and
   none that owes nothing) whose payment is a call's or a member's (the kinds "card",
   "member_call" and "member_expired")? No order and no limit of ten. The sentence changes too:
   "There is news about one of your past payments. See your messages on the website." Maya's
   email can have bounced, and an older call can have dropped off the website's earnings
   list; her message on the website is always there, and it carries the link.
2. *The button could stay hidden after Stripe had finished.* Stripe finishes checking Hana's
   payout account overnight. Connect's saved note still says "not ready", so the reading
   withheld the button, and the fresh look at Stripe that a press makes could never happen,
   because there was nothing to press. **Now** the reading asks Stripe each time, as the
   website's page does when it opens, and only asks: it writes nothing down. The function
   that asks Stripe and writes the answer down (`refreshPayoutsReady`) is split in two; the
   half that asks Stripe and looks at the country and at what the account can do is used
   alone here, and writing down stays with those who did it before. If Stripe cannot be
   asked, the saved note is used and the screen says so: "We could not check your payout
   account with Stripe just now. What is shown here is what we last knew." This replaces
   point 7 of section 1.
3. *The app promised what follows a press, and only the server knows that.* Priya presses
   "Collect earnings" while a message about a bank dispute is waiting. Her press is refused.
   She has no last collection and has used none of her 24 hours, and a few minutes later her
   button can be back. Step 5 had promised a last collection, "You can collect again from
   ..." and no button after every press. **Now** the app says what the press answered, reads
   again, and shows whatever the server then says, and nothing more. If no answer comes back
   at all, the app says "We could not confirm what happened", in words that do not take "a
   collection shown below" as proof: Priya may have last week's collection on her screen, and
   that says nothing about today's press. The sentence tells her to look at the time of her
   last collection. The press may wait as long as a picture that is being sent (the request
   option `slow`), because the sending alone can take 20 seconds and the phone otherwise
   gives up after 15.
4. *A refusal could carry words about a contribution.* Collecting holds Maya's contributions
   on the way, and one of those steps can refuse with "Contribution not found."; the website
   prints whatever a refusal says. **Now** exactly four refusals leave the server for the app
   as they are: the payout account is not ready, earnings were already collected in the last
   24 hours, nothing is ready, and what is ready is not more than the charge. The waiting
   message about a bank dispute and every other refusal read "Collecting is not possible
   right now. Please try again in a few minutes." A number that is not one, or that belongs
   to another host's collection, gets the door's plain "That could not be used. Please try
   again." "We could not confirm what happened" stays an answer of its own, and never says
   "nothing was sent". Only the wording at the app's door changes; the website is as it was.

### The four questions, as Astra answered them

1. *A paused host:* yes, both addresses are for "member". Pausing stops new requests and
   calls; it does not keep back money already earned. A closed account and nobody signed in
   are still refused.
2. *Expired member time:* yes, it is named in every position of the apps' switch. A host
   always sees her members in the app, and what a membership earned her belongs to that.
3. *"Other earnings" keeps no day.* If Maya has one tip waiting, the first day would be that
   tip's day, and a refund or a hold can keep it waiting past that day anyway. The amount and
   "not ready yet" are true.
4. *What money owed back is about:* yes, the kind of the payment the entry itself names. A
   refund and a lost bank dispute both write that payment down, also when the dispute was
   over a membership month. A tip's payment has the kind "contribution" even though the tip
   was given for a call, so it makes no sentence.

### Smaller, all taken

- *One call with added time is one call.* Maya's call was made longer once, so it has two
  payments; the caption counts the call, not the payments ("1 call"). The website's "(from 3
  payments; ...)" beside "Not ready yet" is left out of the app: it would count what the app
  does not name.
- *A disputed call or member's month:* whether the line says "the customer's bank is disputing
  this charge" or "... decided for the customer on this charge" is read from the dispute's
  own record, as on the website. No link is sent.
- *Times travel as moments,* in the sentence parts the app already knows, so the phone writes
  them in the host's own time.
- *"Another host's number" is tried with a collection that was accepted.* A number that was
  only drawn beside a button belongs to nobody yet. No table for handed-out numbers is built.
- *`tip-check` is run with `--payouts`:* without it, its look at the website's earnings box
  is skipped.

### Found sound, and kept

- *Whose money moves.* Both addresses take the host from the sign-in and from nowhere else,
  and the press names that same person as the one who pressed. Sending an accepted number
  again starts nothing new; another number meets the 24 hours.
- *The amounts and the button.* The order of the reasons is the website's: a small amount
  first, then the payout account, then the 24 hours, then the waiting dispute message. With
  nothing ready there is no sentence about a small amount. When she collected lately and has
  too little to collect, "You can collect again from ..." stands with her last collection.
- *What stays private.* Sorting by the kind of the payment before any caption or line is
  made; the last collection as totals (its day, what was sent, the charge, what is being
  checked, what was not sent), also when all of it came from tips; Connect's sentence only
  for the collection after 12 months.

### What this changes in "How it is tried"

- The payout account: a real test account that Stripe says is not ready (no button, the way
  to the payout screen); an account Stripe cannot be asked about (the saved note, and the
  sentence that says so); and nothing written down by reading.
- Decision 6: the sentence stays when ten newer entries about tips are settled after one
  about a call; an entry that was called off makes none.
- A press refused while a dispute message waits leaves no last collection and uses none of
  the 24 hours; the button is back once the message is handled.
- Another host's number: taken from that host's accepted collection.
- No refusal carries the words of an inner step ("Contribution not found.").

## As built (30 November 2026)

Built by the plan's builder, as the code-level plan says with Astra's changes. No new package
and no migration.

**For the founder, in plain words.** Maya is a host. On her phone she opens Hosting and
touches "Your earnings". She reads "Ready to collect: $17.38 (from 1 call and other
earnings)". Under it: "$17.38, less the $0.25 collection charge: $17.13 will be sent to your
Stripe payout account. Stripe then pays your bank." and the button "Collect earnings". She
presses it. The app asks once more, with the same sentence and two buttons, "Collect
earnings" and "Not now". She presses "Collect earnings". The app says "Your collection was
accepted. What was sent is shown below.", and below it now stands "Your last collection, on
[today's time]: $17.13 sent to your Stripe payout account, after the $0.25 collection
charge. You can collect again from [tomorrow's time]." The button is gone until then.

Part of that $17.38 was a tip of $5.00. The app counts it in, because it is her money and one
collection sends everything. It never says that it was a tip, who gave it, for which call,
or when. It says "other earnings", and nothing can be touched there. Yesterday's call, which
is not ready yet, has a line of its own ("Call on [time], $12.38: ready on [time]"), and
touching that line opens the call's results.

If Maya cannot collect, she reads the one reason: too little is ready, she collected in the
last 24 hours, or her payout account at Stripe is not ready. Only in that last case the
screen offers the way to "Getting paid: your payout account".

**What was built**

- `src/lib/payments/earnings-words.ts` (new, with a test): the sentences of the website's
  earnings box, of the paragraph of rules above it, and of what "Collect earnings" answers.
  The website's box (`src/app/host/earnings.tsx`), its Hosting page (`src/app/host/page.tsx`)
  and its button (`src/app/host/actions.ts`) read them from there. What a host reads on the
  website is the same, word for word. The website's own pieces about tips and contributions
  stay written in its page, where the app's door cannot read them.
- `src/lib/payments/collect.ts`: the four refusals a host can wait out (payout account not
  ready, collected in the last 24 hours, nothing ready, not more than the charge) are read
  from the words file, with the same words as before. Nothing else in it changed.
- `src/lib/payments/hosts.ts`: `refreshPayoutsReady` is split. The new `payoutsReadyNow` asks
  Stripe and writes nothing down; `refreshPayoutsReady` calls it and writes the answer down
  as before, so nothing changes for those who used it.
- `src/lib/disputes/takeback.ts`: one new question, `hasDebtAbout`: has this host any money
  owed back that the website would show, about a payment of these kinds? Yes or no.
- `src/lib/app-door/earnings-shown.ts` (new, with a test): the sorting. A payment of the kind
  "card" or "member_call" is a call, "member_expired" is expired member time, and everything
  else, a kind nobody has thought of yet too, is "other earnings", of which only the amount
  is read. Also here: which refusals the app is told as they are.
- `src/lib/app-door/earnings.ts` (new) and the answer type `AppEarnings` in
  `src/lib/app-door/types.ts`: the answer, built field by field with the website's own
  functions, and the press on the website's own `collectEarnings`.
- `GET /api/app/hosting/earnings` and `POST /api/app/hosting/earnings/collect`: both for
  "member", so a paused host can read and collect, as on the website.
- The app: `mobile/src/app/hosting/earnings.tsx` (the screen),
  `mobile/src/lib/earnings-rules.ts` (the check that an answer is whole, and what to say
  after a press; with a test), the screen's entry in `mobile/src/app/_layout.tsx`, and the
  button "Your earnings" on the Hosting screen for everyone with a host profile.
- `scripts/app-earnings-check.ts` (new): see "Checked" below.

**How each of Astra's four points was built**

1. *Money owed back:* `hasDebtAbout` is asked with the three kinds a call or a member's time
   can have. No list is read and nothing is cut at ten. The sentence is "There is news about
   one of your past payments. See your messages on the website."
2. *The payout account:* every reading asks Stripe with `payoutsReadyNow` and writes nothing.
   If Stripe cannot be asked, the saved note is used and the screen says "We could not check
   your payout account with Stripe just now. What is shown here is what we last knew."
3. *After a press:* the app says the answer, reads again, and shows what the server then
   says. The sentence for "no answer came back" is handed to the app together with the
   button, so it is the server's sentence also when the server cannot be reached: "We could
   not confirm what happened. Look at the time of "Your last collection" below: if it is from
   just now, your collection was made and you do not need to press again." The press waits up
   to 90 seconds.
4. *Refusals:* the four named ones are said as they are, followed by "Nothing was sent and no
   charge was taken." Every other refusal, the waiting message about a bank dispute among
   them, reads "Collecting is not possible right now. Please try again in a few minutes." A
   number that is not one, or is another host's, gets "That could not be used. Please try
   again."

**The builder's choices (small, unconfirmed)**

- The step that asks once more has no question of its own: it is the same sentence in a box,
  with "Collect earnings" and "Not now".
- One sentence serves both for the waiting dispute message and for a refusal from an inner
  step ("Collecting is not possible right now. ...").
- The wording of the app's "We could not confirm what happened" sentence (above) is the
  builder's.
- In the caption the order is: calls, expired member time, other earnings.
- A call's line is touched as a whole to open the call's results; there are no extra words
  for a link.
- The sentence about news stands in a marked box, so that it is not overlooked.
- The screen reads afresh each time it is opened or come back to from another screen, and
  when it is pulled down. It does not read again by itself when the whole app comes back
  from the background.
- Someone with no host profile who reaches the address reads the payout screen's sentence
  ("First send your host profile ...") and no line about a statement. The app's button is
  only shown to people with a profile.

**Checked by the builder**

- The type check, website and app: passed.
- Lint of every file changed or added (website), and `expo lint` (app): passed.
- The app's unit tests: 259 of 259 passed, the 4 new ones among them.
- The website's unit tests: 1427 of 1427 passed, the 14 new ones among them. In three earlier
  runs one test of shrinking a very large picture (`src/lib/projects/copy.test.ts`) ran into
  its 5-second limit, while the computer was very busy with other sessions; it passed alone,
  and in the whole run once the computer was calmer. This part does not touch that file or
  anything it uses.
- The new unit tests: the website's sentences to the letter and every case of the last
  collection; that the words file itself holds none of the words "project", "contribut",
  "diary" or "tip"; that the website's three files read the sentences from the words file;
  the sorting (a record with a project's name and a tip's call gives an answer with
  neither); the caption counting calls and not payments; each reason; a disputed call open
  and lost; the refusals; the app's check of an answer and what it says after a press.

**The check script (written by the builder, run by the reviewer)**

`scripts/app-earnings-check.ts` needs the shared test website, so the reviewer ran it. Its
cases: signed out at both addresses; a host with
no payout account, and someone who is no host; a number that is not one; nothing earned;
exactly 25 cents; a call not ready yet, and with a refund request not answered; a share
ready, with the two amounts beside the button; a host abroad; a tip ready and a contribution
waiting with her calls (the totals, the caption, the one line); a host with only tips; the
line about the statement, and no address with a statement; money owed back in five steps
(none, only a tip, called off, a call, then ten newer ones about tips); a collection Connect
started with a share being checked; a payout account Stripe has not finished (nothing
written down by reading). With `--payouts`, on the test payout account of host@test.local:
each refusal of a press; a press while a dispute message waits; a real call and a real tip
sent in one collection; the same number twice; the screen afterwards; a second collection
within 24 hours; another host's accepted number; a paused host. At the end: no project's
name, giver's name, tip's call, payment number, number of Stripe's, email address or link in
any answer of the run.

**Checked by the reviewer (30 November 2026)**

- `scripts/app-earnings-check.ts` with `--payouts`: 63 checks, all pass. (Its first run
  failed in a few checks only because the running test website still held an old copy of
  `hosts.ts`; after the website was restarted, everything passed. See the note below.)
- Unchanged and green: `payments-check` (185), `tip-check` (151), `contribution-check` (327),
  `abroad-check` (45), `owed-check` (158), `app-hosting-check` (81).
- Lint, the type check and the unit tests, website (1427) and app (259): passed.

**On the phones (30 November 2026).** Android test phone, as the test host, with test money
in Stripe's test mode. "Your earnings" showed the rules, "Ready to collect: $24.76 (from 2
calls)", the sentence with $24.51 after the $0.25 charge, the button, and "Not ready yet"
with each call's line and its "ready on" time. "Collect earnings" asked once more, with
"Collect earnings" and "Not now". On yes the screen said "Your collection was accepted. What
was sent is shown below.", then "Ready to collect: $0.00" and "Your last collection, on Nov
29, 8:18 PM PST: $24.51 sent to your Stripe payout account, after the $0.25 collection
charge. You can collect again from …", then the paragraph about Stripe paying her bank and
"Your yearly statement is on the website."

**Not walked on the phones:** the iPhone, and a host with other earnings. The check script
covers other earnings.

**About the check script.** Its part with real test money takes a real tip the way
`tip-check` does (the money is taken with a clock three days ahead) and then collects it
through the app's address at the real time, after moving the share's date back in the
database. The builder had only read that order in the code; the reviewer's run tried it, and
it passes. The script needs the always-on helper stopped, because for a few seconds it
leaves a dispute message and a transfer with no answer in the database.

## The reviewer's first run of the check script (30 November 2026)

`app-earnings-check --payouts`: 60 passed, 4 failed. All the failed checks were the same thing:
every reading said "We could not check your payout account with Stripe just now", also for
an account Stripe can be asked about. The website's log showed a "TypeError" within about 20
milliseconds, so Stripe was never asked.

**What the builder found.** No fault in the code of this part was found. Run on its own,
outside the website, `payoutsReadyNow` reaches Stripe. The test website that the run used had
been started at 18:30, and `payoutsReadyNow` was added to `src/lib/payments/hosts.ts` at
19:19. The website's loader, when it loads a file's code, keeps the copy it already has
("install the factory for each module ID that doesn't already have one", in its own runtime
file). So the running website most probably still held the old copy of `hosts.ts`, in which
`payoutsReadyNow` does not exist: calling it fails at once with a TypeError, while the old
`refreshPayoutsReady` goes on working, which is why every press and all the website's own
checks passed. **This is the builder's reading of the evidence, not something that was seen
directly:** the log held only the word "TypeError", and the builder may not start or stop a
website.

**What was changed.** One line: the log now says the error's name and its message, cut to 300
letters (never the error itself, which from Stripe can carry a whole account).

**What the reviewer should do.** Stop the test website, start it again, and run
`app-earnings-check --payouts` once more. If the same checks still fail, the log line now
says why.

## Changed on 30 November 2026: one time zone on the screen (plan 58)

"Times travel as moments" no longer holds for this screen. Since part 16c its list of bank
disputes names a call's time in the account's zone, while every other line was in the phone's
zone. By `plans/58-one-time-zone-on-a-screen.md` the server now writes every time on the
earnings screen out for the time zone saved on her account, in the emails' words. Everything
else in this plan stays as built.
