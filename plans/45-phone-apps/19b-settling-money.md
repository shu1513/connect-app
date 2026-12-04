# Phone apps, part 19b: deleting your own account (settling the money)

**Status:** a plan only. Written 20 November 2026 by the builder alone. Part of plan 45. Made
when Astra's second check split part 19 again. The "Delete my account" button is still shown
to nobody after this part (see part 19). Brought up to date on 27 November 2026, after the
website changed (the list is at the end); it goes to Astra again, with parts 19 and 19c,
before it is built.

## For the founder: what this is

After a person has asked to delete their account (part 19), whatever money is still open is
finished properly: holds, refunds, a host's last earnings. Nobody loses money because someone
left, and a host does not have to sign in again to get hers.

## What is there today (read in the code)

- A host's earnings are sent only by a collection (`collectEarnings` in
  `src/lib/payments/collect.ts`): not more often than every 24 hours, and
  `collectionAmounts` (`src/lib/payments/pricing.ts`) refuses any total of 25 cents or less,
  since the collection charge would eat it. The charge is up to 25 cents and is written into
  the books with each transfer. A transfer can be refused or its outcome not known yet.
- The founder can make a final collection for a closed host (`collectForClosedHost`), to her
  own payout account.
- Money can be held with no date: a bank dispute, a payout account that is not ready, a
  refund request the host has not answered (the founder can close one that is never
  answered).
- A cancelled call's hold or charge is finished by the helper (`src/lib/payments/jobs.ts`),
  as are membership months and held contributions.
- **The helper can already start a collection itself** (plan 46, part 3b;
  `src/lib/payments/uncollected.ts`): for a host with no collection in 12 months it runs the
  whole of what her button runs, written down as started by the helper, with the usual
  charge. It never touches a closed account.
- **Money a host owes back** (`host_debts`; plans 46, 47 and 50): after Connect refunds a
  payment she had collected, or a bank dispute over it is lost. She is told by an email whose
  arrival is recorded; nothing is taken before 14 days after that; she can object; then
  Connect asks Stripe to take the amount back out of what it sent her. Such a debt can
  **begin after she has left**: a refund or a lost dispute over an old payment.
- **A bank dispute** (plan 47) can be open on a payment of a deleting customer or host, and
  can arrive months later. For some of them the host is asked to choose the answer: her
  time is at most 24 hours from the moment she is asked, less when the bank's deadline is
  near (the server stores it, `askUntil`), and if she is asked and does not choose, Connect
  sends its proof (`src/lib/disputes/rules.ts`).
- **Debts come in more than one kind** (`src/lib/disputes/takeback.ts`). One from a refund,
  for a payment made before the host held a published Host Agreement, is only written down
  ("waiting") and settled by a person. One from a lost dispute is in the state "told" and is
  taken by the app after its notice; so is one from a refund, but only when the app can
  show that she had accepted the published Host Agreement in time for that payment (where
  it cannot, or the charge cannot be matched, the debt stays "waiting"). **A debt can be objected to while it is "told", and only then:**
  the 14 days are the earliest moment of taking, not the end of her right to object, so
  she can still object later if the taking was delayed or the notice's arrival is not
  confirmed; once it is answered or being taken, no new objection is taken. Money can also be owed *to* the
  host, when more was taken than was owed.
- **A collection can be under way when the lock falls:** a transfer that was sent to Stripe
  before, whose answer comes after; the helper's 12-month collection among them.
- **Refunds and pay-backs to a card** can be "on its way" for days; the helper finishes them
  and never sends an old request again after standing still too long (pull requests 113,
  116 and 121).
- **Tips** (plan 44) are collected with the rest of a host's earnings.

## Decisions (the builder's)

1. **Holds, charges and refunds of a deleting person's calls are finished by the code that
   finishes them today.** Nothing new is built for them; the check script proves each one
   ends.
2. **A host's last earnings are sent to her without her signing in.** Whenever some become
   ready, the helper makes a collection to her own payout account, written into the record
   as started by the helper for a deletion. **For such a collection only:** every ready cent
   is sent, even 25 cents or less, and no collection charge is taken; the books show a charge
   of zero on each transfer. Shares that become ready later, or were refused, are tried again;
   a transfer whose outcome is not known is cleared up first, never sent a second time.
3. **A refund request she had not answered** goes to the founder, as one that is never
   answered does today.
