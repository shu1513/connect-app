# Phone apps, part 19c: deleting your own account (the wiping)

**Status:** a plan only. Written 20 November 2026 by the builder alone. Part of plan 45. Made
when Astra's check split the first draft of part 19 and found its list of data far too short;
Astra's second check ("not ready") added more, and all of it is worked in (the list is at the
end). **The table below is the builder's version of a list only a lawyer can settle.** It is
built so that each line is a setting: what the lawyer changes does not need a rebuild. When
this part is merged, the three parts are complete and the founder can switch the button on.
Brought up to date on 27 November 2026, after the website changed: eleven lines were added
to the table and two changed, some of them after Astra's check (the lists are at the end). It goes to Astra again, with parts 19 and 19b, before it
is built.

## For the founder: what this is

The last third of deleting an account: the person's details are wiped, an email says it is
done, and what the law says must be kept is kept without their name where that is allowed.

## What is there today (read in the code)

Nothing wipes an account. *(As it is on 27 November: still true, but there is now a clean-up
by age to build beside, `src/lib/retention.ts`: emails are emptied two years after they were
sent, sign-in records deleted twelve months after they ran out, messages between two people
deleted twelve months after they were sent. The database file has about 2,850 lines.)* The
database (`src/db/schema.ts`, about 2,100 lines when this was written) holds personal
details in many more places than the profile: sign-ins with the device and network address
they came from; the two-step secret; every email ever written to the person, **and emails to
other people that name them**; the note a customer wrote when booking; ratings given and
received; reports and their snapshots; the name from an ID check; connection grades; cards'
references at Stripe; raw copies of what Stripe and LiveKit sent; follows, suggestions shown
and hidden; memberships, invitations and agreements; a project, its posts and pictures;
contributions. Almost every record points to the person's row, and the email address must be
there and must be the only one of its kind. The helper already removes the texts of refund
requests after a year.

## Decisions (the builder's)

1. **The person's row stays, emptied.** Records that must be kept still need something to
   point to. The name becomes "A deleted account"; the email address becomes a made-up one,
   different for every deletion, that no email can reach (so the real address can sign up
   again one day); passwords, sign-ins and one-time links are removed; every other field is
   emptied, or given a harmless value where the database insists on one. The other person of
   a past call sees "a deleted account". **Two fields of the row are never emptied:** the
   mark that the account is closed, and the mark "deleted by its owner" with its date (part
   19, decision 2). They are what keeps every gate shut, what stops the founder's "reopen",
   and what makes the ratings count this person as someone who left. *(Added after Astra's
   second check.)* **A pause that was on the account stays as a mark too** (when it was
   paused), because part 19 promises that deleting lifts no pause; its typed reason is
   moved off the row into the record kept with "Reports about this person, pauses" in the
   table, for as long as that line allows. After a wipe the row shows: closed, deleted by
   its owner, paused or not, and nothing else of the person. *(Added after the third.)*
