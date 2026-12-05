# Plan 86: one ID, one account

**Status:** written 5 December 2026, from the founder's decision of that day. A plan only: not
built. Astra checked it against the code the same day; what was done with each point is in
"Astra's check of the plan" at the end. The founder answered the plan's three questions the
same day; see "The founder's answers".

## For the founder: what this is

Today Connect's ID check (a photo of an ID and a selfie, on Stripe's pages) tells the app three
things: the check passed, the person is 18 or older, and the name on the ID. The app keeps
nothing else. So if Anna, a host, passes the check on one account, and then makes a second
account with another email address and passes the check again with the same passport, the app
cannot tell. Both accounts look like two different real people.

After this plan the app reads the number on the ID once, at the moment the check passes. It
does not keep the number. It keeps only a scrambled mark made from the number, the kind of ID
(passport, driving licence, ID card) and the country that issued it. The scrambling uses a
secret key, so the mark cannot be turned back into the number. If another account already has
the same mark, the check does not pass, and the person is told that this ID is already used on
another Connect account.

An example. Ben, a customer, did the ID check on his account to get a free call. Later his
account is paused because a card payment failed and he did not pay (plan 85). He makes a new
account with a new email address and tries the ID check there with the same driving licence.
It is refused: "This ID is already used on another Connect account."

**What this plan does not do, said plainly.** It only catches people who do the ID check. Ben
can still make a new account and book paid calls without ever doing the check, because the
founder decided that customers are not asked for an ID before a paid call (see the founder's
words). For those customers the card's mark of plan 85 is the guard. For hosts this plan is a
real wall: every host must pass the check before her first call (plan 82).

## The founder's words (5 December 2026)

- "that is not good. we should have a way to make sure one ID is only linked to one account."
  (When told that a passed ID check does not stop a second account today.)
- "the whole point of the ID check is to make sure that a real person only has one real
  account"
- Asked whether a customer must pass the ID check before a first "call now": **no.**
- A card that still owes money is refused on every account (plan 85, decision 10).

## What is true today (read in the code)

- The check is started in `startIdentityCheck` and its result is read from Stripe in
  `refreshIdentity` (`src/lib/safety/identity.ts`), when the person comes back from Stripe's
  page, when they open the ID page, and by the helper for checks still waiting. Nothing comes
  from Stripe by itself: the app always asks.
- One line per check in `identity_checks` (`src/db/schema.ts`): who, Stripe's number for the
  check, the status, "18 or older", the name, the version of the notice. No ID number, no birth
  date, no picture.
- The birth date is already read once, to work out "18 or older", and then dropped. Reading it
  needs a second, restricted Stripe key (`STRIPE_IDENTITY_KEY`) with permission to see
  sensitive results.
- Hosts must pass the check before they accept a call (plan 82). Customers are asked only for a
  free call or by a host who takes only verified customers (`now-page.ts`, `book-page.ts`).
- When a person deletes their account, the wipe asks Stripe to delete the check's pictures and
  then deletes the app's own lines for the check (`src/lib/profiles/wiping.ts`).
- One account has one host page (`host_profiles` is keyed by the account).

## What Stripe allows (read in Stripe's documentation, 5 December 2026)

- Stripe's result of a check holds the ID's number, its kind and its country
  (`last_verification_report.document`: `number`, `type`, `issuing_country`).
- The kind and the country can be read with the app's normal key. **The number is a sensitive
  field:** it is only given to a restricted key, and only when the app asks for it by name
  (`expand: ["last_verification_report.document.number"]`), the same way the birth date is
  asked for today.
- The restricted key needs two permissions set to "Read": "Identity Verification Results" and
  "Recent Detailed Verification Results". The app's key already reads the birth date; whether
  it has the second permission must be looked at in Stripe's dashboard before part 1 is tried.
- **A restricted key can read sensitive results only for checks from the last 48 hours.** Only
  a key that is also tied to the server's internet address can read older ones. The app reads
  the result within minutes of a check, so 48 hours is enough for new checks. It means old
  checks cannot be read again later.
- Stripe has no "this ID was already used" check of its own. The app must do it.

## Decisions

Each one says whose it is. "The builder's" means: chosen by the builder to make the founder's
rule work, and open to change.

### The rule

