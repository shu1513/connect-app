# Plan 78, part 4: tips

Status: a short plan for part 4 of `plans/78-six-more-host-countries.md` ("The order of work",
place 8 of the first half), cut into three small pieces. Written 4 December 2026. Pieces 4a and
4b are built, together (see "Pieces 4a and 4b as built" at the end); 4c is not. No host from the six countries can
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
