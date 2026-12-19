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

1. **The button under the time reads "Sign up to request this call"** and leads straight to the
   sign-up page. Under it, small: "Already have an account? Sign in".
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

1. The button under the time reads "Sign up to request this call" and opens "Create account";
   "Already have an account? Sign in" stands under it.
2. "Create account" and "Sign in" are headed "Sign up to book a call with Maya Lopez" and "Sign
   in to book a call with Maya Lopez", with the chosen time under the heading.
3. After signing in, Maya's page opens with the length and the time Ben chose, chosen again.
4. The grey sentence "To ask for a call you need an account." is gone: the button says it.

The apps have no Google or Facebook sign-in, so point 4 of the website has nothing to change
there. The app remembers the host and the time only in its memory, for 30 minutes, as it did the
host alone; an app that was closed in between opens on the home page.

## What only I chose

The founder asked for the best experience and left the rest to me. These are mine:

- **A page, not a pop-up.** Google and Facebook sign-in leave the page anyway; a phone's keyboard
  leaves little room in a pop-up; saved passwords fill in more reliably on a page; a pop-up would
  be built twice. With the button leading straight there it is the same number of taps. Astra
  said the same.
- **The words.** Button: "Sign up to request this call" ("request", because Maya still has to
  accept; the button after signing up reads "Request to book"). Heading: the founder's "Sign up
  to book a call with …".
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
