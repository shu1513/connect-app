# Plan 145: calls in your own calendar

**Status:** written on 17 December 2026. **Part 1 is built** (the invitation inside the
emails; `01-invitation-in-the-emails.md`, "As built"), **and so is part 2** (the "Add to
calendar" button, on the website and in the phone apps; `02-add-to-calendar.md`, "2a as
built"), **and part 3** ("Connect Google Calendar"; `03-connect-google-calendar.md`, "As
built"), which is switched off and has not been tried with a real Google account yet. Parts 4
and 5 are a plan only. **No
question waits for the founder.** The last one, what the phone app may do in the phone's
calendar, was answered on 17 December 2026: the phone apps write nothing into a phone's
calendar, and our server is the only writer (decision 6 in "Decided by the founder"). Five
more were decided the same day (decisions 1 to 5), and one more about connecting a calendar
from inside the app (decision 7). Three before them are rules 9 and 11. The parts each have a
file of their own in this folder. They are built in this order: 1, 2, 3, 4, 5. Part 2b, the
app adding calls to the phone's calendar, is set aside and not built.

## For the founder: what this is

Maya is a host. Tom is a customer.

Today, when Maya accepts Tom's request, the call is on Creator Blvd's own calendar and nowhere
else. Tom has to remember it, or type it into his phone himself.

With this plan the call is also in **the calendar each of them already uses**: Google Calendar,
Outlook, or the Calendar app on an iPhone or a Mac. If the call is moved, the entry moves. If
the call is cancelled, the entry goes away. Nobody types anything.

There are three ways to get a call into somebody's calendar, and you asked for all three:

1. **An invitation inside our emails.** The email Tom gets when Maya says yes carries a small
   calendar file. Google Calendar reads it and adds the call by itself. The call's page also
   gets a button, "Add to calendar".
2. **The phone app writes into the phone's calendar.** The app asks once, then adds each booked
   call. (Set aside on 17 December 2026: you chose our server as the only writer, decision 6.
   Someone who only ever uses the phone app still gets every call in their calendar, through
   ways 1 and 3.)
3. **"Connect your calendar", like Calendly.** Tom or Maya presses "Connect Google Calendar"
   once. From then on Creator Blvd writes, moves and removes the entries itself, so the
   calendar is always right. You asked for this for Google, Outlook and iCloud.

## The founder's words (17 December 2026)

> we have calendar in our app, with Calendly google calendar or some kind of interview apps,
> whenever you accept an event, it marks it in your own calendar. ... if a host accepts a
> customer's booking, both of them should actually have this event in their phone or computer
> calendar.

After reading the three ways:

> I want to do all 3 including Outlook and iCloud and Google.

After the plan was written, the same day:

> just to make sure, this process is automatic right? once a booking is confirmed (or canceled
> or changed) then this calendar thing automatically runs yes? I don't want the user to have
> to click around or do extra work

Asked about the person who cancels their own call, who gets no email today:

> when Tom cancels a call himself, his own calendar should also cancel that event

> but if Tom cancels a call himself, he really doesn't need an extra email to be sent to his
> inbox. he knew what he did

Told that an email is the only way into a calendar that is not connected, and that in the real
test Gmail took the entry out although the email was never opened:

> ok let's do that then. better to take it off TOm's calendar

> yes same for Maya when she cancels

About Maya after she presses "Accept":

> I don't want the hosts to get extra emails. but if an email is the only way to put it on
> her calendar, then we have no other choice

After reading the six questions that were left, each with my recommendation:

> go with your recommendations for all 6. but before going with your recommendations, maybe
> ask astra for its opinion

Astra is the second reviewer (GPT-6.3 Astra). It was asked for its own opinion on each of the
six, without being told my recommendations. On five it chose the same as I had. On one, the
iPhone app's calendar permission, it chose differently. So five were decided at once
("Decided by the founder", decisions 1 to 5), and that one was put to the founder again.

Shown what happens on an iPhone with "add only" (the app cannot change Wednesday 2:00 PM to
Thursday 4:00 PM; it can only add a second entry beside the old one), and that a calendar
entry has two possible writers, our server or our app on one phone:

> so just use writer 1, our server to do it instead of the phone app? so the users still get
> the calendar things yes?

Yes. That is decision 6: the server is the only writer. The same day the founder also said
that someone who uses the phone app should not have to leave it, open the website and sign in
there to connect a calendar. That is decision 7.

What the founder asked for is the whole scope. **Not wanted, and not in this plan:** reading
people's calendars to find free times, keeping two calendars in step in both directions,
cancelling a call because someone deleted a calendar entry, a paid outside calendar service.

## How to read the marks in this plan

Every fact says where it comes from:

- **(page)**: read on the service's own page on 17 December 2026. The pages are listed at the
  end of this file.
- **(code)**: read in this repository; the file is named.
- **(tried)**: tried for real on 17 December 2026, before this plan was written.
- **(memory)**: said from memory and not checked. To be checked on the day the part is built.

What the second reviewer (GPT-6.3 Astra) said, and I did not read myself, is marked in words
as the reviewer's.

## Which way works for whom, as far as we know today

- **Someone with Gmail.** The invitation in the email already does everything: Google added
  the call, moved it and removed it by itself (tried). This needs Google's setting "Add
  invitations to my calendar" to be "From everyone". The test account had it so (tried); that
  this is the setting Google starts everybody with is from memory. With another setting the
  person taps once (tried).
- **Someone with Outlook or Hotmail.** Outlook also adds and moves the call by itself, and on a
  cancellation keeps the entry renamed "Cancelled: ..." (tried). But Outlook puts our emails
  into Junk, and nothing in Junk reaches the calendar (tried). Where that stands (the
  builder's notes of 17 December 2026 from that work; not looked at again for this plan):
  Amazon's and the domain's set-up were found correct, and the likely cause is that the domain
  is new to Microsoft. A request to Microsoft's sender support was sent on 17 December 2026
  and its answer is awaited; nothing is promised. **Until that is solved, the invitation by
  email cannot be relied on for Outlook people.** The button and "Connect Outlook" do not
  depend on it.
- **Someone with Apple's Calendar.** A file opened by hand adds the call, as an invitation
  "from an unknown contact". A second file for a moved call did **not** move it. A cancellation
  file struck the entry through, with a "Remove" button (all tried on a Mac). An email arriving
  at an @icloud.com address has not been tried.

So part 1 alone already serves Gmail people fully. The other parts are for everybody else, and
for people who want it certain.

## What runs by itself, and what does not

The founder's rule: once a call is booked, moved or cancelled, the calendar follows by itself.
Here is where the plan meets that rule, and where it does not.

**Nothing to press, ever.**

- The invitation in the email, for someone whose calendar reads it: Gmail (tried), and
  Outlook once our emails are no longer put into Junk (tried, with a sender Outlook trusted).
  It is on for everybody from the first day (rule 11).
- Maya after she presses "Accept", and whoever cancels their own call, get no email today, so
  nothing would carry the calendar to them. Each now gets one short email that does (rule 9;
  the founder, 17 December 2026). It goes only to someone whose calendar is reached by email.

**One step, once; after that nothing.**

- "Connect Google Calendar" and "Connect Outlook": one button and one "Allow" on Google's or
  Microsoft's screen. From then on every call is written, moved and removed at once, whether
  the person has Creator Blvd open or not.
- "Subscribe in Apple Calendar" (decision 4; after one real try on an iPhone): one tap and
  "Subscribe". From then on Apple's Calendar follows by itself, but not at once.

Each of these runs on our server, so it works whether the person has Creator Blvd open or
not, and wherever the booking was made: on the website or in the phone app. **The phone app
itself writes nothing into a phone's calendar** (decision 6). Someone who only ever uses the
app still gets every call in their calendar, by the email or by a connected or subscribed
calendar, which their phone shows.

**The fallback only.** The "Add to calendar" button on a call's page takes a tap for every
call. It is there for someone no other way reaches, and it is not how the feature is meant to
work.

**Where a person still has to tidy their calendar by hand.** These are the weak points:

- **The button, after a move or a cancellation.** The entry the button made is not moved and
  not removed. The person removes the old one and, after a move, presses the button again.
- **Outlook, by email, after a cancellation.** The entry stays, renamed "Cancelled: ...",
  until the person removes it (tried).
- **Google with a setting other than "From everyone".** The person taps once on each
  invitation (tried).

## The rules that hold for every part

1. **Maya and Tom each get their own entry, from Creator Blvd.** A host never sees a customer's
   email address (`plans/04-calendar.md`, decision 9: "Never their email address"), and a
   customer never sees a host's. So there is never one shared event that lists both addresses,
   and never an event in Maya's calendar with Tom as a guest. Tom's entry names Maya; Maya's
   entry names Tom; neither carries an address of the other.
2. **Only a booked call goes into a calendar.** That is: a request Maya said yes to, a time
   Maya kept for Tom that he booked (also a time he chose from her proposal), and a member's
   own booking. Not a request that still waits. Not a "call now". Not the test calls the check
   scripts make. (code: the three places a call is made are `acceptInStep` in
   `src/lib/booking/bookings.ts` and `bookInOneStep` in `src/lib/membership/book.ts`; the third,
   `createTestCall`, is for check scripts.)
3. **A calendar entry never decides anything.** Pressing "Accept" or "Decline" on an
   invitation, or deleting the entry, changes nothing about the booking, the money or a refund.
   Creator Blvd stays the only place where a call is moved or cancelled. We never read an
   answer to an invitation.
4. **We write, we never read.** Nothing in this plan looks at what else is in a person's
   calendar.
5. **One way at a time for each person, and a call stays with the way that first delivered
   it,** so that no call shows twice. If Tom has connected a calendar (parts 3 to 5), his call
   goes there and nowhere else. Otherwise it travels in the email (part 1). There is no third
   way: no phone adds calls (decision 6). When Tom changes his way, the new way applies
   to calls booked from that moment on. A call for which an invitation email was already
   written for him keeps travelling by email: its "moved" and "cancelled" emails carry the
   file, and the helper does not write it into a connected calendar. The server knows this
   from that email's own row in the outbox (part 1); no new table
   is needed. (The order, and that a call stays with its first way, are my choices.)
6. **What an entry says.** The title, "Call with Maya Lopez (Creator Blvd)". The start and the
   end. The web address of the call's page. One sentence: "To move or cancel this call, open
   it on Creator Blvd." Nothing about money, so the entry cannot say "pay" where the app says
   "held". Nothing of the note Tom wrote for Maya. Nothing about memberships or projects.
7. **The exact moment, not a clock time.** An entry carries the start as one moment in world
   time, so each calendar shows it in its owner's own time zone.
8. **A call that is over stays in the calendar.** Only a move or a cancellation changes an
   entry. (A subscribed Apple calendar, part 5, shows a call for 12 months after it.)
9. **No new email without the founder's yes** (`plans/140-fewer-emails-about-calls.md`). This
   plan adds two short emails and no others. The founder said yes to both on 17 December
   2026:
   - **The person who cancels their own call gets one short email that takes the entry out
     of their calendar.** Customer and host alike. Only when an invitation for that very call
     was emailed to them, and only while their switch is on. Never for someone with a
     connected calendar: their entry is removed directly, with no email.
   - **Maya gets one short email after she presses "Accept", only when her calendar can be
     reached no other way:** she has not connected a calendar and her switch is on. A host
     with a connected calendar never gets it.

   One case the founder's answer does not name, so this reading is mine: Tom got a call's
   invitation by email and connected a calendar afterwards. That call stays with the email
   (rule 5), so there is no entry of ours to remove directly. If he cancels that one call,
   the short email is the only way to take it out, and it is sent. The words of both emails
   are in part 1.
10. **Website and phone apps.** Every part says what the apps show.
11. **It runs by itself, and it is on for everybody from the first day** (the founder, 17
    December 2026: "I don't want the user to have to click around or do extra work"). From the
    day part 1 is live, every person's emails about a booked call carry the calendar file. One
    switch on the Account page, "Email me calendar invitations for my calls", turns it off.

## Who is emailed today, and whether the calendar can follow

This is the list of every moment a booked call begins, moves or ends, with who gets an email
today (code: `src/lib/booking/emails.ts`, `src/lib/booking/move-call.ts`,
`src/lib/membership/book.ts`, `src/lib/payments/cancel.ts`, `src/lib/booking/release.ts`, and
`cutFromEmail` in `src/lib/notifications/delivery.ts`).

1. **Maya presses "Accept".** Tom gets "Maya Lopez accepted your request". Maya gets nothing
   today: her "You accepted a call" email was cut by plan 140. *Tom's calendar can follow.
   Maya's follows through the new short email of rule 9, sent only when her calendar can be
   reached no other way.*
2. **Tom books a time Maya kept for him** (also a time he picked from her proposal). Tom gets
   "Your call with Maya Lopez is booked"; Maya gets "Tom Baker booked the time you kept for
   them". *Both can follow.*
3. **Tom, a member, books from his membership.** Tom gets "Your call with Maya Lopez is
   booked"; Maya gets "Tom Baker booked a call with you". *Both can follow.*
4. **A booked call is moved** ("Propose another time", plan 131). Both get the message "Your
   call with ... is now ..." and its email. *Both can follow.*
5. **Maya cancels.** Tom gets "Maya Lopez cancelled your call". Maya gets nothing today.
   *Tom's can follow. Maya's follows through the new short email of rule 9, if the invitation
   for this call was emailed to her.*
6. **Tom cancels.** Maya gets "Tom Baker cancelled their call". Tom gets nothing today.
   *Maya's can follow. Tom's follows through the new short email of rule 9, if the invitation
   for this call was emailed to him.*
7. **Creator Blvd cancels** (an account is paused or closed, a block, a host's page is
   suspended). Both get "Your call was cancelled". *Both can follow.*
8. **The card was not confirmed in time.** Both get "Your call ... was cancelled". *Both can
   follow.*

A "call now" never goes into a calendar, so its emails play no part. The reminder "You have a
call with ... today at ..." carries no calendar file: the entry is there already.

The two gaps (Maya after "Accept", and the person who cancels their own call) existed only for
the email way. The two new emails of rule 9 close them. A connected calendar needs no email
at all.

## Only the founder can decide

**Nothing is left.** Six questions stood here, each with my recommendation. Five were decided
on 17 December 2026 ("go with your recommendations for all 6", after asking the second
reviewer); they are decisions 1 to 5 below. The sixth was put to the founder again, because
the second reviewer had chosen differently and my own recommendation had changed. It is
answered now, and is decision 6.

**The question that was open, kept here as a record.** On an iPhone, how much may the app do
in the phone's calendar, and is the phone's own way built now or last? (Part 2b. It was
question 1, and the plan called it "the open question".)

What was known:

- **"Add only".** The iPhone lets the app add a call and nothing else. We cannot see the
  calendar, but we also cannot move or remove the entry we added (page, Apple; not tried on a
  real iPhone). The second reviewer says Apple's page on EventKit confirms it: an app with
  write-only access cannot fetch even the events it made (the reviewer's reading; I did not
  read the page again for this).
- **Full access.** The app can move and remove its own entries. But the iPhone asks for "full
  access to your calendar" (the iPhone's words, from memory), and the app could read
  everything there.
- **Either way, the app works only while it is open.** A call that is moved or cancelled while
  Tom's app is closed stays wrong in his phone's calendar until he opens the app again.

The three choices that were put:

- **a. "Add only".** The app adds each call. When a call moves, it adds the new time and tells
  the person to remove the old entry themselves.
- **b. Full access.** The app moves and removes its own entries the next time it is open, as
  on Android. The iPhone's question is a big one to say yes to.
- **c. Build part 2b last, and decide then whether it is still needed.** My recommendation at
  the end. The second reviewer went further: leave the phone apps' automatic writing out.

**The founder's answer (17 December 2026):** none of the three as written. "So just use
writer 1, our server to do it instead of the phone app?" The phone apps write nothing into a
phone's calendar (decision 6). Part 2b stays in `02-add-to-calendar.md` as a record, marked
"not built; looked at again only if the other ways turn out not to be enough".

## Decided by the founder (17 December 2026)

Decisions 1 to 5 were questions 2 to 6. Each had my recommendation, and the founder said: "go
with your recommendations for all 6", after asking the second reviewer. The second reviewer
was asked without being told my recommendations, and on each of these five it chose the same
on its own. Decisions 6 and 7 came later the same day, after the plan was merged. (Before all
of these, the same day: the two new emails, rule 9, and that it runs by itself, rule 11.)

1. **Google: a calendar of our own, named "Creator Blvd"** (it was question 2). We ask Google
   only for the permission to make that one calendar in the person's Google Calendar and write
   there. We cannot see or touch anything else (page). The calls show in their own colour
   beside the person's other entries. Not the wider permission, whose words on Google's screen
   are "See, create, change, and delete events on Google calendars you own" (page). *The
   condition:* first one try on a real iPhone and a real Android phone that such a calendar
   shows there by itself. If it often stays out of sight without extra steps, the question
   comes back to the founder. (Part 3.)

2. **Google's check: build, try with a few named test people, and switch on for everybody
   only after Google's yes** (it was question 3). Until Google has checked the app, people who
   connect see a warning screen ("Google hasn't verified this app"), and only 100 people can
   pass it at all (page). Google's own estimate for the check is 10 working days, "not
   guaranteed" (page). *The condition:* if Google Cloud shows that the narrow permission needs
   no check, it is switched on sooner. (Part 3.)

3. **Outlook: private accounts first** (it was question 4). "Connect Outlook" goes ahead for
   private Outlook.com and Hotmail accounts. An account from someone's employer or school may
   be refused: its organisation can refuse apps whose publisher Microsoft has not verified
   (page). The page says so plainly. Microsoft's publisher verification needs a company, which
   Creator Blvd does not have yet, and is done when there is one. (Part 4.)

4. **iCloud: "Subscribe in Apple Calendar"** (it was question 5; choice B of part 5). Each
   person gets a private web address that lists their booked calls. They tap it once, and
   Apple's Calendar then fetches it by itself. No password. Not instant. **Not the special
   password** (choice C). *The conditions:* first one real try on an iPhone. And one more step
   before part 5 is built: find out whether Apple's way for "supported third-party apps" is
   open to an app like this one, and how an app gets it. The second reviewer points to Apple's
   page `support.apple.com/en-us/121539` for this (the reviewer's pointer; I did not read that
   page). If that way is open and limited to the calendar, part 5 is planned again around it.
   (Part 5.)

5. **The privacy text: yes, a new draft, and the lawyer's look before Google is asked** (it
   was question 6). Connecting a calendar means Creator Blvd keeps a key to it, and the other
   person's name goes to Google, Microsoft or Apple inside the entry. Google checks that the
   privacy page says so before it approves the app (page). The Privacy Policy is still a draft
   "not in force yet". The new draft is dated on the day part 3 is built. The questions for
   the lawyer are in `docs/for-the-lawyer.md`, section 91.

6. **The phone apps do not write into the phone's calendar. Our server is the only writer**
   (it was the open question). The founder was shown what "add only" means on an iPhone: the
   app cannot change Wednesday 2:00 PM to Thursday 4:00 PM, it can only add a second entry
   beside the old one. And that a calendar entry has two possible writers: our server (the
   invitation in the email, a connected calendar, a subscribed calendar), or our app on one
   phone. The founder's words: "so just use writer 1, our server to do it instead of the phone
   app? so the users still get the calendar things yes?" Yes. Someone who only ever uses the
   phone app still gets every call in their calendar, because the server acts wherever the
   booking was made. So part 2b is set aside: not built, and looked at again only if the
   other ways turn out not to be enough. Part 2 is 2a alone, and the phone apps get the same
   "Add to calendar" button on a call's screen as the website. In the code of part 1 nothing
   is built for a phone that adds calls: a person's calls reach their calendar "by email" or
   "not at all" (`src/lib/calendar/way.ts`).

7. **Connecting a calendar happens inside the phone app too.** The founder does not want
   someone who uses the phone app to have to leave it, open the website and sign in there to
   connect a calendar. So the goal for parts 3 and 4 is a "Connect Google Calendar" and a
   "Connect Outlook" button on the app's Account screen. It opens Google's or Microsoft's own
   page in the phone's browser sheet, the way "Use my TikTok photo" works today (code:
   `mobile/src/ui/photo-screen.tsx`: the server starts a try and names the outside page, the
   app opens it with `WebBrowser.openBrowserAsync`, then asks the server what the try came
   to). **Built for Google on 17 December 2026** (part 3), and not tried on a real phone:
   on the day of the build no real Google account was at hand, so whether Google shows its
   screen in a browser sheet is still to be seen. Not built for Microsoft yet. If
   Google or Microsoft refuses its page from a browser sheet, connecting on the website is the
   fallback, and the app would then say so in one line (that line is not built). (Parts 3
   and 4.)

