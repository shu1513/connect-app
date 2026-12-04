# Plan 78, part 2: a call paid by card, the second way

Status: a short plan for part 2 of `plans/78-six-more-host-countries.md` ("The order of work"),
cut into five small pieces. Written 3 December 2026. All five pieces are built (see "as built"
below).

## For the founder

Tom is a host in Sydney. Maria books a call with him and pays by card. Today the app could not
pay Tom at all. After this part, Maria's card is charged **in Tom's name**, the money lands in
Tom's own Stripe account in Australian dollars, Connect's fee is taken from it, and Tom's
"Collect earnings" sends it from there to his bank.

Nothing changes for a host in the 33 countries of today, or for their customers. And nobody
can apply from the six new countries until part 6, so each piece here can be merged without
anyone outside the test scripts ever meeting it.

## What was tried first (Stripe's test mode, 3 December 2026)

The big plan listed as "not tried" the account exactly as the app opens it. A script has now
tried the nearest thing, for Australia: the app's own request for a host abroad, with one
difference, no Stripe dashboard, because only then may a script type what a host types. The
account with the dashboard, filled in by a person on Stripe's own form, is tried in piece 2b.

- **The account works.** Stripe said it can take card payments, receive money and pay a bank.
- **The name on Maria's card statement.** By itself Stripe took Connect's web address as the
  name. The app can set it. With the name set to "CONNECT" and Tom's short name added to the
  payment, Stripe's text for the statement was `CONNECT* TOM T`. (This is Stripe's text in a
  test, not what a real bank prints. Whether Tom's address or phone also shows is still the
  first question to Stripe.)
- **A hold with Maria's saved card while she is away, in Tom's name:** accepted.
- **Taking $15 of a $20 hold, with the fee given at that moment:** accepted. The fee arrived
  with Connect in dollars; the $15 arrived with Tom as 22.79 Australian dollars.
- **A refund of $7:** 10.64 Australian dollars came back out of Tom's account (his part with
  the fee still in it), and **the fee was then given back to him to the exact cent** (53 US
  cents, 81 Australian cents), which the big plan had left open.
- **25 cents' worth taken back from Tom's balance, and a payment of part of his balance to his
  bank when asked:** both accepted.
- **How long new money is "pending":** with an ordinary test card, money that arrived on
  4 December could go to the bank from 10 December, about **6 days**. So for Tom "ready 24
  hours after the call" will not be true; his earnings page must say what a share waits for.
  (A real account may differ. The other five countries are tried in piece 2d.)

**Still not tried:** Stripe's own form filled in by a person (the script stood in for it), the
payment that Maria's bank asks her to approve, and the phone apps' payment sheet. Each is
looked at in the piece that touches it.

## The five pieces

Each is one pull request with Astra's check, and each leaves the app working as today.

### 2a. The rates and the way, written down

- One new file says which way a host is paid: by the host's country, for good. The 33
  countries of today: Connect's way. The six: the host's way.
- The fee terms for each of the six countries, from the big plan's list of stated rates:
  Connect's 2% plus Stripe's part. "A card from abroad" means, for these hosts, a card from
  outside the host's own country (today it means outside the United States). Gibraltar has a
  third rate for a card from the European Economic Area.
- The payment of a call paid by card writes down, when it is created, which way it will be
  made and the terms of its host's country, the Gibraltar rate for European cards among them.
  Today every such payment is written with the same terms. The payment for more time during a
  call is made the same way as the call's own, with the host's terms of that moment.
- The sentences of part 1 (the fee in two parts) say the right country and the right rates for
  such a host.

Nothing at Stripe changes in this piece. Checked by unit tests.

### 2b. Tom's account

- The account is opened as for a host abroad today. Three additions for the six countries: it
  pays Tom's bank only when asked; the name for card statements is set to Connect's; and Tom
  counts as "ready" only when Stripe also says the account can take card payments.

Checked by a script in Stripe's test mode, for all six countries, and once by a person: a
test host in Australia and one in Japan fill in Stripe's own form in the browser, with Stripe's
test values, and each then takes one paid call (in piece 2c).

### 2c. The hold, the taking, more time, letting go, and a refund before collecting

- The hold names Tom's account as the seller and as where the money goes, and carries Tom's
  short name for the card statement.
- The taking gives the fee. What arrived in Tom's own money is written down beside the
  payment: the amount, what is his after the fee, and the exchange rate.
- More time during a call, "Call now", a late cancellation, a payment you settle after a
  review, and the helper's repeats use the same two steps, so they follow.
