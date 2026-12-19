# Plan 147: from a host's link to a booked call, for someone new

The founder, 18 December 2026: "I imagine that the customer most likely get to see our app
because the host shared the one-pager. from the one pager, the customer tries to book a call, the
customer selects the time and clicks on book, then I imagine we would have a pop-up box saying
that sign up to book a call with {host name}. then the customer signs up, after the customer
signs up, it takes the customer to this same host's booking page (maybe have his previous
selection also preselected if it is still available). I am thinking about how to make the best
user experience." After my view and Astra's: "ok keep the link, write the plan and build it. do
what you think is the best for everything."

## How it was

Maya is a host. She puts her link in her Instagram bio. Ben has never heard of the app. He taps
the link, sees her page, picks Thursday 3:00 PM.

- Under the time stood one button: "Log in or sign up to request this call". It led to the
  **sign-in** page. Ben has no account, so he had to find the small "Create an account" under the
  sign-in form.
- Neither page said anything about Maya or Thursday 3:00 PM. The heading was "Sign in", then
  "Create your account".
- Inside Instagram's own browser, a box about Google ("Google sign-in may not work inside
  Instagram…") stood on top, above the ways that do work there.
- After the form came "Check your email", with "You can sign in once that is done." That is not
  what happens: the link in the email signs Ben in by itself.
- The link brought Ben back to Maya's page with Thursday 3:00 PM chosen. That part already
  worked. But the page opened at its top, and on a phone the request box is further down, out of
  sight.
- If someone else had taken Thursday 3:00 PM meanwhile, the box said "That time is no longer
  open", but the calendar had jumped to Maya's first open day, not to Thursday.

In the phone apps the same press led to "Sign in", and after signing in Ben was back on Maya's
page with no time chosen.

## How it is now

### On the website

1. **The button under the time reads "Sign up to book this call"** and leads straight to the
   sign-up page. Under it, small: "Sign in".
