# Phone apps, part 13b: memberships, the host's side

**Status:** built on 29 November 2026, in two pieces (the website's host pages onto shared
code; then the app). What was built and how it was checked is at the end ("As built, first
piece", "As built, second piece", "Checked, and on the phone"). **Decision 2 was changed when
the plan was read against the code:** in the two restricted positions of the apps' switch a
host still sees her members and can pause or end each one. The text before the end is the plan
as it was written (20 November 2026 by the builder alone, when Astra's check split the first
draft of part 13; brought up to date on 27 November; the code-level plan of 29 November, which
Astra checked before the build).

## For the founder: what this is

A host sets her membership offer, sees her members, and looks after them, from the app.

## What is there today (read in the code)

`src/app/host/membership/`, `membership.tsx` and `membership-actions.ts`:

- **The offer** (`offerOfHost`): her price for 15 minutes and the minutes a month includes,
  her offer on or off. Since plan 48 a whole month can cost at most a fixed amount
  (`MEMBERSHIP.maxMonthCents` in `src/lib/membership/rules.ts`); an offer above it is
  refused with the server's sentence, and so is a change to her regular price that would
  put it below a member's price. How many members she can take is worked out from her hours and what
  she has already promised. **Changing it shows first what the change does**
  (`previewOfferChange`): whose price will fall, which invitations end, and who keeps the
  terms they have. Saving is `saveMembershipAction`.
- **Her members:** each one's state, time left this month; pausing a member and undoing it
  (`pauseMemberAction`, `undoPauseAction`), ending a membership (`endMemberAction`), taking
  back an offer made to a member (`takeBackOfferAction`), in its two forms.
- **A membership paused with an account** (plans 53 and 55): when her account or a member's
  is paused, a membership with a member in it is paused, not ended, and stays in her list
  with the reason "paused with one of the two accounts". She is told by email, never which
  account or why. This is not her own "pause a member", and she cannot undo it: the member
  resumes themselves, if and when that is possible (part 13 says when).
- **Her list holds no ended memberships** (`membersOfHost` leaves them out). So a membership
  cancelled within 14 days (plan 46, part 3c), like any other that ended, is simply no
  longer in her list; she learns of it from the email that the ending of a membership with
  a member in it sends her. (An invitation nobody accepted, and a first joining that was
  never paid, end without one.)
- **After she has collected a member's call, she cannot give its time back** (plan 50, part
  2): only Connect can, from the founder's pages. She then owes her share back, which is
  part 16b's screen.
- **Inviting** a customer is on the Contacts page (part 17).
- Cutting weekly hours that members rely on is part of the calendar (part 15).

## Decisions (the builder's)

1. **The website's screens, on the same functions,** with the preview before a changed offer
   is saved, exactly as the website shows it.
2. **The apps' switch:** in the position *off* and in *on, but nothing is bought in the app*,
   the host's membership screens are not in the app, and their addresses refuse. (A host who
   changed her price from the app would be changing what members buy.) Her members' booked
   calls stay in her calls. The app does not say where else to go.
3. **Money actions ask once more** (ending a membership gives time or money back), in the
   website's words.
4. **Each member's state is shown with the server's sentence,** "paused with one of the two
   accounts" among them. For a membership paused with an account the app offers no "undo
   pause": the server sends which actions each member's row has, and the app draws only
   those. The app's list is the website's list: it adds no history of ended memberships.
5. **A host whose own account is paused** sees what part 18 lets a paused account see, and
   no more: none of this part's actions answer her.

## How it is tried

- `membership-check` and `membership-journey-check` unchanged and green.
- Check script: the offer saved with its preview; a preview that changed before saving; pause
  and undo; end; take back an offer both ways; a member paused with an account (in the list,
  with its sentence, and "undo pause" refused for it); a member who cancelled within 14 days
  (gone from the list, as on the website); every action refused for a host whose account is
  paused; every
  address in each position of the switch.
- On the Android test phone, with pictures: the offer, the preview, the members' list, each
  action.

## Keeping the 4.9%

As part 13: behind the switch, in all three positions.

## Brought up to date (27 November 2026)

Read again against the code on `main` after pull request 123. What changed in this plan:

1. *A paused account pauses its memberships* (plans 53 and 55). "What is there today",
   decisions 4 and 5, the check script.
