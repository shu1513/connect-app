# Phone apps, part 13c: cancelling a new membership within 14 days

**Status:** built on 29 November 2026, on top of part 13 (merged that day). The apps' switch
for memberships stays "off"; turning it on is the founder's step. What was built and how it
was checked is at the end ("As built", "Checked, and on the phone", and the two reviews). The
text before that is the plan as it was written: 26 November 2026 by the builder of plan 46
(the agreements), on the founder's word of that day; read again on 27 November against the
code and checked by Astra; and on 29 November the code-level plan (the section "Read against
the code on the day it is built"), which Astra checked before the build. Where that section
and the older text disagree, that section is the newer one.

## For the founder: what this is

On the website a new member can take a membership back within 14 days with one button (plan
46, part 3c). The apps have no membership screens yet (that is part 13), so they have no such
button either. This part puts the button on the membership's screen that part 13 builds. Same
rule, same sentences, same outcome, because the same piece of the server does it.

## What the founder said

- 26 November 2026, about the right itself: every member has the 14 days, wherever they live,
  and presses the button themselves ("everyone, do what you think is the best").
- 26 November 2026, about this gap in the apps: "let the mobile session know about it and
  build the plan for it".

## What is there today (read in the code)

All of it is in `src/lib/membership/fourteen-days.ts` (plan 46, part 3c; the full account is in
`plans/46-part-3-money-owed.md`, "Part 3c, as built").

- **Who has the button.** `ownFourteenDays(membership, now)` answers with the last day, or with
  nothing. It is open for the first membership of these two people (not a resumed one, not a
  second one), in its first month, once the bank has authorised that month (held or taken),
  with no problem on the payment and no bank question, through the whole of the 14th day
  after the day of joining. Days are counted in UTC. Since 26 November 2026 it also stays
  open after the last day while a request made in time is on record and not finished; the
  answer then carries the day that request counts from (`asked`). If a rule stops such a
  request for now, the answer has no last day (no button) but carries `asked` and the
  sentence for what stops it (`blockedBy`): the screen shows that sentence.
- **What pressing does.** `cancelWithin14Days({ membershipId, by: { as: "member", memberId },
  shownMonthId })`: a first look, which writes the request down if it passes every rule; then
  the calls booked from the membership that are still to come are cancelled; only then the
  membership ends, at once and for good.
  What was only held is let go; what was taken goes back to the card, except time that was
  used and a call that was charged under the booking's terms. The member gets one email that
  lists what stays paid for.
- **Refusals** come as a `MembershipError` with a sentence written for the member
  (`WHY_FOR_MEMBER`, `DAYS_OVER_FOR_MEMBER`, `MOVED_ON`). None of them names a button.
- **"Not finished yet"** is not a refusal: `NotFinishedYet` (`CALLS_NOT_CANCELLED`,
  `BEING_TAKEN`). The request is on record and the helper finishes it. The button usually
  stays; it goes if a bank or a problem with the payment stops the request meanwhile, and
  the request then waits for a person at Connect. Two presses at the same moment can both
  come back as done, with the request finished once. Its
  sentence says "you can also press again in a minute", which is true in the app too.
- **Pressed twice:** the second press finds the membership ended and is refused. Nothing is
  paid back twice.
- **The website's page** (`src/app/memberships/[id]/page.tsx`) draws the button under "Cancel
  membership", with a paragraph that explains it. That paragraph is written inside the page.
  The form carries the month it was drawn for (`cancelWithin14DaysAction` in `actions.ts`).
- **The sentence a person ticks before joining** (`agreementSentences` in
  `src/lib/membership/wording.ts`, wording version "2026-11-26") promises the button "on your
  membership's page".
- **The founder's form** for a request that came in writing is on the admin page. Website only.
- **A paused membership has no button** (`fourteenDayCase` answers "paused"). Since plan 53
  that includes a membership paused with one of the two accounts inside its first 14 days:
  the pause cancels the coming calls and pays the unused time back to the card, which is
  what the button would have done. (That tidying-up can still be running when the screen
  is read, and a month a bank is disputing stays frozen; the screen says what the server
  says of the money, never "paid back" before it is.) One that is resumed afterwards counts as
  resumed, and has no button either.

## Decisions (the builder's; any can be changed)

1. **No app that lets a person join without this button.** The sentence ticked before joining
   promises it "on your membership's page", and in the app that page is the app's screen. So
   this part is built together with part 13, or straight after it, and the apps' switch for
   memberships stays "off" until it is merged. The simplest way is to fold it into part 13
   when part 13 is read against the code.
2. **The button is there in every position of the apps' switch,** "off" included. It is a way
   of cancelling, and part 13, decision 2, says a member can always cancel. (Someone who
   joined on the website must find it in the app too.)
3. **The server decides whether the button is shown.** The answer for the membership's screen
   says: open or not, the last day, the month it is for, and the sentences. The app counts no
   days and knows no rule.
4. **One set of words.** The explaining paragraph moves out of the website's page into one
   shared function, and the page calls it. The app shows the same sentences. The website's
   checks must pass unchanged (`membership-journey-check` reads that page).
5. **One address for pressing,** named to fit part 13's addresses. It calls
   `cancelWithin14Days` for the signed-in person, with the month the app was shown. It needs
   no once-only key: a second press is refused by the function itself.
6. **The app asks once more.** A sheet with the server's sentences: it ends the membership at
   once and for good, coming calls are cancelled, and what stays paid for (time that was
   used, and a call that was charged under the booking's terms, such as one cancelled late
   or missed), with the rest going back to the card. The sentences are the server's, whole;
   the app shortens none of them. **Before the press the sheet says the rule, as the
   website's paragraph does** (a call that has already begun is worked out as usual); it
   cannot say how many such calls there are or what they come to, because that is only
   worked out during the cancelling. **After the press** the outcome that was recorded
   reaches the member where decision 8 says: the email. Where the month was only held and never taken, nothing is
   "paid back": the hold is let go, and the sentence says that, as the website's does. Two buttons: "Cancel within 14 days" and "Keep my membership".
7. **After pressing, the app reads the membership again, whatever came back.** A refusal is
   shown as the sentence the server sent. If the answer was lost on the way and the membership
   has ended, the app shows that it ended, not an error. If a call could not be cancelled just
   now, the sentence says so, and that the request is on record. Whether the button is still
   there is, as always, what the server says on that next read (see "A gap found while
   planning").
8. **Afterwards** the membership's screen shows it as ended, with its reason. The list of what
   stays paid for is in the email; the app does not work it out again. The cancelled calls
   show as cancelled in the calls list (part 08).
9. **No notification of its own** (part 12): the person pressed it themselves. The host
   learns of it by the email that the ending of a membership with a member in it sends her. Her list of members
   holds no ended memberships, on the website or in the app (part 13b).
10. **The founder's form stays on the website.**

## Keeping the 4.9%

Giving money back is not buying. Nothing here adds a way to pay. Two points to watch when it is
built:

- Every sentence this function can send (the paragraph, the refusals) is read once for words
  that only fit the website. Today none names a button, and "on your membership's page" is
  true in the app once this part is built.
- The paragraph says that to come back "you would need a new invitation" from the host. In the
  middle position of the apps' switch nothing in the app may say where to join. That one
  sentence is looked at for that position, and the server leaves it out there if needed.

## How it is tried

- The website's checks unchanged and green: `member-calls-check --only=11`,
  `membership-journey-check`, the automatic tests.
- The part's check script for the app's addresses: the screen's answer carries the button only
  when the case is open (day 15, a resumed membership, a second one, a first month that ended,
  a bank question, a payment with a problem, the card step, a membership paused with an
  account on day 3, and the same one resumed later: each without it); a stranger's
  press changes nothing and looks like "not found"; a press that names another month changes
  nothing; her own press ends it, with the coming calls cancelled first; pressed twice. Then
  all of it once more in each position of the apps' switch.
- On the Android test phone, with Stripe's test cards and pictures: the button and the sheet;
  a month that was only held; a month that was taken, with one used call; day 15 (no button);
  a refusal's sentence; the phone offline during the press, then the screen read again.
- The case of "A gap found while planning": a press on the last day that fails part-way
  through cancelling the calls, then a press after the last day. The screen must still show
  the button after the last day, with the day the request counts from, and the second press
  must end the membership. (The website's check plays it in `member-calls-check`, journey 11.)

## A gap found while planning (fixed on the website, 26 November 2026)

CodeRabbit found it in this plan's review. A press on the last day could fail part-way: some
coming calls were cancelled, one could not be, and the membership was not ended. The member was
asked to press again. If the next press came after the last day (UTC), it was refused as too
late, and the button was gone. The member had pressed in time, and was left with cancelled
calls and a membership that ran on.

**Fixed** in the piece of the server the app will use too (`fourteen-days.ts`; the account is at
the end of `plans/46-part-3-money-owed.md`, "A gap closed afterwards"):

- The first press that passes every rule is written down on the membership, with its moment,
  before any call is cancelled.
- A later press counts from that moment, also after the last day. Every other rule is asked
  again at the later press.
- The helper finishes such a request by itself, so the member need not press again at all.
- `ownFourteenDays` keeps answering "open" while such a request is not finished, with the day
  it counts from, so the button stays on the screen. The exception: while a bank's
  question or a problem with the payment stops the request, there is no button; the screen
  says that the request is on record and what stops it, and it waits for a person at
  Connect.
- The founder's Memberships page lists what is not finished and what stops it.

**For this part, when it is built:** nothing more to settle. The app shows the button whenever
the server says it is open, and shows the server's sentence about the request on record where
the website shows it. The app counts no days.

## Not in this part

- The founder's form, and a cancellation by hand after the first month ended.
- The same rare moment for other endings (a call that starts between an ending and its
  clean-up), which plan 46 names and leaves.

## Open point

The website says "until the end of 9 December (UTC)". On a phone that is hard to read. The
server could send the moment instead, and the screen could show it in the phone's own time. A
proposal for the build, for the website and the app alike; not decided.

## Read again (27 November 2026)

By the builder of the phone apps, against `src/lib/membership/fourteen-days.ts` as it is on
`main` after pull request 123. The plan matches the code: `ownFourteenDays` answers with the
last day, a request on record, and the sentence for what stops it. What was added:

1. *A membership paused with an account* (plans 53 and 55) has no button, and why that is
   right. "What is there today" and the check script.
2. Part 13 now says the same as decision 1 here, from its side (part 13, decision 7).

Still to do before it is built: Astra's check, and one more read against the code of that
day.

## Astra's checks of this update (27 November 2026), worked in

1. *What stays paid for is more than "used time".* Decision 6: the server's sentences, whole,
   with the case of a month that was only held.
2. *The host does not read the ending in her list.* Decision 9.
3. *A pause does not mean the money is already back.* "What is there today".

## Read against the code on the day it is built (29 November 2026): the code-level plan

By the builder of the phone apps, on the branch `module/phone-apps-13c-fourteen-days`, which
sits on top of part 13 as it is built (in review, not merged). Nothing is built yet: this
section is checked first. Line numbers are those of this branch on this day.

**For the founder, in short.** Part 13 already built everything this button needs around it:
the membership's screen, the rule that a member can always cancel, the question the app asks
once more, and the three ways an answer comes back (done, refused, not known). So this part is
small. The button's sentences move out of the website's page into the file of shared
sentences. The server adds the button to the screen's answer whenever it is open. The address
the app already uses for a membership's steps gets one more step. The app's "Cancel
membership" card gets one more button. No rule about the 14 days changes, and none is copied.

### 1. What is untrue or out of date in the plan

1. **"The apps have no membership screens yet", and "the build is paused before part 09b".**
   Both are over. The pause was lifted on 27 November, and part 13 is built on this branch:
   the screen (`mobile/src/app/memberships/[id].tsx`), its answer (`membershipPageFor` in
   `src/lib/app-door/membership.ts`) and its steps
   (`src/app/api/app/memberships/[id]/[step]/route.ts`).
2. **Decision 1, "the simplest way is to fold it into part 13".** That did not happen. Part
   13 was built without the button and says so in three places, which this part puts right:
   `src/lib/app-door/membership.ts:186`, `scripts/app-membership-check.ts:17` and the top of
   `src/lib/membership/member-words.ts` (lines 11 to 13). It is built straight after part 13,
   as its own pull request, which decision 1 also allows. The apps' switch is born "off"
   (the check script's first section proves it) and stays off until both are merged.
3. **Decision 6, "a sheet", and its second button "Keep my membership".** Part 13 asks once
   more with the phone's own question box, not a sheet (`confirm`, `[id].tsx:146`). And
   "Keep my membership" is, since part 13, the name of a real button on the same screen that
   switches the renewal back on (`MEMBER_WORDS.keepButton`, `member-words.ts:124`). Two
   things with one name on one screen would mislead. This plan uses the answer every other
   question of part 13 has: "Not yet" (`member-words.ts:298`). It is question 2 at the end.
4. **Decision 7, "the app reads the membership again, whatever came back".** Part 13 does it
   a shorter way with the same result. A step that was carried out is answered with the
   membership as it stands afterwards (`route.ts:88`), so nothing has to be read again.
   After a refusal, and after an answer that was lost, the app reads again by itself
   (`[id].tsx:179`).
5. **"Not finished yet" has three sentences, not two.** Beside `CALLS_NOT_CANCELLED` and
   `BEING_TAKEN` there is a rule that stops the request at the second look, said as the
   rule's own sentence followed by `STOPPED_MEANWHILE` (`fourteen-days.ts:243` and `:406`).
   And one fact the plan does not say matters for the build: `NotFinishedYet` is a kind of
   `MembershipError` (`fourteen-days.ts:229`). Part 13's address turns every
   `MembershipError` into a refusal (`refusedOr`, `route.ts:93`). So "not finished yet" has
   to be caught before that line, or the app would be told it as a refusal.
6. **The month is not required on the website.** The plan says the address calls the function
   "with the month the app was shown". The function only compares a month if one is handed in
   (`fourteen-days.ts:288`), and the website's action hands in none when the form's month is
   not in the form of an id (`actions.ts:69`). For the app the month is required (decision 5
   below).
7. **The "Open point" quotes a sentence the website does not say.** The page writes the day
   as numbers: "until the end of 2026-12-09 (UTC)" (`page.tsx:321`), not "9 December".
8. **Decision 4 says the page's check "reads that page".** It reads more than the words: it
   looks for two marks in the page's own code (`data-fourteen-on-record`, and the form with
   its button; `scripts/membership-journey-check.ts:397`, `:426`, `:433`, `:447`). The page
   keeps both.
9. **"How it is tried" asks for "all of it once more in each position of the apps' switch".**
   That is more than the code calls for: whether the switch lets the step through is one line
   that part 13 already has and checks. Section 6 below says what is repeated in each
   position and what is not.

Everything else under "What is there today" was compared with
`src/lib/membership/fourteen-days.ts` line by line and matches.

### 2. Decision by decision, on part 13's code

**Decision 1 (nobody joins in an app without this button).** Nothing to build. This part is
the pull request after part 13, and the switch stays "off".

**Decision 2 (the button is there in every position).** Nothing new in the rule. The step
uses the rule's existing name "cancel", which `mayInApp` allows in every position
(`ALWAYS`, `src/lib/app-door/rules.ts:135`). Only the comment that lists what "cancel" covers
gains "within 14 days". A member's own membership is shown in every position already
(`shownInApp`: a person counts as a member from the moment the bank authorises the first
month, which is the moment the 14 days begin).

**Decision 3 (the server decides whether the button is shown).** Three small changes.

- *The one reading both sides use.* `MembershipPage` (`src/lib/membership/member-page.ts:102`)
  gets one more field, `fourteen`, of the existing type `OwnFourteenDays | null`.
  `gatherMembership` fills it by calling `ownFourteenDays(membership, now)`, and only for a
  membership with a month that has started (`running`), which is the only place the website
  shows anything about the 14 days. The website's page stops calling `ownFourteenDays`
  itself (`page.tsx:47`) and reads `page.fourteen`. It costs up to three small reads more
  for a running membership, and none for any other.
- *The screen's answer.* `AppMembership.cancel` (`src/lib/app-door/types.ts:1158`) gets a
  third way beside `atEnd` and `now`:
  `fourteen: { button: string; words: AppPart[]; month: string; sure: AppSure } | null`.
  `membershipPageFor` fills it when `page.fourteen.lastDay` is there: the button's name,
  the explaining sentences, the id of the running month (the same one the website's form
  carries), and the question. The card is sent when any of the three ways applies, which is
  the website's own condition (`page.tsx:278`). The two other places that build a `cancel`
  (between two months, and not paid) send `fourteen: null`.
- *A request on record that a rule stops* has no button. Its sentence goes into the
  screen's existing `lines`, after the line about the payment problem or the frozen month
  that part 13 already shows there. No new field.

While a request is on record and nothing stops it, the helper finishes it by itself within a
minute or two. For that state the answer sets the existing `refreshSeconds` (20 seconds, as
for the other states that move by themselves), so the screen follows without being touched.

**Decision 4 (one set of words).** These move from `src/app/memberships/[id]/page.tsx` and
`actions.ts` into `MEMBER_WORDS` in `src/lib/membership/member-words.ts`, each exactly as it
is written today:

- `fourteenButton`: "Cancel within 14 days" (`page.tsx:307`).
- `fourteenFor(lastDay, asked)`: how the explanation begins. With no request on record:
  "'Cancel within 14 days' is for a new membership, until the end of (day) (UTC)." With one:
  "You pressed 'Cancel within 14 days' on (day) (UTC), in time, and it could not be finished
  yet. It is on record, so the 14 days cannot run out on it: we keep trying to finish it by
  ourselves, and you can press the button again here." (or "Your request to cancel within 14
  days reached us on (day) (UTC), in time, ..." for a request in writing). `page.tsx:315` to
  `:322`.
- `fourteenWhat(hostName, held)`: the rest, in parts because some words are stressed: that
  it ends the membership at once and for good, the sentence for a month that is only held or
  the one for a month that was taken, and what happens to calls (`page.tsx:323` to `:325`).
- `fourteenBlocked(asked, blockedBy)`: the paragraph for a request on record that a rule
  stops (`page.tsx:273`). The rule's own sentence stays where it is
  (`BLOCKED_FOR_MEMBER`, `fourteen-days.ts:569`).
- `fourteenDone`: "Your membership is cancelled and has ended. You will not be charged for
  it again. ..." (`actions.ts:71`).
- One new sentence, for the app only, beside part 13's other question headings:
  `sureFourteenTitle`, "Cancel within 14 days?".

The refusals and the "not finished yet" sentences stay in `fourteen-days.ts`: both sides
already get them from there. The website's sentence for an outcome that is not known
(`actions.ts:77`) stays in the action; the app never receives it (see decision 7).

*How the website's page stays word for word the same.* The page keeps its own frame: the
form with its two hidden fields and its mark, the boxed paragraph with its mark, the list
item with the marked span around a request on record. Only the text inside comes from
`MEMBER_WORDS`, through the `Parts` piece the page already uses for every other sentence
(it writes stressed words exactly as the page does now). The comparison is pinned three
ways: new tests in `member-words.test.ts` hold each sentence "as the page had it", in every
variant (held and taken, no request, the member's own press, a request in writing, stopped
by a payment problem and by a bank); `membership-journey-check` reads the same words and
marks as before, unchanged; and the app's check script compares the app's answer with the
website's page for the same member.

**Decision 5 (one address for pressing).** The step is named **`cancel-14-days`**, beside
`cancel` and `cancel-now`. In `STEPS` (`route.ts:22`) it is
`{ rule: "cancel", active: false }`: the switch never refuses it, and a person whose own
account is paused may still press it, as with the other two ways of cancelling. The app
sends `{ month, sure }`.

The website's action does two things around the function today: it reads the month from the
form, and it has the sentence for "done". Both move into one shared function in
`src/lib/membership/member-steps.ts`, beside `cancelNowShown` and in its shape:
`cancelWithin14DaysShown({ membership, memberId, shownMonthId })`. It calls
`cancelWithin14Days` as the member, with the month that was shown, and returns
`MEMBER_WORDS.fourteenDone`. The website's action and the app's address both call it, and
nothing else calls `cancelWithin14Days` for a member. No once-only key: a second press is
refused by the function itself.

Two points about the month, said exactly:

- The app's address refuses a press that names no month, with the function's own sentence
  `MOVED_ON` and nothing changed. That is the line "Cancel now" has in the same file
  (`route.ts:183`).
- The shared function hands the month on as it was sent. A month that is not the running one
  is refused by the function under its lock, as today. The website's small test "is this in
  the form of an id" (`actions.ts:70`) is dropped: the month is only ever compared with the
  real one as text (`fourteen-days.ts:288`), so something that is not an id simply does not
  match. This changes one thing on the website: a form sent by hand with a made-up month is
  now refused, where today it would cancel. The real form always carries the real month.

**Decision 6 (the app asks once more).** With what part 13 has, and nothing new. `sureFor`
(`membership.ts:82`) learns the step `cancel-14-days`: when the button is open it answers
with the heading "Cancel within 14 days?", the explaining sentences whole (`fourteenFor`
and `fourteenWhat`, the very ones beside the button), "Cancel within 14 days" as the yes and
"Not yet" as the no. The step joins the list of steps that are asked about first
(`route.ts:171`): sent without `sure: true` it changes nothing and answers with the
question. The app shows the question in the box part 13 uses (`confirm`), then sends the
step again with `sure: true`. When the button is not open there is no question, and the
function refuses in its own sentence.

The sentences say the rule before the press (a call that has begun is worked out as usual;
a month that is only held is let go, not "paid back"), because they are the website's
paragraph. They are about 100 words, the longest question in the app so far; the phone's box
scrolls. It is looked at on the test phone.

**Decision 7 (what the app is told afterwards).** Four outcomes, each with what part 13
already has:

- *Done.* The address answers with the membership as it stands now (ended), and
  `fourteenDone` as its `notice`. This is also the answer when another press of the same
  request got there first, because the function then returns as done.
- *Not finished yet* (`NotFinishedYet`, all three sentences). Caught before the general
  refusal. The address answers with the membership as it stands now and the function's
  sentence as its `notice`: not a refusal, because the request is on record and calls may
  already be cancelled. The screen that comes with it shows the button with "it is on
  record" (or, if a rule stops it, no button and the sentence for that).
- *Refused* (any other `MembershipError`). Part 13's `refusedOr`: the code `not_valid` with
  the function's sentence. The app shows the sentence and reads the membership again.
- *Not known* (anything else that is thrown; it may have happened after the ending was
  saved). Part 13's `notKnown()`: an answer with no sentence at all, which the app treats
  like a server it could not reach. It shows the sentence it was sent beforehand with the
  screen ("We could not confirm what happened. Look again ..."), offers "Look again", and
  reads again by itself at once. If that reading works, the screen shows where the
  membership really stands, ended or not, and the sentence goes; if not, it stays. The same
  happens when the phone was offline and the answer never arrived.

No new refusal code and no new kind of answer.

**Decision 8 (afterwards).** Nothing new. Part 13 shows an ended membership with its reason
("Ended: it was cancelled within 14 days of joining, as the member asked. ...",
`membership.ts:256`), and its receipts show the month as not charged, or each amount on its
way back to the card with its state. What stays paid for is in the email. The cancelled
calls are in the calls list.

**Decision 9 (no notification).** Nothing to build: no code sends one for an ending, and the
host is told by the email every ending sends.

**Decision 10 (the founder's form stays on the website).** Nothing to build.

**What the app's screen changes** (`mobile/`):

- `src/app/memberships/[id].tsx`: the step's name joins the list of steps (line 19), and the
  "Cancel membership" card (line 345) gets a third block after "Cancel now": the sentences,
  then the button, which asks the question and then sends
  `act("cancel-14-days", { month }, true)`. Everything after the press is part 13's `act`
  and `settle`, unchanged.
- `src/lib/membership-rules.ts`: the check of the server's answer (`isMembership`, line 56)
  accepts the third way only with its button, its sentences, its month and its question, and
  the line "a card that offers neither way is no card" becomes "none of the three". Tests
  beside it.
- Nothing else. The app counts no days, holds no sentence, and learns no rule.

### 3. Every case, and what the app's screen shows

Dana is a new member of Maya. The first list is what the screen shows when it is read
(`ownFourteenDays`); the second is what a press brings (`cancelWithin14Days`).

**When the screen is read:**

- *Open, days 1 to 14.* The "Cancel membership" card has a third button, "Cancel within 14
  days", with the explanation that names the last day. If Dana's month is only held, it says
  the hold is let go; if it was taken, that what she paid goes back except time she used and
  a call that was charged.
- *The last day.* The same, through the whole of that day counted in UTC. From the first
  moment of the next UTC day the button and its sentences are gone, and nothing is said
  about the 14 days. Whichever other ways of cancelling still apply are there, as the next
  read says.
- *A request on record, not finished.* The button stays, also after the last day. The
  explanation begins with the day she pressed (or the day her written request arrived) and
  that it is on record. The screen asks the server again every 20 seconds.
- *A request on record, stopped by a bank's question or a payment problem.* No button. A
  line says the request is on record and what stops it, under the line part 13 shows about
  the problem or the frozen month.
- *A bank's question or a payment problem, and she never pressed.* No button and nothing
  about the 14 days; only part 13's line about the problem. This is what the website does
  too. (Her press from an old screen is refused in the function's sentence: "please write
  to us", or "your bank is looking at this month's payment".)
- *Paused* (any reason, also paused with an account on day 3). No button: there is no month
  that has started. The screen is part 13's paused screen.
- *Resumed.* No button. The screen is that of any running membership.
- *A second membership with Maya.* No button.
- *The month moved on* (the first month is over, or a second one runs). No button. In the
  moment between two months the screen shows part 13's "Your month has ended".
- *Still at the card step, or already ended.* No button.

**When she presses:**

- *Without having been asked.* Nothing happens; the question is answered.
- *It goes through, the month only held.* The screen shows the membership as ended with its
  reason, the sentence "Your membership is cancelled and has ended. ...", and the receipt
  "Nothing was charged".
- *It goes through, the month taken.* The same, and the receipt lists what is on its way
  back to her card. Her coming calls were cancelled first. What stays paid for is in her
  email.
- *Day 15, from a screen left open, with nothing on record.* Refused: "The 14 days after
  joining are over. The normal way of cancelling is still there ...". Nothing is on record.
  The screen is read again and the button is gone.
- *The membership was paused, ended, resumed or moved to another month meanwhile.* Refused
  with the sentence for that case, nothing changed, and the screen is read again.
- *The press names another month, or none.* Refused: "This membership has moved on since
  this page was opened. Nothing was changed. Please look at it again."
- *A call could not be cancelled, the month's money was being taken at that moment, or a
  rule stopped it half-way.* Not a refusal: the sentence says the membership was not
  cancelled yet and that the request is on record, and the screen under it shows the button
  with "it is on record" (or the stopped state).
- *Pressed twice.* The app sends one press at a time. A second press after the first has
  finished is refused: "This membership has already ended." Nothing is paid back twice.
- *Two presses at once* (two phones, or the phone and the helper). Both can come back as
  done; the membership ends once, with one email and one pay-back.
- *Somebody else's membership.* "Not found", before anything is read.
- *The outcome is not known, or the answer was lost.* As under decision 7.

### 4. The two points under "Keeping the 4.9%", from the code

**Is there a sentence that only fits the website?** No. Every sentence this button can send
to a phone was read: the explanation, the two "on record" sentences, every refusal a member
can meet (the nine of `WHY_FOR_MEMBER`, `DAYS_OVER_FOR_MEMBER`, `MOVED_ON`), the three "not
finished yet" sentences, the two for a request that is stopped, and "done". None names a
button that is missing in the app, a link, or a place on the website. Three of them say
"this page" or "here"; part 13 already sends many sentences with "this page" to the app,
where it means the screen. "Write to us" is true anywhere. The website's sentence for an
outcome that is not known is the only one that stays on the website, and the app is never
sent it. Nothing is about a project, a contribution, a diary or a tip, and the new sentences
fall under the test that proves that for all of `MEMBER_WORDS`.

**"You would need a new invitation from Maya", in the middle and "off" positions.** The
recommendation is to keep it in every position, and to build nothing for it. Three reasons.
It says what is lost, not where to join: it names no place, no price and no link. Part 13
already says the same thing in every position: an ended membership reads "coming back needs
a new invitation from Maya" (`member-words.ts:166`, sent without asking the switch at
`membership.ts:256`), which is the very screen Dana lands on after pressing. And the
question before a step that cannot be undone should say plainly that it is for good. If the
checker reads the middle position more strictly, the sentence is left out in both places
together, which is one condition on two lines; it is question 3.

### 5. The plan's "Open point": the last day in the phone's own time

**What it is today.** Both the website and, after this part, the app would say "until the end
of 2026-12-09 (UTC)". For Dana in Los Angeles that day ends at 4 in the afternoon of 9
December. If she reads it as her own midnight and presses that evening, she is refused.

**What it would take.** One small plain function in `fourteen-days.ts` that gives the moment
the button closes (the first moment of the day after the last day, in UTC), tested beside
`withinTheDays` so that the two can never disagree. `ownFourteenDays` hands that moment out
beside the day. `fourteenFor` puts it into its sentence as a moment, the way every other
deadline on this screen is written, and the website and the app then each show it in the
reader's own time ("until Dec 9, 4:00 PM PST") with what they already have. The rule itself
does not change, and the days of a request on record stay as days (a request in writing has
only a day). The founder's page stays in UTC. One line is added to the lawyer's file, which
says today that days are counted in UTC: that the page shows that same moment in the
reader's own time. The Payment Terms name no time zone.

**The recommendation: yes, as the last step of this part, for the website and the app
alike.** After the move the sentence lives in one place, so it is a few lines; and it is the
one deadline on the screen that a member can misread to their cost. It is not part of the
plan above, because it changes one sentence on the website, and the move itself must be word
for word. Not decided here: question 1.

### 6. The check script

A new section 10 in `scripts/app-membership-check.ts`, after the section about turning the
switch. It needs no new test person. Dan has just joined in the app and his first month is
held, so his is the open case; the others are already in the states that must have no
button.

- *The button is there for Dan* with its month, its sentences for a held month and its
  question, and the website's page says the same sentences for him.
- *No button* for Alice (paused with an account, then resumed), Bob (paused by "Cancel
  now"), Cara (paused with the host's account) and Eve (who joins once more and stands at
  the card step).
- *In each position of the apps' switch* (on, the middle, off): Dan's screen has the button,
  and the step sent without `sure` answers with the question and is never "switched off".
- *A stranger's press* is "not found". *Another month, and no month,* are refused. Nothing
  changes, and nothing is put on record.
- *The first month over* (its end moved into the past, then put back): no button, and a press
  is refused.
- *Day 20* (the day of joining moved back, as the website's check does): no button, a press
  is refused with "the 14 days are over", and nothing is on record.
- *A request of day 10 on record* (written into the database, as the website's check does):
  the button is back on day 20 with the day it counts from, and the screen says to ask again
  in 20 seconds.
- *Stopped by a payment problem, then by a bank's question* (each played by the month's own
  mark): no button, and the line that says what stops it.
- *Not finished yet:* a mark that the month's money is being taken, written into the
  database. The press is answered with the screen and the "not cancelled yet" sentence, not
  with a refusal; the membership still runs and the request is on record.
- *The real press, with the switch "off".* Everything moved above is put back first. With
  the switch still on, Dan books a call in the app, which takes his month; the explanation
  now has the sentence for a month that was taken. Then the switch is turned off and two
  presses are sent at the same moment. The membership has ended once, the coming call was
  cancelled, there is one pay-back line and one email, and the screen shows "Ended" with the
  reason and no button.
- *Pressed again:* refused with "already ended".
- *A second membership:* Dan is invited and joins again; no button, and a press is refused.
- *Nothing forbidden:* none of these answers is about a project, a contribution, a diary or
  a tip, and no account id travels.

`member-calls-check --only=11` and `membership-journey-check` run unchanged and must stay
green, with the unit tests, lint and the type check of the website and of `mobile/`.

**What this script cannot cover, and what does.**

- *Days really passing, and the exact edge of the last day.* The script moves the day of
  joining; the edge is the unit test of `withinTheDays`.
- *A call the database will not cancel, and the helper finishing a request by itself.* The
  app's script runs without the helper and plays only "the money is being taken". Journey 11
  of `member-calls-check` plays both against the same function.
- *What stays paid for* (time that was used, a late cancellation). Journey 11 and the unit
  tests of the email's note. The app shows no such list.
- *Two presses forced to meet between the function's two looks.* The script sends two at
  once and checks the result; only journey 11 holds one of them in the middle.
- *A real question from a bank.* Played by the month's mark, here and in journey 11.
- *An outcome that is not known.* It needs the database to fail after the ending is saved.
  The line that answers it is the one part 13 has for every step.
- *The phone itself:* the question box with its long text, the press while the phone is
  offline, "Look again". These are the walk on the Android test phone, as the plan lists
  it. "Not finished yet" cannot be produced on a phone by hand, so it is not seen there.

### 7. What is not built in this part

- The founder's form in the apps, and settling a case by hand after the first month.
- Any change to the rules of the 14 days, to the sentence ticked before joining, or to its
  version. No migration.
- A notification, a once-only key, a new refusal code, a new kind of answer, or a sheet of
  the app's own for the question.
- A list in the app of what stays paid for, or a count of the calls before the press. That
  is worked out only during the cancelling, and it is in the email.
- A sentence for a member whom a bank or a payment problem stops and who has not pressed
  yet. The website has none either.
- Leaving out the "new invitation" sentence in any position (section 4).
- The last day as a moment in the reader's own time, unless question 1 is answered with yes.
- The host's side (part 13b), deleting an account with a request on record (parts 19 to
  19c), and the rare moment in other endings that plan 46 names and leaves.
- Turning the apps' switch on. That stays the founder's, after both parts are merged.

### 8. Questions for the checker

1. **The last day in the reader's own time** (section 5). The recommendation is yes, as the
   last step of this part, for the website and the app together. It changes one sentence on
   the website, so it needs a yes.
2. **The second answer of the question is "Not yet", not "Keep my membership"** as decision 6
   wrote, because part 13 gave that name to a real button on the same screen. Is that right?
3. **"You would need a new invitation from (the host)" stays in every position of the
   switch** (section 4), as part 13 already says it on an ended membership. Or should both
   be left out in the middle and "off" positions?

## Astra's check of the code-level plan (29 November 2026): ready with changes, worked in

**Two points that had to be put right:**

1. *A press that was not confirmed could reach the money function.* Where the button is not
   open there is no question, and part 13's address would then have gone on without one. For
   `cancel-14-days` the address now always stops before the function unless the press says
   `sure: true`: with the question when there is one, and otherwise refused with `MOVED_ON`.
2. *"Not cancelled yet" would have stayed on the screen above "Ended".* The app kept what a
   step said until the next step. What this one step's answer says is now replaced by the
   next read that succeeds. A refusal's sentence still stays through the read that follows it.

**The check script,** as Astra's table says: the 14-day button as the only way left (Alice,
after "Cancel at the end of the month", her month taken), and the app's own check of the
answer takes it; Alice's confirmed press while her account is paused; the card step on a
membership that really is at its card step (Alice's, not Eve's); Dan's second membership with
its first month held, refused as not his first; "the money is being taken" begun with nothing
on record, so that the press itself is what records it, then a confirmed press after day 14
that counts from it; the payment problem once before any request exists; and for the real
press the pay-back's key and full amount, one ending email to the member, and two presses at
once that may both say done, or the later one "already ended".

**Smaller:** section 3's "the two other ways of cancelling are still there" now reads
"whichever other ways still apply". The app's address keeps its own check that a month is
named, and the tests of a wrong month and of no month send `sure: true`. Both marks stay on
the website's page. The test for forbidden words is fed the new sentences as they read. And
decision 3's "within a minute or two" is to be read as "by itself, usually within a few
minutes": the helper takes a request up after a minute and may need more than one try.

**The checker's answers to the three questions:** 1. The last day as a moment in the reader's
own time is not built; the sentences moved word for word, "(UTC)" and all, and nothing of
section 5 is built. 2. The second answer of the question is "Not yet". 3. "You would need a
new invitation from (the host)" stays in every position of the switch.

## As built (29 November 2026)

Written by a second Claude from a brief. It ran the unit tests, lint and the type checks, and
no check script: `app-membership-check` and the website's checks are the checker's to run.

**File by file:**

- `src/lib/membership/member-words.ts`: the button's name, `fourteenFor`, `fourteenWhat`,
  `fourteenBlocked`, `fourteenDone`, and the app's heading `sureFourteenTitle`. Its tests pin
  every variant as the page had it, and feed them to the test for forbidden words.
- `src/lib/membership/member-page.ts`: the reading both sides use has `fourteen`, asked only
  with a month that has started.
- `src/lib/membership/member-steps.ts`: `cancelWithin14DaysShown`, the one way a member's
  press reaches `cancelWithin14Days`. The website's action and the app's address call it.
- `src/app/memberships/[id]/page.tsx` and `actions.ts`: the page keeps its frame and both
  marks and takes its words from the file above; the action calls the shared function.
- `src/lib/app-door/types.ts`, `membership.ts`, `rules.ts`: the third way in the screen's
  answer with its month and its question, the line for a request that a rule stops, and
  asking again every 20 seconds while a request is on record and nothing stops it.
- `src/app/api/app/memberships/[id]/[step]/route.ts`: the step `cancel-14-days`. "Not
  finished yet" is answered with the screen and the function's sentence, not as a refusal.
- `mobile/src/app/memberships/[id].tsx` and `mobile/src/lib/membership-rules.ts`: the third
  button, the check of the answer, and the rule for what the screen says (`saidAfter`), with
  the sequence "not cancelled yet, then a read that shows ended" in its tests.

**Not as the code-level plan wrote it:**

- *"Everything after the press is part 13's `act` and `settle`, unchanged"* did not hold
  (Astra's point 2). `settle` is now told which step an answer belongs to. For part 13's
  other steps nothing changes on the screen.
- *The website's month.* A month that was made up is refused, as planned. A form with no
  month at all still goes through unchecked on the website, as before; the app's address
  refuses it.
- *The check script* does not use Eve for the card step, and does not put everything back
  before the real press: the request the app's press recorded is kept, and the real press is
  made "on day 20". It reads the app's own check of an answer from `mobile/`, the first check
  script to do so.
- *Not touched:* `scripts/membership-check.ts` reads the website's action for the names of the
  shared functions it knows. It still passes as it is; the new function's name is not in its
  list.

**What the check script covers:** the cases above, and section 6's: the button and its
question for a new member, word for word as on the website's page; each position of the
switch; a stranger; another month and none; the first month over; day 20; a request on
record; one stopped by a payment problem and by a bank; "not finished yet"; the real press
with the switch off; pressed again; a second membership; a resumed and two paused ones.

**What it cannot,** beside what section 6 lists: an answer that is lost on its way back to
the phone after the membership has ended. That is for the walk on the phones: a press that
reaches the server and whose answer does not arrive, then the screen read again.

## Checked, and on the phone (29 November 2026)

- **Check scripts, all green:** `app-membership-check` (now 97 checks, with the new part 10 and
  the added cases in parts 2, 4 and 6, against Stripe's test mode), `membership-journey-check`
  (125, unchanged: the website's page reads as before), `member-calls-check --only=11`,
  `membership-check --only=29`, `app-door-check`; lint, the type check and the unit tests of
  the website and the app. Run once on the branch as built, and once more after it was moved
  onto `main` with part 13 merged.
- **On the iPhone** (the apps' switch turned on in the test database for the walk, and put back
  to "off"): a new member, the first month held. The "Cancel membership" card shows the third
  way with its explanation ("until the end of 2026-12-13 (UTC)", "ends your membership at
  once, for good"). The button asks once more, with the whole explanation and the answers
  "Cancel within 14 days" and "Not yet"; the long text fits the phone's question box. After
  the press: "Your membership is cancelled and has ended. …", the membership "Ended: it was
  cancelled within 14 days of joining, as the member asked.", and the receipt "Nothing was
  charged, because the membership ended."
- **Not walked by hand:** a month that was taken, day 15, a request "not finished yet", a
  call that was used or charged late, and a lost answer. The app's check script plays the
  first three against the same addresses (its call is one still to come, paid back in full);
  used and late-charged calls are journey 11 of `member-calls-check`, through the one shared
  money function; the lost answer is part 13's own path ("could not confirm", then a read).
- **Android:** not walked. The test phone stopped responding during part 13's walk (see part
  13's plan); the screen is the same code on both.


## Astra's look at the code (29 November 2026): "ready", no must-fix, five smaller

- *Taken:* if the helper finishes a request in the moment between a "not finished yet" answer
  and the screen being read for that same answer, the app is now told "cancelled and has
  ended", not "not cancelled yet" above "Ended". And the walk notes above no longer credit the
  app's script with a used call.
- *Left:* three wishes for the check script (every answer scanned for every test account's id,
  the receipt's displayed amount and state, two labels that say a little more than they
  test). The amounts, the pay-back's key and the ending email are asserted in the database by
  the same script, and journey 11 covers the money.

## CodeRabbit's review (29 November 2026): two remarks, both minor

- *Taken:* the Status at the top of this file said nothing was built.
- *Left:* the sentence after a finished press says "What goes back to your card is on its way
  …", also in the rare case that the tidying-up after the ending has to be tried again. It is
  the website's own sentence since plan 46 and was moved here word for word; the receipts
  under it say how each amount stands, and the helper finishes the tidying-up.