## Steps somebody must do by hand, outside the code

**Part 1 (emails): nothing.** Amazon's sending key works as it is for an email with a file
attached (tried).

**Part 2 (the "Add to calendar" button, on the website and in the phone apps): nothing.** The
apps ask the phone for no calendar permission (decision 6), so the stores have no sentence
about one to read.

**Part 2b (the app adding calls to the phone's calendar): set aside, not built** (decision
6). Had it been built, the apps would have needed a new build and a calendar permission.

**Part 3 (Google): the founder, in Google Cloud,** because the Google account, its password and
its codes are the founder's.

1. Settle which Google account owns the sign-in project. On 10 December 2026 the app's Google
   keys belonged to a project named "Connect" that was not in the founder's main account, and
   the founder wanted Creator Blvd to have a Google account of its own (the builder's notes of
   that day; not looked at again for this plan). Google's check is tied to the project, so this
   comes first.
2. In that project: switch on "Google Calendar API"; add the calendar permission on the
   consent screen; add the return address `<the site>/api/calendar/google/return`; add the
   test people by their Google addresses. **Look at how Google Cloud marks the permission when
   it is added.** If it is not marked as one that needs a check, step 3 falls away for the
   calendar and connecting is switched on sooner (decision 2).
3. Ask Google to verify the app, after the lawyer's look at the privacy text (decision 5).
   Google asks for: a short video of the whole connecting step
   and of what the app does with the permission; a written reason for the permission; a home
   page on our own domain that says what the app does; a privacy page on the same domain, linked
   from the home page; proof in Google Search Console that the domain is ours (page). The
   builder writes the reason and prepares the video; the founder sends it in.
