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
   the privacy page; whether counting visits to host pages needs an answer there is the
   lawyer's point 5 in section 39 of `docs/for-the-lawyer.md`), the page for deleting an account, a way to reach support, the age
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
new package. **Astra checked this section on 30 November 2026: "ready with changes".** Its
points are worked in below; the list of them is at the end.

**For the founder, in plain words.** Nothing new is built for people to use. One new check
is written. It reads everything the app can read, as three people. Then Ben pays into
Maya's project and gives her a tip, and Maya writes in her diary. Then it reads everything
again: nothing on any of the three phones may have changed, except Maya's earnings total.
After that one person walks the whole app on the test phones, in six sittings, with the
website beside it. Last, the list of what stands between this build and the two stores is
brought up to date.

**What waits for parts 19 to 19c.** Everything else starts now, the walk's sittings 1 to 6
included (steps 20 to 22 too).

- The walk's step 23 (deleting an account).
- One more look, after the merge, at the two screens part 19 changes: the Account screen
  and the "18 and terms" step (both get the link "Delete my account" while its switch is
  on).
- The switches walk gains part 19's switch ("Delete my account", born off).
- The new check gains part 19's two operations at `account/delete`, and is run once more.
  Whichever of the two branches is merged second adds the lines; a test on GitHub fails
  until it does.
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
   - "End call now" as the host, with each of its three choices (part 09a walked it as
     the customer);
   - typing a card into Stripe's sheet on Android in the membership steps (the test phone
     froze; it worked on the iPhone, and on Android in parts 06 and 10b);
   - the inside of Stripe's own pages on Android (see "Left for this part", point 5).
3. *Things the plan calls undecided are decided and built.* "Connect has written to you."
   is built (part 12; the founder said yes), so the walk reads the row. A bank dispute has
   its page in the app (part 16c). Cancelling within 14 days is in the app (part 13c).
   Messages are in the app (part 17b).
4. *Deleting an account, as the last revisions of parts 19 to 19c have it.* Every coming
   call is cancelled free and nothing is worked out per call. **Day 30 starts the wipe; it
   does not always finish it.** From day 30 on the helper looks every day and removes
   everything that no open case of the person still needs. While a case is open (a refund
   on its way, money that could not be sent, a bank dispute) the name and email address
   stay, and so do the records of the payment that case is about. The last email goes out
   only when nothing at all is kept any more. The walk follows that (step 23).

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
  makes one. *Done,* but only in a run with `--payouts`: `tip-check --payouts`,
  `payments-check --payouts`. Without that word these cases are skipped.
- The sentence under "Block" names no contribution, in each position of the membership
  switch. *Done:* `app-room-check`.
- A pause whose typed reason is about a diary: the words are in no answer. *Done:*
  `app-account-check`.
- A customer whose only bank dispute is about a contribution is refused a booking in the
  same words and fields as for a dispute about a call. *Done:* `app-booking-check`.
- Each position of the membership switch, with every way to a membership payment (joining,
  booking, the calendar, Contacts). *Done:* `app-membership-check`,
  `app-host-membership-check`, `app-calendar-check`, `app-people-check`.

**A case counts as proven only when it really ran.** The guard is green when the sweep and
each script named above are green on the same code, each run with the words named here
(`--payouts` where it says so). The results are written into "As built".

**What no script proves yet, and this part adds:**

- One reading of **everything** the app can read, as the same three people, before and
  after the hidden things happen. Today each script looks only at its own part's
  addresses. (Part 17b's script already reads "before and after" for its own screens; the
  sweep does the same for all of them.)
- A diary post that is really announced to a follower, and a contribution and a tip that
  are really paid, write nothing for a phone. Today no script gives those people a phone.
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

**An old app (step 5): a check of the update gate.** No copy of the app is in a store, so
there is no older copy that anyone holds, and none is built to point at today's server.
What is proven is the gate: a copy older than the oldest allowed is told to update by the
one address that still answers it, every other address says "update", and "End call now"
is still answered (`app-door-check`, `app-conversations-check`, `app-room-check`). **The
way out of a call stays open to a copy that has become too old:** the screen after "End
call now", the report form and its sending, and "Block" all still answer it (they are
marked so in the code). This part adds the walk of both: the "Please update" screen, and
that way out with the oldest version raised in the middle of a call (step 22). The rule
and check that start to matter with the first store copy are in section 2.

**The record (step 6).** `docs/module-record.md` holds parts 01 to 09 and the plan of 17b.
Parts 09a to 18 wrote "As built" into their own plans and nothing into the record. So the
record gets one section for the whole build that points to each part, not a second telling.

**"Where the app is not the website", as it is today.** Changed since the plan was written:

