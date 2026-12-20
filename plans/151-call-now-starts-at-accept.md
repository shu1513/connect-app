# Plan 151: a call now starts the moment she accepts

**Status:** part 5 ("Call now" in the box, with no tick box) is being built first: the
founder said "Add and build it" on 19 December 2026. Parts 1 to 4 are a plan only: the founder
has not yet said "build it" for them, and one point below still waits for the founder's answer
(see "Whose decision each point is").

Asked for by the founder on 19 December 2026, looking at the paragraph in the "Available now"
box on a host's page: "this text is unnecessary and I do not understand 'the call starts a
minute after they accept'? I thought that when someone calls someone live with online now and
call now, it functions like a phone call, it rings on the other person's end, and as soon as
the other person accepts, both people would be talking like facetime. It should be like that
if it isn't right now."

**Added the same day, part 4 (hanging up):** the founder asked how a call now ends when someone
leaves the room, and then: "what if someone thinks that leaving the room is the same as ending
the call. that is a common easy to think that way and the result would be horrible". Claude
proposed the two points of "How a call now ends" below; the founder: "Add to plan 151".

## How it is today

Sam presses "Call now" on Leo's page, ticks the box about his card and sends the request.
Leo's side rings for up to 2 minutes. Leo presses "Accept". Then:

1. The call is made with its start **60 seconds after** that press
   (`NOW.startAfterSeconds` in `src/lib/booking/now-rules.ts`, used by `instantStart` and
   `latestInstantStart`).
2. Leo is taken to the call page. Sam's waiting page asks the server every 2 seconds and takes
   him there too.
3. Each of them sees "Check your camera and microphone, then join" and must press **"Join
   call"**. In the phone apps there are two presses: "Go to the call" on the call's page, then
   "Join call" on the check screen.
4. Once both have pressed, they see and hear each other. A small clock says "Starts in 0:45".
5. Until the start Sam can still cancel for free.

**Where the minute comes from.** From plan 7 (`plans/07-available-now.md`, decision 2): money
was held on the card at the moment she accepted, and the bank needed time to answer before
anyone entered. Since plan 85 a call now is paid after the call and nothing is held when she
accepts, so that reason is gone. The older call now with a chosen length is left only for
hosts with no price, where no money is held either.

## How it will be

1. Sam sends the request. His screen says it is asking Leo, as today.
2. Leo's side rings, as today. He presses "Accept".
3. **Leo is in the call at once**, camera and microphone on. No check screen, no "Join call".
4. **Sam's screen turns into the call two or three seconds later**, camera and microphone on.
   He presses nothing.
5. The call's start is the moment Leo accepted. There is no "Starts in".

What goes from the screens: the paragraph in the "Available now" box on her page (her price
and the "Call now" button stay), and every "starts a minute after they accept" and "about a
minute later", on the website, in the phone apps and in the email.

## How a call now ends (part 4)

**Today.** The red button opens two choices: "Step out. You can come back." and "End call now,
for both." (plan 116). Sam picks "Step out", or closes the page, and thinks the call is over.
It is not: Leo reads "Sam has left the call. They can come back until the call ends." Nothing
is charged for that time, but Leo still counts as in a call and nobody else can call him,
until he ends it himself or the part the call is in runs out (up to 15 minutes at first, up to
an hour later). The app ends a call now by itself only when both have been gone for 2 minutes
(`endLeftCalls` and `BOTH_GONE_SECONDS` in `src/lib/booking/pay-after.ts`).

**How it will be, for a call now:**

- **The red button hangs up.** One press ends the call for both. No choices, no "Step out".
  What comes after the end (stars, tip, the report question) stays as it is.
- **One person gone ends the call.** Sam closes the page, or his connection is lost. He has
  **30 seconds** to come back. After that the call is over for both, and both are free again,
  Leo after his break. In those 30 seconds Leo reads one short line with the seconds running
  down. A connection that drops and comes back by itself within that time is not a leaving.

A booked call keeps its two choices and its fixed end: there the time was booked, and stepping
out and coming back is what people expect.

## "Call now" in the box, with no tick box (part 5)

**Asked for by the founder on 19 December 2026**, looking at the step "Call Leo Park now": "Do
you see the amount of text we have here? it scares people off. also, I thought that we decided
at some point that we don't use the tick box for the agreeing to keep credit card thing
anymore, just like Amazon." And then: "for someone who doesn't have a card saved on file, he
needs to enter his card before he can call the online host now in a user friendly, intuitive
way yes?" Claude described the box below; the founder: "Add and build it". **Built first**,
before parts 1 to 4, because part 1 changes the same sentences.

**Today.** Sam presses "Call now" on Leo's page and comes to a page of its own: the price, a
list of eight points, a tick box with a long paragraph, and "Save my card and ask now". Then a
second page where he types his card. The card is kept for that one call and deleted after it.
The saved cards of plan 121 are not used. Plan 121 said "A call now has no tick box either"
(its decisions 13 and 14) and left it for a later round. This is that round.

**How it will be.** Sam presses "Call now" in the "Available now" box on Leo's page. The box
opens in place, as the box under a chosen time does (plan 122). It shows:

- the price, as the box shows it today, and "Nothing is charged now. Your card is charged
  after the call."
- "Full details", closed: the points of today's list.
- his card: "Visa ending 4242 · Change" if he has a saved card; otherwise the card field
  (number, expiry date, security code, postal code) and "Your card is saved for your next
  calls."
- "Card terms", closed: what pressing the button allows.
- the green button "Call now".

One press sends the request and takes him to the waiting screen of today ("Asking Leo…").
There is no page of its own, no tick box and no list to read. The paragraph under "Available
now" on her page goes too (what it says is under "Full details").

**The card.**

- **A card typed here joins his saved cards**, like a card typed for a booked call. Until now
  it was a card of that one call. So a call now gets a new wording version
  (`PAY_AFTER_CARD_VERSION`), and only a request made under it saves the card.
- **A saved card is still checked with the bank when he asks** (plan 85, decision 3; plan 121,
  decision 14). He types nothing. If the bank wants him to approve it (common in the United
  Kingdom and Europe), the bank's own window opens right there. If the bank says no, he reads
  "This card could not be checked. Choose another card." under the card, in the box.
- **A prepaid card cannot pay for a call now** (plan 85, decision 9). A saved prepaid card is
  shown and cannot be chosen. A prepaid card typed now is refused with the sentence of today,
  in the box, and he can type another. It is saved all the same: he was told so when he
  pressed, and it can pay for a booked call.
- **A card that still owes for a call now** is refused as today (plan 85, decision 10).
- All four things the card step does for a call now stay (plan 121, "A call now"): the card's
  kind and Stripe's mark are written on the request, from what Stripe says at that moment.

**The agreement.** Pressing "Call now" is the agreement, as pressing "Request to book" is for
a booked call. The version of the words and the moment are recorded with the request, as the
tick was. Under "Card terms", for a card typed now:

