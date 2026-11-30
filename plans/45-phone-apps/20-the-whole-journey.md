# Phone apps, part 20: the whole journey, and getting ready for the iPhone and the stores

**Status:** a plan only. Written 20 November 2026 by the builder alone. Part of plan 45. The
last part: no new feature. Astra checked it once ("ready with changes"); its points are
worked in (the list is at the end). Brought up to date on 27 November 2026, after the
website changed (that list is at the end too).

## For the founder: what this is

One careful walk through everything, as a customer, as a host and as someone who is both,
with the app on one side and the website on the other. Then the list of what stands between
this build and a real app in the two stores, each item with who can do it.

## What gets done

1. **The walk.** On the Android test phone, against the website in a browser: sign up; find a
   host; follow; book; the host accepts in the app; pay; the connection check; the call; more
   time; the chat; the page after; rate; a refund; past calls, from the home page to an old
   call and its results; "available now" both ways, with a request left to run out;
   a membership from an invitation to a member's call, in each position of its switch;
   becoming a host from nothing; hours; earnings; contacts; the account page; a report; a
   block; a paused account's walk; deleting an account. *Added 27 November:* "End call now"
   as the host and as the customer, with each of the three choices, and the other person's
   screen; a conversation between a host and a customer, a report of a message and a block
   from it (part 17b); cancelling a new membership within 14 days (part 13c); a membership
   paused with an account and resumed on its old terms; money owed back, with "I think this
   is wrong" (part 16b); the line that says where the yearly statement is; a customer with
   a bank dispute being refused a new booking. **Where the founder has not decided, or said
   no, the walk proves the thing is absent:** for the notification "Connect has written to
   you." (part 12, decision 2a) either the row written for the phone is read (without the
   store keys nothing travels to a phone, so only the row can be checked) or, if the
   founder leaves it out, that no such row is written. Every screen in light and dark, with
   large text, and read by the screen reader. Pictures of all of it, the refused and the
   out-of-date states too.
2. **What the final pass of the website looked for** (plan 11): wording that differs between
   two screens for the same thing; a dead end; a button that does nothing while it waits; an
   error that says nothing a person can act on.
3. **The 4.9% sweep, as a check script that stays.** It does not search for words (a private
   note may say "tip", and a link to a payment may be called "Continue"). It works with real
   things that must stay out: a host with a project, a diary, contributions and, once they
   exist, tips. It then asks every app address as that host, as a contributor, as a follower,
   and reads what comes back; and it makes the things happen that send notifications (a new
   diary post, a contribution paid) and reads what is written for the phones: no field, no
   line, no link and no notification that comes from those things, except what part 16, decision 5, allows on a host's
   earnings screen: "Other earnings" as a nameless group, counted in what is ready, what is
   waiting and what each collection sent, whoever started it. The sweep plays a collection
   she pressed herself, one Connect started and one the founder made, each with a
   contribution in it, and one of nothing but other earnings: each is in the history with
   its true amounts and who started it, none says what the group is made of, and the last
   one makes no notification. *Added 27 November, and made stricter after Astra's check:*
   it also makes the newer things that could carry a project's or a tip's money to a phone,
   and checks that **nothing at all** comes of them there, not even without a name: a tip
   and a contribution that Connect refunded after the host collected (no take-back in any
   list or count, "not found" by its number, no notification; part 16b); a bank dispute over
   a contribution (no notification; part 12); a host whose only earnings are tips (no
   statement; the earnings screen says "Other earnings" and never "tips"; the same deletion
   screen as a host with nothing; parts 16 and 19); a block between two people who have a monthly contribution (neither sentence
   under "Block" says so; part 09a); a person paused with a reason the team typed about a
   diary (the typed words are in no answer; part 09a). And a customer whose only bank dispute is about a
   contribution, trying to book a call: refused, in the same words and fields as for a
   dispute about a call, with no cause named (part 09a). **What the sweep does not ask
   for:** that a call's own figures look as they would if no other money existed. A call's
   receipt, a debt about a call and a collection with a call in it show their true figures
   (the build plan, "The rule for the apps"). And it turns the
   website's own tip switch on and off while the apps' tip switch is off: nothing a phone is sent changes.
   And in each position of the membership switch it tries every
   way to a membership payment, the ones through booking, the calendar and Contacts
   included, with a held month, and checks the result for that position: with the switch
   *on*, the invitation is made and the booking takes the held month, as they should; in the
   two stricter positions, no charge and no invitation came of it. It runs with the other
   checks from then on.
4. **The switches, one by one,** with the app open: each is turned off on the admin page, and
   the thing disappears from the app and is refused by the server. For memberships, "off"
   keeps what part 13 says it must: a member still sees their own membership and can cancel
   it; the check looks for exactly that.
5. **An old app.** A copy of the app from before the last change is pointed at the newest
   server: it must either work or be told to update. Nothing in between.
6. **The record.** `docs/module-record.md` gets the whole build: what was decided, what was
   built, what Astra and the read-throughs found, what could not be tried.

