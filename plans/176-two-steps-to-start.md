# Plan 176: two steps to start, requests before payouts, one button, no ID page in between

**The founder, 25 December 2026**, looking at "Getting started" with its six lines: "I think that there are too many
steps. First, step fill in the profile should include setting up the price the host wants to charge, the hours
available, and link the Youtube, TikTok, and Instagram, then I think we should allow the host to publish. then the
next step is to link the identity check and payout. (however they can be skipped for now) those hours and other
people to send requests. then before accepting the request, the host will need to link the identity and bank account."

The same day, about one button for the ID check and the payout set-up together: "Show me how", and to my view of
it: "I agree with you."

And about our own page before Stripe's ID check (the legal notice, the tick box, the button): "I feel that this
entire thing is unnecessary for the user/host to see and read, even the tick box is unnecessary. if we must include
any of them, can't we include everything in our existing implicit agreement?" Then: "so really, we can remove the
entire 'Our ID page notice and tick'. The whole page can go. do you want to do the plan flow first?"

**Built on 25 December 2026** (website and both phone apps; docs/module-record.md, "Two steps to start"). The
founder said to take the three points under "The founder's to say" as the plan writes them.

## Today

Maya wants to host. "Getting started" on her Hosting page has six lines:

1. Fill in your profile.
2. Prove one Instagram, TikTok or YouTube account.
3. Your page goes live. (Nothing she does: it happens by itself after 1 and 2.)
4. Confirm who you are, with a photo of your ID and a selfie.
5. Set up payouts.
6. Set up your calendar.

Three rules sit behind the list:

- **Her page** goes live once her profile is sent and one account is proven. That stays.
- **The ID check** may wait: Sam may ask her for a call before it, and she needs it to accept. That stays.
- **Payouts** may not wait: until Stripe has approved her payout account, her page shows no times, nobody can ask
  her, and she is not among "Hosts to explore". Plan 175 (24 December) made her hours go live by themselves the
  moment Stripe approves. **This is the rule that changes.**

For the ID check she presses "Start the check", lands on our page "Confirm who I am" (the Identity Check Notice in
a box, a tick box "I am doing this check myself, with my own ID…", the button "I agree, continue to Stripe"), does
Stripe's check, and comes back to our page. For payouts she presses "Set up payouts" in another place, fills in
Stripe's form, and comes back to her Hosting page. Two trips.

## The change, in four parts

### 1. "Getting started" has two lines

1. **Set up your page:** your profile, your price, your hours, and one Instagram, TikTok or YouTube account.
2. **Confirm who you are and set up how you get paid with Stripe.** (The founder, 25 December 2026: first "with Stripe" added, then, asked for a plainer word than "payouts": "I like \"Confirm who you are and set up how you get paid with Stripe.\"")

One line above the two: "You need step 2 to accept a call." It replaces "People can ask you for a call once these
steps are done." and the line "You can do it now, so you can accept your first request right away." (The line does
not say when her page goes live: that happens after her profile and one proven account, before she has hours, so
"after step 1" would be wrong.)