4. **What truly cannot be sent** (no working payout account, an open dispute) stays in the
   books as owed, with the reason. The founder sees these in a list on the admin pages.
   **Every** person who deletes an account gets a reference for it, of the same kind,
   whatever they had: it is what they name when they write to support afterwards. **What
   is known before she confirms and what is known after are two things.** Before: what is
   ready and waiting, and what already stands in the way (no working payout account, an
   open dispute); the website's screen shows all of that, the app's only the fields part 19,
   decision 3, lists (no dispute and no debt among them). After: what was really sent, refused, or is still on its way, which
   nobody can know at the press; that comes by email, as it happens. None of it is ever in
   the app's answer to the press: there the reference and
   the general sentences are all there is, the same fields with the same shape for a host
   with unsent money and for a person with none (part 19, decision 3). Her payout account's details are kept until then, and not
   longer.
5. **Her payout account at Stripe is closed** only when Stripe allows it: nothing owed,
   nothing on its way.
6. **When everything of a deletion is settled, that is written down;** part 19c's wiping
   waits for it only for the things that need it.
7. **Decision 2 borrows the helper's own collection, with rules of its own** *(added 27
   November; rewritten after Astra's check)*. The 12-month collection waits for an age, keeps
   a day between tries and gives up for a week after a miss; none of that fits a deletion.
   So a deletion's collection has its own rule for when it runs (as soon as a share is
   ready, and again whenever another becomes ready). **First, whatever was already under way
   is cleared up:** a transfer sent before the lock, by her own press or by the 12-month
   collection, is followed to its answer and never sent again. The two differences of
   decision 2 (every ready cent, no charge) hold only for a collection that was begun for
   the deletion; one begun before it keeps the charge it had.
8. **Money she owes back does not go away with the account** *(added 27 November; rewritten
   after Astra's check; the builder's, and a point for the lawyer)*.
   - **Each debt keeps the state and the direction it has.** One that waits for a person
     stays with that person. One that the app takes goes on along its way: the notice, the
     14 days, her objection, the taking at Stripe. **Money that is owed *to her* has one way to her, and only one.** Some
     of it already has a way of its own: after a dispute is decided for her, or after too
     much was taken, a person at Connect is told to send it by hand. A status that says
     "over", or a message that told the founder to pay, is no proof that she got it. So
     before a deletion's collection takes any such amount in, it is settled which way it
     goes and whether it was already sent by hand; nothing is sent twice, and nothing is
     dropped because its debt looks finished.
   - **A case that had begun counts as hers even if its debt is written later.** A refund
     or a bank dispute that was already under way at the lock belongs to the deletion's
     open cases, whenever the helper gets round to writing the debt down. Otherwise the
     helper's timing would decide who carries it.
   - **What must be kept until the case is over, and only until then:** her email address;
     the notices still waiting to be sent; and the record that ties a delivery report to its
     notice, because the 14 days, and the 3 days after an answer, are counted from delivery
     (part 19c, decisions 3b and 5). Every later notice of that case goes to the address
     kept for it, also after the address on her emptied account has been replaced. **The
     last notice of a case is part of the case:** when a debt is settled or a dispute ends,
     the app closes the case and queues its closing notice in one step, so the address is
     kept until that notice has been sent or given up on, not only "while the case is open".
     **And the end of one case can be the beginning of another:** a bank dispute that was
     open at the lock can close, send its closing notice, and only afterwards have its debt
     written down by the helper. So the address is let go only when the underlying case has
     been looked through for debts and repayments that follow from it, each of those has
     finished, and their notices have been sent or given up on.
   - **Her objection** comes by email to support, since she can no longer sign in. It counts
     from the moment it **arrived**, not from when a person typed it in: the founder's page
     takes the day **and the time** it came (a day alone cannot tell the two sides of a
     deadline on that day apart), and the taking is put on hold at once. Whether it counts
     is judged by the debt's state at that moment: still "told", then it counts. If the money was taken in
     between, it is given back.
   - Her payout account at Stripe is not closed while any of this is open (decision 5).
9. **A debt, or a bank dispute, that begins after the deletion** *(added 27 November; open)*.
   The payment's record is kept, so the app can still work out what she would owe. But there
   is nobody left to tell and, once her payout account is closed, nothing to take it from.
   The builder's first answer: Connect carries it, the books say so with its reason, and the
   founder sees it in the list of decision 4. (What the proof for such a late dispute may
   still say about a wiped person is asked with it: part 19c, decision 3b.) So that deleting is not a way out of a refund
   that is plainly coming, the confirmation screen tells **every** host, in the same words,
   that payments made in the past can still be disputed by a customer's bank, and the
   lawyer is asked whether a payout account's closing may wait for that time. The sentence
   is general on purpose: a count of her own payments could be about nothing but contributions or
   tips (part 19, decision 3).