## Where the app is not the website, and why (told to the founder plainly)

You asked for every feature. These are the differences that remain:

- **Left out to keep the 4.9%:** projects (wholly), tips (until Apple's rule is clear), and,
  if you so choose before a store's review, memberships (part 13).
- **Left out because they are the founder's tools:** the admin pages, among them the refund
  after a host has collected, the founder's form for cancelling within 14 days, and
  everything about pauses and reports.
- **On the website and in email only** *(added 27 November)*: a bank dispute's own page, with
  the host's choice ("Fight it" or "Give the money back", in at most 24 hours), and the messages
  "From Connect". The phone says "Connect has written to you." for a few kinds of them (part 12,
  decision 2a; the founder said yes to it on 27 November). The founder decided on 27 November that a bank dispute gets its own page in the apps
  (part 16c); until it is built, this stays so. Also the yearly
  statement, whole (on the website it can be printed and taken as a file), and everything
  about money owed back for a contribution or a tip.
- **Not in this build:** signing in with Google (on iPhone it would have to come with a second
  way of signing in that keeps the email address private, such as "Sign in with Apple");
  sharing the phone's own screen in a call (the app shows a screen shared from the website).
- **Built but not switched on until keys exist:** notifications, and with them "available
  now" on a locked phone.
- **Waiting for your decision, once the store accounts exist:** Apple Pay and Google Pay.
- **Built but only proven in test mode:** proving a TikTok or Instagram account from the
  app. TikTok and Meta must each approve the real app before it works for real hosts.

## The list for the founder, in the order it unblocks things

1. **Start two slow things early:** the lawyer (what deleting an account must wipe and keep,
   the terms and privacy pages the apps show; `docs/for-the-lawyer.md`), and the decision
   which Apple and Google accounts the apps will belong to. A **new personal** Google Play
   account must first run a closed test in which at least 12 testers stay signed up for 14
   days in a row, before it may even apply to publish; a company account does not have that
   wait.
2. **A real address for the server,** with the helper and the outside companies' messages
   reaching it. A test address is enough to begin with. The outside pages (Stripe, TikTok,
   Meta) and real phones need it; they cannot reach this Mac.
3. **Upgrade this Mac** (macOS, then Xcode). Then the builder makes the iPhone build from the
   same code and walks it in the iPhone simulator. Expect some iPhone-only fixes.
4. **A Google account for Android notifications; Apple's developer membership (about $99 a
   year); a Google Play developer account (about $25, once).** With them: the apps get their
   real names and signatures, notifications are switched on (part 12), "available now" gets
   its second step (part 11), and Apple Pay and Google Pay can be decided on.
5. **Two real phones, one of each kind if possible:** the first real call between apps, with
   real cameras, headphones, a phone call coming in, a weak connection, a locked phone, a
   notification that really arrives.
6. **The store listings:** name, pictures, description, the privacy forms (they must match
   the privacy page), the page for deleting an account, a way to reach support, the age
   rating, and the notes for the reviewers: live, one-to-one, never recorded; what each switch
   can turn on, memberships named as prepaid talk time; a working test account for a customer
   and for an approved host, on a server that is up.
7. **Send them in.**

## Left for this part by the parts before it

Things found while building that are not a fault in Connect's own code, or that only matter
once a real person has the app. Each is looked at again here, before anything is sent to a store.

- **From part 02:** changing the phone's text size while the app is open restarts the screen,
  and the test build then prints a warning about "multiple navigation containers". The app
  carries on correctly; look once more in a store-style build.
- **From part 02:** with a keyboard plugged into an Android phone, the page that has the
  keyboard's attention is drawn with a grey veil (Android's own mark for it). Decide whether to
  restyle it.