- *Now in the app:* a bank dispute's page for a dispute over a call or over a membership's
  month (a host reads both in every position of the membership switch; only the
  notification about a membership's dispute needs the switch "on"); money owed back for a
  call, with "I think this is wrong"; cancelling a new membership within 14 days; messages
  between two people; "Other" minutes for more time.
- *Still on the website and in email only:* messages "From Connect" (the phone says only
  "Connect has written to you."); the yearly statement (the app says where it is);
  everything about a contribution or a tip; the admin pages.
- *New on the list:* proving a TikTok or Instagram account by signing in, and a host's
  photo taken from TikTok. The app says "done on Connect's website for now". The server's
  half is built (part 14b); the rest needs Connect's real address and the apps' real
  identities. Also: the legal documents open on the website, not inside the app. The one
  exception is the Identity Check Notice, whose text is shown inside the app, above the
  button of the ID check.
- *Not built yet:* "available now" on a locked phone (part 11's second step). It is built
  once real notifications can be sent; switching notifications on does not bring it by
  itself.
- *Unchanged:* no Google sign-in; no sharing of the phone's own screen; notifications built
  but not switched on; Apple Pay and Google Pay wait for a decision.

**"Left for this part by the parts before it", each checked today.**

1. *Text size changed while the app is open (part 02).* **Open.** Looked at in a
   store-style build, walk step 26.
2. *The grey veil with a keyboard plugged in (part 02).* **Decided here: left as it is.**
   It is Android's own mark for "the keyboard is here", and it helps someone who uses one.
3. *The secure store on Android does not report a failed write (part 03).* **Open, and
   small.** Nothing in the code works around it. On the day: look whether the library's
   makers have a newer version that reports it. If so, it is taken, and only after it was
   seen to report a failed write on the test phone. If not, it is left and written into
   the app's README as a known limit. The library is not mended by hand (decision 9).
4. *"An answer may only grow" (part 06).* **Open.** Not in the README, and no check holds
   it across all answers (part 17b's script does it for four answers). Built in section 2.
5. *The link back from a bank's approval on the iPhone, and Stripe's ID page on both
   phones (part 06).* **Half done.** The code is there (`useCardReturns`), and Stripe's
   card sheet took a card on the iPhone (part 13). Not yet seen: a card that needs the
   bank's approval on the iPhone (walk step 5), and the inside of Stripe's ID page. On
   Android the test phone's browser stops at Google's first-use screen. The builder
   presses it and says so afterwards (decision 7), so Stripe's pages are walked on Android
   too.
6. *The Identity Check Notice and the "business or private person" line (part 06).* **Half
   done.** The notice was walked on Android. Pressing "I agree, continue to Stripe" and the
   host's line were not: walk steps 3 and 15.
7. *Plan 51's screens on a phone.* **Done** by part 09a, as the customer. As the host:
   walk step 9.
8. *The legal documents in the app (part 18, decision 5).* **Still with the lawyer.** The
   app leads to legal text in four places today, not three: the last step of signing up,
   the ID check, the report form, and the Host Agreement from Hosting. Three of them open
   the website. The ID check is different: the text of its notice is already shown inside
   the app, with a link to the website beside it. Part 17b's "Read the rules" link is not
   built. The walk takes a picture of each of the four, so the lawyer can be shown them.
   Checking them against the lawyer's answer happens when there is an answer. Nothing goes
   to a store before.

**Carried here by the parts built since:**

9. *Proving a social account by signing in, and the TikTok photo (part 14b).* Built when
   the real address and the store identities exist, and shown to Astra again. Not in this
   part's build.
10. *The connection check said "weak" about half the time on the test phone (part 09c).*
    Its network stumbles. Whether real phones do the same is on the two-phone list.
11. *Real notifications (part 12).* Three things are switched on together when the accounts
    exist; `mobile/README.md` names them. **"Available now" on a locked phone (part 11's
    second step) does not come with them: it is not built.** It is built after the keys
    exist, as a small part of its own with its plan and Astra's check.
12. *A new request while the app is open (part 11).* Part 11 left it with a vibration only.
    Since part 12 the phone also plays one plain sound, if it allows notifications
    (`mobile/src/lib/now.tsx`). **Done;** heard on the walk, step 8.
13. *The app's lasting identity, its icon and its opening picture.* Still the stand-ins
    (`app.connect.mobile`, the template's pictures). On the founder's list.
14. *Each part's "The builder's choices (small, unconfirmed)".* Gathered into one list in
    the record, so the founder can read them in one place.

### 2. The build, file by file

Only what this part itself adds or changes.

**`src/lib/app-door/addresses.ts` (new), with `addresses.test.ts`.** A plain list of
everything the app can ask, counted as **operations, not files**: 77 today, in 69 files
(the report address, for one, is two: its form is read and its report is sent). Each line
says: the address and the way it is asked; whether it **reads** or **changes** something,
whatever the way it is asked (a touched notification asks where it leads with a "send",
and only reads); and, for one that reads, which of the app's own readers takes its answer.
One read answers with a picture, not with fields (a photo), and is marked so. The test
reads the folder `src/app/api/app`, each file with the ways it can be asked, and fails
when an operation is there that the list does not have, or the other way round. It runs
on GitHub with the other unit tests. So nothing can be added to the app's addresses
without a line in the sweep.

**`scripts/app-sweep-check.ts` (new).** In the style of the other `app-…-check` scripts: it
makes its own people, removes them at the end, puts the founder's switches back, and runs
only against a database whose name ends in `_check`. It needs the Stripe test key: Ben's
two payments are real test payments. The always-on helper is stopped while it runs.

- *The people, made before anything is read.* Maya is a host. Ben is her customer: one
  paid call with her, and a conversation in which he wrote, among other things, "Thanks
  for the tip about the lighting." Maya has also had one call as a customer, with another
  host, so the customer's screens are hers too. Fay follows Maya and has asked for emails
  about her. Each of the three has a phone (`phone-probe`). Maya's project exists already,
  empty. Whatever a screen needs to have something on it (a membership, a take-back and a
  bank dispute about a call, a photo, a notification that can be touched) is written the
  way that part's own script writes it.
- *The first reading.* Every operation the list marks as a read is asked as Maya, as Ben
  and as Fay, and every answer is kept. **Each read must be answered for real by at least
  one of the three:** a full answer, which the app's own reader for it takes. A refusal
  does not count for that. So "not found" three times can never stand in for Maya's real
  screen. The refusals the other two get are kept as well, and compared like the rest.
  The photo is checked as a picture (its kind, and that its bytes are the same later).
- *The hidden things happen, and are seen to have happened.* Maya writes a diary post, and
  the helper's own round announces it to Fay, with follower emails switched on for the run
  (`announcePosts`): **the email to Fay is there.** Ben starts a monthly contribution and
  gives a tip through the website's own steps, pays each with one of Stripe's test cards,
  and the website's own step that looks at a payment finds it paid (as `tip-check` does;
  no paid row is written by hand): **both payments say "paid", and the emails that step
  writes are there.** Only then is silence looked for: none of the three phones has a new
  row written for it.
- *The second reading, compared with the first.* The same operations, the same three
  people. **Every answer must be what it was, field for field:** the same fields, the same
  numbers and counts (an unread count that went from 1 to 2 fails), the same links, the
  same refusals. Three kinds of difference are allowed, and each is named in the script:
  1. Maya's earnings: her totals may grow by exactly Ben's two amounts, and the words that
     come with them may be "other earnings" and nothing else. No project's name, no
     giver, none of the words "project", "contribut", "diary", "tip".
  2. A number the server makes afresh at every reading (the one that comes with the
     "Collect earnings" button). It is checked by its shape, not compared.
  3. Moments that move by themselves (a countdown).
  **What people wrote themselves is theirs:** Ben's sentence with the word "tip" in it is
  in both readings, unchanged, and no word test is run over it.
- *The one allowed word.* The opening answer has a yes-or-no called `tips` among the
  switches. That exact field, with a yes or a no in it, is allowed; the app's reader of
  today requires it (decision 2).
- *The readers.* The folder the app's readers are loaded from is one named value at the
  top of the script (see the README below).
- *The website's tip switch.* With the apps' tip switch off, the website's own is turned
  off and on. A third reading equals the second, by the same comparison.
- *Operations that change something are not sent by the sweep.* Each is played by its own
  part's script. The list names every one all the same, so the test stays whole
  (decision 1).
- *At its end it prints the scripts that prove the cases it does not play itself* (the
  list in section 1), each with the exact words to run it with, `--payouts` included.

**`mobile/README.md`.**

- A new section, "An answer may only grow". Until a copy of the app is in a store, the app
  and the server change together. From the first store copy on: a part of an answer that
  an older copy reads must stay, and a new part must be one an older copy can do without;
  or the oldest version allowed is raised in the same step. **On the day the first store
  build is made,** the app's readers are copied as they are into a folder of their own
  (`mobile/oldest-copy/`): all of them, the ones for the answers to presses too. The
  sweep's named value is pointed there, and so are the part scripts that hand a press's
  answer to a reader (today `app-conversations-check`). From then on every answer the
  oldest copy depends on is read with that copy's readers. When the oldest version allowed
  is raised, the folder is replaced. Whatever the oldest version is, a copy that is too
  old must still get out of a call: the screen after "End call now", the report and
  "Block" stay answered.
- The section "The iPhone" is out of date (it says this Mac cannot build it). Put right:
  how the iPhone app is built and opened in the simulator today.
- If point 3 above is left: one line under a heading "Known limits".

**`README.md`.** The list of check scripts names no `app-…-check` script today. One short
paragraph is added: the scripts for the app's addresses, that they need a `_check`
database, and when `app-sweep-check` is run: after any change to the app's addresses
(`src/app/api/app`, `src/lib/app-door`), and also after any change to what makes payments
or writes notifications and emails (`src/lib/payments`, `src/lib/contributions`,
`src/lib/notifications`, `src/lib/follows`), since that is where something about a
project or a tip could start to reach a phone.

**`docs/module-record.md`.** One section, "The phone apps, parts 09a to 20: the whole
build": what was decided (the rule for the apps, the switches, what stays on the website);
what was built, as one line for each part with its pull request and a pointer to its "As
built"; what Astra and CodeRabbit found, in a few lines for each part; what could not be
tried; the list "Where the app is not the website" as it is in section 1; and the builders'
small unconfirmed choices in one list.

**`plans/45-phone-apps-the-build.md`.** Two lines put right: the iPhone app is built; and
"What only the founder can do" points to the list in this plan.

**This plan.** "As built" and "On the phones" are added at the end, with what the walk
found, and with the result of the sweep and of each script it names, on the final code.

**Small fixes found on the walk.** A wording that differs between two screens, a dead end,
a button that does nothing while it waits, an error nobody can act on: each is fixed in
this part and named in "As built". A fix that would change a rule is not made here. It is
written down for the founder.

**Not changed:** GitHub's checks file. The new unit test runs in the job that is there.
The sweep itself needs a database and the running website, like every check script, so it
is run by hand with them and not on GitHub. GitHub checks the list of operations only
(decision 3).

### 3. The walk

**How.** The website runs on this Mac against a checking database, open in a browser. The
Android test phone is one person; the iPhone simulator or the browser is the other. Every
step gets a picture. Pictures stay outside the repository (it is public). A step counts as
done when its picture is there **and** the named proof holds: a row in the database, or a
check script that is green on that day's code.

**For steps 18 and 19** the test accounts have no take-back and no bank dispute of their
own. `scripts/walk-fixtures.ts` writes them for the test host and the test customer on the
checking database, and takes exactly those away again with `--remove`.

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
   Stripe's page, on both phones (on Android the builder first presses Google's first-use
   screen in the test phone's browser, and reports it).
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
   the website; then the other way round. One request is left to run out. A request that
   arrives while the app is open is heard, once. *Proof:* the request ended at its
   deadline and the switch went off; `app-now-check`.
9. "End call now": as the customer three times, once for each choice (Report, Block,
   Neither), and as the host three times, once for each choice. Each time a picture of
   the other person's screen.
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
14. With the switch "on": Ben is a member of Maya's. His account is paused on the admin
    page. His membership is paused with it, his coming member's call is cancelled at no
    charge, and the unused time of the month is paid back. Maya then raises her price. The
    pause is lifted. Nothing starts by itself: Ben opens his membership and presses
    "Resume". A new month begins, with the minutes he had before, at the lower of his old
    price and Maya's price of that day, so here at his old one. *Proof:* the membership's
    row before the pause, while paused, and after "Resume"; the new month's minutes and
    price; the pay-back's row.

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
18. Money owed back, in the two states a host can meet today.
    - *Waiting.* The founder refunds a collected call on the admin page. The Host Agreement
      is still a draft, so this take-back is only written down: it says "waiting", a
      person at Connect settles it, and **there is no "I think this is wrong" button.**
      The walk shows exactly that: the list, the amount's screen, no button. *Proof:* the
      take-back's row says "waiting".
    - *Told.* A take-back in the state "told", which today only a lost bank dispute gives
      (written for the walk the way `app-owed-check` writes one, or taken from step 19's
      dispute if that one ends lost in time). Here the host presses "I think this is
      wrong". *Proof:* that row says "objected"; the row for her phone says "Connect has
      written to you."; `app-owed-check`.
19. A bank dispute: a paid call made with Stripe's test card that opens a dispute. The line
    on the host's home screen, the dispute's screen, her choice. Then the customer tries to
    book again and is refused. And a dispute over a membership's month, opened on the
    host's phone with the membership switch "off": she still reads it. *Proof:* the
    dispute's row with her choice; the refusal's words; `app-disputes-check`,
    `app-booking-check`.

**Sitting 5: the account, a pause, the switches, an old app, deleting.**

20. The Account screen from top to bottom. The password is changed on Android while the
    iPhone is signed in as the same person: the iPhone is signed out. *Proof:* the
    sign-ins' rows.
21. A paused account: the founder pauses it on the website. The notice, what is refused,
    and what still works. The pause is lifted. *Proof:* pictures; `app-home-check`.
22. The switches, one by one, with the app open, each turned on the admin page: "available
    now" off; messages off; tips on and off (nothing changes); the website's own stops for
    requests and for joining calls; the oldest version raised ("Please update", and nothing
    else). Each time the thing is gone from the app and a press is refused. Then the
    oldest version is raised **while a call is under way** on the phone: "End call now"
    still works, the screen after it still opens, and from there "Report" and "Block"
    still go through. Everything is put back. *Proof:* pictures; the report's and the
    block's rows; the switches' row as it was found.
23. **Waits for parts 19 to 19c.** Deleting an account, with its switch on in the checking
    database only.
    - *The request.* The link on the Account screen and on the "18 and terms" step, with
      the switch on and off. The screen for a customer with a call and a membership, and
      for a host with earnings; a wrong password; the deletion; signing in refused. The
      website's page `/account/delete`, signed out and signed in.
    - *The wipe, with nothing open.* Ben's date is moved 30 days back in the checking
      database and the helper's round is run. The other person sees "A deleted account",
      and the last email is written.
    - *The wipe, with something open.* Maya deleted her account with money that could not
      be sent. On day 30 the round removes the rest, her name and email address stay, and
      **no last email is written yet.** When the case is closed, the next round finishes
      and the email is written, once.
    *Proof:* `app-delete-check`; each account's row after each round; the emails.

**Sitting 6: how every screen looks, and a store-style build.**

24. Every screen (one line for each file under `mobile/src/app`, about 45): in light and
    in dark, with the largest text, and read aloud by Android's screen reader. On the
    iPhone simulator: light, dark and the largest text; the Mac's own tool reads each
    screen's labels, and what it read is written down for each screen. The iPhone's real
    screen reader needs a real iPhone: written down as still owed, on the two-phone list
    (decision 6).
25. The refused and the out-of-date states, a picture of each: a refused card, a request
    that ran out, "this changed, please read again", no connection, a paused account, a
    blocked pair.
26. Store-style builds on Android. Two of them, because one cannot show both things.
    - *The trial build of `mobile/README.md`.* It is made **with** the test screens in
      (that is how it may talk to this Mac's plain address), so it proves nothing about
      their absence. It is used for what needs the server: the text size changed while the
      app is open (point 1 above).
    - *A fresh build with nothing set,* as one for a store is made. It cannot reach this
      Mac, and does not need to. In it: the three links to the test screens lead to the
      front page; the phone is not asked about "nearby devices"; and the built file's own
      list of permissions is read and has none for it. The buttons to the test screens sit
      behind a sign-in, which this build cannot reach here. They hang on the same one
      value as the links (`TEST_SCREENS`), which is read in the code; they are seen gone
      on a phone once the server has a real address (the founder's list, point 4).
27. The four places that lead to legal text, a picture of each, for the lawyer.

**After the walk:** the sweep, every `app-…-check` script and the website's own check
scripts are run once more on the final code, before the pull request, `tip-check` and
`payments-check` with `--payouts`. Each result is written into "As built".

**After parts 19 to 19c are merged:** step 23; the Account screen and the "18 and terms"
step once more; the deletion switch in step 22; and the sweep once more, with part 19's
two operations in its list.

### 4. The list for the founder, brought up to date

*(This is the list as it stood before parts 19 to 19c were merged. The list as it stands with
every part merged is the last section of this plan, and replaces this one.)*

In the order each point unblocks things. *Who* says who can do it.

**Done since the plan was written:** the Mac's upgrade and Xcode (the plan's point 3). The
iPhone app builds and runs in the simulator.

1. **The lawyer.** *Who: the founder, with a lawyer. Slow; start now.* Everything is in
   `docs/for-the-lawyer.md`. These answers hold a store back:
   - *Legal text in the apps:* how an accepted document may be shown or linked when the app
     must show nothing about projects and tips. Is a link that opens the website enough?
     That is what the app does today in three places, the Host Agreement among them. In a
     fourth, the ID check, the notice's own text is already readable inside the app.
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
   - *Smaller:* Stripe's own line under the card; whether the law (not only Apple) asks
     for a filter on messages; the building block with its own licence.
2. **Which Apple and Google accounts the apps belong to.** *Who: the founder.* A company
   account or a personal one. A new personal Google Play account must first run a closed
   test with at least 12 testers for 14 days in a row. A company account does not wait.
3. **Decisions that cost nothing.** *Who: the founder.*
   - The position of the memberships switch for the apps before the first review. It is
     born "off", which is the position with nothing to dispute.
   - The app's name, icon and opening picture. Today they are stand-ins.
   - A real support address, and who reads reports and how fast (the stores ask).
   - **Messages and Apple's review, an open point.** Apple asks an app in which people
     write to each other for "a method for filtering objectionable material from being
     posted". Connect has reporting, blocking, limits and the founder's look at reported
     messages, and no filter on what is written. A reviewer may refuse the app for it.
     The founder's choice: send it in as it is and say so in the notes, switch messages
     off for the apps for the first review (the switch exists), or have a filter built
     first, as a piece of work of its own. *The founder chose the filter on 30 November
     2026: a word filter, built (`plans/60-message-word-filter.md`, which also has the text
     for the review notes).*
   - The small choices the builders made alone, gathered in the record: read them once.
   - Two small proposals left open: showing the last day of the 14 days in the reader's own
     time (part 13c), and a member's call after the host ended the membership (part 09a).
   - **Before the "Delete my account" switch is turned on,** besides the lawyer's answers:
     the builder goes once through the older emails that told the founder "this one must
     be paid by hand" and writes each into the list "Owed by hand"; the founder then marks
     the ones already paid. An open line on that list holds that person's wipe.
4. **A real address for the server,** with the helper and the outside companies' messages
   reaching it. A test address is enough to begin. *Who: the founder buys it; the builder
   sets it up.* It unblocks: real phones reaching the server; a store-style build that can
   sign in; the link that only the real app can open; and with that, proving a TikTok or
   Instagram account from the app (built then, and shown to Astra again).
5. **The accounts that cost money or need the founder's own sign-in.** *Who: the founder;
   nothing is signed up without a yes.* A Google account for Android notifications (free);
   an account at the service that passes notifications on (free); Apple's developer
   membership (about $99 a year); a Google Play developer account (about $25, once). *Then
   the builder:* the apps get their real names and signatures; notifications are switched
   on (three things together); TikTok and Meta are each asked to approve the real app;
   Apple Pay and Google Pay can be decided on. **And one thing is still to be built
   then:** "available now" on a locked phone. Switching notifications on does not bring
   it; it is a small part of its own, with its plan and Astra's check.
6. **Two real phones, one of each kind if possible.** *Who: the founder and one other
   person, with the builder's list.* Everything no test phone can show: real cameras and
   microphones; headphones; a phone call coming in during a call; a weak connection; a
   locked phone during a call; a notification that really arrives, with its sound; coming
   back from a bank's approval after the app was closed; whether the connection check says
   "weak" too often on real Wi-Fi and on a mobile network; that a picture of the call
   screen is black on an iPhone; the iPhone's screen reader; the home screen's bottom edge
   on an iPhone.
7. **The store listings.** *Who: the founder, from the builder's drafts.* Name, pictures,
   description. The privacy forms (messages count as collected: "Emails or Text Messages"
   at Apple, "Other in-app messages" at Google). The page for deleting an account
   (`/account/delete`, once parts 19 to 19c are merged and the switch is on). A way to
   reach support. The age rating (people write to each other: yes). The notes for the
   reviewers: live, one-to-one, never recorded; what each switch can turn on; memberships
   as prepaid talk time; messages are free and a call is what is paid for; how messages
   are kept safe (report, block, limits, who reads reports and how fast). A working test
   account for a customer and for an approved host, on a server that is up.
8. **Send them in.** *Who: the builder makes the builds; the founder presses.* On that day
   the app's readers are frozen (section 2), and "an answer may only grow" begins.

**Waiting on the outside, and stopping nothing:** the US Supreme Court's hearing of the
Apple case in January 2027 (a link from the app to a project's page waits for it; the
founder said "wait"); a store's yes before tips are switched on in the apps.

### 5. Decisions (the questions put to the checker, as Astra answered them)

1. **The sweep does not play again what the parts' scripts already prove, and sends
   nothing that changes anything.** Those scripts are reused. A case of theirs counts only
   when it really ran: the guard is green when the sweep and each named script are green
   on the same code, `tip-check` and `payments-check` with `--payouts`.
2. **The one allowed word stays, exactly:** the yes-or-no `tips` among the switches of the
   opening answer. The app's reader of today requires it, so the server does not leave it
   out.
3. **The sweep is run by hand; that is enough.** Its result is written down ("As built"),
   and it is run again after changes to the app's addresses and to what makes payments,
   notifications and emails. GitHub checks the list of operations only.
4. **Step 5 is a check of the update gate, and that is enough before a store.** No older
   copy is built. The way out of a call (the screen after "End call now", Report, Block)
   stays open to a copy that is too old, and is walked. On the day of the first store
   build all readers are frozen, those for the answers to presses too.
5. **The walk starts now,** steps 20 to 22 included. After parts 19 to 19c are merged:
   step 23, the Account screen, the "18 and terms" step, the deletion switch, and the
   sweep once more.
6. **The iPhone's screen reader:** the Mac's own tool reads the labels in the simulator
   now, and what it read is written down. The real screen reader on a real iPhone is
   written down as still owed.
7. **Google's first-use screen in the test phone's browser is pressed by the builder,**
   and reported afterwards. *(Astra's answer was to leave it to the founder. The founder
   has said that routine agreement boxes of this kind are pressed by the builder and told
   afterwards, so the walk does not wait.)* No setting that skips the screen is used.
8. **The record is one section** that points to each part's "As built".
9. **The secure store's silent failure:** the makers' fix is taken if there is one and it
   is seen to work on the test phone. Otherwise the limit is written into the README.
   The library is not mended by hand.

### Astra's check of this section (30 November 2026): "ready with changes", worked in

Astra's worry in one sentence: a green check that never did the thing it says it proves.
Each point is taken with the smallest change that makes the step prove what it says.

1. *A search for words is not enough.* If Ben tips Maya and her unread count goes from 1
   to 2, no word gives it away; and if Ben writes "thanks for the tip", a word search
   fails for nothing. The sweep now reads everything before and after the hidden things
   happen and compares field for field, with three named differences allowed, and leaves
   people's own words alone (section 2).
2. *Operations, not files; and a read must really be answered.* The list counts 77
   operations in 69 files, says for each whether it reads or changes, and every read
   needs a full answer for at least one of the three people. The photo is checked as a
   picture (section 2).
3. *First prove it happened, then look for silence.* The diary post is really announced to
   Fay, and Ben's two payments are real test payments found paid by the website's own
   step, before any phone is looked at (section 2).
4. *Two money steps were wrong.* After a pause is lifted Ben must press "Resume", with
   memberships on, and gets his old minutes at the lower of the two prices (step 14). A
   refund of a collected call leaves a take-back "waiting", with no objection button; the
   objection is walked on one that is "told" (step 18).
5. *The deletion plan had moved on.* Day 30 starts the wipe; what an open case needs
   stays until it closes; the last email waits for the end (section 1 and step 23). The
   older "pay by hand" emails are carried into the list before the switch is turned on
   (the founder's list, point 3).
6. *The release proof.* The README's trial build has the test screens in on purpose, so
   their absence is looked at in a fresh build with nothing set (step 26). Said to the
   founder as it is: "available now" on a locked phone is still to be built; the ID
   check's notice is already inside the app; a filter on messages is an open point for
   Apple's review (section 1 and the founder's list).
7. *Smaller, all taken:* Maya also has a call as a customer in the sweep; "End call now"
   is walked with all three choices as the host too (step 9); a new request does sound
   while the app is open (point 12 of the leftovers); a host reads a dispute over a
   membership's month in every position of the switch (section 1 and step 19).

**Not taken as Astra wrote it:** only answer 7, for the reason given in decision 7.

## As built: the code (30 November 2026)

What section 2 names is built, except the walk and what waits for parts 19b and 19c.

**The runs so far (by the reviewer, against the test website and Stripe's test mode):**

- `app-sweep-check`: its first run passed, **72 checks**, none failed. No example had to be
  corrected.
- `tip-check --payouts`: passed, **151 checks**.

Both runs were made before Astra's look at the code. That look changed both scripts (the
section at the end says how); the changed scripts are type-checked and **have not been run
again yet**. The sweep's count of checks changes with them, and `tip-check --payouts` gains
two. The next run's numbers are written here when it is made.

**Not walked on a phone yet:** the screens of part 16b (money owed back) and part 16c (a bank
dispute) have never been opened on a phone; they were checked only through the app's
addresses. Part 16 was not looked at on the iPhone, and part 17b not either. The walk of
section 3 is still to do, and "On the phones" is written after it. *(Later the same day both
were walked on the Android test phone: see "As walked" at the end. The rest of the walk, the
iPhone included, is in "As walked, the rest".)*

**The files.**

- `src/lib/app-door/addresses.ts` (new): the list of the 77 operations, 39 that read and 38
  that change something. `addresses.test.ts` (new) holds it against the folder, both ways
  round, and checks that every reader and every named script exists. It runs on GitHub.
- `scripts/app-sweep-check.ts` (new): the sweep, as section 2 describes it.
- `mobile/README.md`: "An answer may only grow"; "The iPhone", put right; "Known limits".
- `README.md`: the app's check scripts, and when the sweep is run.
- `docs/module-record.md`: one section for parts 09a to 20.
- `plans/45-phone-apps-the-build.md`: two notes (the iPhone app is built; where the founder's
  list is kept).

**Where the code differs from section 2, and why.**

1. *The phones are registered through the app's own address,* inside each person's own
   sign-in, not with `phone-probe`. One read, "a touched notification", only answers the
   phone of the sign-in that asks, and a probe's phone belongs to a made-up sign-in.
2. *A second reading with nothing in between.* Everything is read twice before anything
   happens, and the two readings must be the same. Only the places the script names, each
   one exact field of one read, may differ by themselves: the server's clock, the lists of
   open times, and four numbers the server makes afresh. *(The first version left out
   whatever differed between those two readings, and every field called `times`. Astra's
   look at the code put that right; see the end.)*
3. *The frozen readers go to `mobile/src/oldest-copy/`,* not `mobile/oldest-copy/`. A few
   readers find shared files of the server by a path that counts folders upwards, so the
   copy must sit at the same depth as `mobile/src/lib/`.
4. *The secure store (leftover 3).* Looked at on 30 November: 58.0.3, the version in use,
   is the newest its makers have published. So there is no fix to take, and the limit is
   written into `mobile/README.md` under "Known limits".
5. *The website's tip switch is turned off and then on again,* and everything is read after
   each turn: two readings, both equal to the second.

**The working examples held.** Each read needs a working example, and the examples were
written from the other parts' scripts without a database to try them on. On the first run
every one of them was answered for real.

**Checked:** `npx next typegen`, `npx tsc --noEmit`, `npx eslint` on the new files, and
`npx vitest run` (100 files, 1,492 tests) all pass; in `mobile/`: `npx tsc --noEmit`,
`npx expo lint` and `npm test` (327 tests) pass.

**Not built, on purpose:** the lines that wait for parts 19 to 19c (their two operations in
the list, their switch, their paragraph in the record). Nothing on the server and nothing in
the app was changed.

**Added after part 19 was merged (pull request 154).** What waited for part 19 is in:

- *The list* has part 19's two operations at `account/delete`: the screen before deleting (a
  read, with the app's reader `isDeleteAccount`) and the press (a change, played by
  `app-delete-check`). It now holds 79 operations, 40 that read and 39 that change something.
- *The sweep* turns the switch "Delete my account" on for its run, since it is born off and
  the screen is refused while it is off, and reads that screen like every other. One more
  difference is allowed and named: on Maya's screen before deleting, the sentence about her
  uncollected earnings (and the way to her earnings that comes with it) may change, by exactly
  Ben's two amounts. Everything else on that screen must stay as it was, for all three people.
- *The record* has part 19's paragraph.

*(Since merged: pull requests 155 and 157. Their paragraphs are in the record, and nothing of
the walk waits for a part any more; see the end of "As walked".)* When this was written, parts
19b and 19c were not on `main`: their paragraph in the record, and step 23 of the walk, still
waited. Their plans on `main` name no new address for the app; if one is added
after all, the test on GitHub fails until the list has it.

## Astra's look at the code (30 November 2026): "ready with changes", worked in

Astra's finding in one sentence: the two runs passed, but the sweep could still pass with a
leak. Every point is taken, each with the smallest change. Nothing on the server and nothing
in the app was changed. **The changed scripts have not been run again yet.**

1. *The first reading was taken after Maya's project existed.* A project that by itself added
   a link, changed a count or wrote a notification would have been in the first reading
   already, and so gone unseen. Maya now has no project until after the first reading. The
   order of the hidden things is: Ben's tip; Maya starts her project and suggests an amount;
   Ben's monthly contribution; the diary post. (This replaces "Maya's project exists
   already, empty" in section 2.)
2. *Too much was left out of the comparison.* Every field called `times` was skipped, the
   home screen's count of waiting requests among them, and so was almost anything that
   differed between two readings with nothing in between. Now only exact fields are left
   out, each named with its read: the server's clock on seven reads, the open times on a
   host's page and on a membership's invitation, and four numbers made afresh (the collect
   button's, a membership's two, a member's booking, a refund form's). Two readings with
   nothing in between must be the same but for those. If the server has another field that
   moves by itself, the next run fails and names it, and it is added by name.
3. *Maya's earnings were checked too loosely.* An "Other earnings" line that also named Ben,
   or money that moved from "not ready yet" to "ready", passed as long as the sum was right.
   Now, on her earnings screen: only what is not ready yet may change; what is ready must be
   word for word what it was; the new total must read exactly "Not ready yet: $…"; and
   there must be exactly one new line, exactly "Other earnings, $…: not ready yet", that
   opens nothing. On the screen before deleting: the sentence must be the website's own
   sentence, with the same ready amount and the new not-ready amount, each by itself.
4. *A picture could count for a screen.* Any picture counted as a real answer, whatever was
   asked. Now a picture counts only for the one read the list marks as a picture; every
   other read needs fields that its own named reader takes.
5. *The address test could miss a route.* It read only files called `route.ts` and only
   `export function`. Now it reads every kind of route file (`route.js` and the others) and
   `export const GET` too, and it **fails** on any export it cannot read for certain (a list
   in braces, a star, a default, an unknown name). A way of asking can no longer be missed
   in silence. It has a small test of its own for each of those forms.
6. *"A collection of nothing but a tip writes no notification" was not really proven.* The
   check in `tip-check` asked the rule directly; it would still pass if the sender stopped
   asking that rule. `tip-check --payouts` now plays it through the helper's own two
   rounds: a host whose only earnings are one tip has not collected for 12 months, Connect
   collects for her, she is told by message, and no row is written for her phone. Two new
   checks, and one more line in that script's clean-up.
7. *The records.* The real numbers are written in (72 and 151, above). The build plan no
   longer says that every part since the iPhone build was looked at on both phones; parts
   16b and 16c were on neither.
8. *Smaller:* at its end the sweep now prints each companion script as a line that can be
   run as it stands, with `--payouts` where its cases need it.

### As walked (30 November 2026)

By the reviewer, on the Android test phone, against the test website on that day's `main`.
Steps 18 and 19 were walked signed in as Hana, the test host, with what
`scripts/walk-fixtures.ts` wrote into the checking database; its `--remove` took all of it
away again afterwards. Pictures are kept outside the repository.

**Walked, and as planned.**

- **Step 23, the part that is part 19** (earlier the same day, with the deletion switch on
  in the checking database only).
  - The link "Delete my account" is on the Account screen and on the "18 and terms" step.
    Its label now comes from the server, and it showed for Cory with the switch on.
  - The screen's sentences were read.
  - A wrong password was refused: "That password is not right. Nothing was deleted." The
    database confirmed that nothing had changed.
  - The right password deleted the account: `deleted_by_owner_at` and `closed_at` are set.
  - The front screen then said: "Your account is deleted. We have sent you an email that
    says so." Signing in again was refused.
  - The wipe itself (part 19c) was not walked: it runs 29 days later. `app-delete-check`
    proves it.
- **Step 19, a bank dispute.**
  - The line at the top of Hana's home screen, "A bank dispute waits for your answer until
    …", opened the dispute's screen.
  - "Fight it" asked her to confirm, with "Not now" beside it. After she confirmed: "Saved.
    Connect sends the bank its record of this payment." and "You chose: fight it." The
    dispute's row says: choice "fight", chosen as host.
  - The dispute over a membership's month opened and could be read in full with the apps'
    memberships switch off.
  - The line on the home screen then named the second dispute.
- **Step 18, money owed back.**
  - The take-back that is "waiting" shows the amount and says that a person at Connect will
    write. It has no "I think this is wrong" button.
  - The take-back she was "told" of has the box and the button. With a reason typed, the
    press answered: "We have your objection. Nothing is taken until a person at Connect has
    answered you." The row says "objected", with her words.
  - No row was written for her phone here. The fixture writes the take-back as already
    told, and so skips the step that writes that row. `app-owed-check` proves that row.

**Found on the walk, for the founder.**

- On the dispute's screen the call's time is in the account's time zone ("2:15 AM EST", a
  sentence from the server), while "Opened" and "Choose by" are in the phone's own zone
  ("PST"). Two ways of showing time on one screen.

**Not walked that day:** the rest was walked later the same day. See "As walked, the rest"
below, which also says what is still owed.

**Since parts 19b and 19c were merged (pull requests 155 and 157).** Every part of plan 45 is
on `main` now, so no step of the walk waits for a part any more. What waited, and where it
stands:

- *Step 23, the request and the lock:* walked (above).
- *The Account screen and the "18 and terms" step once more:* walked with step 23.
- *Step 23, the two wipes* (one person with nothing open, one with something open): **can be
  walked now,** with the dates moved in the checking database and the helper's round run.
  `app-delete-check` proves both (230 checks passed, with payouts and real test money at
  Stripe).
- *Step 22, the switches one by one, with "Delete my account" among them:* can be walked
  now. With step 23 only the deletion switch was seen, switched on.
- *The sweep once more:* run on the merged code, 72 checks passed.

Both were walked later the same day. What is still to do is at the end of the next section.

### As walked, the rest (30 November 2026)

By the walker, later the same day, in three parts: the Android test phone, then the iPhone
simulator, then on both phones the steps not reached before.

**How.**

- The Android test phone was steered with adb. The iPhone simulator (iPhone 18 Pro, iOS
  27.2) was steered with idb, which was installed for this. The other person was on the
  test website, in a hidden browser on the Mac. Everything ran against the test website on
  that day's `main` and the checking database.
- Ten people were made for the walk and removed at the end with everything that hung on
  them. Hana and Cory, the test host and the test customer, were used too.
- The switches were turned in the checking database's own row, not on the admin page. A
  pause, its lifting and a host's approval were done with the admin page's own functions,
  because clicking the admin page needs the founder's second sign-in step.
- The helper was off. Where a step needs it, its own function was run once by hand, for the
  walk's people only. **The video service's messages cannot reach this Mac,** so no call
  here has a count of time.
- Everything was put back and checked at the end of each part: the switches' row as found,
  no walk person, block, report or email left, the phones as found. What could not be put
  back is in outside test areas only: test customers, cards, a few test payments and one
  finished test ID check at Stripe, and one picture from the test phone's pretend camera at
  the three photo-checking companies. The test website was restarted once.
- The pictures and the walker's full notes are kept outside the repository.

**The steps of section 3.** "iPhone" marks what was walked on the iPhone simulator; the
rest was on Android.

1. *Sign up, confirm the email, "18 and terms":* walked, **iPhone.** The account's row has
   the email confirmed and the age and terms accepted; three acceptance rows (terms,
   payment terms, community rules, version 2026-11-20). The terms link opens the website's
   page inside the app.
2. *Find a host, follow:* walked, **iPhone.** The follow's row; the website's "Hosts you
   follow" lists Hana.
3. *Ask for a paid call, save a card, the ID check:* walked, with one gap.
   - Asked and a card saved on Android and on the **iPhone**: each request's row went from
     "card" to "waiting".
   - The ID check, **iPhone**: the notice, "I agree, continue to Stripe", Stripe's own
     page, passed with Stripe's test result. The notice's acceptance row and the check's
     row ("verified") are there.
   - *The gap:* "ID confirmed" was never reached. This Mac has no ID key, so the server
     cannot read the age. The paid requests were sent with Hana's "confirmed ID only"
     setting off for that moment.
   - The "private person, not a business" line was seen before booking with a host who has
     it set (steps 8 and 16). Hana has none set, so her page shows none.
   - Google's first-use screens in the test phone's Chrome were pressed by the walker.
4. *The host accepts in the app:* walked on Android and on the **iPhone.** Each request's
   row says "accepted", with its call.
5. *Pay:* walked. The ordinary card on Android, and on the **iPhone** the card that needs
   the bank's approval: the bank's page opened inside the app and came back into it. Both
   payments' rows say "held".
6. *The connection check and the call:* walked on the **iPhone**, in part. The check said
   "We could not measure your connection on this device" (the simulator has no camera).
   Both were in the room; the chat went both ways. "Other" minutes were asked for (7) and
   refused: "Time cannot be added to this call, because the card that paid for it was not
   saved." *Not proven:* the server's count of time, and an added time's row.
7. *The page after, a refund:* walked, except the rating. The customer asked on the
   **iPhone**, the host answered "charge nothing" in the app on Android. The refund
   request's row says "answered"; the payment's row says the hold was let go. *The rating
   was never offered,* because the call's record showed no time together.
8. *"Available now", both ways:* walked (the host on Android with the customer on the
   website; the host on the website with the customer on the **iPhone**). A request that
   arrived while the app was open was heard once: the phone's audio record shows one sound
   of two seconds. A request left alone ended as "not answered in time". Both accepted
   requests' payments were "held" at once. The host stayed available when the request ran
   out; the switch went off when she accepted. *That is as designed, not a finding:* only
   a period that lives "until its time is up" ends at the first unanswered request, and
   that kind is given only to a phone the server can notify
   (`plans/45-phone-apps/11-available-now.md`). On this Mac no phone can be notified, so
   the period was "while the app is open" and stays on. The proof line of step 8 in
   section 3 ("the switch went off") was worded too broadly.
9. *"End call now":* walked, all six. As the host on Android three times: each call's row
   says the host ended it; "Report" wrote a report and a block, "Block" a block, "Neither"
   nothing. As the customer on the **iPhone** three times, the same rows. A picture of the
   other person's screen each time. The question on a paid call was read too: "The time you
   were both in the call is charged."
10. *A conversation, a reported message, a block:* walked, **iPhone** and the website. Two
    message rows; the row written for the phone ("new message", waiting); the report with
    its kept copy of both messages; the block.
11. *A report from a host's page, a block from a request, "Unblock":* walked, **iPhone.**
    The report's and the block's rows; after "Unblock" the block's row is gone.
12. *Memberships "on":* walked, except the member's call itself. The host invited from
    Contacts on Android; the customer joined with a card on the **iPhone** and booked a
    member's call at once. The membership's row is "active"; the month went from "held" to
    "running" with $20.00 taken. A second membership was cancelled within 14 days: its row
    says so, and the pay-back of $30.00 is done.
13. *"Use only" and "off":* walked, a picture of each. "Use only": a member with a paid
    month books; nobody can join; the host sees her members and cannot invite. "Off": the
    member sees the membership and "Cancel membership", and nothing else.
14. *A paused member, the price raised, "Resume":* walked, **iPhone.** Paused: the
    membership's row says "paused", the coming member's call was cancelled at no charge,
    $20.00 was paid back. After the lifting the row stayed "paused". After "Resume": active
    again, a new month at his old $10.00, not the host's new $15.00.
15. *Becoming a host from nothing:* walked on Android, with three things done for her. The
    profile's row went from "pending" to "approved"; the Host Agreement's acceptance row;
    the social account "confirmed"; the photo passed its check. *Done for her, because this
    Mac cannot:* a passed ID check was written in, the approval was the admin function, and
    the test payout account was lent to her. Stripe's payout page was opened, not finished.
16. *Hours, a kept time:* walked. The hours' row. A time kept for one person was booked and
    paid by card on the **iPhone**: the kept time's row says "booked", the payment "held". A
    second kept time was removed: "removed".
17. *Earnings:* walked on the **iPhone** only. The screen says "Other earnings, $23.78: not
    ready yet" and has no word "tip", "contribution" or "project". Collected: the
    collection's row, $12.13 sent after the $0.25 charge. "Your yearly statement is on the
    website." is there.
18. *Money owed back:* walked on Android in the earlier section. Today both screens were
    opened on the **iPhone** for their pictures.
19. *A customer with a bank dispute books again:* walked. Refused: "You cannot start
    anything new that costs money on Connect right now. Connect has written to you about
    it…". No booking row was written.
20. *The Account screen; the password change:* walked. Changed on Android with an app
    sign-in and a website sign-in beside it: four sign-in rows before, one new one after.
    Again with the **iPhone** signed in as the same person: its row was gone and it showed
    the front screen.
21. *A paused account:* walked. The notice's words; "Follow" and asking for a call refused;
    looking, the Calls list, Messages and the Account screen still work. The row's pause
    was set and emptied again; her coming call was cancelled by the pause.
22. *The switches, one by one:* walked, all of them. Requests stop, "available now",
    messages, tips (the results page reads word for word the same on and off), joining
    stop, "Delete my account", and the oldest version: "Please update" and nothing else.
    Raised in the middle of a call, "End call now", "Block" and "Report" all went through
    (the call's, the block's and the report's rows). The switches' row at the end is as
    found.
23. *The two wipes:* walked. Ben, with nothing open: one round turned him into "A deleted
    account" on the host's phone and wrote the last email, once. Maya, with a line open on
    "Owed by hand": her name and email stayed and no last email was written; after the line
    was closed the next round finished and wrote it, once. A third round changed nothing.
24. *Every screen, dark, largest text, the screen reader:* walked, with gaps. Android: 70
    pictures in dark with the largest text, and what a screen reader is given for 64
    screens. **iPhone:** light, and dark with the largest text; what the Mac's tool reads
    for 58 screens. Every pressable thing has a name on both. *Not captured:* the code
    step of signing in, a membership's two screens, and on Android a conversation; on the
    iPhone also deleting an account and the room.
25. *The refused and out-of-date states:* walked, a picture of each: a refused card, a
    request that ran out, "This host's price or cancelling rule changed while you were
    looking", no connection, a paused account, a blocked pair.
26. *Store-style builds:* **not walked.**
27. *The four places that lead to legal text:* not walked as a step. Pictures of the terms
    page, the ID notice and the Host Agreement's link were taken by the way.

**What was found, and where it went.**

*Fixed in plan 61 (`plans/61-walk-findings.md`, pull request 164):*

- The website's sign-in form could put the email and password into the address bar.
- A blocked person could still press "Follow" on the host who blocked him.
- On the asking screen every answer to "Continue to card details" landed below the screen's
  edge; the same for a kept time's refusal on the calendar screen.
- A pause, its lifting, the switches and the "Delete my account" link showed only after the
  app was reopened; a host's page did not read the account's state again.
- A host's page offered everything to a paused person and said nothing.
- The one-sentence "Try again" screens had no "Back". From outside, an iPhone had no way
  out of them.
- "Please update" had no way to the store, and stayed after the switch was put back.
- A refused "Delete my account" press and the vanishing Messages tab said nothing.
- A phone signed out by a new password did not say why.
- Wording: "come back in" and "rejoin"; "sign in" and "log in"; two state words on one
  call's row; "The booked start was just now" before the start; "Write to" offered across
  a block; "Refresh this page" in the app; "contact support" with no address; "As a host"
  said to a customer; "Find someone you follow" under the pause notice; hours in the
  24-hour clock; "America/Los_Angeles"; amounts with no thousands mark; "can ask you for
  calls" said to a customer about a host; dates with "at" on the iPhone; "accepted" said
  twice; a receipt that spoke of "the customer" to the customer.
- Largest text: tab names cut, the room's button names and the titles broken inside words,
  the home calendar unreadable, the tick and a picture's two letters spilling out.
- The title above "Back" on two screens; "Report or block A deleted account".
- The chat could send a text twice; radio buttons did not say which one is chosen.
- A call that cannot be rated said nothing; the report form for a message did not show the
  message; "Collect earnings" confirmed with a button of the same name.
- "Available now" could be switched on with a call under way, and then offered nothing.
- A kept time: nothing said "at least 32 hours" beforehand; the start button's label; two
  clocks in one section; "Remove" did not ask.
- A member whose month is only held was not told he cannot book with it in the app.

*Decided by the founder the same day, each a plan of its own:*

- Two time zones on a bank dispute's screen (the earlier section's finding): one time zone
  on a screen, plan 58 (pull request 159).
- Earnings wait for the host, with no send after 12 months: plan 59 (pull request 160).
- A word filter for messages, the open point for Apple's review: plan 60 (pull request
  161).

*Left, with plan 61's reason:*

- A page still offers the thing under the requests stop and the joining stop: the app is
  not told these two stops; new server work.
- "Add time" offered to a customer who paid by hand, and the whole card typed again to pay
  by hand or to resume: the server would have to save the card.
- Nothing is said after the hold goes through: a decision (below).
- The email link leads to the website's "One last step": needs links that open the app,
  which come with the store set-up.
- Times breaking inside "AM", text showing through the iPhone's tab bar, and "Return to
  the Connect app" doing nothing: a real iPhone.
- A person who passed at Stripe is told nothing without the ID key: this Mac's set-up; on
  the go-live list.
- The long "Not ready yet" list: a layout choice for the founder (below).
- No word to an invited person when the price is raised, and no email after a pause is
  lifted: the code writes both emails; the helper was off. To look for on the next walk.
- "Use only" tells an invited person nothing, and "Member since" shows the resume time:
  decisions (below).
- The last day of the 14 days written "2026-12-14 (UTC)": the open point of part 13c.
- The kept time's tick box says "if my request is accepted", and the legal documents say
  "log in": versioned words; in the lawyer's file.
- "Cancelling now is free" on the website after the start: the press is refused; the page
  is old until loaded again.
- "Getting started" has five steps, then six: as built.
- Why "was just now" showed early was not found; the new rule cannot say it early.
- Two "Save" buttons on the Account screen, a long button name at the left, the server's
  address in a test build, "They" in "Blocked.": not on the founder's list, not touched.
- The developer "Tools" button, the test customer's five test disputes, the iPhone's "Save
  Password?" box: left, as told.

*In the walker's notes, and in neither list of plan 61:*

- "This is not available in the app right now." does not say what "this" is.
- The pause notice lists "book, host or join calls" and leaves out following.
- A call cancelled by a pause stands under "Past calls" with a date still to come, and its
  page does not say who cancelled it.
- The dispute refusal comes only at the last press, and says "right now".
- After "Blocked.", "Neither" still says "You can still report or block … later"; after a
  report, "Report this message" is still offered.
- A screen reader is given "›", "‹", "✓" and "•" alone; on the iPhone a host's own open
  times have no day, and one-of-many choices on the hosting form are read as tick boxes.
- In dark, the loading screen after an unknown link is pure black.
- "Sign in" is switched off while empty; "Create account" answers with a sentence.
- The terms page inside the app shows the website's "Log in · Create an account" line.
- The room reads its "Time left" once.
- The chat box says "Write a message" in the app and "Enter a message..." on the website,
  where 13 buttons of the video box have no name.
- The "Unblocked." sentence appears at the top while the person is at the bottom.
- A request that ran out stays "waiting" on the customer's page until the helper's round.
- A started call has no way to cancel on the host's page.

**Still owed, and why.**

- *Needs a real iPhone:* VoiceOver; the camera and the microphone; the button "Return to
  the Connect app" after the ID check; the bottom edge under the tab bar.
- *Needs the video service to reach the server* (a real address, the founder's list): the
  count of time, a charge, a rating, added time, a member's call.
- *Needs the ID key:* a real age result, and with it "ID confirmed".
- *The founder's open decisions from plan 61:* what "Member since" shows after resuming;
  what to say to an invited person under "use only"; whether the call's page says
  something after the hold; whether the "Not ready yet" list is folded.
- *Not walked, and waiting for nobody but the walker:* step 26; step 27 as a step; steps 1
  and 2 on Android; step 17 on Android with "Other earnings"; the screens step 24 could not
  reach; the admin page clicked by hand; Stripe's ID page on Android; and plan 61's fixes
  looked at on a phone.

**After the walk.** Run on the final code (`main` at 7f02949d, 30 November 2026), against the
test website and Stripe's test mode, with no failure:

- `payments-check --payouts`: 158 checks passed.
- `tip-check --payouts`: 154 checks passed.
- `app-sweep-check`: 72 checks passed.

The other app checks were run on the branches of plans 58 to 61, just before each was merged.
Their numbers are on pull requests 159, 160, 161 and 164.

## The list for the founder, as it stands with every part merged (30 November 2026)

Every part of plan 45 is merged. This is what stands between this build and the two stores,
in the order each point unblocks things. *Who* says who can do it. It replaces the list in
section 4.

1. **The lawyer.** *Who: the founder, with a lawyer. Slow; start now.* Everything is in
   `docs/for-the-lawyer.md`. These answers hold a store back:
   - *Deleting an account: sections 4, 30 and 31.* **The "Delete my account" switch stays
     off until a lawyer has looked at these three sections, and both stores require that
     button.** They ask, among other things: whether 30 days may be promised; what must be
     erased after all, and how long each kept thing may stay; how long money that cannot be
     sent to a deleted host may be kept; whether her payout account and her email address
     may be kept while something of hers is open; whether an email to support is a fit way
     to object to a take-back; who carries a debt that begins after she has left (the
     founder chose: Connect); and whether a bank dispute that arrives after the removal may
     be answered without the customer's name.
   - *The privacy page's keeping periods.* The page proposes 30 days for the removal, 3
     years for reports, pauses and the record of actions, and 7 years for money records.
     The two long ones are proposals: neither end date is built, nothing reaches them
     before 2029, and they wait for the lawyer's numbers.
   - *Someone who comes back with the same email address.* Nothing is built: the address
     gets a new, empty account. That sheds a stop on new payments, a pause, another
     person's block, and the histories that count toward a pause. The lawyer is asked
     whether any of the four may follow a person, and how.
   - *Legal text in the apps:* how an accepted document may be shown or linked when the app
     must show nothing about projects and tips. Three places open the website today, the
     Host Agreement among them; the ID check shows its notice inside the app.
   - *What an app adds, for the privacy page and the stores' forms:* the phone's address
     for notifications, the camera and microphone, the connection check that sends the
     camera's picture, messages between people, the photo sent to checking companies.
   - *Smaller:* Stripe's own line under the card; whether the law (not only Apple) asks for
     a filter on messages; whether "cancelled at no charge" is the wording to keep when a
     customer deletes shortly before a call; the building block with its own licence.
2. **Which Apple and Google accounts the apps belong to.** *Who: the founder.* A company
   account or a personal one. A new personal Google Play account must first run a closed
   test with at least 12 testers for 14 days in a row. A company account does not wait.
3. **Decisions that cost nothing.** *Who: the founder.*
   - The position of the memberships switch for the apps before the first review. It is
     born "off", which is the position with nothing to dispute.
   - The app's name, icon and opening picture. Today they are stand-ins.
   - A real support address, and who reads reports and how fast (the stores ask).
   - Messages and Apple's review: Apple asks for a filter on what people write, and Connect
     has none. Send it in as it is and say so, switch messages off for the apps for the
     first review, or have a filter built first. *Decided on 30 November 2026: a word
     filter, built (`plans/60-message-word-filter.md`).*
   - One finding from the walk: on a bank dispute's screen the call's time is in the
     account's time zone and the two deadlines are in the phone's own. One way or two?
     *Decided on 30 November 2026: one, the account's own (`plans/58-one-time-zone-on-a-screen.md`).*
   - Four more from the rest of the walk, left open by plan 61: what "Member since" shows
     after a member resumes (today the moment of resuming); what the app says to an
     invited person while memberships are "use only" (today nothing); whether the call's
     page says something once the hold has gone through (today nothing); whether the long
     "Not ready yet" list on the earnings screen is folded.
   - The small choices the builders made alone, gathered in `docs/module-record.md`: read
     them once.
   - Two small proposals left open: showing the last day of the 14 days in the reader's own
     time (part 13c), and a member's call after the host ended the membership (part 09a).
4. **Before "Delete my account" is turned on.** *Who: the builder does the work; the founder
   closes lines and turns the switch.* After the lawyer's look (point 1):
   - The builder goes once through the older emails that told the founder "this one must be
     paid by hand" and writes each into the list "Owed by hand". The founder closes the
     ones already paid, each with a note. An open line that names a person holds that
     person's removal.
   - To know before turning it on: a tip's or a contribution's payment that Stripe took for
     the wrong amount is marked for Connect to settle by hand, and that mark holds the
     removal of the person's details. **Nothing in the app clears the mark.** Until a way
     is built, the builder clears it by hand in the database once the founder has settled
     the payment.
5. **The walk: done as far as this Mac allows.** *Who: the builder and the reviewer.* The
   rest was walked on 30 November 2026 on both phones ("As walked, the rest"), and what it
   found was fixed (plan 61) or is listed there. What is still owed waits for other points
   of this list: a real iPhone (point 8), the video service reaching the server (point 6),
   the ID key (point 7), and four decisions (point 3). Only a store-style build (step 26)
   and a few screens wait for the walker alone.
6. **A real address for the server,** with the helper and the outside companies' messages
   reaching it. A test address is enough to begin. *Who: the founder buys it; the builder
   sets it up.* It unblocks: real phones reaching the server; a store-style build that can
   sign in; the link that only the real app can open; and with that, proving a TikTok or
   Instagram account from the app (built then, and shown to Astra again). It also lets the
   video service reach the server, and so the last of the walk: a call's count of time, a
   charge, a rating, added time and a member's call.
7. **The accounts that cost money or need the founder's own sign-in.** *Who: the founder;
   nothing is signed up without a yes.* Stripe's restricted key for reading an ID check's
   result (the founder must be signed in to Stripe): without it nobody's ID is ever
   "confirmed", and the walk could not see a real age result. A Google account for Android
   notifications (free);
   an account at the service that passes notifications on (free); Apple's developer
   membership (about $99 a year); a Google Play developer account (about $25, once). *Then
   the builder:* the apps get their real names and signatures; notifications are switched
   on (three things together); TikTok and Meta are each asked to approve the real app;
   Apple Pay and Google Pay can be decided on. **And one thing is still to be built then:**
   "available now" on a locked phone, as a small part of its own.
8. **Two real phones, one of each kind if possible.** *Who: the founder and one other
   person, with the builder's list.* Everything no test phone can show: real cameras and
   microphones; headphones; a phone call coming in during a call; a weak connection; a
   locked phone during a call; a notification that really arrives, with its sound; coming
   back from a bank's approval after the app was closed; whether the connection check says
   "weak" too often on real Wi-Fi and on a mobile network; that a picture of the call
   screen is black on an iPhone; the iPhone's screen reader; the home screen's bottom edge
   on an iPhone, under the tab bar; and the button "Return to the Connect app" after the ID
   check, which did nothing in the simulator.
9. **The store listings.** *Who: the founder, from the builder's drafts.* Name, pictures,
   description. The privacy forms (messages count as collected). The page for deleting an
   account, `/account/delete`: it is built, and it only works for people once the switch of
   point 4 is on. A way to reach support. The age rating (people write to each other: yes).
   The notes for the reviewers: live, one-to-one, never recorded; what each switch can turn
   on; memberships as prepaid talk time; messages are free and a call is what is paid for;
   how messages are kept safe. A working test account for a customer and for an approved
   host, on a server that is up.
10. **Send them in.** *Who: the builder makes the builds; the founder presses.* On that day
    the app's readers are frozen (`mobile/README.md`), and "an answer may only grow" begins.

**Waiting on the outside, and stopping nothing:** the US Supreme Court's hearing of the
Apple case in January 2027 (a link from the app to a project's page waits for it; the
founder said "wait"); a store's yes before tips are switched on in the apps.
