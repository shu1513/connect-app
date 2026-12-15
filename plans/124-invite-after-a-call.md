# Plan 124: Invite to a membership right after a call

## For the founder: what this is

Maya is a host who offers a membership. Sam has just had a call with her and is not her member.

1. **Maya, right after the call.** On the page she lands on after a call ("Call results") there
   is a box with one button: "Invite Sam to your membership". One press invites Sam. The box then
   says "Invited to your membership. The invitation is open until …".

   The button is there the moment the call ends. It does not wait for the stars: the stars box
   only opens about two minutes after the call's *booked* end, so after a call that ends early
   it is often not there yet.

   The button is not shown when:
   - Maya's membership is switched off,
   - Sam is her member already,
   - her hours have no room for one more member,
   - one of the two has blocked the other,
   - Maya gave Sam 3 stars or fewer for this call. (She can still invite Sam from "People you
     have talked to".)

2. **Sam, at once.** A box comes up in the middle of Sam's screen, over whatever page or screen
   is in front, on the website and in the phone apps:

   > **You are invited to join Maya's inner circle**
   > $160.00 a month for 2 hours of talk time with Maya. The invitation is open until Dec 15,
   > 11:03 PM. Nothing is charged unless you join.
   > [See the invitation]  [Not now]

   It comes up within about 15 seconds of Maya's press. It shows once. It never comes up during
   a call: an invitation that arrives then waits until the call's screen is left. The email and
   the invitation on Maya's page stay as they are.

Nobody has to rate. That was already so, and stays so.

## What the founder said (14 December 2026)

- "after a call with a customer who is not a member yet, and the host offers membership in
  general, the host should see an option to offer this customer to become a member"
- "when a host offers the customer to be come a member, the customer should see a pop up right
  away in their app (web or mobile doesn't matter) that the host they just talked to invited them
  to be a member. it should jump in the middle of their screen"
- "The goal is for the customer to see right away the invite while it is still fresh just from
  the call."
- "I also feel that hosts and customers don't have to rate the stars."
- To the proposal below: "Yes, build it".

## Which points are whose

The founder's: the option for the host after a call; the box in the middle of the customer's
screen, on the website and in the apps, at once.

Mine (proposed, and the founder said "Yes, build it"):

- The button is its own box, not a second screen after the stars (the stars open too late).
- 3 stars or fewer takes the button away for that call.
- No button when her hours have no room for one more member.
- The box shows once, and never during a call.
- Two buttons: "See the invitation" and "Not now".

Mine (not said to the founder before building):

- The title is "You are invited to join Maya's inner circle", the wording already on Maya's
  page, not "Maya invites you to join her inner circle": the app does not know whether a host is
  "her" or "his".
- "Shown once" is remembered by the browser or the phone, not by the server. Someone who uses a
  second browser or a second phone sees the box once more there. This needed no change to the
  database.
- A page asks every 15 seconds while it is in view; the app asks every 15 seconds while it is at
  the front.
- The rule "she can invite people she has already had a call with" now counts a call from the
  moment both have joined it. Before, the call's booked end had to have passed, so Maya could
  not have invited Sam after a call that ended early.
- When Maya has invited Sam already, the box says so, with the time the invitation is open
  until. Taking an invitation back stays on "People you have talked to".

## How it is built

- `src/lib/membership/after-call.ts`: `inviteAfterCall` (what the host is shown) and
  `invitationToShow` (the invited person's newest open invitation). Both only read.
- `src/lib/membership/join.ts`: `hadACall` asks for a call that has started, not one whose booked
  end has passed.
- Website: the box on `src/app/calls/[id]/results/page.tsx` with `inviteAfterCallAction`;
  `src/components/invitation-pop.tsx`, drawn with the top bar of every page of someone signed in
  (the call's page has no bar), asking `GET /api/membership/invitation`.
- Apps: the server sends `invite` with the after-call answer, and the step
  `POST /api/app/calls/[id]/invite`; the open invitation comes with the list of memberships
  (`GET /api/app/memberships`), which `mobile/src/memberships/invitation-box.tsx` asks from the
  app's frame.

## Not built, and why

- **A notification on the phone's lock screen for an invitation.** The apps have no notification
  for an invitation today. Someone who has closed the app after the call sees the box when they
  open the app again, and gets the email. A lock-screen notification would be a change of its own
  (a new kind of notification and its wording).
- **"Shown once" across all of a person's browsers and phones.** It would need a new column in
  the database. See above.
- **The box during a call.** On purpose. The server itself holds the invitation back while the
  person is connected to a call, so it does not come up in a second tab or on a second phone
  either.
- **Taking an invitation back in the first minutes after a call that ended early.** "Take back"
  is on "People you have talked to", and that list only shows a person once the call's booked end
  has passed. After a 30-minute call that ended after 20 minutes, Maya can invite Sam at once,
  but can take the invitation back only 10 minutes later. Changing that list would also change
  the count of calls a host sees beside a booked call, so it was left alone.

## What Astra found (GPT-6.3 Astra)

Four points. Taken: an invitation that waited in the app during a call and was taken back
meanwhile is no longer shown; the server holds an invitation back while the person is in a call
(a second tab could have shown it); a browser tab that went out of view while it was asking does
not count the invitation as shown. Not taken: the "Take back" point above.