- **From part 03 (Astra's fifth look):** on Android, the library that keeps things in the
  phone's secure store does not report when the phone failed to write to its storage. If that
  happens at the very moment someone presses "Sign out" and the app is closed in the same
  second, the person could be signed in again when the app is next opened (the server is told
  about the sign-out all the same). Mend the library, or take its makers' fix if there is one.
- **From part 06 (Astra's second look):** until a copy of the app is in a store, the app and
  the server change together, and an answer's shape may change freely. **From the first copy
  in a store on, an answer may only grow** (a part an older copy reads must stay, and a new
  part must be one an older copy can do without), or the oldest version still let in must be
  raised in the same step. Write this rule into the app's README, and add a check that reads
  each answer with the checks of the oldest copy still let in.
- **From part 06:** on an iPhone, the link that hands back from a bank's approval page must
  reach Stripe's kit (`useCardReturns` in `mobile/src/lib/card.ts`): written, never run. And
  Stripe's own ID page inside the phone's browser sheet was not walked on Android either (the
  test phone's browser first shows Google's terms screen): walk it on both.
- **From part 06 (after the agreements were merged):** the Identity Check Notice above the
  button of "Confirm who you are" (its text, its link to the website, the sentence, the button
  "I agree, continue to Stripe"), and a host's "business or private person" line on her page
  and before asking, were added after the walk on the test phone: look at both on a phone.

- **From plan 51 (built by another session while this build was paused):** the app's screens
  for "End call now" were typed and unit-tested and never run on a phone. Part 09a walks
  them; if it could not, they are walked here.
- **From bringing the plans up to date (27 November):** how legal documents are shown in the
  app is open (part 18, decision 5): no way found so far keeps the apps' rule and still
  says truthfully which document and version a person accepted. Nothing goes to a store
  before the lawyer has answered; the walk then checks every place that leads to legal text (the three that exist today,
  and those later parts add: the Host Agreement in part 14, "Read the rules" in part 17b)
  against that answer. The three of today lead to legal
  text (the last step of signing up, the ID check, the report form) against that answer.

## Keeping the 4.9%

Step 3 above is the standing guard. It stays in the automatic checks after this part.

## Astra's check (20 November 2026): "ready with changes", worked in

1. *Past calls and the connection check had no owner.* They have one now (parts 08 and 09c),
   and both are in the walk.
2. *A search for words is a poor guard.* Step 3 now tests what the server answers, with real
   things that must stay out.
3. *The differences from the website must be told to the founder as such.* The new section.
4. *The order of the founder's list:* the lawyer and the account choice first; a reachable
   server before the outside pages and real phones; Google's 12 testers for 14 days.

## Brought up to date (27 November 2026)

Read again after pull request 123. Plan 45 has thirty-one parts now (13c, 16b and 17b were
added after this was written, and 09a on 27 November). What changed in this plan:

1. *The walk* has the new things in it: "End call now", messages, the 14 days, a pause with
   an account, money owed back, a bank dispute's refusal; and for what the founder has not
   decided, a proof of presence or of absence, whichever is decided.
2. *The 4.9% sweep* also covers the newer ways a project's or a tip's money could reach a
   phone, and after Astra's check asks for nothing at all there, not only for no name.
3. *"Where the app is not the website"* names what stays on the website and in email.
4. *Two more things left for this part:* plan 51's screens on a phone, and the legal pages.

This plan is read against the code once more on the day it is built.

## Read against the code on the day it is built (30 November 2026): the code-level plan

Read against `main` after pull request 153 (part 17b). Parts 01 to 18, 15b, 16b, 16c and 17b
are merged. Parts 19, 19b and 19c (deleting an account) are being built in another branch
and are not on `main`; they are planned for here from the last revision of their plans.
**Where this section and the plan above disagree, this section wins.** No migration and no
new package.

**For the founder, in plain words.** Nothing new is built for people to use. One new check
is written that asks the server everything the app can ask, as people who have a project, a
diary, contributions and tips, and makes sure none of it reaches a phone. Then one person
walks the whole app on the test phones, in six sittings, with the website beside it. Last,
the list of what stands between this build and the two stores is brought up to date.

**What waits for parts 19 to 19c.** Everything else can start now.

- The walk's step 23 (deleting an account), and one more look at the Account screen, which
  part 19 changes.
- The new check's list of addresses gains part 19's address (`account/delete`). Whichever
  of the two branches is merged second adds the line; a test on GitHub fails until it does.
- The switches walk gains part 19's switch ("Delete my account", born off).
- The record's paragraph about deleting an account.
- On the founder's list: the page for deleting an account in the store listing.

### 1. What today's code changes in the plan

**The walk (step 1).**

1. *The iPhone build no longer waits.* The Mac was upgraded on 27 November, the iPhone app
   builds since pull request 127, and most parts were walked in the iPhone simulator. So the
   walk is on both: the Android test phone first, as the plan says, and the iPhone simulator
   for the same screens.
2. *Most of the journey was walked part by part.* Each part's plan has a section "On the
   phones". This part walks it once more as one journey. **What was never walked on a phone
   is the heart of it:**
   - money a host owes back (part 16b): not walked at all;
   - a bank dispute's screen (part 16c): not walked at all;
   - a host's earnings on the iPhone, and with "Other earnings" in them (part 16);
   - paying by card for a time kept for one person, and removing a kept time (part 15b);
   - a password change with two phones signed in (part 18);
   - messages on the iPhone (part 17b);
   - "End call now" as the host (part 09a walked it as the customer);
   - typing a card into Stripe's sheet on Android in the membership steps (the test phone
     froze; it worked on the iPhone, and on Android in parts 06 and 10b);
   - the inside of Stripe's own pages on Android (see "Left for this part", point 5).
3. *Things the plan calls undecided are decided and built.* "Connect has written to you."
   is built (part 12; the founder said yes), so the walk reads the row. A bank dispute has
   its page in the app (part 16c). Cancelling within 14 days is in the app (part 13c).
   Messages are in the app (part 17b).
4. *Deleting an account is simpler than the plan above expects.* By part 19's code-level
   plan every coming call is cancelled free, nothing is worked out per call, and the wipe
   comes about 30 days later, all at once. The walk follows that.

**The 4.9% sweep (step 3).** Most of its cases are already proven, each by the script of
the part that built the thing. They are not written a second time. Checked in the code
today:

- A take-back about a tip or a contribution: no list, "not found" by its number, an
  objection refused the same way, no notification. *Done:* `app-owed-check`, `tip-check`.
- A bank dispute over a tip or a contribution: "not found", nothing on the home screen, no
  notification. *Done:* `app-disputes-check`, `tip-check`.
- A host who earned only tips: "Other earnings" and never "tips"; the line about the yearly
  statement is the same for every host. *Done:* `app-earnings-check`.
- A collection of nothing but other earnings makes no notification; one with a call in it
  makes one. *Done:* `tip-check --payouts`, `payments-check --payouts`.
- The sentence under "Block" names no contribution, in each position of the membership
  switch. *Done:* `app-room-check`.
- A pause whose typed reason is about a diary: the words are in no answer. *Done:*
  `app-account-check`.
- A customer whose only bank dispute is about a contribution is refused a booking in the
  same words and fields as for a dispute about a call. *Done:* `app-booking-check`.
- Each position of the membership switch, with every way to a membership payment (joining,
  booking, the calendar, Contacts). *Done:* `app-membership-check`,
  `app-host-membership-check`, `app-calendar-check`, `app-people-check`.

**What no script proves yet, and this part adds:**

- One pass over **every** address the app can read, as one set of people who have all of
  it. Today each script looks only at its own part's addresses.
- A new diary post, and a contribution or a tip being paid, write nothing for a phone.
  Today no script gives those people a phone.
- With the apps' tip switch off, turning the website's own tip switch on and off changes
  no answer.

**Two cases of the plan fall away, because of what earlier parts found in the code:**

- *"A collection she pressed, one Connect started, one the founder made, each in the
  history."* The website shows only the last collection, as totals, and the founder's
  collection has no sentence of its own (part 16, section 1, points 3 and 5). There is no
  history to read.
- *"The same deletion screen as a host with nothing."* Part 19's code-level plan shows a
  host her uncollected earnings as two true totals, with nothing that says where they came
  from. So a host with only tips sees her true amount and no word about tips. Part 19's own
  script (`app-delete-check`) proves that; the sweep only includes the address in its pass.

**The switches (step 4).** Each "off" is already refused by the server and proven in the
parts' scripts (nine scripts check the refusal "switched off"). What is left is the walk
with the app open, and pictures. There are five switches for the apps today: memberships
(three positions), tips, "available now", messages, and the oldest version allowed; part 19
adds a sixth. **About tips:** no tip screen exists in the app. The switch only sets one
yes-or-no in the opening answer, which nothing shows. So on or off, no screen changes; the
walk shows exactly that.

**An old app (step 5).** No copy of the app is in a store, so there is no older copy that
anyone holds. The server's side is proven: a copy older than the oldest allowed is told to
update by the one address that still answers it, every other address says "update", and
"End call now" is still answered (`app-door-check`, `app-conversations-check`,
`app-room-check`). This part adds the walk of the "Please update" screen on both phones,
and the rule and check that start to matter with the first store copy (below). Building an
older copy of the app only to point it at today's server is not done (question 4).

**The record (step 6).** `docs/module-record.md` holds parts 01 to 09 and the plan of 17b.
Parts 09a to 18 wrote "As built" into their own plans and nothing into the record. So the
record gets one section for the whole build that points to each part, not a second telling.

**"Where the app is not the website", as it is today.** Changed since the plan was written:

- *Now in the app:* a bank dispute's page for a dispute over a call (and over a membership
  while those are on for the apps); money owed back for a call, with "I think this is
  wrong"; cancelling a new membership within 14 days; messages between two people; "Other"
  minutes for more time.
