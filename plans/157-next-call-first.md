# Plan 157: after a call, "Next call" first, then stars to tap

The founder, 21 December 2026, in a talk about how hosts keep the people they have already talked to. Today, after
a call, the customer's screen has a small underlined link "Book another call with Maya Chen", far down, under the
stars, the tip box and the follow box. The founder, on a picture of the host's calendar:

1. "I am thinking that after customer has a call with a host, this is the first thing that he sees. just the host's
   calendar/availability with no other distraction so he can book a call right there. then after that, either he
   books a call or skips (we can have a skip button here yeah? probably grey and small), then he can do the rating
   and tip."
2. Asked whether the stars should come first: "no I want show the calendar first, [not] the host's whole profile
   right? just the host's calendar/availability, then the stars show, same with uber here After you tap a star, the
   tip amounts appear right below if it is 4 stars or abov[e]".
3. "instead of 'Book another call with Maya Chen', maybe 'Next call with {host name}'? also for the stars UI, can we
   make it actual stars like Uber and no 'save' button".
4. To my question whether to write the plan and build it: "yes, carefully".

This takes back one point of plan 125 (the founder, 14 December 2026: the stars come the moment a call ends). The
stars still come by themselves, with nothing to wait for; they are now the second screen for a customer whose host
can be booked, and still the first for everyone else. The founder was told so and chose this order.

## What is built

Sam has had a call with Maya.

**1. The screen "Next call with Maya Chen" (new).** The moment the call is over, Sam's call screen goes on to this
screen in place of the call's page. It shows only what her page shows for booking: the call lengths with their
prices, the calendar, the times of the chosen day, and, under a time he presses, the same box that asks for the
call on her page (the card, the one button). Under it stands a small grey "Skip". Nothing else: no photo, no text
about her, no posts, no "Notify me", no follow button.

- He books: the request is sent as from her page, and he lands on the call's page, where the stars are. One line
  there says "Your request was sent to Maya Chen."
- He presses "Skip": the call's page, where the stars are.

If the length that opens first has no time left and another length has, the screen opens on that other length.

**2. When the screen is not shown.** Sam goes straight to the call's page, as today, when any of these holds:

- the call cannot be rated and is not about to be (cancelled, nobody came, the two were together under two minutes):
  the same answer the stars and the tip go by, so nobody is asked to book again after a call that did not happen;
- he has rated the call already (he is past this step);
- the call was a booked call that one of them ended with "End call now", its safety button;
- her page cannot be opened by everyone, she is not taking calls, or one of them has blocked the other (the rule
  the old link "Book another call" has);
- she has no time he could book;
- he still owes for a call (a call now whose card failed; the rule that stops him from booking, `whyOwes`): paying
  comes first.

For a second or two after a call it is not known yet whether the two were in it together. The screen shows nothing
for that moment and asks again each second, as the stars do; after fifteen seconds it sends him to the call's page.

The host's own screen after a call does not change in order: stars, invite to her membership, her notes.

**3. The stars.** Five star shapes in a row, on the call's page, for the customer and for the host alike. A press on
the fourth star fills four stars and saves the rating at that press. There is no "Send rating" button. For five
minutes after his first press he can press another star, and the rating changes; after that the stars stand filled
and can no longer be pressed. The grey paragraph under "How was your call with Maya Chen?" goes away.

**4. The tip.** The tip box stands right under the stars, as today, but only once Sam has given 4 or 5 stars. At 3
stars or fewer no tip is offered (that was the rule already: `TIP.lowStars`, checked by the server on every step
of a tip, so nothing in the rule changes; only the screen does). While he has not rated, a small link "Give a tip" ("Send a thank-you" since 23 December 2026, the founder) stands in the box's place and
opens the same box, so that somebody who does not want to rate can still thank her. Every other rule of a tip
(when one can be given, the amounts, the fee) is unchanged.

**5. The phone apps.** The same: after a call the app opens "Next call with Maya Chen" (her calendar as the app's
host screen draws it, and "Skip"), then the call's screen with star shapes that save at a press. The question
"Give Maya 4 stars? A rating cannot be changed afterwards." is no longer asked, since a rating can be changed for
five minutes. The apps show no tip, as before (plan 45: nothing about a tip in the apps).

