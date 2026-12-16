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

## For the lawyer

Nothing new. The Payment Terms say that a request that is declined, passed over or not
answered costs nothing (6.5); that stays true.