- *Still on the website and in email only:* messages "From Connect" (the phone says only
  "Connect has written to you."); the yearly statement (the app says where it is);
  everything about a contribution or a tip; the admin pages.
- *New on the list:* proving a TikTok or Instagram account by signing in, and a host's
  photo taken from TikTok. The app says "done on Connect's website for now". The server's
  half is built (part 14b); the rest needs Connect's real address and the apps' real
  identities. Also: every legal document opens on the website, not inside the app.
- *Unchanged:* no Google sign-in; no sharing of the phone's own screen; notifications built
  but not switched on; Apple Pay and Google Pay wait for a decision.

**"Left for this part by the parts before it", each checked today.**

1. *Text size changed while the app is open (part 02).* **Open.** Looked at in a
   store-style build, walk step 26.
2. *The grey veil with a keyboard plugged in (part 02).* **Decided here: left as it is.**
   It is Android's own mark for "the keyboard is here", and it helps someone who uses one.
3. *The secure store on Android does not report a failed write (part 03).* **Open, and
   small.** Nothing in the code works around it. On the day: look whether the library's
   makers have a newer version that reports it, and take it if so. If not, it is left and
   written into the app's README as a known limit. The library is not mended by hand
   (question 9).
4. *"An answer may only grow" (part 06).* **Open.** Not in the README, and no check holds
   it across all answers (part 17b's script does it for four answers). Built in section 2.
5. *The link back from a bank's approval on the iPhone, and Stripe's ID page on both
   phones (part 06).* **Half done.** The code is there (`useCardReturns`), and Stripe's
   card sheet took a card on the iPhone (part 13). Not yet seen: a card that needs the
   bank's approval on the iPhone (walk step 5), and the inside of Stripe's ID page. On
   Android the test phone's browser still stops at Google's first-use screen, which is the
   founder's to press (the founder's list, point 4).
