# Plan 77: a bad connection on the host's side refunds itself

**Status:** Everything is built and merged (3 December 2026): part 1, the record (1a and 1b),
and part 2, the automatic answer ("Part 2 as built", below). **The switch starts on "On":** the
founder said on 3 December 2026, after part 2 was merged, "I want it to be switched on by
default" (decision 16; "The switch" below says what that means and what must be in place
before real calls). The two phone apps' call screens were looked at the same day ("The look
at the phone apps", below). The plan was written 3 December 2026 by the planner (Fable), from
the code as it is on `main` after pull request 212, from what the founder said that day, and from
test runs the same day (what they showed is near the end). Astra (gpt-6.2-astra, high effort)
checked it the same day: "ready with changes", nine points; CodeRabbit read the pull request
(four points). What was taken and what was not is at the end. The founder agreed to the two numbers of "bad" the same day (decision 7), then to the whole
call, to "the host cannot undo it" and to the email copy (decisions 9 to 11), and left the legal
points to the planner (decision 12; "The agreements and the law").

It builds on plan 13 (refund requests), which left automatic refunds "for later". Plan 13's main
limit for that later plan is kept: the app can say yes by itself, and it can never say no by
itself.

## For the founder: what this is

Today Maria, a customer, can ask for a refund after a call and choose "The connection was bad".
Tom, the host, then decides. Nothing is automatic, because the record of who had the bad
connection reaches us through the two people's own phones, and a customer could change what her
phone sends.

After this plan:

1. **Our own server is told the grades.** For every call, a small program on our server joins
   the call as a hidden member. The video service tells it, every few seconds, how good Tom's
   connection is and how good Maria's is. Nothing passes through anybody's phone, so neither of
   them can change it.
2. **A clear case refunds itself.** Maria asks for a refund and chooses "The connection was
   bad". If our server's record shows that Tom's connection was bad for a large part of the time
   they were in the call while Maria's was fine, the app answers in Tom's place, at once:
   "charge nothing". Maria is told she will not be charged. Tom is told why, with the record.
3. **Every other case stays as it is today.** If the record does not show that, or there is no
   record, Tom decides, as today. The app never refuses a request by itself.

Because the money for a call is only held on the card for the first day and not yet taken, "charge
nothing" simply lets the hold go. No card fee is lost and no money has to be sent back.

## What the founder decided (3 December 2026)

1. When a customer asks for a refund because of the connection, and we know that the host's
   connection was bad, the refund is automatic.
2. "Know" means a record that our server gets straight from the video service through a hidden
   member of the call, not a record that passes through a phone.
3. **No sound and no picture of a call may reach our server.** The hidden member is signed up
   with the stream switched off ("Way 2").
4. **Neither person may ever see a third party anywhere in the call.** Seeing one would
   discredit Connect.
5. **The feature stands on its own.** It can be switched on or off without affecting the other
   modules of the app.
6. **A customer who leaves a bad call early is still refunded in full.** The founder's example:
   Maria booked 30 minutes, was in the call for 5 minutes, ended it and asked for a refund
   because Tom's connection was bad, "and it is true". She gets the full refund. Without this
   plan she would pay for all 30 minutes, because a customer who ends a booked call pays for
   the time he booked (plans 51 and 57).
7. **What "bad" means: a quarter of the time together, and never less than 2 minutes.** The
   planner proposed it; the founder said "I agree". It is spelled out under "What bad means"
   below.
8. **Both people are told in the app, at once, with the reason and the evidence clearly
   given.** When the app refunds by itself, the host and the customer each see, in the app and
   right away, what was decided, why, and what the record shows. The founder said this about
   the customer who left early ("in-app right after the call"); it holds for every automatic
   refund.
9. **The whole call is given back, not only the bad minutes.** Every charge of it, including
   time added during it and, when Maria ended early, the booked time she did not use. The
   planner proposed it; the founder said "I agree" (3 December 2026).
10. **Tom cannot undo it, and can write to Connect.** There is no button for him to object. The
    planner proposed it; the founder agreed the same day. What "write to Connect" has to mean
    is under "The agreements and the law" below.
11. **An email copy goes out beside the notice in the app.** Agreed the same day.
12. **The legal points were left to the planner:** "you can research and put your lawyer hat on
    to make the best decision". The decisions are under "The agreements and the law" below.
    They are the planner's, not a lawyer's.
13. **When a person's review finds that an automatic refund was wrong, Connect pays the host
    that call's earnings from its own money.** The planner asked, because it is the one legal
    decision that can cost Connect money; the founder answered "Yes, Connect pays" (3 December
    2026). The customer is not charged again.