4. "Connect your YouTube" (plan 104) needs the same kind of check for its own permission. If
   that has not been asked yet, both can be asked in one go. (A suggestion.)

**Part 4 (Outlook): the founder, at Microsoft.**

1. Make a free Azure account (page). Register an app named "Creator Blvd" with the choice
   "Any Entra ID Tenant + Personal Microsoft accounts" (page). Add the return address
   `<the site>/api/calendar/microsoft/return` and the permission `Calendars.ReadWrite`.
2. Make a "client secret" (the app's own password at Microsoft). It lasts at most 24 months
   (page), so **somebody must make a new one before it runs out**, or every Outlook connection
   stops on that day. The date goes into the founder's own calendar.
3. Later, with a company: Microsoft's publisher verification (decision 3; free; needs a
   verified Microsoft partner account and an app registered with a work account, not a private
   one: page).

**Part 5 (iCloud): nothing at Apple** for "Subscribe in Apple Calendar" (decision 4). Before
the part is built, two steps: the builder finds out whether Apple's way for "supported
third-party apps" is open to an app like this one; and one real try of a subscription on an
iPhone, which needs a real iPhone in someone's hand.

**At Render (the founder or the builder):** new settings on the website and on the helper: one
secret that locks the stored calendar keys (`CALENDAR_KEY_SECRET`), Microsoft's two keys, one
switch for each of Google and Outlook, off until the outside steps are done
(`GOOGLE_CALENDAR`), and for Google the list of the few named test people
(`GOOGLE_CALENDAR_TESTERS`). Part 3's file lists the steps. The website is deployed before the
helper, as with plan 131.