6. *The Identity Check Notice and the "business or private person" line (part 06).* **Half
   done.** The notice was walked on Android. Pressing "I agree, continue to Stripe" and the
   host's line were not: walk steps 3 and 15.
7. *Plan 51's screens on a phone.* **Done** by part 09a, as the customer. As the host:
   walk step 9.
8. *The legal documents in the app (part 18, decision 5).* **Still with the lawyer.** The
   app leads to legal text in four places today, not three: the last step of signing up,
   the ID check, the report form, and the Host Agreement from Hosting (part 14 opens it on
   the website). Part 17b's "Read the rules" link is not built. The walk takes a picture of
   each of the four, so the lawyer can be shown them. Checking them against the lawyer's
   answer happens when there is an answer. Nothing goes to a store before.

**Carried here by the parts built since:**

9. *Proving a social account by signing in, and the TikTok photo (part 14b).* Built when
   the real address and the store identities exist, and shown to Astra again. Not in this
   part's build.
10. *The connection check said "weak" about half the time on the test phone (part 09c).*
    Its network stumbles. Whether real phones do the same is on the two-phone list.
11. *Real notifications (part 12).* Three things are switched on together when the accounts
    exist; `mobile/README.md` names them. "Available now" on a locked phone (part 11's
    second step) comes with them.
12. *No sound for a new request while the app is open, only a vibration (part 11).* Told to
    the founder; left.
13. *The app's lasting identity, its icon and its opening picture.* Still the stand-ins
    (`app.connect.mobile`, the template's pictures). On the founder's list.
14. *Each part's "The builder's choices (small, unconfirmed)".* Gathered into one list in
    the record, so the founder can read them in one place.

### 2. The build, file by file

Only what this part itself adds or changes.

**`src/lib/app-door/addresses.ts` (new), with `addresses.test.ts`.** A plain list of every
address under `/api/app/` (69 files today). Each line says: the address; whether it is read
or pressed; and, for one that is read, which of the app's own readers takes its answer. The
test reads the folder `src/app/api/app` and fails when an address is there that the list
does not have, or the other way round. It runs on GitHub with the other unit tests. So no
new address can be merged without a line in the sweep.

**`scripts/app-sweep-check.ts` (new).** In the style of the other `app-…-check` scripts: it
makes its own people, removes them at the end, puts the founder's switches back, and runs
only against a database whose name ends in `_check`. No money moves.

- *The people.* Maya is a host with a project, a diary post, a monthly contribution from
  Ben, a tip from Ben, and a paid call with Ben. Ben is her customer and contributor. Fay
  only follows Maya. Each of the three has a phone (`phone-probe`). The project, the
  contribution and the tip are written the way `app-earnings-check` and `app-account-check`
  write them.
- *The pass.* Every address the list marks as read is asked as Maya, as Ben and as Fay
  (with the id of their own call, request, conversation or membership where an address
  needs one). In every answer and every refusal: not the project's name, not the post's
  text, not the amount of the contribution or the tip, not a link to a project page, and
  none of the words "project", "contribut", "diary", "tip" (the same test the parts'
  scripts use). **One exception, by name:** the opening answer has a yes-or-no called
  `tips` among the switches. It is a setting's name, never shown on a screen (question 2).
- *The readers.* Each answer is also given to the app's own reader for that address (the
  `is…` functions in `mobile/src/lib/*-rules.ts`), and must be taken. The folder they are
  loaded from is one named value at the top of the script.
- *Things that happen.* Maya publishes a diary post. Ben's contribution is paid for a
  month. Ben gives a tip. Each is made the way `project-check`, `contribution-check` and
  `tip-check` make it, without Stripe. Afterwards none of the three phones has a row
  written for it, and the pass is run again with the same result.
- *The website's tip switch.* With the apps' tip switch off, the website's own is turned
  off and on. The answers of the pass are the same both times, field for field (moments
  that move by themselves are left out of the comparison).
- *Presses are not sent by the pass.* A press changes something, and each one is played by
  its own part's script. The list names every press all the same, so the test stays whole
  (question 1).
- *At its end it prints which script proves each case of step 3 that it does not play
  itself* (the list in section 1), so a reader of its output sees the whole guard.

**`mobile/README.md`.**

