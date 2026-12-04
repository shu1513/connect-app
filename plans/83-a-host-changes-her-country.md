# Plan 83: a host changes the country on her host profile

**Status:** a plan only. Nothing is built, and the founder has not asked for a build. Written
4 December 2026 by the planner (Fable), alone, from the code as it is on `main` after pull
request 253 and from Stripe's own pages read that day. Nothing was tried in Stripe's test mode
for this plan, and Astra has not checked it. The points for a lawyer are in
`docs/for-the-lawyer.md`, section 47.

## For the founder: the decisions, first

You asked two things on 4 December 2026: what if a host picks the wrong country at sign-up, and
should a host who really moves be able to change it. Today neither is possible in the app. The
Hosting page says "this cannot be changed; write to support if it is wrong", and support has no
button for it either.

These are your choices. My recommendation stands next to each.

1. **The wrong pick: may a host fix it herself, as long as no customer has booked or paid?**
   I recommend yes. Nothing with money has happened yet, so nothing can go wrong with money.
2. **A real move: which of the three ways below?** I recommend way 1: you move the host with
   one button on your People page, and only between the 33 countries of today.
3. **Must a host who moves prove it?** I recommend no. Stripe's own form checks her address,
   her ID and her bank in the new country. If she does not really live there she fails that
   form, and then nothing changes.
4. **How long is her old payout account kept before it is closed?** I recommend 6 months, then
   you close it with a button. The reason is under "What happens to each thing", point 3.
5. **A move into or out of the six new countries** (Australia, Singapore, New Zealand, Japan,
   Hong Kong, Gibraltar). I recommend leaving it out for now. No host can be based there yet
   (plan 78, part 6 is not built), and this is by far the biggest piece.
6. **When to build.** I recommend the wrong pick first (small), and way 1 right after, because
   both use the same two building blocks.

## What Stripe says (read on Stripe's own pages, 4 December 2026)

- **The country of a host's payout account can never be changed.** Stripe's help page for our
  kind of account says so in plain words, for both cases: "If you selected the wrong country
  during setup, or have since moved, you'll need to close your current account and create a
  new one." A second Stripe page says the same for every connected account like ours.
- **Only Connect can close the account,** not the host. Stripe's page tells the host to write
  to her platform, which is us.
- **An account can be closed only when it is empty.** Stripe's pages say an account like ours
  can be closed when all its balances are zero, and that Stripe refuses while money is in it or
  something is still pending.
- **A closed account "can no longer be operated on".** Stripe's page says only limited
  information can still be read from it.

**Not found on Stripe's pages, so these are questions to Stripe** (listed again at the end):
whether money can still be taken back from an account after it is closed, and whether one
person may have an old and a new account open with us at the same time.

## How it is today, in one paragraph

A host picks her country once, on the sign-up form. Her payout account at Stripe is opened for
that country when she presses "Set up payouts". The app asks Stripe which country the account
is in, and when it is not the country on her profile the app treats her as "not ready to be
paid". The country decides three more things: which of the two ways she is paid (plan 78),
through that her fee, and whether she may decline the face check. For the 33 countries of today
the fee is the same everywhere, and every payment goes to Connect first.

## Case 1: the wrong pick

**Mei** lives in Toronto. On the sign-up form she picks "United States" by mistake. She notices
when Stripe's form asks her for a US bank account. Nobody has booked her yet.

**What I propose.** On the Hosting page, next to "Based in: United States", Mei sees a link
"Change my country". It is there only while nothing has happened with money. She picks Canada
and confirms. Then:

- If she never pressed "Set up payouts", only the country on her profile changes.
- If she has a payout account, the app closes it at Stripe (it is empty, so Stripe allows it),
  forgets it, and writes Canada on her profile. "Set up payouts" then starts from the
  beginning, for Canada. She fills in Stripe's form again, because it is a new account.
- Her ID check with Connect (the photo ID and the selfie), her proven Instagram account, her
  handle, her page and her followers all stay as they are.
- If Stripe refuses to close the account, nothing is changed and she is told to write to
  support.

**What "nothing has happened with money" means.** No customer has ever paid her, tipped her or
had an amount held on a card for her, and nothing is open: no request waiting, no booked call,
no member, no time kept for someone. The builder writes the exact check. When it is not true,
the link is gone and the page says to write to support. That is case 2.

**The words change with it.** The form says today "Choose carefully: this cannot be changed
later". It would say: "Choose carefully. You can change this yourself only until your first
request or booking. After that, only support can." The phone app says the change is done on
the website.

**A small gift that comes with it.** Today someone who started payout setup before applying
has an unused US account, and is refused when she then applies from another country. The same
step (close the unused account) fixes that too.

**Size:** small. One pull request.

## Case 2: a real move

**Tom** is a host in London. He has earned money, has two calls booked for next week, three
members, and $80 he has not collected yet. In March he moves to Berlin. **Maria** in Chicago is
one of his customers.

Stripe's rule decides the shape of every answer: Tom's UK account stays a UK account for good.
He needs a second, German account. So "changing the country" really means: **from one day on,
Tom's money goes to a new account, and the old account is kept only for what is left over.**

### What happens to each thing (Tom, London to Berlin)

1. **Money he earned and has not collected ($80).** It waits at Connect, in dollars, not in
   Tom's Stripe account. After the move, "Collect earnings" sends it to the German account.
   Nothing is lost and nothing has to be moved. Money already sent to his UK account is paid to
   his UK bank by Stripe within days, as always.
2. **A refund of an old payment that Tom has not collected yet.** Connect gives it back from
   its own account. Tom's Stripe account plays no part.