10. **A customer's side** *(added 27 November; rewritten after Astra's check)*. A refund or a
    pay-back to a card can be owed and not yet sent, on its way, paid, or stuck: it can fail
    at Stripe, fall back to "owed", be frozen by a bank dispute, or need a person. None of
    those needs the account to be open, and **none may be lost with it:** each such claim is
    a named open case, kept with what is needed to finish it, until it is paid or a person
    has closed it. An open bank dispute of theirs runs on to its end.

## How it is tried

- `scripts/delete-account-check.ts` grows: a host with earnings ready (sent, no charge,
  the books say zero); with 25 cents (sent); with earnings not ready yet (sent later by the
  helper); a transfer refused (tried again); a transfer not known (cleared up, never twice);
  without a payout account (listed for the founder, with its reference); a refund request not
  answered (with the founder); a customer with a held call (the hold ends as agreed in part
  19); a member's month; a held contribution; a host with a debt in each state it can have
  at the deletion (told, objected, answered, being taken, waiting): each stays open, her
  address is kept for it and removed when it is over, and her payout account is not closed
  before; a refund of an old payment after the deletion (carried by Connect, in the
  founder's list); a customer with a pay-back on its way (it arrives); a host for whom the
  12-month collection would also be due (only this part's collection runs); a transfer the
  12-month collection had sent before the lock, answered after it (followed to its answer,
  with its charge, never sent twice); a debt that waits for a person, one the app takes,
  and money owed to her; a refund under way at the lock whose debt is written a day later
  (hers, not Connect's); an objection that arrived by email on day 13 and was entered on
  day 15 (it counts, and what was taken on day 14 is given back); a customer whose pay-back
  failed at Stripe after the wipe would have run (the claim is still there, and is paid).
- `payments-check`, `refunds-check`, `membership-check`, `contribution-check` unchanged and
  green.

## For the lawyer (added to `docs/for-the-lawyer.md` with this part)

How long may money that could not be sent to a deleted host be kept, and what must she be
told? *Added 27 November:* may Connect keep her email address, and her payout account open,
while she owes money back or while a customer's bank can still dispute a payment; and who
carries a refund or a lost dispute that begins after she has left?

## Keeping the 4.9%

A payout, not a purchase. The waived charge costs Connect at most 25 cents for each
collection made for a deletion, and there can be more than one for a host whose shares
become ready on different days.

## Brought up to date (27 November 2026)

Read again against the code on `main` after pull request 123. What changed in this plan:

1. *The helper can start a collection itself* (plan 46, part 3b). Decision 7 builds on it.
2. *A host can owe money back* (plans 46, 47, 50). Decisions 8 and 9. **Decision 9 is open:**
   what happens to a debt that begins after she has left is for the founder and the lawyer.
3. *Refunds and pay-backs can be on their way for days, or get stuck.* Decision 10.

It goes to Astra with parts 19 and 19c before any of them is built.

## Astra's check of this update (27 November 2026): "not ready", worked in

1. *A 12-month collection can be under way when the lock falls, and its rules do not fit a
   deletion.* Decision 7.
2. *Not every debt is taken after 14 days, and money can be owed to the host.* "What is there
   today"; decision 8.
3. *An objection sent in time could be entered too late, and wiping the delivery records
   would break the deadline.* Decision 8, with part 19c.
4. *A refund is not "arriving" until it has arrived.* Decision 10.
5. *A sentence with her own count of payments could appear only because of a contribution.*
   Decision 9 says it to every host alike.
6. *The time for a bank dispute's choice, and the cost of the waived charge, were put too
   simply.* "What is there today"; "Keeping the 4.9%".

## Astra's second check (27 November 2026): "not ready", worked in

1. *Money owed to a host could be sent twice, or not at all.* Decision 8: one way for each
   amount, settled before a deletion's collection takes it in.
2. *A reference promised "on the confirmation screen" would differ for a host with unsent
   contribution money.* Decision 4: everyone gets one, and the figures are not in the app.
3. *An objection needs its time, not only its day; later notices need the kept address.*
   Decision 8.
4. *The time for a bank dispute's choice is the stored one.* "What is there today".

## Astra's third check (27 November 2026): "not ready", worked in

1. *"What could not be sent" cannot be on a screen before the press.* Decision 4 separates
   what is known before from what is known after.
2. *Which debts can be objected to, and until when, was put too narrowly.* "What is there
   today"; decision 8.
3. *A case's closing notice is queued after the case is closed.* Decision 8, with part 19c.

## Read against the code on the day it is built (30 November 2026): the code-level plan

Read against `main` after pull request 148 (part 16), together with part 19's section of the
same day. **Where this section and the plan above disagree, this section wins.** No
migration and no new package. The "Delete my account" button is still shown to nobody after
this part.

**For the founder, in plain words.** Maya is a host. She deletes her account with $29.36
ready to collect and $31.16 not ready yet. The next day the helper sends her $29.11 (the
$29.36 less the usual 25-cent collection charge) to her own payout account at Stripe, and an
email tells her. Four days later the rest is ready, and the helper sends that too. Maya does
not sign in, and nobody at Connect presses anything.

**The one idea of this section:** the website already has almost all of it. The helper can
already make a collection by itself (for a host who has not collected for 12 months). It
only has to do the same for a host who deleted her account, without the 12 months.

### 1. What the day's code changes in the plan's decisions

1. *Today a closed host's earnings are sent by hand:* you press "final collection" on the
   admin page (`collectForClosedHost`), and the helper's own collection never touches a
   closed account. The smallest change that keeps "nothing by hand": the helper's collection
   (`src/lib/payments/uncollected.ts`) also runs for an account with the mark "deleted by
   its owner". Your button stays for accounts you closed yourself.
2. *The usual rules and the usual charge hold:* 25 cents each time, nothing is sent when 25
   cents or less is ready, and 24 hours between two collections. **Decision 2's "every cent,
   and no charge" and decision 7's rules of its own are not built.** What that costs Maya: 25
   cents for each collection. An amount of 25 cents or less stays in the books and on your
   list "money not yet collected", as it does for any host today (question 1).
3. *"First clear up what was under way" is already there.* A new try is refused while one of
   her collections has no answer from Stripe (`recentUnanswered`), the money helper follows
   every transfer to its answer, and the same number is always one collection.
4. *Holds, charges and refunds (decisions 1 and 10) need nothing.* With part 19 every coming
   call is cancelled free, so a deleting person's calls leave only holds to let go. A refund
   that is on its way is finished by the helper, which needs the payment's record and not the
   account; part 19c keeps those records.
5. *Money she owes back (decision 8) goes on as for any closed host today:* the notice by
   email, 14 days from its arrival, then the taking at Stripe. Nothing is built for it. What
   is not there: she cannot sign in to object, and your debts page has no way to enter an
   objection for her. Part 19's screen tells every person to answer anything with a deadline
   before deleting (question 2).
6. *A debt that begins after her details are wiped (decision 9) is already caught.* Its
   notice cannot arrive at a made-up address, and today's code then leaves the debt without
   a day and tells you (`takeback.ts`). So it waits for a person. Nothing is built.
7. *A refund request she never answered (decision 3)* stays as today: you can close it.
8. *Everyone's reference (decision 4)* is in part 19's email. No new list is built: what
   could not be sent is on the list you have.
9. *Her payout account at Stripe (decision 5) is not closed by the app* (question 3).
10. *"Everything is settled" is not written down anywhere (decision 6).* Part 19c asks each
    day what is still open.

### 2. The build, file by file

**`src/lib/payments/uncollected.ts`: four places, each with one more condition, "the account
carries the mark".**

- `claimTry` today gives up for a closed account. A marked one goes on. She is due as soon
  as a share's date has come (no 12 months), and her next try is a day after the last one,
  not a week.
- `mayCollect` skips the 12-month question for her. A collection without its answer still
  stops it.
- `runTry` asks for "an open account only" for everyone else, not for her.
- `collectUncollected` looks at her before its quick 12-month look would pass her over.

The note at the top of the file ("A closed account is never touched") is put right.

**`src/lib/payments/uncollected-words.ts`:** one more opening for a deletion: "You deleted
your Connect account. We have sent you earnings you had not collected." The amounts after
it are the sentences that exist (sent, the charge, not sent, being checked). `tellOfTry`
sends it to her as an email only, straight to her address like the closing's email: no
entry under "Messages", no link into the app, nothing to a phone. Once part 19c has
replaced her address, nothing is sent.

**The shared words file (`delete-words.ts`, part 19).** The earnings sentence gets its
second half: "What you leave is sent to your payout account at Stripe by itself once it is
ready, less the 25-cent collection charge each time. An amount of 25 cents or less is not
sent." And for a host whose payout account is not ready: "Your payout account at Stripe is
not ready, so nothing can be sent to you. Finish it first, under "Getting paid"." The
amounts in them come from the server's own numbers.

**The door, the routes and the app screen: nothing new.** Part 19's answer carries the
longer sentence in its `earnings` field, and its two gates ("member" to read and to press)
are unchanged. No address of the app ever says what was sent after a deletion: she is
signed out, and it comes by email.

**How anything about a project, a contribution, a diary or a tip is left out.** One
collection sends everything that is hers, a tip's and a contribution's share included, as
every collection does. The email gives totals only, with no kinds, in the sentences the
12-month collection already uses. The app is told nothing at all. The two totals on part
19's screen stay the true totals.

### 3. How it is tried

**`scripts/app-delete-check.ts` grows,** with `--payouts` on the test payout account, as
`app-earnings-check` does.

- *Each step:* a host with a share ready (the helper's round sends it less 25 cents, the
  books show the usual charge, she is emailed); a share not ready yet (sent by a later
  round); a second round within 24 hours (nothing); exactly 25 cents (not sent, still on
  the founder's list); a payout account that is not ready (nothing sent, the try says why,
  tried again a day later); a transfer without its answer (no second collection until it is
  answered); the same try run twice (one collection).
- *Who is not touched:* a host you closed yourself (no mark); an open host who collected
  last month.
- *What needs nothing built, shown to end:* a customer's hold on a cancelled call (let go);
  a refund on its way at the deletion (it arrives); a debt that was "told" at the deletion
  (it reaches its day); a debt written after the deletion (its notice goes to her address).
- *What no answer holds:* Maya with a call and a tip ready: one collection sends both, and
  the email has none of the words "project", "contribut", "diary" or "tip". No app address
  answers with an amount sent.

**The website's own checks, unchanged and green:** `payments-check` (with `--payouts`),
`owed-check`, `refunds-check`, `dispute-takeback-check`, `membership-check`,
`contribution-check`, `tip-check`, `app-earnings-check`. Lint, the type check and the unit
tests.

**On the phones:** one picture of part 19's screen for a host, with the new sentences.
Nothing else changes on a phone.

**For the lawyer** (added to `docs/for-the-lawyer.md` with this part): the plan's questions
stand. One is new: the usual 25-cent charge is taken from a collection the helper makes
after a deletion; is that covered by the Host Agreement's words about collecting?

### 4. Questions for the checker

1. The helper's collection for a deleted host takes the usual 25 cents and leaves 25 cents
   or less unsent, as for every host. The plan wanted no charge and every cent, which needs
   a second set of money rules. Is the usual rule right?
2. A host who has left cannot object to money she owes back, and there is no page where you
   could enter her objection. Is "answer it before you delete, afterwards write to support"
   enough to switch the button on, or must entering an objection (with the day and time it
   arrived) be built first?
3. Her payout account at Stripe is left open; you can close it in Stripe's own pages. Is
   that enough, or must the app close it when nothing is owed either way?

### Revised after Astra's check (30 November 2026)

**Where this revision and the text above disagree, the revision wins.** Still no migration.

**Astra's answers to the three questions.** (1) The usual charge: **no.** The Host
Agreement (7.7) says "If your account is closed, we send what is due to your payout account
without the collection charge." (2) Objections: an email to support is a fit way, and your
button for it already exists; what counts is when the email arrived. (3) The payout account
at Stripe: leave it open; closing it by hand later is enough.

**What changes, point by point.**

1. *Maya gets every cent, with no charge.* (Changed on 4 December 2026 by the founder, plan
   79, decision 8: the usual 25 cents is taken for each send, so $29.11 is sent; only 25 cents
   or less is still sent whole.) She deletes with $29.36 ready: $29.36 is sent,
   not $29.11. Had only 20 cents been ready, the 20 cents would be sent. Points 2 of the
   list above and question 1 are withdrawn. The build:
   - `collectionAmounts` in `src/lib/payments/pricing.ts` gets one option, "no charge":
     every share is sent whole, the charge on each is zero, and any total above zero
     counts.
   - A collection can ask for it (`CollectionInput`), and `acceptCollection` follows it
     through, also where it refuses "not more than the collection charge" today.
   - The helper's collection for a host who deleted her account asks for it. Everything
     else of a collection is unchanged: her lock, the collection's number, the 24 hours,
     the following of each transfer. The books then show no charge on these transfers.
   - Money Stripe cannot take (no working payout account) stays in the books as owed to
     her and on your list "money not yet collected", and part 19c keeps what is needed to
     reach her.
   The same decision is used everywhere: the screen's sentence becomes "What you leave is
   sent to your payout account at Stripe by itself once it is ready, without the collection
   charge."; the email names no charge; and part 19c counts any unsent cent as open.
2. *Her objection by email, with the time it arrived.* Corrected: your way to enter an
   objection exists ("Hold it: the host objected", on a debt's page and on a dispute's
   page; `holdDebt`). It stamps the moment you press. Maya writes on day 13, you read it on
   day 15. So the form gets a field for the day and time her email arrived (typed in your
   time zone, as on the form "I have made the report"), and that moment is stored as the
   objection's. Three things follow:
   - It works for as long as the debt only has its notice, also after day 14: the 14 days
     are the earliest day of taking, counted from the notice's confirmed arrival, not the
     end of her right to object.
   - If the money was already taken when you read her email, and her email arrived before
     the taking began, you enter it all the same. The debt then shows "taken after an
     objection made in time: to look at, and to give back by hand if she is right", and
     stays open until its outcome is recorded (point 3).
   - Part 19's screen and email tell every host: "After deleting you can still tell us that
     you think a take-back is wrong: write to [support address] from the account's email
     address."
3. *Money owed by hand, in either direction, stays open until its outcome is recorded.*
   Three kinds exist in the code today, and for each the app only tells you to act: money
   taken from her on top of what she owed (`overpaidCents`); money taken after an objection
   made in time (point 2); and a refund to a customer that failed after Connect had counted
   it as paid (`undoFailedRefund`), which can leave Ben without his refund and Maya having
   paid her share back. An ended debt or a sent email proves nobody was paid. So there is
   one small record, "settled by hand", with a button on the debt's page and a note (the
   way a 14-day request is settled by hand today). Until it is pressed, the amount shows
   as open on your debts list, and part 19c keeps what the case needs. Once it is pressed
   the page says "settled by hand on [day]", which is what you look at before paying
   anyone. The app moves no money for these.
4. *The helper's collection for a deletion waits for every collection of hers that has no
   answer,* however old. The 12-month collection's own test (`recentUnanswered`) leaves
   out ones older than 12 months on purpose; a deletion's does not.
5. *The email says "sent" only for what Stripe confirmed.* It uses the existing sentences
   for sent, not sent and still being checked, opens with "You deleted your Connect
   account. This is about earnings you had not collected.", and has no line asking her to
   sign in.
6. *The payout account at Stripe stays open, and the words say so.* The screen and the
   emails keep two things apart: "Your saved cards are removed at Stripe." and "A payout
   account at Stripe stays open, so that money can still reach you."

**For the founder to decide** (the build goes ahead with the recommendation in each):

- **A debt that first begins after her details are wiped.** A customer's bank disputes an
  old payment of Maya's two months after her wipe, and wins. The notice cannot reach her,
  so nothing is taken by itself, and you are told. *Option 1 (recommended):* Connect
  carries that loss; you call the take-back off on its page, and nothing of hers is kept
  "just in case". *Option 2:* keep her email address apart, for this use only and for a
  limited time, so that she can still be reached. That is a kept detail the privacy page
  would have to name, and a question for the lawyer. Nothing is built for option 2.
- **Your own "final collection" for an account you closed.** The Host Agreement's sentence
  is about every closed account, and your button takes the 25 cents today. *Option 1
  (recommended):* it asks for "no charge" too: one line, and one expectation in
  `payments-check`. *Option 2:* leave it, and it stays a known difference from the
  agreement.

**What changes in "How it is tried".** In `scripts/app-delete-check.ts`: a share of $29.36
is sent whole, and the books show no charge; 20 cents are sent; a collection of hers from
13 months ago without its answer stops a new one; an open host's own press still costs 25
cents; the email for a transfer still being checked does not say "sent"; an objection
entered with an arrival time on day 13, read on day 15, with the money taken on day 14, is
shown as "taken after an objection made in time" and is open until "settled by hand"; an
objection entered on day 16 for a debt that still only has its notice holds it; money taken
on top, and a refund that failed late, each stay open on the list until "settled by hand".
`payments-check` changes in the one line of the final collection, if you choose option 1.

### Revised again after Astra's second check (30 November 2026)

Astra found the missing charge, the wait for every unanswered collection and the email's
wording resolved, and both recommendations under "For the founder to decide" safe to build
on. Two must-fix points are left. **Where this disagrees with anything above, this wins.**
There is a migration after all: one small table (point 2).

1. *Her objection while Stripe's answer is still out.* Maya's email arrives on day 13. You
   read it on day 15, and at that moment the debt is being taken: the request is with
   Stripe and has no answer yet. The first revision covered "not yet taken" and "already
   taken", and not this. Now:
   - Your form is there in this state too. It stores the arrival time and your note on the
     debt at once (`objectedAt`, `objection`) and leaves the taking alone until Stripe has
     answered. The builder checks that nothing else reads those two fields on a debt that
     is being taken.
   - *Stripe refused:* today the debt goes back to its notice and is tried again a day
     later (`backToTold`). With an objection on record it goes to "objected" instead, so
     there is no second try before you have decided.
   - *Stripe took the money:* the debt is taken, and the amount becomes an entry "taken
     after an objection made in time" on the list of point 2.
   - One rule says what "in time" means, for all three states: her email arrived before
     the money was taken (`takenAt`). It needs no new field.
2. *What is owed by hand is one list, and each payment by hand is written down with who
   got it and how much.* The first revision's button "settled by hand" on a debt's page is
   withdrawn: it had no amount and no person, and for some of these amounts there is no
   debt page at all.
   - **A new small table, `hand_payments`:** the debt or the refund it belongs to, who was
     paid, the amount, your note, who recorded it, and when.
   - **One function, `owedByHand`,** gives every amount the app asks you to pay by hand,
     less what is recorded as paid: money taken from a host on top of what she owed
     (`overpaidCents`); what she had paid back for a debt whose bank dispute was then
     decided the other way; her share when a refund failed late after she had collected
     less because of it (`underpaidCents` on the refund); the customer's refund that failed
     after Connect had counted it as paid; and an amount taken after an objection made in
     time. That last kind has no fixed amount: it stays on the list until you record its
     outcome, either an amount given back or "nothing is owed" with your reason.
   - **Where you see it:** a section "Owed by hand" on your debts list
     (`src/app/admin/debts/page.tsx`), each line with the person, the amount still open
     and why, and a small form: the amount paid and a note. A second amount that arises
     later on the same debt shows again, because the list is always "owed less paid".
   - **One number everywhere:** the list and part 19c's wipe both ask `owedByHand`. While
     an amount is open for Ben or for Maya, what is needed to pay them is kept.
   - The app still moves no money for these.
3. *Earnings that were never sent are not settled by hand in this build.* The only way
   they end is a collection. Had you paid Maya's $40 another way, the helper would still
   send the same share later; stopping that would need a way to retire a share, and that
   is not built. Such money stays owed to her and on your list, as the Host Agreement
   (7.7) says. What happens to money that can never be sent is the lawyer's question that
   is already in the plan.
4. *"A debt that begins after the wipe" is judged by when its cause began.* A bank dispute
   or a refund that was already under way before Maya's details were removed is hers, also
   when the helper writes the debt down days later. Part 19c therefore counts a dispute or
   a refund as open until its take-back is written or the helper has found that nothing is
   owed. Only a dispute or refund that itself begins after the wipe is carried by Connect,
   with the existing "call it off" (which books the loss to Connect).
5. *Both recommendations are built:* Connect carries a loss that is truly new after a
   wipe, and your own "final collection" sends without the charge, 20 cents included.
   Both stay yours to change.

**What changes in "How it is tried".** In `scripts/app-delete-check.ts`: an objection
entered while the debt is being taken, then Stripe refuses (the debt is "objected", and no
second try is made); the same, then Stripe takes the money (an entry on "Owed by hand");
an objection that arrived after the money was taken (recorded, and no entry); a refund
that failed late for a call whose host had collected a reduced share (two lines: Ben's
refund and Maya's share); $30 of a $50 line recorded (the line shows $20); a later amount
on the same debt (it shows again); a dispute decided the other way after she had paid back
(a line for her); a dispute open before her wipe whose debt is written a day after it
closes (hers: her name and address are still there for the notice); a dispute that begins
after her wipe (called off, and the books show Connect's cost); your final collection for
an account you closed (sent whole, 20 cents included). `payments-check` changes in that
one line.

### Revised a third time after Astra's third check (30 November 2026)

Astra again found both recommendations safe to build on. Three must-fix points touch this
part. **Where this disagrees with anything above, this wins.**

1. *An objection that is not answered stops any fresh request to Stripe.* Maya objects
   while Stripe's answer to a taking is missing. Today the helper that clears up such a
   taking may send the same request to Stripe once more, and that repeat could take her
   money for the first time *after* you recorded her email. So:
   - While an objection is on record and **not answered**, that helper only looks in
     Stripe's own list for a reversal that already happened, and sends nothing again. If it
     finds none, the debt goes to "objected".
   - "Not answered" is the test everywhere in point 1 of the second revision, not "has an
     objection": the website keeps the objection's time on the debt after you have
     answered it, and an answered objection must not hold anything a second time.
   - "In time" is judged by Stripe's own time on the reversal, not by `takenAt`. `takenAt`
     is when Connect learned of it, which can be a day later.
2. *"Owed by hand" is written by the steps that already tell you to pay, so nothing is
   missed and nothing is counted twice.* The second revision worked the list out from a
   few fields, and missed amounts: Maya paid $30 back for Ben's refund and the refund then
   failed (her $30 was not on it); too much taken for a later refund; and a short payment
   on a tip or a contribution, whose refund has no ordinary refund record. The existing
   steps already work each of these out and email you "this one needs you: send $30 to the
   host". In that same database step, and under that email's own key, they now also write
   one line. The table of the second revision changes shape to hold these lines:
   - **`owed_by_hand`, one line per amount:** who is owed, how much, **the reason** (taken
     on top; paid back for a take-back that fell away; a share never sent; too much taken
     for a later refund; a refund that failed; an objection made in time), the debt or
     refund it belongs to, how much of it has been paid, and whether it is closed. The
     email's key is on the line and can exist only once, so each amount is counted once.
   - **A payment by hand is recorded on one line,** so it always says what it settled.
     Maya has an objection and a separate $20 taken on top, on the same debt: two lines.
     "Nothing is owed" can only close the objection's line. A part payment only lowers the
     line it was entered on. Who recorded it, when, how much and your note go into your
     existing record of actions.
   - **Ben's line for a refund that failed** closes by itself when a new refund of the
     same payment goes through for that amount.
   - Your section "Owed by hand" on the debts list shows the open lines with their reason.
     Part 19c's wipe asks the same lines.
3. *Which disputes and refunds can still lead to a take-back* is said by the helper's own
   two selections, not by a rule of this plan (point 4 of the second revision is narrowed;
   the details are in part 19c, point 2 of its third revision).

**What changes in "How it is tried".** In `scripts/app-delete-check.ts`: an objection
recorded while Stripe's answer is missing: the helper sends no second request; with a
reversal already in Stripe's list it is booked and a line "an objection made in time" is
written; with none the debt is "objected". An objection that was answered, and a later
missing answer from Stripe: the helper works as it does today. An email that arrived after
Stripe's time on the reversal and before Connect learned of it: not in time. Maya paid $30
back and Ben's refund then failed: two lines, Ben's refund and Maya's $30. Too much taken
for a later refund: a line. A tip's refund that failed after she collected less: a line.
Every one of these appears once, also when the step runs twice. An objection and $20 taken
on top on one debt: "nothing is owed" closes only the first, and $20 paid closes only the
second. A new refund to Ben that goes through closes his line.

### Revised a fourth and last time after Astra's fourth check (30 November 2026)

Astra: "ready with changes"; part 19 is ready, and both recommendations are safe. This is
the last revision of the plan; after it the part is built. **Where this disagrees with
anything above, this wins.** It makes the third revision simpler, not bigger.

1. *An objection while Stripe's answer is missing: wait, do not decide early.* Maya objects
   an hour after a request to Stripe whose answer is missing. Stripe shows no reversal yet,
   but the first request can still go through. So: from the moment her objection is
   recorded, nothing is sent to Stripe again. The debt stays as it is ("being taken"). It
   becomes "objected" only when the helper's search made after its existing 24-hour wait
   finds no reversal. If a reversal turns up, it is booked, and the item of point 2 is
   written.
2. *"Owed by hand" is a plain list of things for you to do. It is not a set of sums.* The
   third revision's amounts paid, part payments and closing by itself are withdrawn. The
   one rule: **while an item that names a person is not closed, that person's wipe
   waits.**
   - *An item* is one line: who is owed, why, which refund or take-back it is about, and
     the amount as the app told it to you, to read. It is written where the existing step
     works the amount out, before the emails go out, under a key of the event, the person
     and the reason. So one failed refund that leaves Ben owed his refund and Maya owed
     her $30 gives two items, and two admins getting two emails still give one of each.
   - *You close each item yourself,* with one button and a note, on the "Owed by hand"
     section of your debts list. That is written on the item and in your record of actions.
     For an objection made in time the note may be "nothing is owed".
   - *Nothing is worked out or matched by the app.* Ben has two failed $30 refunds on one
     payment: two items, and you close each when you have paid it. If Maya was repaid after
     an objection and the bank later overturns that same take-back, the step that tells you
     so writes a new item, and you decide what is still owed.
3. *Smaller:* for an objection entered after the money was taken, Stripe's time is fetched
   with the reversal's number saved on the debt; Connect's own time on the debt is when it
   booked it.

**Before the switch is turned on** (added to the list in part 19c): the builder goes once
through the older "this one needs you" emails of these kinds and writes an item for each;
you close the ones you have already paid.

**What changes in "How it is tried".** An objection an hour after a request with no
answer: nothing is sent again, the debt is not yet "objected"; after the 24 hours, with no
reversal found, it is; with one found, it is taken and an item is written. One failed
refund with two people owed: two items, also with two admins. Two failed refunds on one
payment: two items, closed one at a time. An open item holds that person's wipe; closing
it lets the wipe go on. The cases about part payments and a refund closing a line by
itself are dropped.