- A new section, "An answer may only grow". Until a copy of the app is in a store, the app
  and the server change together. From the first store copy on: a part of an answer that
  an older copy reads must stay, and a new part must be one an older copy can do without;
  or the oldest version allowed is raised in the same step. **On the day the first store
  build is made,** the app's readers are copied as they are into a folder of their own
  (`mobile/oldest-copy/`), and the sweep's named value is pointed there. From then on the
  sweep reads every answer with the readers of the oldest copy still let in. When the
  oldest version allowed is raised, the folder is replaced.
- The section "The iPhone" is out of date (it says this Mac cannot build it). Put right:
  how the iPhone app is built and opened in the simulator today.
- If point 3 above is left: one line under a heading "Known limits".

**`README.md`.** The list of check scripts names no `app-…-check` script today. One short
paragraph is added: the scripts for the app's addresses, that they need a `_check`
database, and that `app-sweep-check` is run with them after any change under
`src/app/api/app` or `src/lib/app-door`.

**`docs/module-record.md`.** One section, "The phone apps, parts 09a to 20: the whole
build": what was decided (the rule for the apps, the switches, what stays on the website);
what was built, as one line for each part with its pull request and a pointer to its "As
built"; what Astra and CodeRabbit found, in a few lines for each part; what could not be
tried; the list "Where the app is not the website" as it is in section 1; and the builders'
small unconfirmed choices in one list.

**`plans/45-phone-apps-the-build.md`.** Two lines put right: the iPhone app is built; and
"What only the founder can do" points to the list in this plan.

**This plan.** "As built" and "On the phones" are added at the end, with what the walk
found.

**Small fixes found on the walk.** A wording that differs between two screens, a dead end,
a button that does nothing while it waits, an error nobody can act on: each is fixed in
this part and named in "As built". A fix that would change a rule is not made here. It is
written down for the founder.

**Not changed:** GitHub's checks file. The new unit test runs in the job that is there.
The sweep itself needs a database and the running website, like every check script, so it
is run by hand with them and not on GitHub (question 3).

### 3. The walk

**How.** The website runs on this Mac against a checking database, open in a browser. The
Android test phone is one person; the iPhone simulator or the browser is the other. Every
step gets a picture. Pictures stay outside the repository (it is public). A step counts as
done when its picture is there **and** the named proof holds: a row in the database, or a
check script that is green on that day's code.

**On every screen, in every sitting,** the walker also looks for the four things of step 2
(two wordings for one thing, a dead end, a button that does nothing while it waits, an
error nobody can act on) and writes each one down.

**Sitting 1: a new customer, to a finished call.** Android is the customer.

1. Sign up in the app, confirm the email, "18 and terms". *Proof:* the account's row and
   its recorded acceptance. A picture of where the terms link leads.
2. Find a host, read her page, follow her. *Proof:* the follow's row; the website's
   Following page shows her.
3. Ask for a paid booked call. The host's "business or private person" line is on her page
   and before asking. Save a card. The ID check: the notice, "I agree, continue to Stripe",
   Stripe's page (on the iPhone; on Android once the founder has pressed Google's screen).
   *Proof:* the request's row; the acceptance of the notice; `app-booking-check`.
4. The host accepts in the app (the iPhone simulator, signed in as the host). *Proof:* the
   call's row.
5. Pay. Once with an ordinary test card, and once, on the iPhone, with the card that needs
   the bank's approval, coming back into the app. *Proof:* the payment's row says "held".
6. The connection check. Then the call, with the host on the website: more time (with
   "Other" minutes), the chat both ways. *Proof:* the server's count of time; the added
   time's row; `app-room-check`, `app-during-check`.
7. The page after; rate; ask for a refund; the host answers it in the app; the money comes
   back. Then from the home page to this old call and its results. *Proof:* the rating's
   and the refund's rows; `app-results-check`, `app-refunds-check`.

**Sitting 2: "now", ending a call, reports, blocks, messages.**

8. "Available now", both ways: the host switches on in the app and a customer calls from
   the website; then the other way round. One request is left to run out. *Proof:* the
   request ended at its deadline and the switch went off; `app-now-check`.
9. "End call now": as the customer three times, once for each choice (Report, Block,
   Neither), and once as the host. Each time a picture of the other person's screen.
   *Proof:* the call's row says who ended it; the report's and the block's rows;
   `end-now-check`.
10. A conversation between the host and the customer, one on the phone and one on the
    website. A message is reported. The other person is blocked from the conversation.
    *Proof:* the messages' rows, the kept copy with the report, the block; the row written
    for the phone that says "You have a new message." (nothing travels to a phone without
    the store keys, so the row is what can be read).
11. A report from a host's page, and a block from a request. Then "Unblock" on the Account
    screen. *Proof:* the rows; `app-account-check`.

**Sitting 3: memberships, in each position of the switch.** The switch is turned in the
checking database and put back to "off" at the end.

12. *On:* the host invites from Contacts in the app; the customer joins with a card; books
    a member's call; has the call. A second new membership is cancelled within 14 days.
    *Proof:* the membership's and the month's rows; the 14-day request and its pay-back;
    `app-membership-check`.