**The lawyer:** the new draft of the Privacy Policy, read before Google is asked (decision 5).

## The parts, in order

Each part can be built and merged alone. This is the cut that was suggested to me; the code
gave no reason to change it.

**The order is 1, 2, 3, 4, 5.** Part 2 is now 2a alone: the "Add to calendar" button, on the
website and in the phone apps. Part 2b, the app adding calls to the phone's calendar, is set
aside (decision 6). Why the phone's own way was given up:

- With "add only" the iPhone app cannot move or remove what it added, and full access is a
  lot to ask of a person.
- With either, the app adds only while it is open, so a phone's calendar can end up wrong. A
  calendar that is wrong is worse than one that is empty (the second reviewer's point).
- The server's ways do not have that weakness. An invitation by email, a connected calendar
  and a subscribed calendar are kept right while the app is closed, and a phone shows them
  when it shows that calendar.

1. **A calendar invitation inside the emails we already send** (`01-invitation-in-the-emails.md`).
   Website and helper, and one switch on the app's Account screen. **Built.**
2. **"Add to calendar", a button on a call's page, on the website and in the phone apps**
   (`02-add-to-calendar.md`, part 2a). **Built.** Its two links were tried in a real browser
   on 17 December 2026 and work. Its file is still to be tried in a real calendar, and all
   of it on a real phone.
3. **Connect Google Calendar** (`03-connect-google-calendar.md`). **Built, and switched off.**
   Brings the new tables and
   the helper's round that parts 4 and 5 use too. Decided (decisions 1, 2 and 5). It waits for
   the founder's steps in Google Cloud, for a try with a real Google account, and, before
   everybody can use it, for the lawyer's
   look and Google's yes. Connecting is offered inside the phone app too (decision 7), which
   is still to be tried on a real phone.
4. **Connect Outlook** (`04-connect-outlook.md`). Decided (decision 3): private accounts
   first. **Built and switched off** (17 December 2026; "As built" in that file), inside the
   phone app too (decision 7). It waits for the founder's steps at Microsoft, and for a try
   with a real Microsoft account.
5. **iCloud: "Subscribe in Apple Calendar"** (`05-icloud.md`). Decided (decision 4). **Built
   and switched off** (17 December 2026; "As built" in that file), inside the phone app too.
   Apple's way for "supported third-party apps" is not open to us by ourselves. Tried on the
   iPhone simulator's own Calendar; a real iPhone and a Mac are still to try.

**Not built:** 2b, the phone apps adding calls to the phone's calendar
(`02-add-to-calendar.md`, second half, kept as a record). Looked at again only if the other
ways turn out not to be enough (decision 6).

## What changes in the database, over all parts

- Part 1: one new column on the email outbox (the calendar file that goes with an email), and
  one new yes/no on a person ("Email me calendar invitations for my calls").
- Part 2: nothing.
- (Part 2b, not built, would have added one more yes/no on a person, "a phone adds my calls".)
- Part 3: three new tables (the plan had two). One holds a person's calendar connection (which
  service, which calendar, the locked key). One holds, for each call and person, the entry we
  wrote, so it can be moved and removed. A third, small one holds a try at connecting that
  was started in the phone app, so the try can say who it is for (decision 7).