2. **The sign-up page is headed "Sign up to book a call with Maya Lopez"** (the founder's words),
   and under the heading stands the time Ben chose: "Dec 24, 3:00 PM – 3:30 PM PST (30 minutes)".
   The sign-in page, reached from the small link, is headed "Sign in to book a call with Maya
   Lopez" with the same line. Without a host in the address both pages are as before.
3. **"Check your email" is shorter** and says where the link leads: "We have sent you an email.
   Open the link in it within one hour to continue booking with Maya Lopez." The sentence "You
   can sign in once that is done" is gone.
4. **Inside Instagram's, TikTok's and other apps' own browsers, what works comes first:**
   "Continue with Facebook", then the email form. The box about Google now stands under the form.
5. **Back on Maya's page, the request box is brought into view.** The address Ben comes back to
   ends in `#request`; the calendar scrolls just far enough to show the box. A page opened any
   other way stays where it is, as before.
6. **A time that was taken meanwhile:** the calendar opens on the day Ben had chosen, when that
   day still has open times, so the nearest other times are right above "That time is no longer
   open". With no open time left that day it opens on her first open day, as before.
7. **"Call now" for someone not signed in** leads to the same sign-up page, headed with her
   name (there is no time to show).

Nothing else changes. Signing up never sends a request and never holds money: Ben still types
his message and card and presses "Request to book". The email link stays (the founder: "keep the
link").

### In the phone apps

1. The button under the time reads "Sign up to book this call" and opens "Create account";
   "Sign in" stands under it.
2. "Create account" and "Sign in" are headed "Sign up to book a call with Maya Lopez" and "Sign
   in to book a call with Maya Lopez", with the chosen time under the heading.
3. After signing in, Maya's page opens with the length and the time Ben chose, chosen again.
4. The grey sentence "To ask for a call you need an account." is gone: the button says it.
5. When Maya's page opens with a time chosen, the page moves down so the request box is in sight
   (it stands far below the calendar). Only in the first four seconds; after that the page is
   Ben's to move.
6. Ben backs out of Maya's page and presses "Sign in" or "Create account" on the app's first
   screen instead: the app forgets Maya, so those screens name nobody and he lands on his home
   page (Astra's point 3).

The apps have no Google or Facebook sign-in, so point 4 of the website has nothing to change
there. The app remembers the host and the time only in its memory, for 30 minutes, as it did the
host alone; an app that was closed in between opens on the home page.

## What only I chose

The founder asked for the best experience and left the rest to me. These are mine:

- **A page, not a pop-up.** Google and Facebook sign-in leave the page anyway; a phone's keyboard
  leaves little room in a pop-up; saved passwords fill in more reliably on a page; a pop-up would
  be built twice. With the button leading straight there it is the same number of taps. Astra
  said the same.
- **The words, at first.** I wrote "Sign up to request this call" ("request", because Maya
  still has to accept) with "Already have an account? Sign in" under it. The founder changed
  both the next day (see "The founder's changes of 19 December 2026").
- **No price on the sign-up page.** Ben saw it a moment ago beside the length, and sees it again
  in the request box. Astra suggested showing it throughout; I left it out to keep the page short.
- **The time line is written from the address** (a real moment in the future and a length of 1
  minute to 6 hours), not looked up in Maya's calendar again. A hand-made link could show a time
  she does not offer; her page then says "That time is no longer open". Nothing can be booked by it.
- **Her name is only shown for a page that is open to everyone.** A hidden page gives the plain
  "Create your account", so the sign-up page gives nothing away.
- **The sign-in page gets the same heading**, and "Call now" the same way in.
- **The box about Google goes under the form** inside other apps' browsers (plan 73 had it on
  top). Its words and its "Try Google anyway" are unchanged.

## What Astra said (GPT-6.3 Astra, 18 December 2026, about the flow)

Asked for its view of the flow before anything was built. It agreed with the founder's idea and
with a page in place of a pop-up. Taken from it: guests go straight to sign-up; the host and the
time stay in view; the misleading sentence on "Check your email"; working sign-up ways first
inside social apps; the box in view on return; the day of a taken time. Its advice to keep the
email link was the founder's decision too. Not taken: the price on the sign-up page (above).
A typed 6-digit code in place of the link was my suggestion; Astra and then the founder
preferred the link.

## What Astra found in the code (GPT-6.3 Astra, 18 December 2026)

Its verdict: ready, no serious point, six smaller ones. All six are taken.

1. Ben chooses 15 minutes; Maya takes that length away while he signs up but still offers 30
   minutes at the same start. The request box could open for 30 minutes at another price. Now a
   time is only chosen again together with the length the address names, on the website and in
   the apps. (The website did this before plan 147 too.)
2. For a host who only takes calls from people with a confirmed ID, the upper "Confirm yours"
   link lost the chosen time; the request box's own link kept it. Both keep it now. (Older than
   this plan.)
3. The app remembered Maya for 30 minutes even when Ben then signed in from the first screen.
   See point 6 of the apps above.
4. A hand-made link naming the very last moment a clock can write broke the sign-up page (its
   end half an hour later is no moment). Such a time is now no time.
5. The check for the box about Google accepted a box that stood inside the form. It now looks
   for the form's end.
6. The journey check accepted any time on the sign-up and sign-in pages. It now compares the
   time shown with the time chosen.

## What CodeRabbit found (pull request #496)

Three minor points and one trivial one. Two are taken.

1. **Taken.** A website address with a start and no length still opened that start at her
   default length. Now the address must name the length, as in the apps.
2. **Taken, the first half.** In the apps, a time taken while Ben signed up left nothing under
   the calendar, as if he had chosen nothing. Now the place under the times says "That time is
   no longer open" (the server's own words, as on the website), in sight, until he touches
   another time. Not taken: the same for a host who has no open time left at all. Her page then
   says so in its own sentence, where the calendar would be.
3. **Not taken.** In the apps: Maya takes a length away while her page is open on Ben's phone,
   the page reads her times again, and the time he chose stays chosen at her other length. The
   same happens today with any time a person chose by hand, the box names the length and the
   price, and the mending offered (drawing the calendar anew for each length) would also lose
   the day when someone changes the length himself.
4. **Not taken (trivial).** The sign-up pages now read the host's name; if that read fails, the
   page fails. It is the same database that sign-up, sign-in and "Resend" need: when it cannot
   be read, none of them works either.

## How it was checked

- The type check and the style check, website and phone app; all tests (2583 on the website, 518
  in the app); the phone bundle is built for Android as a proof that the shared file loads.
- On a private check database with a test website: `journey-check` and `google-in-app-check`
  (Google switched on), both passing, run again after Astra's and CodeRabbit's points.
- A real walk in a hidden browser at a phone's width, pictures to the founder: the button and
  its two links; the sign-up page with Maya's name and the time; the same inside Instagram's
  browser (Facebook, the form, then the box about Google); a real sign-up, the new sentence on
  "Check your email", the link from the email, and back on Maya's page with the time pressed and
  the request box in view; a time taken in between ("That time is no longer open", with the
  calendar on that day); "Call now" as a visitor.
- The iPhone app on the simulator, by hand: the button and the line under it; "Create account"
  and "Sign in" with Maya's name and the time; signing in as someone new, the "One last step"
  tick, and back on Maya's page with 30 minutes and 11:25 PM chosen and the request box filled
  in; opening her page with a time and seeing the page move to the box; opening it with a
  time that is not open and reading "That time is no longer open", then touching another time.
- **Not tried: the Android phone.** The same code runs there; the page's move to the box uses
  the piece plan 144 already uses on both phones.

Two older blemishes were found on the way and mended: an empty grey pill beside "Copy link" on
the sign-up pages' look (`warm-ui.css`), and `google-in-app-check` still expecting the sign-in
page's "Forgot password?" link without the address it has carried for some time.

**Found, and the founder's to settle:** the live site (creatorblvd.com) shows neither "Continue
with Google" nor "Continue with Facebook" today. Both are built and work on this Mac; the live
server has no keys for them. Facebook also needs Meta's review before the public can use it
(plan 107). Until then someone new on the live site signs up with an email and a password.

## The founder's changes of 19 December 2026

After reading the report the founder asked for two shorter wordings, and they are in:

- The button: **"Sign up to book this call"** (was "Sign up to request this call"). It now
  matches the heading of the page it leads to. That Maya still has to accept is said in the next
  step, where the button reads "Request to book".
- The line under it: **"Sign in"** alone (was "Already have an account? Sign in").

The founder also asked whether "That time is no longer open" could go, showing only the day's
other times. I advised keeping the one line (without it Ben sees nothing chosen and may think
the page forgot his choice), and the founder decided: **keep the line**.

A text change only: checks, a real look with pictures, pull request, merge; no CodeRabbit and no
Astra, as agreed for small text changes.

## What is not built, and why (kept up to date)

- **A typed code in place of the email link.** Decided against for now by the founder. Worth a
  second look only if people are seen giving up at "Check your email".
- **Holding the chosen time while someone signs up.** It would let anyone block a host's
  calendar without an account. A taken time is said plainly instead.
- **The page of a time a host keeps for one person** (`/h/<handle>/book`) still leads to
  sign-in: such a time is only ever kept for someone who has an account.
- **Counting where people leave.** Neither Astra nor I have numbers for which step loses the
  most people. Visit counting is switched off until the lawyer has looked (plan 72).
- **In the apps, the time is not kept across closing the app**, and the email link still opens
  the website, after which Ben signs in in the app with his password (plan 45, part 3).