- A refund before Tom has collected takes Tom's part back out of his Stripe account and gives
  the fee back to the cent. The helper's repeat of a refund whose answer was lost builds its
  own request today (`src/lib/payments/jobs.ts`); both must give Stripe the same instructions,
  or a repeat would refund Maria and leave Tom's balance untouched.

Checked by a script in test mode (a whole call for a host in Australia and one in Japan), and
by one look each, in the browser and on a phone's payment sheet, at a payment that Maria's
bank asks her to approve.

Piece 2c is built in two halves, each its own pull request: first the hold, the taking, more
time and letting go (a refund of such a payment is refused meanwhile); then the refund before
collecting.

### 2d. "Collect earnings", the 25 cents, and what the earnings page says

- "Collect earnings" asks Stripe to pay Tom's bank the shares that are ready, out of Tom's
  Stripe balance, after 25 cents' worth is taken from it.
- A share can go only when it is ready by Connect's rule **and** Stripe has made the money
  available. The earnings page says which of the two a share waits for, and shows each share
  in dollars and in Tom's own money.

Checked by a script in test mode, with the pending days read for all six countries.

### 2e. The send before 90 days

- A share that has waited 75 days in Tom's Stripe account is sent to his bank by the app,
  without the 25 cents, and Tom is told.

## Whose choice each point is

- **The founder's:** the six countries; Connect's part is 2%; the 25 cents stay; Connect
  carries a difference to Stripe's own bill and a moved exchange rate on a late refund.
- **Only mine:** the cut into five pieces and their order; "CONNECT" as the name on the card
  statement with the host's short name after it; the 75 days.
- **Forced by Stripe:** the money waits in Tom's Stripe account; the pending days; the 90 days.

## Left out of this part

After collecting (refunds with a take-back, bank disputes): part 3. Tips: part 4.
Memberships: part 5. Opening the sign-up list: part 6. Until part 6, a host in the six
countries exists only in the check scripts.

## Astra's check of this plan (3 December 2026)

Astra (gpt-6.2-astra, effort high) answered "ready with changes", with five points. All five
were taken, each as a sentence above: the helper's repeat of a refund must carry the same
instructions (2c); the Gibraltar rate for European cards is written on the payment like the
other terms, so a later change of the code cannot change a booked call's fee (2a); the payment
for more time follows the call's way (2a); what arrived is written down with Tom's amount after
the fee and the exchange rate (2c); and the script's account is said to be the nearest thing,
not the same thing, with a person's fill-in of Stripe's form in 2b and a look at the phone's
payment sheet in 2c.

## Piece 2a as built (3 December 2026)

- `src/lib/payments/pay-way.ts`: which way a host is paid, the terms of the six countries, and
  which card counts as "from home" for a payment.
- Two new fields on a payment, both empty for every payment of today: `seller_country` (the
  host's country when the payment is made in the host's name) and `fee_near_card_bps` (the
  Gibraltar rate for a card from the European Economic Area).
- A call's card payment, and the payment for more time, are written with the terms of the
  host's country. For a host of today these are the numbers every payment has always had.
- The fee at the taking judges "a card from abroad" by the payment's own home country.
- The sentences: the line under the price, the paragraph under "Getting paid", the note under
  the call lengths and the row on a call's results page follow the host's country.

**Astra's check of the code:** "ready with changes", four points, all taken, all about
sentences for the six countries: the paragraph under "Getting paid" quoted the United States'
rates to them; the note under the call lengths named 30 cents to a host in Japan, where Stripe
has no fixed amount; the example read as if 1.85% of $20 were $1.30 (it now says "Stripe's part
is $1.30 (another 1.85% of the payment)", for every host); and a Gibraltar receipt now names the
rate that applied.

**What was run:** the type check, the lint, all unit tests. On a private test database with
Stripe's test mode: `scripts/payments-check.ts` (real holds and takings, as today's hosts have
them), `scripts/app-results-check.ts`, `scripts/app-earnings-check.ts` and
`scripts/app-calendar-check.ts`. All passed. No host in one of the six countries was run end to
end: nothing at Stripe goes the second way before piece 2c.

**Not done here, on purpose:** the sign-up form still shows the example of today's 33
countries, because the six are not in its list before part 6; that part makes the example
follow the chosen country.