3. **A refund or a lost bank dispute after Tom collected.** Today the app takes Tom's share
   back out of the transfer that carried it, or writes down that Tom owes it and sets it
   against his later earnings. An old transfer points at the old UK account. So the old account
   must still exist when a late refund or dispute arrives. A bank dispute can come about four
   months after a payment. That is why I propose to keep the old account, unused, for 6 months,
   and to close it only then. What Tom owes is written against Tom himself, not against an
   account, so it follows him.
4. **Coming bookings, members and tips.** Maria pays Connect, as before. Her booked call, her
   membership and her tips go on unchanged, and she notices nothing. The one thing to get right
   is that Tom is never "not ready to be paid" in between, because then nobody could book him.
   So the old account stays in use until Stripe says the new one is ready. The switch happens
   at that moment, in one step.
5. **The fee after the move.** Between the 33 countries nothing changes: the fee is the same
   in all of them. What changes is that Stripe now turns Tom's dollars into euros, not pounds.
6. **A move between the two ways of being paid** (Tom moves from London to Sydney, or a host in
   Sydney moves to London). This is the hard one. A host in Sydney is paid in her own name: the
   customer's payment itself lives in her Australian Stripe account. A refund of that payment
   can only be made in that account, months later too. Money waiting there is in Australian
   dollars and must go to her Australian bank within 90 days. Holds for coming calls and member
   months were made the old way. The app today looks up "the host's account" in one place; it
   would have to learn "the account this payment was made with" in every place plan 78 built.
7. **The yearly statement.** It is made from Connect's own books, in dollars, for a calendar
   year, and it does not name a country. So it stays right across a move. I would add one line
   to it: "Based in the United Kingdom until 14 March, in Germany from then." The tax forms
   that Connect may owe the tax offices are a different matter and go to the lawyer.

### Three ways to do it

**Way 1: you do it, with one button (recommended).** Tom writes to support. On your People
page you open Tom, see what is still open for him (uncollected earnings, coming bookings,
members, money he owes, open disputes), pick "Germany" and press "Move". Then:

- Tom gets an email asking him to set up payouts for Germany. Until he has, nothing changes.
- The moment Stripe says the German account is ready, the app switches: his profile says
  Germany and his earnings go to the new account. The UK account is written down as his
  earlier account, with the dates.
- After 6 months your page offers "Close the old account".
- If Tom never finishes Stripe's form, you can cancel the move. Nothing was changed.
- The button refuses a move into or out of the six new countries.

Size: medium. One or two pull requests. It is rare, so a button for you is enough, and you see
every move.

**Way 2: Tom does it himself.** The same steps, but Tom presses "I have moved to another
country" on his Hosting page and nobody at Connect is asked. It needs a limit (say once in 12
months), an email to you about each move, and later a screen in the phone apps. A little
bigger than way 1. It only pays off if moves turn out to be common.

**Way 3: every move, the six new countries included.** Each payment remembers the account it
was made with, and every money step of plan 78 (refund, take-back, bank dispute, collecting,
the send after 75 days, a member's month) uses that. This is about as big as plan 78 itself.

**My recommendation:** way 1. Way 2 can be added on top later without redoing anything. Way 3
should wait until hosts in the six countries exist and one of them really moves.

**What a host in the six countries is told meanwhile:** the truth, that her country cannot be
changed yet, and to write to support. No such host can exist before plan 78, part 6.

## Who has to say what

**Yours to decide:** the six points at the top.

**Stripe has to answer** (I would send these with the questions of plan 78):

1. May one person have two payout accounts with us, an old one and a new one in another
   country, while the old one is kept only for take-backs?
2. Does the old account stay usable for take-backs when her address and bank there are out of
   date?
3. Can a transfer still be taken back from an account that has been closed? If yes, the 6
   months are not needed.
4. Does an account that is open but unused cost anything?
5. When an account is closed, what happens to the tax records Stripe keeps for it?

**A lawyer has to answer** (section 47 of `docs/for-the-lawyer.md`): the tax forms in the year
of a move, whether the host's own word is enough, whether Maria must be told that the seller
of her booked call now sits in another country, the changed sentence on the sign-up form, and
keeping the old Stripe account for 6 months.

## What is left out

- A move into or out of the six new countries (way 3).
- A host who moves to a country that is not in the list. She cannot be paid there. Whether she
  may go on with her old account is a question for Stripe and the lawyer, not for the app.
- Prices in another currency. Prices stay in US dollars (plan 27).
- Customers. A customer can be anywhere; the list of countries is about hosts only.

## For the builder (short; a code-level plan comes before any build)

- Today's rule stays: the country on `host_profiles` and the country of the linked Stripe
  account are always the same (`src/lib/payments/hosts.ts`). Case 1 changes both in one step;
  way 1 switches both in one step when the new account is ready.
- Case 1: a new function beside `createHostProfile` in `src/lib/profiles/profiles.ts` that
  checks "nothing has happened", closes the account at Stripe, then clears
  `host_settings.stripe_account_id` and `payouts_ready` and writes the new country.
- The label that keeps a second press from opening a second account
  (`host-account:<id>:<country>`, `src/lib/payments/host-account.ts`) must also carry a
  counter. Without it, a host who goes back to a country she had before would be handed her
  closed account.
- Way 1: one new table for earlier accounts and moves (host, old country, old account, new
  country, who, when, closed when), and a "new account being set up" beside the linked one.
  Take-backs already go by the transfer, not by the account (`src/lib/disputes/takeback.ts`),
  so they need no change for the 33 countries.
- The comments that say "a host's country never changes" (`pay-way.ts`, `host-account.ts`,
  `switches.ts`, plans 27 and 78) are corrected in the same change.
- Before building, one try in Stripe's test mode: close a never-used account of the app's own
  kind; open a second account for the same person in another country; take a transfer back
  from the old account after the switch; and try the same on a closed account to see what
  Stripe answers.
