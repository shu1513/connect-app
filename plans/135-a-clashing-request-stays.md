# Plan 135: A request for a time that got taken stays, for the host to answer herself

## For the founder: what this is

Maya is a host. Sam and Bob both ask her for a call on Thursday at 9:00 AM.

**Today.** Maya accepts Sam. In that same moment Bob's request ends by itself, and Bob gets an
email: "Maya accepted another request for that time". Maya never had the chance to propose
another time to Bob, and the email tells Bob that someone else was chosen over him.

**With this plan.**

1. **Maya accepts Sam.** Sam's call is booked, as today. Bob's request stays on Maya's list.
   Nothing is sent to Bob.
2. **Bob's request on Maya's list.** It no longer has "Accept", because she cannot take two
   calls at once. In its place stands one line: "You are no longer free at this time." The
   other two buttons are there as always: "Propose another time" and "Decline".
3. **Maya proposes another time to Bob.** This works as it does for any request (plan 131):
   Bob gets her times and chooses one.
4. **Maya declines Bob's request.** Bob reads, on his screen and in his email: "Maya is no
   longer available at that time." He is not told that she declined, and never that someone
   else was accepted.
5. **Maya does nothing.** Bob's request ends when its time to answer is over, as every request
   does. Because her time was taken, Bob reads the same sentence: "Maya is no longer available
   at that time", not "Maya did not answer in time".

The sentence "accepted another request" disappears everywhere a customer could read it: on
screens, in emails, in the apps. Requests that ended that way in the past read "The host is no
longer available at that time." from now on.

## What the founder said (15 December 2026)

First, about the requests page: "if several people request the same time, accepting one
request does not automatically decline the rest of the requests, it makes the rest of the
request 'accept' option disappear. but there are the options of propose a new time and
decline, and it would be up to the host to determine which actions to take from that point
on."

Then, when told that today Bob's request ends by itself and he gets an email: "that is
terrible since Maya could propose another time to Bob. and 'saying Maya accepted another
request.' makes Bob feel that he is insignificant. we should never say 'Maya accepted another
request.' to Bob especially an email to Bob about it. maybe something like 'Maya's was no
longer available at this time' if Maya declined instead of proposing a new time".

## The rules

1. **Nothing ends a booked request by itself any more when its host's time gets taken.** That
   holds for every way her time can get taken: she accepts another request, a customer books a
   time she kept for them, a member books with their membership, a call is moved onto that
   time, a call under way is made longer, or she herself books a call with another host as a
   customer.
2. **A request "clashes"** when the host has a booked call (hers as a host, or her own as a
   customer) that touches the request's time or the break after it. This is the same test that
   ended such requests until now.
3. **A clashing request has no "Accept".** Where the button stood: "You are no longer free at
   this time." "Propose another time" and "Decline" stay. If the call that was in the way is
   cancelled or moved away, "Accept" is back, because the test is made each time the list is
   read. A press on "Accept" that still arrives (an old screen) is refused, as today, by the
   database's own rule that a host cannot be in two calls at once.
4. **Declining a clashing request** ends it as declined. The customer's sentence and email are
   "… is no longer available at that time", with "You are welcome to ask for a different
   time."
5. **A clashing request that runs out** (the host did nothing until its time to answer was
   over) ends as "not answered", but the customer's sentence and email are the same "no longer
   available at that time".
6. **A request for a call right now is the exception.** It lives for two minutes, nobody can
   propose another time for it, and its customer is waiting on a screen for an answer. When
   the host takes another call it still ends at once, as today. Its customer reads "… is no
   longer available", never "accepted another request".