14. **The switch has three positions: off, record only, on.** The founder asked for a switch
    (decision 5); the middle position was the planner's addition. The founder said "I agree
    with both" (3 December 2026). The positions are described just below.
15. **One quiet line before a call says that the connection is measured.** The second of the
    "both" (3 December 2026). The words are under "The agreements and the law", point 1.
16. **The switch starts on "On".** After part 2 was merged the founder asked whether a bad
    connection on the host's side now refunds itself, heard that the switch was still "off",
    and said: "I want it to be switched on by default" (3 December 2026). "The switch" says
    what must be in place before real calls.
17. **When the customer's own connection was the bad one, the host decides,** whoever ended
    the call; and the customer's agreement says so (the founder, 3 December 2026). The app
    already works that way (only the host's bad connection counts, and never while the
    customer's own was bad too), and the Payment Terms in force say it in sections 9.2 and
    9.3. The proposed new paragraph for section 9.3 now says it in so many words
    (`docs/legal/bad-connection-refund-proposed-wording.md`, point 3).

## What "bad" means (the founder agreed, decision 7)

Two numbers:

- Tom's connection was "poor" or "lost" for **at least a quarter of the time the two were in
  the call together**, counting only the moments when Maria's own connection was "good" or
  "excellent";
- and for **never less than 2 minutes** in all.

Examples. In a 30-minute call, a quarter is 7 and a half minutes: with 8 bad minutes the refund
is automatic, with 5 it is not and Tom decides as today. Maria booked 30 minutes and left after
5: a quarter of 5 minutes is little more than 1 minute, so the 2 minutes count: if Tom was
"poor" for 2 of those 5 minutes, she is refunded in full; if for 1 minute, Tom decides.

Why a quarter. The video service's "poor" is a hard grade to get. Its own code puts "poor" at
40 or less on a scale of 100, and by the international standard for call quality nearly all
people are dissatisfied below 50. So a "poor" minute is a minute that was really broken, and a
conversation broken for a quarter of its time was not the call Maria paid for.

Why never less than 2 minutes. One short stumble of a few seconds shows as about half a minute
of "poor", because the grade drops fast and climbs back slowly. Without the 2 minutes, a
customer who wanted out of a booked call could wait for Tom's first stumble, end the call, and
get the whole booking free.

Moments when both were bad do not count against Tom, because then the trouble may not have been
his. There are no real calls yet to set these two numbers by, so each is one number in one
place, and the "record only" position below is there to look at real calls before money moves.

## The switch (decision 14)

The founder asked for a switch that turns the feature on or off (decision 5). Its middle
position was the planner's addition, and the founder agreed to it (decision 14). The legal
decisions further down are still the planner's. (Choices B and C of the first version, the
whole call and "Tom cannot undo it", are the founder's decisions 9 and 10.)

**A switch with three positions.**
- *Off:* the hidden member joins no call. The app is exactly as it was before this plan.
- *Record only:* the hidden member joins calls and the grades are saved. Nothing is refunded
  automatically. The founder can see the record on a refund request.
- *On:* as described above. **This is where the switch starts** (decision 16, the founder's,
  3 December 2026: "I want it to be switched on by default"), and where it stands if nobody
  ever set it. A database that already existed and still said "off" was moved to "on" by the
  same change; one that somebody had set to "record only" stays there.

The planner's advice had been: once the agreements are in place, go live on "record only" and
look at the records of real calls for a while before moving to "on". The founder chose "on"
from the start. What that asks for before real calls:

- **The hidden member's program must run** on a computer that is on day and night (a go-live
  step, see "Open points"). While it does not run, no new grade is saved, and a call
  without a clear record goes to the host. (Grades saved before it stopped still count: a
  request about such a call can still be answered by the app.) The line before a call is shown
  all the same. For that reason it says "may measure" and not "measures" ("During the call
  Connect may measure how good each person's connection is"): it is true with the program
  running and without. The founder left that choice to the builder (3 December 2026).
- **The new Privacy Policy, Terms of Service, Host Agreement and Payment Terms must be in
  force,** and a lawyer must have read section 42 of `docs/for-the-lawyer.md`. They are still
  drafts. The app is not live, so nothing is owed yet; it is a go-live step.

## The rule, exactly

The app answers "charge nothing" in the host's place when **all** of this is true at the moment
the customer sends the request:

- The switch is "on".
- The reason is "The connection was bad".
- "Bad" as defined above is met, counted only over time in which the hidden member knew both people's grades
  (see "A grade counts only while it is confirmed" below).
- The grades of both people were known for at least nine tenths of the time the two were in the
  call together. A record with big holes proves nothing.
- **Every** charge of the call is still on hold with nothing written down for it: the call
  itself and each addition of time. If any of them was already taken, is being taken, is under
  the founder's review or is disputed with a bank, or the membership month that pays for the
  call is frozen, the app does nothing and the host decides. (Astra's point 2: the present
  answer step would otherwise waive one charge and call the whole request answered.)
- Neither person blocked the other before the call ended. A block placed after the call does
  not stop the automatic answer. (Astra's point 5: otherwise a host could block the customer
  after a bad call and so take the decision back.)

In every other case nothing new happens: the request goes to the host exactly as today.

A member's call (paid with membership time) is treated the same way. "Charge nothing" does there
what the host's own "charge nothing" does today.

A safety report does not change any of this, in either direction: a report is about safety, not
about money (plan 57).

## The hidden member

A small program of its own, not part of the website and not part of the helper. It is written
with the video service's Go kit, because that kit has the "switch the stream off" button and the
kit for our own language does not (checked 3 December 2026).

What it does, and nothing else:

1. Every few seconds it asks our app, at a private address, "which calls should I be in right
   now?" The app answers with the calls that are open and have a real person in the room, and
   an entry pass for each. With the switch "off" the answer is always "none". A call that the
   app has closed is never listed again, so the member cannot bring a closed room back. (As
   built, one narrow case remains: a pass lives half a minute, so a room closed in the very
   second the program was handed its first pass can exist again, empty but for the hidden
   member, for a few seconds. Nobody can enter it. `docs/module-record.md` says why it was
   left.)
2. It joins each of those calls with its pass. The pass says: hidden, a helper program (the
   video service's "agent" kind), may not send picture, sound or messages. It joins with
   "sign up for everything" turned off.
3. For each person it signs up for **one** stream, their sound, or their picture if they joined
   with the microphone off, **with the stream switched off before the sign-up is sent**. The
   video service only tells a member about the people it is signed up for; that is the only
   reason for the sign-up.
4. **Two safeguards for the founder's rule 3.**
   - *Off first.* The switch-off is sent before the sign-up, on the same line, so the video
     service knows the stream is off before the sign-up exists. If the program cannot send the
     switch-off, it does not sign up: that person then has no record, and nothing else changes.
     *As built (part 1a):* the video service's Go kit does not report whether the switch-off
     could be sent; it only writes a line in its own log. So the program sends "off", checks
     that the kit itself now holds the stream as off, and only then signs up, on the same line
     to the video service, where messages keep their order. It cannot know that the "off"
     arrived. The guard behind it is what catches that case, and "switch-off could not be
     sent" is never reported by the program.
   - *A guard behind it.* The program counts what arrives. The video service sends 5 seconds of
     its own empty filler at the start and then nothing. If anything still arrives 10 seconds
     after a sign-up, the program drops that sign-up at once and tells the app. Whatever
     arrives is never opened, kept or passed on: the program has no part that could play or
     save sound or picture.

   Said plainly: the video service gives no confirmation that a stream is off, so these are
   two safeguards and not a proof. In every test run no sound of a call arrived. How the
   promise may be worded is the lawyer's question 2, and the planner's wording until then is under
   "The agreements and the law", point 2. (Astra's point 1; CodeRabbit's point 1.)
5. Each time the video service tells it a grade, it passes "this call, this person, this grade,
   this time" to our app at a second private address, together with the finer score the video
   service sends along (a number from 1 to 4.5). The app saves both. Only the grade is used by
   the rule; the score is kept so that real calls can show whether the two numbers of "bad"
   are right.
6. **A grade counts only while it is confirmed.** The video service speaks only when a grade
   changes. So the program repeats each person's current grade to the app every 30 seconds
   while it is connected and signed up for that person, and stops when it is not. The app
   counts a grade for as long as it keeps being confirmed and no longer, the same way the
   phones' notes are counted today. A gap is "unknown", never filled in. (Astra's point 3.)
7. It leaves when no real person is in the room any more, and when the app no longer lists the
   call.

It holds no key of the video service and no database password, only one secret of its own for
the two private addresses. All rules stay in the app.

If it is not running, or cannot join a call, that call has no record, so no automatic refund,
and everything else works as today.

## What the two people can and cannot notice

From the tests (below): the two people's browsers never list the hidden member, get no "someone
joined" message, and its name is never sent to them.

**One trace.** The video service tells each browser how many members the call has, and that
number is 3, not 2. Marking the member as a helper program did not change this on the video
service's cloud (tested). The website and the phone apps do not show this number anywhere
today.

So two rules for the build, and for everything built later:

- No screen of the website or the apps may show the video service's head count, or a list of
  members that it did not build from the real people.
- A check with the real call screen, on the website and on both phones, with the hidden member
  in the room: each person sees exactly one other person, no third name, no third tile, no
  notice, nothing in the chat.

## What changes in the rest of the app (kept to four small places)

Everything new lives in its own folders: the Go program in `quality-member/`, the app's side in
`src/lib/quality-member/`, one new table for the grades, two private addresses. The grades are
removed 60 days after the call, like the phones' notes today.

The existing code is touched in four places only:

1. **The attendance door** (`src/lib/attendance/save.ts`) does not keep the video service's
   messages about the hidden member. So the attendance log, the charge, the dispute evidence
   and the stand-in check see exactly what they see today.
2. **Asking for a refund** (`askForRefund`) decides inside the step that saves the request, with
   the locks it already holds: either the automatic answer and its two notices are saved, or
   the ordinary request and its invitation to the host. Never both, so Tom is not first asked
   to answer and then told the app did. The money is settled after that step, by the code that
   settles a host's answer today. With the switch off or on "record only" nothing in this step
   changes. (Astra's point 6.)
3. **Who decided.** The request is saved as decided by Connect, with no person named, and the
   payment's record of who lowered the charge says Connect too, not the host. (Astra's point 8:
   today the code would write the host there, and the column for the person only takes a real
   account.)

4. **When a customer can ask after "End call now".** Today nobody can ask for a refund before
   the booked end of the call (`askBy` in `src/lib/refunds/requests.ts`). So Maria, who ended
   a 30-minute call after 5 minutes, would wait 25 minutes before she could ask, and decision 8
   ("in the app, right after the call") could not happen. The change: when a call was ended
   with "End call now", asking opens at that moment, for either reason, on the website and in
   the phone apps. Nothing else about the time to ask changes: it still ends 24 hours after the
   call's start. A call that was not ended with the button opens at its booked end, as today.
   This is the one change that is also there with the switch off. (CodeRabbit's point 4.)

The phones' own notes and the summary people see today stay as they are. On a request about the
connection, the server's record is shown first, where there is one.

## What both people are told (decision 8)

**In the app, at once.** The app decides at the moment Maria sends her request, which is
normally right after the call, on the results screen she is already looking at. So:

- **Maria** sees the answer on that same screen as soon as she has pressed "Send request", on
  the website and in the phone apps. She does not wait for anything.
- **Tom** gets a notification on his phone at the same moment (the app already sends one when a
  refund is asked for), and it opens the call's results screen, where the whole notice stands.
  On the website the same notice is on the call's page.
- The email that every refund answer already sends goes out too, with the same words, as a
  written copy (decision 11).

Each notice has three parts: what was decided, the reason, and the evidence.

**The evidence, the same for both:**
- how long the two were in the call together;
- for how long the host's connection was "poor" or "lost" while the customer's was fine, and
  between which times of the call (for example "from minute 2 to minute 4");
- how the customer's own connection was graded over the same time;
- one line saying where it comes from: "These grades were given by the video service itself
  during the call. They did not come from either person's phone or browser."

**Both notices say that the app decided, and how to have a person look at it.** The law in the
United Kingdom and the European Union asks for both ("The agreements and the law", point 3).

**Maria, the customer:** "You will not be charged for this call. Connect's app decided this by
itself, from the video service's record. Reason: Tom's connection was bad for a large part of
it. The record: you were in the call together for 5 minutes. For 2 of
them, from minute 2 to minute 4, Tom's connection was poor while yours was good." When she
ended the call early, one more sentence: "You ended the call before the booked 30 minutes were
over. Because of Tom's connection you are not charged for the rest either." (Only when she
ended it herself: the rest of a call Tom ended was never hers to pay.)

**Tom, the host:** "Maria asked for a refund because of the connection, and Connect's app has
decided by itself, from the video service's record, that this call is not charged. Reason: your connection was bad for a large part of it. The
record: you were in the call together for 5 minutes. For 2 of them, from minute 2 to minute 4,
your connection was poor while hers was good. Maria ended the call after 5 of the booked 30
minutes. If you think this is wrong, write to us within 14 days and tell us why. A person at
Connect will look at the record and answer you." With a link to the connection check, so he
can test his connection before the next call.

**The founder's list** of requests shows which were answered by the app, with the same record.

## The agreements and the law: what the planner decided

The founder left these to the planner on 3 December 2026 (decision 12). **The planner is not a
lawyer and this is not legal advice.** It is the planner's best reading after looking up the
law that day, written so that a lawyer can say "yes" or correct it quickly. The questions stay
in `docs/for-the-lawyer.md`, section 42, and the proposed sentences for the four documents are
in `docs/legal/bad-connection-refund-proposed-wording.md`.

**The short answer.** The hidden member is most likely lawful as planned, and it needs more
than one sentence in the Privacy Policy, but not much more: it has to be said plainly in the
agreements and in one line before a call, the promise about sound has to be worded as what
Connect does and not as what can never happen, and Tom needs a real person to turn to. None of
this changes the feature.

**1. The hidden member is never a secret.** It is not shown in the call, because it is not a
person. But the Privacy Policy and the Terms of Service say plainly that Connect's server is
connected to the call's room, what it receives and what it does not, and that joining a call
means agreeing to this. One quiet line also stands on the page from which a person enters a
call: "During the call Connect may measure how good each person's connection is. No sound or
picture of your call is sent to Connect." (It first said "measures"; see "The switch".)

Why. The laws that forbid listening in on a call (the American federal one, California's and
those of the other states that want every person's consent) are about the *contents* of a
conversation: what was said and shown. The hidden member receives none of that, only a grade,
so these laws most likely do not apply at all. But California's law is unsettled, people sue
under it often, and it costs up to $5,000 for each breach. Consent ends that argument, and
consent is only worth something when the person was told the exact thing. There is also the
plain reason: someone technical can find the head count of 3 (see "What the two people can and
cannot notice"). A connection that Connect described itself is harmless when found. One that
Connect hid would do the very damage the founder's decision 4 is meant to prevent.

The line before the call is the planner's addition and can be left out. Without it the consent
rests on the agreements alone, which is weaker for people who signed up before the new
versions.

**2. The promise is worded as what Connect does.** Not "no sound or picture ever reaches our
server", but: "It is set up so that the video service sends it no sound and no picture of your
call, and it has no means of playing or keeping either", next to the sentence the Privacy
Policy already has, "We do not record or listen to calls." This goes for the founder's own
words to users and the press too.

Why. Both sentences are true today and stay true if the video service or our program ever has
a fault. An absolute promise would be broken by one fault, and the video service gives no
confirmation that a stream is off (see "The hidden member", point 4). A company that makes an
absolute privacy promise it cannot prove is the classic case for a regulator.

**3. Tom can have a person look at it, and that has to be real.** Decision 10 stands: no
button, the decision takes effect at once, Tom writes to Connect. What the law adds, in the
United Kingdom and the European Union, where hosts can live, for a decision about a person's
money that no person took part in:

- the notice says that the app decided by itself (now in the wording above);
- Tom can say why he thinks it is wrong, within 14 days, and a person at Connect with the
  whole record in front of them answers within 30 days (the grades are kept for 60 days, so
  the record is still there);
- that person must be able to change the outcome. Maria's hold on her card is gone by then
  and she is not charged again. So when the person finds that the record was wrong, **Connect
  pays Tom what he would have earned from that call, from its own money.** Nothing is built
  for this: the founder does it by hand, and with a strict rule and "record only" first it
  should be rare. This is the one legal decision that can cost Connect money, and **the
  founder said yes to it** (decision 13).

The same route serves Maria if she ever wants a person to look at a decision.

**4. The agreements say the rule, with its numbers, before it takes anybody's money.** The Host
Agreement says that Connect may decide by itself that a call is not charged, when, that the
whole call is then unpaid, that the video service's record as Connect received it is what
counts, and how to ask for a person. The Payment Terms say the same to customers, with "may",
because the feature has a switch. The Privacy Policy describes the rule in plain words, which
the law asks for when a machine decides.

**5. The grades are used for refund requests and disputes, and for nothing else by the app.**
The app does not rank, warn or pause a host because of them. This keeps the feature inside
what people were told, and it answers the worry about hosts in places with weak internet: the
rule is the same for everybody, and it is about one call that the customer did not get, not
about the host. The Host Agreement tells hosts that a good connection is their part and points
to the connection check.

**6. Nothing new about how long or where.** The grades from the server are kept 60 days, like
the grades from the phones today, and the video service is already named in the Privacy Policy.

**7. The order of going live.**
- "Record only" needs points 1 and 2 in force: new versions of the Privacy Policy and the
  Terms of Service, and the line before a call.
- "On" needs points 3 and 4 as well: new versions of the Host Agreement and the Payment Terms,
  and the two numbers in them as they stand after the "record only" time.
- New versions are announced the way plan 46 part 2 built it, 30 days ahead. The European rule
  for platforms asks for 15 days towards hosts, so 30 is enough.
- A lawyer reads section 42 before real calls. The planner's reading is good enough to plan
  and build by. It is not good enough to go live by. (Written when the switch was born "off";
  it starts on "On" since decision 16, so the lawyer's reading is now a go-live step.)

**What risk is left, said plainly.** In the United States: a small chance that someone sues in
California anyway and Connect has to argue that a grade is not "contents" and that the person
agreed. In the United Kingdom and the European Union: that a regulator finds the review of an
automatic decision too thin. Both are far smaller with the points above than without them.

## How it is built: two parts, each its own pull request

**Part 1: the record.** Built in two pull requests.

*Part 1a (built 3 December 2026).* The Go program (`quality-member/`), the two private
addresses, the table, the switch (born "off"; "record only" exists but is for the founder to
choose once the agreements are in place), the attendance door, and a founder's page with the
switch and the record of the latest calls (`/admin/connection`). Nothing a customer or host
can see. Checked with the real call screen of the website: nobody sees it, a person who joins
with the microphone off still gets a grade, and a call played through with the hidden member
in the room closes as without it (`scripts/quality-member-real-check.ts`;
`docs/module-record.md` has the results). The record on a refund request itself comes with
part 2, where it is used. The same look on the call screens of the two phone apps was made
on 3 December 2026 ("The look at the phone apps").

*The line before a call was taken out on 16 December 2026.* The founder saw it on a call's page
in the phone app and asked for it to be removed ("remove this grey text"). It is gone from the
website and the apps; the Privacy Policy and the Terms of Service still say it. What part 1b says
below is the record of what was built. For the lawyer: section 87 of `docs/for-the-lawyer.md`.

*Part 1b (built 3 December 2026).* The one line before a call (decision 15), shown only while
the switch is not "off": on the website in the camera and microphone check, in the phone apps
on the call's page, under the box with "Go to the call". The words are the ones of
`docs/legal/bad-connection-refund-proposed-wording.md`, point 5. The new Privacy Policy and
Terms of Service go in after the lawyer.

**Part 2: the automatic answer (built 3 December 2026; "Part 2 as built" says how).** The rule, the "on" position, the words and emails, the
founder's list, a check script for the rule (clear case; not enough bad time; under 2 minutes;
the customer left early and asks at once; both bad at once; holes in the record; a charge already taken; a
frozen month; a block during the call; switch off). The agreements' new versions go in as
"The agreements and the law", point 7, says: the Privacy Policy, the Terms of Service and the
line before a call with part 1, the Host Agreement and the Payment Terms with this part, all
after the lawyer.

## Part 2 as built (3 December 2026)

With Tom as the host and Maria as the customer.

- **The switch has a third position, "On"** (`/admin/connection`). On "Off" and on "Record
  only" the app answers nothing by itself. The page says the rule with its numbers and lists
  the requests the app answered by itself, each with its record in one line.
- **The rule** is one small file with no reading in it (`src/lib/quality-member/decide.ts`,
  with tests): a quarter of the time together and at least 2 minutes, both grades known for
  nine tenths of the time together, counted only inside the times the attendance log says the
  two were together. The other conditions (every charge still open, no frozen month, no block
  before the call's end, the attendance final) are asked in
  `src/lib/quality-member/auto-answer.ts`, inside the locked step that saves the request.
- **What is saved.** The request is saved as answered by Connect with no person named, with
  "charge nothing" for every charge, and with the record the app decided by (time together,
  bad time, between which minutes, the grades, and how the call ended). The notices are
  written from that saved record, so they read the same after the grades themselves are
  removed at 60 days. The saved record is removed with the rest of the request after a year.
- **What Maria sees.** On the call's page, at once: "Your request was answered at once. What
  was decided, and why, is written below. You will get it by email too.", then the notice as
  in "What both people are told". The phone apps are sent the same sentences.
- **What Tom sees.** The same notice in his words on the call's page, an email, and a
  notification on his phone ("A refund request on one of your calls was decided by Connect's
  app.") that opens the call's page. He is never shown the form to answer, and an answer of
  his is refused. His notice ends with the page "Test your connection".
- **"Write to".** Both notices name Connect's support address. Nothing is built behind it: a
  person reads the email, looks at the record on the founder's page and answers by hand. The
  14 days for Tom are words in the notice; no code counts them.
- **After "End call now"** asking opens at once, with the switch in any position. And when
  the app answered by itself, the call's page no longer says "Because you ended it, your whole
  booked time is charged": that rule does not hold for this call, and the notice says what
  does. (Found in the real look in the browser: the two sentences stood one above the other.)
- **The founder's list of waiting requests** (`/admin/reports`) shows the server's own record
  on a request about the connection that the app left to the host.
- **Checked** with `scripts/auto-refund-check.ts` (52 checks, real holds on a test card in
  Stripe's sandbox): the clear case with both emails, both phones, the page's words, the
  founder's list, Tom unable to undo it, and the hold let go at Stripe; ended early and asked
  at once; time added (every charge or none); every case where nothing new happens (too little
  bad time, under 2 minutes, both bad, holes, a charge under review, a block during the call,
  somebody still connected, the other reason, "Record only", "Off"); a block after the call.

**Limits, said plainly.**

- A member's call and a frozen membership month are not played through in that script. The
  code asks for them, and "charge nothing" for a member's call is the host's own path, which
  `scripts/member-calls-check.ts` plays.
- If Tom is still connected when Maria asks (his phone never told the video service that he
  left), the attendance is not final, so the app decides nothing and Tom answers as today.
- The app decides at the moment Maria sends. It does not look again later: a request it left
  to the host stays with the host, also when the last grades arrive a moment after.
- A grade ends when the person leaves the call. After coming back, nothing is known about them
  until the first grade of the new connection arrives; that time counts as unknown, not as bad.
  (Astra's check of part 2; `docs/module-record.md` has all six points and what was taken.)
- A message from the video service that arrives after Maria has asked can no longer change
  the answer. The rare case costs one free call (decision 13).
- What the video service says about a person between two stays (a "lost" just after Tom
  dropped out) is left out. Every minute in a notice is counted from the booked start of the
  call. (CodeRabbit's review of part 2.)

## The look at the phone apps (3 December 2026)

Made on the Android test phone and the iPhone simulator, with the test build of the app, the
test website on this computer, a real room at the video service and the real program. Hana was
the host on the Android phone and Cory the customer on the iPhone, in one call with each
other; the switch stood on "Record only".

- **The line before a call** is on the call's page in both apps, under "Go to the call".
- **In the call, with the hidden member in the room** (the video service listed three members:
  the host, the customer and "connect:quality-member", hidden), neither phone shows a third
  person, a third picture or a count. The iPhone showed the other person's picture, its own
  small picture and the buttons; the Android phone showed "Cory Customer has their camera
  off." (the simulator has no camera) and the buttons. Grades were saved for both while they
  talked.
- **"End call now" pressed on the Android phone** closed the room for both with the hidden
  member in it: both phones showed "The call has ended", the room was empty at the video
  service, and the program left.

How it was done, for the next look: the video service cannot reach this computer, so "joined"
for both people was handed to the attendance door by a throwaway script, as the real run
does; without that the app names no call to the program. The Android app refuses pictures of
a call, so its call screen was read as text. Not looked at on a phone: the refund notice on
the results screen. It is made of the sentences the server sends, which
`scripts/auto-refund-check.ts` checks for both people.

## What the tests of 3 December 2026 showed

Throwaway rooms on the video service's test account. Two hidden Chrome browsers with pretend
cameras were Tom and Maria, with the same kit version as the website. No database and no app
server were involved.

- A hidden member that is signed up for nothing is told only its own grade. Signed up for each
  person's sound, it is told both people's grades, at the same moments as their own browsers.
- **With the Go kit and the stream switched off, no sound of the call arrived.** For the first
  5 seconds the video service sent empty filler: 251 packets per person, every one of them the
  same bytes, the video service's own "silence" frame. After that, nothing. The grades kept
  coming. It made no difference whether the switch-off was sent just before or just after the
  sign-up.
- With each grade comes a finer score from 1 to 4.5. In the tests "excellent" was about 4 and
  more, "poor" about 1.6, "lost" about 1.3.
- Tom's connection made choppy: the hidden member recorded Tom "good", then "poor" about 15
  seconds in, and Maria "excellent" throughout. It took about 20 to 30 seconds after the
  trouble ended for Tom's grade to climb back.
- Tom cut off for 8 seconds: "lost", then "poor", "good", "excellent", about 25 seconds in
  all. Tom's own browser could report nothing during the cut.
- The video service speaks only when a grade changes: while Tom stayed "poor" for 40 seconds,
  nothing was sent.
- Neither browser listed a third member or got any event about one, and the hidden member's
  name never appeared in anything the video service sent them (searched byte for byte). The
  head count they were told was 3, also with the member marked as a helper program.
- **Marked as a helper program, the member does not keep a room open:** the room closed by
  itself about 20 seconds after both people had left, and the member was put out. Without that
  mark the room stayed open for as long as the member stayed.
- The speed and smoothness of Tom's and Maria's video were the same with and without the
  hidden member (a rough look, not a measurement).
- The video service's own list of members, asked from a server, carries no grade. Its $500
  plan gives one mixed quality line per call, not one per person. So there is no simpler way
  to get these grades.

**How the video service works out a grade** (read in its public code, `scorer.go`, on 3
December 2026). It keeps a score from 0 to 100 for each stream a person sends and receives,
from three things: how many packets are lost, how much less is arriving than expected, and
whether the sharper versions of the picture are missing. Above 80 is "excellent", above 40
"good", above 20 "poor", and "lost" is when nothing arrives at all. The score drops fast and
climbs slowly. A person's grade covers both directions of their own connection.

**Not proven yet:**
- Real packet loss. The choppy connection was made by holding Tom's browser still in short
  bursts; two ways of faking true packet loss in Chrome had no effect.
- The real call screen and the phone apps. That is part 1's check.
- A person who joins with the microphone off (the sign-up for the picture instead). Astra
  read this in the code; it was not run.
- What the video service charges for a hidden member. Its price list says $0.0005 a minute for
  each member once the plan's monthly minutes are used up, which would be under one cent for a
  15-minute call. Whether a hidden helper program counts, and as what, is not written there.
- Grades also wobble between "excellent" and "good" on a healthy connection. Only "poor" and
  "lost" count in this plan.

## Astra's check (3 December 2026)

Verdict: "ready with changes". Nine points.

**Taken:**
1. A switch-off that fails could let real sound in: sign up with the stream already off, and
   drop the sign-up if anything keeps arriving (the guard above).
2. The answer must cover every charge of the call or none; a frozen membership month counts as
   "not open".
3. Being in the room is not the same as knowing the grades: sign up for the picture when there
   is no sound, repeat the grade every 30 seconds, count only confirmed time.
5. A block placed after the call must not hand the decision back to the host. Taken in a
   simpler form than Astra's (which sent such a request to the founder to decide by hand):
   only a block placed before the call ended stops the automatic answer.
6. Decide inside the step that saves the request, so one email goes out, not two.
7. Mark the hidden member as a helper program. Tested the same day: the room then closes by
   itself. Astra also expected the head count to stay at 2; on the video service's cloud it
   stayed at 3.
8. Save the decision as Connect's, with no person, also on the payment.
9. The switch is born "off".

**Not taken:**
4. Astra wanted the quarter measured against the whole booked time when a customer ends a call
   early, so that ending early cannot shorten it. The founder decided the opposite the same day
   (decision 6): Maria, who left a bad 30-minute call after 5 minutes, is refunded in full.
   The "never less than 2 minutes" is what stands against a customer who ends a
   call at the first stumble.

## CodeRabbit's review of the pull request (3 December 2026)

Four points, all taken, the first in part.

1. *"Prevent call media from reaching the server"* (it asked for a design in which sound can
   never arrive if the switch-off fails). Taken as far as the video service allows: off before
   the sign-up, no sign-up when the switch-off cannot be sent, and the guard behind it. A
   proof is not possible, and the plan now says so.
2. The lawyer's section did not say that the picture is signed up for when a person's
   microphone is off. Added.
3. The lawyer's section did not say that the finer score is saved with each grade. Added.
4. A customer who ends a call early cannot ask for a refund until the booked end, so "right
   after the call" would not have worked. Read in the code and true: the fourth small place
   above.

## Open points, for the builder and the founder

- **Where the Go program runs.** A program only works while the computer it sits on is
  switched on and online. For calls at any hour that computer has to be on day and night, so
  it is one rented from a hosting company, the same one the always-on helper needs. No hosting
  company is chosen yet, for the helper or for this, because the app is not live. This is a
  go-live step for the founder, like the helper itself.
- **How Connect pays a host after a wrong automatic decision** (decision 13). Nothing is built
  for it: the founder sends the money by hand. If it ever stops being rare, that is the sign
  that the two numbers of "bad" are wrong.
- **The line before a call** (point 1 there). The founder agreed (decision 15); it is part 1b.
- **Attendance, with the video service's real messages.** On the builder's computer the video
  service cannot reach the app, so the real run hands "joined" and "left" to the attendance
  door itself. That the door drops every message about the hidden member is proven with
  messages shaped like the real ones. The first call on a test address the video service can
  reach should be looked at once: the attendance log must hold nothing about
  `connect:quality-member`.
- **A host who loses many calls this way.** Not handled here. The founder's list shows them.
- **A customer who gets many calls free this way.** Not handled here either; the founder's
  list shows them, and "record only" comes first.
- **Showing the customer the outcome before she asks.** Not built: she sees the record as
  today and learns the answer when she sends. While the switch is "On", the sentence before
  the form says that the app answers a clear case by itself (CodeRabbit's review of part 2).
- **After "End call now": are both "left" messages there within seconds?** If one is missing
  when Maria asks, somebody counts as still connected and Tom decides. On the builder's
  computer the video service cannot reach the app, so this was not watched. Look at it on the
  first test address the video service can reach.
- **Mail to the support address about a decision.** Handled by hand (see "Part 2 as built").
  If it ever stops being rare, a button and a list would be the next step.
- **The Host Agreement and the Payment Terms** still have their old words. Their new versions
  go in after the lawyer, and the switch stays off "On" until then.