2. *A member can cancel within 14 days* (plan 46, part 3c). Such a membership leaves her
   list like any that ended. (The first version of this list said it stays there with its
   reason; Astra's check showed that her list holds no ended memberships.)
3. *After collection only Connect gives a member's time back* (plan 50, part 2). Said here;
   the refusal is part 10b's, the debt is part 16b's.

This plan is read against the code once more on the day it is built.

## Astra's checks of this update (27 November 2026), worked in

1. *Her list holds no ended memberships.* "What is there today"; decision 4.
2. *Not every ending sends her an email,* and *a month has a highest price.* "What is there
   today".

## Read against the code on the day it is built (29 November 2026): the code-level plan

Read by the builder alone, against this branch: part 13 as built (in review, not merged), and
the website's host side as it is today. Nothing is built. Where this section and the decisions
above differ, this section is the newer one. The one real change is to decision 2.

An example is used throughout: Maya is a host, and Ben is one of her members.

The three positions of the apps' switch are called here what the code calls them: "on", "use
only" (the plan's "on, but nothing is bought in the app") and "off".

### 1. What is untrue or out of date in the plan

1. **Decision 2 cannot stay as it is.** It says that in "use only" and in "off" the host's
   membership screens are not in the app at all, and that their addresses refuse. The rule
   this part is built to now is that a host must always be able to stop taking payments from
   a member, just as part 13 gives every member "see" and "cancel" in every position (`ALWAYS`
   in `src/lib/app-door/rules.ts:135`). The website already draws the same line for the
   founder's own switch: when memberships are not open, Maya "can still look after" her
   members, and only what starts something new is gone (`src/app/host/membership.tsx:65`). So
   in every position Maya sees her members and can pause or end each of them. Everything else
   is there only in "on". Section 2 says it step by step.
2. **"Pausing a member and undoing it" is not one pair of buttons.** The button is "Pause
   after this month": it stops Ben's renewal, and he keeps the month he paid for
   (`stopRenewal`, `src/lib/membership/ending.ts:265`). For a member whose month is still to
   be paid it reads "Pause now" (`membership.tsx:240`): that cancels the open payment and
   pauses him at once, and Maya cannot take it back. "Undo" exists only while the paid month
   runs, and only for her own stop: not after Ben's "No thanks" to a smaller time
   (`membership.tsx:202`, `ending.ts:303`), and never for a membership that is already
   paused, whatever paused it (`ending.ts:299`). So decision 4's "no undo for a membership
   paused with an account" is true of every paused membership: a paused row has "End
   membership" and nothing else.
3. **"On the same functions" needs work the plan does not name.** The website's preview page
   works out more than `previewOfferChange` gives it: it reads the memberships again
   (`src/app/host/membership/page.tsx:45`), counts who is paying (`:66`), and estimates "about
   $17.00 less for you" from Connect's fee (`:69`). That last one is a sum about money, and
   it lives in a page. The sentences are written inside the pages too: the preview's
   (`page.tsx:82` to `:123`), the member list's (`membership.tsx:161` to `:257`), and what is
   said after each button (`src/app/host/membership-actions.ts:43`, `:54`, `:68`, `:69`,
   `:76`, `:88`, `:102`). All of it has to move into shared code first, as part 13 did for the
   member's pages.
4. **Two checks sit in the website's own page and action,** in front of the money function.
   "End membership" checks the tick "End it for good" in the action
   (`membership-actions.ts:90`). And the price Maya types is turned into cents, and judged
   to be a number at all, in the page (`page.tsx:32`, `:40`). Both move into shared functions
   that the website and the app call.
5. **"`membership-check` unchanged" is untrue.** Its source checks name the four files of the
   host's that may reach the membership code, and count her actions: two files, seven
   actions, each calling a money function by its name (`scripts/membership-check.ts:2082` to
   `:2090`). A shared steps file and new addresses for the app change those expectations,
   exactly as part 13 changed the member's. `membership-journey-check` does stay unchanged,
   and is the proof that the website's pages read as before.
6. **Invitations are part 17's, all of them.** The plan says so for inviting. The same is true
   of seeing an open invitation and taking it back (`src/app/contacts/page.tsx:79` to `:110`,
   `src/app/contacts/actions.ts:52`, `:64`). The Hosting page only counts them and links to
   Contacts (`membership.tsx:114` to `:128`), and its member list leaves invitations out
   (`:55`), although `endByHost` would take one back if it were asked to (`ending.ts:353`). So
   in this part an invitation is counted, and cannot be touched.
7. **The plan names fewer states than the page has.** Missing: a member at the card step
   (`membership.tsx:183`), a monthly payment that did not go through (`:184`), a payment
   being taken at this moment (`:185`), memberships never opened for this host (`:37`), and
   the founder's switch off while she has members (`:65`). Section 3 lists every state.
8. **A paused host: decision 5 points to part 18, which is not built.** The code already
   answers it. A paused host can read her Hosting page (`requireUser`,
   `src/app/host/page.tsx:61`), and every action refuses her (`requireActiveUser`,
   `membership-actions.ts:38`, `:53`, `:75`, `:87`, `:100`). The app does the same. She has
   nothing left to stop: every membership of hers with a member in it was paused in the same
   step as her account (`pauseMembershipsOf`, `src/lib/membership/state.ts:161`).
9. **The host has sentences of her own.** For a pause with an account her page says "It was
   paused because one of the two accounts was paused; they can resume by themselves once that
   is over and there is room." (`membership.tsx:179`). For every other pause it gives no
   reason at all. The member's table of reasons (`PAUSED_WHY` in `member-words.ts`) is not
   used for a host and must not be: it says "you cancelled it".

Read and found true as written: her list holds no ended memberships (`membersOfHost`,
`src/lib/membership/access.ts:139`), so a membership cancelled within 14 days, or ended by a
bank dispute (`recordMonthDispute`, `ending.ts:187`), is simply gone from it; the email about a
pause with an account names neither account (`src/lib/membership/emails.ts:98`); the cut in
hours is part 15's; giving time back after collecting is part 10b's and 16b's.

### 2. Decision by decision, on part 13's code

**The files.** The pattern is part 13's, one to one.

- `src/lib/membership/host-page.ts` (new, beside `member-page.ts`): everything the two
  website pages work out today, once. `gatherHostMembership` gives what `MembershipPart` and
  `Member` work out (`membership.tsx:31` to `:56` and `:150` to `:159`): whether memberships
  are open for her, her offer, room, the open invitations' number, and for each member the
  facts and which buttons the row has. It takes her regular price and "payout account ready"
  from its caller, as the component does today. `gatherOfferChange` gives what the preview
  page works out (`page.tsx:32` to `:69`), the typed price turned into cents included. The
  list of times a membership can include (`TIMES`, `membership.tsx:18`) moves here.
- `src/lib/membership/host-words.ts` (new, beside `member-words.ts`): every sentence of the
  three website files, as `HOST_WORDS`. A sentence with bold words or a moment in it is given
  in parts, as in `member-words.ts`.
- `src/lib/membership/host-steps.ts` (new, beside `member-steps.ts`): five small functions,
  each calling the one money function and giving back the sentence to say. `saveMembership`
  calls `saveOffer`. `pauseMember` calls `stopRenewal` and then reads how it stands, to choose
  among the three sentences. `undoPause` calls `undoStop`. `endMember` checks "sure" and
  calls `endByHost`. `takeBackOffer` calls `takeBackLessTime`.
- The website's `membership.tsx`, `membership/page.tsx` and `membership-actions.ts` are moved
  onto those three files. Each action stays what it is: it asks who is signed in
  (`requireActiveUser`), calls its step, and sends the browser on with the sentence.
- `src/lib/app-door/host-membership.ts` (new, beside `membership.ts`): builds the app's
  answers field by field from `host-page.ts` and `host-words.ts`.
- `src/lib/app-door/types.ts`: three new shapes (below). `AppSure`, `AppMembershipAsk` and
  `AppPart` are used as they are.
- `src/lib/app-door/rules.ts`: three new names in `MembershipStep`, and two of them in
  `ALWAYS`. `mayInApp` itself is not changed.
- Nothing changes in `offers.ts`, `ending.ts`, `join.ts`, `access.ts`, `room.ts`, or the
  database. No migration.

**Decision 1: the website's screens, on the same functions.** The app's addresses, written the
way part 13's are (and after reading the route guide in `node_modules/next/dist/docs/`, as
`AGENTS.md` asks):