7. **The host's own words change with it.** The hint beside several requests for one time
   ("Accepting one ends the others. To offer someone a different time, propose it before you
   accept.") goes. After accepting she reads "Accepted. The call is booked." without "anyone
   else who asked for that time has been told".

## Which points are whose

The founder's: rules 1 (for accepting), 3 and 4, and that nobody is ever told "accepted
another request".

Mine (Fable's):

- Rule 1 for the other five ways her time gets taken. The founder spoke of accepting; the same
  thing happens in the other five, with the same email, so they follow the same rule.
- Rule 5. Without it Bob, whose request Maya left alone, would read "did not answer in time",
  which is colder than what he reads today.
- Rule 6, the exception for a call right now.
- The words "You are no longer free at this time." for the host.
- Requests of the past that ended as "accepted another request" read "no longer available"
  from now on. Nothing is rewritten in the database.

## What gets worse, said plainly

Today Bob learns within a second that the time is gone, and can ask for another. With this
plan, if Maya does nothing, Bob waits until the request's time to answer is over (up to 24
hours, less when the call is near) before he learns it. Until then his own calendar keeps that
time for the request, and the request counts towards how many he may have waiting. Maya gets
the usual reminder to answer. This is the price of giving Maya the chance to propose another
time.

## Not built, and why

- **A reminder of its own** for a request that clashes. The usual reminder to answer covers it.
- **Hiding "Accept" because of a time she keeps for someone, or because of a request of her
  own that still waits.** Both can be undone by her (remove the kept time, take the request
  back), and pressing "Accept" already says exactly that.
- **Telling Bob "the time was taken, Maya may propose another".** It would be the same message
  in other words: someone else got the time.

## How it is built

- `endRequestsInTheWay` (in `src/lib/booking/bookings.ts`) ends only requests for a call right
  now. Its six callers stay as they are.
- One new question, asked in the database: does this host have a booked call that touches this
  request and its break? It is asked for the host's list (website and apps), for the request's
  own page, when she declines, and when a request runs out.
- A new reason, written on a request that was declined or ran out while it clashed: "the host
  is no longer available at that time". The customer's sentence, the home page's line and the
  emails are chosen by it.
- The apps get one new field with the host's line; "Accept" is already left out by every app
  when the server sends none (as for a host who has not confirmed her ID).
- The words: "accepted another request" leaves `request-words.ts`, `home/words.ts` and
  `emails.ts` for the customer.

## How it is tried

- Unit tests for the words: no customer sentence contains "another request".
- The check scripts that play today's rule (booking, kept time, member calls, extending, call
  now, the home page, the apps' requests) are changed to the new one: the second request
  stays, has no "Accept", can be proposed another time, declined, or left to run out, and no
  email says "another request".
- A look in a browser and on the iPhone: Maya's list with a clashing request, and Bob's screen
  after she declines.

## As built (15 December 2026)

Built as the rules above say, on the website and in the phone apps.

- **Maya's list and a request's own page.** A request whose time a call of hers has taken
  shows "You are no longer free at this time." where "Accept" stood, with "Decline" and
  "Propose another time". On the website's page of one request, which has no form for another
  time, "Propose another time" is a link to her list.
- **What ends by itself.** Only a request for a call right now, as before.
- **What Bob reads.** After a decline, or when his request ran out, while her time was taken:
  "The host is no longer available at that time." on his screen, and an email headed "Maya is
  no longer available at that time". Requests that ended the old way in the past read the same.
- **Gone.** "Accepting one ends the others…" beside several requests for one time; "…and
  anyone else who asked for that time has been told" after accepting; "Choose one." above
  requests that can no longer be chosen.

**Where it is.** `timeTaken` and `requestsWithTimeTaken` in `src/lib/booking/bookings.ts` (the
one question to the database), `endRequestsInTheWay` there (now only for a call right now),
`decline` and `endUnanswered` (the new reason, `TIME_TAKEN` in `rules.ts`); the words in
`request-words.ts`, `home/words.ts`, `emails.ts`, `waiting-words.ts`; the screens in
`src/app/host/requests/request-list.tsx`, `src/app/bookings/[id]/page.tsx`,
`src/lib/app-door/requests.ts` and `booking.ts`, `mobile/src/requests/list.tsx`,
`mobile/src/app/bookings/[id].tsx`.

**Tried**, on a private test database with Stripe's test side: the check scripts that played
the old rule now play the new one and pass (`booking-check`, `kept-time-check`,
`member-calls-check`, `extend-check`'s story, `now-check`, `home-check`,
`app-requests-check`, `app-booking-check`), with `pay-after-check`, `propose-times-check`,
`move-call-check`, `app-proposals-check` and `app-sweep-check` unchanged and passing. A look
in a browser and on the iPhone simulator: Maya's list with Bob's request for a time she has a
call at, her decline, and the email written for Bob.

**Found on the way, not from this plan.** Six checks about a saved card being removed from
Stripe after a call fail in `extend-check` and `booking-check`. They fail the same way on the
main code without this plan, so they were left for a look of their own. Two older checks were
brought up to date: `home-check` still expected the one-time form of "Propose another time"
(replaced in plan 131, part 1), and `app-booking-check` did not know the new part of plan 131,
part 3.

## The reviewer's read of the code (Astra, 15 December 2026)

Six points. Three taken:

- A host who books a call of her own was still told "requests to you for that time end".
  It now says "you can no longer accept requests for that time" (a kept or proposed time, and
  a member's booking).
- The address a waiting "call now" page asks could still hand out the old stored reason
  "the host accepted another request" for a request that ended before this plan. It is handed
  out in today's words.
- A decline no longer depends on how the request's id was written (capital letters).

Three not taken, and why:

- A request runs out in the minute after its host's call was cancelled: it reads "did not
  answer in time". That is true at that moment.
- A host who is suspended: her waiting requests read "was declined", as before this plan.
- A new app with the website of before this plan would not show the old warning. The website
  goes live first, and no app is in a store yet.

## CodeRabbit's read (15 December 2026)

Two points. Taken: one check in `booking-check` looked at every email in the test database,
where an old run's email could fail it; it now looks only at its own run's people. Not taken:
in the minutes between the website going live and the helper going live, the old helper would
end an overdue clashing request with "did not answer in time". The website goes live first and
the helper right after, so this is a matter of minutes, and the sentence is not untrue.

## The reviewer's read of this plan (Astra, 15 December 2026)

Eight points. The reviewer confirmed that the test of rule 2 covers the same cases as today's
ending, that a late press on "Accept" is refused on every path, that the calendars can show a
call and a request at one time, and that no money step is touched. Taken:

- *The reason itself reaches a waiting screen.* A request for a call right now that ends
  because she took another call carried the reason "the host accepted another request", and
  that reason travels to the customer's waiting screen (it is not shown, but it is sent). The
  reason written from now on is "the host is no longer available".
- *"2 people asked for this time. Choose one."* above two requests that can no longer be
  accepted. The line is left out where a call of hers has that time.
- *The request's own page on the website* has no form for another time, so with "Accept" gone
  only "Decline" was left there. It now has a link, "Propose another time", to her list.

Not taken, with the reason:

- *An email already waiting to be sent at the moment this goes live* keeps its old words. That
  can be one email, once.
- *A host may have 100 requests waiting, and at 100 her page shows no open times.* Requests
  that stay count towards the 100 until they are answered or run out (a day at most). A host
  with 100 waiting requests has not been seen; if one comes, the number is one line.

## For the lawyer

Nothing new. The Payment Terms say that a request that is declined, passed over or not
answered costs nothing (6.5); that stays true.