## Which points are whose

The founder's: the calendar screen first, and only the calendar; a small grey "Skip"; then the stars; the tip
amounts under the stars only at 4 stars or more; the heading "Next call with {host name}"; real star shapes; no
"save" button.

Mine, told to the founder before building (not objected to): when the screen is not shown (the safety button, a
block, no open times, a pause); the five minutes in which a rating can still be changed (with no button, a slip of
the finger would otherwise be final); the grey paragraph under the stars' title goes; the same stars for the host;
"Give a tip" for somebody who has not rated; her side unchanged; website and apps.

Mine, not said before building:

- **The same answer as the stars decides whether the screen comes.** A call that cannot be rated (too short, nobody
  came) gets no "Next call" screen.
- **A customer who owes this call's payment** goes to the call's page first.
- **A member of hers** sees, on this screen, the times he can book with his membership (as on her page) when he has
  any, and otherwise the ordinary times. A call booked with a membership is booked on the page that already does
  that; from there he lands on that call's page, not on the stars (see "What is not built").
- **The old link "Book another call with Maya Chen" stays** on the call's page, with its words. It is the way back
  to her calendar for somebody who pressed "Skip" or comes back days later.
- **The screen comes once, by the call screen's own step on.** Opening the call's page later (from "Past calls", an
  email, a notification) never shows it. Nothing is stored about having seen it.
- **Five minutes** is one number, `RATING.changeMinutes`. It counts from the first press. A rating counts toward an
  average only after seven days, so a change within five minutes can give nothing away.
- **No "saved" notice after a press on a star**: the filled stars say it.

## How it is built

Part 1, the website:

- `src/app/calls/[id]/next/page.tsx`: the new screen. It reads the call's page data (`gatherResults`) for the
  answer "show it or not", and her page's data (`gatherHostPage`) for the lengths and the times. The parts it draws
  are the ones her page draws (`SlotPicker`, `RequestBox`, the lengths list, which moves out of her page's file into
  a part of its own so both pages use it). Anything that fails the answer sends him to `/calls/[id]/results`.
- One rule gives that answer, for the website and for the apps' address: the plain logic is `nextCallStand` in
  `src/lib/call-page/next-call-rules.ts` (tested), the reading is `gatherNextCall` in
  `src/lib/call-page/next-call.ts`.
- `call-room.tsx`: a customer is sent on to `/calls/[id]/next` at the three places that send to the call's page
  today, and the link "See the call's page" on the call screen leads there too (a call paid for afterwards whose
  time runs out stays on the call screen, with that link); a host as before.