> By pressing "Call now" you allow Creator Blvd to save this card for your future calls and to
> charge it $2.67 a minute ($40.00 per 15 minutes) for the time you and the host are both in
> the call. Nothing is held on it when you ask or when the host accepts. The call has no fixed
> length. During the call your bank is asked, without asking you again, to hold the price of
> each part of the call (the first 15 minutes, then each further hour). After the call your
> card is charged for the time you were both in it, also for a part your bank was not asked
> about during the call. If a payment does not go through, you owe that amount, and you cannot
> ask for or book a new call until it is paid. You can remove the card at any time under "Your
> cards" in your account. Where you have a 14-day right to cancel (United Kingdom and Europe),
> you ask for this call to take place right away, also within those 14 days, and know that the
> right ends once the call has taken place.

For a saved card it begins: 'By pressing "Call now" you allow Creator Blvd to charge your Visa
ending 4242 $2.67 a minute…'.

**Someone not signed in** who presses "Call now" signs up first and comes back to the open
box, as today he comes back to the page.

**A host who charges nothing** (a call now with a chosen length): the same box with no card.

## What stays exactly as it is

- Leo has 2 minutes to answer. No answer: the request ends and nothing is charged.
- Sam can take the request back for free while it rings.
- The step where Sam ticks the box about his card.
- Sam pays for the time both were in the call, by the minute. Seconds in which only one of
  them was there are not charged.
- A call now ends 2 minutes before the next thing either of them is taken for, is never fixed
  when it could not run 5 minutes, and "Available now" goes off 10 minutes before a booked call.
- The ringing on Leo's side, and its second alert.
- Booked calls: their room opens 5 minutes early and they keep the check screen and "Join call".
- A call from "Available now" never counts as a missed call for the host (plan 99).

## Whose decision each point is

**The founder's (19 December 2026):**

- A call now works like a phone call: it rings, and as soon as she accepts both are talking.
- The paragraph in the "Available now" box is unnecessary.
- Someone who thinks that leaving is the same as ending must not leave a call running. The
  two points of part 4 were Claude's proposal; the founder said "Add to plan 151".
- The step before a call now has too much text, and "it scares people off". No tick box, as
  at Amazon (decided for booked calls on 14 December 2026, plan 121).
- Someone with no saved card types his card before he can call, in a simple way. The box of
  part 5 was Claude's proposal; the founder said "Add and build it".

**The builder's (Claude's), each open to the founder:**

- **The free cancel after she accepts ends** (built in part 1). Until part 1 Sam had the
  minute between "Accept" and the start to cancel for free. With no minute the call has
  started when she accepts, as on a phone. He can still end the call at once and pays only
  for the seconds both were in it. This follows from the founder's rule (a call now works
  like a phone call) and was told to the founder on 19 December 2026 before the go-ahead to
  build parts 1 to 4; the founder did not answer the point itself, so it stays open to them.
  The Payment terms said "cancel for free until the call starts" (section 4a.2); the draft
  of 19 December 2026, which nobody had been shown yet, now says it as built.

- **Every call now loses the minute**, also the older kind with a chosen length (hosts with no
  price). One rule, not two.
- **Straight in only from the ring.** Leo goes straight in from his "Accept" press, Sam from
  his waiting page, once. Whoever opens the call's page later (left and came back, or opened
  it on a second device) sees "Join call" as today. A camera never switches on because a page
  was opened.
- **The check screen is the safety net.** If the browser or phone refuses the camera or the
  microphone, a device fails, a face check is due (plan 62), or the server says no, the person
  sees the check screen of today and its sentence. A call that is connected counts for the
  payment even with no sound, so a person must be able to put it right.
- **Sam is told before he asks** that he will be in the call at once with camera and
  microphone on: one line of the list on the step with the tick, in place of "the call starts
  about a minute later".
- **Sam's page keeps asking every 2 seconds.** No new way for the server to call his page. So
  he arrives two or three seconds after Leo.
- **The "accepted" alert on Sam's phone** is good until the call's start today. With the start
  at "Accept" it would be thrown away unsent. For a call now it gets 2 minutes.
- **30 seconds** (part 4). Shorter, and one bad moment on a train ends a call. Longer, and Leo
  waits for nothing. The helper looks every 5 seconds, so it is 30 to 35.
- **Part 4 is for the call now with no fixed length** (every host with a price). The older
  kind with a chosen length (hosts with no price) has a fixed end like a booked call and keeps
  the two choices.
- **Counted only once both have been in the call**, as today's 2-minute rule is. A customer
  who never arrives is the case under "What is not built".
- **Who comes back within the 30 seconds presses "Join call"** (straight in only from the
  ring).

**The builder's (Claude's) in part 5, each open to the founder:**

- **The box opens in place**, on her page, and not on a page of its own. One page less, and it
  is how booking a time works.
- **One confirming press, also with a saved card.** "Call now" opens the box, "Call now" in
  the box sends. A slip of the finger on her page does not start a paid call.
- **In view are only the price and "Nothing is charged now. Your card is charged after the
  call."** The sentence about what the press allows is under "Card terms", as for a booked
  call (the founder asked for that there on 14 December 2026). In the first proposal it stood
  above the button. The second short sentence came from Astra's read of the plan: when the
  card is charged should be in view, because no total can be.
- **A card typed for a call now is saved** like any other, also a prepaid one that is refused
  for the call now itself.
- **The bank's own window opens in the box** when a bank wants a saved card approved. Plan 121
  said he reads "This card could not be checked" then. Without the window, most people in the
  United Kingdom and Europe would type their card again for every call now.
- **A refusal is read in the box**, and the request that was begun ends in the background. He
  is not taken to the ended request's page.
- **The old address** (`/h/<handle>/now`) leads to her page with the box open.
- **A prepaid card's refusal is short in the box:** "A prepaid card cannot be used for a call
  now. Use a credit or debit card." The long sentence stays where it is kept and in messages.
- **After a bank approval that failed, the next press is a new try** (a new check at the bank,
  with the same card or another), and not a second "no" from the check that failed.
- **A call now left while the bank was asked** has no card page of its own: its address leads
  back to her page with the box open, where asking again takes its place.
- **A phone app whose owner already has five cards** is told the card is kept "for this call
  only", under a wording of its own (`PAY_AFTER_CARD_ONCE_VERSION`), and the card is then
  deleted after the call whatever has happened to his cards meanwhile.
- **A host who does not charge keeps two presses:** the length, then the box with its one
  button (and the ID check before a first free call, as today).

## What is not built, and why

- **The device's own question** ("Allow camera and microphone?") stays. It belongs to the
  browser and the phone and cannot be taken away. It comes once.
- **The step with the tick** is replaced by part 5. Sam's line about being in the call at
  once, camera and microphone on, stands under "Full details" there.
- **A tick box for the United Kingdom and Europe** (part 5). Not built unless the lawyer asks
  for it, as in plan 121.
- **Choosing a saved card without the confirming press** (part 5). See the builder's points.
- **An app that is not updated** (part 5) keeps its step and its tick box. The server sends
  it new words for that box, so that what it shows is true: the card is saved.
- **Nothing new for a customer who has walked away.** If Sam closed his page while it rang
  and Leo accepts, Leo is alone in the call, sees that Sam has not joined, and ends it; nothing
  is charged. Today the same happens a minute later. With part 4 it is one press on the red
  button. (Since part 6 the call also ends by itself a minute after its start.)
- **Both say goodbye and both leave the call open in another tab or app.** Both are still
  connected, so the call goes on and is charged, as a phone call would be that nobody hung up.
  No simple way to tell this from two people who are quiet. Not solved here.