2. **One table decides, group by group:** *erase* (the rows or the fields are removed),
   *strip* (the record stays, without anything that says who), or *keep* (for a stated reason
   and time).

   | Group | What happens | Why |
   | --- | --- | --- |
   | Sign-ins: sessions with their device and network address, the password, the two-step secret and backup codes, outside sign-ins (Google), one-time links, the counters against too many tries | erase | Nothing needs them |
   | The profile: name, photo and earlier photos, "about", handle, country, languages, price, social accounts with their codes and history, tries at taking a photo | erase (a photo the founder locked for a report is kept with that report) | |
   | The calendar: hours, time off, choices, "available now", and the times kept busy for requests and calls that are gone | erase | |
   | A host's settings: the cancellation rule, "verified customers only", her membership offers, tries at checking a social account's bio, attempts at proving an account by signing in | erase | |
   | The founder's lists that name this host (memberships or projects "for these hosts only") | the name is taken off the lists | |
   | Follows in both directions; suggestions made, seen, opened, hidden, in both directions | erase | |
   | Notes: what she wrote about customers; what hosts wrote about this person | erase | A note about a person is that person's data too |
   | The phones' notification addresses and anything waiting to be sent to them | erase | |
   | Emails written to this person | erase the address, subject, text and the technical details kept with them; keep that one was sent, its kind and date, for a year | Proof a notice was given |
   | Emails to other people that name or quote this person (a refund note, a link to their page) | erase the stored text; keep that one was sent, its kind and date | Taking out a name alone would leave the quoted words |
   | "Do not email this address" | keep the address in a form that cannot be read back, only matched | So a deleted person is not emailed again by mistake |
   | Requests and bookings that never became a paid call, with the note the customer wrote and the card references | erase | |
   | Calls that were paid, added time, and every money record: payments, holds, refunds, collections, the books, disputes, the records of cards used (references only, never numbers) | keep, stripped of free text; the note a customer wrote when booking is erased | Tax and disputes; time for the lawyer to name |
   | Calls that were free or cancelled without money | strip | So the other person's history still makes sense |
   | Ratings this person gave | they stop counting, as the ratings of a closed account already do. **The stars are erased, but the place stays:** an empty marker remains where the rating stood, pointing at the emptied account. *(Changed after Astra's check.)* | Ratings count in fixed groups (the first five people, then three at a time, the most recent fifty or so), and a group with a closed rater in it is left out whole. Taking the row away would move later people into earlier groups and could give one person's stars away. An empty marker keeps every group where it was. A host's shown average can change a little when someone leaves |
   | Ratings this person received | erase | |
   | Time in calls, connection grades | erase when the time for a refund is over | Evidence for refunds only |
   | Connection checks | removed after 24 hours by the clean-up that exists, once the video service confirms the test room is closed. The wipe runs that clean-up for this person and tries again if the room could not be closed | |
   | Refund requests and answers | keep the amounts; the texts and the connection record are erased at once, **unless a request or a bank dispute about that call is still open: then those are kept until it is closed, and only those** | An open case still needs its evidence |
   | Reports made *by* this person | keep, stripped of who made them, while the report matters | The reported person's file |
   | Reports *about* this person, pauses, blocks made *against* them, what the founder decided and noted | keep for a time the lawyer names (the builder's first value: 3 years) | Safety; whether Connect may use them to recognise a returning person is the lawyer's question |
   | Blocks this person made | erase | |
   | The ID check: the name on the ID, the result | erase the name; keep "passed, on this date" only if the lawyer says a host's age check must be provable; ask Stripe to remove its copy | |
   | Stripe: the customer record and saved cards; the payout account | cards and the customer record removed at Stripe; the payout account is closed at Stripe when Stripe allows it (part 19b) | |
   | Raw copies of what Stripe and LiveKit sent | erase after the time needed to settle money (a setting) | They repeat personal details |
   | Memberships, months, agreements, invitations | paid months kept as money records; invitations never accepted erased; the agreement kept, with its date, while the money records are | |
   | A project, its posts and pictures | the name, description, posts and pictures erased (a picture held for a report is kept with it). If a contribution to it was ever paid, or an attempt at one is not yet settled at Stripe, an empty shell of the project stays, because the money record must point to something; while a bank dispute over such a payment is open, what its proof needs is set aside first (decision 3b) | |
   | Contributions | paid ones kept as money records, with their agreement and date; an unpaid attempt is erased **only once its outcome at Stripe is settled** (an attempt given up here can still have been charged there). *(Changed after Astra's check.)* | |
   | The founder's record of actions on this account | keep what was done, when and by whom. **A typed reason copied into it** (the reason of a pause is) is kept only as long as the line "Reports about this person, pauses" allows, then emptied there too. *(Changed after Astra's fourth check.)* | The founder's own accountability; the typed words are about the person |
   | *Added 27 November.* Messages between a host and a customer (plan 49): the conversations, what this person wrote, their switch for one host | the conversation is closed at the lock, and from that moment the other person sees "a deleted account" in place of the name (the stored name only changes at the wipe, so the reader must not show whatever name it finds: it checks the mark "deleted by its owner" and shows "a deleted account" from the lock on); this person's own messages are erased with the wipe; the other person keeps what they wrote themselves until the twelve months every message has | What someone wrote is theirs. Whether the other person may keep reading it is **for the lawyer**; the builder's first value is no |
   | *Added.* Messages kept for a report (`report_conversations`) | keep with that report, for as long as the report is kept | The report's evidence |
   | *Added.* Messages "From Connect" to this person | as "Emails written to this person" above: the text is erased, that one was sent stays | |
   | *Added.* The record that a notice email arrived (plan 46, part 3a), and what ties a delivery report to its email | keep with the fact that the email was sent. **While a debt of hers is open, also everything its deadlines hang on:** the notices still to be sent, and the email service's number for each one, without which a delivery or a bounce cannot be matched | A deadline was counted from it, and the next one will be |
   | *Added.* Acceptances of the legal documents: which document, which version, when | keep while the money records are kept | Proof of what was agreed; time for the lawyer to name |
   | *Added.* Money a host owes back, what was taken by hand, the helper's own tries to collect for her | keep as money records. **An open one is a named open case** (decision 3), and her email address is kept for it alone until it is over (part 19b, decision 8) | Tax, and a debt that is not finished |
   | *Added.* A request to cancel a membership within 14 days | finished first (part 19, decision 6a); then kept with that membership's money records | |
   | *Added.* Tips given and received | paid ones kept as money records, like contributions; an unpaid attempt erased only once its outcome at Stripe is settled | |
   | *Added.* A refund or a pay-back to a card that is owed, on its way or stuck | keep, with what is needed to finish it, until it is paid or a person has closed it. A named open case | Money that is someone's |
   | *Added.* Request keys that were used (the customer, the key, the time), among them the record that a key made **no** booking | erase with the wipe: the account can never send anything again (its lock is permanent, decision 1), so nothing is left that a kept key could stop | They name the customer. They exist so that a request sent late cannot be made twice, or made after it was found not to exist |
   | *Added.* A warning about ratings, a pause the app made, the date of a "fresh start" | keep with "Reports about this person, pauses" above | Safety |

3. **When:** as soon as parts 19 and 19b are finished for this person, and **in any case no
   later than the time promised on the confirmation screen for everything that is not tied to
   a named open case** (an open dispute or refund request, money that could not be sent yet).
   What is tied to such a case is wiped when the case closes, and the case is written down
   with its reason. The promised time is a setting; the builder's choice is 30 days. The
   stores ask for "reasonably quick" and for the reasons for keeping anything to be told;
   neither names a number, so this is **for the lawyer**.
   *Added 27 November:* money a host owes back, a refund or pay-back that is not finished,
   and a 14-day request that a rule stops are named open cases too (parts 19 and 19b).
3b. **What is kept for an open case is decided case by case, and set aside before anything
   it is made from is wiped** *(added 27 November, after Astra's check)*. The table erases
   names, time in calls and refund texts on different days, but the proof Connect sends a
   bank is put together from exactly those (`src/lib/disputes/evidence.ts`). So for each
   kind of open case the least that is needed is listed (**for every bank dispute, whatever was paid for, exactly what the proof reads today and
   no more:** the customer's real name, email address and the day the account was opened;
   the host's shown name (her account's name where she has none); which published documents
   the *customer* had accepted before the charge; and the *number* of the customer's earlier
   card payments for calls that were charged and never disputed, not a list of them; **and
   then by kind:** for a call, the time in the call, the refund request and its answer; for
   a membership month, the agreement and the month's own facts; for a contribution or a
   tip, the payment's facts and the project's name or the call it belonged to; and in each
   case what was already sent to the bank, as the proof for each kind is built
   today in `src/lib/disputes/evidence.ts`; a debt: the notices, her objection, our answer,
   her address), copied into the
   case before the wipe touches its sources, and erased when the case closes. **Copies that
   live elsewhere are covered by the same closing:** what was sent to the bank, the texts of
   an objection and its answer, words quoted in a report, and messages written to *other*
   people that name this person (one of the team's own messages holds a customer's name and
   email address). So are subjects and links that still identify someone, and the address
   kept for the last email of decision 4.
   **A bank dispute that only arrives after the wipe** *(added after CodeRabbit's review)*:
   the proof builder reads the customer's name and email address from the account's row,
   and after a wipe that row says "A deleted account" and a made-up address. So the plan
   must say which it is to be, and it is the lawyer's question with part 19b, decision 9:
   either the real name and address are kept, apart and for this use only, for as long as a
   bank can still dispute a payment; or the proof for such a dispute is sent without them,
   saying that the account was deleted at its owner's wish. The builder's first value is
   the second (nothing is kept "just in case"). **The wipe is not built before this is
   answered,** and whichever it is, the proof never sends the placeholder as if it were a
   name.
3a. **Coming back with the same email address** *(added 27 November; rewritten after Astra's
   check; open, for the founder and the lawyer)*. Decision 1 lets the real address sign up
   again as a new, empty account. Four different things would be shed by that, and they
   are not alike:
   - **A stop on new payments** (plan 47): while a bank dispute of theirs is open, and after
     one they won against Connect's proof. It stops only new agreements to pay; the first
     ends with the dispute, the second can be lifted by the founder.
   - **A pause of the account.** It stops booking, hosting and joining calls, pauses
     memberships, and is lifted by a person on the team.
   - **A block another person made against them.** It stands between two accounts, so a new
     account with the same address is outside it. This one is not Connect's restriction but
     another person's wish not to be reached, and is asked about on its own.
   - **Histories that count toward a rule:** reports and low ratings toward a pause by the
     app (plan 52), and a customer's recent calls toward the guard of "End call now" (plan
     51). Both start again from nothing under a new account.
   Whether any of these may follow a person to a new account, in what form, and how each
   would be lifted there, is asked for each one by itself. The first version of this
   decision proposed that such an account simply begins paused; that would have turned a
   stop on payments into something much wider, and is withdrawn. **Nothing is built before
   the founder and the lawyer have answered,** and until then a returning address gets a
   new, empty account, as decision 1 says.
4. **An email, "Your Connect account has been deleted",** is sent after the wipe has
   succeeded. For that one message the address is held apart, used once, and then removed
   too. Both stores ask that the person is told when it is done.
5. **Emails still waiting to be sent are dealt with before their text is erased.** An email
   to another person that names the deleted one (a call was cancelled, a request ended) is a
   notice that person needs. So the wipe waits until each such email has been sent, or has
   been given up on by the sender's own rules, and only then erases its text. No email ever
   goes out with its text already removed. Emails waiting for the deleted person themselves
   are cancelled, except the last one of decision 4 **and everything that belongs to an
   open case** (a debt's notice, our answer to an objection, what a bank dispute still has
   to tell them): those are sent, to the address kept for that case. **That includes the last notice of a
   case:** it is queued in the same step that closes the case, so a wipe that looked only
   for "open" cases would find the case closed and cancel its closing notice. The address
   goes when that notice has been sent, or given up on by the sender's own rules, **and
   nothing else can still follow from the case** (a dispute that closes can leave a debt
   that the helper writes down later; part 19b, decision 8). The clean-up by age
   leaves the same things alone while the case is open; in particular it does not clear
   the email service's number of a notice whose delivery a deadline hangs on
   (`src/lib/retention.ts` clears it today after two years).
6. **The yearly clean-up of refund texts is put right on the way.** Today it clears the texts
   of every refund request older than a year, one that is still open included, and a check
   script expects that. An open request, or one whose bank dispute is open, must keep its
   texts until it is closed, on the website as well; the clean-up and its check are changed
   to say so.
7. **Outside companies** that hold copies are asked to remove theirs where they offer a way:
   Stripe (the ID check, the customer record), and the email and video services as far as
   their terms allow. What they keep under their own duties is named on the privacy page.
8. **The wipe is done by the helper, group by group, each written down when done,** and can
   be run again safely. A check counts, after a wipe, every place in the database where the
   person's name, email address or account number can still be found, and each one must be
   on the "keep" lines above.

## How it is tried

- `scripts/delete-account-check.ts` grows: an account with something in **every** group above
  (the script makes it), deleted and wiped; then, group by group, what is gone and what is
  left; the search of decision 8 finds nothing outside the "keep" lines; an email to another
  person that was still waiting is sent whole before its text is erased, and none is sent
  with its text removed; a refund request older than a year that is still open keeps its
  texts, and loses them when it is closed; the old email
  address can sign up again as a new, empty account; two deletions get two different made-up
  addresses; the other person's view of old calls; after a rater is deleted nobody can work
  out what they gave, and the average follows today's rule for a closed account; an open
  refund request keeps its texts until it is closed and then loses them; a paid contribution
  still has its empty project to point to; the email arrives after the wipe; a wipe stopped
  halfway and run again; a person's own messages are gone and the other person's stay, a
  message kept for a report is still with that report; a host's open debt keeps her address
  until it is over, its closing notice has been sent and nothing more can follow from it
  (a dispute that closes first and leaves its debt a day later still finds her address),
  and then not a day longer; the acceptances are still there; the clean-up by
  age (`runRetention`) neither brings back nor trips over anything a wipe removed; a host's
  average before and after one of her raters is wiped, with that rater in the first group
  of five, in a later group of three, and at the edge of the most recent fifty (no other
  person's stars can be worked out from the change); a bank dispute opened before the wipe
  can still be answered with full proof after it, and that proof is gone once the dispute
  is closed; a delivery report that arrives after the wipe still finds its notice; an
  unpaid attempt that Stripe charged after all is still there to be put right; after the
  wipe the account is still closed and still marked as deleted, the founder's "reopen"
  refuses it, and its ratings still count as a leaver's; an account that was paused when it
  was deleted is still marked paused after the wipe, with its typed reason gone from the
  row and present in the kept record and in the founder's record of actions, and gone from
  both when that line's time is over; a debt settled a minute before the wipe still gets
  its closing notice; a bank dispute over a membership month, and one over a contribution,
  answered after the customer was wiped, carry the customer's real name and not "a deleted
  account"; a debt's notice that was waiting
  at the wipe is sent to the kept address, and its delivery report still starts the 14
  days; a bank dispute over a membership month, and one over a contribution, opened before
  the wipe, can each be answered with full proof after it.
- Every existing check script green, and unchanged **but for what decision 6 is meant to
  change:** `refunds-check` today leaves a refund request open, lets a year pass, and then
  expects two things to be gone: the request's own texts and summary, and the words quoted
  from it in the email the host was sent. Decision 6 says both must stay while the request
  is open. Both expectations are turned round; then the request is closed and both must be
  gone; and a third case keeps both while a bank dispute about that call is open.

## Astra's second check (20 November 2026): "not ready", now worked in

1. *The made-up address must be different each time, and sign-ins must go.* Decision 1.
2. *A paid contribution needs its project to exist.* The table: an empty shell stays.
3. *An open refund request or dispute still needs its evidence.* The table and decision 3.
4. *"A host's average must not change" was a promise the rating rules cannot keep,* and a
   kept rating would point to its author. The table follows today's rule instead.
5. *Lines that were missing:* busy times, added time, a host's settings and offers, bio-check
   and sign-in attempts, the founder's lists of named hosts, card records, unpaid
   contribution attempts, the rest of what an email row holds, quoted words in other people's
   emails. Added. Connection checks already remove themselves.
6. *The email must come after the wipe, and 30 days is not something the stores bless.*
   Decisions 3 and 4.

## For the lawyer (added to `docs/for-the-lawyer.md` with this part)

The whole table: which lines must be erased, which may be kept, for how long each; the 30
days; whether reports and pauses may be used to recognise a returning person; what outside
companies must be asked. *Added 27 November:* the same question for each of the four things
of decision 3a (a stop on new payments while a bank dispute is open or after one the
customer won, a pause, another person's block, and the histories that count toward a
rule); whether the other person of a conversation may keep reading
what a deleted person wrote; how long acceptances of the legal documents are kept.

## Keeping the 4.9%

No purchase.

## Brought up to date (27 November 2026)

Read again against the database as it is on `main` after pull request 123. Since this was
written the database gained, among others, these tables: acceptances of the legal documents,
messages "From Connect", bank disputes, money a host owes back and what was taken by hand,
the helper's own collection tries, conversations and their messages, messages kept for a
report, and request keys that were used. What changed in this plan:

1. *Eleven lines were added to the table,* each marked "Added", two of them after Astra's
   check; and two older lines were changed (ratings given, contributions).
2. *A host's open debt is a named open case* that keeps her email address. Decision 3.
3. *Coming back with the same address would shed a pause or a stop on payments.* Decision 3a,
   open, for the lawyer.
4. *A clean-up by age exists now.* "What is there today" and the check script.

The table was the builder's version of a list only a lawyer can settle, and it still is. It
goes to Astra with parts 19 and 19b before any of them is built.

## Astra's check of this update (27 November 2026): "not ready", worked in

1. *Erasing a rating moves the groups and can give another person's stars away.* The table's
   line for ratings given: the stars go, the place stays.
2. *Wiping a notice's delivery record would break a debt's deadline.* The table, and
   decision 3b.
3. *The table could wipe the very things an open case's proof is made from, while copies
   stayed elsewhere.* Decision 3b.
4. *An unpaid attempt can have been charged outside.* The lines for contributions and tips.
5. *A refund that is not finished is someone's money.* A line of its own.
6. *Request keys name the customer.* A line of its own.
7. *"Begins paused" would have turned a stop on payments into a pause.* Decision 3a,
   rewritten and left open.
8. *When does the other person of a conversation stop seeing the name?* The table: at the
   lock.

## Astra's second check (27 November 2026): "not ready", worked in

1. *Decision 5 cancelled the very notices an open debt needs, and the clean-up by age would
   clear what ties a delivery to its notice.* Decision 5.
2. *The wipe would have emptied the lock itself.* Decision 1: two fields stay.
3. *The proof for a dispute differs by what was paid for.* Decision 3b names each kind; the
   project's line in the table.
4. *Another person's block, and an open bank dispute, were missing from the question about
   coming back.* Decision 3a.
5. *A request key is a record against a repeat, not a guard of something unsettled.* Its line.

## Astra's third check (27 November 2026): "not ready", worked in

1. *The proof for every kind of dispute needs the people's real details, not only a call's.*
   Decision 3b.
2. *A case's closing notice is queued after the case closes, and would have been cancelled.*
   Decision 5.
3. *What becomes of a pause on a deleted account* was said three ways. Decision 1.
4. *"Every existing check unchanged" contradicted decision 6.* "How it is tried" names the one
   line that changes.
5. *The question about coming back has four things in it, not three,* and the lawyer is asked
   about all four.

## Read against the code on the day it is built (30 November 2026): the code-level plan

Read against `main` after pull request 148 (part 16), together with the sections of the same
day in parts 19 and 19b. **Where this section and the plan above disagree, this section
wins.** One migration (one column), no new package. When this part is merged the three
parts are complete; the switch stays off until you turn it on.

**For the founder, in plain words.** Ben deleted his account on 1 December. Nothing of his
is still open: no refund on its way, no bank dispute. On 31 December the helper wipes him.
His name becomes "A deleted account" and his email address a made-up one. His password, his
sign-ins, his photo, the notes he wrote when booking, the messages he wrote and the hosts he
followed are gone. His paid calls with Maya stay as records, and Maya sees "A deleted
account" where his name stood. Last of all an email, "Your Connect account has been
deleted", goes to his real address. Had a refund of his still been on its way, all of this
would have waited until it arrived.

**The two ideas of this section.** First: **the wipe is all or nothing.** While anything of
the person's is still open, nothing is wiped, and the helper looks again the next day. So
nothing has to be "set aside" for an open case, and no address has to be kept apart for it.
Second: **one rule in place of the table's fine print,** the privacy page's own sentence:
after the wipe nothing in the database says who the person was. Records of what happened
stay and point to an emptied account.

### 1. What the day's code changes in the plan's decisions

1. *The whole wipe waits while anything is open.* This replaces the piece-by-piece wiping of
   decision 3, the setting aside of decision 3b, the kept address and the closing notices of
   decision 5, and part 19b's "kept until then". One function says what is open; your list
   of closed accounts shows the reasons (question 1).
2. *Records that only hold numbers and dates are not touched.* A rating's row stays as it
   is: a closed account's rating already does not count, so no group moves and nothing can
   be worked out from a change. The table's "the stars are erased, the place stays" and
   "ratings received: erase" are not built (question 2). The same holds for calls, money,
   reports, blocks made against the person, acceptances of the legal documents, and your
   own record of actions.
3. *A bank dispute that only arrives after the wipe (decision 3b's open point).* It is built
   with the plan's first value: the proof goes without the customer's name and email
   address, and says that the account was deleted at its owner's wish. That is one place,
   `gatherFacts` in `src/lib/disputes/evidence.ts`. If the lawyer says the details must be
   kept, the answer is to make the wipe wait longer (one number), not to keep a copy apart
   (question 3).
4. *Coming back with the same address (decision 3a):* nothing is built, as the plan says.
   The made-up address frees the real one, and it gets a new, empty account.
5. *The yearly clean-up of refund texts (decision 6) is not this part's.* The wipe never
   runs while a refund request or a bank dispute is open, so it cannot meet that fault. The
   fault itself stays an open point of the website, and `refunds-check` is not changed.
6. *Outside companies (decision 7):* two calls to Stripe, the two copies that matter most:
   the customer record with its saved cards is deleted, and the ID check's pictures are
   removed there. The payout account is left as part 19b says. Nothing is asked of the
   email and video services; the privacy page names them.
7. *The end dates far away are not built:* 3 years for reports and pauses, 7 years for money
   records. Nothing reaches them before 2029. They stay owed, with the lawyer's times.
8. *The other person sees "A deleted account" from the wipe on,* not from the lock on.
   Until the wipe a deleted person reads like any closed account today.
9. *A pause's typed reason* is emptied on the account's row. In your record of actions it
   stays, as a pause's record (point 7).

Decisions 1 (the row stays, emptied; the marks stay), 4 (the last email) and 8 (group by
group, safe to run again, and a search that judges it) stand. The 30 days stand as a named
number in the code.

### 2. The build, file by file

**The migration:** `wiped_at` on `user`.

**`src/lib/profiles/wiping.ts` (new), beside `src/lib/retention.ts`,** which is not
changed. Three functions:

- `stillOpenFor(userId, now)` gives the reasons, in plain words, why this person cannot be
  wiped yet; none means go. The kinds: a payment of theirs, on either side, that is not
  finished (a hold, a refund or pay-back that is owed, on its way or stuck); earnings of
  hers not sent that come to more than the collection charge; a collection without its
  answer; money she owes back that is not over; a bank dispute that is not closed; a refund
  request not decided; a membership month not finished; a 14-day request on record and not
  settled; a contribution or tip payment whose outcome at Stripe is not settled; an email to
  them or about them that is still waiting to be sent. The builder reads each table's
  states on the day.
- `wipe(userId, now)`: in one database step, so it happens whole or not at all, for an
  account marked "deleted by its owner", not yet wiped, at least 30 days after the mark,
  with nothing open. Then the two calls to Stripe, which are safe to repeat.
- `wipeDeletedAccounts(now, only?)`: the helper's daily round; `only` is for the check
  script.

**What the one step does** (the builder goes through `src/db/schema.ts` table by table; the
search in "How it is tried" is the judge of whether anything was missed):

- *The account's row:* the name becomes "A deleted account"; the email address a made-up
  one that no email can reach, different each time; the picture, time zone, the pause's
  typed reason and the unsubscribe secret are emptied. Closed, deleted by its owner, paused
  or not, and when the terms were accepted all stay. `wiped_at` is written.
- *Rows that are deleted:* sign-ins, the password and a Google sign-in, the two-step
  secret, one-time links; the phones and what waits for them; social accounts and the tries
  at proving them; the photo's tries (a photo you locked for a report stays with it); weekly
  hours, time off, kept times; notes about customers, in both directions; follows and
  suggestions, in both directions; blocks the person made; request keys; messages "From
  Connect"; the messages this person wrote to a host or a customer; invitations never
  accepted; requests that never became a call, with their card references.
- *Fields that are emptied, the row stays:* the host page (the shown name becomes "A deleted
  account", the handle a made-up one, the words about her and the rest emptied); the note a
  customer wrote on a call that was held; the texts of refund requests and their answers
  (the amounts stay); the name on the ID; the stored words of proof sent to a bank; a
  project that was ever paid into (its name becomes "A deleted project"; its posts and
  pictures are deleted, and a project nobody paid into is deleted whole).
- *Emails:* every email to their address, every email whose key holds their number, and
  every email whose text holds their address or the link to their page is emptied the way
  the two-year clean-up empties one (the same fields; that it was sent, its kind and date
  stay). An email to someone else that names the person by name only is left to the
  two-year clean-up (question 4).
- *The last email* is queued in the same step, to the real address: "Your Connect account
  has been deleted", with what was removed, what is kept and for how long, and the
  reference. The next round finds it by its key and empties it once it is sent or given up.

**`src/lib/disputes/evidence.ts`:** where the proof reads the customer's name, address and
"member since": for a wiped customer the name and address are left out, and the proof says
"The customer deleted their Connect account on [day]; Connect no longer holds their name or
email address." It never sends "A deleted account" as a name.

**Your pages:** the list of closed accounts says, for one deleted by its owner, "wiped on
[day]" or "not wiped yet:" with the reasons from `stillOpenFor`.

**The shared words file (`delete-words.ts`, part 19):** the three sentences about wiping get
their final words: "Within 30 days we remove your name, your email address, your photo and
what you wrote." "Records of your calls and payments are kept without your name, as the
privacy page says." "If money or a bank dispute of yours is still open, this waits until it
is closed. An email tells you when it is done." The 30 comes from the server's number.

**The door, the routes and the app screen: nothing new.** There is no address for a wipe;
part 19's gates are unchanged. An old sign-in of a wiped account is "not signed in", as for
any closed account.

**How anything about a project, a contribution, a diary or a tip is left out.** The three
sentences name none of them. The website's page adds its own, written in the page: "Your
project's name, posts and pictures are removed. Contributions that were paid are kept as
payment records." The last email is an email, not the app, and may say it too.

### 3. How it is tried

**`scripts/app-delete-check.ts` grows by a second half,** on the database and the helper's
round, with its own people and Stripe's test mode.

- *Each refusal to wipe:* on day 29 nothing happens. Each open thing holds the whole wipe,
  one at a time: a refund on its way, an open bank dispute, a debt that is "told", unsent
  earnings above the charge, an email still waiting, a 14-day request on record. When it is
  closed, the next round wipes. An account you closed yourself is never wiped.
- *Each step:* Ben, with something in every group (the script makes it), deleted and wiped:
  group by group, what is gone and what is left. **The search:** his name, email address,
  handle and the note he typed are found nowhere in the database but on the lines this
  section keeps (an email to someone else by name only; "do not email this address"). Two
  wipes get two different made-up addresses. His old address signs up again and gets a new,
  empty account. The last email arrives whole at his real address, and its row is emptied
  the round after. A second round does nothing more. He is still closed and still marked,
  "Open again" is refused, and a paused account is still paused with its typed reason gone
  from the row. His acceptances of the legal documents are there. `runRetention` run
  afterwards trips over nothing.
- *The other person:* Maya's past calls with Ben say "A deleted account". Her average is the
  same before and after. A paid contribution still has its project to point to. What Maya
  wrote to Ben is still hers until its twelve months.
- *A bank dispute opened after the wipe:* the proof has no name and no address, has the
  sentence, and never says "A deleted account" as a name.
- *At Stripe (test mode):* the customer record and its cards are gone.
- *What no answer holds:* no app address answers anything of a wiped account, and Maya's
  screens (her calls list, a call's page) show "A deleted account" and no email address.

**The website's own checks, unchanged and green:** `retention-check`, `refunds-check`,
`ratings-check`, `disputes-check`, `dispute-answers-check`, `payments-check`,
`accounts-check`, `conversation-check`, `agreements-check`, `membership-check`,
`contribution-check`. Lint, the type check and the unit tests.

**On the phones:** Maya's phone, with a picture: a past call with Ben after his wipe.

**For the lawyer** (added to `docs/for-the-lawyer.md` with this part): the plan's questions
stand. New: the whole wipe waits while anything is open, so a person with a long bank
dispute keeps their details longer than 30 days; and the proof for a dispute that arrives
after a wipe goes without the customer's name. Are both acceptable?

### 4. Questions for the checker

1. The wipe is all or nothing. One thing that never closes (a payout account never
   finished, with $40 unsent) keeps everything of that person until someone at Connect
   deals with it. Is that right, or must the rest be wiped around it?
2. Ratings are not touched: the stars stay, pointing to an account with no name, and do not
   count. Is that enough, or must the stars a person gave and the ratings they received be
   erased as the table said?
3. The plan said the wipe is not built before the lawyer has answered about a dispute that
   arrives afterwards. This section builds the first value behind the switch that is off.
   Is that acceptable, or does the part wait?
4. An email to another person that names the deleted one only by name ("Ben cancelled the
   call") stays until its two years are over. Is that enough?

### Revised after Astra's check (30 November 2026)

**Where this revision and the text above disagree, the revision wins.** The migration has
two columns now (point 3).

**Astra's answers to the four questions.** (1) All or nothing: **no.** An open $40 may
delay the removal of what is needed to pay it; the rest goes on schedule. (2) Ratings: keep
the rows and their places, stars included; the wipe must cause no second change to anyone's
shown average. (3) Building before the lawyer has answered: yes, behind the switch that is
off. (4) Emails that name the person only by name: two years is only defensible as a
stated exception; the smaller fix is to find the booking emails by the booking's number.

**What changes, point by point.**

1. *Two passes in place of "all or nothing".* Maya deleted her account, and $40 is owed to
   her that cannot be sent because her payout account was never finished.
   - **The first pass, 30 days after the deletion, always.** Everything the list above
     deletes or empties goes now: her sign-ins and password, her host page, her follows,
     her notes, the messages she wrote, and the rest.
   - **Kept while a case of hers is open, and only this:** her name and email address on
     the account's row; the records of the payment or call the case is about (the booking
     note, the refund texts, the time in the call, the proof sent to a bank); the emails
     that belong to the case, with their delivery records; and Stripe's references.
     `stillOpenFor` gives each open case with the payment it is about, so the first pass
     knows what to leave. Open cases are the kinds listed above, with two changes from
     part 19b: **any** unsent cent of hers counts, and so does an amount owed by hand that
     is not yet recorded as "settled by hand".
   - **The last step, when nothing is open any more:** the name and address are emptied,
     what was kept for the case is emptied, Stripe is asked (point 3), and the last email
     goes out. With nothing open on day 30, both passes happen in the same round.
2. *Kept under a rule of the privacy page, whatever is open, and said before the press:*
   - **A picture that was removed and reported** (a host's photo, or a diary picture), with
     its stored bytes, the post as it was when it was locked, and its report. Corrected:
     "its posts and pictures are deleted" above would have destroyed this. A locked picture
     is never touched by either pass.
   - **Reports, by or about the person, with what they captured at the time,** which can
     include a booking note. Kept with the report for the report's time (the privacy page
     proposes 3 years).
   - **Your record of actions, with any words typed into it:** the same time.
   - **"Do not email this address".**
   These, and the money records, are the lines the search in "How it is tried" allows.
3. *Stripe is asked before anything says "done".* The order of the last step: first the
   calls to Stripe, one for the customer record with its cards and one for each ID check's
   pictures. Each can be repeated safely, and each is ticked off by removing its own
   reference once Stripe has confirmed. If Stripe does not answer, the references are still
   there and the next round tries again. Only when none is left does one database step
   empty what remains, write "finished", and queue the last email, once. Two fields mark
   it: `wiped_at` (the first pass ran) and `wipe_finished_at` (everything ran).
   *(Changed on 30 November 2026, after Astra's look at the code: for the ID check's
   pictures the last step waits only until Stripe has taken the request, not until Stripe
   has finished, which can take days. The name and the address go then; our row with
   Stripe's reference stays and a later round removes it. The saved cards are still
   confirmed gone first.)* And the
   helper that finishes an old ID check (`src/lib/safety/identity.ts`) saves no name for an
   account that carries the mark "deleted by its owner", so a name cannot come back.
4. *The bank proof is changed where it is written, not only where it is read.* The
   customer's name and address are put into the letter and into Stripe's named fields in
   `src/lib/disputes/proof.ts` (`opening`, `customer_name`, `customer_email_address`). The
   wiped state is carried from `gatherFacts` through both: for a wiped customer the two
   named fields are left out and the letter says the sentence about the deleted account;
   for a wiped host the letter says "the host". "A deleted account" never stands where a
   name belongs.
5. *The yearly clean-up of refund texts is put right after all* (the plan's decision 6;
   point 5 above is withdrawn). It runs by itself and clears the texts of a request that
   is still open, which waiting with the wipe does not stop. `forgetOldRequests` leaves a
   request alone while it is not decided or while a bank dispute about that call is open,
   and `refunds-check` changes as the plan's "How it is tried" already says.
6. *Raw copies of what Stripe sent* (`stripe_events`) hold whole messages, and nothing
   removes them today. One more clean-up by age in `src/lib/retention.ts`, for everyone:
   90 days after a message was handled its text is emptied; its number and kind stay, so a
   repeat is still recognised. The 90 is the builder's number, for the lawyer.
7. *Booking emails to the other person are found by the booking's number.* "Ben cancelled
   their call" went to Maya under a key with the booking's number in it
   (`src/lib/booking/emails.ts`). So the first pass also empties, once they are sent, the
   emails whose key holds the number of one of Ben's requests or calls. No email is ever
   searched for a first name. Question 4's exception is no longer needed for these.
8. *Ratings stand as planned:* no row is touched, so the wipe moves nobody's average a
   second time. Checked for a host before the deletion, after it, and after the wipe.
9. *The words on part 19's screen* (in place of the three above): "Within 30 days we remove
   your name, your email address, your photo, your sign-ins and what you wrote." "If money
   of yours or a bank dispute is still open then, we keep your name, your email address and
   the records of that payment until it is closed, and remove the rest." *(Changed on 30
   November 2026, after Astra's look at the code. The sentence as built: "If a payment you
   were part of still has something open then (money on its way, a bank dispute, or money
   owed back after a refund), we keep your name, your email address and the records of that
   payment until it is closed, and remove the rest." A host's take-back after a customer's
   refund keeps that customer's name and address too, and "money of yours" did not say
   so.)* "Records of calls
   and payments are kept without your name. Reports, and a picture we had to remove and
   report, are kept for as long as the privacy page says." "Your saved cards are removed at
   Stripe. A payout account at Stripe stays open, so that money can still reach you." "An
   email tells you when your details are removed." The last email is that one: "Your
   details have been removed from Connect", not a second "deleted".

**Before the switch is turned on** (Astra's list; none of it stops the build): the
lawyer's word on the proof for a dispute that arrives after a wipe; who carries a debt that
begins after a wipe (part 19b, "For the founder to decide"); the times in the privacy page
that are still proposals; and what follows a person who comes back with the same address.
On that last one Astra adds two facts: the draft Terms forbid getting round a pause or a
block, and a stop on new payments is tied to the old account, so a new account sheds it.
Decision 3a keeps that open for you and the lawyer; nothing is built for it here.

**What changes in "How it is tried".**

- *Two passes:* Maya with $40 that cannot be sent. On day 31 her sign-ins, host page,
  follows, notes and messages are gone; her name, her address and that payment's records
  are still there, and nothing else of hers. When the money is sent, or recorded as settled
  by hand, the next round empties the rest and sends the last email. The same for a debt
  that is "told" and for an open bank dispute.
- *Locked evidence:* a diary picture and a host photo locked for a report are whole after
  both passes, bytes included, with the post as it was and the report.
- *Stripe down:* the last step with Stripe not answering: nothing says "finished", no email
  goes out, the references are still there; the next round finishes it and sends one email.
  An old ID check finished by the helper afterwards saves no name.
- *The proof:* a dispute after the wipe, for a wiped customer and for a wiped host: no name,
  no address, neither of the two named fields, the sentence is there, and "A deleted
  account" is nowhere in what is sent.
- *The clean-ups:* an open refund request older than a year keeps its texts and loses them
  when it is closed (`refunds-check`, changed as the plan says); a raw copy from Stripe is
  emptied after 90 days and its repeat is still ignored.
- *Booking emails:* Maya's "Ben cancelled their call" is emptied once sent; an email of
  Maya's about another customer called Ben is untouched.
- *The search* allows exactly the lines of point 2 and the money records, and nothing else.

### Revised again after Astra's second check (30 November 2026)

Astra found the rating rows and the protection of reported pictures to stand. Four must-fix
points and one smaller one are left for this part. **Where this disagrees with anything
above, this wins.**

1. *The wipe looks every day, and each day keeps only what the cases still open need.*
   Maya has a bank dispute about a call and $40 that cannot be sent. The first revision
   would have kept that call's booking note and proof until the $40 was dealt with. Now,
   from day 30 on, each daily round asks `stillOpenFor` afresh and removes everything that
   no open case needs:
   - *Her name and email address* stay while any case is open: every case needs a way to
     reach her.
   - *A call's or a payment's own records* (the booking note, the refund texts, the time in
     the call, the proof sent to a bank, the emails of that case) stay only while a case
     about **that** payment is open. When the dispute closes, they go at the next round,
     whatever else is open.
   - *Her shown name as a host* stays on her host page's row while a bank dispute over a
     payment of hers is open, because the proof names her by it. Everything else on that
     row goes on day 30.
   - *A dispute or a refund counts as open until what follows from it is written:* its
     take-back, or the helper's finding that nothing is owed (part 19b, point 4). An
     amount on the list "Owed by hand" counts as open for the person it is owed to.
   - `wiped_at` says the first round has run. **`wipe_finished_at` is written only when
     nothing at all is kept for a case any more** and Stripe has confirmed (point 2). The
     last email goes out with it, once. *(Changed on 30 November 2026, after Astra's look
     at the code: "Stripe has confirmed" now means the saved cards are confirmed gone and
     Stripe has taken the request for every ID check; see the note at point 3 of the first
     revision. And, after CodeRabbit's review: what is open is read a second time inside
     that last step, with the account's row held.)*
2. *What is asked of Stripe, when, and how it is known to be done.*
   - **The ID check's pictures: on day 30, always.** No case needs them. Stripe can accept
     the request and remove the pictures later. So each round asks Stripe how the check
     stands and counts it as done only when Stripe says the removal is complete; until
     then the reference stays, and after a lost answer the next round simply asks again.
     When it is complete, **the ID check's row is deleted.** (Its reference to Stripe must
     be there by the database's own rule, so the row cannot stay without it; and keeping
     "passed, on this date" waits for the lawyer's word, as the plan's table says.) The
     helper that finishes old ID checks skips an account marked "deleted by its owner".
   - **The customer record with its saved cards:** on day 30, unless a payment of his as a
     customer is not finished (a hold, a refund or pay-back that has not arrived, a
     membership month not finished, an attempt not settled). A bank dispute, or a case of
     hers as a host, does not keep it. Stripe confirms this one in its answer; a second
     ask after a lost answer gets "already deleted". Then our row with the reference is
     deleted.
3. *Every stored copy that still names the person, found by the record's own number.*
   - **Emails to other people.** Maya's "Ben's membership has ended" is filed under the
     membership's number, and her email quoting Ben's refund request under the request's
     number. So the rule is not "the booking's number" but: every email filed under the
     number of a record that is Ben's (his requests, calls, memberships, refund requests,
     refunds, and the other kinds the email-writing files use; the builder lists the forms
     on the day). Each is emptied once it is sent, unless its record belongs to a case that
     is still open.
   - **Raw copies of what Stripe sent.** The 90 days of the first revision are withdrawn.
     A message's text is emptied in the same write that marks it handled, and the ones
     already handled are emptied once, in the migration. Its number and kind stay, so a
     repeat is still recognised. A message not handled yet keeps its text, to be tried
     again. The builder confirms first that nothing reads the text of a handled message.
   - **Raw copies of what the video service sent** (`attendance_events.payload`) can hold
     the name a person was shown under. For the messages about this person in their calls,
     the text is emptied when that call's records go (the day-30 round, or when a case
     about that call closes). The fields the time in the call is counted from stay.
   - The check script looks at these actual copies before it calls Ben wiped.
4. *The yearly clean-up of refund texts is not changed* (point 5 of the first revision is
   withdrawn, and so is the plan's decision 6 for this build). The Privacy Policy (section
   7) promises that these texts and the connection summary are removed after one year,
   also from the emails that quoted them, with no exception for an open request; and that
   clean-up runs for everyone, not behind the deletion switch. So `forgetOldRequests` and
   `refunds-check` stay as they are. What this means is said plainly: a request or dispute
   still open after a year is answered without those texts. An exception for open cases
   goes to the lawyer; if it is approved, the policy, the clean-up and its check change
   together, in a change of their own.
5. *The bank proof is judged for each person by themselves.* If only Maya was wiped, Ben's
   real name and email address still belong in the proof, and the reverse.

**What changes in "How it is tried".**

- *Each case lets go by itself:* Maya with a call dispute and $40 unsent. On day 31 her
  sign-ins, follows and notes are gone; her name, her address, her shown name as a host,
  that call's note and proof, and the $40 payment's records are there. The dispute closes
  and nothing is owed: at the next round that call's note, proof and emails are gone and
  her shown name with them, while her name and address stay for the $40. Nothing says
  "finished" and no last email has gone out. When the $40 is sent, the next round finishes.
- *Stripe:* her ID pictures and Ben's cards are asked to be removed on day 31 although a
  host-side case is open; a customer with a refund still on its way keeps his customer
  record until it arrives. A removal of ID pictures that Stripe has accepted and not
  completed: the reference stays, no last email; completed on a later round: the row is
  gone and the email goes out once.
- *The copies:* Maya's "Ben's membership has ended" and her email quoting Ben's refund
  request are emptied once sent; a Stripe message handled a minute ago has no text, one
  not yet handled has its text and is handled on the retry; the video service's messages
  about Ben in his calls have no text, and the time in those calls still adds up the same.
- *The proof, by person:* only the host wiped (Ben's name and address are in it, the host
  is "the host"); only the customer wiped; both.
- `refunds-check` is unchanged and green.

### Revised a third time after Astra's third check (30 November 2026)

Astra found the daily rounds, the separate handling of ID pictures and saved cards, and
the unchanged yearly clean-up sound. Three must-fix points and one smaller one touch this
part. **Where this disagrees with anything above, this wins.**

1. *A month frozen by a lost bank dispute is not an open case.* The bank took the payment
   back, nothing more is paid, and the website keeps that month frozen for good. Counted
   as "not finished" it would keep Ben's cards and name for ever. So for the wipe a
   membership month is open only while money can still move: its dispute is undecided, or
   it was won and the pay-back has not arrived.
2. *The wipe waits only for take-backs the helper will really look at.* The second
   revision waited for every closed dispute and every refund "until its take-back is
   written or nothing is found owed". For Ben's refund that went through *before* Maya
   collected, the helper never looks, so that wait would never end. The wipe now asks the
   helper's own two selections in `src/lib/disputes/takeback.ts`, and nothing else:
   - a refund counts only while the helper has it on its list: given after her share was
     sent, confirmed, and not yet looked at (`refundsWithoutRow`);
   - a lost dispute counts while one of its shares is on the helper's list: sent with a
     real transfer and still without its take-back (`sharesWithoutRow`). A dispute over
     several paid shares waits for each of them.
   A share whose transfer is still under way is already open as "a collection without its
   answer".
3. *The message on the "Messages" page goes with its email.* Maya's take-back notice names
   Ben, and it exists twice: as an email and as a message in her "Messages", written
   together under one key (`tell`). When the round empties that email, it finds the
   message by the same key and replaces its heading and text with "This message was
   removed." The same holds for every email of point 3 of the second revision that has
   such a twin. The check looks at both copies.
4. *The "Owed by hand" lines are part 19b's* (its third revision, point 2): a person with
   an open line there keeps their name and address until the line is closed.

**What changes in "How it is tried".**

- *A lost month:* Ben's membership month was lost to the bank. On day 31 his cards are
  asked to be removed and his name goes; the month is still frozen, and nothing is paid.
  *A won month:* his name and customer record stay until the pay-back has arrived, once.
- *Take-backs:* a refund given before Maya collected holds nothing back, for her or for
  Ben. A refund given after she collected holds until the helper has looked at it. A lost
  dispute over two paid shares holds until both have their take-back.
- *The twin:* Maya's notice that names Ben is emptied as an email and reads "This message
  was removed." on her Messages page; a message of hers about someone else is untouched.
- *The proof during a partial wipe:* Maya on day 31 with her dispute still open: the proof
  names her by the shown name that was kept. After the dispute has closed and that name is
  cleared, a new dispute over another of her payments says "the host".

### Revised a fourth and last time after Astra's fourth check (30 November 2026)

Astra: "ready with changes". This is the last revision of the plan; after it the part is
built. **Where this disagrees with anything above, this wins.**

1. *The lost month is a narrow exception, not a new rule.* The wipe keeps the ordinary
   check, "a membership month that is not finished is open". Left out is only a month that
   nothing but a lost bank dispute holds open. A month the website has marked for you to
   settle (Stripe took a wrong amount, say) stays open until you have settled it, and a
   refund already sent to Stripe is followed to its end as before. Point 1 of the third
   revision is replaced by this.
2. *The wipe also waits for what the helper already knows it must put right.* Maya paid
   $30 back and the bank then changed its decision, shortly before her wipe. Until the
   helper has recorded what follows, nothing else protects her address. So a person is
   also open while the helper's own pass has one of these waiting about them: a take-back
   whose cause changed and is not settled yet (`settleChanged`), or a refund marked to be
   undone (`undoPendingAt`). The helper's existing selections are asked; no new rule.
3. *An open "Owed by hand" item holds the wipe of the person it names* (part 19b, fourth
   revision, point 2). That is the whole rule; no amounts are compared.
4. *An old message is found by its own key too.* Maya's take-back message is two years
   old and still names Ben. The clean-up by age has already emptied its email and replaced
   that email's key, so the message cannot be found through the email. The round therefore
   also looks on "Messages" directly, for the keys of Ben's own records (the take-back, the
   refund, the dispute, the booking, the membership), and replaces what it finds with
   "This message was removed."
5. *Smaller:* the proof during a partial wipe stays as the third revision has it: Maya's
   kept shown name while her dispute is open, "the host" once that name is cleared.

**Before the switch is turned on,** one more line for the list above: the older "pay by
hand" emails are carried over into items (part 19b).

**What changes in "How it is tried".** An ordinary month with a wrong amount taken holds
Ben's wipe until it is settled; a month lost to the bank does not. A changed bank decision
that the helper has not settled yet, and a refund marked to be undone, each hold the wipe
until the helper has recorded the result. Maya's two-year-old message that names Ben,
whose email was already emptied by age, reads "This message was removed." afterwards; an
old message of hers about another customer is untouched.

### One correction after the review of part 19's pull request (30 November 2026)

**Where this disagrees with anything above, this wins.**

*The first wipe starts within the promised 30 days.* The round runs once a day. With "at
least 30 days after the mark", Ben, who deletes his account at noon, would wait for the
midnight round of day 30 and a half, and his screen promised "within 30 days". So the daily
round, and `wipe` itself, take an account from **29 days** after the mark: the promised
number of days less one, a named number beside the 30. The latest a first pass can then
start is 29 days and one day's round, which is inside the promise. Wherever the text above
says "day 30", "30 days after the deletion" or "at least 30 days after the mark" for when
the first pass runs, read 29 days. What the person is promised stays 30 days.
