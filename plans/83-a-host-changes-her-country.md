# Plan 83: a host changes the country on her host profile

**Status:** decided by the founder on 4 December 2026, to be built in three parts: part 1 (the
wrong pick), part 2 (a host who moves, between the 33 countries of today), part 3 (moves into
and out of the six new countries). **Parts 1 and 2 are built** (4 December 2026; see "Part 1
as built" and "Part 2 as built" below); part 3 is not built yet. Written 4 December 2026 by the planner
(Fable), alone, from the code as it is on `main` and from Stripe's and the tax offices' own
pages read that day. Each part tries its own Stripe steps in test mode before it is built;
part 1's were tried. Astra has not checked this plan; each part's code is checked by Astra as
usual. The research is in `docs/research/a-host-moves-country.md`, the
points for a lawyer in `docs/for-the-lawyer.md`, section 47.

## For the founder: what was decided

You asked two things on 4 December 2026: what if a host picks the wrong country at sign-up, and
should a host who really moves be able to change it. Until this is built neither is possible:
the Hosting page says "this cannot be changed; write to support if it is wrong", and support
has no button for it either.

**What you decided (4 December 2026):**

1. **The wrong pick:** a host fixes it herself, as long as no customer has booked or paid.
2. **A real move:** the host does it herself too. "I want minimize me doing anything."
3. **Proof of the move:** you asked whether Stripe's check is part of the change. It is. A
   host is not moved until Stripe has checked her address, ID and bank in the new country.
4. **The old payout account:** "research and see what's the best." Done, see below.
5. **The six new countries** (Australia, Singapore, New Zealand, Japan, Hong Kong, Gibraltar):
   they are coming soon, so moves into and out of them are part of this plan.
6. **The order:** the wrong pick first, the real move right after.
7. **The law research is done by the planner,** for this and for later plans.

**What the research says about the old account: leave it open and unused, and never close it
on a timer.** My first proposal was "close it after 6 months". The research speaks against any
fixed number: a bank dispute can come up to about 4 months after a payment and in some cases
much later, and a refund by Connect has no time limit. Closing the account can only make a
late take-back fail, and an unused account seems to cost nothing. The app closes no host's
Stripe account today either. Only an account that was never used (the wrong pick) is closed.

**Which points are only mine** (say so if you want one changed):

- No limit on how often a host can move. Stripe's check is the limit: she cannot finish a move
  to a country she does not live in.
- A host cannot start a move while she owes money back or has an open bank dispute.
- You get no email about a move. Your People page shows where a host was based before.
- (Withdrawn on 4 December 2026: "all of it is on the website". The founder: "everything we
  make we should have them in mobile too". Each part is built for the phone apps as well.)
- The yearly statement gets one line that says where the host was based, and from when.

## What Stripe says (read on Stripe's own pages, 4 December 2026)

- **The country of a host's payout account can never be changed.** Stripe's help page for our
  kind of account says: "If you selected the wrong country during setup, or have since moved,
  you'll need to close your current account and create a new one."
- **Only Connect can close the account,** not the host.
- **An account can be closed only when it is empty** and nothing is pending.
- **A closed account "can no longer be operated on".**
- **Money can be taken back from an account that is at zero,** for a platform set up like
  ours. The account then goes below zero, and Stripe draws the amount from the bank account on
  file (in the United Kingdom, Europe, the United States, Canada, Australia and New Zealand).

## How it is today, in one paragraph

A host picks her country once, on the sign-up form. Her payout account at Stripe is opened for
that country when she presses "Set up payouts". The app asks Stripe which country the account
is in, and when it is not the country on her profile the app treats her as "not ready to be
paid". The country decides three more things: which of the two ways she is paid (plan 78),
through that her fee, and whether she may decline the face check. For the 33 countries of today
the fee is the same everywhere, and every payment goes to Connect first.

## Part 1: the wrong pick

**Mei** lives in Toronto. On the sign-up form she picks "United States" by mistake. She notices
when Stripe's form asks her for a US bank account. Nobody has booked her yet.

(Since 1 January 2027 the line reads "Country: United States": the founder chose "Country" over "Based in". This
plan still writes "Based in" where it was written then. The yearly statement's sentence keeps "Based in".)

On the Hosting page, next to "Based in: United States", Mei sees a link "Change my country".
It is there only while nothing has happened with money. She picks Canada and confirms. Then:

- If she never pressed "Set up payouts", only the country on her profile changes.
- If she has a payout account, the app closes it at Stripe (it is empty, so Stripe allows it),
  forgets it, and writes Canada on her profile. "Set up payouts" then starts from the
  beginning, for Canada. She fills in Stripe's form again, because it is a new account.
- Her ID check with Connect (the photo ID and the selfie), her proven Instagram account, her
  handle, her page and her followers all stay as they are.
- If Stripe refuses to close the account, nothing is changed and she is told to try again
  later.

**What "nothing has happened with money" means.** No customer has ever paid her, tipped her or
had an amount held on a card for her, and nothing is open: no request waiting, no booked call,
no member, no time kept for someone. The builder writes the exact check. When it is not true,
the page offers "I have moved to another country" (part 2) in its place.

**The words change with it,** in three places: the sign-up form, the Hosting page, and the
Host Agreement (section 2.2 says today "It cannot be changed later by you"), which gets a new
draft version.

**A small gift that comes with it.** Today someone who started payout setup before applying
has an unused US account, and is refused when she then applies from another country. The same
step (close the unused account) fixes that too.

**Size:** small. One pull request.

### Part 1 as built (4 December 2026)

Built as written above, with three differences, each on purpose:

- **When Stripe cannot be reached, Mei's country is changed all the same.** The plan said
  "nothing is changed and she is told to try again later". As built, the app first writes
  Canada on her profile and forgets the old account, and then asks Stripe to close it. If
  Stripe does not answer in that moment, a helper asks again every hour. An unused, empty
  account that stays open an hour longer harms nobody; a host who is stuck because Stripe had
  a bad minute is harmed.
- **A time Mei keeps for someone does not count** as "something has happened with money". It
  is her own doing, and nobody has asked or paid. Once that person books the kept time, it is
  a request, and that counts.
- **The "small gift" was left out.** It was meant for someone who started payout setup before
  applying as a host. The app is not open yet, so there is no such person, and a new host
  cannot get there: "Set up payouts" comes after applying.

**The exact rule for "nothing has happened with money":** nobody has ever sent Mei a request
(whatever became of it, a declined one too), no call, no member, no tip, no contribution,
nothing collected, nothing owed back and no bank dispute. The words say it in one sentence:
"until your first request or booking". A paid request that was dropped because the customer
never entered a card does not count, because it never reached Mei.

**What was tried at Stripe** (test mode, 4 December 2026, every test account removed
afterwards): a never-used payout account of the app's own kind can be closed; afterwards
Stripe says it is closed and refuses a new setup link for it; asking for an account under the
same label again is refused, and under a new label gives a new account. So the label now
counts the host's changes of country, and Mei who goes back to a country she had before gets
a new account, not her closed one.

**One thing left for part 3.** A contribution to a project does not wait for the same lock as
a request does. If Maria contributes in the very second Mei changes her country, both go
through. Among the 33 countries this harms nobody: the money waits at Connect either way and
goes to Mei's new account. It must be closed before a host can change between the two ways of
being paid.

**In the phone apps too** (the pull request after this one; the founder, 4 December 2026:
"everything we make we should have them in mobile too"). On the app's "Your host profile"
screen Mei sees a card "Based in: United States" with "Change my country", the list, and one
more question before it is sent. After her first request the card says how it is changed.

**Not built here:** the founder's People page does not show the earlier country yet; that
comes with part 2, where it matters.

### An addition: the form shows her own country first (the founder, 4 December 2026)

The founder asked: "can we make the default country they see first in the drop down menu ...
their own country we get from either their browser, their phone, or the network". Built for
the website and the phone apps.

Mei in Toronto opens the form to become a host. "Canada" is already chosen, with the sentence
"We guessed your country from your device's time zone or your network. Please check that the country shown is the one you live in." She can choose another. Nothing is saved until she sends the form.

**Where the guess comes from, in this order (my choice):**

1. Her time zone, which her browser or her phone reported when she signed up
   ("America/Toronto" is Canada). It is her own device's setting, and a VPN does not change it.
2. The country the network says she is connecting from. Only when the time zone names no
   country of the list, and only where the hosting service tells the server (it is not known
   yet where Connect will run; on a developer's computer there is no such answer).

A country hosts cannot be paid in is never shown first: the list then starts on "Choose your
country", as before. A wrong guess that Mei does not notice is what part 1 is for.

**Not used:** the language setting of her browser or phone ("English (United States)" is what
many people everywhere have), and her exact place.

## Part 2: a host who moves (between the 33 countries of today)

**Tom** is a host in London. He has earned money, has two calls booked for next week, three
members, and $80 he has not collected yet. In March he moves to Berlin. **Maria** in Chicago is
one of his customers.

Stripe's rule decides the shape of every answer: Tom's UK account stays a UK account for good.
He needs a second, German account. So "changing the country" really means: **from one moment
on, Tom's money goes to a new account, and the old account stays only for what is left over.**

**What Tom does.** On his Hosting page he presses "I have moved to another country", picks
Germany and confirms. Then:

1. The app opens a second payout account for Germany and sends Tom to Stripe's form. Stripe
   checks his German address, his ID and his German bank. This is the proof of the move.
2. Until Stripe says the German account is ready, **nothing changes**: Tom can be booked, his
   page says United Kingdom, and "Collect earnings" still pays his UK account. He can cancel
   the move; the unfinished account is then closed, as in part 1.
3. The moment Stripe says the German account is ready, the app switches in one step: his
   profile says Germany and his earnings go to the new account. The UK account is written down
   as his earlier account, with the day.

Tom cannot start a move while he owes money back, has an open bank dispute, or while his
account is paused. Nobody at Connect has to do anything.

### What happens to each thing

1. **Money he earned and has not collected ($80).** It waits at Connect, in dollars, not in
   Tom's Stripe account. After the move, "Collect earnings" sends it to the German account.
   Nothing is lost and nothing has to be moved. Money already sent to his UK account is paid to
   his UK bank by Stripe within days, as always.
2. **A refund of an old payment that Tom has not collected yet.** Connect gives it back from
   its own account. Tom's Stripe account plays no part.
3. **A refund or a lost bank dispute after Tom collected.** The app takes Tom's share back out
   of the transfer that carried it, as today. That transfer went to the UK account, so the UK
   account must still exist. That is why it is left open. The account is empty by then, so
   Stripe draws the amount from Tom's UK bank account. **The weak spot:** if Tom has closed his
   UK bank account, Connect carries the amount until Tom pays it. The same is true today for
   every host who stops hosting. It is rare, and the rule "no move while money is owed or a
   dispute is open" keeps the known cases out.
4. **Coming bookings, members and tips.** Maria pays Connect, as before. Her booked call, her
   membership and her tips go on unchanged, and she notices nothing. Tom is never "not ready
   to be paid" in between, because the switch waits for the new account.
   *(Changed by plan 182, part 11, 28 December 2026: this holds while the money of her price stays the
   same. A host whose price is in Australian dollars and who moves out of Australia types a price in US
   dollars with the move; at the switch her membership is switched off, each member keeps the month
   already paid for and agrees afresh to a member price in US dollars; a booked call and a waiting
   request are still paid in Australian dollars through the account she leaves.)*
5. **The fee after the move.** Nothing changes: the fee is the same in all 33 countries. What
   changes is that Stripe now turns Tom's dollars into euros, not pounds.
6. **The yearly statement.** It is made from Connect's own books, in dollars, for a calendar
   year, and it does not name a country. So it stays right across a move. It gets one line:
   "Based in the United Kingdom until 14 March, in Germany from then."
7. **Tax forms.** The research found that the United Kingdom's tax office goes by where a
   seller lives at the end of the year, and the European rule by her main address and by the
   country that gave her a tax number. The app keeps the old country, the new country and the
   day of every move. The tax details themselves are collected by Stripe's forms, as before.

**Size:** medium. Two pull requests: the switch itself, then the statement line and the words.

### Part 2 as built (4 December 2026)

Built as written above, on the website and in the phone apps, in one pull request. Where the
build differs from the plan, or adds to it:

- **One button, two ways.** Tom sees one control beside "Based in". While nothing has happened
  with money it says "Change my country" and changes it at once (part 1). After that it says
  "I have moved to another country" and starts a move. The app chooses; Tom does not have to
  know which case he is in.
- **A host with a request but no payout account is changed at once.** Lin was asked for a call
  and declined, and never pressed "Set up payouts". She has no account to leave and Stripe has
  nothing to check yet, so a move would be an empty ceremony. Stripe checks her when she sets
  up payouts for the new country.
- **"Owes money or has an open dispute" is looked at when the move starts, not again at the
  switch.** If a refund arrives while Stripe is still checking Tom's German account, he is
  switched all the same. Nothing is lost by that: the amount is taken back out of the transfer
  that carried it, and that transfer went to the UK account, which stays open.
- **A move that is never finished stays open.** There is no time limit. Nothing about Tom
  changes while it is open, and he can cancel it whenever he likes, also while his account is
  paused. A cancelled move's account, never used, is closed at Stripe.
- **He is switched even if he never comes back to the page.** The switch happens when Stripe
  sends him back from its form, when he next opens Hosting (website or app), or within the
  hour, when the helper asks Stripe. He gets a message and an email: "Your country on Connect
  has changed".
- **His earlier account is his to look after.** Under "Getting paid" the page lists it ("Your
  earlier payout account (United Kingdom) stays open...") with a button "Update its bank
  details at Stripe". If his UK bank sends a payment back, the app knows the account is his
  and tells him, with the right button named. The app never closes it.
- **The yearly statement** gets its line only for a year in which he moved: "Based in the
  United Kingdom until 14 March, in Germany from then." The day is the day of the switch, by
  the clock in UTC, like every amount on the statement. The statement is a page of the
  website; the phone apps have none, so the line is there only.
- **Your People page** shows for each host "Before: United Kingdom, until ..." and, while a
  move is under way, "Is moving to Germany: waiting for Stripe's check".
- **In the phone apps** the card "Based in" on "Your host profile" carries the same button and
  one more question before it is sent; Stripe's form opens in the app's own browser sheet, as
  payout setup does. While a move is under way the card says so and offers "Continue at
  Stripe" and "Cancel the move". "Getting paid" lists the earlier account with its button.
- **The Host Agreement needed no new version.** The draft of 8 December 2026, written with
  part 1, already says: "After that a change needs a new payout account first; the Service or
  our support tells you how."

**What was tried at Stripe** (test mode, 4 December 2026, every test account removed again):
Stripe opens a second account for the same person and email address in another country; a
cancelled move's account can be closed; after the switch a collection of money earned before
it reaches the German account and arrives in euros; and one dollar could still be taken back
out of the earlier transfer to the UK account. The checks are `scripts/abroad-check.ts`
(part 4, also alone with `--move`), `scripts/country-change-check.ts` (how a move starts,
waits and is cancelled) and `scripts/app-hosting-check.ts` (the phone apps' side), each on a
private database.

**Not built, and why:**

- **Taking a debt out of Tom's later earnings or his new account.** This is the weak spot of
  point 3 above, and it stays: if Tom has closed his UK bank account, Stripe may refuse to
  take money back from the old account, and after 30 days you are told, as for every host
  today. Closing it means a new way of settling debts for every host, not only for movers. It
  is a piece of work of its own (also named under "What is left out").
- **A move into or out of the six new countries.** That is part 3. Those countries are not in
  the list of host countries yet (plan 78, part 6), so today nobody can pick one.
- **Switching in the very second Stripe finishes.** The app does not listen for Stripe's own
  signal here. With the three moments named above the longest wait is an hour, and until then
  Tom is paid as before.
- **A look on an Android phone and on a real iPhone.** The screens were looked at in the
  iPhone simulator. Android runs the same code.

**Which points are only the builder's, not decided by the founder:** every bullet under "Part
2 as built" above (one button; Lin changed at once; the check only at the start; no time
limit; the helper's hourly look and the message; the button for the earlier account; the
statement line only in a year with a move; what the People page shows).

## Part 3: moves into and out of the six new countries

No host can be based in the six countries until plan 78, part 6 is built. This part must be
built before that part opens the sign-up list, or a host there is told honestly that her
country cannot be changed yet.

**Why this is harder.** A host in Sydney is paid in her own name: the customer's payment
itself lives in her Australian Stripe account, and her money waits there in Australian dollars.
And Stripe does not let Connect send money from its own account to an account in the six
countries at all.

**One rule solves it: a payment keeps the account it was made for.**

- **Tom moves from London to Sydney.** Calls already booked and member months already paid were
  made Connect's way. They finish Connect's way, and their money is sent to his UK account,
  because Stripe refuses to send it to an Australian one. Everything booked or paid after the
  switch is charged in Tom's name and lands in his Australian account.
- **A host moves from Sydney to London.** Money waiting in her Australian account is paid to
  her Australian bank, when she presses "Collect earnings" or by itself after 75 days, as
  today. A refund of an old payment is made in the Australian account, where that payment
  lives. Everything new goes Connect's way, to her UK account.
- **A host moves from Sydney to Singapore.** The same, with two accounts of her own.

So for a while such a host has two accounts that both still work: the old one for what was
paid before the switch, the new one for everything after. "Collect earnings" sends each amount
through its own account, and her Earnings page says which is which. Members notice nothing: a
month already paid stays as it is, and the next month is charged the new way, with the new
country's fee (plan 78).

**For the builder:** every payment made in a host's name writes down the account it was made
in, and every money step of plan 78 (refund, take-back, bank dispute, collecting, the send
after 75 days, a member's month) uses that account. Today those steps look up "the host's
account" in one place.

**Size:** large. A short code-level plan of its own first, then three or four pull requests.

**Where it stands (4 December 2026, later).** Plan 78 is fully built and the six countries are
on the sign-up list, so this part is being built now. Its short plan is
`plans/83-a-host-changes-her-country/03-the-six-new-countries.md`. The founder was asked whether
to build it as described here or in a much smaller way (a host first lets her old side run
empty), and chose this way: everything keeps running through the move.

## Who still has to say what

**Stripe** (to send with the questions of plan 78; nothing waits for the answers):

1. Does Stripe mind one person having an old and a new payout account with us, the old one
   kept only so that money can be taken back?
2. Does an account that is open but unused cost anything?
3. When money is taken back from an account whose owner has moved away, does Stripe still draw
   on the old bank account?

**A lawyer** (section 47 of `docs/for-the-lawyer.md`): to confirm the research on tax forms and
on proof, the new sentence in the Host Agreement, and leaving the old Stripe account open.

## What is left out

- A host who moves to a country that is not in the list. She cannot be paid there. The app
  tells her so and changes nothing.
- Taking money a host owes out of her later earnings inside the app. That would close the weak
  spot of point 3 for good. It is a larger piece of work (plan 46, part 3 said the same).
- Prices in another currency. Prices stay in US dollars (plan 27).

## For the builder (a short code-level plan comes before each part)

- Today's rule stays: the country on `host_profiles` and the country of the linked Stripe
  account are always the same (`src/lib/payments/hosts.ts`). Part 1 changes both in one step;
  part 2 switches both in one step when the new account is ready.
- Part 1 (built): `changeOwnCountry` in `src/lib/profiles/country-change.ts` checks "nothing
  has happened" under the host's calendar lock, writes the new country, clears
  `host_settings.stripe_account_id` and `payouts_ready`, adds a row to `host_country_changes`,
  and then closes the account at Stripe (`closeLeftAccounts` in the helper tries again every
  hour). The check is `scripts/country-change-check.ts`, on a private database.
- The label that keeps a second press from opening a second account
  (`host-account:<id>:<country>`, `src/lib/payments/host-account.ts`) must also carry a
  counter. Without it, a host who goes back to a country she had before would be handed her
  closed account.
- Part 2 (built): `src/lib/profiles/move.ts`. One row per move in `host_moves` (the "new
  account being set up" beside the linked one), and `host_country_changes.from_account_kept`
  marks the earlier account that is never closed. `changeCountryFor` is the one step behind
  the website's and the app's button; `finishMove` is the switch. Not a table of "payout
  accounts over time": the two tables together say the same. `payoutsReady` gates
  booking, joining, tips and extending, so the linked account is never emptied during a move.
  Take-backs already go by the transfer, not by the account (`src/lib/disputes/takeback.ts`),
  so they need no change for the 33 countries.
- The comments that say "a host's country never changes" (`pay-way.ts`, `host-account.ts`,
  `switches.ts`, plans 27 and 78) are corrected in the same change.
- Each part first tries its Stripe steps in test mode: part 1, closing a never-used account of
  the app's own kind; part 2, a second account for the same person in another country, and a
  transfer taken back from the old account after the switch.