- `RequestBox` / `RequestForm` get an optional `sentTo`: the page to go to once the request is sent. It is written by
  the server (the call's own page), never read from the address. The form goes there only when the server has
  said that the request reached the host (`sent` in the answer of `makeRequest`, and the stage the card step
  answers with); a request that still waits for its card, or has ended, goes to its own page, as today.
- `src/components/rate-box.tsx` and a small browser part for the star row; `rateCall` lets the same person change
  their stars within `RATING.changeMinutes` of the first press (the row is updated, its first moment is kept).
- The call's page: the tip box only at 4 stars or more, or after "Give a tip" (`?tip=1`).
- Words in `results-words.ts`; `rateHint` and `rateSend` are no longer used on the website.
- `docs/for-the-lawyer.md`, a new section; `docs/module-record.md`.
- Check scripts that read these marks or expected a rating to be final are changed and run: `ratings-check`,
  `app-results-check`, `tip-check`, `projects-hidden-check`.

Astra read this plan before the build (21 December 2026). Taken from its eight points: go on to the stars only
when the server confirms that the request reached her; look at her other lengths before deciding that she has no
time; the link on the call screen of a call paid for afterwards; the wider stop for someone who owes; the four
check scripts. Already so: a rating cannot change once it counts (it can only be changed while the call can still
be rated, and a rating counts seven days after the call, when rating has closed); the server's tip rule.

Astra read the code of part 1 (21 December 2026), five points. Taken: when the five minutes are over, the page
reads itself again, so the stars are only drawn and nobody presses one that would be refused. Not taken: a
database clock for the very last instant of the seven days (a change is refused once rating has closed; a delay of
milliseconds is not worth a second clock); and the three points now listed under "What is not built".

Part 2, the phone apps (its own pull request): `next` on `GET /api/app/calls/[id]/results` (her handle, or null);
the screen `mobile/src/app/next-call.tsx`; the star row in `mobile/src/results/stars.tsx`; the step on from the
call screen. An app installed before part 2 knows nothing of `next` and goes on as today; its "Send" with the
question still works against the changed rule (the first rating is saved, a second within five minutes changes it).

## For the lawyer (written into `docs/for-the-lawyer.md` with part 1)

- The paragraph "Maya Chen never sees what you gave, and you never see what they gave. A rating cannot be changed
  afterwards. You have 7 days from the call." is no longer on the screen. The Privacy Policy still says that nobody
  is shown the rating one person gave.
- A rating can be changed for five minutes. No legal text says it cannot be; the screens said so.
- A tip is offered under the stars only after 4 or 5 stars, or by "Give a tip" before rating. So a host who is
  tipped can tell that this customer had not given her 1 to 3 stars at the moment he tipped (he may not have
  rated yet, and he can still give or change stars afterwards). The Payment Terms say "no call, booking or
  rating depends on" a tip; that still holds (nobody has to tip to rate), but the offer of a tip now depends on
  the rating.
- Right after a call a customer is shown a screen that offers the next paid call before anything else. Is that a
  problem anywhere (pressure selling)? "Skip" is there, and nothing is ticked or chosen for him.

## CodeRabbit's read of part 1 (three points, all small)

Taken: the five minutes never reach past the seven days (a first press in their last minutes
can be changed only until they end), and the lawyer's question says exactly what a tip tells a
host (only that he had not given 1 to 3 stars when he tipped).

Not taken: two presses from two open pages that arrive in the wrong order can leave the
earlier press as the rating. Both presses are his own, within five minutes, and the screen
then shows the rating that stands, so he can press again. A version number on every press
would be more than this needs.
## Part 3: less to read (the founder, 21 December 2026, on four pictures)

The founder marked text on the new screens as too much. What was done, on the website and in
what the server sends the apps:

- **The request box.** "Nothing is charged now. If Maya Chen accepts the call, $50.00 is held
  …" is in view only at a person's first request. After that it is under "Full details" with
  the rest. "First" means: he has no request of his own yet, at any stage (my choice: one
  look at his bookings, nothing new is stored). Her cancelling rule stays in view. Rule:
  `pointsInView({ askedBefore })`; the apps get it as `inView`, as before.
- **The follow paragraph** before the follow that comes by itself is gone; only the small grey
  link "Don't follow Maya Chen" stands there, with no box around it. "You follow Maya Chen."
  lost its two further sentences (my choice, the same reasoning).
- **"Book another call with …"** is gone from the page after a call: her calendar came first.
  The apps are sent `bookAgain: null`.
- **"You paid $50.00"** (and "Used from your membership: …", "Payment pending") is not shown
  to a customer. `moneyLine` marks those lines `quiet`. Lines he must know about stay: "You
  owe …", "Payment disputed", "Under review", "Refunded", "Nothing was charged" (my choice).
  The host's line did not change. The amount is under "Details".
- **"Ask for a refund"** is the first entry behind the "⋯" button; pressing it opens the same
  box under the page (`?refund=1#refund`). Where the three dots are not drawn (Report and
  Block stand in front, after "End call now"), the closed line stays where it was.

- **"Write to Maya Chen"** is gone from the customer's page after a call. "Message" stands
  beside "Follow" on her page instead ("just like facebook. after a call"), for someone who
  has talked with her as her customer (`mayMessageHost`). It opens the conversation; the rule for who may write is untouched
  (after seven quiet days: "Book a call to write to … again"). The host's page after a call
  keeps "Write to Sam" (my choice: the founder's picture was the customer's page; asked).

- **A call already booked with her.** When he already has a call with her that is still to
  come (booked, not cancelled), her calendar is not put in front of the stars (the founder,
  21 December 2026: "we just show the star screen instead"). Over the stars one line says
  "Your next call with Maya Chen is on Dec 23, 3:21 PM PST", and the time is a link to that
  call. Rule: `nextCallStand({ booked })`, read once in `gatherResults` (`nextBooked`).

- **One fold in the request box.** "Card terms" is inside "Full details", and "Full details"
  stands right above the button, where "Card terms" stood (the founder, 21 December 2026).
  The form draws the fold (`details` of `RequestForm`); the box for a call now has no "Full
  details" and keeps "Card terms" as its own fold.

Astra read part 3 (five points). Taken: "Message" never depends on whether she has blocked
him (only his own block takes it away), nor on a conversation she opened without writing; the
refund entry is a plain link, so the menu is closed over the box it opens; a call that is
already over is never "your next call". Not taken: after a call ended early, "Message" comes
at the call's booked end, a few minutes later (the conversation's own rule counts it so).