- `GET /api/app/host/membership`: her membership and her members. It only reads.
- `GET /api/app/host/membership/change?on=1&price=7.50&minutes=120`: what a change would do.
  It only reads and saves nothing, like the website's page. The app sends what Maya typed, as
  she typed it; the server turns it into cents by the same shared function as the website.
- `POST /api/app/host/membership/change` with `{ on, priceCents, minutes, mark }`: "Save this
  change". The four values are the ones the preview's answer carried, handed back as they
  came. If anything changed since (`saveOffer` compares the mark, `offers.ts:138`), nothing
  is saved, the server's sentence is shown, and the app reads the preview again.
- `POST /api/app/host/membership/members/[id]/pause`, `…/undo-pause`, `…/end`,
  `…/take-back-offer` with `{ offer, keep }`. `[id]` is the membership's own id.

Each address does the same things in the same order as part 13's
(`src/app/api/app/memberships/[id]/[step]/route.ts`): the gate; then the one rule, before
anything is read; then, for a member's step, the membership is looked for among the rows her
list shows; then the question, if the step needs one; then the shared step. Every step answers
with her membership and her members as they stand afterwards, and the sentence about what was
done.

**Decision 2, changed: what each step asks of the apps' switch.** Three new names for the one
rule: `host_see` and `host_stop`, which join "see" and "cancel" in `ALWAYS`, and `host_sell`,
which is allowed only in "on" like every name the rule does not list.

- **Seeing her membership and her members** (`host_see`): in "on", "use only" and "off". Maya
  cannot stop what she cannot see, and it only reads.
- **"Pause after this month" and "Pause now"** (`host_stop`): in all three. It can only ever
  stop a payment.
- **"End membership"** (`host_stop`): in all three. It stops for good, and the time Ben has
  not used goes back to his card.
- **Seeing what a change to her offer does, and saving it** (`host_sell`): only in "on".
  Setting it up, switching it on, another price or time, a lower price too: each sets what
  members buy, which is the plan's own reason. Switching the whole offer off goes the same
  way for now, because it is the same form and the same two addresses (question 2).
- **"Undo"** (`host_sell`): only in "on". It brings Ben's renewal back, and the code itself
  calls that "a new promise to pay" (`ending.ts:309`). Part 13 refuses Ben's own "Keep my
  membership" outside "on" for the same reason.
- **Taking back an offer of less time,** both ways (`host_sell`): only in "on". "Keep them at
  their time" brings back a renewal at the larger amount, and needs everything a new promise
  needs (`ending.ts:433`). "Pause them after this month" is a stop, but Maya loses nothing
  by its absence: "Pause after this month" is there in every position, closes the open offer
  and writes the very same stop (`ending.ts:277` to `:281`).

So in "use only" and in "off" a host has exactly three things: see, pause, end. In those two
positions the answer also leaves out every sentence about offering or filling a membership:
the introduction, the room line, the form with its hints, the invitations line. What stays is
the heading, the founder's-switch sentence if it applies, how her offer stands, and her
members. Two sentences that speak of "Undo" lose that part where the app has no "Undo": the
bracket beside it, and "You can undo this until then." after a pause. The website always
says both in full.

The gate, as on the website: the reading address is for anyone signed in, a paused host
included (`"member"`); the preview, the save and all four member steps are for an account that
is not paused (`"active"`), and a paused host is refused there with "Your account is paused."
The reading sends a paused host no button at all, as `membershipPageFor` does
(`src/lib/app-door/membership.ts:109`).

Nothing new is needed for a turn of the switch (`turnAppMemberships`): no step of a host's
starts a payment or opens a card sheet.

**Decision 3: which steps ask once more.** As in part 13, a step that needs a question and is
sent without `sure` does nothing and answers `{ ask }`; the question is worked out on the
server from the membership as it stands, by one function, for the screen and for the address.

- **"End membership": always.** It cannot be taken back, and it gives money back. The question
  takes the place of the website's tick "End it for good"; its words are the website's own
  sentence about that button (`membership.tsx:256`), its "yes" is "End membership". The
  shared step refuses without "sure" in the website's sentence, for both.
- **"Pause now": yes.** It cancels a payment and Maya cannot undo it. The words are the
  website's sentence about it (`membership.tsx:184`, `:185`). The website does not ask here;
  the app does, because a touch by mistake on a phone is easier than a click.
- **"Pause after this month": no.** She can undo it. If the month turned into one that is
  still to be paid between the screen and the press, the server answers with the "Pause now"
  question, and nothing is done.
- **Saving a change: no second question.** The preview is the question: "Save this change" or
  "Do not change anything".
- **"Undo" and taking an offer back: no.** Nothing is charged and nothing is given back. As on
  the website.

The questions' headings ("End this membership?", "Pause now?") are new words for the app
alone. "Not yet" is part 13's.

**Decision 4: what Maya is shown about each member, and what never.** Shown, as on the
website's list and no more: Ben's name; since when he is a member; his own time and price; the
state's sentences; the time left and when the month ends. Never sent, and the check script
looks for each:

- **Which account was paused, or why.** One sentence serves both cases.
- **A bank dispute.** A membership a bank dispute ended is gone from her list, and the app
  shows no ended membership and so no reason for an ending. Where a dispute of Ben's stands in
  the way of "Undo", the money function already answers a host "This person's renewal cannot
  be switched back on at the moment." (`src/lib/membership/join.ts:60`); for a pause, a
  closed account or a block it answers "This person cannot become a member at the moment."
  (`join.ts:69`). The host's steps do not pass "from the app": that only changes a sentence a
  host is never given.
- **An account id or an email address.** A row carries the membership's own id, which the app
  hands back, and an open offer's own id. Not Ben's account id, not Maya's.
- **Anything the website's list does not have:** his photo, his rating, the ID mark, her
  private note about him, his receipts, his card, money on its way back to him.

