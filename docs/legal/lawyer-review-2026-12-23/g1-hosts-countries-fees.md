# Hosts, countries, fees, prices and self-employment

Written on 23 December 2026 by a research helper (Claude, Fable 5.2) with "the lawyer's hat
on", for sections 44, 47, 52, 61, 62, 67, 74, 92 and 105 of `docs/for-the-lawyer.md`. Not a
licensed lawyer's advice. Every law, case and company page named here was opened and read on
23 December 2026 unless it says "not checked". Section numbers of the agreements are those of
the newest drafts: Host Agreement 2026-12-21 ("HA"), Payment Terms 2026-12-20 ("PT"), Terms of
Service 2026-12-17 ("ToS"), Privacy Policy 2026-12-24 ("PP").

## 44. Hosts in six more countries, paid a second way

**The question.** For hosts in Australia, Gibraltar, Hong Kong, Japan, New Zealand and
Singapore the customer's card is charged in the host's own name and the money sits in the
host's own Stripe account. Do the agreements say clearly who sells, who may take money back,
what the fee is, and who carries which loss?

**The answer.** One Host Agreement can cover both ways, and section 21 is the right shape.
It needs seven small additions: the customer's documents must say what the card statement
shows; the host must be told that her account's address and phone can reach a customer's
bank; Connect needs a clear right to take money back from her Stripe account and, where
Stripe allows, her bank; the exchange-rate rule and the "about" amounts need one sentence;
a tax clause must let Connect collect a tax that a country puts on the platform; a host in
Japan must agree to give her seller details on request; and the fee names must match the
screens (section 105). "Agent" is still the right word for these hosts, but for a narrower
job: Connect arranges the charge, the refund and the answer to a bank, and no longer holds
the money. That removes the "holding money for years" worry of the earlier review for these
hosts. Stripe's written yes is still missing, and no wording replaces it.

**The law.**

