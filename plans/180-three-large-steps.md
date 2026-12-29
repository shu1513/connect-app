# Plan 180: three large steps after "Start"

**The founder, 26 December 2026**, after pressing "Start" on the page "Become a host" and landing on the plain
sign-up form: "I am thinking from the user's perspective … I then click start, I think I am expecting some sort of
process on step by step of doing this. so I wonder if we should have a simple, and large steps on the left and the
first step being the signup. and the second step is the filling in info such as display name, and linking the
youtube/instagram/Tiktok, and third step is the ID verification and linking bank."

He was shown pictures and settled these points himself, the same day:

- **The three names:** "Create my account", "Set up my profile", "Verify who I am and set up payouts". (The third:
  first "Verify who I am and get payouts", then "I like 'Verify who I am and set up payout', but instead of
  'payout', maybe there is a better word?", then: "Use 'set up payouts'".)
- **Plain 1, 2, 3.** A picture marked step 3 with the word "Later" and a dashed circle, because step 3 may wait.
  His answer: "no need to do the 'later' and dotted line thing. that is confusing".
- **How a finished step looks:** "the line connecting the steps becomes green yes? and the former step becomes a
  check mark inside of the green circle?" Yes: a finished step is a green circle with a white tick, and the line
  that leads on from it is green. The step she is on is a green circle with its number, and its name is bold. A
  step still to come is a white circle with a grey number and a grey name.
- **"build it with the build flow."**

## Today

Maya, a creator, reads "Become a host" and presses "Start". She lands on "Create my account": a form, and nothing
that says what comes after it. She confirms her email and lands on her Hosting page, where a box "Getting started"
has two lines (plan 176): "1. Set up your page: your profile, your price, your hours, and one Instagram, TikTok or
YouTube account." and "2. Confirm who you are and set up how you get paid with Stripe." So the steps exist, but
she first sees them after she has made an account, they are small, and making the account is not one of them.

## The change

Maya sees the same three steps from the moment she presses "Start" until she is done.

### Where the steps stand

1. **"Create my account"** (the sign-up form), when she came from "Start", that is, when the page she is on her
   way to is the Hosting page. On a computer the steps stand large at the left of the form; on a phone they are a
   row above it. Step 1 is the one she is on.
2. **"Check your email"**, on the same way: the same steps, step 1 still the one she is on (her account is not
   usable until she has pressed the link in the email). (Since 28 December 2026 the tab she left open here goes
   on by itself once she has pressed the link: see "The tab left open on 'Check your email'" in
   `docs/module-record.md`.)
3. **The welcome step**, on the same way. Someone who presses "Continue with Google" or "Continue with Facebook"
   never fills in the form: she lands here for the "I am 18 or older" tick and the agreements. The same steps,
   step 1 still the one she is on.
4. **Her Hosting page**, in the box "Getting started". The three steps replace the box's two lines, one under
   the other, on a computer and on a phone alike. Step 1 has its tick from the start.

Anyone who signs up for another reason (to book a call, or from the front page) sees no steps: they are not on
their way to hosting.

### What each step is, and when it is finished

- **1. Create my account.** Finished once she is signed in with a confirmed email and has passed the welcome
  step. On her Hosting page it is therefore always finished.
- **2. Set up my profile.** Exactly step 1 of plan 176, unchanged: her profile with her price, one Instagram,
  TikTok or YouTube account, and hours. Under the name, as today: a link for each thing still missing ("My host
  profile", her accounts, "Available hours"), the sentence that says why her page is not showing when something
  keeps it from showing, and her link with "Share" once the step is finished.
- **3. Verify who I am and set up payouts.** Exactly step 2 of plan 176, unchanged: Stripe's ID check and, for a
  host who charges, a payout account Stripe has approved. Under the name, as today: the one button "Confirm my ID
  and set up payouts" (or the one of the two that is left), or the line about an ID check that is under way.

The step she is on is the first one that is not finished. (She may do them out of order: with her ID confirmed
and her payouts set up before she has hours, step 3 has its tick and step 2 is the one she is on.)

Nothing about WHEN anything is allowed changes. Her page still goes live once her profile is sent and one account
is proven; people can still ask her before step 3; she still needs step 3 to accept. The box still goes away once
everything is finished and her page is showing.

### The two long sentences go

On her Hosting page the two names stand where the two sentences of plan 176 stood. The sentences are not drawn
under them: "Verify who I am and set up payouts" over "Confirm who you are and set up how you get paid with
Stripe." would say the same thing twice, and the links under step 2 already name what is missing. (The sentences
stay in the words file: a phone app from before part 2 still asks for them.)

A host whose price is zero (none can be set today; a few old test hosts have one) needs no payout account. Her
third step reads "Verify who I am", the name the ID check's page and button already have.

### A step is not a button

The founder asked: "if they click on step 2 or step 3 while on step 1, nothing happens right?" Right. The steps
are words, not links, on every page: a step to come cannot be opened before the one before it is done (there is
no account to set a profile up for), and on the Hosting page what there is to press stands under the step.

## Parts

**Part 1, the website** (this pull request): the four places above.

**Part 2, the phone apps** (the pull request right after): the Hosting screen's "Getting started" shows the same
three steps, with the same names, ticks and green line. The apps' own sign-up screen gets no steps: nobody reaches
it from "Start" (the page "Become a host" is a page of the website), so the app cannot know that a person signing
up wants to host. A phone app from before part 2 keeps its two lines.

**Part 2 as built (26 December 2026).** The server sends the three steps beside the two (`start.three` in the
answer of `/api/app/hosting`: each with its place, "done", "now" or "later", its name, and what a screen reader
is told). An app that knows them draws them (`mobile/src/ui/big-steps.tsx`): the circle with a tick or the
number, the line to the next, the name; under "Set up my profile" and under the third step stand the same buttons
as before. An app from before part 2 does not read `three` and draws its two lines; a server from before part 2
sends none, and the new app then draws the two lines too. Seen on the iPhone simulator with a new account: her
account ticked, "Set up my profile" the step she is on with the button "My host profile", the third to come.
Not looked at on the Android test phone: the screen is the same code, and nothing in it is the phone's own.

## How it is built (part 1)

- **The names** are words of the Hosting page's area (`src/lib/home/hosting-frame-words.ts`): "Set up my profile"
  and "Verify who I am and set up payouts". "Create my account" is the sign-up page's title, said once
  (`signUpTitle`, the area "sign-in"); "Verify who I am" is the ID page's name (the area "booking"). What a screen
  reader is told in place of the tick and the ring ("Done:", "To do:") is one sentence each, with the step's name
  put in.
- **The rule** is one small function beside `startPlan`: from the two steps of plan 176 (or from nothing, for
  someone still making the account) it gives the three steps, each "done", "now" or "later". It is tested.
- **The drawing** is one component, `StartSteps`, used by all four places. No script runs in the browser for it.
  Its look is in `warm-ui.css`, with the rest of the warm look.
- **"On her way to hosting"** is: the page she is carried to afterwards is exactly the Hosting page
  (`leadsToHosting`, which the sign-up page had until 23 December for a sentence that was taken out again).
- **Marks.** The Hosting page keeps `data-getting-started`, `data-start-step`, `data-start-done`,
  `data-start-missing`, `data-start-note` and `data-start-link`; the new first step is `data-start-step="account"`.
  The check scripts that read the two sentences (`two-steps-check`, `journey-check`) are changed to read the names.

## Astra's check of the plan (gpt-6.3-astra, high; 26 December 2026)

"The plan is sound overall", with four points. All four were taken:

1. *A host who is only asked to accept new terms would see "Create my account" as the step she is on.* The
   welcome step also serves a returning person who owes new terms or a new Host Agreement, and she arrives there
   on her way to her Hosting page. The steps stand on the welcome step only at the last step of signing up
   (`welcomeKind` is "last"). "Check your email" shows them only to someone who is not signed in with a confirmed
   email.
2. *A unit test pins `startReadings(` in the Hosting page, and the check script asks for exactly two steps and
   the class of the old green dot.* The page still reads the two steps with `startReadings` (for what is done,
   what is missing and the note); `two-steps-check` now asks for three steps, the tick and the names.
3. *The third name needs to know whether she charges.* A host whose payouts are approved and a host with no
   price both have nothing open for payouts. `needsPayouts` says it from her price, and `startPlan` uses the same.
4. *The real "Start" journey needs a check.* `journey-check` now opens the sign-up form, "Check your email" and
   the welcome step on the way to hosting and expects the three steps, and expects none on the same three pages
   without that way.

## Asked by the founder while part 1 was being built: step 2 on its own page

26 December 2026: "right now after the person do the email verification … that link takes them to the host page.
so I want that to change. instead of that link take them to hosting page, they should take them back to this very
page but on step 2 right? so step 2 gets its own fill in your profile info plus linking handles, set your price and
hours yes? with a simpler UI? the host page is a disaster really with too many things cramped on it".

Not in part 1. Part 1 leaves the link as it is: it leads to her Hosting page, where the three steps stand in
"Getting started". A page of its own for step 2 is a part of its own; the founder is shown a picture of it first
and it is planned here before it is built.

## Not built, and why

- **Another address for "Become a host".** The founder: "probably we should not use 'become-a-host' for the url
  since I will no longer use the word host at some point". It waits for his new word; the old address will then
  lead on to the new one. (Done on 28 December 2026: `/creators`, see plans/108-become-a-host-page.md, "The page's
  address is /creators".)
- **"Later" on step 3.** Drawn, and dropped by the founder as confusing. Astra had pointed out that three equal
  steps suggest all three are needed before anything works, while her page goes live after step 2 and step 3 may
  wait until her first request. The founder saw that picture and chose the plain steps.
- **Steps as links.** See "A step is not a button".
- **Steps on the log-in page.** Someone who logs in has an account: step 1 is behind her, and her Hosting page
  shows the steps.
- **Steps on Stripe's own pages** (the ID check, the payout form). They are Stripe's; she comes back to her
  Hosting page, where step 3 then has its tick or its button.
- **A change to what step 2 needs.** The founder named "display name, and linking the youtube/instagram/Tiktok";
  step 2 also needs her price and her hours, as plan 176 (his own words of 25 December) set it. Left as it is.
- **Translations.** The two new names are English until the founder says "translate" (plan 171).

## For the lawyer

One point, in `docs/for-the-lawyer.md` (section 61): the sign-up form a creator reaches from "Start" now names the
ID check and the payout set-up as the third step, before she makes an account.
