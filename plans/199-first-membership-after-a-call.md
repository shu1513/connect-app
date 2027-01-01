# Plan 199: a new host is shown memberships right after a good call

Decided by the founder on 31 December 2026, over several rounds of pictures of the page after a call. This file
records what he chose, what is the builder's, and what is not built.

## The problem, in his words

> "if this is the first call the host ever had, after just signing up, the host wouldn't have know about this
> membership feature, therefore wouldn't have turned on the membership. so the host won't even see the option to
> offer this customer memberships. I wonder if there is something we can do here to ease the host into it, like a
> tutorial on video games."

Today the page after a call shows "Invite Sam Lee to my membership" only to a host who has a membership that is
on. A host who has never made one sees nothing there, and learns of memberships only if she opens the Membership
row of her Hosting page by herself.

## What he chose

Astra and the builder each drew a box. He: "I like your design better" (the builder's: one button, no "Not now" on
the closed box, no pop-up, no tour). Then, on the two ways to go on from the button (through the Hosting page, or
everything on the call page): "Draw it" for the second, and after its pictures "do the plan flow. then build it".

His own points on the pictures:

- The button of the opened box reads **"Create membership"**, not "Offer membership", and the line under the
  fields reads **"Members pay $100.00 a month and get 1 hour of talk time with me."** Both are also the words of
  the Membership row of Hosting (merged before this plan, pull request 804; plan 193's last section).
- **"Add members-only hours" stands in the box too** ("shouldn't there be 'Add members-only hours' there too?").
- **No grey line under the first button** ("the button is enough right? we don't need 'Sam Lee pays me monthly
  for call time' text right?"). The opened box says what a membership is.

## What she sees

Maya Chen has just had a call with Sam Lee. She has never made a membership.

1. She gives Sam Lee 4 or 5 stars. Under the stars a box appears with one button: **"Offer Sam Lee a membership"**.
2. She presses it. The box opens where it stands, with the heading **"My membership"** and the fields of her
   Hosting page: "Member price", with the money's sign and "per hour", started at her regular price; "Time
   included each month", started at 1 hour; the line "Members pay $100.00 a month and get 1 hour of talk time with
   me.", which follows what she types; "Add members-only hours"; and the buttons **"Create membership"** and
   **"Not now"**.
3. She presses "Create membership". Her membership is saved and is on. The box turns into the question that is
   there today: "Invite Sam Lee to be my member?", with room for a message, "Invite" and "Not now" (plan 195).
4. She presses "Invite". Sam Lee is invited, as today.

"Not now" in step 2 closes the box back to its one button. Nothing was saved. "Not now" in step 3 leaves her with a
membership and the ordinary button "Invite Sam Lee to my membership".

"Add members-only hours" opens her calendar over the call page, as on Hosting (plan 193), with what she paints set
to members only. Closing or saving it brings her back to the open box, with what she typed still in its fields.

## The rules (the builder's, unless marked)

1. **Who is shown the box.** The host of a call that took place (both joined, not cancelled), who:
   - has no membership at all, on or off. A host who made one and switched it off knows memberships: she gets
     nothing here, as today;
   - could make one now on her Hosting page: memberships are open to her (the founder's switch), her page is
     approved and has a price, her payout account is ready, her ID is confirmed, and her account is not paused;
   - could invite this customer afterwards, as far as the plain reasons go: no block either way, the customer's
     account is not paused or closed, and she is not paused for missed calls or on hold. (Rarer reasons, such as
     "only people with a confirmed ID" for a customer who has none, are said when she presses "Invite", as today.)
2. **Only after 4 or 5 stars** (told to him: "this one button appears after rating the customer"). Before she
   rates, and after 3 stars or fewer, there is no box. The box that invites to an existing membership keeps its own
   rule (shown before she rates too, gone at 3 stars or fewer, plan 124). One exception, rule 3b: the host who
   gives no stars.
3. **Ten times, then never again** (the founder, 31 December 2026; it was three at first). The box is shown while
   she has given 4 or 5 stars to a customer on fewer than ten OTHER calls. Once she has rated an eleventh call that
   well, it is gone from every page. Nothing is stored for this: it is counted from her own ratings of customers
   (never from ratings she gave as a customer), in whatever order she rated. So the closed box needs no "Not now",
   and a host who does not want memberships is left alone after ten good calls. (Astra had "Not now" and one retry
   after a repeat customer; he chose the builder's.)

   3b. **A host who gives no stars** (the founder, 31 December 2026, his own rule and his own place for it). Once
   she has left two calls without stars, the box is shown on her later calls with no stars asked, **above the
   stars**, for ten calls: from her third unrated call to her twelfth. Counted from her calls, nothing stored: a
   call counts when it is over, was not cancelled, both joined it, and she gave it no stars. Shown with no stars
   only while the stars of that call are there to press: never while the call still runs, and not on the page of
   an old call that can no longer be rated. If she then does give
   such a call 4 or 5 stars, the box stays where it is, above the stars (it does not jump under them, and it does
   not go away because her good calls are used up); 3 stars or fewer take it away, as everywhere. The builder and
   Astra had proposed one simpler rule (her first ten calls, under the stars, shown unless 3 stars or fewer); he
   kept "only after 4 or 5 stars" for a host who rates, and chose above the stars for the one who does not.
4. **Saving is the Hosting row's own saving.** The same reading and the same step as "Create membership" there
   (`gatherOfferChange`, `saveMembership`): the lowest price, "not above your regular price", room in her hours,
   and every other refusal are the server's and are said in the box, in red, with what she typed still in the
   fields. A first membership touches nobody, so it is saved at once. The box saves only a FIRST membership: if
   the reading says anything else (she made one in another tab meanwhile), or the price she typed is taken as
   another one (the website: more than two decimals; the apps: also $29.99, taken as $30.00), she is sent to the
   Membership row of Hosting, or in the apps to the screen of the change's points, which show it first, as they
   do today.
5. **After saving she stays on the call page**, and the invitation question stands open at once. Where her hours
   have no room for one more member, the ordinary button is there instead, which opens her calendar first (plan
   163). No sentence "Your membership was saved." on this page: the box turning into the question says it.
6. **No explaining text.** The closed box is one button. The opened box holds only what the Hosting row holds,
   under the heading "My membership" (a heading that names the thing and tells her nothing to do).
7. **Words.** New: "Offer {name} a membership" and "My membership". Everything else is already there ("Create
   membership", "Not now", the fields' labels, the line, "Add members-only hours"). English only until he says
   "translate".

## The phone apps

The same four steps on the app's screen after a call.

- The server tells the app that the box is to be shown, with its two new sentences. The app then asks for her
  membership form the way its Membership screen does (the same address), and draws the same fields in the box:
  price, time with "Less time" / "More time", the line, "Add members-only hours", "Create membership", "Not now".
- "Create membership" asks the server what the change would do and saves at once where it touches nobody, exactly
  as the Membership screen's button. Then the screen is read again and the invitation question opens.
- "Add members-only hours" opens the app's calendar screen with "Members only" chosen, as from the Membership
  screen. Coming back, the box is still open with what she typed.
- The new part is a field of its own in the server's answer, beside the invitation's, and only where selling
  memberships is on for the apps. An app built before this change does not read it and shows nothing, as today.
- Whether a change may be saved at once is the server's word in the apps, as on the Membership screen ("touches
  nobody"). The website's box asks in addition that it is a first membership; the app's does not see that, and
  needs not: what it would save over is a membership she made herself a moment ago, with the values she sees.

## How it is built

- The rule: `inviteAfterCall` in `src/lib/membership/after-call.ts` gains a third answer, "create", beside
  "invite" and "invited", from plain facts (`inviteAfterCallOf`), so it can be tested alone.
- The website: the fields of the Hosting row and its calendar box become two small shared pieces, used by the row
  and by the call page. The call page gets one small piece that opens and closes the box in place (as the
  invitation question does), and two actions: "Create membership" and "Add members-only hours".
- The apps: the door of the page after a call (`src/lib/app-door/results.ts`) sends the new part; the fields of the
  Membership screen become a shared piece, used by that screen and by the box.
- Checks: tests of the rule; `scripts/app-results-check.ts` gains the box for the website and the app's door; a
  real walk of the four steps in a browser and in the Android app.

## What was built, and how it was looked at

- The rule: `createAfterCallOf` and the answer "create" of `inviteAfterCall` (`src/lib/membership/after-call.ts`),
  with its facts in `src/lib/membership/first-membership.ts`.
- The website: `src/components/create-membership-ask.tsx` (the button and the form's frame),
  `src/app/host/membership-fields.tsx` and `src/components/member-hours-box.tsx` (the fields and the calendar box,
  shared with the Membership row of Hosting), the actions `createMembershipAfterCallAction` and
  `openMemberHoursAfterCallAction` (`src/app/calls/[id]/actions.ts`), and the page
  `src/app/calls/[id]/results/page.tsx`. The invitation question takes `startOpen`.
- The apps: `createMembership` in the answer of `src/lib/app-door/results.ts`;
  `mobile/src/memberships/first-membership.tsx` (the box) and `mobile/src/memberships/offer-fields.tsx` (the fields,
  shared with the Membership screen); `mobile/src/app/results.tsx`.
- Looked at for real (31 December 2026): the website at phone width in a hidden Chrome, all four steps, plus "Not
  now", a price above her regular price (refused in the box, her figure still in the field), and the calendar box
  and back with the typed price kept; the Android app on the test phone, all four steps, plus "More time" and the
  calendar screen and back. `scripts/app-results-check.ts` has a part 10 for the box (who sees it, three stars,
  the apps' switch, a paused customer, the count of three, making it, the invitation after).
- Not looked at: the iPhone app (the simulator was left to another session; the screen is the same code).

## Astra's read of the build (31 December 2026)

Six points. Five taken:

- The app's box asked the server and then saved even if she had left the screen, or somebody else had signed in,
  in between. It now stops there (the screen's watch, as on the Membership screen), and it does not open the screen
  of points over wherever she went.
- The app's form was free again before the screen had read itself anew, so "Create membership" could be pressed a
  second time. It now stays locked until the screen is read. (Pressed twice quickly on the test phone: one
  membership, saved once.)
- On the website, only "Create membership" was dimmed while saving: the Enter key could send again and "Not now"
  could close a form being saved. Both now wait.
- On the website "Not now" was a button that needed the page's script. It is now a link to the page without the
  form, so it works without it.

One not taken: the website decides "a first membership" from one reading of the database and the confirmation
mark from another, a moment apart. For the two to differ she would have to create a membership in another window
in that same moment, and what would then be saved over it is the membership she is creating here, with the values
she typed. Nothing is lost and nobody else is touched (the mark still names every member).

## CodeRabbit's read (31 December 2026)

Four points, all small, none taken:

- The same point as Astra's, above. Tried: the reading the mark is made from does not hand out whether she has a
  membership (`previewOfferChange` leaves it out), so it is no one-line change but a new field through the heart
  of saving a membership, for a case that harms nobody.
- In the apps, a price that needs her confirmation (it is rounded to whole cents) goes to the screen of points, and
  after saving there she comes back to the "Invite …" button, not to the open question. One more press; the plan
  says so for this rare case.
- If the membership is saved and the screen then cannot be read again (no connection in that second), the form
  comes back with a notice; pulling the screen down, or opening it again, shows the invitation. Not worth a state
  of its own.
- On the website, the fields and "Add members-only hours" are not dimmed during the second the form is saved.
  Typing then changes nothing that is saved, and the page is drawn anew when the save is done. Dimming them means
  a frame around the fields that older Safari lays out differently.

## The same button on the page about a person (the founder, 31 December 2026: "Add it")

He asked what "not built: the same button on the people list" meant, saw it in pictures (a host who closed the page
after her call does not meet the button again), and said: "Add it".

- **Where.** On the page about one person she was the host for (website `/contacts/<person>`, the apps' screen
  about a person), in the place where a host who has a membership sees "Invite Sam Lee to my membership". Same
  words, "Offer Sam Lee a membership", and the look of that other button (an outlined one: this page has no
  one loud button).
- **What it opens.** The same form, in place, with "Add members-only hours", "Create membership" and "Not now".
  Made, she is back on that person's page with "Invite Sam Lee to be my member?" open.
- **Who sees it.** A host with no membership at all who could make one now and could plainly invite this person
  (the same facts as after a call), beside a person who stands nowhere with a membership of hers. No stars are asked
  of this one person: "Invite Sam Lee to my membership" asks none on this page either.
- **When it stops.** Through her first ten good calls (4 or 5 stars from her), as after a call: after an eleventh,
  it is shown nowhere, and a host who does not want memberships is left alone. (After a call the count leaves out
  the call being rated, which is the tenth at most; here all are counted, so "ten or fewer".) For a host who
  gives no stars it stops in the same way after the twelve unrated calls of rule 3b: with a thirteenth, it is gone
  here too.
- **How it is built.** One box for both pages: `src/components/first-membership-box.tsx`. One saving for both:
  `src/lib/membership/first-membership-step.ts`. The rule: `createForPersonOf` and `firstMembershipForPeople`
  (`src/lib/membership/after-call.ts`). The page's two actions: `src/app/contacts/actions.ts`. The apps:
  `createMembership` beside a person in the answer of `/api/app/contacts` (`src/lib/app-door/people.ts`), drawn by
  the same `FirstMembership` as after a call (`mobile/src/app/contacts.tsx`).
- **Checked by** `scripts/app-people-check.ts`, part 9b.
- **Astra's read of this part** (31 December 2026): two points, both about speed, both taken. A host whose
  membership is switched off no longer has her whole Hosting row read each time her list of people loads (one small
  reading of her offer comes first). And her good calls are counted by way of her own calls, which the database
  finds by their host, instead of looking through everyone's ratings.
- **CodeRabbit's read of this part**: one point, taken. Part 9b of the check script is skipped, and says so, where
  Stripe is not set up (nobody can offer a membership there), as the script's part about inviting already is.

## Ten calls, and the host who gives no stars (the founder, 31 December 2026)

Rules 3 and 3b above, as he chose them. How they are built:

- **The counts.** `FIRST_GOOD_CALLS` is 10. `firstMembershipRead` (first-membership.ts) now also says how many
  calls of hers she left without stars (over, not cancelled, both joined, no stars from her), in the same round of
  readings as her good calls. Nothing new is stored.
- **The rule** is two plain functions in after-call.ts: `createAfterCallOf` (whether the box is shown) and
  `leavesCallsUnrated` (two calls left without stars, and not yet twelve: then the box stands above the stars).
  Her whole Hosting row is read only once the cheap facts say the box would be shown.
- **The website's page after a call** draws the one box in one of two places: above the stars when the answer says
  `above`, under them otherwise. **The apps** are told with `createMembership.above` (sent only when true; an app
  from before it draws the box under the stars).
- **The page about a person** stops after ten good calls, and after twelve calls left without stars.
- **Checked by** the tests of after-call.ts and of the apps' reading; `scripts/app-results-check.ts`, part 10
  (nine and ten good calls; one, two, eleven and twelve calls left without stars; a cancelled call and one the
  customer never joined do not count; 5 stars keep it above, 3 take it away); `scripts/app-people-check.ts`, part
  9b; and a real walk in a browser: nothing with one call left unrated, the button above the stars with two, a
  real press on 5 stars (stays above), on 2 stars (gone), the form opened above the stars, "Create membership",
  and the same call for a host who rates (button under the stars). On the Android test phone too: above the empty
  stars, still above after a press on 5 stars, and under the stars for a host who rates. (The iPhone app was not
  looked at: the same screen code runs on both.)
- **Not built:** after "Create membership" the invitation's question stands in the invitation's own place, under
  the stars, also where the button stood above them (one place for the invitation everywhere).
- **Astra's read of this part** (31 December 2026): three points, two taken. Taken: with no stars given, the
  button is shown only while the stars can be pressed (it could have stood on the page of a call still running);
  and a call counts as over once its booked end has passed, not only once its room is written down as closed, a
  few minutes later. Not taken: the calls left without stars are her OTHER calls, not only the earlier ones, so
  the page of an earlier unrated call can show the button too while its stars can still be pressed. Counting only
  earlier calls would keep the button on those pages for good; counting all of them is what lets it stop for
  good after twelve.

## What is not built, and why (kept up to date)

- **Remembering "Not now" across devices, or whether she ever opened the Membership row.** The count of ten good
  calls does the job without storing anything.
- **Counting how often she really saw the button.** "Ten times" is ten calls, not ten looks: opening one page twice
  uses up nothing, and nothing new is stored.
- **A host who rates some calls and leaves others.** She is counted by both rules at once, each by its own calls;
  no third rule for her. (Her unrated calls never run out faster because she rated others.)
- **Teaching other features the same way** (Astra's idea: notes after a repeat call, members-only hours when the
  first member joins). Not asked for.
- **A change that touches somebody, or a price taken as another one, shown inside the box.** The first cannot
  happen for a first membership and the second is rare; both go to where they are shown today.
- **Translations** of the two new sentences: they wait for his "translate".
- **Before launch:** nothing is kept for app builds from before this change; no app is in a store yet.

## Astra's check of this plan (31 December 2026)

Eight points; six taken, two were in the plan already and are now said plainly.

- Taken: the box saves only a first membership (never over one made meanwhile); an approved page is asked for;
  no box where this customer plainly could not be invited; the count of three goes by her ratings of customers
  only and does not depend on the order she rated in; a price taken as another one is shown first, as today.
- Already there, now explicit: the apps get the new part as a field of its own; after saving, both the website
  and the apps are told to open the invitation question.