For the lawyer: section 102.

## Part 2: the phone apps (as built)

The apps show nothing of their own: every word is the server's.

- **"Next call with …" first.** The call screen opens the stars' screen with `fresh`; that
  screen asks the server once (`?next=1`) whether her calendar is first. If so, her page opens
  in its place showing only the title, the lengths, the times and "Skip". "Skip", the back
  button and a request that reached her all lead to the stars. While the call's record is a
  second or two away the app asks again each second, fifteen times at most.
- **Stars to tap.** Five star shapes; a press saves, with no question and no "saved" words.
  Another star can be pressed until the server's `changeUntil`.
- **Nothing about tips**: the apps show none (the App Store rule), as before.
- **The same cuts as part 3**: no "Book another call", no line about what he paid, no
  paragraph about following, no "Write to" for a customer (the server sends none); "Ask for a
  refund" is the first entry behind the three dots; "Message" stands under "Follow" on her
  page (`message` in her page's answer, opened by her handle); the request box has one fold,
  "Full details", above the button with the card terms inside; "Your next call with … is on
  …" stands over the stars (`coming`).
- **The security read of the first commit** found that the title, "Skip" and the "request
  was sent" words travelled in the screen's address, where a link from outside the app could
  set them. They are kept in memory now (`mobile/src/lib/next-call-words.ts`); the address
  names only the call.
- **From the look on the iPhone** (21 December 2026): "Skip" and "Don't follow …" are small
  and grey; "Message" stands beside "Follow". The founder, on the picture of the three dots
  pressed: what they hold ("Ask for a refund", "Report", "Block") must not open above the
  stars. Drawn as a box under the stars it was "way too far away" from the dots (the founder
  again, who asked for Astra's view too). It is now a **small menu right under the dots**,
  over the page, as on the website (`mobile/src/results/more-menu.tsx`; Astra chose the same
  of three ways, over the phone's own sheet at the bottom, which would be far away again).
  The three are plain lines; "Block …" is no button of its own (the founder) and still asks
  before it blocks.
- **"Don't follow …" is gone from the page after a call**, website and apps (the founder,
  21 December 2026: "it doesn't make sense for it to be here. You can just have 'Unfollow' in
  the host's profile page"). While the follow that a call brings is still to come, nothing
  about following is drawn, and the apps are sent none. The Privacy Policy named "Don't
  follow" as the way out, so a new draft (21 December) names "Unfollow" on her page instead.
  The boxes for after the follow ("You follow …", "Unfollow") and the plain "Follow" button
  after a call that brings no follow are unchanged: not asked for.

### Astra's read of part 2 (eight points)

Taken:

- **The length that has times.** The server looks through her other lengths when the first
  has no time left, but the app opened her page on the first one and showed no times. The
  answer now names the length (`length`, and `mlength` for a member), and her page opens on it.
- **The phone's own back button and the swipe from the edge** passed the stars by. The
  "Next call" screen now holds them (`usePreventRemove`, as the app's other screens do) and
  leads to the stars. Tried on the iPhone simulator.
- **The "asked again a second later" timer** could lead someone away from a screen he had
  opened meanwhile. It asks only while the screen is in front.
- **"Message" on a page that is not open to all** (a member's): the door looked only for
  pages open to all and always refused. It reads her page as this person may open it.

Not taken:

- A customer whom she blocked, with no conversation yet, is refused when he presses
  "Message", and could guess why. The website answers the same way, the refusal names no
  reason, and an empty conversation that can never be written in would only move the same
  refusal one step later.
- An app from before this change has no "Message" button and gets no "Write to" any more.
  The apps are not in the stores yet: nobody has such a copy.
- A link from outside to the same host, opened while "Next call" is showing, leaves that
  screen as it is until it is left. Rare, and every way off it works.
- A phone whose clock runs fast stops the stars from being changed a little early. The
  server decides in any case; opening the screen again shows them as they are.

## Part 4: less under "Details" (the founder, 21 December 2026, on a picture of the app)

"Imagine yourself from the user's perspective, do you really need to know this."

- **"Paid by the customer"** read like a ledger ("too commercial and code"). The two people
  now read **"Total"**. (Not "You paid": the same day the founder did not want a customer
  reminded of paying. My choice of word.) The founder's own view keeps "Paid by the
  customer".
- **"Host time" and "Customer time" are gone** for the two people; "Time together" is enough.
- **The box "When each of you was connected, inside the booked time" is gone** for the two
  people, on the website and in the apps (the apps are sent none).
- In the same spirit, my cuts: the box "Complete. The call is over and the record is
  consistent." with its small print about the video service is not drawn while the record
  is complete; "Time together" then stands on the receipt only (it stands under the receipts
  where no receipt says it, as after a member's call); "Time the host waited" is said only
  when she did wait. A record that is not final, or needs review, still says so.
- **"Why this amount: The time the host was in the call" is gone** for an ordinary call
  (the founder, the same day, on the picture of the trimmed box). The line still stands
  when the charge is not the ordinary one: a late cancelling, a review, a call the customer
  ended.
- **Kept:** "Charged … of the … booked" and "Price". They are what the
  charge rests on. The founder's view on the website keeps the whole record: each one's
  time, when each was connected, and the messages from the video service.

## What is not built, and why (kept up to date)

- **A member who books from "Next call" with his membership does not land on the stars.** That booking is made on
  a page of its own (`/h/[handle]/book`), which ends on the booked call's page. Sending him back to the stars from
  there needs that page changed too; left out to keep this change small. His stars are on the call's page and
  under "Past calls" on his home page.
- **A request whose card needs a further step at the bank** ends on the request's page, not on the stars, for the
  same reason.
- **Nothing reminds him of the stars later.** As today.
- **The site's top bar stays on the new screen**, and with it the pop-up of an invitation to her membership, which
  comes once over whatever page is in front (plan 124). If Maya invites Sam in the seconds after the call, it
  comes over the calendar. Left as it is: that pop-up is meant to come at once.
- **A time of hers that Sam is himself taken for is still shown** on the new screen, as on her page; the request
  box says so when he presses it.
- **"Your request was sent to …" is written into the page before he sends**, as the place the form goes to once
  the server confirms. Someone who opened that address by hand would read the line without having sent anything;
  only he could, and only to himself.
- **"Notify me when a time opens" on the new screen.** The founder asked for the calendar alone. With no open times
  the screen does not come at all.
- **No small picture of the day on a calendar** beside "Your next call with … is on …". The
  founder asked what I think: the line already says the day and the time, and a picture of
  one day adds something to look at and nothing to know. Left out until the founder says
  otherwise.
- **A request that is still waiting for her answer does not count as a booked call.** Her
  calendar is still shown first then. Asked of the founder.
- **No "seen it once" mark for the money paragraph.** Whether someone has asked before is
  read from his requests; nothing is stored about what he has read. Someone who opened the
  box once and never sent a request sees the paragraph again.