**The review in CodeRabbit's place (pull request 228):** CodeRabbit was asked and answered that
its free reviews were used up for 46 minutes. By the standing rule nobody waited: the working
code of the change was read again line by line in its place (by Claude, the builder, so not an
independent reading; Astra's is). Nothing further was found.

**Tried for piece 2b meanwhile (Stripe's test mode):** on an account with Stripe's dashboard,
exactly as the app opens it for a host abroad, for Australia and Japan: the name for card
statements can be given in the opening request itself, and "pay the bank only when asked" can
be set right after. Both were accepted before the host had filled in anything.

## Piece 2b as built (3 December 2026)

Tom is a host in Sydney. He presses "Set up payouts".

- **The name on Maria's card statement.** Tom's account is opened as for a host abroad today,
  with one thing more: its name for card statements is Connect's ("CONNECT", and "CONNECT CALL"
  where nothing is added). Left alone, Stripe would have made up a name from a web address.
- **When Tom is "ready".** As today, Stripe must say that his account can receive money and pay
  his bank. For Tom two things more: Stripe must say the account can take card payments, and the
  account must pay his bank **only when asked**. Left alone, Stripe would send whatever is in
  Tom's account to his bank every day, before he presses "Collect earnings" and before a refund
  could take anything back.
- **Who makes that setting.** The app does, by itself, the first time it checks Tom's account
  after Stripe has switched it on (when he comes back from Stripe's form, and before a booked
  call). A page that only reads (the phone app's earnings screen) never changes anything at
  Stripe; it says "not ready" until the setting is made.
- Nothing changes for a host in the 33 countries of today: the same request to Stripe, field for
  field, and Stripe's payout schedule is left as it is.

The code: `src/lib/payments/host-account.ts` (the request) and `src/lib/payments/hosts.ts`
("ready"). A new check script, `scripts/host-way-account-check.ts`.

**What was run:** the type check, the lint, all unit tests. In Stripe's test mode, on a private
test database: the new script for all six countries and, for comparison, the United Kingdom
(all passed), and `scripts/abroad-check.ts`, the check for hosts abroad of today (all passed).

**Found on the way: Singapore.** Before it pays a bank, Stripe asks a host in Singapore for a
"proof of liveness": a check that a living person is there, which only Stripe's own form can
make. Tom in Singapore meets it on Stripe's form like every other question; the app has nothing
to build for it. But a script cannot stand in for it, so for Singapore the script shows only the
first half (the account, its name, and that an account which cannot pay a bank yet is not ready).

**Still open, for a person:** a test host in Australia and one in Japan filling in Stripe's own
form in the browser, with Stripe's test values. A script is not allowed to type there, and
Claude does not type a person's details into Stripe's form on its own. It takes about five
minutes each and can be done at any time before part 6; until then no real person can reach
that form from these countries.

**Astra's check of the code (piece 2b):** "ready with changes", three points, all taken: the
check script now removes exactly the people it made (not everything that starts like them), it
also finds a test account at Stripe whose number never came back, and the first lines of this
file no longer said "nothing of it is built".

**The review in CodeRabbit's place (pull request 229):** CodeRabbit was asked for a full review
and answered "Review rate limited". By the standing rule nobody waited: the working code of the
change was read again line by line in its place (by Claude, the builder, so not an independent
reading; Astra's is). Nothing further was found.

**Tried for piece 2c meanwhile (Stripe's test mode, Australia):** two seconds after a taking the
app can read what arrived in Tom's own money (22.79 Australian dollars for $15, 21.07 after the
fee) and the exchange rate. Each step of a refund says in its own answer how much left Tom's
account or came back to it, so the app can keep "what is Tom's of this payment, in his own
money" right without asking again later.

## Piece 2c, first half, as built (3 December 2026): the hold and the taking

Maria books Tom in Sydney for ten minutes at $20 per 15 minutes, so $13.33.

- **The hold.** It names Tom's Stripe account as the seller and as where the money goes, and
  carries Tom's short name for the card statement: the first word of the name on his page and
  the first letter of the second, "CONNECT* TOM T". A name with no Latin letter (one written in
  Japanese, say) becomes "CONNECT* CALL".
- **The taking.** Stripe is told the fee at that moment: the whole fee by the terms written on
  the payment and the card that paid. With Maria's American card that is $1.20 of the $13.33;
  with an Australian card 95 cents. Stripe gives it to Connect in dollars and puts the rest in
  Tom's account in Australian dollars. The fee is written down with the taking, so a repeat of
  the request after a lost answer says the same.
- **What arrived.** On its next round (usually within a minute) the helper asks Stripe what the
  payment became in Tom's account and, once Stripe has it, writes it beside the payment: the whole amount as it arrived, what is Tom's
  after the fee, and the exchange rate. Nothing shows it to Tom yet: his earnings page is 2d.
- **More time, "Call now", a late cancellation, a payment settled after a review, and the
  helper's repeats** use the same hold and the same taking, so they follow. Letting a hold go is
  unchanged.
- **Refused for now, on purpose:** a refund of such a payment (second half of 2c) and "Collect
  earnings" for such a host (2d). Without these two refusals a refund would leave Tom's account
  untouched, and a collection would send him from Connect's money what he already has.
- Nothing changes for a payment of today: no new field is sent to Stripe for it.

The code: `src/lib/payments/host-side.ts` (new), the hold in `hold.ts`, the taking in
`actions.ts`, the helper in `jobs.ts`, four new fields on a payment (`host_currency`,
`host_arrived_amount`, `host_net_amount`, `host_exchange_rate`). A new check script,
`scripts/host-way-call-check.ts`.

**What was run:** the type check, the lint, all unit tests. In Stripe's test mode, on a private
test database: the new script for Australia and Japan (three calls each: a card from home, a
card from the United States, a hold let go; all passed, and each host's Stripe balance was
exactly what the app wrote down), and `scripts/payments-check.ts` for today's hosts (all
passed).

**Astra's check of the code (first half of 2c):** "ready with changes", six points. Five taken:
what arrived is written down only once Stripe also has the exchange rate; a name like "24 7
Fitness" no longer gives a short name without a letter (Stripe refuses those); the check script
finds a test account whose number never came back; it no longer expects a card "from Gibraltar"
(Stripe has no such test card); and two sentences of this record were set right. One point was left at first and then taken after CodeRabbit raised it too (below): a lost
answer to a first hold, followed by the host changing the name on her page.

**CodeRabbit's review (pull request 230):** three small points, all taken. The short name keeps
the second word in its place ("Tom 田中 Smith" is "TOM", not "TOM S"). The repeat of a hold
after the host changed her name no longer gets a "no" from Stripe: an instant booking has two
minutes to pay, so "pay again tomorrow" was not good enough, and the fix is one line (the
short name is part of the label Stripe knows the hold by). And when Stripe still does not say
after a day what arrived for a payment, the helper now says so on every round, for the rest of
the seven days it keeps asking.

**Not looked at by eye yet:** a payment that Maria's bank asks her to approve, in the browser
and on a phone's payment sheet. The pages and the apps are not changed by this piece (they
confirm the same kind of payment with the same key), and no test host in these countries can be
made through the app's own form before part 6. So the look is moved to part 6's try in the
browser, where a test host applies for real.

**Known and left for part 3:** a bank dispute on such a payment is still handled as for
Connect's own way, which is wrong for it (the money is already in the host's account). No such
payment can exist outside the check scripts before part 6, and part 6 comes after part 3.