13. *Use only:* the member books with time already paid; no way to join; the host still
    sees her members. *Off:* the member sees the membership and can cancel it, and nothing
    else. *Proof:* pictures in each position; `app-host-membership-check`.
14. The member's account is paused on the admin page: the membership is paused with it.
    The pause is lifted: the membership is resumed at its old time and price. *Proof:* the
    membership's row before and after.

**Sitting 4: becoming a host, and a host's money.**

15. From nothing: apply in the app (the Host Agreement's link opens the website; "business
    or private person"; the price), a social account by hand, the photo, the payout account
    at Stripe. The founder approves on the website. *Proof:* the profile's rows and the
    recorded acceptance; `app-hosting-check`.
16. Hours. A time kept for one person: that person sees it, books it and pays by card; a
    second kept time is removed. *Proof:* the rows; `app-calendar-check`.
17. Earnings, on Android and on the iPhone, for a host with a call's share and with a tip
    and a contribution: the screen says "Other earnings" and nothing more. Collect. The
    line that says where the yearly statement is. *Proof:* the collection's row;
    `app-earnings-check`.
18. Money owed back: the founder refunds a collected call on the admin page. The host sees
    the list, the amount's screen, and presses "I think this is wrong". *Proof:* the
    take-back's row says "objected"; the row for her phone says "Connect has written to
    you."; `app-owed-check`.
19. A bank dispute: a paid call made with Stripe's test card that opens a dispute. The line
    on the host's home screen, the dispute's screen, her choice. Then the customer tries to
    book again and is refused. *Proof:* the dispute's row with her choice; the refusal's
    words; `app-disputes-check`, `app-booking-check`.

**Sitting 5: the account, a pause, the switches, an old app, deleting.**

20. The Account screen from top to bottom. The password is changed on Android while the
    iPhone is signed in as the same person: the iPhone is signed out. *Proof:* the
    sign-ins' rows.
21. A paused account: the founder pauses it on the website. The notice, what is refused,
    and what still works. The pause is lifted. *Proof:* pictures; `app-home-check`.
22. The switches, one by one, with the app open, each turned on the admin page: "available
    now" off; messages off; tips on and off (nothing changes); the website's own stops for
    requests and for joining calls; the oldest version raised ("Please update", and nothing
    else). Each time the thing is gone from the app and a press is refused. Everything is
    put back. *Proof:* pictures; the switches' row as it was found.
23. **Waits for parts 19 to 19c.** Deleting an account, with its switch on in the checking
    database only: the screen for a customer with a call and a membership, and for a host
    with earnings; a wrong password; the deletion; signing in refused. The website's page
    `/account/delete`, signed out and signed in. Then the wipe, with the date moved in the
    checking database: the other person sees "A deleted account", and the last email is
    written. *Proof:* `app-delete-check`; the account's row.

**Sitting 6: how every screen looks, and a store-style build.**

24. Every screen (one line for each file under `mobile/src/app`, about 45): in light and
    in dark, with the largest text, and read aloud by Android's screen reader. On the
    iPhone simulator: light, dark and the largest text; the Mac's own tool reads each
    screen's labels. The iPhone's real screen reader needs a real iPhone (question 6).
25. The refused and the out-of-date states, a picture of each: a refused card, a request
    that ran out, "this changed, please read again", no connection, a paused account, a
    blocked pair.
26. A store-style build on Android, made as `mobile/README.md` says: the text size changed
    while the app is open (point 1 above); the build does not ask for "nearby devices"; the
    test screens cannot be opened by a button or a link.
27. The four places that lead to legal text, a picture of each, for the lawyer.

**After the walk:** the sweep, every `app-…-check` script and the website's own check
scripts are run once more on the final code, before the pull request.

### 4. The list for the founder, brought up to date

In the order each point unblocks things. *Who* says who can do it.

**Done since the plan was written:** the Mac's upgrade and Xcode (the plan's point 3). The
iPhone app builds and runs in the simulator.