- **No faster channel than asking every 2 seconds.** Two seconds are short enough.
- **The first 15 minutes** (the first part the bank is asked about) begin at "Accept", so the
  seconds before Sam arrives are part of them. They are not charged. Not worth a rule.

## The parts

Each part is built, tried for real, read by Astra, sent as its own pull request and merged
before the next.

1. **The minute goes.** `startAfterSeconds` becomes 0 for every call now. The "accepted" alert
   gets its 2 minutes (`src/lib/booking/emails.ts`, `noticeForCustomer`). The sentences change
   (`src/lib/booking/now-words.ts`, the email, her page on the website). A new version of the
   Payment terms for section 4a.2, and the point in `docs/for-the-lawyer.md`. Tests and check
   scripts that hold the number (`now-rules.test.ts`, `now-words.test.ts`,
   `scripts/now-check.ts`, `scripts/pay-after-check.ts`, `scripts/app-now-check.ts`).
   After this part alone a call now already starts at "Accept"; "Join call" is still pressed.
2. **Website: straight in.** From "Accept" (`src/components/now-keeper.tsx`) and from the
   waiting page (`src/app/bookings/[id]/now-waiting.tsx`) into the call with no check screen
   (`src/app/calls/[id]/call-room.tsx`), with the safety net.
3. **Phone apps: straight in.** Past "Go to the call" (`mobile/src/app/calls/[id].tsx`) and
   past "Join call" (`mobile/src/app/room/[id].tsx`, `mobile/src/room/lobby.tsx`), with the
   safety net and the permissions the check screen asks for today. The paragraph goes from the
   box on her page (`mobile/src/app/h/[handle].tsx`). The server keeps sending the box's
   `words` to apps that are already installed: without it their "Call now" button is not drawn
   (`mobile/src/lib/host-rules.ts`, `nowPayAfter`).