- *Who the seller is, for Stripe and the card companies.* Stripe's page
  [Determine and configure the merchant of record](https://docs.stripe.com/connect/merchant-of-record)
  says the seller of record is "the entity that the customer understands they're buying
  from", that website, checkout, terms, receipts and card statement "all need to reflect the
  same entity", and that the way a payment is set up does not decide it. With a charge in
  the host's name, the host must be that entity. Sure of what the page says; Stripe's view
  of Connect's own set-up is not known.
- *What reaches the customer's bank.* Stripe's page
  [Set statement descriptors for connected accounts](https://docs.stripe.com/connect/statement-descriptors.md?accounts-namespace=v1)
  says that with such a charge the host account's name is used, and that an address, email,
  phone and web address are sent too. They come from the "support" details of the host's
  account; if those are empty, from Connect's own support details; and only if Connect has
  none, from the host's identity details. So the host's home address and phone stay out as
  long as Connect's own support details are filled in at Stripe. Fairly sure; a real bank
  statement has not been looked at.
- *An account below zero.* Stripe's page
  [Understanding Connect account balances](https://docs.stripe.com/connect/account-balances)
  says a refund or a bank's take-back comes out of the account the charge was made on,
  that Stripe can draw on the host's bank in Australia, New Zealand, Canada, the United
  States and the SEPA countries including the United Kingdom, that the platform carries
  what stays below zero (Stripe takes it from the platform after 180 days), and that money
  may wait in an account for 90 days outside the United States. Sure.
- *Australia: unfair terms in contracts with small businesses.* The competition authority's
  page [Contracts](https://www.accc.gov.au/business/selling-products-and-services/contracts)
  says that since 9 November 2023 unfair terms in standard contracts with a business of
  fewer than 100 staff or under 10 million Australian dollars of turnover are banned, with
  penalties. The test itself (Australian Consumer Law, sections 24 and 25) was not checked
  at the statute. A fee change on 30 days' notice, with the right to leave first and with no
  effect on calls already booked, is the usual way to keep such a term fair; naming the
  reasons for a change makes it stronger.
- *Japan.* Stripe's page
  [How to create and display a commerce disclosure page](https://support.stripe.com/questions/how-to-create-and-display-a-commerce-disclosure-page)
  says Japan's Act on Specified Commercial Transactions makes a seller at a distance publish
  name, address, phone, price and refund terms, that Stripe asks its Japanese sellers for
  such a page, and that a person selling alone may leave out name, address and phone if the
  page says they are given "without delay upon request". The Act itself: not checked.
- *Tax on the sale.* Australia, New Zealand and Singapore have rules that can make a
  platform, not the seller, answer for goods and services tax on digital services sold to
  people there. Not checked: the Australian tax office's page was unavailable on 23 December
  2026. This is for the accountant; the agreement only needs to give Connect the right to
  collect such a tax.
- *Prepaid months held by a host* (Japan's and Singapore's payment-services laws): not
  checked. PT 10.1 already says a membership is time with one host and not stored value.

**How others do it.** Airbnb's
[Payments Terms](https://www.airbnb.com/help/article/2909) (updated 5 February 2026) appoint
its payments company the host's "payment collection agent" and say the guest's debt is
"extinguished" on payment to it; that is Connect's model for the 33 countries. Stripe's own
example of a host-as-seller model is a booking tool for independent pet groomers "paid
directly by their customers".

**Changes to the agreements.**

- Payment Terms, 1.1. Add after: "Once you have paid Connect, you owe the host nothing more
  for that payment."

  > 1.1a **What your card statement shows.** For most hosts the payment is made in Connect's
  > name, and your card statement shows Connect. For a host in some countries (today
  > Australia, Gibraltar, Hong Kong, Japan, New Zealand and Singapore) the payment is made in
  > the host's own name, through the host's own account with Stripe: your card statement then
  > shows "CONNECT*" and a short form of the host's name, and your bank may show you other
  > details of that account. Either way you are buying from the host, these terms apply in
  > the same way, and you ask for a refund or raise a problem with a payment through Connect
  > (section 9).

- Terms of Service, 5.2. Add after: "We keep our fee and pass the rest to the host, as the
  Host Agreement says."

  > For a host in some countries the payment is made in the host's own name and goes
  > straight to the host's own account with Stripe. We then arrange the payment for the host
  > and do not hold it; you have paid the host in the same way. The Payment Terms, section
  > 1.1a, say what your card statement shows.

- Host Agreement, 21.2. Add after: "and Stripe may show the customer your name and other
  details of your Stripe account, as its rules for your country require."

  > Those details can include the address and the phone number of your Stripe account. You
  > accept this by taking paid calls from one of these countries.

- Host Agreement, 21.2. Add after: "We do not hold it for you."

  > For these payments section 5 applies in this way: we are your agent for arranging the
  > charge, the refund and the answer to a bank, and not for holding the money. Section 5.2
  > applies from the moment the customer's card is charged, and sections 5.3, 5.5 and 5.6
  > apply unchanged.

- Host Agreement, 21.6. Add after: "Money that goes back to the member comes out of it
  first."

  > Until the month has ended, that money is paid in advance for time you still owe your
  > member. You agree to wait for it in this way.

- Host Agreement, 21.7. Add after: "We keep the collection charge of section 6.4 for this
  send too, as for your own collection."

  > We do this whether or not you have used Connect in that time, and we tell you by message
  > and email.

- Host Agreement, 21.8. Add after: "You agree to each of these, and to Stripe's agreement
  with you allowing them."

  > A payment that a bank takes back was never finally yours. That is why your share of it
  > can be taken back at once, without the 14 days of section 9.4, while it is still in your
  > Stripe account; if the bank later decides for you, we pay you that share. If any of these
  > steps leaves your Stripe account below zero, your next earnings there cover it first.
  > Where Stripe's rules for your country allow it, Stripe may also draw the amount from the
  > bank account of your Stripe account, and you authorise that. What is still open after 30
  > days you owe us, and section 9.4 applies to it. If money is owed back to a customer or a
  > member and cannot come out of your Stripe account, because the account is closed,
  > restricted or empty, and we pay it in your place, you owe us that amount.

- Host Agreement, section 21. Add after 21.8 as a new clause:

  > 21.8a **Amounts in your own money.** The amounts in this agreement are in US dollars. For
  > you they are taken, or given back, in your country's money, at the exchange rate Stripe
  > used for the payment they belong to. A notice may therefore name an amount in US dollars
  > and "about" that amount in your money. When a payment is refunded, you give back no more
  > of your own money than arrived in your Stripe account for it; if the exchange rate has
  > moved since, the difference is ours.

- Host Agreement, section 21. Add at the end of the section:

  > 21.10 **If you are in Japan.** Japan's law on selling at a distance can ask you, as the
  > seller, to give a customer your name, your address and a phone number. You must give
  > them without delay when a customer asks, or when we ask for a customer, and you allow us
  > to pass them on to that customer.

- Host Agreement, section 16. Add after 16.2 as a new clause:

  > 16.2a **A tax the law puts on us for your sale.** Some countries make the platform, not
  > the seller, answer for the tax on a sale made through it (for example goods and services
  > tax on a service sold to a person in that country). Where such a law applies to a
  > payment, we may take that tax out of the payment before your share is worked out, and
  > pay it to the tax office. It is not part of our fee. We tell you before we begin doing
  > so for a country.

- Host Agreement, 6.7. Replace: "We may change our fees."

  > We may change our fees, for example when Stripe changes its prices, when an exchange
  > rate moves a fixed amount, when the law changes, or when our own costs change.

- Payment Terms, 11.5. Replace: "For most hosts the fee is 2.9% plus 30 cents, which covers
  what the card payment costs, and Connect keeps nothing of the tip."

  > For most hosts the fee is 2.9% plus 30 cents. It is a set rate for what the card payment
  > costs: the real cost of one payment can be a little more or less, and that difference is
  > Connect's. Apart from the fee, Connect keeps nothing of the tip.

- The two fee names in HA 21.3: see section 105.
- Already covered, no change: the 75 days (HA 21.7 names them); no projects for these hosts
  (HA 21.4); the tip example (PT 11.5 already ties "$4.55" to the rate of 2.9% plus 30
  cents); set-off against later earnings (HA 9.4, ToS 17.7).

**Risk that stays.**

- Stripe has not said yes in writing, and its own page asks for one seller in every place a
  customer looks. Connect shows its own name before the host's on the card statement of a
  payment that is the host's. Stripe may ask for a change. No wording settles this.
- In the 33 countries the bank sees Connect as the seller while the terms say the host
  sells. That is the Airbnb pattern and is lawful, but under Stripe's page Connect is then
  the one "responsible for the transaction" towards the card companies: bank disputes are
  Connect's first, whatever the terms say.
- Connect, not Stripe, makes good a host's account that stays below zero. In Singapore,
  Japan and Hong Kong Stripe's page names no right to draw on the host's bank, so there the
  only way back is the host's later earnings or asking her to pay. (Gibraltar: whether it
  counts as a SEPA country for this was not checked.)
- A host in Japan takes calls with no published seller notice. If Japan's law asks for one,
  the host is the one in breach, but a platform that knows of it is exposed too.
- Tax on the sale, and the law on money paid in advance, were not checked for the six
  places. A lawyer or accountant there must answer before real money flows.

**For the founder.**

- Ask Stripe, in writing, the nine questions of plan 78; above all the card-statement name
  and who carries which fee.
- In the Stripe settings of the platform, fill in Connect's own support address, phone,
  email and web address. Stripe's page says these are what a customer's bank receives when
  the host's own support details are empty. This is what keeps a host's home address off a
  card statement.
- Give the accountant the tax point (16.2a) for Australia, New Zealand, Singapore and Japan.

**What the app would need.** For hosts in Japan, a way to show the seller notice, or at
least the sentence that her details are given on request (Japan's Act on Specified
Commercial Transactions, as Stripe's page describes it; the Act itself not checked).

## 47. A host changes the country on her host profile

**The question.** A host can correct a wrong country herself, and can move for real by
opening a second payout account. Are the promises in the agreement right, and what must a
host, a customer or a contributor be told?

**The answer.** The promises in HA 2.2 are right. Four things should be added: that Connect
goes by the country she gave and does not check it; that her earlier Stripe account stays
open so money can be taken back, and why; that a payment keeps the account it was made for
when she moves between the two ways of being paid, with two collection charges and the new
country's fee; and that starting the move is her agreement to all of this. A customer does
not have to be told that a host moved: the host's country is shown to nobody, and what the
customer pays and may claim from Connect does not change. Stripe's check of the new account
is a fair basis to rely on.

**The law.**

- Tax forms and the 36-month rule: I rely on the planner's reading of 4 December 2026 in
  `docs/research/a-host-moves-country.md` (the UK tax office's manual and the EU's platform
  reporting directive). Not opened again by me.
- Stripe's rule that an account's country never changes, and that an account pays only a
  bank in its own country: read by the planner (same file). Stripe's page on
  [account balances](https://docs.stripe.com/connect/account-balances) confirms that a
  take-back needs an account that is still there.
- Keeping personal details no longer than needed (GDPR, Article 5): not checked at the
  source. Keeping the old account while a refund or a bank dispute can still reach it is a
  reason; "for ever" is not.
- Whether Stripe allows one person two accounts with one platform: Stripe's to answer.

**Changes to the agreements.**

- Host Agreement, 2.2. Add after: "If you move to a country where we cannot pay hosts, we
  can no longer pay you and you cannot take paid calls."

  > We go by the country on your profile and need not check it ourselves; if it is wrong,
  > what follows from that is yours to bear (section 18.2). After a move your earnings are
  > sent to your new payout account where Stripe allows that. Your earlier payout account
  > stays open at Stripe, unused, so that a later refund or a lost bank dispute about a
  > payment collected through it can still be taken back from it (section 9.4): keep its
  > bank details right. You cannot start a move while you owe us money or while a bank
  > dispute about one of your payments is open; until the move is finished, your profile
  > shows your earlier country.

- Host Agreement, 21.9. Replace the whole clause: "21.9 **Changing your country.** Section
  2.2 applies to you. For now, a host for whom anything has happened with money on the
  Service (a request, a booking, a call, a tip or a member, say) cannot move into or out of
  one of these six countries on the Service; write to our support."

  > 21.9 **Changing your country.** Section 2.2 applies to you. Where the Service lets you
  > move into or out of one of these six countries, this is what happens. A payment keeps
  > the payout account it was made for: what was booked or paid before the switch is
  > finished, collected, refunded and taken back the earlier way, through the earlier
  > account and to its bank, and everything after the switch goes the new way. From the
  > switch on, the sections of this agreement for your new country apply to you, with that
  > country's fee, which you are shown before you start. Starting the move is your agreement
  > to this. While you have money in two places, each press of "Collect" collects from one
  > of them, and the collection charge of section 6.4 is taken for each collection. Money we
  > hold for you from before the move can be paid only to a payout account in the country
  > you were in then, so set that account up before you move. While you are based in one of
  > these six countries your project takes no contributions (section 21.4). Where the
  > Service does not let you make such a move, write to our support.

  (The lawyer file says the move between the two ways was built on 5 December; the
  agreement of 21 December and plan 83 still say it is not. The new clause is true either
  way.)

- Terms of Service, section 5. Add after 5.4 as a new clause:

  > 5.4a **Where a host is.** A host may live in any country where we can pay hosts, and may
  > move. We do not show a host's country. A host's move changes nothing in what you pay or
  > in your rights under these Terms.

- Payment Terms, 11.7. Add after: "If your account or the host's is paused, the contribution
  is paused with it: nothing is charged, and the months that pass are skipped for good."

  > It is paused in the same way while the host is based in a country where projects are not
  > offered.

- Privacy Policy, the list of what we hold. Add as a new point after the point that begins
  "**From Stripe, about payments and payouts:** whether a card payment worked, and for hosts
  whether the payout account can receive money."

  > - **When you apply to host:** the list of countries starts on a guess, made from the
  >   time zone of your account and, if that names no country on the list, from the country
  >   your network address points to. The guess is used once, to show the form, and is not
  >   saved. If you later move and open a new payout account, your earlier one stays open at
  >   Stripe, with the details you gave Stripe for it, so that a refund or a lost bank
  >   dispute can still be taken back from it.

**Risk that stays.**

- An old Stripe account with no end date is hard to defend under European privacy law once
  no refund or dispute can reach it any more.
- A host who has really moved but cannot start the move (she owes money, or a dispute is
  open) is shown, and reported for tax, under a country she has left. The agreement puts the
  duty to keep the country right on her, but Connect knows the cause.
- A host who moves to a country that is not on the list and says nothing keeps being paid
  through her old account. Once Connect knows, it should stop: Stripe opened that account
  for a person in that country.
- A monthly contribution that starts again by itself after a long gap (the host moved away
  and came back a year later) is the kind of charge banks reverse and renewal laws dislike.
  Projects are switched off today.

**For the founder.**

- Choose an end for an unused earlier account, for example 18 months after the last payment
  made through it, and ask Stripe whether it minds two accounts for one person.
- The yearly statement says "Based in the United Kingdom until 14 March". Connect knows when
  the payout account changed, not where she lived. "Payout account in the United Kingdom
  until 14 March, in Germany from then" says only what Connect knows.
- Decide whether a monthly contribution that was not charged for 12 months should end
  instead of starting again.

## 52. The line over a host's calendar says "$10.00 scheduled"

**The question.** Could a host say Connect told her this money was coming, and is an "All
time earned" figure a problem when it does not go down after a lost bank dispute?

**The answer.** The word can stay. "Scheduled" describes calls, not a debt, and HA 18.5
already says nobody promised her an income. One sentence in the Host Agreement should say
what the two figures are and that the earnings page is what counts. That closes both
questions without a word on the screen.

**The law.** No statute speaks to this. The risk is the general one that a clear statement
of money to come, which a person relies on, is treated as a promise or as misleading (general
contract law: not looked up at a source). The United States trade regulator's
[Policy Statement on Enforcement Related to Gig Work](https://www.ftc.gov/legal-library/browse/policy-statement-enforcement-related-gig-work)
(15 September 2022, page 8 of its text) names companies that "promise a specific amount or
range of pay to existing workers" as a target where the claim misleads. A figure that is the
most a call can bring, labelled only "scheduled", is at the mild end of that. Fairly sure.

**Changes to the agreements.**

- Host Agreement, 12.3. Add after: "Where the Service shows you how many people visited your
  page, that number is an estimate, and nothing may be claimed from it."

  > The same holds for the money figures on your home page and over your calendar.
  > "Scheduled" is the most your booked calls can bring you if each one takes place in full
  > and is paid. It is not money owed to you: less arrives, or nothing, when a customer
  > cancels in time or does not come, a call is cut short, a card is not confirmed or a
  > payment is refunded. "Earned" is a running total for your convenience, and it may still
  > count money that was taken back later, for example after a lost bank dispute. For what
  > is yours and what you can collect, your earnings page is what counts.

**Risk that stays.** Small. A host who used "All time earned" for a tax return would have
over-stated her income herself; the agreement now tells her not to.

## 61. A public page invites creators to become hosts

**The question.** Do the words on /become-a-host stay inside advertising law, and do they
match the Host Agreement, for both ways of being paid?

**The answer.** As the page stands (no money example, no members), it makes no earnings
claim, and "Get paid to talk with your followers" is fine. Two sentences are the weak spots.
"You can collect the money for the call 24 hours after the call ends" is said flatly, while
the Host Agreement and the folded answer below say it is the earliest; and for a host in the
six countries, or one whose first payout Stripe holds for days, the flat sentence is not
true. "Do followers get my phone number? No." is true of Connect, but for the six countries
Stripe can send account details to the customer's bank. The agreement should carry both
points so that it, not the page, decides. An answer folded until pressed does count as said
to her for the contract, but a folded line does not rescue a plain sentence that is wrong for
the reader.

**The law.**

- United States. False, misleading or unsupported claims about earnings made to people who
  work through a platform "may violate Section 5 of the FTC Act", whatever the workers are
  called: the regulator's
  [gig-work policy statement](https://www.ftc.gov/legal-library/browse/policy-statement-enforcement-related-gig-work)
  of 15 September 2022 (its footnotes cite its cases against Uber and Amazon). Whether it
  is still the agency's policy in December 2026 was not checked.
- The [Business Opportunity Rule, 16 CFR 437.1](https://www.law.cornell.edu/cfr/text/16/437.1)
  needs a payment the newcomer must make to start. Hosting is free to join, so the rule does
  not apply. It does define an "earnings claim" widely: any statement or sum from which a
  person could infer a level of income. The money example of point 1 would be one.
- On 13 January 2025 the regulator
  [proposed](https://www.ftc.gov/news-events/news/press-releases/2025/01/ftc-proposes-rule-changes-new-rule-deter-deceptive-earnings-claims-multilevel-marketers-money-making)
  to widen that rule to "money-making opportunities" and to require written proof for every
  earnings claim. I found no final rule as of today.
- United Kingdom. The competition authority's guidance
  [Unfair commercial practices (CMA207)](https://www.gov.uk/government/publications/unfair-commercial-practices-cma207/unfair-commercial-practices)
  (updated 18 November 2025) says information a trader hides is treated as not given, and
  names "click-through windows" among the things looked at. It protects consumers; a host
  who applies as a private person may be one.
- The regulator's ".com Disclosures" guide of 2013 on folded text: the page could not be
  read. Not checked.

**How others do it.** DoorDash's
[Independent Contractor Agreement](https://help.doordash.com/legal/document?type=dx-ica&region=US&locale=en-US)
(updated 16 November 2026) says that nothing in it "guarantees Contractor will receive any
volume" of work. Cameo's [talent terms](https://legal.cameo.com/termsofservice) say no
payment is made for a declined, cancelled or unfulfilled request. Both put the "no promise"
in the agreement, not in the advertisement.

**Changes to the agreements.**

- Host Agreement, 7.2. Replace: "- **A call:** 24 hours after the call ends. If the customer
  asked for a refund, 2 days after the call ends and not before you have answered the
  request."

  > - **A call:** 24 hours after the call ends, at the earliest. If the customer asked for a
  >   refund, 2 days after the call ends and not before you have answered the request. It is
  >   later still while the customer's money has not been taken (section 7.3), while a hold
  >   of section 7.4 applies, and where Stripe itself makes new money available only after
  >   some days.

- Host Agreement, section 18. Add after 18.5 as a new clause:

  > 18.5a **Our pages that invite people to host.** Those pages show example screens with
  > made-up people, and may show example amounts. They describe how the Service works. They
  > are not a record of what any host earned and not a promise of what you will earn or of
  > when you are paid. Where a sentence there says less than this agreement, this agreement
  > decides.

- The phone number: covered by the addition to HA 21.2 in section 44 (the address and phone
  of her Stripe account can reach a customer's bank).
- Already covered: no joining fee and no monthly fee (HA 6.6); the fee (HA 6.2, 21.3); the
  25 cents (HA 6.4); who can ask and that she decides (HA 3.2); the ID check before the
  first call (HA 2.1); ending, blocking and reporting (HA 4.7).

**Risk that stays.** The step "You can collect the money for the call 24 hours after the
call ends" is the founder's wording and stays. For hosts in the six countries it is not
accurate, and a contract clause does not cure an advertisement.

**For the founder.** If the money example or the members part comes back: keep "This is an
example, not a promise", keep the sums as arithmetic on a price she sets, and never write
what hosts "earn" or "can earn" without figures from real hosts kept on file.

**What the app would need.** The smallest honest fix to the step is three words: "from 24
hours after the call ends" (FTC Act, section 5, on misleading statements; the UK guidance
above). Not built now.

## 62. "Self-employed", and the lowest price against minimum wages

**The question.** Does calling a host "self-employed" hold in the host countries, does the
lowest price create a minimum-wage problem, and which words protect Connect most?

**The answer.** On the facts the hosts are self-employed, and strongly so: each sells her
own name to her own followers at her own price, accepts or declines freely, and may sell the
same thing anywhere else. Keep the plain statement the founder asked for, and add three
things. First, one sentence that the agreement takes away no right the law does not let a
person give up. In the United Kingdom a clause whose aim is to shut out the wage laws is
void; the sentence shows that this is not the aim of section 3. Second, the reason for the lowest price. Third, a fallback for
the day a court disagrees. The lowest price is not itself a wage problem, because a minimum
wage is owed only to an employee or worker; but at $1.00 for 15 minutes ($4 an hour of talk)
it would be far below every minimum wage if status were ever lost, so the trial price must
not stay (section 67). The larger finding is in Europe: if Connect counts as a "digital
labour platform" there, pausing a host's account by the app alone is forbidden.

**The law.**

- *United States, federal.* The Labor Department's
  [news release of 19 November 2026](https://www.dol.gov/index.php/newsroom/releases/whd/whd20261119)
  announces a final rule (published 23 November 2026, in force about 22 January 2027) that
  replaces the 2024 rule. The test asks whether the person is in business for herself; the
  two main factors are who controls the work and whether she can make a profit or a loss by
  her own initiative; what happens in practice counts more than what a contract allows. It
  has examples for digital platforms. It does not override state law. On both main factors
  a host is independent. Sure.
- *California.* The labour office's
  [page on independent contractors](https://www.dir.ca.gov/dlse/faq_independentcontractor.htm)
  (dated June 2026) gives the "ABC" test: the worker is an employee unless the company
  proves she is free from its control, does work "outside the usual course" of its business,
  and has an independent business of her own. The contract's label "does not determine"
  status. Exceptions for business-to-business contracts and referral agencies lead to an
  older, milder test; their conditions were not checked at the statute. The second part of
  the test is where a platform is weakest; Connect's answer is that its business is the
  marketplace, and that the host serves her customer, not Connect. Fairly sure.
- *United Kingdom.* [Uber v Aslam [2021] UKSC 5](https://caselaw.nationalarchives.gov.uk/uksc/2021/5),
  paragraphs 94 to 100: drivers were "workers" because Uber fixed the fare, dictated the
  terms, constrained and punished declining, managed drivers through ratings, and kept
  driver and passenger apart. Paragraph 76: the written agreement is not the starting point.
  Paragraphs 79 to 82: terms whose aim is to shut out the wage laws are void (National
  Minimum Wage Act 1998, section 49). Connect differs on the two facts that mattered most:
  the host sets the price, and declining costs nothing. Three facts point the other way and
  should be known: the terms are Connect's standard terms; a very low star average pauses an
  account; and hosts may not move a customer off Connect (HA 14, 15.2).
- *Time that would count if status were lost.* In Uber the tribunal counted the time a
  driver was logged in, in the area, and ready to take trips. For Connect the nearest thing
  is "available now" switched on. United States rules on waiting and on-call time are in
  [29 CFR 785.17](https://www.law.cornell.edu/cfr/text/29/785.17): a person who only has to
  be reachable is not working.
- *Minimum wages today.* California $16.90 an hour in 2026, $17.40 from 1 January 2027
  ([labour office](https://www.dir.ca.gov/dlse/faq_minimumwage.htm)). United Kingdom £12.71
  from 1 April 2026 ([gov.uk](https://www.gov.uk/national-minimum-wage-rates)). Geneva: not
  checked (the page did not answer).
- *European Union.* [Directive (EU) 2024/2831](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32024L2831)
  on platform work had to be put into national law by 2 December 2026 (Article 29). On
  30 November 2026 only Italy, Slovakia and Estonia had done so
  ([Human Rights Watch](https://www.hrw.org/news/2026/11/30/eu-act-now-on-gig-worker-protections));
  a directive binds a company only through such national law. It applies wherever the
  platform is based (Article 1(3)). A "digital labour platform" is a service for which "the
  organisation of work performed by individuals" is a necessary part and which uses
  automated monitoring or decisions (Article 2(1)(a)). Recital 20 leaves out platforms that
  "merely provide the means by which service providers can reach the end-user", and says
  organising work means at least "a significant role in matching" demand and supply, and
  can include "processing payments". Connect does not match (a customer picks a named
  creator), but it processes the payment, counts the time and pauses accounts. Whether it is
  inside is open. If it is: employment is presumed only where facts show "direction and
  control" (Article 5); and, for the self-employed too, a decision to restrict, suspend or
  end an account "shall be taken by a human being" (Article 10(5)), with written reasons
  and an answer to a complaint within two weeks (Article 11; not for hosts who are business
  users under the platform-to-business rules, Article 11(5)). HA 17.4 and 17.6 already give
  reasons and a 14-day answer. Sure of the text; unsure whether Connect is inside.

**How others do it.**

- DoorDash's [Independent Contractor Agreement](https://help.doordash.com/legal/document?type=dx-ica&region=US&locale=en-US)
  (16 November 2026) says what both sides "intend", then lists the facts: free to accept or
  reject, free to choose times, free to work for competitors.
- Airbnb's [Terms](https://www.airbnb.com/help/article/2908) (5 February 2026): a host is
  an "independent individual or entity and not an employee, agent, joint venturer, or
  partner".
- A lowest price is common on marketplaces of independent sellers. Fiverr's
  [Terms](https://www.fiverr.com/legal-portal/legal-terms/terms-of-service) (December 2026)
  set "a base starting price of US$5 and a minimum Hourly Rate of US$7.25". Cameo's
  [talent terms](https://legal.cameo.com/termsofservice) set a booking fee of "at least
  US$5.00".
- OnlyFans, Patreon and Upwork could not be opened. Not checked.

**Changes to the agreements.**

- Host Agreement, 3.1. Add after: "This agreement gives you no right to wages, a minimum
  wage, overtime pay, paid holidays, sick pay, benefits, insurance or a pension from us."

  > Nothing in this agreement takes away a right that the law of your place gives you and
  > that cannot be given up by agreement.

- Host Agreement, 3.8. Replace: "The lowest and the highest price the Service allows
  (section 6.1) are limits of the Service."

  > The lowest and the highest price the Service allows (section 6.1) are limits of the
  > Service. The lowest is there because every paid call has costs of its own (the card
  > payment and the video), and the highest because a payment that a bank takes back is
  > first our loss. Between them the price is yours alone.

- Host Agreement, 3.9. Add after: "You confirm that you have every permission you need to
  offer paid calls as a self-employed person in the place where you do the work."

  > We do not check this, and we rely on what you confirm.

- Host Agreement, section 3. Add after 3.9 as a new clause:

  > 3.10 **If a court or an authority sees it differently.** If you ever believe that you
  > are our employee or worker, we ask you to tell us in writing, so that we can look at it;
  > this does not stop you going to a court or an authority. If, against what you and we
  > intend, a court or an authority finds that you were our employee or worker for some
  > time or in some place: everything you were paid through the Service for that time counts
  > toward whatever the law then says we owe you, as far as that law allows; we may at once
  > stop offering hosting in that place, or change how it is offered there; and the rest of
  > this agreement stays in force.

**Risk that stays.**

- Words do not decide status anywhere. What protects Connect is that the facts in HA 3.2 to
  3.8 stay true. Any future step that rewards accepting, punishes declining, sets a host's
  price for her or ranks hosts by how much they work would weaken it.
- The arbitration clause with its class waiver is the main shield in the United States.
  California lets a worker bring some wage claims for the State despite it (not checked).
- In EU countries that have put the directive into law (Italy, Slovakia and Estonia so far),
  the pauses the app makes by itself (HA 17.2, on reports and on a low star average) may be
  forbidden for hosts there if Connect counts as a digital labour platform. No wording cures
  that.

**For the founder.** Before real hosts are invited, put the lowest price back to $5.00 or
more (section 67). Tell the lawyer in each EU country you open that the pauses are made by
the app.

**What the app would need.** For a host in an EU country that has put Directive 2024/2831
into its law: a person confirms a pause on reports or on a low star average before it takes
effect (Article 10(5)). Only if a local lawyer finds Connect to be inside the directive. Not
built now.

## 67. The lowest price is $1.00 while the app is tried out

**The question.** HA 6.1 names $5.00 as the lowest price while the form shows $1.00. Must the
number in the agreement be right every day?

**The answer.** Take the numbers out of 6.1. An agreement that names a wrong number is wrong
on its face, and a host could argue that the number written there is the one that binds.
"The limits shown where you set your price" is true on every day and needs no new version
when the trial ends. The $1.00 itself is fine for a trial with test people and must not be
the price for real hosts.

**The law.** No statute decides this. HA 6.1 is a term both sides are held to, and where a
term is unclear it is read against the side that wrote it (general contract law: not looked
up at a source). Section 62 says why $4 an hour of talk is the wrong floor once real hosts
join.

**How others do it.** Fiverr and Cameo both name their lowest price in their terms (US$5,
see section 62) and keep the right to set a higher one.

**Changes to the agreements.**

- Host Agreement, 6.1. Replace: "The lowest and the highest price the Service allows are
  shown when you set it (today from US $5.00 to US $1,000.00 for each 15 minutes)."

  > The lowest and the highest price the Service allows are the ones shown where you set
  > your price. We may change them at any time, and they may be different while the Service
  > is being tried out. Calls already booked keep their price. Changing these limits is not
  > a change of our fees (section 6.7).

**For the founder.** Put the lowest price back to $5.00 before the first real host. Decide
then what happens to a host whose price is below the new floor (the agreement above leaves
that open on purpose, because the app has no rule for it yet).

## 74. "Business or private person" is said under "Full details"

**The question.** European law makes a marketplace tell a buyer whether the seller is a
business. Is a line under a closed "Full details" enough, are the words firm enough, and
what if a host's answer is plainly wrong?

**The answer.** For customers in the European Economic Area a folded line is probably not
enough, and "may then not apply" is too soft: the law's words are "do not apply". The
Commission says this warning must be given "in a concise and as prominent manner as
possible". Outside Europe and the United Kingdom no law asks for the line at all, so the
founder's wish can be kept everywhere else. The agreements can be made firm today: the Terms
should say "do not apply" and that the statement is the host's own, and the Host Agreement
should make the host answer for it. Connect may rely on what the host declares and need not
check; but it must not look away when it can see she is plainly a business.

**The law.**

- [Directive 2011/83/EU, Article 6a(1)](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02011L0083-20220528):
  before the consumer is bound, the marketplace must say "in a clear and comprehensible
  manner" (b) whether the seller is a trader, "on the basis of the declaration of that third
  party", (c) if not, "that the consumer rights stemming from Union consumer protection law
  do not apply to the contract", and (d) how duties are shared between seller and
  marketplace. No exception for small companies. Sure.
- The Commission's [guidance on that directive](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:52021XC1229(04))
  (2021), sections 3.4.2 to 3.4.4: the marketplace "may rely primarily on the declaration";
  the declaration "does not replace the definition" of a trader; pretending to be a
  non-trader is a banned practice; the warning under (c) must be as prominent as possible;
  and the information must not be given "merely in the standard terms and conditions".
  A fold on the booking page itself is more than the standard terms and less than
  "prominent". My reading: at risk.
- [Directive 2005/29/EC, Article 7(4)(f)](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02005L0029-20220528):
  in an "invitation to purchase" on a marketplace, whether the seller is a trader is
  material information. A host's page that shows her price and leads to booking is very
  likely such an invitation.
- [Digital Services Act, Articles 29 and 30](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32022R2065):
  the duty to collect and check a trader's name, address and ID does not apply to a
  marketplace that is a micro or small enterprise. Connect is one. Sure.
- United Kingdom. [Section 230 of the Digital Markets, Competition and Consumers Act 2024](https://www.legislation.gov.uk/ukpga/2024/13/section/230)
  has no "trader or not" item; it does require the identity of the trader and of anyone the
  trader acts for, and counts information as left out when given so "that the consumer is
  unlikely to see it". The authority's
  [guidance CMA207](https://www.gov.uk/government/publications/unfair-commercial-practices-cma207/unfair-commercial-practices)
  gives, in chapter 8, the example of a platform that can see from the sales that its
  sellers are trading and still lets them "claim to be private individuals": that is
  against professional diligence. Sure.
- A membership is a contract for a service, so the same duty applies where a customer
  joins. A tip and a contribution buy nothing; the duty probably does not reach them.

**How others do it.** Etsy's help page
[How Do I Follow EU Law Regarding Returns and Refunds?](https://help.etsy.com/hc/articles/5703129136407)
says trader status is shown on listings and shop details to buyers in the EU only, "in a
clear and comprehensible manner", that calling yourself private while acting as a business
"is misleading to potential consumers and violates Etsy policies", and that Etsy cannot
advise which status applies. That is the pattern proposed here: shown in view, for European
buyers only, on the seller's word, with the duty on the seller.

**Changes to the agreements.**

- Terms of Service, 22.7. Replace: "If a host is a private person, consumer-protection law
  may not apply to your contract with that host in the same way; these Terms and the Payment
  Terms still do."

  > What we show is the host's own statement, and we do not check it. If a host offers calls
  > as a private person, the consumer rights that the law of your country gives you when you
  > buy from a business (for example the 14-day right to cancel) do not apply to your
  > contract with that host. These Terms and the Payment Terms still apply, and so do your
  > rights against us for our own service. The host alone owes you the call; section 5 says
  > what we do.

- Host Agreement, section 2. Add after 2.4 as a new clause:

  > 2.4a **Business or private person.** When you apply you tell us whether you offer calls
  > as a business or as a private person, and we pass your answer on to customers. It must
  > be true, and you must change it when it changes. If you earn from calls regularly, or as
  > part of your work, the law of the United Kingdom and of Europe is likely to treat you as
  > a business whatever you call yourself, and saying "private person" while acting as a
  > business is against the law there. We do not check your answer and give no advice on
  > it. We may ask you to confirm it, and we may show "business" for you where what we see
  > makes that plain. If you are a business, you owe your customers what consumer law asks
  > of a business.

**Risk that stays.** For customers in the European Economic Area the folded line is exposed
under Article 6a and under Article 7(4)(f), on the booking pages, on the host's page and
where a customer joins a membership. National consumer authorities enforce this (their
penalties were not checked). The founder's decision stays; this is the price of it in
Europe.

**What the app would need.** For a customer in the European Economic Area only (and, to be
safe, the United Kingdom): one short line in view on the page where a call is asked for and
where a membership is joined, for example "Private seller. EU consumer rights do not apply."
or "Business seller." (Directive 2011/83/EU, Article 6a(1)(b) and (c)). And the folded
sentence should say "does not apply" in place of "may then not apply". Not built now.

## 92. A host offers up to three call lengths and types them

**The question.** With lengths such as 16 minutes, prices have odd cents. Must the documents
say how they are rounded, and is it enough that the fixed 30 cents and the calendar rules
are in the agreement and no longer on the screens?

**The answer.** Add "rounded to the nearest cent" and the new rule of one to three lengths
to both documents; today PT 1.4 says "times the length you book", which no longer fits a
16-minute call. The rest is fine. A host is bound by the fee in HA 6.2, which names the 30
cents for each charge, and no law makes Connect repeat a term on the screen where a setting
is changed.

**The law.** No statute requires the explanation on the screen. The European
platform-to-business rules ask that terms be in plain words and easy to find (covered in the
review of 3 December 2026, section 7; not opened again). The customer sees the exact price
of each length before asking, which is what price law asks for.

**Changes to the agreements.**

- Payment Terms, 1.4. Replace: "The price of a call is the host's price for each 15 minutes,
  times the length you book."

  > The price of a call is the host's price for each 15 minutes, in proportion to the length
  > you book, rounded to the nearest cent. A host offers up to three lengths, and the page
  > shows the price of each before you ask.

- Host Agreement, 6.1. Add after: "You set a price for each 15 minutes."

  > You offer one, two or three call lengths, each a whole number of minutes from 5 to 360.
  > The price of a call is your price in proportion to its length, rounded to the nearest
  > cent.

## 105. The fee is named "fee for hosting" and "payment processing fee"

**The question.** May the screens call Connect's 2% a "fee for hosting" and call 2.9% plus
30 cents Stripe's "payment processing fee", when Connect collects the whole fee and pays
Stripe's bill itself? Must the Host Agreement use the same names?

**The answer.** Both names can stay. The Host Agreement should take them over in its next
version and say three things the screens do not: both parts are Connect's fee; the payment
processing fee is set at Stripe's price list, not at what Stripe billed for that payment;
and a difference either way is Connect's. That makes the name honest and stops a host from
claiming back the cents by which a payment cost Stripe less. It can wait for the next
version written for another reason, because no amount differs between screen and agreement.
"Hosting" here means what the host does on Connect; the agreement should say so, so that
nobody reads it as Connect holding the calls.

**The law.**

- The United States [Rule on Unfair or Deceptive Fees](https://www.ftc.gov/business-guidance/resources/rule-unfair-or-deceptive-fees-frequently-asked-questions)
  (in force 12 May 2025) covers only live-event tickets and short-term lodging. It does not
  reach Connect. Its guidance is still the best statement of what the regulator finds
  misleading: a fee's name must say truthfully what the fee is for.
- California's [hidden-fees law (SB 478)](https://oag.ca.gov/hiddenfees), in force 1 July
  2024: the price shown must include every fee the buyer has to pay; it "does not apply to
  the purchase or lease of goods or services for commercial use". A customer on Connect
  pays the price shown and nothing on top (PT 1.2), and a tip's fee comes out of the tip.
  Hosts buy for their own business. No conflict.
- Stripe's own [Connect pricing page](https://stripe.com/connect/pricing) says a platform
  that sets prices for its users "can collect fees from your users" and may set its own
  payment processing rates for them; Stripe then bills the platform, including "0.25% + 25¢
  per payout sent" and $2 for each account paid in a month. So charging hosts a processing
  fee is what Stripe expects. "Each collection costs 25 cents, which is Stripe's charge" is
  true of the 25 cents; Connect pays the 0.25% and the $2 itself.
- Tax on the fee: a name does not change what a fee is. Both parts are Connect's charge to
  the host for a service. Whether the processing part is Connect's income or a cost passed
  on is for the accountant.

**How others do it.** Cameo's [talent terms](https://legal.cameo.com/termsofservice) pay
talent a share and say Cameo itself covers the fees of its payment provider. The fee pages
of Etsy, Patreon and Substack could not be opened, so how they name such a fee is not
checked.

**Changes to the agreements.**

- Host Agreement, 6.2. Replace: "6.2 **Our fee on calls, memberships and contributions.**
  From each payment a customer makes for your call, membership month or project, we keep:"

  > 6.2 **Our fee on calls, memberships and contributions.** From each payment a customer
  > makes for your call, membership month or project, we keep one fee. It has two parts, and
  > the Service names them by what they are for. The **fee for hosting** is our charge for
  > your use of the Service as a host: 2% of the amount charged. The **payment processing
  > fee** is our charge for what the card payment costs, set at the standard price of
  > Stripe, the card payment company: 2.9% of the amount charged, and the fixed amount and
  > the 1.5% named below. Both parts are our fee. We pay Stripe ourselves: if Stripe's bill
  > to us for a payment is more or less than the payment processing fee, the difference is
  > ours, and you pay exactly the rates written here. Together, we keep:

- Host Agreement, 21.3. Replace: "The fee has two parts. Connect's part is 2% of the amount
  charged. Stripe's part is Stripe's price in your country, and it includes Stripe's 2% for
  turning US dollars into your money. Today Stripe's part is:"

  > The fee has two parts, as in section 6.2. The fee for hosting is 2% of the amount
  > charged. The payment processing fee is set at Stripe's price in your country, and it
  > includes Stripe's 2% for turning US dollars into your money. Today the payment
  > processing fee is:

- Host Agreement, 21.3. Replace: "If Stripe's own bill to us for a payment is a little more
  or less than Stripe's part as written here, the difference is ours, not yours."

  > If Stripe's own bill to us for a payment is a little more or less than the payment
  > processing fee as written here, the difference is ours, not yours.

- Host Agreement, 6.4. Add after: "Each time you collect your earnings we keep 25 cents,
  which covers what sending the money costs."

  > It is set at the fixed amount Stripe charges us for sending money. If Stripe changes its
  > price, the charge changes only as section 6.7 says.

**Risk that stays.** Small. Where a payment costs Stripe less than the stated rate (a home
card in one of the six countries, for example), Connect keeps a few cents under a name that
carries Stripe's name. The agreement now says so; the screens do not.

**For the founder.** Ask the accountant whether the payment processing fee is booked as
Connect's income or as a cost passed on, and whether tax on the fee (HA 16.3) follows.

## Sources read

Law and regulators

- Directive 2011/83/EU, consolidated, Article 6a: https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02011L0083-20220528
- Commission guidance on Directive 2011/83/EU (2021), sections 3.4.2 to 3.4.5: https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:52021XC1229(04)
- Directive 2005/29/EC, consolidated, Article 7(4): https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02005L0029-20220528
- Regulation (EU) 2022/2065 (Digital Services Act), Articles 19, 29, 30: https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32022R2065
- Directive (EU) 2024/2831 on platform work, Articles 1, 2, 5, 10, 11, 29, recital 20: https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32024L2831
- Human Rights Watch, 30 November 2026, on which states had transposed it: https://www.hrw.org/news/2026/11/30/eu-act-now-on-gig-worker-protections
- UK Digital Markets, Competition and Consumers Act 2024, section 230: https://www.legislation.gov.uk/ukpga/2024/13/section/230
- UK CMA guidance CMA207 (updated 18 November 2025): https://www.gov.uk/government/publications/unfair-commercial-practices-cma207/unfair-commercial-practices
- Uber BV v Aslam [2021] UKSC 5: https://caselaw.nationalarchives.gov.uk/uksc/2021/5 and https://www.supremecourt.uk/cases/uksc-2019-0029
- UK minimum wage rates: https://www.gov.uk/national-minimum-wage-rates
- US Department of Labor, news release of 19 November 2026: https://www.dol.gov/index.php/newsroom/releases/whd/whd20261119
- California labour office, independent contractor page (June 2026): https://www.dir.ca.gov/dlse/faq_independentcontractor.htm
- California labour office, minimum wage: https://www.dir.ca.gov/dlse/faq_minimumwage.htm
- California Attorney General, SB 478: https://oag.ca.gov/hiddenfees
- 29 CFR 785.17: https://www.law.cornell.edu/cfr/text/29/785.17
- 16 CFR 437.1: https://www.law.cornell.edu/cfr/text/16/437.1
- FTC, Policy Statement on Enforcement Related to Gig Work (15 September 2022), pages 1 to 8: https://www.ftc.gov/legal-library/browse/policy-statement-enforcement-related-gig-work
- FTC, press release of 13 January 2025 on earnings claims: https://www.ftc.gov/news-events/news/press-releases/2025/01/ftc-proposes-rule-changes-new-rule-deter-deceptive-earnings-claims-multilevel-marketers-money-making
- FTC, Rule on Unfair or Deceptive Fees, questions and answers (May 2025): https://www.ftc.gov/business-guidance/resources/rule-unfair-or-deceptive-fees-frequently-asked-questions
- Australian Competition and Consumer Commission, Contracts: https://www.accc.gov.au/business/selling-products-and-services/contracts

Companies

- Stripe, merchant of record: https://docs.stripe.com/connect/merchant-of-record
- Stripe, statement descriptors for connected accounts: https://docs.stripe.com/connect/statement-descriptors.md?accounts-namespace=v1
- Stripe, Connect account balances: https://docs.stripe.com/connect/account-balances
- Stripe, Connect pricing: https://stripe.com/connect/pricing
- Stripe, Japan's commerce disclosure page: https://support.stripe.com/questions/how-to-create-and-display-a-commerce-disclosure-page
- Airbnb, Terms of Service and Payments Terms (5 February 2026): https://www.airbnb.com/help/article/2908 and https://www.airbnb.com/help/article/2909
- DoorDash, Independent Contractor Agreement (16 November 2026): https://help.doordash.com/legal/document?type=dx-ica&region=US&locale=en-US
- Fiverr, Terms of Service (December 2026): https://www.fiverr.com/legal-portal/legal-terms/terms-of-service
- Cameo, Terms of Service and Talent Terms (7 May 2025): https://legal.cameo.com/termsofservice
- Etsy, help page on EU law for sellers: https://help.etsy.com/hc/articles/5703129136407

Tried and not readable (so not relied on): California's statute pages (leginfo), bailii.org,
the Australian Taxation Office, OnlyFans, Patreon, Substack, Upwork, Etsy's fee policy, the
FTC's ".com Disclosures" guide, Geneva's minimum-wage page.