1. **The lawyer.** *Who: the founder, with a lawyer. Slow; start now.* Everything is in
   `docs/for-the-lawyer.md`. These answers hold a store back:
   - *Legal text in the apps:* how an accepted document may be shown or linked when the app
     must show nothing about projects and tips. Is a link that opens the website enough?
     That is what the app does today, in four places, the Host Agreement among them.
   - *The privacy page* must cover what an app adds: the phone's address for notifications,
     the camera and microphone, the connection check that sends the camera's picture,
     messages between people, the photo sent to checking companies. The stores' forms must
     match it.
   - *Deleting an account:* what is wiped and kept, and for how long (the builder's values:
     30 days, 3 years for reports, the money records' time); the proof for a bank dispute
     that arrives after a wipe; who carries a debt that begins after a wipe; what may follow
     a person who comes back with the same email address; whether "cancelled at no charge"
     is the wording to keep. **The "Delete my account" switch stays off until these are
     answered, and both stores require that button.**
   - *Smaller:* Stripe's own line under the card; whether a filter on messages is required
     by law; the building block with its own licence.
2. **Which Apple and Google accounts the apps belong to.** *Who: the founder.* A company
   account or a personal one. A new personal Google Play account must first run a closed
   test with at least 12 testers for 14 days in a row. A company account does not wait.
3. **Decisions that cost nothing.** *Who: the founder.*
   - The position of the memberships switch for the apps before the first review. It is
     born "off", which is the position with nothing to dispute.
   - The app's name, icon and opening picture. Today they are stand-ins.
   - A real support address, and who reads reports and how fast (the stores ask).
   - The small choices the builders made alone, gathered in the record: read them once.
   - Two small proposals left open: showing the last day of the 14 days in the reader's own
     time (part 13c), and a member's call after the host ended the membership (part 09a).
4. **One press on the Android test phone.** *Who: the founder, one minute.* Its browser
   shows Google's first-use terms. Once that is pressed, the builder can walk Stripe's
   pages on Android.
5. **A real address for the server,** with the helper and the outside companies' messages
   reaching it. A test address is enough to begin. *Who: the founder buys it; the builder
   sets it up.* It unblocks: real phones reaching the server; the link that only the real
   app can open; and with that, proving a TikTok or Instagram account from the app (built
   then, and shown to Astra again).
6. **The accounts that cost money or need the founder's own sign-in.** *Who: the founder;
   nothing is signed up without a yes.* A Google account for Android notifications (free);
   an account at the service that passes notifications on (free); Apple's developer
   membership (about $99 a year); a Google Play developer account (about $25, once). *Then
   the builder:* the apps get their real names and signatures; notifications are switched
   on (three things together); "available now" works on a locked phone; TikTok and Meta are
   each asked to approve the real app; Apple Pay and Google Pay can be decided on.
7. **Two real phones, one of each kind if possible.** *Who: the founder and one other
   person, with the builder's list.* Everything no test phone can show: real cameras and
   microphones; headphones; a phone call coming in during a call; a weak connection; a
   locked phone during a call; a notification that really arrives, with its sound; coming
   back from a bank's approval after the app was closed; whether the connection check says
   "weak" too often on real Wi-Fi and on a mobile network; that a picture of the call
   screen is black on an iPhone; the iPhone's screen reader; the home screen's bottom edge
   on an iPhone.
8. **The store listings.** *Who: the founder, from the builder's drafts.* Name, pictures,
   description. The privacy forms (messages count as collected: "Emails or Text Messages"
   at Apple, "Other in-app messages" at Google). The page for deleting an account
   (`/account/delete`, once parts 19 to 19c are merged and the switch is on). A way to
   reach support. The age rating (people write to each other: yes). The notes for the
   reviewers: live, one-to-one, never recorded; what each switch can turn on; memberships
   as prepaid talk time; messages are free and a call is what is paid for. A working test
   account for a customer and for an approved host, on a server that is up.
9. **Send them in.** *Who: the builder makes the builds; the founder presses.* On that day
   the app's readers are frozen (section 2), and "an answer may only grow" begins.

**Waiting on the outside, and stopping nothing:** the US Supreme Court's hearing of the
Apple case in January 2027 (a link from the app to a project's page waits for it; the
founder said "wait"); a store's yes before tips are switched on in the apps.

### 5. Questions for the checker

1. **The sweep does not play again what the parts' scripts already prove,** and it sends
   no press. It adds the pass over every address that is read, the three things that
   happen, and the tip switch; and it prints which script proves each other case. Is that
   enough for "a check script that stays"? The other way is every case a second time in
   one script: twice the code, and two places to keep right.
2. **The one allowed word.** The opening answer carries `tips: false` among the switches.
   Is a named exception right, or should the server leave that field out while the apps'
   tip switch is off? (The app's reader of today expects the field.)
3. **"It stays in the automatic checks."** The address list's test runs on GitHub. The
   sweep itself is run by hand, like every check script, because GitHub's checks have no
   database and no running website. Is that enough, or is a database on GitHub wanted for
   this one script? The builder's answer: enough; that would be a piece of work of its own.
4. **An old app.** No older copy is built and pointed at the server. The proof is the
   server's gate (three scripts), the "Please update" screen on both phones, and, from the
   first store copy on, the frozen readers. Does that meet step 5?
5. **Walking before parts 19 to 19c are merged.** Sittings 1 to 4 and 6 are walked now;
   step 23, and the Account screen once more, after the merge. Or should the whole walk
   wait, so that it is all on one state of the code?
6. **The iPhone's screen reader** cannot run in the simulator. The Mac's own tool reads the
   labels there, and the real thing is on the two-phone list. Enough for this part?
7. **Google's first-use screen** on the test phone's browser. The builder asks the founder
   to press it. A start setting that skips the screen exists, but it would pass over terms
   that are the founder's to accept. Right?
8. **The record** as one section that points to each part's "As built", not a second
   telling of 23 parts. Right?
9. **The secure store's silent failure:** take the makers' fix if there is one on the day,
   else leave it and say so in the README. Or is it worth mending the library by hand?