1. **One ID is linked to one account (the founder's).** A check whose ID is already linked to
   another account does not pass.

2. **No new ID check for customers (the founder's).** The check is asked for exactly where it is
   asked for today: every host before her first call; a customer before a free call or for a
   host who takes only verified customers. This plan changes what a check finds, not who must
   do one.

### The mark

3. **Only a scrambled mark is kept, never the number (the builder's).** At the moment a check
   passes, the app reads the number, the kind and the country from Stripe, in the same request
   that already reads the birth date. It tidies the number (capital letters, no spaces or
   dashes), joins the three, and scrambles them with a secret key that is kept with the app's
   other secrets, not in the database (a "keyed hash"). The number itself is never written
   anywhere, not even in an error message. The kind and the country are part of the mark
   because two countries can issue the same number.

4. **The mark is written in the same database step as the "passed" result, and the database
   refuses a second copy (the builder's).** So two accounts that pass with the same ID in the
   same second cannot both win: the second one is refused. Only a check that is still open can
   claim a mark or send the email of decision 7, so looking at the same result twice never does
   it twice. The mark lives in a small table of its own (the mark, the account, the check), not
   on the check's line, because a check's line is deleted when an account is deleted and the
   mark sometimes must stay (decision 11). The mark belongs to the account: a second passed
   check of the same account with the same ID changes nothing. *(Made firmer after Astra's
   check.)*

5. **Only a passed check by an adult gets a mark (the builder's).** A result of "under 18"
   already pauses the account. Keeping a mark of a child's ID would add nothing, so none is
   kept. A check passes only when the number, the kind and the country have all been read.

### What the person sees

6. **The refusal (the builder's wording).** On the ID page, on the website and in both phone
   apps: "This ID is already used on another Connect account. One person can have one account.
   Sign in to that account instead. If you think this is a mistake, write to us." The page does
   not say which account or which email address: that would tell a stranger holding someone
   else's ID where that person's account is.

7. **The other account is told (the builder's).** The account that already has the ID gets an
   email, if it is still open (a deleted account is not written to): "Someone tried to use the ID on your Connect account to confirm a new account. If it
   was you, you can keep using this account. If it was not you, write to us." It does not say
   the new account's email address. This helps an honest person who forgot their old account,
   and warns a person whose ID was stolen.

8. **A refused check counts as one of the three tries (the builder's).** Each check costs
   Connect a fee at Stripe, so trying the same ID again and again must stop somewhere. Three
   tries are what everyone has today. The refused check keeps a final answer of its own ("same
   ID"), so it is never read from Stripe again, and the ID page shows the refusal even after
   the last try.

9. **When the ID really is theirs and the other account is not (the builder's, changed after
   Astra's check).** For example, someone stole Ben's driving licence and passed the check with
   it before Ben joined. Ben writes to Connect. Staff look, and on the other account press a new
   button on the People page, for any account, host or customer: "This ID belongs to someone
   else: release it". It sets that account's check aside (as plan 62's button does) and removes
   the mark; it does not suspend anything by itself, because a misread number could also make
   an innocent account match. If the other account is a host whose calls were taken with a
   stolen ID, staff use plan 62's button as well, which suspends her page. Ben gets back the
   try that was refused, and tries again. The mark is removed only when the other account has
   no other passed check with that ID left. This is the one case that needs a person, and it
   should be rare.

### Accounts that end

10. **A person who deletes an account with nothing open: the mark goes with the account (the
    builder's).** When the wipe deletes the check's lines (from 29 days after the person
    deleted the account), it deletes the mark too. The person can come back later with a new
    account and the same ID. That is their right to be forgotten.

11. **A person who deletes an account while it is paused or owes money: the mark stays (the
    founder's, 5 December 2026: "yes" to the builder's recommendation).** If, when the owner deletes the account, it
    is paused for safety, or still owes money for a call now (plan 85, once that is built), the
    mark is kept on its own, tied to the account's number so a debt can still be found, with
    nothing else about the person (no name, no email). A new account with that ID is refused,
    as in decision 6.
    *The builder's recommendation:* for a debt, the mark is removed when the debt is paid (or
    Connect writes it off). For a safety pause, it is kept for 5 years, then removed. The
    lawyer is asked whether 5 years is allowed.
    *(After Astra's check:)* an account closed by Connect cannot be deleted by its owner and is
    never wiped, so it keeps its mark under decision 12. "Closed" alone does not tell them
    apart, because deleting an account also closes it: the rule reads the pause and the debt.

12. **An account that is closed or paused but not deleted keeps its mark (the builder's).** The
    account still exists, so the ID still belongs to it.

### The cases the founder's task named

13. **Accounts that passed before this is built: not asked again (the founder's: "no need to ask, we haven't even launched the app yet").**
    Connect has no real users yet (the Stripe keys are test keys), so there is nobody to ask.
    And Stripe would not give the number of a check older than 48 hours anyway. Test accounts
    keep working without a mark. Any check started under the new Identity Check Notice gets
    one; a check started under the old notice, which did not mention the number, is finished
    the old way. *(After Astra's check:)* before the live keys are switched on, the builder
    counts the passed checks of real people and confirms there are none; if there are, the
    founder is asked.

14. **Host and customer are already one account (plan 42).** Nothing needs a second account on
    purpose. **A manager who lists a creator's channel (plan 62, "stand-in host"):** plan 62's
    tick before the check says that the person who does the check is the person customers see
    on the calls. So a manager who looks after two creators does not do the check for either
    of them: each creator does it on her own account, with her own ID. Nothing collides.
    *(Corrected after Astra's check: the first draft had the manager doing the check.)*

15. **A person with two documents (a passport and a driving licence) gets two marks. This is
    not caught (the founder's: "accept the gap").** Anna could open one account with her passport and
    a second with her driving licence. The only way to catch that would be to keep a mark of
    her name and birth date too. The builder recommends not doing it:
    - It would refuse real, different people who share a name and a birthday.
    - Names are written differently on different documents (a middle name, an accent, a
      married name), so it would miss many of the people it is meant to catch.
    - It means keeping something made from the birth date, which the app today promises not to
      keep, and more personal data for the lawyer to defend.
    Catching the same ID, which is what the founder asked for, is the strong and simple part.

16. **A host who changes her country (plan 83) does not take Connect's ID check again.** Her
    check stays when she moves; only Stripe's own checks for her payout account are done again,
    and those are not Connect's ID check. So nothing can be refused. If she ever does take the
    check again on her own account (for example after a check was set aside), the same mark on
    her own account is never a refusal: only a mark on *another* account is.

17. **An ID with no number, or a number Stripe does not give (the builder's).** The check does
    not pass. The person sees: "We could not read the number on this ID. Please try again with
    another ID (a passport, a driving licence or an ID card)." This does not count as one of
    the three tries, because it is not the person's fault. Passports, driving licences and ID
    cards all carry a number, so this should be rare. It gets a final answer of its own ("no
    number"), so it is not read again.
    *(After Astra's check:)* the same holds when the result came too late to read (Stripe's 48
    hours, for example after an outage): the person gets a fresh try that does not count. A
    passing error at Stripe is simply tried again later, as today. The helper that finishes
    waiting checks today stops looking at a started check after 2 days and takes 20 people a
    round; part 1 makes sure a passed check is read well inside the 48 hours.

### How it fits plan 85

18. **Two guards, one for cards and one for people.** In plan 85 a card that still owes money
    for a call now is refused for a call now on every account, by Stripe's mark of the card
    number (the founder told the planning session so on 5 December 2026; plan 85's own file
    still calls decision 10 a proposal, and plan 85 is not built yet). That covers every
    customer of a call now, but a person can use another card. Plan 86 covers only people who
    did the ID check, but it covers the person, whatever card they use. Neither replaces the
    other. Plan 86 does not change plan 85.

## What stays as it is

- Who must do the ID check, and when (plans 82 and 85).
- Three tries per person; "18 or older"; the pause for an under-18 result.
- The app keeps no ID number, no birth date and no picture. The only new thing kept is the
  scrambled mark.
- The wipe of a deleted account, apart from decisions 10 and 11.
- Staff's "The ID check was done by someone else" button for hosts (it now also removes the
  mark when no other passed check holds it).

## What can go wrong, said plainly

- **A customer who never does the ID check is not caught.** That follows from the founder's
  decision that customers are not asked for an ID before a paid call. Plan 85's card mark is
  the guard there.
- **Two documents, two accounts** (decision 15).
- **A stolen ID blocks its real owner** until staff set the other check aside (decision 9).
- **The secret key matters.** ID numbers are short, so a person who had both the database and
  the secret key could try every possible number and find which mark is whose. Without the key
  the marks are useless. The key is kept like the app's other secrets and must never change:
  a new key would make every old mark unmatchable.
- **Stripe's reading of the number can be wrong** (a smudged photo). Then the same ID could get
  two different marks and slip through. Rare, and it only lets a person through, never refuses
  an honest one.

## What gets built

**Part 1, the server, the website and the words.**
- A table of its own for the marks: the mark (unique), the account, the check, and, for a mark
  kept after its account was deleted, until when (decision 11). One database migration.
- `refreshIdentity` in `src/lib/safety/identity.ts`: also asks for
  `last_verification_report.document.number` (and the report's kind and country) with the
  restricted key. `saveAdultResult` writes the mark in the same database step as the result,
  and only when that step really changed the check; when the mark
  belongs to another account, the check gets a status of its own ("same ID": not passed,
  counts as a try) and the email of decision 7 is sent. No number: decision 17.
- A new secret for the scrambling (`ID_MARK_KEY`), on this computer and later on the live
  server. The app refuses to read a passed check without it, as it already does without the
  restricted key, so nobody passes without a mark by accident.
- `setIdentityAside` removes the mark when no other passed check of that account has it
  (decision 9). The wipe removes it or keeps it
  (decisions 10 and 11), and a timer removes kept marks when their time is over.
- Two final answers for a check, "same ID" (counts as a try) and "no number" (does not), and
  `identityState` tells the pages which one it was, so the website's return page and the
  phone's screen show it even on the last try.
- The staff button of decision 9 on the People page, for any account.
- The words: the refusal and the "no number" sentence in `src/lib/safety/identity-words.ts`
  and on the website's ID page (`src/app/identity/`).
- New draft versions of the Identity Check Notice (Stripe also tells Connect the ID's number;
  Connect keeps only a scrambled mark, to keep one person to one account, and for how long)
  and of the Privacy Policy (the same, with the lawful reason the lawyer names).
- The lawyer's file (section 49).

**Part 2, the phone apps.** The app's ID screen (`mobile/src/app/identity.tsx`, through
`src/lib/app-door/identity.ts`) shows the same two sentences. Everything else is on the server
and already holds for the apps.

Each part is a pull request of its own, with Astra's check and CodeRabbit's, as always.

## How it is tried

- Unit tests: tidying the number, the mark, "another account" versus "my own account", which
  deleted accounts keep their mark.
- A check script, `scripts/one-id-check.ts`, on a private test database (never the shared
  one), in Stripe's test mode: two accounts pass the check one after the other; the second is
  refused and the first is emailed; two accounts finishing at the same moment, through the real
  saving step, give one pass and one refusal; staff release the first and the second passes; a
  deleted account with nothing open lets the ID go; a paused one keeps it; reading the same
  result twice sends one email. Stripe's test mode may give every test check the same document
  number; if it does, that is the real test of the refusal, and if not, the script gives
  Stripe's answer by hand to the real saving step (never writes the mark itself).
- The ID page on the website, and the ID screen on the iPhone simulator and the Android test
  phone.

## What is not in this plan, and why

- **An ID check for customers before a paid call.** The founder decided no.
- **Name plus birth date** (decision 15).
- **Comparing faces across accounts.** Stripe does not offer it, and keeping face measurements
  would be far more sensitive than a mark.
- **Reading the numbers of old checks** (decision 13).
- **A staff page for ID marks.** One small button on the People page (decision 9) covers the
  one case that needs a person.

## The founder's answers (5 December 2026)

The plan asked three questions. The founder answered: "1 yes, 2 no need to ask, we haven't even
launched the app yet, 3 accept the gap".

1. **How long the mark is kept when a person deletes an account that is paused for safety or
   owes money:** yes to the recommendation. Until the debt is paid; 5 years after a safety
   pause. The lawyer is still asked whether 5 years is allowed (section 49 of the lawyer's
   file).
2. **Accounts that passed before this is built:** not asked again. The app has not launched.
3. **Two documents, two accounts:** the gap is accepted. No mark of the name and birth date.

Every other point marked "the builder's" stays the builder's choice.

## Astra's check of the plan (5 December 2026)

Astra read the plan against the code and made nine points. All nine were right, and all were
taken. None touches the founder's rule.

1. **The mark and the "passed" result must be one database step, and only an open check may
   claim a mark.** The first draft said "its own step" in one place. *Taken* (decision 4, part
   1), with a test of two accounts at the same moment through the real step.
2. **Both refusals need a final answer of their own,** or the page reads Stripe again and sends
   a second email; and "no number" would count as a try under today's counting unless it is
   left out. *Taken* (decisions 8 and 17, part 1).
3. **The 48 hours need a way back.** A late result leaves both the birth date and the number
   unreadable. *Taken* (decision 17): a fresh try that does not count, and all three parts of
   the mark are needed to pass.
4. **Setting one check aside could free an ID that another passed check of the same account
   still holds.** *Taken* (decisions 4 and 9).
5. **Plan 62's button is only for hosts, and it suspends the page.** A customer has no such
   button, and a misread number can make an innocent account match. *Taken:* a small new
   button for any account that sets the check aside and removes the mark without suspending,
   and gives back the refused try (decision 9). The first draft had promised "no new button".
6. **"Closed" does not tell a person who was put out from a person who left,** because deleting
   an account also closes it; the mark must outlive the check's line and stay tied to a debt;
   a deleted account cannot be emailed. *Taken* (decisions 7 and 11).
7. **Check once that no real person has passed before this is built,** and finish checks
   started under the old notice the old way. *Taken* (decision 13).
8. **Plan 85's card guard is narrower than the draft said:** it is for a call now, and plan
   85's file still calls it a proposal. *Taken* (decision 18).
9. **Minor: the manager example had plan 62 the wrong way round.** The person on the calls does
   the check, not the manager. *Taken* (decision 14); the question about it is gone.