- Parts 4 and 5: no new table; a new kind of connection in the same tables. For "Subscribe in
  Apple Calendar" (part 5), a connection also keeps the date Apple last fetched the list.

No migration is run on the shared test database without asking first.

## What is mine, as against the founder's

The founder's: that both people have the call in their own calendar; all three ways; Google,
Outlook and iCloud; that it runs by itself, with nothing to click, and is on for everybody
from the first day; the two new emails of rule 9, who gets each one and when.

Also the founder's, decided on 17 December 2026 on my recommendation ("go with your
recommendations"), each chosen by the second reviewer too, on its own:

- Google gets a calendar of our own, "Creator Blvd", after the try on real phones (decision
  1).
- Build, try with a few named test people, and switch on for everybody only after Google's
  yes; sooner if Google Cloud shows that no check is needed (decision 2).
- Outlook for private accounts first; the page says a work account may be refused; the
  publisher verification when there is a company (decision 3).
- For iCloud, "Subscribe in Apple Calendar" after one real try, not the special password, and
  first the step about Apple's "supported third-party apps" (decision 4).
- A new draft of the privacy text, and the lawyer's look before Google is asked (decision 5).

Also the founder's, decided on 17 December 2026 after the plan was merged:

- The phone apps write nothing into a phone's calendar; our server is the only writer
  (decision 6).