4. **Hanging up.** In a call now the red button ends the call for both in one press, on the
   website (`src/app/calls/[id]/call-stage.tsx`) and in the phone apps
   (`mobile/src/room/in-call.tsx`, `mobile/src/lib/room-rules.ts`). The helper's pass
   (`endLeftCalls`) also ends a call now that both had come to when one of them has been out
   of it for 30 seconds and is not in the room at that moment. The line the other person
   reads meanwhile (`src/lib/call-page/room-words.ts`). The Payment terms and the lawyer file
   if their words on how such a call ends need it. Its check script (`scripts/pay-after-check.ts`).
   Also (from Astra's read of part 1): a way to end a call now from the check screen, for
   someone who has not entered it. Since part 1 nobody can cancel after her yes, and the
   button that ends a call is only inside the call.

6. **A minute for a call nobody came to, and available again after the call** (added on 20
   December 2026, after parts 1 to 5 were merged; the founder asked for both). The helper's
   pass ends a call now one of them has not come to a minute after its start
   (`endLeftCalls`, `PAY_AFTER.noShowSeconds`). The tab or phone she accepted on makes her
   available again when the call is over (`availableAgain` in `src/lib/booking/now.ts`, the
   website's keeper `src/components/now-keeper.tsx`, the apps' `mobile/src/lib/now.tsx`).
   The line the one who stays reads gets the founder's words.

5. **"Call now" in the box, with no tick box. Built first.** Two pull requests.
   **5a, the server and the website:** `askNow` takes a saved card and asks the bank
   (`src/lib/booking/bookings.ts`); a new `PAY_AFTER_CARD_VERSION` that saves the card
   (`src/lib/booking/rules.ts`, `finishCardStep`); the words (`src/lib/booking/now-words.ts`);
   the box (`src/components/now-box.tsx`, with the form of the request box,
   `src/components/request-form.tsx`) in the "Available now" section of
   `src/app/h/[handle]/page.tsx`; the old page becomes a way to it; new tick words for apps
   that are installed (`src/lib/app-door/now.ts`); a new draft of the Payment terms (section
   2.2: a call now's card is saved too) and the point in `docs/for-the-lawyer.md`; the check
   scripts that expect the card to be deleted after a call now. **5b, the phone apps:** the
   same box on her screen (`mobile/src/app/h/[handle].tsx`), with the card parts of the
   booking box.

## What can go wrong

- **A camera on by surprise.** Kept away by "straight in only from the ring" and by the line
  Sam reads before he asks. Leo pressed "Accept" on a ringing call.
- **Sound that the browser holds back** until a press. The call screen already shows a button
  for that; it must be tried in a real browser in part 2.
- **An app that is not updated** still shows "Join call" and the old sentence about a minute.
  It works; it is only one press slower.
- **A call counted from "Accept" with a customer who is slow to arrive.** Only seconds with
  both in the call are charged, and nobody is marked as missing.
- **A red button pressed by mistake** (part 4) ends a paid call at once, where plan 116 asked
  twice. As on a phone. Sam can call again if Leo switches "Available now" on again.
- **A weak connection** (part 4) that is gone for more than 30 seconds ends the call. Both
  see that the call is over, and pay for the time they talked.
- **A card charged for an open amount with no tick** (part 5). The words are one press away
  and their version is recorded, as for a booked call. A bank dispute is answered with that
  record. The lawyer is asked (`docs/for-the-lawyer.md`).
- **A saved card that died** (part 5) is caught by the bank check at the moment of asking, not
  in the call.
- **A request that ends at the card** (part 5: prepaid, the bank says no) counts as one of the
  10 tries a day, as today.
- **A late message from the video service** (part 4) must never end a call that is going on:
  as today, the helper also asks the video service whether that person is in the room right now.

## What Astra found in the plan (GPT-6.3 Astra, 19 December 2026)

Asked before this plan was written, with the goal and the three points (minute gone, no "Join
call", sentences gone). Astra read the code and changed nothing. It agreed, and added:

- The customer's "accepted" alert would expire at once. *Taken (part 1).*
- The free minute for cancelling disappears, and the Payment terms say it. *Taken, and put to
  the founder.*
- Straight in only from the request or the acceptance, never from a reopened page. *Taken.*
- Keep the check screen as a fallback: a connected call counts for the payment. *Taken.*
- The phone apps have two presses in the way, not one. *Taken (part 3).*
- Remove the minute for the older kind of call now too. *Taken.*
- Keep the `words` field for installed apps. *Taken (part 3).*
- Three small pull requests in this order. *Taken.*

Claude read the places Astra named for the alert, the cancelling rule, the Payment terms, the
missed-call rule, the waiting page and the two check screens, and found them as Astra said.
Not looked at yet: the attendance sums line by line, and whether sound starts by itself in a
real browser and on a real phone. Both belong to the parts that touch them.

Part 4 was added after Astra's read. Astra has not seen it; it reads part 4 with that part's
code.

## What Astra found in part 5 (GPT-6.3 Astra, 19 December 2026)

Astra read part 5 of this plan before the code was written, and the code after it. It changed
nothing.

**In the plan, all taken:** the chosen card is written on the request in the same step that
makes it, so removing it from the account meanwhile does not delete it at Stripe; a request
begun with a saved card never gets a second card step for a typed one; a bank that says no is
an ended request, a bank that could not be reached is "not known yet" and the same press asks
again; a card typed for a call now joins the cards at both places where a card step can
finish; installed phone apps get tick words that say what really happens with five cards; a
refusal is read in the box and the next press uses a new key; a saved prepaid card cannot be
chosen; the chosen length survives the way through sign-up; when the card is charged is in
view. *Not taken:* how a card that Stripe says is in an unexpected state is treated when it is
deleted. That is older code and not part of this change.

**In the code, seven points. Four taken:**

- The price in the open box could differ from the price the button agrees to, if she changed
  it in the instant between two looks at her offer. The open box now draws its own price from
  the one look its button sends.
- A phone app with five cards said "this call only" under the wording that saves a card. It
  now has a wording of its own that saves none.
- After a bank approval that failed, the next press met the same dead check. It is now a new
  try.
- A call now left while the bank was asked opened, from the home page, a card form that could
  only end it. Its address now leads back to the box.

**Three not taken, each the same as a booked call since plan 121:**

- Sam types a card, signs in as someone else in another tab, and presses: the card is saved to
  the account that is signed in. One person at one browser, with his own card.
- A typed card is saved at Stripe, the answer is lost on the way, he types another card on the
  same form: the request goes out with the first. It is his card, and he agreed to it.
- A typed card is saved at Stripe, the browser never says so, and the request runs out: the
  card is deleted and not kept, though he read "saved". Less is kept than said, not more.

## How part 5a was built and checked (19 December 2026)

Server and website, one pull request. Stripe refuses a saved card's check that names both
"cards only" and "automatic payment methods"; the check names cards only
(`allowed_payment_method_types: ["card"]`, with `use_stripe_sdk` so the bank's window can open
in the browser).

Checked: type check, style check, all tests (2,620). Against Stripe's test mode on a private
database: `scripts/pay-after-check.ts` (section 3b is new: 23 checks, all pass) and
`scripts/saved-cards-check.ts`. By hand in the browser pane at phone width, signed in as a
customer with no card: the closed box (price and "Call now" only); the box opened in place; a
card typed, sent, and saved; the next time "Visa ending 4242 · Change" and one press; a card
whose bank wants approval, typed and then saved (Stripe's test window, approved and refused,
and a new try after the refusal); a prepaid card refused in the box and then shown as not
usable; the two fold-outs; a host who does not charge; the old address; a visitor sent to
sign up with the way back.

Not checked, or failing for other reasons: `scripts/now-check.ts` was not run (it needs the
seeded accounts). `scripts/app-now-check.ts` has three checks that expect words the request
page lost in plan 141; they fail with and without this change. `scripts/journey-check.ts` was
run as a copy against the private test server: its page walks pass; one check about the
public address expects another host name. The phone apps are part 5b.

**CodeRabbit read the pull request (shu1513/connect-app#512): two small points, both taken.**
"Is not available right now" was held back from a member of hers when she had switched off a
moment before the press (the test looked at the membership, not at whose page it is). And
after a refusal in the box, the cards are read again: a prepaid card that was just saved then
shows in the list, and the box knows whether a place is still free.

## How part 5b was built and checked (19 December 2026)

The phone apps, and the door they use. One pull request.

On her screen in the app, "Available now" lost its paragraph ("… They answer within 2 minutes
and the call starts a minute after they accept."): the price and the button, no more. For a
host who charges, "Call now" opens the same box as the website, in place: the price, "Nothing
is charged now. Your card is charged after the call.", "Full details" folded, the card (Stripe's
card field, or the saved card with "Change"), and one button. No box to tick, no second screen.
A host who does not charge keeps her buttons with the lengths and the screen they lead to.

How it works: the summary of a call now carries a new part, `box` (the card part, the one line,
the button, and the wording a press agrees to: always `2026-12-pay-after-c`). An app that knows
it draws the box; an installed app that does not know it goes on with its tick box as before. A
saved card goes back as `savedCardId`; the server asks Stripe at once. When the bank wants the
customer to approve, the answer carries `approve` (the secret of that one card check and
Stripe's public key), the app shows the bank's step with Stripe's kit
(`handleNextActionForSetup`), asks the server (`/card-saved`), and only then is the host asked.
With five saved cards and none that can pay for a call now, `box` is null: the app then uses
the old screen and its tick box, and the card is for this call only (`-c-once`).

**Builder's choices (mine, not the founder's):**

- **One box with a card field at a time.** Stripe's kit on a phone knows one card field. While
  "Call now" is open, the request box under a chosen time is not drawn; pressing a time closes
  "Call now".
- **The price stands inside the open box**, from the very look whose price the button sends
  (as on the website since Astra's point in 5a).
- **A bank's "yes" the server cannot see yet is "not known", not "sent".** The box says "Your
  request may or may not have arrived. Try again to find out: it is never sent twice." and the
  same sending asks Stripe again.
- **After a bank's "no":** "Your bank did not confirm this card. Try again, or choose another
  card." The next press is a new try.
- The app's request screen offers no card form for a call now begun with a saved card.

**What Astra found in the code of 5b (five points):** taken: the price outside the box could
be older than the one the button sends; two card fields open at once (a chosen time and "Call
now"); a bank's approval whose confirmation was lost led to a screen with nothing to do; a
time-out at Stripe was answered as "request made". Not taken: the "Finish" link on the home
page for such a request that was left at the bank. It opens the request's screen, which names
her and leads to her page; the request ends by itself within minutes, and the next "Call now"
takes its place.

**What CodeRabbit found in 5b (seven points).** Taken: a saved card the bank refuses outright
was answered to the app as "request made", so the app opened the ended request's screen; it
is answered as the "no" it is now, and read in the box ("This card could not be checked.
Choose another card."), where the next press is a new try. Also taken: a saved card added or
removed elsewhere while the box stands open starts a new request. Not taken: keeping the box
and its typed card alive when the app comes back after her "Available now" ran out, and
keeping the same request when the bank's step never opened (in both, the next press makes a
new request that takes the old one's place, as the server has always done for a call now;
the cost is one more of the day's ten tries); an approval the bank gave while the app was
closed before the server heard of it (nothing is charged, nothing reached her; he presses
"Call now" again); and a server older than the app (not a state the two are ever in).

**Checked:** type checks (website and apps), style checks, the apps' tests (521; new ones for
`box` and `approve`), the website's tests. `scripts/app-now-check.ts` against Stripe's test
mode on a private database: all pass, with seven new checks (the box in the summary; a saved
card in it; a card that is not this person's refused; a saved card in one step; a card whose
bank wants approval: the answer carries the bank's step, the same sending again finds the same
one, the host is not asked yet; after CodeRabbit, two more: a saved card whose check ends
with a "no" is answered as that "no", and the next press with another card is sent). Its three stale checks from plan 141 were brought up to date
(the website's old request page only sends on). By hand on the iPhone simulator, as a customer
with no card: the closed box; the box in place; a card typed, sent and saved; then "Visa
ending 4242 · Change" and one press; a saved card whose bank wants approval: a wrong code
(the sentence above), a new try, approved, sent; the list under "Change"; choosing a time
closes "Call now".

**Not checked:** the Android phone was not walked (the same code; Stripe's kit shows the
bank's step itself on both). A host who does not charge was not walked on the phone (only her
paragraph went). Stripe's time-out and "still processing" cannot be made to happen in test
mode: those two paths are read, not tried. The refusal of a saved card was checked at the
server's answer, not walked on the phone.

## How part 1 was built and checked (19 December 2026)

The minute goes. One pull request. After it a call now starts the moment she accepts; "Join
call" is still pressed (parts 2 and 3 take that away).

- **The rule.** `NOW.startAfterSeconds` is 0 (`src/lib/booking/now-rules.ts`), for every call
  now, also the kind with a chosen length (a host with no price). Everything that counted
  with the number follows by itself: how long the two are kept free while a request waits
  (2 minutes to answer, the call, the 2 minutes after: one minute shorter), and when the bank
  is asked during the call.
- **The alert on his phone.** The alert about her yes was good "until the call starts", which
  would now be no time at all. For a call now it is good for 2 minutes
  (`NOW.acceptedNoticeMinutes`, `src/lib/booking/emails.ts`). A booked call keeps "until the
  call starts".
- **The sentences.** "the call starts a minute later" is gone everywhere: her "Available now"
  screen ("a call that starts the moment you accept", "Accepting starts the call and takes
  you to it."), his waiting line ("when they accept, the call starts and it takes you
  there"), "Full details" ("When they accept, the call starts at once." and "You can cancel
  the request for free until it is accepted. After that you can end the call at any time."),
  and the one email about her yes ("… accepted. Your call has started.").
- **Cancelling.** Nothing was written for it: a call that has started cannot be cancelled, by
  the rule every call has (`src/lib/payments/cancel.ts`). The check scripts now prove it for
  a call now, a second after her yes.
- **The Payment terms.** Section 4a.2 of the draft of 19 December 2026 was changed in place:
  the website still showed the draft of 11 December, so nobody had seen the newer one. Its
  summary on the page of changes says the new point too. `docs/for-the-lawyer.md`, section 95.

**Not changed, on purpose.** "The booked start was just now." under "The room is open" (the
phone app's call screen and the box on Home) reads oddly for a call nobody booked. It read
the same before, a minute later; parts 2 and 3 replace those screens for a call now.

**Checked (private database, Stripe in test mode):**

- `npx vitest run`, `mobile` `npx jest`, both type checks, eslint.
- `scripts/pay-after-check.ts`: all pass, with three new checks (a second after her yes the
  call "has started, so it can no longer be cancelled"; nothing came of that try; his alert is
  good for 2 minutes). `scripts/now-check.ts`, `scripts/app-now-check.ts`,
  `scripts/extend-check.ts`, `scripts/app-notices-check.ts`, `scripts/missed-calls-check.ts`:
  all pass.
- By hand on the website (phone width) and in the iPhone simulator, as Sam with a saved card:
  the new sentences under "Full details"; "Call now"; the waiting line; "Accept" as Leo; his
  page went to the call by itself within seconds and read "This call has run for 0:05", with
  no "Starts in"; the app went to the call's screen with "The room is open".

**Not checked:** the Android phone. A real second person pressing "Accept" in a browser (her
press was made through the same function, from a script). Two older check scripts fail on
points that have nothing to do with a call now and failed before this part
(`scripts/app-requests-check.ts`: one check that expects a page that has since become a way
on; `scripts/app-calls-check.ts`: four checks about the calendar buttons and the parts of the
call's answer); they were left as they are.

**What Astra found in part 1's code (GPT-6.3 Astra, 19 December 2026).** Three points; no
defect in charging, her earnings, the bank's holds or the timing of alerts.

- **Not taken in this part, moved to part 4:** "After that you can end the call at any time"
  is true only inside the call. Sam, who changes his mind five seconds after her yes while he
  is still on the check screen, has no button: he can enter and end it, or stay out. He pays
  nothing either way (only time both are in the call is paid), and Leo can end it from
  inside. The button on the check screen is written into part 4 above.
- **Taken:** a check in `scripts/now-check.ts` passed for the wrong reason. The request "for
  after the real call" sat at minute 34, exactly where the time kept while waiting now ends.
  It sits at minute 33 now: inside the time kept while waiting, outside the real call's.
- **Taken:** the check that a call now has no "Add to calendar" file asked at the moment of
  her yes, when no started call has one. It asks as of a second earlier now, so that it is
  the kind of call that says no.


## How part 2 was built and checked (19 December 2026)

The website: straight into the call from the ring. One pull request, on top of part 1.

- **The mark.** The page that was ringing leaves a mark for this call in the tab's own short
  memory at the moment it sends the person on: her box at "Accept and start"
  (`src/components/now-keeper.tsx`), his waiting line when it learns of her yes
  (`src/app/bookings/[id]/now-waiting.tsx`). The call's page reads the mark and takes it away
  (`src/lib/call-page/straight-in.ts`). The mark is not in the address: it cannot be sent to
  someone, and a reload does not bring it back.
- **Straight in** (`src/app/calls/[id]/call-room.tsx`): with a mark no older than 20 seconds,
  on a page that is in view, for a call that started no more than 30 seconds ago, the page
  asks the browser for the camera and the microphone, then asks the server to join, and is in
  the call. Meanwhile it says "Joining…" and draws no check screen.
- **The safety net is the check screen of before.** The camera and the microphone are asked
  for BEFORE anything is connected, so a "no" never leaves a silent person in a call that
  counts. A "no" from the browser or a device ("Camera or microphone problem: …"), from the
  server's join check, or a face check that is due: the check screen with its sentence and
  "Join call".
- **Only the tab he asked in.** His waiting line stands on every page of his that shows the
  request (a second tab, another computer). His press on "Call now" leaves a note for that
  one request in that tab ("asked here", good for 10 minutes,
  `src/components/request-form.tsx`), and only that request's waiting line leaves the mark,
  once. A call that has not started yet (a booked call whose room is open early) never
  counts as just answered.
- **Everyone else sees "Join call" as before:** a reload, the call's address opened afresh,
  another tab or device, "Back" from the call, a tab that was not in view when she accepted
  or that he left while the browser was asked, someone who comes back to his waiting page
  more than 30 seconds after her yes.
- **One line more for Sam, folded:** "When they accept, the call starts at once, with your
  camera and microphone on." (the website's "Full details"). The phone apps get it in part 3.

**The builder's choices (Claude's), each open to the founder:** 20 seconds for the mark and
30 seconds after the start; a tab that is not in view does not switch a camera on; the mark
in the tab's memory and not in the address.

**Checked.** Tests (a new file for the mark's rules), type check, eslint. Then for real, with
two hidden Chrome browsers that have a stand-in camera, on the private database with Stripe
and the video service in test mode: a new host slid "Available now" on with the real switch,
Sam pressed the real "Call now" (saved card), she pressed the real "Accept and start".

- Two runs. She was in the call 1.0 and 3.6 seconds after her press, he 5.6 seconds after it
  both times. Each saw the other's picture after about 6.5 seconds. Neither pressed
  anything. No button for held-back sound appeared on either side.
- His home page open on a second computer at the same time: it went to the call's page and
  showed the check screen with "Join call". It did not join.
- He pressed "Back" a few seconds into the call: the check screen, and nothing joined by
  itself. He reloaded the call's page: the same. She opened the call's address afresh: the
  same.
- A browser that refuses the camera: he came to the check screen 2.3 seconds after her yes,
  with "Camera or microphone problem: Permission denied", and was never connected. She was
  in the call.

**Not checked:** Safari and Firefox, and a real phone's browser (sound that a browser holds
back until a press is most likely there; the call screen's button for it is unchanged). A
face check that is due. Whether the two heard each other (the stand-in microphone is a
beep; the pictures were looked at, the sound was not).

**What CodeRabbit found in part 2 (pull request 515, 20 December 2026).** Five points, all
taken. Each was a way for a camera to switch on although the person had turned away.

- The mark and the "asked here" note were kept in the tab's `sessionStorage`, which comes
  back with a reload and is copied into a duplicated tab. They are now kept only in the
  memory of the page as it is loaded (`src/lib/call-page/straight-in.ts`).
- A waiting tab that is out of view when her yes arrives leaves no mark.
- A tab that was out of view at any moment since the call's page opened does not go
  straight in, also when the person is back by the time the browser has answered.
- After the browser's camera question, and again after the server's answer, the page asks
  whether it is still open, was in view the whole time, and the call is at most 30 seconds
  old. If not, nothing is connected and the check screen stands.
- A page that was left while the browser asked no longer asks the server for a way in
  (which would have taken the person out of another call's room).

**What Astra found in part 2's code (GPT-6.3 Astra, 19 December 2026).** Five points.

- **Taken:** his other computer, with his home page open, would have joined too, switched
  its camera on, and thrown the first one out of the call. Now only the tab he asked in.
- **Taken:** "Back" from the call brought the waiting line back, which sent him straight in
  again. The note "asked here" is used up by the first time.
- **Taken:** he could leave the tab while the server was asked, and the camera went on
  behind his back. The page looks once more before it joins.
- **Not taken:** a microphone pulled out in the second between the browser's "yes" and the
  video service taking the devices leaves him connected without sound. The same can happen
  after "Join call" today.
- **Not taken:** she accepts, reloads before the call's page is drawn, and opens the call
  again within 20 seconds: it joins by itself. She pressed "Accept" in that tab seconds ago.
- **From Astra's read of part 3 (20 December), taken here too:** the note "asked here" was
  one note for the tab, so a request that failed left it behind for the next call, asked
  for anywhere. It now belongs to the one request.

## How part 3 was built and checked (20 December 2026)

The same as part 2, in the phone apps.

- **She presses "Accept and start" in the app and is in the call.** The ringing box and the
  screen "Asking for a call now" lead into the call's room, not to the call's screen
  (`mobile/src/requests/now-requests.tsx`).
- **His wait turns into the call**, on the home screen and on the request's own screen
  (`mobile/src/home/own-requests.tsx`, `mobile/src/app/bookings/[id].tsx`). Only on the
  phone he pressed "Call now" on (`mobile/src/hosts/request-box.tsx`, and for a host who
  does not charge `mobile/src/app/book/[handle].tsx`, leave the note "asked here" for that
  one request, good for 10 minutes, used once). Another phone of his shows the call's
  screen with "Go to the call", as before.
- **Once, and only from the ring.** The ringing screen leaves a mark for the call, the
  room's screen takes it away (`mobile/src/lib/straight-in.ts`, kept in the app's memory
  while it runs: an app that was closed meanwhile has none). The mark counts for 20 seconds,
  and only within 30 seconds of her yes. Opened any other way (the list of calls, a
  notification, later), the room's screen is the camera check with "Join", as before.
- **The camera check joins by itself** (`mobile/src/room/lobby.tsx`): as soon as the phone
  has given the camera and the microphone and the camera has a picture, with both on. Until
  then the screen shows "Joining…". It is the camera check of before, with its sentences
  and "Join", whenever that cannot be: the phone was never asked (Android: the two
  sentences and "Allow" first), one of the two is refused, the camera gives no picture
  within 8 seconds, or the server says no (its sentence stands above). It joins by itself
  once: after stepping out of the call, the camera check waits for "Join call".
- **Sam is told beforehand in the apps too:** "When they accept, the call starts at once,
  with your camera and microphone on. Keep the app open: it takes you to the call."
  (`src/lib/booking/now-words.ts`; the server sends it, so installed apps show it too.)
- **The call's screen of a call now** says "The call has started" over "Go to the call". It
  said "The room is open. The booked start was just now."; a call now has no booked start.
- **The app's ringing box lost its two paragraphs** on how a call now is paid
  (`mobile/src/requests/now-box.tsx`). The founder took them out of the ringing box on 19
  December ("unnecessary for a host to read in this time crunch"); the app's pop-up box had
  been missed. She still reads them where she slides "Available now" on.
- **Apps that are not updated** keep their two presses ("Go to the call", "Join"). Nothing
  the server sends changed but the one sentence.

**The builder's points (open to the founder):** the 8 seconds the app waits for the phone's
camera; a phone that gives the microphone but not the camera shows the camera check, it
does not join with sound only.

**Checked.** The type check, the code check and all tests (website 2,624, apps 526). By
hand on the iPhone simulator, against a private copy of the database and the real video
service:

- She (the phone) pressed "Accept and start": in the call's room at once, his picture on
  her screen a few seconds later. He was in a browser on the website.
- He (the phone) pressed "Call now"; she accepted: his screen showed "Joining…" and then the
  call, with no press.
- The phone had never been asked for the microphone, and he answered "Don't Allow": the
  camera check with its sentence about the microphone, and "Join". Nothing joined by itself.
- The two-browser try of part 2 again, after the leftover test calls that slow joining down
  on this computer were cleared: each saw the other 2.1 seconds after her press. (The 5.6
  seconds written under part 2 came from those leftovers, not from the code.)

- She stepped out of the call ("Step out. You can come back."): the camera check with
  "Join call", still there 9 seconds later. Nothing joined by itself.

Not checked: an Android phone (none was connected); his other phone showing "Go to the
call" (covered by the tests of the note "asked here" only); a host who does not charge; a
real camera.

**After CodeRabbit's points on part 2 (20 December 2026).** The apps already kept the mark
and the note in the app's memory only, and read the server only while the app is in front.
One point applied here too: an app that is put away while the call's screen is getting
ready no longer joins by itself (`mobile/src/room/lobby.tsx`).

**What CodeRabbit found in part 3 (pull request 516, 20 December 2026).** Five points, all
taken. As on the website, each was a way for the app to join by itself although the phone
was not in the person's hand the whole time.

- **A touch on a notification** opened the request's screen, which took the "asked here"
  note and went straight in. A touched notification now takes every mark and note away
  (`forgetTheRing` in `mobile/src/lib/straight-in.ts`).
- **The app put away** (it goes to the background) takes every mark and note away too, at
  any moment between "Call now" or "Accept and start" and the call. This covers her press
  on "Accept and start" with the app put away before the server answered, and the room's
  screen getting ready.
- **Another screen in front of the room's screen** ends straight in for that visit.
- **A try already on its way to the server** when the app is put away is not used when the
  answer comes.
- **A phone that has to ask first.** An iPhone asked for the microphone, the person pressed
  "Allow", and the app joined. The app now finds out before it asks for anything whether
  both are allowed already (`allowsBothAlready` in `mobile/src/room/lobby.tsx`); if not,
  "Join call" waits, also after "Allow". Tried on the simulator: with the microphone never
  asked for, "Allow" led to the check screen with "Join call"; with both allowed, "Accept
  and start" led straight into the call.

So the rule in the apps is: straight in only when the app stays open and in front from the
press to the call. Not checked: an Android phone. There a question from the phone itself
(such as "allow notifications?", asked once after the first request) may count as the app
being put away, and that one call would then show "Join call".

**What Astra found in part 3's code (GPT-6.3 Astra, 20 December 2026).** Six points, all
taken.

- Stepping out of the call threw the person straight back in, camera and microphone on,
  also minutes later. Now the camera check joins by itself once.
- The note "asked here" was one note for the phone. A request that failed left it behind,
  and the next call, asked for on another phone, would have switched this phone's camera on
  too. Now the note belongs to the one request (the website's too).
- With such a leftover note, opening a booked call that was accepted could have joined by
  itself. Gone with the point above; and a call that has not started yet never counts as
  just answered.
- The 8 seconds never ran out: the screen redraws every second and started the wait anew.
- A customer of a host who does not charge asks on another screen, which left no note: he
  still had two presses. That screen leaves the note now.
- She accepts before his home screen has read the wait a first time: he stayed on the home
  screen. On the phone he asked on, it leads in now.

## How part 4 was built and checked (20 December 2026)

A call now is hung up like a phone call. "A call now" here is a call that is paid for
after the call (every call now of a host who charges).

- **The server's rule** (`endLeftCalls` in `src/lib/booking/pay-after.ts`, run by the
  helper every 5 seconds): a call now that both had come to is over for both when one of
  them has been out of it for 30 seconds (`PAY_AFTER.goneSeconds`) by the video service's
  messages, and the video service says that this person is not in the room at that moment
  (`peopleInRoom` in `src/lib/video/livekit.ts`). So a late or lost message never ends a
  call that is going on, and a connection that comes back is not a leaving. The old rule
  (both gone for 2 minutes) is gone: it is this rule with both of them.
- **The red button**, website (`src/app/calls/[id]/call-stage.tsx`) and apps
  (`mobile/src/room/in-call.tsx`): one press ends the call for both. No two choices, no
  "Step out". Its name for a screen reader is "End call".
- **The one who stays** reads "Sam has left the call. It ends in 25 seconds unless they
  come back.", the seconds running down, and at zero only "Sam has left the call." (Since
  part 6, the founder's words: "Sam is disconnected from the call. The room ends in 25
  seconds unless they come back.") The
  screen only counts; the server ends the call. While the call's own last countdown runs,
  the line never names a later moment than the call's end.
- **"End call" on the check screen**, website and apps, for someone who has not entered:
  since part 1 a call now cannot be cancelled once it is accepted, and the red button is
  only inside the call (Astra's point on part 1, and CodeRabbit's on #514).
- **Told beforehand:** "The call goes on until one of you ends it or leaves it, for up to
  6 hours." ("Full details"). The Payment terms draft of 19 December, section 4a.1, and its
  summary. `docs/for-the-lawyer.md`, section 97.
- **Apps that are not updated** keep "Step out. You can come back." The server sends them a
  true line for the one who stays ("It ends 30 seconds after they left, unless they come
  back."), without the running seconds. An updated app with a server from before this part
  keeps the two choices (the server sends `goneSeconds` only from this part on).

**The builder's points (open to the founder):** a call now of a host who does not charge
has a fixed length and keeps the two choices; "End call" on the check screen ends the call
in one press, with no question first; someone who comes back within the 30 seconds presses
"Join call"; nothing changes in what comes after the end (who ended it, "Report", "Block",
"Neither", the stars).

**Not built, and why.** A call one of them never came to is not ended by the 30 seconds:
the other may still be on the way. The one who waits ends it with the red button, or it
runs out with its first 15 minutes, and nothing is charged for time they were not both in.
(Built in part 6: such a call ends by itself after a minute.)

**Checked.** The type check, the code check and all tests (website 2,624, apps 526).
`scripts/pay-after-check.ts` on a private copy of the database, with the video service's
messages written by hand: a connection that comes back within 30 seconds is not a leaving;
25 seconds after he left the call goes on; while the video service still has him in the
room it goes on; at 31 seconds it is over for both, both are free 2 minutes later, and the
money is as for any call. By hand, two hidden browsers on the website and the iPhone
simulator against the real video service:

- He left the page. She read "Sam Rivera has left the call. It ends in 29 seconds unless
  they come back.", 4 seconds later "25 seconds" (website); the same line on the phone.
- He came back to the call's page: the check screen with "Join call" and "End call". He
  pressed "End call": both were on the page that follows the end.
- She pressed the red button once, on the website and on the phone: no choices, both on the
  page that follows the end.
- On the phone with the microphone not allowed, "Accept and start" led to the check screen;
  "End call" stood under "Join call", and one press led to "The call has ended".

Not checked by hand: the call ending by itself after 30 seconds (the video service's
messages cannot reach this computer; the check script covers the rule); an Android phone.

**What Astra found in part 4's code (GPT-6.3 Astra, 20 December 2026).** Six points.

- **Taken:** his connection comes back, the message that he is back is lost, and minutes
  later he leaves: the call ended at once, counted from his first leaving. Now the 30
  seconds run from the video service's last word about him.
- **Taken:** he is back in the room without a message, and then she leaves for good: the
  call never ended, because one of the two "gone" was in the room. Now each is judged
  alone.
- **Taken:** with 10 seconds of the call's own countdown left, the one who stays read both
  "ends in 10 seconds" and "ends in 30 seconds unless they come back". The line now takes
  the sooner of the two.
- **Taken in part:** at zero the line said "It is ending…", which is not true when the
  server does not end the call (the two points below). It now says only that they left.
- **Not taken:** a leaving whose message is lost altogether leaves the call running, as it
  did before this part. The one who stays ends it with the red button.
- **Not taken:** someone who was in the call for under a second, or whose first connection
  failed, never "came" for the server, so the 30 seconds do not end that call.

**What CodeRabbit found in part 4 (pull request 517, 20 December 2026).** Four points, all
taken.

- The server looked only at the video service's words up to the moment its look began. A
  return and a second leaving in the seconds after that could end the call at once. It now
  reads every word there is.
- The seconds on the screen were counted by the device's clock, which a phone may set anew
  in the middle. They are now counted by a clock that only runs forward.
- The one who was disconnected read "… unless you join again within 30 seconds", also when
  some of the 30 seconds had passed. Now: "The call ends 30 seconds after that unless you
  join again."
- The Payment terms said the rule without its condition. Section 4a.1 and the summary now
  say "once you have both been in the call".

## How part 6 was built and checked (20 December 2026)

Added after parts 1 to 5 were merged. The founder asked for all three points on 20 December
2026.

**A call one of them never came to ends after a minute** (the founder: "I think that is a
good idea", to the builder's offer of "say, 1 minute"). Mia accepts; Sam has walked away.
The helper's pass (`endLeftCalls`, every 5 seconds) ends the call for both once a minute
has passed since its start and one of them has never been in it, unless the video service
says both are in the room at that moment (a message that someone came can be late or lost).
`PAY_AFTER.noShowSeconds` is 60. Mia is free again 2 minutes later instead of after 15.
Nothing is charged. Nothing new is read on a screen: the one who waited lands on "The call
has ended". Payment terms draft of 19 December, section 4a.1, and its summary.

**The host is available again after a call now** (the founder: "after the online now call
is over, is the host's status automatically switched back to online now? it should").
Accepting still switches "Available now" off for the time of the call, and writes the call
on her calendar (`host_calendars.again_after_call`, migration 0137). When that call is over,
every reading of "Available now" tells her tabs and phones so (`again`), and one that is
open and in view asks the server to switch her on (`availableAgain`: `POST /api/host/now`
with `{ again: true }` on the website, `POST /api/app/now/again` in the apps). She is then
switched on by the rules of any switch-on, and that tab or phone keeps her on, as if she
had slid it herself. Each call has one try: the first place to ask takes it. Her own hand
on the slide, on or off, takes the call off her calendar: nothing switches her after that.

The website's tab asks with its usual look (every 15 seconds while she is off and the tab
is in view, and on every change of page). The app asks when it has accepted a call (on
every change of screen and every 15 seconds until the server says the call is over),
whenever a reading says a call is over, and once when the app opens (a call she accepted
before the app was closed may still be running, and no reading says so while it runs).

**The line the one who stays reads** is now the founder's: "Sam is disconnected from the
call. The room ends in 25 seconds unless they come back." At zero: "Sam is disconnected
from the call." Website and apps; an app that is not updated gets the same words without
the running seconds.

**"End call" before joining asks first** (the founder: "I feel that it should in case
anyone accidentally pressed it"). On the check screen the button stands beside "Join call".
A press opens a box, "End this call for both of you?", with "End call" and "Keep call"
(website: `src/app/calls/[id]/end-call-sure.tsx`; apps: the phone's own question). The red
button inside the call stays one press.

**The builder's points (open to the founder):**

- She is switched on the moment the call is over, but callers reach her only after her
  break (2 minutes, or the longer one she set), as after any call. Her slide shows on
  during the break.
- Any tab or phone of hers that is open and in view when the call is over switches her
  back, not only the one she accepted on (so a reload during the call, or a yes given on
  the Requests page, changes nothing). With none open, she stays off.
- She stays off when something of hers starts within 10 minutes, when she is paused, when
  more than 5 minutes have passed since the call's end, or when she touched the slide
  herself after accepting. She is told nothing then: her slide is simply off.
- It follows every call now, however it ended: the red button, a leaving, the minute above,
  the call's own end. Also after a call that ended with "Report" or "Block".
- The minute is for a call now that is paid for afterwards, like the 30 seconds. A call now
  with a host who does not charge has a fixed length and keeps its rules; no real host can
  be without a price today (the lowest price is $1).

**The ringing box has two buttons** (the founder, on a picture of the app's box: "'accept
and start' and 'decline' are sufficient. no need for 'Decline and block'"). "Decline and
block" and its confirming question are gone from the box, on the website
(`src/components/now-requests-box.tsx`) and in the apps
(`mobile/src/requests/now-requests.tsx`, which is also the list on the "Available now"
screen). She can still block someone after a call, in a conversation, or on their page.
The server's step stays for apps that are not updated.

**Not built, and why.**

- No new line on any screen for either rule (the founder: as little text as possible).
- A booked call does not switch her back on: she was not on when it began (she is switched
  off 10 minutes before it).
- An app that is not updated does not switch her back: she slides it on as before.
- The server does not switch her on by itself: "available now" always belongs to a tab or
  phone that is open, so that nobody rings a host who is not there.

**Checked.** The type check, the code check and all tests (website 2,626, apps 527).
`scripts/pay-after-check.ts` on a private copy of the database: a call one of them has not
come to goes on at 50 seconds and is over at 61, for both, with nothing charged; with both
in the room by the video service's word it goes on; she is told to wait while the call
runs, is on again afterwards and kept on by the place that asked; nobody reaches her
during her 2 minutes, the next caller does after them; one try for each call; not with a
booked call within 10 minutes, not after 5 minutes, not after her own switch.
`scripts/app-now-check.ts`: the apps' step. By hand on the website, as Mia, against the
real video service's room list: Sam never came, the helper's look left the call at 10
seconds and ended it at 62; her tab, still on the call's page, switched her on again
within 15 seconds and kept her on; the next call rang there without her touching the
slide; "End call" on the check screen asked first, "Keep call" kept the call, "End call"
ended it, and the page after it showed her slide on; the same after a reload during the
call. By hand in the iPhone simulator, as Mia: the box rang with "Accept and start",
"Decline" and "Later" only; "Accept and start" took her straight into the call; Sam never
came, the look ended the call after the minute, and the app, still on the call's screen,
switched her on again and kept her on; the next call rang over the ended call's screen;
"End call" on the check screen asked first, "Keep call" kept the call, "End call" ended it.
The first try found one gap: after the app was restarted during a call she stayed off
until she was back on her home screen. The app now asks once when it opens; tried again,
she was on within 20 seconds while still on "The call has ended". Not tried: an Android
phone.

**What Astra found in part 6's code (GPT-6.3 Astra, 20 December 2026).** Eight points.

- **Taken, by one change:** the tab or phone remembered the call itself. So she stayed off
  after a yes given on the Requests page (which goes around the keeper), after a reload,
  and after one failed answer; and a tab that had been hidden could switch her on after she
  had slid it off on her phone. The call is now written on her calendar by the server, and
  her own switch takes it off.
- **Taken:** in the app, the asking held up a press on the slide that came at the same
  moment. It no longer stands in the way of a press.
- **Taken:** an app put away while the asking was on its way left her on for up to 15
  seconds with nobody keeping it. The app now says "off" for that period at once.
- **Not taken:** a tab that is hidden at the moment the answer comes keeps her on. That is
  the rule of any period: a hidden tab keeps it for a few minutes.
- **Not taken:** both were really in the call, the message that he came is late, and he
  drops out in the first minute: the minute's look then ends the call without his 30
  seconds. Two rare things at once, and he can ask again at once.
- **Not taken:** he joins in the very moment the minute's look ends the call. The same
  moment exists for every rule that ends a call; seconds they were both in are charged as
  for any call.

**What CodeRabbit found in part 6 (20 December 2026).** Four points, all taken.

- **The minute and a lost message.** He was in the call, the message that he came never
  arrived, and minutes later his connection dropped: the minute's rule then ended the call
  at once, without his 30 seconds. "Not come" now means the video service has said nothing
  of him at all; someone it has only said "left" of was there and has the 30 seconds. (This
  also covers most of Astra's second point above.)
- **Her own switch in the same moment.** Taking the call's one try and switching her on
  were two steps, so a slide of hers between them could be overruled. They are now one step
  under her calendar's lock (`againFor` on `setAvailableNow`).
- **The website's asking** could hang for good on an answer that never finished, and no
  later asking would go out. It is given up after 10 seconds, like the tab's usual look.
- **The app:** an answer asked for before she accepted a new call could take away that new
  call's reason to ask. It no longer does.

Checked again after these: all three check scripts (two new checks in
`scripts/pay-after-check.ts`), all tests, and one more call in the iPhone simulator: she
was on again after it.