A moment (member since, the month's end) is sent as a moment; the phone writes it in its own
time zone, as the website writes it in the browser's. The app counts nothing.

**Decision 5: a paused host.** Said above: she reads, with no button; every step refuses her.

**The shapes** (`types.ts`):

- `AppHostMembership`, the answer of the reading address and of every step: `title`; `closed`
  (the one sentence when memberships were never opened for her, and then nothing else);
  `lines` (the introduction, the founder's-switch sentence, how her offer stands, room, why
  she cannot offer one, the invitations' number: whichever apply); `change` (the form: the
  tick, the price as it stands, the time as it stands, the list of times with their words,
  the labels, the button, the hint; null wherever the website shows no form, and outside
  "on"); `members` (heading, "No members yet.", the rows, and the sentence that explains the
  two buttons; null where the website shows no list); `notKnown`, `lookAgain`, `notice`.
- `AppHostMember`, one row: `id`, `name`, `paused` (the mark "Paused" or null), `lines`,
  `pause` (button, and its question or null), `undo` (its sentence, button and bracket),
  `offer` (its sentence, the offer's id, the two buttons), `end` (button and its question).
  A button the row does not have, the switch does not allow, or a paused host may not press
  is null.
- `AppHostOfferChange`, the answer of the preview: either "This cannot be saved" with the
  server's sentence; or "there is nothing to save"; or the heading, the points one by one,
  and `save` (`on`, `priceCents`, `minutes`, `mark`, the two buttons' words).

**Which sentences move, and how the website stays word for word.** Into `HOST_WORDS` go: every
sentence of `membership.tsx` (the heading, the introduction, the two "not open" sentences, the
three ways her offer stands, the room line, the three reasons she cannot offer one, the form's
labels and hint, the invitations' number, "Your members", "No members yet.", and all of a
member's row); every sentence of `membership/page.tsx` (the three headings, "This cannot be
saved", "Nothing was changed.", "nothing to save", the five points of switching off, the six of
a change, the two buttons); and the sentences of `membership-actions.ts` after each step. Not
moved: the refusals the money functions throw, which reach both as they are; and the two
links to Contacts, which stay on the website's page until part 17.

The website's pages then draw from `HOST_WORDS`. `host-words.test.ts` pins each sentence as
the pages write it today (written from the pages before they are moved), and
`membership-journey-check` reads the real pages and presses the real buttons, unchanged.

**How a refusal and "not known" are told to the app.** As part 13: the switch refuses with
`switched_off`; someone else's membership, one that does not exist, an ended one and an
invitation are all the same `not_found`; a refusal of a money function is `not_valid` with the
function's own sentence; anything else that is thrown is a bare 503, and the app says "We
could not confirm what happened" with "Look again", never done and never refused. (The
website keeps its own "Something went wrong. Nothing was changed.")

**The app's screens.**

- **Account** (`mobile/src/app/(tabs)/account.tsx`): one more button, shown only to someone
  with a host profile, under "Your memberships": "Hosting: your membership". The label is the
  builder's.
- **Her membership** (`mobile/src/app/host-membership/index.tsx`): the lines, the form where
  the server sends one, and her members, each row with the buttons the server sends and no
  others. It is read when it comes to the front and when pulled down. After a step it shows
  what the server answered; after a refusal or "not known" it reads again.
- **What the change does** (`mobile/src/app/host-membership/change.tsx`): the points, "Save
  this change", "Do not change anything".
- `mobile/src/lib/host-membership-rules.ts`, with its test: checks the three shapes before a
  screen reads them, as `membership-rules.ts` does.

The price is a text field, and the time is chosen from the server's list. The app holds no
lowest price, no highest, and no step: a price the server will not take is refused by the
preview in the server's sentence.

### 3. Every state, and what the app shows

Every sentence below is the website's, from `HOST_WORDS`.

**Her offer** (in "on"; in the two stricter positions as said under decision 2):

1. **Memberships were never opened for her** (the founder's switch does not cover her, and she
   has no offer and no members): "Memberships are not open yet.", and nothing else.
2. **The founder's switch is off while she has an offer or members:** "Memberships are not
   open at the moment. Months that have started go on…", above everything else. The list and
   its buttons stay.
3. **No offer yet:** "You do not offer a membership yet.", and the form, or in its place the
   reason she cannot offer one (no host page; free calls; payout account not ready).
4. **Her offer is on:** "Your membership is on. Members pay $60.00 a month for 2 hours…", with
   her regular price beside it; the room line with "Room for 3 more members."; the form.
5. **Her offer is switched off:** "Your membership is switched off. Nobody can be invited, join
   or resume."; the room line while she has members; the form.
6. **Open invitations:** "2 open invitations.", with no way to them until part 17.
7. **The member list** is there once she has, or has had, an offer: "No members yet.", or the
   rows.

**The preview:** it cannot be saved (the server's reason, "Nothing was changed."); there is
nothing to save; "Offer this membership?"; "Change your membership?" (who pays less and by how
much, which invitations are taken back, who keeps their terms); "Switch your membership off?"
(whose renewal stops, who is paused at once). After saving: one of the three sentences. Saved
with an old mark: "Something about your membership or your members changed…", and the preview
again.

**A member in her list.** Every row has the name, "Member since…" and the member's own time and
price where they exist, and "End membership". Then:

1. **At the card step** (joining for the first time, or resuming): "Is at the card step right
   now." No "Pause".
2. **Running, and it renews:** "1 hour 30 minutes left this month. The month ends on …, and
   renews then." "Pause after this month".
3. **Running, the founder's switch off:** the same, ending "It does not renew while memberships
   are not open."
4. **Running, he cancelled:** "…and does not renew." and "They cancelled: their membership is
   paused when this month ends." "Pause after this month" is still there.
5. **Running, she switched her offer off during the month:** "…does not renew." and "You
   switched your membership off during this month…"
6. **Running, she chose "Pause after this month":** "You chose "Pause after this month"." with
   "Undo", and the bracket when another stop is there too. No "Pause".
7. **Running, he said "No thanks" to a smaller time:** "They said "No thanks"… That stands…"
   No "Undo", no "Pause".
8. **Running, with an offer of less time not answered:** "It renews then only if they accept
   the smaller time you offered…", "You offered them 1 hour a month instead. They have not
   answered yet.", and the two ways of taking it back. "Pause after this month".
9. **The next month's payment is being taken right now:** its sentence. "Pause now".
10. **The monthly payment did not go through:** "Their monthly payment did not go through…
    Pausing them cancels that payment and pauses them at once." "Pause now".
11. **Between two months** (the month has ended and the next is not written down yet): the
    website says nothing more than the name and the terms, and neither does the app. "Pause
    after this month".
12. **Paused,** for any reason but an account: the mark "Paused", and "Paused: they pay
    nothing and have no member time. They can resume by themselves when there is room. If you
    do not want them to come back, end the membership." Only "End membership".
13. **Paused with one of the two accounts:** the mark, and the sentence that says so and names
    neither. Only "End membership". If the paused account is her own, she has no button.
14. **Invited:** not a row. Counted in the invitations line.
15. **Ended,** however: not there. That covers a membership she ended, one cancelled within 14
    days, one a bank dispute ended, a closed account, a block.

### 4. Keeping the 4.9%

What a store looks for is something sold or advertised to the person holding the phone. On
these screens nobody buys anything: there is no card, no amount to pay, and no button that
starts a payment. Maya is the seller, looking after her own price and her own customers.

- **In "on":** three things could be read as the selling side of a membership: the form
  ("Offer a membership", her price, the time a month includes), the preview ("Members pay
  $60.00 a month for 2 hours"), and "Room for 3 more members." They are the same membership
  the "on" position already shows from the buyer's side, and they go into what is sent to the
  reviewers together with part 13 (part 20). Nothing new is risked by them.
- **In "use only" and in "off":** none of those three is there. What is left says who pays
  her and lets her stop it. The one line that names a price is how her offer stands; it is
  there for the same reason a member always sees what he is paying for.
- **In every position:** no word and no link points to the website; the two links to Contacts
  are left out, not replaced. Nothing is about a project, a contribution, a diary or a tip:
  the three website files were read for it and hold none, and the check script looks at every
  answer. The preview's "After our fee…" is Connect's own fee to the host, not a store's
  matter.

If a store objects all the same, the switch goes to "off" and a host keeps exactly: see,
pause, end.

### 5. The check script

`scripts/app-host-membership-check.ts`, built like `app-membership-check.ts`: against a
database of its own whose name ends in "_check", with Stripe's test mode, turning the apps'
switch itself (it is born "off") and putting every switch back.

1. **Who may ask.** Nobody signed in; a browser; a person who is no host; another host asking
   for Maya's member (the same "not found" on every step).
2. **Reading, in "on".** Her offer, room and members say what the website's Hosting page says
   for the same state, read from the real page.
3. **The preview.** A first offer; a lower price with a paying member (the same figures as
   the website's page, "about … less for you" among them); "nothing to save"; a price above
   her regular one, and one that is not a number, refused in the server's sentence.
4. **Saving.** With the mark: saved, and the website's page shows it. With no mark, and with a
   mark from before she invited someone: refused, nothing saved. (The mark is made from her
   offer, her hours, her regular price and each member's standing, `offers.ts:95`; a member's
   own cancelling is not in it, so that is not the case to play.) Switching off: an
   invitation taken back, Ben's renewal stopped, his paid month untouched.
5. **Pause and undo.** "Pause after this month" with no question; "Undo"; "Undo" with no room;
   "Undo" while Ben has an open bank dispute (the neutral sentence, with neither "bank" nor
   "dispute" in it); "Pause now" asked once more first with nothing done, then done.
   *Cannot cover:* a renewal that really failed at Stripe. The month to pay is written into
   the database, as part 13's script does; the real thing is `membership-check`'s.
6. **End.** Without "sure": the question, nothing done. With it: ended, his coming member call
   cancelled, his unused time owed back to his card, and the same emails queued as when the
   website's function ends a twin of his. Pressed again: "not found". He is gone from the
   list.
7. **An offer of less time,** taken back both ways, and with an id that is not the open one.
   *Cannot cover:* making the offer, which is the cut in hours (part 15); it is written into
   the database, as part 13's script does.
8. **Paused with an account.** With Ben's account and, for another member, with Maya's: the
   same sentence in both rows; only "End membership"; "Undo" and "Pause" refused in the
   money function's sentence. Maya paused: the reading answers with no button, and every
   step is refused as "paused".
9. **Gone from the list:** a member who cancelled within 14 days; a membership ended by a bank
   dispute.
10. **Never sent.** Every answer of this part is searched: no account id of anyone, no email
    address, no "bank" or "dispute", nothing about a project, a contribution, a diary or a
    tip.
11. **Every address in each position of the switch,** with the founder's switch for Maya and
    her own offer on and off. In all nine rounds reading, pausing and ending work. In "use
    only" and "off": the preview, the save, "Undo" and the take-back are refused as switched
    off, and the reading holds no form, no "Undo", no take-back and none of the offering
    sentences. In "on": nothing is refused as switched off, and each step is the money
    function's own to take or refuse.

**What the script cannot cover at all.** Time really passing: a month's end is played by
moving dates in the database. Two presses in the same instant, one on the phone and one on
the website: the locks are the money functions' own, and `membership-check` plays them. "Not
known": a 503 cannot be brought about from outside without breaking the server; it is the same
few lines as part 13's. And the screens themselves.

**Beside it.** `host-words.test.ts`; `rules.test.ts` grows by the three names in each position;
the app's own type check and tests. `membership-check`'s source checks are brought up to date
(point 5 of section 1). `membership-journey-check`, `app-membership-check` and
`member-calls-check` run unchanged and must pass. Then the walk on the test phones, with
pictures: her membership in "on" with the form, the preview, saving, each kind of row, "Pause"
and "Undo", "Pause now" with its question, "End membership" with its question, a row paused
with an account; and the same screen in "use only" and in "off".

### 6. What is not built in this part

- **Inviting, the open invitations, taking one back:** part 17. Until then the app counts
  them and offers no way to them.
- **Cutting hours, and making an offer of less time:** part 15.
- **What a host earns from members, money she owes back, a bank dispute's page:** parts 16,
  16b, 16c. **A notification** when a member joins or cancels: part 12; the emails go as
  today.
- **Changing or switching off the whole offer in "use only" and "off"** (question 2).
- **Asking Stripe afresh whether her payout account is ready** each time the screen is read.
  The website's Hosting page does (`host/page.tsx:125`); the app reads what is stored, and the
  saving step refuses in the server's sentence if it is not. Part 14b owns the payout account.
- **A screen that refreshes by itself.** The website's page does not either.
- **Anything the website does not have:** a history of ended memberships, a member's photo or
  rating in the list, a page for one member.
- Nothing on the home page, no migration, no change to a money function or to the turn of the
  switch.

**One build or two?** One. This part is about half of part 13: it starts no payment, opens no
card sheet and adds no migration. But it is built in this order, and the first step is checked
alone before the second begins: first the three shared files with the website moved onto them
(`host-words.test.ts`, `membership-journey-check` and `membership-check` green, and nothing
else touched); then the rule, the addresses and the check script; then the screens. If the
first step turns out larger than it looks, it can be a pull request of its own, since it
changes nothing a person can see.

### 7. Questions for the checker

1. **Decision 2 is changed. Is this the reading you want?** In "use only" and in "off" Maya
   sees how her offer stands and her members, and has "Pause" and "End membership". Nothing
   else of this part answers her there. The plan had said: no screen at all.
2. **Should Maya be able to switch her whole membership off from the app in those two
   positions?** It stops every renewal and every new joining at once, and charges nobody.
   It is left out, because the plan does not name it and pausing each member already stops
   every payment; it would cost one more button and the preview in those positions. Say if it
   is wanted.

## Astra's check of the code-level plan (29 November 2026): ready with changes, worked in

Astra read the code-level plan against the code and answered "ready with changes". Every point
below is taken. Most concern the app and are built with the second piece; where a point touches
the first piece, it says so.

**The checker's answers to the two questions of section 7.**

1. *The changed decision 2 is the reading wanted.* In "use only" and in "off" a host sees how
   her offer stands and her members, with "Pause" and "End membership", and nothing else.
2. *Switching her whole membership off from the app in those two positions is not built.*

**The eight points that must be put right.**

1. *"Pause now" is bound to the payment Maya agreed to.* A month can move on between the
   question and her "yes". So the question carries the month's id, and the step is told what
   she agreed to; if either changed, nothing is done and she is asked afresh. The website,
   which sends neither, behaves as before. Taken; second piece.
2. *The app's "End membership" can never take back an invitation.* If Ben's card step lapses,
   the very same membership is an invitation again, and the website's function would take it
   back. The app's step is for a member only, checked under the lock, and answers "not found"
   otherwise. The question names the member. The website keeps its behaviour. Taken; second
   piece.
3. *Taking back an offer of less time needs a clear choice.* The app must send the offer's id
   and a real "true" or "false" for "keep"; a missing value is refused, never read as "pause".
   The same strictness for "sure", and for "on" when saving. And before Maya pauses Ben while
   he has an unanswered offer of less time, she is told that the pause closes that offer and
   "Undo" does not bring it back. Taken; second piece.
4. *The app says only what the server knows.* After "End membership" and "Pause now" the app
   gets a short sentence ("The membership has ended.", "They are paused now."), because the
   giving back and the emails follow afterwards and are not certain at that moment. The website
   keeps its sentences. An answer that is lost or cannot be read is "not known": the app reads
   again, and never sends the step a second time. Taken; second piece.
5. *In "use only" and in "off" her offer's standing is a short sentence without a price:* "Your
   membership is on", "Your membership is switched off", or "You do not offer a membership".
   Each member's own terms stay on their row. This holds for every answer, also the list that
   comes back after "Pause" or "End". The fact "You chose "Pause after this month"" is sent
   apart from the "Undo" button, so it stays where the button does not. Taken; second piece.
6. *Two gaps in what is kept from a host.* The email about a membership that a bank dispute
   ended tells the host the reason today, on the website too: the host's copy gets neutral
   words (a narrow exception to "the emails go as today"). And a member who saved an email
   address as their name is "A member" in the app. Taken; second piece.
7. *Someone who is no host, and the switch as it really stands.* Every address asks on the
   server for a host profile, and answers "not found" without one. Every address reads the
   apps' switch as the founder's switch leaves it: with memberships off for everyone, the app
   is in "off". A host who is only left out of the founder's list is a different case, and is
   tried on its own. Taken; second piece.
8. *The whole source check of `membership-check` is brought up to date,* not only the count of
   actions. Taken. In the first piece: the new steps are recognised, the two files of actions
   and the seven guarded actions (Contacts' two among them) stay, and every "only answers a
   post" stays. In the second piece: the app's `/change` address, whose reading only previews
   and whose post saves.

**The smaller points.**

- *Whether her payout account is ready is what was last known.* The website's Hosting page
  goes on asking Stripe afresh. The app reads what is stored, with a read that writes nothing,
  and says it as last known. Taken; second piece.
- *The website's preview keeps what it has:* anyone signed in may open it, a refused save comes
  back to it with its signed sentence, and "End membership" needs its tick. Taken; kept in the
  first piece. The app's preview is for an account that is not paused, on purpose.
- *A price typed with more than two decimals* (a phone's text field can send "7.505"): what
  the server makes of it is written down, and the price shown before saving is tried. Taken;
  second piece. The website's handling does not change.
- *Both of the app's screens are registered with the signed-in part of the app,* like part
  13's. Taken; second piece.
- *Taking an offer back and keeping the member* checks that memberships are open and that
  there is room; it does not run the bank-dispute check of "Undo". It stays behind
  `host_sell`. Taken; nothing changes.

**The cases added to the check script** (all taken; second piece).

1. *The limits of an offer.* A price under her regular one that makes a month cost more than
   the highest a month may; more time than her hours hold; a lower price when there is no room
   to spare. The first two are refused, at the preview and at saving. The lower price can be
   saved. A mark made for other terms saves nothing.
2. *Two members, one of whom cancelled or said "No thanks".* A step acts on the named row only.
   "Undo" clears only Maya's own stop. A "No thanks" stands.
3. *Ben's month held, paid, waiting for its payment, or at his first card step.* The time left
   is right for a held month. "End membership" lets a hold go, or owes back the paid time he
   has not used. Only an open renewal has "Pause now". Ending a first joining sends no email
   about an ending.
4. *A preview is open when the apps' switch is turned off, and Ben has an unanswered offer of
   less time.* The old "Save", "Undo" and both take-backs are refused. "Pause" and "End
   membership" work, and what they answer holds only the restricted sentences.
5. *An invitation, an ended membership, another host's, and an id that does not exist,* sent
   to a member's step: the same "not found", also before the question of "End membership". A
   host who is not paused can end her member who is paused with an account. A paused host has
   no button, and every step refuses her.
6. *"Save" or "End membership" goes through and its answer is lost or cannot be read.* The
   phone says "We could not confirm what happened", reads how things stand, and does not send
   the step again.

**Two pieces.** Astra asked for the build in two pieces that are checked one after the other:
first the website's move onto shared code, then the app. Taken: the first piece is below.

## As built, first piece (29 November 2026)

The website's move onto shared code, and nothing else. Nothing for the phone app is built: no
address under `src/app/api/app/`, nothing in `mobile/`, no change to `mayInApp`. No migration,
and no change to any money function.

**File by file.**

- `src/lib/membership/host-words.ts` (new): `HOST_WORDS`, every sentence of the website's
  three host files. A sentence with stressed words or a moment in it is given in parts. The
  points of the preview are two lists (`offPoints`, `changePoints`), which also decide which
  point is there.
- `src/lib/membership/host-words.test.ts` (new): each sentence pinned as the pages had it, in
  every variant, written from the pages before they were moved.
- `src/lib/membership/host-page.ts` (new): `gatherHostMembership` (whether memberships are
  open for her, her offer and what a month of it costs, the room line's figures, why she cannot
  offer one, the form as it stands, the invitations' number, and each member's row with its
  facts and its buttons) and `gatherOfferChange` (the typed price turned into cents, what the
  change does, every figure of the preview, "about … less for you" among them, and what "Save
  this change" hands back). The list of times a membership can include is here too. It only
  reads.
- `src/lib/membership/host-steps.ts` (new): `saveMembership`, `pauseMember`, `undoPause`,
  `endMember`, `takeBackOffer`. Each calls its one money function and gives back the
  website's sentence. The check of the tick "End it for good" is in `endMember`; the look
  that chooses among the three sentences after a pause is in `pauseMember`.
- `src/app/host/membership.tsx`, `src/app/host/membership/page.tsx`,
  `src/app/host/membership-actions.ts`: they read from `gatherHostMembership` and
  `gatherOfferChange`, write from `HOST_WORDS`, and call the steps. Forms, hidden fields,
  redirects, signed sentences and return addresses, `requireUser` on the page and
  `requireActiveUser` on each action, and the required tick are as they were.
- `scripts/membership-check.ts`, its source checks: the scanner recognises an import of a
  host's step. The host's files that may reach the changing code are now the two files of
  actions (Contacts' and the membership's); her two pages no longer reach it at all, because
  they read through `host-page.ts`, so they left the list, and one that reached it again would
  fail the check. The seven guarded actions are counted by a money function's name or a
  step's. One check is new: `host-steps.ts` has five steps, and each calls its one money
  function (the old check saw that name inside the action). The check that no page can start
  a change also names the five steps. Every "only answers a post" is as it was.

**How it was made sure that the website is unchanged.** Besides the pinning test, the three
files as they were in git and as they are now were drawn side by side by a throwaway
comparison (deleted afterwards), with everything they read played the same for both: 1,728
drawings of the "Membership" part (2,880 different member rows between them: every standing,
every kind of month, every stop, with and without an offer), 908 drawings of the preview (every
kind of change, and what an address can carry), and 98 presses of the five buttons. Compared
were every element, attribute, word and form action, every read and every call of a money
function in its order, and where each press sends the browser. The first run found one
difference, since put right: with a time of 0 minutes, which no offer can have, the sentence
"Your regular price for … is …" was missing. After that: none. One thing differs that nobody
can see: a sentence that the page used to put together from several pieces of text is now one
piece, so the invisible marks the server writes between such pieces are gone.

**Not as written, and why.**

- *Four of the website's own ways around stay on its pages,* not in `HOST_WORDS`: the two
  links to Contacts (as the plan says), and also the link back "← Hosting, Membership" and the
  browser tab's title. The app has no use for them.
- *The look after a pause.* The pause is saved first, and how it stands is looked up after,
  to choose the sentence. A look that fails answers "Done. Their renewal is stopped…", as
  before. One case is new: if the look broke before it was even sent, the website used to
  show an error page; it now gives that same sentence. It cannot happen in practice.
- *The source check has a shorter list and one new check,* as said above. No check was
  loosened to make it pass.

**For the second piece.** Each step takes its values as one named set, so the app's needs
(the month "Pause now" was agreed for, the member-only "End membership", the short sentences)
can be added as values the website does not pass. None is there yet.

**Checks.** `npm run lint`, `npm run typecheck` and `npm test` pass. The check scripts were
not run by the builder: `membership-check` and `membership-journey-check` are the checker's
to run, and are the proof on the real pages.

## As built, second piece: the app (29 November 2026)

Written by a second Claude on the founder's API credits, which ran out near the end of that
run (everything was written and its unit tests passed; the check script had never run and this
section was missing). The plan's builder finished it in the desktop session: ran the check
scripts, fixed what the first runs showed, and walked it on the Android test phone.

**The rule.** `mayInApp` (`src/lib/app-door/rules.ts`) has three more names. `host_see` (her
offer's standing and her members) and `host_stop` (pause, end) are allowed in every position
of the apps' switch. `host_sell` (seeing what a change to her offer does and saving it,
"Undo" of her own pause, taking back an offer of less time) only in "on". Every address asks
it before anything is read or done, with the founder's own memberships switch ruled in first.

**The addresses** (`src/app/api/app/host/membership/`), each on the shared steps of the first
piece (`src/lib/membership/host-steps.ts`):

- `GET …/membership`: her offer and her members (`src/lib/app-door/host-membership.ts`). In
  "use only" and "off" the answer holds one short sentence about her offer ("Your membership
  is on.", "… is switched off.", "You do not offer a membership.") with no price, no form
  and no "Undo"; each member's own agreed terms stay on their row.
- `GET …/change`: what a change would do, before anything is saved. `POST …/change`: saves it,
  only with the mark of what the preview showed.
- `POST …/members/[id]/pause`, `end`, `undo-pause`, `take-back-offer`.
- Someone who is no host, somebody else's member, an invitation and an ended membership all
  answer "not found". A refusal comes in the server's sentence. An outcome that is not known
  is a bare 503: the app says "could not confirm" and reads again; it never repeats the press.

**Astra's eight points, as built:**

1. *"Pause" is bound to what she confirmed.* The question carries the month and the effect
   ("after this month" or "now"); `stopRenewal` is handed both and compares them once its
   locks are held (`expected`). If either moved on, nothing changes: where the pause as it
   stands now needs a question ("Pause now", or a pause that closes an open offer of less
   time), she is asked that question afresh; where it needs none, the press is refused
   ("moved on") and her screen is read again. The website passes none and behaves as before.
2. *"End membership" from the app can never take back an invitation:* `endByHost` has a
   member-only option, looked at on the locked row. The question names the member.
3. *Strict values:* a real yes (`sure: true`), a real choice for taking back an offer of less
   time (`keep` true or false, and the offer's id), a real on or off for saving.
4. *Short sentences for the app* ("The membership has ended.", "Their renewal is stopped.
   They are paused when this month ends.", "Your pause was undone."); the website keeps its
   own.
5. *The restricted positions* have their own short standing sentence (above).
6. *Two privacy gaps closed.* A host's copy of the email "the membership has ended" no longer
   names a member's bank dispute: it says "it could not go on" (the member's copy keeps the
   reason). **This changes one email on the website too.** And a member whose account name
   looks like an email address is shown to the host as "A member" in the app.
7. *A host profile is required on the server* for every address; the check script plays the
   founder's switch globally off as well.
8. *The source checks of `scripts/membership-check.ts`* know the app's addresses: the
   address that both previews (GET) and saves (POST) is checked for exactly that, and no
   older assertion was loosened.

**The app** (`mobile/`): "Hosting: your membership" on the Account tab, for hosts only; the
screen `host-membership/index.tsx` (the offer's standing, the form, her members with their
buttons) and `host-membership/change.tsx` (the preview with "Save this change" and "Do not
change anything"); `mobile/src/lib/host-membership-rules.ts` checks the server's answers. The
app holds no rule about money or time and no sentence of its own about a membership.

**Not built:** inviting from the app (part 17); switching her whole membership off in the two
restricted positions; anything about notifications (part 12).

## Checked, and on the phone (29 November 2026)

- **Check scripts, all green:** the new `scripts/app-host-membership-check.ts` (116 checks at first, 118 after the corrections; in
  eleven parts, against Stripe's test mode: who may ask; reading in "on"; the preview and the
  limits of an offer; pause, undo and "Pause now"; an offer of less time; every address in
  each position of the apps' switch with the founder's switch and her own offer on and off;
  "End membership"; saving only with the mark; paused with either account; what is gone from
  her list; and what is never sent), the whole of `membership-check` (554),
  `membership-journey-check` (125, unchanged: the website's pages read as before),
  `app-membership-check` (97), `app-door-check` (134); lint, the type check and the unit
  tests of the website and the app. Two things in the new script were put right on its first
  runs: it makes fourteen accounts in a row and has to empty the count of sign-up attempts
  between them, and it compared the website's address inside two emails written by two
  different processes.
- **On the Android test phone, signed in as the host** (the apps' switch turned in the test
  database for the walk and put back to "off"): "Hosting: your membership" on the Account
  tab; her offer ("Your membership is on. Members pay $20.00 a month for 1 hour …"), the
  form and her member with his month. "Pause after this month": "Their renewal is stopped.
  They are paused when this month ends.", the row says the month "does not renew", with
  "Undo". "Undo": "Your pause was undone." "End membership" asks "End this membership?" and
  names him; "Not yet" changes nothing. "More time", then "See what this changes": the
  preview with its four points, "Save this change" and "Do not change anything".
- **With the switch at "use only":** the screen shows only "Your membership is on.", her
  member, "Pause after this month" and "End membership". "End membership", confirmed: "The
  membership has ended.", "No members yet."; in the record the membership is ended by the
  host and the held month was let go.
- **Not walked:** the iPhone (the same screens; the simulator is signed in as the customer),
  "Pause now" and an offer of less time (played by the check script).
- **Seen on the walk, left:** a sentence about the last step ("Your pause was undone.") stays
  at the top of the screen until the next step, also after the screen is read again. Part
  13's member screen does the same.


## Astra's look at the code (29 November 2026): "not ready", six points and six smaller

**Taken:**

1. *A pause could close an offer of less time the host never saw* (one made, or replaced,
   after her screen was read): pausing closes the open offer, and "Undo" does not bring it
   back. The pause now goes back with the offer its row showed (or that it showed none),
   and that is compared under the lock; if it differs, nothing is done and she is asked
   again, with the offer it is about. (Astra's point 1.)
2. *"Undo" on a screen left open could undo a newer pause* (she undid the first on the
   website and paused him again). "Undo" now goes back with the moment of the pause its row
   showed; another pause is not undone, and the screen is read again. (Point 3.)
3. *The preview of a change is read again when the app comes back to the front,* so it does
   not go on showing a price after the apps' switch was turned meanwhile. (Point 5.)
4. *The check for what is owed back after "End membership" was too loose:* it now asks for
   exactly the whole month. (Point 6; a defect of the check, not of the code.)
5. *Smaller:* a question the server sends back is asked only on the screen the press was made
   on; someone who is no host gets "not found" from the preview's address whatever they sent.

**Left as it is, with the reason:**

- *A press that was let in a moment before the founder turned the apps' switch* (point 2):
  as in part 13, it needs the two to meet within moments, once, on the day the switch is
  turned; what goes through was allowed when it was asked. The same for an "End" in the very
  moment the host's own account is paused.
- *A member who saved their email address as their name* is "A member" in the app, and still
  named as they named themselves in the host's emails (point 4). The website's own list of
  members shows that name too; it is the name the member chose to be seen under. Hiding it in
  the app follows the rule that no email address reaches the phone.
- *Smaller:* a completed step is not required to carry a sentence; three labels of the check
  script say a little more than they test, and there is no host without any offer among its
  fixtures; its clean-up at Stripe ignores a payment that is already cancelled; its failure
  lines print an error's own words.

**Checked again after these:** lint, the type check and the unit tests; `app-host-membership-check`
(118 checks, with two new ones: a yes to "Pause" from a screen that showed no offer, and an
"Undo" from a screen that showed an older pause); on the Android phone as the host, "Pause
after this month" and "Undo" once more.

## CodeRabbit's review (29 November 2026): ten remarks

**Taken:**

1. *"Undo" that names no pause is refused* (it was let through uncompared): the press always
   goes back with the moment of the pause its row showed.
2. *Eight checks of the script would have passed on a row that was missing altogether:* each
   now needs the row and the button to be there.
3. *A save whose outcome is not known, followed by a reading that is refused* (the apps'
   switch turned in between): the screen still says "it may have been saved".
4. *The app's check of a sentence's parts* looks at each part as the one it is drawn as.
5. *This plan's line about the pause* now says the two outcomes apart (asked afresh, or
   refused as "moved on"), and one label of `membership-check` says that it reads the source.

**Left as it is:** a reading that fails when the app comes back to the front keeps the preview
on the screen with the sentence that the server could not be reached (pressing "Save" then
would not reach it either); three wishes for the check script (the short reading compared
line for line, a hard time limit on its own requests, its clean-up at Stripe).

**Checked again after these:** lint, the type check and the unit tests;
`app-host-membership-check` (119), `membership-check --only=29`.
