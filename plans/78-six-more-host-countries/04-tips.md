# Plan 78, part 4: tips

Status: a short plan for part 4 of `plans/78-six-more-host-countries.md` ("The order of work",
place 8 of the first half), cut into three small pieces. Written 4 December 2026. All three
pieces are built: 4a and 4b together (see "Pieces 4a and 4b as built"), then 4c (see "Piece 4c
as built" at the end). No host from the six countries can
apply before part 6, so there is no real money here.

## For the founder

Tom is a host in Australia. After a good call, Maria gives him a tip of 5 dollars.

For a host of today the tip's money goes to Connect first, and Connect sends it to the host when
the host collects. For Tom that is not allowed (Stripe does not let Connect send money to these
six countries). So Maria's card is charged **in Tom's name**, as it is for a call: the 5 dollars
land in Tom's own Stripe account, in Australian dollars, and later "Collect earnings" pays them
to his bank.

Everything Maria and Tom see stays as it is today: the tip box after the call, the summary
page, the three days the money is only held, Tom getting the whole tip. One number changes:
what the card payment costs. For a host of today it is 2.9% plus 30 cents, so a 5-dollar tip
costs Maria $5.46. In Australia Stripe's card cost is higher, so a 5-dollar tip for Tom costs
Maria **$5.50**. The page shows that amount before she pays, as it does today.

## The three pieces

- **4a. The tip is held and taken in Tom's name.** What Maria pays follows Tom's country. The
  tip arrives in Tom's Stripe account and is collected like a call's money. While Tom's payout
  account is not ready, the tip box is not shown.
- **4b. A tip that goes back before Tom has collected it** (Tom gives it back, or the app does
  for one of its own reasons): the refund takes the money back out of Tom's Stripe account.
- **4c. After Tom has collected it:** a tip given back late, and a lost bank dispute over a
  tip. The same steps as for a call (part 3): a notice, 14 days, then taken out of Tom's
  Stripe account; a dispute lost before collecting is taken at once.

Until all three are merged, nobody from the six countries can be a host (part 6 comes after).

## Whose choice each point is

- **The founder's (plan 44 and the main plan):** Tom gets the whole tip; Maria pays the card
  cost on top; the card cost is the one of Tom's country.
- **Only mine:** which of Stripe's two rates is used. Stripe charges less for a card from
  Tom's own country than for a card from abroad. The page must show one price before Maria
  types her card, so it uses the rate for a card from abroad: most customers of these hosts
  will pay with one. When Maria's card is Australian, Stripe charges a little less than Maria
  paid, and Connect keeps that difference (on a 5-dollar tip: about 10 cents). For today's
  hosts it is the other way round: a card from abroad costs Stripe more than Maria paid, and
  Connect carries that.
- **Forced by Stripe:** the charge in Tom's name; everything in Tom's account is in Tom's
  money.

## Left out

- **Projects and contributions** stay off for these hosts (the main plan, place 9). A
  contribution to such a host is now refused by the server, in case projects are switched on
  again one day.
- The phone apps show no tips at all (plan 45), so nothing changes there.

## Pieces 4a and 4b as built (4 December 2026)

Giving a tip back before Tom has collected it (4b) turned out to be one small step, so it was
built together with 4a: a tip in Tom's name without it would have left a gap.

- **What Maria pays** follows Tom's country. A 5-dollar tip costs her $5.50 for a host in
  Australia, $5.30 in Japan, $5.46 in New Zealand, $5.55 in Gibraltar, $5.63 in Hong Kong and
  $5.73 in Singapore. The tip box and the summary page show that amount before she pays.
  Nothing changes for a host of today ($5.46).
- **The hold and the taking** are made in Tom's name, as for a call. Tom gets the whole tip:
  it lands in his own Stripe account, in his own money. The payment fee goes to Connect, which
  pays Stripe's card cost out of it.
- **Collecting:** the tip is one more line among Tom's earnings. It is ready seven days after
  it was taken (30 days under the $1,000 rule), and "Collect earnings" pays it to his bank with
  the rest.
- **The tip box is shown only while Tom's payout account is ready.** Before the hold is made,
  Stripe is asked once more whether Tom can be paid.
- **Tom gives the tip back before collecting it** (all of it or a part): the refund goes to
  Maria's card, Stripe takes Tom's part back out of his Stripe account, and the part of the
  payment fee that Connect no longer keeps goes back into it. A collection of Tom's waits the
  few minutes this takes.
- **A project contribution** to a host in the six countries is refused by the server.

### Only my choices

- The rate for a card from abroad, for every card (see "Whose choice each point is").
- That 4a and 4b are one pull request.
- On the call's page, a tip that Tom has collected is said to have been "collected", not "sent
  to you": part of it may have covered money that had been taken back from his account.

### Astra's check

Astra read the code and made four points. Three are taken:

1. **A tip that is being given back, and a collection at the same moment.** For a few seconds
   the money has left Tom's account while the books do not say so yet. A collection in that
   moment would have read it as "money taken back" and kept it from Tom's other earnings. Now a
   collection waits while a refund of any of Tom's payments is on its way or not written down
   in full. (This also closes the same gap for a call that is refunded in full.) A refund that
   cannot be sent because the tip is disputed at the bank does not make a collection wait.
2. **A tip paid after Stripe has stopped paying Tom's bank.** The tip box read what the app
   last knew. Now Stripe is asked afresh before the hold is made, as before a paid call.
3. **The call's page said "$4.75 was sent to you"** also when all of it covered money that had
   been taken back. Now it says "was collected".

Not taken here: the Payment Terms give "$5.46" as the example of what a 5-dollar tip costs.
That is right for every host of today. The documents get their words for the six countries
together, with part 6; the point is in the file for the lawyer (section 44, point 15).

Astra found no change in money for today's hosts.

### After Astra: CodeRabbit was at its limit (pull request 248)

CodeRabbit answered that its free reviews were used up. As agreed, nobody waited: I re-read the
whole change myself. It brought up nothing new. (One correction of my own had gone in just
before: a tip's refund that cannot be sent because the tip is disputed must not make a
collection wait for ever.)

### Left out

- **One cent of rounding.** When a tip is given back in two parts, Stripe turns each part into
  Tom's money by itself and rounds each time. In the test for New Zealand the account ended one
  New Zealand cent below what it was before the tip. The books say the same number as Stripe;
  the next collection covers that cent out of Tom's earnings.
- Piece 4c: a tip given back after Tom has collected it, and a bank dispute over a tip.

### What was run

- The real check in Stripe's test mode, on a private database
  (`scripts/host-way-call-check.ts`): 381 checks passed for Australia, Japan, New Zealand,
  Hong Kong and Gibraltar. For each country it starts a 5-dollar tip with the app's own
  function, pays it with one of Stripe's test cards, takes it, reads Stripe's own numbers (the
  seller, where the money goes, the fee, the balance of the host's account), collects it, and
  gives a second tip back in two parts.
- For today's hosts: `scripts/tip-check.ts` (131 checks) and `scripts/payments-check.ts`
  (77 checks) passed on the same private database.
- 1,862 unit tests, the type check and the lint pass.
- **Not looked at by eye:** the tip box and the summary page in a browser, for such a host.
- **Not tried:** a tip with a card from the host's own country; a tip taken although it had
  been given up (the refund then gives everything back at once; read in the code only).

## Piece 4c as built (4 December 2026)

What happens to a tip after the fact, for a host in the six countries. Almost all of it was
there already from part 3 (calls); this piece lets a tip's share go the same ways.

- **Connect gives a tip back after Tom has collected it.** Only Connect can do that, as for
  every host. Connect pays the refund alone. Tom gets the notice, and 14 days after it arrived
  his part is taken back out of his Stripe account, in his own money. No code had to change for
  this; it is now tried with real requests.
- **Maria's bank disputes a tip and the dispute is lost before Tom collected it.** The whole
  tip is taken back out of Tom's Stripe account at once, and Tom is told. As for a call (part
  3b): there is no notice and no 14 days, because the money never went to his bank.
- **The dispute is lost after Tom collected the tip.** Tom gets the notice for the whole tip,
  and after the 14 days it is taken back out of his Stripe account.
- **A collection of Tom's waits** while a lost dispute over a tip is not written down yet, as
  for a call.

### Only my choices

- None that is new: every rule is the one part 3 has for a call.

### Astra's check

Astra read the code and made five points. Two are taken:

1. **A refund request that is on its way when a dispute arrives.** In the last piece a tip's
   refund made a collection wait only "while the tip is not disputed". But a request already
   sent to Stripe can move money whatever the bank says later. Now a collection waits exactly
   while such a request is unanswered or Stripe has not finished it, and for nothing else: a
   refund that is only written down has moved no money.
2. **A tip that was taken back whole still stood among "Not ready yet"** on Tom's earnings
   page, as "$5.00 (A$0.00)", for ever. Now a payment whose whole part was taken back out of
   Tom's Stripe account is not listed there. This also holds for a call (part 3b).

Not taken:

- **A collection that is being paid at the very moment a dispute is lost.** The tip could then
  be taken back at once although it has just gone to Tom's bank, so Tom would not get the 14
  days. Left out at first as too rare; taken after all when CodeRabbit raised the same point
  (see below).
- **A refund that can never be sent.** It needs three rare things in a row: a refund written
  down just as a dispute opens, the dispute lost, and the bank changing its mind later. Stripe
  then refuses the refund every hour, and it shows in the app's log. It no longer holds Tom's
  collections up (point 1).
- **"$2.20 is on its way back to your card"** is shown to Maria also while a dispute keeps
  that refund from being sent. That is so for every host of today, and is not part of this
  piece.

Astra found no change for today's hosts.

### CodeRabbit's review (pull request 249)

CodeRabbit made one point, the one Astra had made first: a payment to Tom's bank that has been
made, while the app has not yet marked its shares as collected. That takes a moment, or until
the helper's next round if the app stopped in between. A dispute lost in that gap would have
taken the tip back at once, although it had gone to Tom's bank.

Taken, in a narrower form than proposed. Now the app waits in exactly that case (the payment
to the bank is made, the share not yet marked), and once the share is marked Tom gets the
notice and the 14 days. A collection that has paid nothing yet does not make it wait: such a
collection would wait for the take-back in turn, and the two would wait for each other for
ever. This holds for a call too (part 3b).

### What was run

- The real check in Stripe's test mode, on a private database
  (`scripts/host-way-call-check.ts`, "Part 4c"): 426 checks passed for Australia, Japan, New
  Zealand, Hong Kong and Gibraltar. For each country: 2.20 dollars of a collected tip given
  back by Connect, the notice, nothing taken before the 14 days, then the reversal in the
  host's money; a real dispute over a tip lost before collecting; and one lost after. Run again after Astra's points and again after CodeRabbit's.
- "After collecting" is a stand-in in the dispute test, as in part 3b: the script writes the
  share down as collected, because Stripe's dispute test card does not make its money
  available at once.
- For today's hosts: `scripts/tip-check.ts`, `scripts/payments-check.ts` and
  `scripts/dispute-takeback-check.ts` passed on the same private database (131, 77 and 124
  checks), and `scripts/disputes-check.ts` (72 checks) before Astra's two points went in.
- 1,862 unit tests, the type check and the lint pass.
- **Not tried:** a dispute over a tip that the bank decides for Tom after all, once the tip
  had been taken back (the rule is part 3b's: the money goes onto "Owed by hand").