- Connecting a calendar is offered inside the phone app too, so nobody has to leave the app
  for the website (decision 7).

Mine, to be overruled freely:

- That the phone apps get the same "Add to calendar" button as the website (part 2a), which
  follows from decision 6.
- That connecting from inside the app opens Google's or Microsoft's page in the phone's
  browser sheet, as "Use my TikTok photo" does, with the website as the fallback (decision 7).
- The words of the two new emails (part 1), and one more line in Maya's email once she can
  connect a calendar: "Connect your calendar on your Account page and these emails stop."
- That the person who cancels still gets the short email for the one call that stayed with
  the email after they connected a calendar (rule 9).
- One way at a time for each person, the order (a connected calendar, then the email), and
  that a call stays with the way that first delivered it.
- What an entry says (rule 6), and that it names the other person.
- One calendar connection for each person, not several.
- The two new tables and the helper's own round for calendars, in place of hooks in the
  booking code.
- No outside package for Google or Microsoft: plain web requests.
- A connected calendar that stops working: emails written from then on carry the file again,
  a call that got no entry shows "Add to calendar" again, the Account page says so, and no new
  email is sent.
- "Unlink" deletes our copy of the key and does not cancel it at Google (part 3, rule 8).
- (Overruled by decision 7: "Connecting is done on the website; the apps show the state and
  can unlink.")

## What is not built, and why (kept up to date)

- **Parts 1, 2 and 3 are built.** Part 3 is switched off. Parts 4 and 5 are a plan.
- **Part 2b, the phone apps adding calls to the phone's calendar, is not built** (decision 6:
  our server is the only writer). It is looked at again only if the other ways turn out not
  to be enough. Nothing in the code of part 1 is there for it.