**Taken out on 25 December 2026.** The founder, shown the box: "\"You need step 2 to accept a call.\" is awkward
here. it is as if you don't need step 1. maybe we don't need that sentence at all." No sentence stands above the two
steps now, on the website and in the apps. A done step shows a green dot with a tick (his words: "we can have that
green dot checked for the steps that are completed"); the box still goes away once both are done, as before.

**The same evening: the button under step 2 is green, and both buttons a little smaller.** The founder first asked for a
green "Share my link" and, seeing it: "share my link button a bit too big, maybe the other button too? actually the
other button \"confirm my id and set up payouts could be green maybe, and share my link can be just white as before?"
So: "Share my link" is white as before; the button under step 2 is a filled green button (in the apps too); on the
website both buttons of the box are a little smaller (the size is my choice). The green dot with the white tick for a
done step stays: asked again, he said "I want that".

- Line 1 is ticked when her profile is sent, one account is proven and she has hours. While something is missing,
  the line carries a link for each missing thing, with the words the links have today ("My host profile", "My
  social media accounts", and the calendar's link).
- "Your page goes live" is no line any more. When something keeps her page from showing (her account is paused,
  her ID check gave an age under 18, her page was declined or suspended, or it is not live a few minutes after
  step 1), the sentence that says so today stands under line 1, without its step numbers.
- **Her link, right under line 1 (the founder, 25 December 2026: "there should be a link we give the host to
  share her one-pager … because at that stage people can already book the host").** Once line 1 is ticked and her
  page is showing, her page's address stands under it with the "Share" button, the same pair that stands lower
  on the Hosting page under her profile today (plans 74, 87). It stays there as well.
- Line 2 is ticked when her ID check has passed and Stripe has approved her payout account. It carries one
  button (part 3). A host whose price is zero (none can be set today, a few old test hosts have one) needs no
  payout account, as today: her line 2 is the ID check alone.
- The list goes away when both lines are ticked and her page is showing. While her page is kept from showing, the
  list stays, with the sentence that says why.
- Line 1 is ticked by any hours, also hours for members only, as the calendar line is today.

### 2. People can ask her before Stripe has approved her

Maya has sent her profile, proven her Instagram and set her hours, and has not touched step 2. From then on:

- Her page shows her times, she is among "Hosts to explore", and Sam can send her a request for a time. Sam's
  card step is the same as today: his card is saved with Stripe, nothing is held.
- Maya sees Sam's request. In place of "Accept" stands the button of part 3. She can still say no with a message.
- Everything that turns a request into a call needs both, and the server checks both already today: "Accept"
  (`src/lib/booking/bookings.ts`, the step that makes the call), proposing one time (`kept-times.ts`) and proposing
  several (`proposals.ts`). Those checks stay as they are. What changes is what she sees: the button of part 3 in
  place of "Accept" and of "Propose another time", on her requests page, on Home, and in the phone apps.
- **Everything else keeps the gate it has today:** "Call now" and "Available now" (a call starts the moment she
  answers), a time she keeps for one person, memberships and bookings with member time, projects, and thank-yous
  in the six countries where the card is charged in her name.

So that her page, the search and the waiting lists agree, one new fact, "she can be asked for a time", is read in
every place that decides whether an ordinary request is possible, and nowhere else:

- the times on her page and on the booking page, starting a request, and finishing the card step (a request whose
  card step is finished must reach her, not end there);
- "Hosts to explore", which asks the database for an approved payout account by itself;
- the line on a found host, "Notify me", the week bars of followed hosts, the suggestions, and "Next call with";
- the pause for a host who is away (plan 155): today it leaves out a host whom nobody can ask. A host who never
  finishes step 2 and lets requests run out is now one who can be asked, so the pause reaches her.

Nothing changes for Sam's screens. A request waits for her answer for at most 24 hours, and never past five
minutes before the call, as today. If Maya has not finished step 2 by then, Sam's request ends like any request
nobody answered, with the words and the message that has today. Nothing was held on his card.

**The slow case, said plainly.** The ID check takes minutes. Stripe's approval of a payout account usually takes
minutes too, but can take days when Stripe wants a document. If Maya starts step 2 only when Sam's request
arrives and Stripe is slow, the 24 hours run out and Sam gets no call. The plan does two things against it and no
more: the button stands right under the line she has just finished (step 1), and it stands on every request she
cannot accept yet.

This works in all 39 host countries. I checked the six where the card is charged in the host's own name
(Australia among them): asking saves Sam's card with Stripe under Creator Blvd's own account, and her account is
first needed when she accepts.

### 3. One button for both

The button reads **"Confirm my ID and set up payouts"**. When one of the two is done already it reads "Confirm my
ID" or "Set up payouts", and does only that one.

Maya presses it on her Hosting page (or on Sam's request):

1. Stripe's ID check opens at once: the photo of her ID and the selfie.
2. When she is through, Stripe sends her back to us, and we pass her on to Stripe's payout form without showing
   a page of ours.
3. After the payout form she lands on her Hosting page, which says how both stand.

- If the ID check did not go through (a photo not readable, an ID already used on another account, no tries
  left), she lands on "Confirm who I am", which says why, as today, and is not passed on to the payout form.
- If the ID check gave an age under 18, her account is paused and she sees the page that says so, as today.
- If she stops half-way, what she finished is kept, and the button carries on with what is left.
- If Stripe has not decided about her ID yet when she comes back (it sometimes needs a minute), she is passed on
  to the payout form all the same; the result arrives by itself, as today.
- Passing her on is tied to the one check the button started. The address Stripe sends her back to carries that
  check's own number, which nobody else knows. She is passed on only when that check is hers, is less than an hour
  old, and Stripe says of it "verified" or "processing" (a check that was only opened and left counts as neither).
  Any other arrival shows "Confirm who I am" and starts nothing.

They stay two forms at Stripe. Stripe's payout form may ask her things the ID check also knows (her name, her
date of birth); Stripe does not let one fill in the other.

### 4. Our ID page is no stop any more

- **The notice box goes.** The Identity Check Notice is a link.
- **The tick box goes.** Its sentence ("I am doing this check myself, with my own ID. If I host calls, I am the
  person customers will see on them. If someone else manages my page, they must hand this step to me.") is already
  part of the Identity Check Notice, so she still agrees to it; she no longer ticks it by itself. (The tick was
  the founder's own decision 23 of plan 62; he takes it back here.)
- **One small line stays under every button that starts an ID check:** "By continuing you agree to the Identity
  Check Notice." with the notice's name as the link. Pressing the button is her agreement, and it is written down
  as today: which version, when, before Stripe is asked for anything.
- **The page "Confirm who I am" stays, short.** It is still needed by a customer who is asked to confirm his ID
  before a booking, and for a result that is not a plain yes (why it was refused, how many tries are left, "Stripe
  is still checking"). It shows its title, the sentence "To confirm who you are and that you are 18 or older, follow
  Stripe's identity confirmation steps." (the founder's words of 25 December 2026, with "you" for his "I": say
  why first, and what she does next; "Stripe" is a link to Stripe's own page about its
  ID check), the button with the small line, and the tries left (only once a try is used; the founder, 25 December 2026: not "3 of 3 tries left" the first time). The foot line ("Hosts you ask for a
  call can see that your ID is confirmed…") stays.
- **The agreements say three things that stop being true, and are corrected.** The Identity Check Notice says it
  "is shown to you right before an identity check, on the page with the button", that it "is shown again" before
  a new check, speaks of "the button below this notice", and says "Before the button you tick a box". It will say
  that it is linked beside the button, and that pressing the button is the promise that the check is her own. The
  Host Agreement says "People can ask you for a call once your calendar is set up and, for paid calls, your
  payouts." It will say that people can ask once her calendar is set up, and that she needs her payouts and the
  identity check to accept.
- Both are drafts dated 23 December 2026, and the live site was last updated on 22 December. If they have still
  never been online on the day this is built, they are corrected in place, and nobody is asked anything again. If
  they have been online, each gets a new draft version, and every host is asked once, on the one accept screen,
  to accept the new Host Agreement.
- **Copies of the phone app that are already on a phone** need the whole notice and the tick's sentence from the
  server to show their button at all. The server keeps sending both to them, and keeps taking their tick; the new
  app does not show them.

## The email of plan 175

Her hours are live before Stripe approves her now, so the sentence "Your available hours are now live." goes. The
email is the founder's sentence alone:

> Subject: You can now receive payments
>
> Hi Maya Chen,
>
> You can now receive payments.
>
> (the link)

The link opens her requests when one is waiting for her, and her Hosting page otherwise. It is still one email,
once, and the helper that asks Stripe stays as built.

## Two emails that exist today and say the old rule

No new email. Two sentences are corrected:

- The email that her page is live says payouts are needed before anyone can ask her
  (`src/lib/profiles/email-words.ts`). It will say she needs her ID and her payouts to accept.
- The email about new requests tells a host without an ID check to do it, and links to the ID page
  (`src/lib/booking/jobs.ts`). It will name what is missing of the two, and link to her requests, where the
  button stands.

On the Hosting page, "Your payout account is ready. You can host paid calls." is looked at again for a host whose
ID check is still open.

## The founder's to say

1. **The words.** The two lines, the line above them, the button, and the small line under it, as written above.
   All of them are mine.
2. **Hours and the page.** Her page goes live after the profile and one proven account, as today, also when she
   has not set hours yet (it then shows no times). The other way would be to keep it hidden until she has hours.
   I kept today's rule.
3. **The slow case.** A request still ends after 24 hours when Stripe is slow. I added nothing for it (see "What
   is not built").
4. **The small line.** Whether one line with a link is enough for the laws on face photos is a question for the
   lawyer (below). Until he answers, it is built as written.

## For the lawyer (section 124 of `docs/for-the-lawyer.md`, written in the same change as the build)

- Is "By continuing you agree to the Identity Check Notice." with a link, beside the button, a valid written
  release for face data in Illinois, Texas and Washington, and a valid explicit consent in the EU and the UK, now
  that the notice is not shown in full and nothing is ticked?
- The promise "I am doing this check myself, with my own ID" is no longer ticked by itself: is agreeing to the
  notice that holds it enough against a manager who does the check for a creator?
- Sam can now ask a host whom Stripe has not approved, and may get no call because of it. Does anything have to be
  said to him before he asks?

## How it is built

- `src/lib/home/hosting-frame-words.ts`: the two steps and the line above them; `startPlan` gives two steps, with
  what is missing in step 1 and which of the two is open in step 2. `src/lib/profiles/hosting-words.ts`
  (`gettingStarted`) follows.
- `src/lib/booking/bookings.ts`: beside `canTakePaid` (Stripe has approved her), a second fact for "may be asked
  for a time". The host's page, the booking page, the free times and the sending of an ordinary request read the
  new one; "Call now", a kept time, and every answer of hers that makes a call keep `canTakePaid`. The server
  refuses "Accept", "Propose another time" and a changed length without an approved payout account.
- `src/app/host/actions.ts` and `src/app/identity/return/page.tsx`: the button's one step (agreement written
  down, ID check started with a return address that says "payouts next"), and the passing on.
- `src/app/identity/page.tsx`, `src/app/identity/actions.ts`, `src/lib/app-door/identity.ts`: no notice box, no
  tick, the small line; the server no longer asks for the tick (a copy of the phone app that still sends it is
  answered as before).
- `src/app/host/requests/*`, `src/lib/app-door/requests.ts`: the button in place of "Accept".
- `src/lib/payments/payouts-ready-rules.ts`, `payouts-ready-round.ts`: the email; `findableWithOpenHours`
  (`src/lib/profiles/search.ts`) goes if nothing else reads it.
- The readers of the new fact: `src/lib/booking/book-page.ts`, `src/app/h/[handle]/page.tsx`,
  `src/lib/app-door/host-page.ts`, `src/lib/home/host-words.ts`, `src/lib/profiles/search.ts` ("Hosts to
  explore"), `src/lib/profiles/found-words.ts`, `src/lib/waits/waits.ts`, `src/lib/follows/week.ts`,
  `src/lib/suggestions/suggestions.ts`, `src/lib/call-page/next-call.ts`, `src/lib/missed-calls/missed-calls.ts`.
- `src/legal/documents/identity-check-notice/` and `host-agreement/`: the corrected sentences.
- `src/lib/profiles/email-words.ts`, `src/lib/booking/jobs.ts`: the two emails.
- **Phone apps** (`mobile/src/app/hosting/index.tsx`, `identity.tsx`, `requests.tsx`): the same two lines, the
  same button (the ID check's sheet, then the payout form's sheet), the short ID screen. The server keeps
  answering the six old step names to copies of the app that are already on a phone, so an old copy shows the old
  list and still works.
- **Languages:** the new and changed sentences are English in every language until the founder says "translate".
- No change to the database.

**Checks:** unit tests for the two steps and for who may be asked; `scripts/payouts-ready-check.ts` brought up to
date; a new real check with Stripe's test mode: a host with no payout account gets a request, cannot accept it,
finishes both, accepts; the older check scripts that name the six steps, the tick or `canTakePaid` are found with
`git grep` and run: `stand-in-check` (the tick), `app-booking-check` (the notice, the tick, old app copies),
`app-hosting-check` and `hosting-browser-check` (the steps), `journey-check` and `verified-check` (`canTakePaid`),
`agreements-check`, `country-change-check` (a request before the payout set-up). Then pictures for the founder.

## Astra's read of this plan (25 December 2026)

Astra read the plan against the code and said "not ready", with twelve points. Taken, and written into the plan
above: the server already checks the payout account when she accepts or proposes (the plan had said it did not);
"offer more or less time" belongs to memberships and is no answer to a request; every place that decides whether
she can be asked, the card step's end and "Hosts to explore" among them; the pause for an away host; the line
above the two steps, which gave the wrong moment for her page going live; the list staying while her page is kept
from showing; the other sentences in the two agreements; old copies of the phone app; the two emails; thank-yous
needing a payout account only in six countries; the list of check scripts. Astra confirmed that asking saves the
card without the host's account in all countries, and the 24 hours.

Taken in a simpler form: the passing on to the payout form. Astra asked for a one-time token kept in the
database and a second page that sends itself. The plan ties the passing on to the one check the button started
(its own number in the return address, hers, under an hour old, sent in at Stripe), which needs no new table and
no page in between. What a stranger's link could do at most is nothing; what her own old link could do is open
her own payout form again.

## On her Home page too (29 December 2026)

The founder asked where a host who pressed "Do this later" finds step 3 again. It stood at the top of her Hosting
page and on each request, and nowhere on her Home page while nobody had asked. Now her Home page has the same green
button, by the same name ("Verify who I am and set up payouts", or the one of the two that is left), with the same
small line, over her page's address:

- for a host whose page is showing and whose account is not paused, while the button has something to start
  (`acceptNeedsOf`; nothing while an ID check is under way or has no tries left: her Hosting page says that);
- not while a request waits on her Home page: its row carries the button where "Accept" would be, and the button
  stands on a page once;
- a press does what the Hosting page's button does, and a refused press and the way back from the check lead to
  her Hosting page (`from="host"`), which says how things stand.

The button names whose it is, on every page it stands on (Astra, the same day): a page left open while someone
else signed in in the same browser starts no ID check and writes no agreement for that other account.

Under it stands her page's address, written out, with "Share my link" beside it (it was under her numbers,
plans/161, part 5). "Your page" left the row of links over it: the address is the way to her page.

## On a request (29 December 2026)

The founder looked at a request of a host who cannot accept yet and asked for three things, each after pictures:

- **A short line over the button: "To accept this call:"** (his longer sentence was "To accept this call, you need
  to verify your ID and set up your payouts"; the button under it already says that, so the line only says what
  the button is for). It stands only where the button stands in the place of "Accept".
- **The button is green there too**, as on her Home and Hosting pages: the colour of the step that leads to her
  earnings. It was orange, like "Accept".
- **The amount of money in the request's line is green and bold** ("so it would pop out"): on every request in her
  list, not only one she cannot accept yet. It is the amount the line names: the call's price, the part by card of
  a call with member time, or what a quarter of an hour costs for a call now that has no length.

The phone apps do the same; the server sends them the amount to colour (`amount`), and an app talking to an older
server colours nothing.

## The notice's line leaves the host's buttons (29 December 2026)

The founder found "By continuing you agree to the Identity Check Notice." under his buttons annoying. He asked
for the law to be read first (section 145 of `docs/for-the-lawyer.md`). The reading: her yes to the face scan
cannot rest on the Host Agreement alone in the EU, the UK and Washington, but Stripe's own screen asks a separate
yes right before the photo. The builder advised waiting for the lawyer. He decided: **"take them off"**.

- **The Host Agreement names the notice** (draft of 30 December, new section 2.1b, added in place: that draft had
  never been online). Accepting the agreement accepts the notice, for each check she starts as a host.
- **Both are written down together**: wherever she accepts the Host Agreement, a line for the notice in effect is
  written with it (`hostingLines`, src/legal/accept.ts). Only from the Host Agreement that has section 2.1b
  (`HOST_AGREEMENT_NAMES_NOTICE_FROM`), and not for a host who holds the agreement already.
- **One rule for the line: it is drawn only for someone who has not agreed to the notice in effect**
  (`AcceptNeeds.noticeAgreed`, `holdsIdentityNotice`). A host's buttons stand alone: on Home, on her Hosting page,
  on a request, on `/start` and on "Verify who I am". A customer reads the line at his first press. A host from
  before, or anyone after the notice changed, reads it again until they have agreed.
- **The press**: for someone who has agreed, the server asks for nothing more and writes nothing more
  (`acceptIdentityNotice`). A form names the notice only where its line is drawn. So a page drawn for someone who
  had agreed, and pressed by someone who has not (another account in the same browser, or after the notice
  changed), starts nothing and is drawn again with the line.
- **The notice and the Privacy Policy** said the notice is linked beside every button, and both had been online:
  new drafts of 30 December. What is agreed to did not change by a word.
- **The phone apps**: the server says `agreed`, and the app draws no line then. The notice is still sent with the
  button, so the press names its version and an older copy of the app keeps working.

**Astra's read (GPT-6.3 Astra, medium, 29 December 2026): "not ready", four points, all taken.** Two came from one
cause: the form still named the notice where no line was drawn, so a stale page could write a yes to a notice
nobody had been shown (another account in the browser; a notice that changed at midnight). Two were the texts:
the Host Agreement promised no line ever, and the notice and the Privacy Policy did not say how a host agrees to
a notice that changes later. All three texts now say it.

Checked: unit tests; `agreements-check`, `two-steps-check`, `app-booking-check` and `app-requests-check` against a
private database, brought in line with the rule, with a new check for a stale page; `journey-check` and
`home-check`; real pictures of her Home page, a request and "Verify who I am". Not run: `stand-in-check` (it
needs the test accounts file; read by hand, it needs no change). Not looked at on a phone.

## What is not built, and why (kept up to date)

- **The Identity Check Notice line only after the press** (29 December 2026). The founder finds the sentence
  under the button annoying and asked whether it could show only after the button is pressed, with a "Continue".
  He saw it drawn on his Home page and on a request and did not like it. The line stays under the button.
- **The notice's line in the phone apps of before today.** A copy of the app from before 29 December 2026 still
  draws the small line for a host: it does not know the server's word "agreed". Nothing breaks, and no copy is in
  anyone's hands yet.
- **In the phone apps, the Home button does not lead to the Hosting screen afterwards** (29 December 2026). The
  apps' Home has the button and the address row since that day (the server sends the button's state with the Home
  answer, `hosting.accept`). On the website a refused press and the way back from the check lead to her Hosting
  page, because a web page needs somewhere to say it. In the apps she stays on Home, which is read again, and a
  refusal is said right over the button, as on a request's row there.
- **A line on her Home page while an ID check is under way.** Her Hosting page says it; Home stays short.

- **One form at Stripe for both.** Stripe's ID check and Stripe's payout set-up are two services; Stripe offers
  no way to make them one form.
- **Dropping our consent entirely** (counting on the terms accepted at sign-up). The laws on face photos want the
  agreement before the photo is taken, and customers who do the check never accept the Host Agreement. One small
  line costs her nothing. The lawyer decides.
- **A request that waits longer when Stripe is slow.** It would keep Sam waiting for days for a call that may
  never come, and needs a new rule for the time he asked for. Left as today: 24 hours.
- **A message to Sam that this host cannot accept yet.** My choice: it would tell Sam something about Maya's
  set-up, and a customer is told as little as possible about why a host did not take his request (plans 135, 141).
- **An email to Maya that she must finish step 2** when a request arrives. As few emails as possible; the request
  itself already reaches her as today.
- **"Call now" before Stripe has approved her.** A call would start with nobody able to pay her.
- **A "Publish" button.** Her page goes live by itself after step 1, as today.
- **A lowest app version for the new screens.** Not needed: the server sends an installed copy of the phone app
  the six old steps, the notice in full and the old box's sentence beside the new parts, and no longer asks for the
  tick. An old copy shows the old list and still works; a new build shows the two lines.
- **A second link in the email about a new request.** The email names what she still needs and says "The button is
  on that page."; the page is her requests, whose address the email already carries. (A host whose check is still
  open at Stripe keeps the link to "Confirm who I am", where its state is shown.)
- **The short line 2 for someone with no profile yet.** Only an old host whose price is zero reads "Confirm who you
  are." alone. Someone who has not sent her profile will have a price, so her line 2 names both.
- **The Privacy Policy draft of 25 December** quoted the old button; it was corrected in place with the two other
  drafts, since none of the three is online.
- **Astra's points on the code that were not taken** (25 December 2026): an older copy of the phone app is still
  sent "Accept" while her payouts are open (it would otherwise show only "Decline" with no word why; a press is
  refused in the sentence that says what to do); the list does not stay for a host who hid her own page; the email
  about a new request names her payouts and not an ID check that is still open at Stripe beside them; a press whose
  answer from Stripe was lost is refused when tried again from another page within a day (the cure would have let
  someone start more checks than the three tries allow).
- **The Android phone** was not walked in this change; the iPhone simulator was.