## Piece 2c, second half, as built (3 December 2026): a refund before collecting

Maria paid $13.33 for a call with Tom in Sydney, and Tom gives her $4.00 back before he has
collected.

- **The refund.** Stripe is told to give Maria the $4.00 and, in the same step, to take Tom's
  part of it back out of his own Stripe account. This instruction is written down with the
  refund, so the helper's repeat of a refund whose answer was lost says exactly the same.
- **The fee, to the cent.** Stripe takes Tom's part back with the fee still in it. So right
  after, the app gives Tom back the fee Connect no longer keeps: the fee as it was at the
  taking, less the fee of what is left. It asks Stripe how much fee has come back so far and
  gives back only what is missing, so doing it twice gives nothing twice. If that step does not
  get through at once, the helper does it on its next round.
- **Tom's own money, written anew.** What is Tom's of this payment in Australian dollars is
  read from Stripe again and written beside the payment.
- **Still refused:** a refund after Tom has collected (part 3).

The code: `actions.ts` (the refund's request, one function for the writer and the helper),
`host-side.ts` (the fee given back, the amount written anew), one new field on a payment
(`host_side_refunded_cents`: up to which refund total the host's side has been set right).

**What was run:** the type check, the lint, all unit tests. In Stripe's test mode, on a private
test database, `scripts/host-way-call-check.ts` for Australia and Japan, now with two refunds
each: $4.00 the usual way, and a whole call whose request was left unanswered and then made by
the helper's repeat. Each time Stripe had taken the host's part back, the fee Stripe gave back
was to the cent the fee the books no longer keep, and the host's Stripe balance was again
exactly what the app wrote down. `scripts/payments-check.ts` for today's hosts: all passed.

**Astra's check of the code (second half of 2c):** "not ready", three points. Two taken: the
step that gives the fee back now holds the payment while it works, so two of them running side
by side after two refunds cannot together give back too much; and the check script runs that
step for its own payment only. **The third was tried at Stripe and does not hold in test mode:**
Astra feared that Stripe refuses a refund of everything when the host has only that one call,
because the host's account holds the payment less the fee and Stripe takes the whole payment
back. Stripe accepted it, with money that was still pending and with money that was available:
the host's account stood 1.72 Australian dollars below zero for a moment and was at zero again
once the fee had come back. Whether a real account may dip like that is one more question for
Stripe (it joins the nine in the big plan).

**The review in CodeRabbit's place (pull request 233):** CodeRabbit was asked for a full review and
answered "Review rate limited". By the standing rule nobody waited: the working code of the
change was read again line by line (by Claude, the builder, so it is not an independent reading;
Astra's reading above is the independent one). Looked at in particular: that the writer and the
helper send Stripe the same refund request, from what was written down with the action; that
the fee is given back from totals, under a label that names the total, so a repeat gives nothing
twice; and that a payment of today's hosts takes none of the new steps. Nothing further was found.

## Piece 2d, first half, as built (3 December 2026): ready, and available at Stripe

Piece 2d is built in two halves, each its own pull request. This half moves no money: it is
what Tom, a host in Australia, reads on his earnings page. The second half is the button
"Collect earnings" as a payout from Tom's own Stripe account.

- **Two waits, one date.** Tom's share of a call is ready by Connect's rule 24 hours after the
  call. But the money is in Tom's own Stripe account, and Stripe makes it available there only
  some days after the payment. The app now writes Stripe's day down beside the payment, when
  it writes down what arrived. A share waits for whichever of the two ends later, and the line
  says which: "ready on Tuesday…" (Connect's rule) or "Stripe makes this money available on
  Friday…" (Stripe's day). While Stripe's day is not known yet, which lasts minutes, the line
  says Connect's own date, or "waiting for Stripe to make this money available".
- **After a refund**, until the fee has come back into Tom's Stripe account, the line says "a
  refund is on its way", as it does for every host while a refund is under way.
- **Each amount twice.** Maria pays in US dollars; Tom's share stands in his Stripe account in
  Australian dollars. So each line, and the two totals, show the dollars and in brackets Tom's
  own money: "$18.72 (A$28.31)". A total has the brackets only when every share in it has such
  an amount.
- **The rules above the box** say for Tom that Stripe also has to make the money available, and
  a second paragraph says where his money is and why each amount is shown twice. (A host
  abroad of today reads there that Stripe turns dollars into her money when she collects; that
  is not true for Tom, so he no longer reads it.)
- The phone apps get the same lines and paragraphs from the server; nothing in the apps changed.

**Left for the second half:** the sentence beside the button and the sentences under the box
still speak of "sent to your Stripe payout account". Tom cannot press the button yet (it is
refused), and no such host exists before part 6.

The code: one new field on a payment (`host_available_at`), `rules.ts` (the new reason
"at_stripe"), `collect.ts` (what it is given), `own-money.ts` (new: an amount in the host's own
money, written out), `earnings-words.ts`, and the two places that draw the lines
(`src/app/host/earnings.tsx`, `src/lib/app-door/earnings-shown.ts`).

**Only my choices:** the words of the new sentences; that the later of the two dates is the
one shown; the brackets.

**What was run:** the type check, the lint, all unit tests (1,828). In Stripe's test mode, on a
private test database, `scripts/host-way-call-check.ts` for Australia, Japan, New Zealand, Hong
Kong and Gibraltar: all passed. In test mode Stripe made the money available 6 days after the
payment in four of them and 7 days after in Gibraltar (these were brand-new accounts; Stripe
says a first payout takes longer than later ones). Singapore could not be read: a script cannot
make a Singapore test account ready (see piece 2b). The page was not looked at by eye: such a
host cannot exist before part 6, and the lines are pinned by unit tests.

**Astra's check of the code (first half of 2d):** "ready with changes", one point, taken: after
a refund of part of a call, the dollars on Tom's line were right at once but the amount in his
own money was still the one from before the refund, until the fee had come back. The line now
shows no amount in his own money for that short while.

**The exchange, checked (the founder asked on 4 December 2026 that the conversions be made sure
of).** The app never works out an exchange itself: every amount in Tom's own money is Stripe's
own number, read from Stripe. Two things were added to the check scripts and run in test mode:

- For the new countries (Australia, Japan, New Zealand, Hong Kong, Gibraltar): the $13.33 Maria
  paid, times the rate Stripe wrote down, is what arrived, to a unit of rounding. **This found a
  mistake:** for Japan the rate the app wrote down was 100 times too small ("1.6" in place of
  "160.9" yen for a dollar), because Stripe gives the rate between a cent and a whole yen. No
  page shows the rate yet and no amount depended on it. It is now written per whole dollar, for
  every country, with a unit test.
- Stripe's bill for these payments names the exchange as a line of its own ("Stripe currency
  conversion fee", 2% of the payment), charged to Connect, and the rate itself is the plain one
  (a US dollar became 7.83 Hong Kong dollars, which is the fixed rate between the two). So Tom
  does not pay for the exchange twice: once in Stripe's part of the fee, and not again in the rate.
- For today's hosts abroad (Europe and the others of plan 27), who get dollars sent and turned
  into their own money when they collect: `scripts/abroad-check.ts` now also shows that what
  arrived is the dollars sent times Stripe's rate on that line. The app shows these hosts
  dollars only, so there is no amount of ours that could be wrong.

All of it passed: the five new countries, and for today's way a host in the United Kingdom,
Germany, Switzerland and Canada (and the United States, where the same dollars arrive). Test
mode uses Stripe's rates of the day, but only real money shows what a real bank receives. One
thing to ask Stripe with the other questions: in test mode a host in the United Kingdom got the
same plain rate as one in Gibraltar, while the earnings page tells today's hosts abroad that
the cost of the exchange is inside Stripe's rate. Which is true with real money is Stripe's to say.

**The review in CodeRabbit's place (pull request 238):** CodeRabbit was asked for a full review
and answered "Review rate limited". Nobody waited: the working code was read again line by line
(by Claude, the builder; Astra's reading above is the independent one). Looked at in
particular: that a host of today is given none of the new reasons, sentences or brackets; and
that a share never reads as ready before both waits are over. Nothing further was found. While
the pull request was open, main gained two database changes from other work, so this one's was
numbered anew (0097) and all checks were run again on the merged code.

## Piece 2d, second half, as built (4 December 2026): "Collect earnings" pays Tom's bank

Tom is a host in Australia. His money for a call is already in his own Stripe account, in
Australian dollars. When he presses "Collect earnings", the app no longer sends anything from
Connect: it asks Stripe to pay Tom's bank from Tom's own Stripe account.

**What happens on a press, in this order:**

1. The press is accepted as for every host: the same waits, the same 24 hours between two
   collections, the same reasons that hold a share back.
2. Before anything is accepted, the app asks Stripe whether all of the money that is ready has
   become available in Tom's account. If not, Tom reads "Stripe has not made all of this money
   available yet. Please try again in a few hours." Nothing is taken, and his 24 hours are not
   used up.
3. The 25-cent collection charge is taken out of Tom's Stripe account.
4. Stripe makes **one payment** to Tom's bank, for everything of this collection that is his.
5. Each share is marked as sent.

**What the try at Stripe showed (test mode), and what follows from it:**

- **Stripe counts everything about such a payment in Tom's money**, also on Connect's side. So
  the 25 cents cannot be taken as "25": that would be 25 Australian cents, or 25 yen. The app
  works out what 25 US cents are in Tom's money at the rate of one of his payments (38
  Australian cents, 40 yen in the test) and takes that. Tom reads beside the button: "$56.16
  (A$84.93), less the $0.25 collection charge (about A$0.38): about A$84.55 will be paid to
  your bank from your own Stripe account." In the test the amount the page named beforehand
  was the amount his bank was paid.
- **Connect's own part of the fee also arrives in Tom's money.** Connect's Stripe balance gets
  Australian dollars, yen and so on, not US dollars, and Stripe's own bill is taken from it in
  that money too. What it costs Connect to have Stripe turn that into US dollars, and when
  that happens, is one more question for Stripe (the eleventh). The big plan said Connect's
  fee "reached Connect in US dollars": the fee's own record says dollars, but the money on
  Connect's balance is the host's.
- Stripe paid out any amount in the test, down to one cent and one yen, and refused a payment
  of one unit more than was available.
- Asked twice under the same label, Stripe made the payment once.

**So that nothing is taken or paid twice:** from the moment the charge is taken, the app does
not give a collection up. If a step does not go through (Stripe does not answer, say), the
helper tries again later, and each step first asks Stripe whether it was already done: the
charge is found by the collection's number on it, and so is the payment to the bank. Only one
runner works on a collection at a time: the press and the helper take turns, by a note on the
collection itself that runs out after ten minutes. (The automatic security check of the commit
asked for that: without it, one of two runners could have written "nothing was paid" over a
payment the other had just made.)

**The helper's collections** (for a host who deleted her account, and the founder's final
collection for a closed account) go the same way, without the charge.

**In the books** a share collected this way has no transfer of Connect's, on purpose: the code
that takes a share back after a lost bank dispute counts in US dollars and must not touch such
a share before part 3 teaches it the host's money.

**Known and left, each to be built before a host in the six countries can apply (part 6):**

- **A payment Tom's bank sends back.** If Tom's bank details are wrong, Stripe accepts the
  payment and the bank returns it days later. The money is then back in Tom's Stripe account,
  and the app still says "sent". Nothing notices that yet. For today's hosts Stripe tries
  again by itself; for these hosts the app has to. It needs Stripe's message about a failed
  payout and a way to pay again. It goes with part 3.
- Tips (part 4) and memberships (part 5) of such a host are still written the old way, and a
  collection of those would be refused by Stripe.

The code: `own-account-collect.ts` (new: the step above), `collect.ts` (the question to Stripe
before a press is accepted; such a share is marked when the collection is accepted),
`jobs.ts` (the helper's repeat), five new fields on a collection (Stripe's payment to the
bank, its amount and money, what the charge came to, and until when a runner has it),
`earnings-words.ts` and the two places that draw the box.

**Only my choices:** one payment for a whole collection (not one for each call); that the
charge is worked out at the rate of the share that carries it; that after the charge is taken
a collection is tried again and never given up; the words of the new sentences.

**What was run:** the type check, the lint, all unit tests (1,839). In Stripe's test mode, on a
private test database, `scripts/host-way-call-check.ts` for Australia, Japan, New Zealand, Hong
Kong and Gibraltar: all 254 checks passed (run again after Astra's points). For today's hosts,
whose collections must be as before: `scripts/payments-check.ts` and `scripts/abroad-check.ts`,
all passed. New in it: a press is refused while Stripe has not
made the money available; a collection of two calls is one payment to the bank, for the two
shares less the charge, to the unit; exactly that much left Tom's Stripe account; the same
press twice pays once; a collection whose sending never began is paid by the helper, once; and
at the end Tom's Stripe account holds exactly the money of the calls not collected.

**Astra's check of the code (second half of 2d):** "not ready", four points, all taken.

1. **Stripe pays a bank no less than 1 pound in Gibraltar and 1 Singapore dollar in Singapore**
   (one cent or one yen in the other four; read on Stripe's own page). A small collection there
   could have had the charge taken and then been refused by Stripe for ever. Now such a press
   is refused before anything is accepted: "What is ready is less than the smallest amount
   Stripe pays to a bank in your country, so there is nothing to collect yet." Shown in the
   check for Gibraltar.
2. Taking turns held a database connection while Stripe was asked; many collections at the same
   moment could have blocked each other. The turn is now a note on the collection, and no
   connection is held.
3. The same press arriving twice at the same moment could have told Tom "Stripe has not made
   the money available" although the other copy had just paid him. If the collection exists by
   then, it stands and he is shown it.
4. What the charge came to is now written on Stripe's payment too, so it is not lost if
   Stripe's answer is.

**CodeRabbit's review (pull request 243):** three points. Two taken, one not.

1. **Taken.** A runner that worked on a collection for more than its ten minutes could have
   gone on while the next runner had already paid the bank, and written "nothing was paid"
   over that payment. Now a runner gives itself seven minutes, looks at the clock before every
   step that changes anything, and stops when they are over. And it lets go only of its own
   turn, not of the next runner's.
2. **Taken.** When Tom's two largest shares are of the same size, the page's estimate and the
   collection could each have picked a different one to carry the 25 cents, and the charge in
   Tom's money could then differ by a cent. Now both pick the same one (the smaller id). For
   today's hosts no amount changes.
3. **Not taken.** If Stripe's balance drops in the moment between the question before a press
   and the last look, the collection is accepted, nothing is paid, and Tom must wait 24 hours
   to press again. CodeRabbit itself calls the change a poor trade: the moment is very short,
   no money is lost, and Tom can collect a day later.

Run again after these: the type check, the lint, all unit tests, and in Stripe's test mode
`scripts/host-way-call-check.ts` (five countries) and `scripts/payments-check.ts`: all passed.

CodeRabbit answered point 1 once more after the change: a runner that waits for the database
for several minutes in the middle of a step could still run past its time. Pull request 243
was merged as it was (nothing holds a payment's row that long), and the look is made
tighter in part 3a, which changes the same step: before a runner writes "nothing was paid",
it asks the database whether the turn is still its own.

## Piece 2e as built (4 December 2026): the send after 75 days

Tom lives in Australia. Maria paid him for a call on 1 March, and Tom never pressed "Collect
earnings". Stripe does not let money wait in Tom's own Stripe account for more than 90 days. So
on 15 May, 75 days after Maria paid, the app has everything of Tom's that is ready paid to his
bank, in one payment, without the 25 cents. Then it writes to Tom (a message, an email and his
phone): why it did so, and what was paid, in his own money.

- **It does not matter whether Tom uses his account.** For today's hosts the app sends money
  by itself only after 90 days of silence (plan 79). For Tom the reason is Stripe's limit, so
  it counts from the day the customer paid, whether Tom signs in or not.
- **Everything that is ready goes, not only the old payment.** One payment to his bank is
  simpler for Tom than two.
- **If nothing can be paid that day** (the money is held back for a refund request, say), the
  app looks again the next day.
- Tom's earnings page says so in its rules: "Stripe does not keep money there for more than 90
  days: once earnings have waited there for 75 days, we have what is ready paid to your bank
  ourselves, without the collection charge." And beside such a collection: "Connect started
  this one by itself, because earnings had waited in your Stripe account for 75 days."
- A host who deleted the account is paid what is left from the own Stripe account too, without
  the charge, as the plan says. An account the founder closed waits for the founder's own
  final collection, as today.

The code: the app's own daily round for hosts who deleted their account or are silent
(`uncollected.ts`, plan 79) got a third reason, "waited". Nothing else was built anew: the try,
its repeat, the telling and the collection itself are the ones that exist. `pay-way.ts` holds
the 75 days, `uncollected-words.ts` the words.

**Changed later, on 4 December 2026, by the founder's decision:** this send takes the usual
25 cents, like every collection. What is said above and below about "without the collection
charge" was true until then. See the end of `06-the-sign-up-list.md`.

**Only my choices:** the 75 days (already named in the plan); that everything ready goes; that
the count runs from the day the customer paid; a new try once a day; the words. **Known:** a
host who never presses pays no collection charge, and waits 75 days for it.

**Astra's check of the code:** three points, all taken.

1. A host who still uses the account was refused: the app allowed a collection without the
   charge only for a silent host. (The real check in Stripe's test mode found the same at the
   same moment.) Now it is allowed for this reason too.
2. The message began "we had the earnings paid", also when nothing could be paid. It now
   begins with the rule ("When that happens, we have the earnings ... paid"), and the next
   line says what happened.
3. In such a message, an amount that did not go or is still being checked is kept in US
   dollars in the books. It is now written "US$18.72", since Tom's own money is dollars too.

**The automatic security check of the commit:** one point, taken. Say an old payment of
Tom's is stuck: Maria asked for a refund and Tom never answered, so that money is held back.
After 75 days the app would have sent Tom's other, new earnings without the charge, every day,
for as long as the old payment stayed stuck. Now the send without the charge happens only when
a payment that is really being sent has waited 75 days. Shown in the check. (Its second
wish, to hold the send back while Tom owes Connect money, is for part 3: such a host cannot
owe Connect anything before that part is built.)

**What was run:** the type check, the lint, all unit tests (1,853). In Stripe's test mode, on a
private test database, `scripts/host-way-call-check.ts` for Australia, Japan, New Zealand, Hong
Kong and Gibraltar: all 279 checks passed. New among them, for each country: after 74 days
nothing is started; an old payment that is held back does not make newer earnings go out
without the charge; after 76 days one payment to the bank for everything ready, without the
charge; Tom is told why and how much in his own money; an hour later nothing more happens.
For today's hosts: `scripts/payments-check.ts`, all passed.

**Not looked at by eye:** the new sentence on the earnings page and the message to Tom, in a
browser and on a phone. They are plain text in places that already exist.