- **Connecting a calendar from inside the phone app is built for Google and not tried on a
  real phone** (decision 7); for Microsoft it is not built. The website is the fallback.
- **The special password for iCloud** (choice C of part 5): not chosen (decision 4).
- **Google's wider permission, into the person's main calendar:** not chosen (decision 1).
- **Outlook for every work account:** it needs Microsoft's publisher verification, which
  needs a company (decision 3).
- **Reading a person's calendar, free times from it, two-way sync, an outside calendar
  service:** not wanted (the founder's scope).
- **Several calendars for one person:** one is the simplest thing that does what was asked.
- **A reminder set by us inside the entry:** the person's calendar uses its own; Creator Blvd
  already sends "You have a call with ... today at ...".
- Each part file lists what that part leaves out.

## What I could not find out

- **Whether Google counts the narrow permission (`calendar.app.created`) as "sensitive".**
  Google's public pages do not mark it. The mark is shown in Google Cloud where the permission
  is picked. From memory every Google Calendar permission is. The plan assumes it is. If
  Google Cloud shows that it is not, connecting is switched on sooner (decision 2).
- **Calendly's own page about iCloud.** Both web addresses I tried did not open. A search
  engine quoted Calendly's help centre as saying "Calendly no longer supports new connections
  to iCloud Calendar" for anyone who had not connected before 20 August 2024. Not read on the
  page itself.
- **Whether Google and Microsoft let a person allow the calendar permission on a page opened
  in a phone's browser sheet** (decision 7). TikTok's sign-in works that way in the apps today
  (code). Still not tried for Google or Microsoft: part 3 was built without a real Google
  account at hand.
- **Whether an iPhone app with "add only" truly cannot move or remove its own entry** (no
  longer needed: part 2b is not built, decision 6; kept as a record). Apple's
  page says "add only" is for an app that saves an entry "without the user making any later
  changes", and names editing, deleting and fetching only under full access. Expo's page does
  not say. The second reviewer says Apple's page on EventKit confirms it: an app with
  write-only access cannot fetch even the events it made (the reviewer's reading; I did not
  read the page again for this). To be tried on a real iPhone if "add only" is chosen.
- **How an app becomes one of Apple's "supported third-party apps",** which a person can allow
  with their Apple Account in place of the special password (Apple's page names them and says
  no more), and whether a service like ours can become one. Finding this out is now a step of
  its own before part 5 is built (decision 4). The second reviewer points to
  `support.apple.com/en-us/121539`; I did not read that page.
- **An invitation arriving at an @icloud.com address.** Not tried; what it waits for is in
  part 1's list of checks by hand.
- **Whether pressing "Accept" on our invitation sends an answer to contact@creatorblvd.com.**
  Not tried.
- **How often Apple's Calendar fetches a subscribed calendar.** Apple's page does not say.
- **Whether a calendar we make in someone's Google Calendar shows by itself in the iPhone's
  Calendar app and on Android.** Not tried. This is the try that decision 1 stands on.
- **Whether Microsoft shows a private Outlook.com person a warning for an app whose publisher
  is not verified.** The page speaks only of organisations.
- **Google's full list of reasons a stored key stops working.** The page's part with the list
  did not load. What I read: the key works "until the user revokes access or the refresh token
  expires", and Google limits how many keys one person can hold for one app.

## The pages read on 17 December 2026

Google:

- "Choose Google Calendar API scopes", `developers.google.com/workspace/calendar/api/auth`: the
  list of permissions with Google's words for each; "choose the most narrowly focused scope
  possible".
- "Events: insert", `developers.google.com/workspace/calendar/api/v3/reference/events/insert`:
  both narrow permissions are enough to add an event.
- Google Cloud help, `support.google.com/cloud/answer/13464321`: what Google asks for when it
  checks an app (video, reason, home page, privacy page, proof of the domain).
- Google Cloud help, `support.google.com/cloud/answer/13463817`: the estimates (2 to 3 working
  days for the name and logo, 10 working days for a sensitive permission, 6 weeks for a
  restricted one; "not guaranteed").
- Google Cloud help, `support.google.com/cloud/answer/7454865`: the "unverified app" screen
  and the limit of 100 new people.
- Google Cloud help, `support.google.com/cloud/answer/15549945`: an app in "Testing" has at
  most 100 listed test people, and what they allowed "will expire seven days from the time of
  consent".
- "Google API Services User Data Policy",
  `developers.google.com/terms/api-services-user-data-policy`: the "Limited Use" rules and what
  the privacy page must say.
- "Using OAuth 2.0 for Web Server Applications",
  `developers.google.com/identity/protocols/oauth2/web-server`: how a lasting key is asked
  for, and that handing a key back to Google ends everything the person allowed the app.

Microsoft:

- "Create event", `learn.microsoft.com/en-us/graph/api/user-post-events`: the one permission
  (`Calendars.ReadWrite`) for work and for private accounts; invitations are sent only when an
  event has guests.
- "Microsoft Graph permissions reference", `learn.microsoft.com/en-us/graph/permissions-reference`
  (its first part): `Calendars.ReadWrite` reads "Have full access to user calendars"; no
  narrower permission can write.
- "How to register an app", `learn.microsoft.com/en-us/entra/identity-platform/quickstart-register-app`.
- "Supported account types", `learn.microsoft.com/en-us/entra/identity-platform/v2-supported-account-types`.
- "Publisher verification overview",
  `learn.microsoft.com/en-us/entra/identity-platform/publisher-verification-overview`.
- "Refresh tokens", `learn.microsoft.com/en-us/entra/identity-platform/refresh-tokens`: a
  lasting key lives 90 days and is replaced by a fresh one each time it is used.
- "Add and manage app credentials",
  `learn.microsoft.com/en-us/entra/identity-platform/how-to-add-credentials`: a client secret
  lasts at most 24 months and is shown once.

Apple:

- "Sign in to apps with your Apple Account using app-specific passwords",
  `support.apple.com/en-us/102654`.
- "Use iCloud calendar subscriptions", `support.apple.com/en-us/102301`.
- "Accessing Calendar using EventKit and EventKitUI" and the note "Migrating to the latest
  Calendar access levels" (TN3152), both on `developer.apple.com/documentation`.
- Not read by me, named by the second reviewer: `support.apple.com/en-us/121539`, for Apple's
  way for "supported third-party apps". To be read before part 5 is built.

Others:

- Expo, "Calendar", for the apps' version 58: `docs.expo.dev/versions/v58.0.0/sdk/calendar/`.
- Amazon, "Attachment", `docs.aws.amazon.com/ses/latest/APIReference-V2/API_Attachment.html`,
  and "Sending raw email", `docs.aws.amazon.com/ses/latest/dg/send-email-raw.html`.
- Next.js, in this folder: `node_modules/next/dist/docs/01-app/01-getting-started/15-route-handlers.md`
  and `.../03-api-reference/03-file-conventions/route.md`. The guides are there in this
  worktree.
