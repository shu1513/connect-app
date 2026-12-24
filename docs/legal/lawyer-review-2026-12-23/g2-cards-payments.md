# Group 2: cards, charges, refunds, memberships and tips

Written on 23 December 2026 by Claude (Fable 5.2), acting as the lawyer at the founder's
request. Not a licensed lawyer's advice. Every law, case and company page named here was opened
and read on 23 December 2026 unless the line says "not checked". The sections are those of
`docs/for-the-lawyer.md`. "PT" is the Payment Terms (newest draft: 20 December 2026), "HA" the
Host Agreement (21 December 2026), "ToS" the Terms of Service (17 December 2026).

**The five things that matter most in this group**

1. **One screen says something untrue and then charges.** A person who is a host and has also
   booked a call with the same person reads "cancelled at no charge" when she blocks, and is
   then charged (section 88). The Payment Terms themselves say that what the page shows is what
   applies. Fix the sentence, or do not charge.
2. **In the United Kingdom and Europe, keeping a card "for your next calls" with no tick box is
   the weak point** (section 76). The European data-protection board says that needs consent,
   in practice an unticked box. In the United States no tick box is needed.
3. **A member's price rise by his own "Yes, accept" is sound**, but California and New York
   ask for a notice with the way to cancel at least 7 days (New York: 5 business days) before
   the higher amount starts. An acceptance in the last week of a month cannot meet that
   (section 83).
4. **A refund that cannot be paid may never simply be closed** when the person cannot be
   found. It becomes unclaimed property and in the end goes to a state (sections 80 and 81).
   "Nothing is owed" is only for money that really is not owed.
5. **Taking the payment fee out of the tip does settle the rule against an added card
   charge.** What is left is honesty: "keeps nothing" must be true each time, and it is not
   for hosts in the six countries (section 70).

---

## 48. A call now is paid for after the call, with nothing reserved beforehand

**The question.** Do the agreements carry a call that is charged afterwards, for an amount
nobody knows beforehand, where the host loses the money if the card fails, the customer is
stopped from booking until he pays, and prepaid cards are refused?

**The answer.** Yes, with five small changes. The structure holds and even gets stronger: a
seller who carries the risk that her buyer does not pay is the ordinary case, and Connect
stays only her agent for taking payment. The changes: take out the two leftover lines about a
paid instant call with a chosen length (no such call can be made any more); say what the most
a call can cost is; say to whom the unpaid money is owed; put the stop on new calls into the
list of steps the Service takes by itself; and tell the host that she may not chase the
customer herself. The Host Agreement already carries every point that left her screen (when
the bank is asked, which card is known, how many payments a call has, the stop on the
customer): sections 6.2 and 8.7. A host accepts every new Host Agreement with a tick before
she can go on, so no extra step is needed before her first such call; "you accept it each time
you switch it on" is a second safeguard and should stay.

**The law.**

- *Charging a saved card later, amount not known.* Stripe's rule for charging a customer who
  is not on the page: the terms must hold the customer's agreement to payments started by the
  business, "the anticipated timing and frequency of payments", and how the amount is worked
  out, and the business must keep a record of the agreement
  (https://docs.stripe.com/payments/save-and-reuse, "Compliance"). Stripe's page on European
  authentication asks for the same three things for a charge the business starts
  (https://docs.stripe.com/strong-customer-authentication, "Collect permission to reuse
  cards"). PT 1.6, 2.2, 4a.4 and 4a.5 hold all three. Visa's and Mastercard's own rule text
  was not checked (their files could not be read); a payment company's summary of them asks
  for express consent, terms that say how the card will be used, and a receipt after each
  payment (https://www.checkout.com/docs/business-operations/ensure-regulatory-compliance/requirements-for-unscheduled-payments).
  PT 4.5 gives the receipt. Fairly sure.
- *Europe: a hold for an amount not known.* The Payment Services Directive, Article 75(1): the
  customer's bank may block money for a card payment of unknown amount "only if the payer has
  given consent to the exact amount of the funds to be blocked". Article 76(1): the customer
  can get a refund from his own bank where the permission named no exact amount and the charge
  was more than he "could reasonably have expected"
  (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32015L2366). Both bind banks
  in Europe, not Connect, but they are the reason to name the price of each held part and the
  most a call can cost. Stripe says the duty to authenticate applies where the business is in
  the European Economic Area or charges for connected accounts there; Connect's account is in
  the United States, so the duty does not reach it, though a bank may still ask (PT 2.3 says
  what happens then). The new European payment law (PSD3 and the Payment Services Regulation)
  was approved by the European Parliament on 15 December 2026, is not yet published, and will
  apply about 21 months after it is; it brings "clearer rules on blocking funds"
  (https://www.stibbe.com/publications-and-insights/what-changes-now-that-the-european-parliament-has-adopted-psd3-and-the,
  dated 15 December 2026). Read it again before it applies.
- *No upper price.* No United States law found asks for a ceiling. The call has one in fact:
  6 hours. Saying it costs nothing and answers Article 76.
- *The host carries the loss.* Between businesses this is a risk the contract may place where
  it likes, if it is said plainly; HA 8.7 says it in bold. Airbnb's payment terms do the same:
  its duty to pay a host depends on the guest's money having arrived
  (https://www.airbnb.com/help/article/2909, updated 5 February 2026). Australia protects
  small businesses against unfair terms in standard contracts: not checked.
- *The stop on new calls.* A seller may refuse new sales to a buyer who owes. Where a step is
  taken with no person, European and United Kingdom law ask for a way to reach a person and
  object; PT 4a.7 gives one, and the review of 3 December (its section 26) found that enough.
- *Refusing prepaid cards.* In Europe a business may refuse a whole kind of card (prepaid,
  debit or credit) but must say so clearly on its website before the purchase (Regulation (EU)
  2015/751, Article 10(1), (2) and (4),
  https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32015R0751). PT 4a.3 and the
  points on the page say it. In the United States the card companies' "honour all cards" rule
  may stand against refusing prepaid cards for one product: not checked at the rule itself.
  Stripe's own manual gives "block payments made with prepaid cards" as an ordinary use of its
  rules (https://docs.stripe.com/radar/rules/reference). Ask Stripe.
- *The card's mark across accounts* is a privacy question; the privacy group answers it.

**How others do it.** Uber's terms let it charge any saved card for the final amount and say
the rider is responsible for charges "whether or not" he knew the amount beforehand
(https://www.uber.com/legal/en/document/?name=general-terms-of-use&country=united-states&lang=en,
4 November 2026). DoorDash may place a hold for more than the checkout amount and charge the
final price later
(https://help.doordash.com/legal/document?type=cx-terms-and-conditions&region=US&locale=en-US,
16 October 2026). Airbnb pays hosts only what it has received (above).

**Changes to the agreements.**

- PT 3.2. Delete: `- **An instant call with a length you chose** (a host who is "available now"): the price is held as soon as the host accepts.`
- PT 4.2. Replace: `4.2 **An instant call with a length you chose.** You are charged for the time you and the host were both connected, and never more than the price of the time you booked. Time when only one of you was there is not charged. A call now with no fixed length is charged as section 4a says.`
  New text: `4.2 **A call now.** A paid call now has no fixed length. It is charged as section 4a says: for the time you and the host were both connected. Time when only one of you was there is not charged.`
- PT 4a.4. Add after: `An example, at US $20 for each 15 minutes: 40 minutes together cost US $53.33.`
  New text: `The most one such call can cost is the host's price for 6 hours, which is 24 times the price for 15 minutes. The page shows you the price for 15 minutes and by the minute before you ask.`
- PT 4a.6. Add after: `You can pay it there, with the same card or with another one.`
  New text: `The amount is owed to the host, and Connect collects it for the host. You pay it on Connect only.`
- ToS 9.3a. Add after: `- decides some refund requests about a bad connection (Payment Terms, section 9.3).`
  New text: `- stops an account from asking for or booking new calls while it owes for a call now, and refuses some cards for a call now (Payment Terms, sections 4a.3 and 4a.7).`
  (The line before it then ends with a semicolon.)
- HA 8.7. Add after: `We do not promise that a customer will pay, and we are not obliged to collect the amount in any other way.`
  New text: `The unpaid amount is the customer's debt to you, not ours. You may not ask the customer for it yourself or take it outside Connect (sections 5.3 and 9.1).`

**Risk that stays.** A customer in Europe can ask his own bank for the money back for eight
weeks if the amount surprised him, and any customer can dispute a charge; the open amount
makes "I did not agree to this much" easier to say. The host's loss is real and no wording
removes it. If the card companies' rule forbids refusing prepaid cards, the choice is between
that rule and unpaid calls.

**For the founder.** Ask Stripe in writing whether it accepts (a) a call paid in several
holds after it began, and (b) refusing prepaid cards for a call now only.

## 70. A tip's payment fee comes out of the tip

**The question.** Does taking the fee out of the tip settle the rules against an added card
charge, and is it safe that the host no longer gets the whole tip?

**The answer.** Yes to both. Nothing is added to what the customer pays, so there is no added
charge to forbid. The laws that give a worker the whole tip bind employers, and hosts are
self-employed. What matters now is that the customer is told the truth about where his tip
goes. "Connect keeps nothing" is true for most hosts. It is not true for a host in the six
countries when the customer's card is from her own country, and the Payment Terms should say
so in plain words, as the Host Agreement already does for calls. Showing what the host
receives on the page before the card step, and not in the box, is enough: he sees it before
he pays. Tips from before 11 December were test data; nothing is owed about them.

**The law.**

- *Added card charge.* United Kingdom: a business must not charge "a payer" any fee for
  paying by card (Consumer Rights (Payment Surcharges) Regulations 2012, regulation 6A,
  https://www.legislation.gov.uk/uksi/2012/3110/regulation/6A). Here the payer pays exactly
  the amount he chose. The same reasoning holds for the card companies' rules, which are about
  a fee added for the cardholder: Visa's own page speaks of "merchant credit surcharging"
  (https://www.visa.com/en-us/support/business/regulation-fees); its detailed questions and
  answers could not be read, so the rule text is not checked. Sure for the United Kingdom,
  fairly sure for the card rules.
- *The first price must be the whole price* (United Kingdom, Digital Markets, Competition and
  Consumers Act 2024, section 230, in force since 6 April 2025,
  https://www.legislation.gov.uk/ukpga/2024/13/section/230). The tip he picks is the whole
  price. Met.
- *Tip laws.* United States federal law: "An employer may not keep tips received by its
  employees" (29 U.S.C. § 203(m)(2)(B), https://www.law.cornell.edu/uscode/text/29/203); the
  Labor Department lets even an employer take the card company's percentage out of a card tip
  (https://www.dol.gov/agencies/whd/fact-sheets/15-tipped-employees-flsa). California forbids
  that deduction, but for an "employer or agent" and an employee (Labor Code § 351,
  https://california.public.law/codes/labor_code_section_351). One law does reach a platform:
  California's Proposition 22 makes a rideshare or delivery company pay a driver's card tip
  "without any deductions for any credit card payment processing fees"
  (Business and Professions Code § 7453(c),
  https://california.public.law/codes/business_and_professions_code_section_7453). It covers
  app-based drivers only, not Connect. The United Kingdom's tips law "does not apply to
  self-employed people" (statutory code, paragraph 16,
  https://www.gov.uk/government/publications/distributing-tips-fairly-statutory-code-of-practice/code-of-practice-on-fair-and-transparent-distribution-of-tips-html-version;
  that page says a revised code applies from 1 January 2027, not read). Fairly sure.
- *Honesty about tips.* Amazon paid US $61.7 million for telling customers and drivers that
  drivers got "100% of the tips" when they did not
  (https://www.ftc.gov/news-events/news/press-releases/2021/02/amazon-pay-617-million-settle-ftc-charges-it-withheld-some-customer-tips-amazon-flex-drivers,
  2 February 2021). DoorDash paid US $16.75 million in New York in February 2025 over tips
  used to cover pay it had promised (reported by the Attorney General's office; her page was
  found by search and not opened). This is where the real risk lies.

**How others do it.** Uber: tipping is voluntary and the rider is "under no obligation".
Cameo: a tip is optional, at least US $5 and "not refundable", and is split with the talent
under its talent terms (https://legal.cameo.com/termsofservice). Neither adds a card fee on
top.

**Changes to the agreements.**

- PT 11.5. Add after: `For a host whose payments are made in the host's own name, the fee is Stripe's price in the host's country for a card from another country, whatever card you use.`
  New text: `Where your card costs less than that, Connect keeps the difference; where a card payment costs more than the fee, Connect bears the difference.`
- HA 6.3. Add after: `Apart from that fee we keep nothing of a tip.`
  New text: `A tip is the customer's payment to you, taken by us as your payment agent (section 5.1). It is not a wage, and the payment fee is the cost of the card payment, not a share of your tip.`
- HA 21.4. Add after: `whatever card the customer uses, in place of the 2.9% plus 30 cents.`
  New text: `Where the customer's card costs less than that, the difference is ours, as section 21.3 says for other payments.`

**Risk that stays.** A state could extend its tip law to marketplaces, as California did for
drivers. And if a host were ever held to be Connect's employee or worker, taking the fee out
of her tip would be unlawful in California and the United Kingdom.

**For the founder.** If Connect ever pays Stripe less than 2.9% plus 30 cents for a card, the
tip fee must fall with it, or the screens must stop saying "keeps nothing".

## 71. The tip box suggests percentages of the call's price

**The question.** Should the Payment Terms name the largest tip, and is suggesting
percentages, with the middle one chosen when the box opens, a problem?

**The answer.** Name the largest tip. Suggesting percentages is lawful everywhere checked. A
choice already made when the box opens is lawful in the United States; in the United Kingdom
and Europe it is a small risk that the two further presses (the next page, then the card
step) keep small. Opening the box with nothing chosen would remove it. No law requires that,
so it is the founder's choice, not a duty.

**The law.** European and United Kingdom law forbid taking an extra payment by a "default
option" the customer must reject, "such as a pre-ticked box" (Directive 2011/83/EU, Article
22, https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02011L0083-20220528;
Consumer Contracts Regulations 2013, regulation 40,
https://www.legislation.gov.uk/uksi/2013/3134/regulation/40). Those rules are about an extra
added to a purchase. A tip here is its own later payment: doing nothing gives nothing, and
nothing is paid without two more presses. Fairly sure it is outside them. The general rules
against pressing a customer were not read again for this point. HA 4.6 already forbids a host
to press for tips.

**Changes to the agreements.**

- PT 11.5. Replace: `After a call you can give the host a tip, from US $2.`
  New text: `After a call you can give the host a tip, from US $2 to US $500. The page may suggest amounts, some of them worked out from the price of your call; a suggestion is only that, and you can type another amount or give nothing. Nothing is paid until you confirm on the page that shows the amount and what the host receives, and a tip of US $100 or more is confirmed once more before that.`

**For the founder.** Whether the box opens with nothing chosen.

## 75. "Reserve", a shorter tick box, and a host's accounts without "account confirmed"

**The question.** Is a button "Reserve" over what is a request misleading, and do the shorter
texts still do their legal work?

**The answer.** The documents already cover this; no change. "Reserve" opens a box and sends
nothing, and the very next thing the customer reads is that he is asking and the host has to
accept; ToS 5.5 says so too. Taken as a whole that is not misleading. It is not the safest
word: in everyday use "reserve" means the time is yours, so the button promises a little more
than it gives (how other booking sites label the two cases was not checked). The shorter sentence "I
ask for the call as booked and know that the right ends once the call has taken place" still
holds both things the 14-day rule asks for, a request and an acknowledgement; what weakens it
is the missing tick, which is section 76. Costs that are one press away (what is charged after
the call, what "End call now" costs) may stand there, with the one exception the review of
3 December named in its section 40, which stands. Saying the money points once, before the
request, is enough; the email on acceptance repeats the hold. A new version that changes ToS
4.5 and 5.5 is accepted like every version, which is the stronger way and should stay. The
questions on "account confirmed" and on who reads the note belong to other groups.

**The law.** Whether a practice misleads is judged from everything the average customer is
shown before he decides, not from one word; the directive on unfair commercial practices and
the United Kingdom act named in the lawyer file were not read again for this. The 14-day
texts: see section 76.

**Changes to the agreements.** None: the documents already cover this (ToS 5.5; PT 3.1, 3.2
and 6.1).

**Risk that stays.** A regulator in Europe or the United Kingdom could still call "Reserve"
misleading for a request. The cure would be the word "Request" on the button.

## 76. Saved cards, with no tick box

**The question.** Is pressing "Request to book" under a short line enough to keep a card and
charge it later, with the permission folded under "Card terms"?

**The answer.** In the United States, yes. No law there asks for a tick box. What is asked
for is clear words, an act that shows agreement, and a record, and Connect has three layers:
the Payment Terms accepted at sign-up (1.6 and 2.2), the line in view ("Your card is saved for
your next calls." and the amount), and the recorded press. The folded sentence would be
stronger in view, but no rule found requires it. A box that starts ticked would add nothing
anywhere, so "no box" is the better of the founder's two ideas.

In the United Kingdom and Europe two points are weak, and both need the app, not the
documents:

- *Keeping the card after the call.* Keeping it until the call is charged is part of the
  booking. Keeping it "for your next calls" is a convenience, and the European data-protection
  board says that needs the customer's consent, in practice a box that is not ticked
  beforehand.
- *The 14-day sentence.* The European Commission says an "express request" means "a positive
  action by the consumer, such as ticking a box", and that "a clause in the general terms and
  conditions" is not enough. A sentence folded under "Card terms" is close to that. The first
  line of defence is unchanged and good: a call booked for a set time is a leisure service
  with a fixed date, which the 14-day rule leaves out, and the Commission ties that exception
  to "the setting aside of capacity", which is exactly what a host does.

The other questions: a card may be kept until it is removed, expires or the account closes.
Keep Stripe's own line switched on, and make the business name at Stripe read like the name
customers know. No email is needed when a card is saved. If a stranger gets into an account,
ToS 3.2 makes the account holder answer for it towards Connect, but the bank will give a
cardholder his money back for a charge he did not make, and that loss falls on the host and
Connect (HA 9). The record of a removed card may be kept as proof for as long as a claim
about its charges could be brought; the privacy group sets the period.

**The law.**

- Stripe: terms must say how the card is saved and used and "allow customers to opt in"; it
  gives a checkbox "for example", and asks for a record
  (https://docs.stripe.com/payments/save-and-reuse). A press under clear words fits.
- United States law on repeated charges to a debit card (Regulation E) is about transfers
  "authorized in advance to recur at substantially regular intervals" (12 C.F.R. § 1005.2(k),
  https://www.law.cornell.edu/cfr/text/12/1005.2). A call a customer asks for himself is not
  one. Memberships are; they keep their tick box.
- European data-protection board, Recommendations 02/2021 (19 May 2021,
  https://www.edpb.europa.eu/our-work-tools/our-documents/recommendations/recommendations-022021-legal-basis-storage-credit-card_en).
  The board's own file could not be read as text; read in a law firm's summary, which gives
  consent as "the sole appropriate legal basis", a "consent checkbox in the payment process",
  and says the recommendation does not cover repeated payments
  (https://cms.law/en/hun/legal-updates/edpb-issues-recommendation-on-credit-card-data-storage-for-one-click-payments,
  June 2021). A recommendation, not a statute; regulators follow it. Fairly sure.
- The 14-day rule: Directive 2011/83/EU, Articles 8(8), 14(4)(a)(ii) and 16(a) and (l)
  (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02011L0083-20220528); the
  Commission's guidance of 29 December 2021, sections 5.6 and 5.11.6
  (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:52021XC1229(04)); United
  Kingdom, Consumer Contracts Regulations 2013, regulations 28(1)(h) and 36
  (https://www.legislation.gov.uk/uksi/2013/3134/regulation/36: the customer pays nothing for
  a service "not supplied in response to a request" of his). Sure of the texts; how a court
  would treat a one-to-one video call under the leisure exception is not settled.

**How others do it.** Airbnb: a card used at checkout is saved to the account for later, by
its terms and with no box. Uber: adding a card lets it charge any saved card for later
charges. DoorDash charges "the preferred payment method designated in your account". Links in
section 48. None of the three relies on a tick box in the United States.

**Changes to the agreements.**

- PT 2.2. Add after: `A card you type with a request for a paid call is saved in your account for your later calls. The page says so before you send the request, and pressing the button that sends it is your agreement.`
  New text: `We keep a record of the words you were shown, of the moment you pressed the button, and of the card.`

**Risk that stays.** In the United Kingdom and Europe: a privacy regulator may say the card
was kept without consent, and a customer whose call falls outside the leisure exception could
cancel within 14 days and owe nothing for a call that took place.

**What the app would need.** For customers in the United Kingdom, the European Economic Area
and Switzerland only (the card's country, which Stripe gives, can stand in for the
customer's): a box, not ticked beforehand, "Save this card for my next calls", or the card
deleted after the call as before (the board's recommendation above, and Article 6 of the
General Data Protection Regulation); and the 14-day sentence in view with a tick of its own
(Directive 2011/83/EU, Article 8(8); United Kingdom regulation 36).

## 80. A refund that can never reach the card is paid by hand

**The question.** When a bank sends a refund back, how fast must the money reach the person
another way, who must be told, and what happens if the person cannot be found?

**The answer.** The money stays owed. Write to the person at once, pay within 30 days of
their answer (14 days for a cancellation under the European or United Kingdom 14-day rule),
by any way they choose at no cost to them. If they cannot be found the money is never
Connect's: it is unclaimed property, to be reported and in the end paid to a state. Keeping
the person's details while money is owed to them is right. The founders writing by hand is
enough; the law asks that the person be told, not that software does it. Where the host
decided the refund, the money comes out of her share, and the Host Agreement should say so.

**The law.**

- United States, credit cards: a seller must send the credit to the card company within 7
  business days of agreeing to the refund (12 C.F.R. § 1026.12(e),
  https://www.law.cornell.edu/cfr/text/12/1026.12). The first try does that. No rule found
  says how fast a second way must follow; 30 days is the period the review of 3 December set.
- United Kingdom and Europe, a cancellation within 14 days: repay within 14 days, "using the
  same means of payment ... unless the consumer has expressly agreed otherwise", with no fee
  (Directive 2011/83/EU, Article 13(1); Consumer Contracts Regulations 2013, regulation
  34(6) to (8), https://www.legislation.gov.uk/uksi/2013/3134/regulation/34). The person's
  own answer naming another way is that express agreement.
- Unclaimed property. California: money "held or owing in the ordinary course of the holder's
  business" that is unclaimed "for more than three years" goes to the state; for US $50 or
  more the holder must write to the owner 6 to 12 months before reporting it (Code of Civil
  Procedure § 1520, https://california.public.law/codes/code_of_civil_procedure_section_1520).
  New York's Comptroller treats refund credits the same way after three years (seen in a
  search summary only; not opened). Other states, and which state's law applies to a person
  abroad: not checked; the review of 3 December (section 2) gives the rule.

**How others do it.** Airbnb's payment terms let it give "credit" in place of money in some
cases and correct errors on the original payment method; they do not say what happens when a
refund bounces. Nothing better was found, so this wording is our own.

**Changes to the agreements.**

- PT 9.6. Replace: `9.6 **How refunds are paid.** A refund goes back to the card that paid. Your bank decides how quickly it shows, usually within 5 to 10 business days.`
  New text: `9.6 **How refunds are paid.** A refund goes back to the card that paid. Your bank decides how quickly it shows, usually within 5 to 10 business days. This section applies to every amount these terms say is paid back to you, including a tip, a contribution and unused membership time.`

  `**If the money cannot reach your card.** If your bank sends a refund back to us (for example because the card was closed), we stop trying that card, and a person at Connect writes to the email address of your account to ask how you want to be paid. You agree that we then pay you in another way that you choose from those we offer, at no cost to you, and that we may first ask you to show that you are the person who paid. Until you answer, the money stays owed to you. We pay no interest on it. If we cannot reach you, we deal with the money as the law on unclaimed property requires, which can mean paying it to a public authority after the time that law sets. While money is owed to you in this way we keep what we need to pay you, also after you delete your account.`

  `We close such an amount without paying it only where you have told us in writing that you have received it or do not want it, or where it turns out that it was not owed. Your account then says so, and you can write to [SUPPORT EMAIL] if that is wrong.`
- PT 12.5. Add after: `We pay back what is owed to the card you paid with, within 14 days of your telling us, at no cost to you.`
  New text: `If the money cannot reach that card, section 9.6 applies, and we pay it in the way you then choose.`
- HA 8.5. Add after: `If you had already collected your share, you owe it back to us (section 9).`
  New text: `A refund that cannot reach the customer's card is a refund all the same: whether we pay the customer in another way or hold the money for the customer as the law requires, it comes out of your share and our fee, and what you had collected of it you owe back. If such an amount is later closed because the customer gave it up or it was not owed, it is not taken from your share, or is put back.`

**Risk that stays.** Unclaimed-property law cannot be contracted away, and it means yearly
reports to states once such money is old enough.

**For the founder.** Keep a list of every such amount with the person's last known address and
the date it became payable; with the accountant, report those older than the state's period.
Pay by a way that leaves a record (a bank transfer or a refund to another card), never cash.

## 81. The founder closes a member's refund that could not reach the card

**The question.** What proof must be kept of a payment by hand, when may "Nothing is owed" be
used, and may the host's share still be taken back?

**The answer.**

- *Proof.* For each payment by hand: the date, the amount, the way, the reference, to whom,
  and the member's own message naming the way. Keep it as long as the payment record itself.
  A free note is enough if it holds these.
- *The email.* Enough in law. It is better proof if it names the day and the way.
- *"Nothing is owed"* is right in three cases only: the member has written that they got the
  money another way (for example from their bank after a dispute); the member has written
  that they do not want it; or the amount was a mistake and never owed. It is never right
  because the member cannot be found: that money is unclaimed property (section 80). With
  that limit, the sentence on the member's page with "If that is wrong, write to ..." is
  enough, and no email is owed.
- *The host's share.* It may be taken back where the member really got the money (from
  Connect by hand, or from the bank), or where Connect holds it for the member or a state. It
  must stay with the host where the member gave the money up or it was never owed. Today the
  app takes it back after every "Nothing is owed" and tells the host that Connect gave the
  money back; in those two cases that is wrong and must be put right by hand.
- *A bank dispute.* Tell the bank of a payment by hand, with the proof. Stripe's manual lists
  as evidence a document showing "whether you already issued the refund"
  (https://docs.stripe.com/disputes/categories). If the member ends up paid twice, they owe
  the second amount back; the Payment Terms should say so.

**The law.** Unclaimed property: section 80. Keeping what belongs to another without a reason
is something a court makes a business give back, whatever its terms say; that is why "Nothing
is owed" must be true. No statute read sets what proof of a refund by hand must look like.

**Changes to the agreements.**

- PT, a new section 9.6a. Add after section 9.6 (as replaced in section 80 above):
  `9.6a **If you are paid twice.** If you receive the same money twice (for example from us in another way, and again from your bank after a dispute), you owe the second amount back and agree to return it within 14 days of our asking. We may tell your bank, with proof, of a payment we made to you in another way, and we may take what you owe out of any later amount we owe you.`
- The limit on closing an amount, and the host's share: the changes to PT 9.6 and HA 8.5 in
  section 80 carry both.

**Risk that stays.** Getting a second payment back from a member who will not return it means
a claim for a small sum; in practice it is often lost.

**For the founder.** Use "Nothing is owed" only in the three cases above, and paste the
member's own message into the note. After it, where the member gave the money up or it was
never owed, put the host's share back by hand. In a note for "I paid it by hand", write the
day, the way and the reference.

## 83. A host offers one member more time, so the monthly amount rises

**The question.** Is the member's press on "Yes, accept" enough for the higher monthly
charge, does it start a new 14-day right, and must he be reminded again?

**The answer.** The press is enough. He reads the new amount, that it is monthly, the first
day and which card, and he says yes himself; that is a new agreement to the new amount, with
no need to tick the joining sentences again or give the card again. It is stricter than what
large companies do. Two things need care. First, California and New York each ask for a
notice of a price rise that says how to cancel, in a form he can keep, at least 7 days
(California) or 5 business days (New York) and at most 30 days before the rise takes effect.
The email on acceptance is that notice if it says how to cancel and goes out in time; an
acceptance in the last days of his month comes too late. Second, in the United Kingdom and
Europe the added time is arguably a new purchase at a distance with its own 14 days; the
Payment Terms should keep "no new period" as the rule and give way only where the law gives
the right. Both documents need the sentence the lawyer file asks for.

**The law.**

- California: no charge on a renewing plan without "express affirmative consent" to its
  terms; proof of that consent kept three years, or one year after the contract ends if that
  is longer; for a "fee change" a clear notice "no less than 7 days and no more than 30 days
  before the fee change takes effect", with how to cancel (Business and Professions Code
  § 17602(a), (g) and (j), for contracts made or changed from 1 July 2025,
  https://california.public.law/codes/business_and_professions_code_section_17602, checked by
  that site on 14 December 2026; the legislature's own site refused automated reading). The
  text has no exception for a rise the member asked for. Fairly sure it applies.
- New York: notice of material changes "including any price increases", five business days to
  thirty days before (General Business Law § 527-a, as revised 7 November 2025,
  https://www.nysenate.gov/legislation/laws/GBS/527-A).
- Federal: the Trade Commission's "click to cancel" rule was struck down in July 2025. The
  Commission began again with a first notice on 11 March 2026 (comments closed 13 April 2026);
  no proposed rule was found by 23 December 2026. Meanwhile it enforces the older law on
  online renewals and the general ban on deception
  (https://www.cov.com/en/news-and-insights/insights/2026/03/ftc-launches-new-rulemaking-on-the-negative-option-rule).
  The older law itself (15 U.S.C. § 8403) was not read again; the review of 3 December covers it.
- Debit cards: a repeated transfer needs a "writing signed or similarly authenticated", with a
  copy to the customer; and when a transfer "will vary in amount" from the one before under
  the same permission, a written notice of amount and date at least 10 days before (12 C.F.R.
  § 1005.10(b) and (d), https://www.law.cornell.edu/cfr/text/12/1005.10; the official comment
  says the permission must "evidence the consumer's identity and assent" and be in "clear and
  readily understandable" terms). His own "Yes, accept" for the new amount, with the email as
  his copy, is best read as a new permission, so the 10-day notice of a varying amount does
  not arise. That reading is ours; fairly sure, not certain.
- United Kingdom: the new rules for subscription contracts are still marked as not in force
  on the government's legislation site (as it stood on 23 December 2026,
  https://www.legislation.gov.uk/ukpga/2024/13/part/4/chapter/2); law firms expect them in
  2027. Read them when they start.
- A price rise in a running consumer contract is fair in the United Kingdom and Europe where
  the customer may cancel (Consumer Rights Act 2015, Schedule 2, paragraph 15,
  https://www.legislation.gov.uk/ukpga/2015/15/schedule/2; Directive 93/13/EEC, Annex, point
  1(l), https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:31993L0013). Here it
  needs his own yes, and he can cancel at any time. Sure.

**How others do it.** Patreon: a membership charge "may increase with notice to you"
(https://www.patreon.com/policy/legal, 27 May 2026). DoorDash tells the subscriber, gives a
chance to cancel, and treats going on as acceptance. Connect asks for an express yes, which is
the strongest of the three.

**Changes to the agreements.**

- PT 10.8. Add after: `The host cannot raise your price while you stay a member.`
  New text: `The host may offer you more time each month at your same price for each 15 minutes. It takes effect only if you accept it on the Service. Before you accept, the page shows you the new time, the new monthly amount and the day of the first larger payment, and that it is charged to the card kept for the membership; we email you a copy. From your next month you then pay the larger amount every month until you cancel (section 10.4). Nothing is charged on the day you accept, and the month you have paid for does not change. If you say no or do not answer, nothing changes.`
- PT 12.3. Add after: `Each later month is not a new contract and has no new 14-day period; you can stop renewal at any time (section 10.4).`
  New text: `Accepting more time changes your membership from your next month; it does not start a new 14-day period, unless the law of your country gives you one for the added time. Then you can use it by writing to [SUPPORT EMAIL] within 14 days of accepting: your membership goes back to the time and amount you had, and you pay for added time you have used.`
- HA 10.5. Add after: `You cannot change a member's price or time during a month they have paid for.`
  New text: `You may offer one member more time each month at that member's price for each 15 minutes. It applies only if the member accepts, and only from the member's next month. Section 10.2 applies to the larger time too.`

**Risk that stays.** Until the app handles a late acceptance (below), a member in California
or New York who accepts in the last week of his month is charged the higher amount on shorter
notice than those laws ask. What softens it: the amount is only held for up to 72 hours, and
he can cancel at no charge until it is taken.

**What the app would need.** (1) The email on acceptance says how to cancel (California
§ 17602(g); New York § 527-a). (2) An acceptance fewer than 7 days before the next month
begins takes effect one month later (the same two laws). (3) The record of each acceptance
(what he was shown, when he pressed) is kept at least three years (California § 17602(a)(6)).

## 84. A host offers a member less time

**The question.** Is "accept less, or be paused when your month ends" fair when the host may
do it at any time and for any reason, and what must the documents say?

**The answer.** It is fair, and no minimum time to answer is needed in law. A host may end a
membership altogether (PT 10.10); offering less, with a pause as the fallback, is the smaller
step. The member loses nothing he paid for: his month runs to its end, nothing more is
charged, and he can resume by himself at his old price or a lower one. No limit on how often
is needed either: each offer needs his yes, and HA 4.6 already forbids pressure. But the
documents are behind the app on three points and must catch up: the offer for a reason other
than cut hours; the price a member gets when he resumes after a pause he did not cause; and
that the host is held to that price for as long as the pause lasts. Members must have accepted
the changed Payment Terms before a host uses the wider offer; with nothing in force yet, that
happens by itself with the first published version.

**The law.** Ending an open-ended consumer contract "without reasonable notice" may be unfair
(Consumer Rights Act 2015, Schedule 2, paragraph 8; Directive 93/13/EEC, Annex, point 1(g);
links in section 83). Here nothing paid for is taken away and the member can undo the result
himself, so even an offer on the last day costs him nothing. Fairly sure. In the United States
a month-to-month plan may be changed for the next month with notice and a way to cancel.

**Changes to the agreements.**

- PT 10.8. Replace: `If the host can no longer offer the time, they may offer you less time at the same price for each 15 minutes; you can accept or say no, and if you say no or do not answer, your membership is paused after your current month.`
  New text: `The host may also offer you less time, at the same price for each 15 minutes, because they can no longer offer the time or for a reason of their own, but never less than the time of their membership as offered that day. If you accept, your next month has the smaller time and costs less. If you say no or do not answer before your current month ends, your membership is paused when it ends: the month you paid for stays yours to its end, nothing more is charged, and you can resume as section 10.12 says.`
- PT 10.12. Replace: `10.12 **Pausing and resuming.** A membership you cancelled or that was paused for a failed payment can be resumed by you, under the host's offer at that time. One that the host ended needs a new invitation.`
  New text: `10.12 **Pausing and resuming.** A membership you cancelled, or that was paused for a failed payment, can be resumed by you under the host's offer at that time, the host's price included. A membership that was paused without your doing (you did not take an offer of less time, the host paused it or switched their membership off, the host's hours had no room for you, or we were not renewing memberships) can be resumed by you with the time of the host's membership of that day, at the price you had or the host's member price of that day if that is lower. One that the host ended needs a new invitation.`
- HA 10.6. Add after: `Months that have started are never touched.`
  New text: `You may also offer a member who has more than your membership's time less time, down to your membership's time, at any time and for your own reasons; if the member does not accept before their month ends, the membership is paused after it. Do not use offers of more or less time to press a member. A member whose membership was paused without their doing can resume it at the price they had, or at your member price of that day if that is lower, for as long as it stays paused: you are held to that price, also if you have raised yours since.`

**Risk that stays.** A host can be held to an old low price for a long time. She is told in
the agreement; her pages do not tell her at the moment she pauses a member or raises her
price.

## 88. A customer who blocks a host pays the late-cancellation charge

**The question.** May a block cost what a late cancellation costs, is one general sentence
before the block enough, and what about a person who blocks because they were frightened?

**The answer.** Yes, the rule stands. A block that cancels a call is the customer's own
cancellation, and the charge is the price of time the host kept for him (PT 1.5), agreed when
he booked. A general warning before the block is enough, because the rule and the hour were
shown at booking; naming the call and the amount would be stronger proof but no law asks for
it. Charging a person who blocks out of fear is where a court would look hardest, so the
Payment Terms should say, where the rule is, that "Report" blocks too and costs nothing, and
that a person at Connect looks at a charge when the host broke the rules. That turns a harsh
edge into a fair process and costs nothing. Two things the documents cannot cure:

- A person who is a host and has also booked a call with the same person reads "cancelled at
  no charge" when she blocks from her host pages, and is charged. That screen is untrue, and the Payment Terms' own first paragraph
  says "what that page shows you is what applies". She may not be charged until the sentence
  is right.
- A person who has not accepted the version of the Payment Terms that holds section 6.1a
  cannot be charged under it, and PT 15 promises that a change never applies to a call already
  asked for. Calls booked before the rule keep the old rule (a block is free). At launch
  everyone accepts the first published version before any real booking, so this only bites
  when the rule changes later.

**The law.**

- California: in a consumer contract for services a fixed sum for a breach is void unless
  fixing the real loss would be "impracticable or extremely difficult" (Civil Code § 1671(c)
  and (d), https://california.public.law/codes/civil_code_section_1671). PT 1.5 answers it:
  the charge is the price of the kept time, not damages. The same as for every late
  cancellation (review of 3 December, section 2). Fairly sure.
- United Kingdom and Europe: a term making a consumer who does not go on with the contract
  pay "a disproportionately high sum" may be unfair (Consumer Rights Act 2015, Schedule 2,
  paragraphs 5 and 6; Directive 93/13/EEC, Annex, point 1(e); links in section 83). The full
  price of an hour the host can no longer sell is the defensible case. It is weakest when the
  host's own conduct caused the block; hence the change below.

**Changes to the agreements.**

- PT 6.1a. Add after: `It is different when you report the host, or when the host blocks you: then you pay nothing for the calls you had booked by then (6.3).`
  New text: `If you want to block a host because of something the host did that breaks the Community Rules, use "Report": it blocks the host too, and costs you nothing. A report must be true (Terms of Service, section 9.1). If you blocked instead and were charged, write to [SUPPORT EMAIL] within 60 days of the charge and a person will look at it (section 9.5).`
- PT 9.5. Replace: `the call broke the Community Rules;`
  New text: `the call broke the Community Rules, or the host broke them towards you before a call that you then cancelled or that your block cancelled;`
- ToS 9.2. Add after: `You will then have no more calls with each other, and any requests, calls still to come, membership or monthly contribution between the two of you end.`
  New text: `**If you block a host you booked a call with, the call is cancelled as if you had cancelled it yourself, and a late cancellation is charged** (Payment Terms, section 6.1a). It is not charged when you report the host or when the host blocks you.`
- HA 8.1. Add after: `- a customer who cancels later pays the full booked price, and you are paid your share of it (not while your hosting is stopped: sections 17.2a and 17.2b);`
  New text: `- a customer who blocks you is treated as having cancelled at that moment. If you block a customer, or a customer reports you, the customer pays nothing for the calls booked by then and you are paid nothing for them;`

**Risk that stays.** A customer who blocked because of real harassment and was charged will
dispute the charge at his bank and may win; the promise to look at it is the answer.

**What the app would need.** (1) The box shown to a person who blocks from her host pages must
tell the truth about her own booking, or that call must not be charged (the ban on misleading
statements, and the Payment Terms' own first paragraph). (2) A block must stay free for a call
that was booked before the person accepted a version holding section 6.1a (PT 15; ToS 23.3).

## 94. A call now with no tick box, and its card is saved

**The question.** Is a press on "Call now", with the permission one press away, enough to
charge a card later for an amount nobody knows yet?

**The answer.** In the United States, yes, for the reasons in section 76, and one more: the
two things that fix the amount are in view, the price by the minute and "Your card is charged
after the call." The full rule is in the Payment Terms he accepted at sign-up (1.6, 2.2 and
4a), where "you choose no upper amount" stands in bold. The folded sentence in view would be
stronger, and this is the box where it would help most, but no rule found requires it. For
the 14-day rule this box stands better than the booked call's: pressing a button that says
"Call now" is itself a clear request that the service start at once. The Payment Terms
should say so. The bank's check of a saved card is named well enough (PT 2.2, 2.3 and 4a.2).
A prepaid card that is refused may be kept, since he was told it is saved and it can pay for
a booked call; one sentence should say so. One wording version for the website's press and
an old app's tick is not a legal problem, as long as the record also says which of the two it
was.

**The law.** As in sections 48 and 76. For the 14-day rule: if the customer "has not
expressly requested performance to begin" he pays nothing (Directive 2011/83/EU, Article
14(4)(a)(ii)). If he has, he pays for what he got even if he later cancels (United Kingdom
regulation 36(4)). So the press on "Call now" protects the charge even if the folded
acknowledgement were found too weak. Fairly sure.

**How others do it.** Uber and DoorDash charge a saved card for a final amount fixed after
the service, on their general terms and with no tick box (section 48).

**Changes to the agreements.**

- PT 4a.3. Add after: `To know such a card again we keep, with the record of the payment, a mark that Stripe gives a card number. It is not the card number.`
  New text: `A card that cannot be used for a call now is still saved in your account if you typed it with your request, and can be used for a call booked for a later time. You can remove it under "Your cards".`
- PT 12.2. Add after: `- by asking for a call that will take place within those 14 days, **you ask the host to begin the service within the cancellation period, and you accept that you lose the right to cancel once the call has fully taken place**;`
  New text: `- by pressing "Call now" you ask expressly for that call to begin at once, and you accept that you lose the right to cancel once it has taken place;`
- PT 2.2 (the record of the press): the change in section 76 covers this box too.

**Risk that stays.** As in sections 48 and 76: an open amount agreed by one press is easier
to dispute at a bank than a fixed one, and in the United Kingdom and Europe the card is kept
without a tick.

**What the app would need.** The same as section 76, for the same customers. Nothing more.

## 99. One payment for a call now, in place of one for each part

**The question.** Do the customer's words cover one charge for the whole call after it, and
is telling the host about the "known card" enough?

**The answer.** Only the known card is built; the one payment is a plan. The known card is
well covered: PT 4a.5 gives the whole rule and says nobody has a right to the longer first
part; HA 6.2 and 8.7 tell the host in plain words that she can lose up to an hour and a
quarter and cannot switch it off. Telling her is enough: this is a term between businesses,
said in bold, and her way out is not to switch "Available now" on. The customer need not be
told more: all that changes for him is the moment his bank is asked. That a card once marked
is never known again is acceptable for that same reason. The use of the card's mark across
accounts is for the privacy group. For the one payment, today's card words ("charged after the
call for the time we were both in it") already cover one charge for the total. What they do
not say is that his bank may show the earlier holds and the total side by side for a while;
the Payment Terms should say that, in the version that goes out with the build and not
before, so that the documents stay true to the app. The two sentences proposed in the lawyer
file are enough.

**The law.** No United States law found governs how long a released hold stays visible; that
is the bank's doing, and PT 3.3 says so. In Europe the customer's bank must release blocked
money "without undue delay" once it knows the exact amount (Payment Services Directive,
Article 75(2), link in section 48). A decision made by software matters in European and
United Kingdom privacy law only where it has a legal or similarly serious effect on the
person; a different moment for a bank check has none (the review of 3 December, section 26,
gives the rule; not read again).

**Changes to the agreements.** None now. When plan 152, part 1, is built, in the versions
published with it:

- PT 4a.5. Add after: `Each part is a payment of its own on your card statement.`
  New text: `Where your bank agrees, the call is charged as one payment instead: a few minutes after the call we ask your bank once for the price of the whole call, and if it says yes the earlier holds are let go without being charged. If it says no, the call is charged part by part as above. For a short time your bank may show the earlier holds and the total side by side as "pending". How fast a released hold disappears is up to your bank (section 3.3), and money held on a debit card cannot be spent until then. You are never charged more than the price of the time you were both connected.`
  (And the sentence `The call is paid for in parts: the first 15 minutes, then each further hour.` becomes `Your bank is asked in parts: the first 15 minutes, then each further hour.`)
- HA 6.2. Replace: `and each part is a charge of its own, so that such a call of up to 15 minutes is one charge, of up to 75 minutes at most two, and at most one more for each further hour;`
  New text: `and the whole call is one charge where the customer's bank agrees to one payment after the call; where it does not, each part is a charge of its own, so that such a call of up to 15 minutes is one charge, of up to 75 minutes at most two, and at most one more for each further hour;`

**Risk that stays.** For a day or so a customer on a debit card may have nearly twice the
call's price held. Some will complain or dispute; the wording only makes the answer easy.

## 114. A call paid partly with member time and partly by card

**The question.** Do the Payment Terms need to name this second way to use member time, and
is "the full booked price" clear when a late cancellation costs both parts?

**The answer.** Yes, one paragraph in PT 10.7 and one line in the Host Agreement. Without it
the Payment Terms describe member time only as paying for a whole call, and "the full booked
price" could be read as the card part alone. The words beside the card need not name the
member's part: they are the permission for the card charge, and the line above them shows
both parts. One line in the offer is enough for the regular price of the missing minutes,
because the amount is shown before he asks; with the paragraph below it is also in the terms.

**The law.** No special rule. The amount and what it buys are shown before he is bound, which
is what consumer law asks everywhere checked, and a term that costs him something must be
plain to be relied on; hence the sentence on a late cancellation.

**Changes to the agreements.**

- PT 10.7. Add after: `When your time for the month is used up, you book like any customer, at the regular price and with the host's approval.`
  New text: `**The last minutes of a month.** When the time you have left is less than the host's shortest call, the page may offer you that call paid partly with your member time and partly by card. The minutes your time does not cover cost the host's regular price, not your member price, and the page shows the amount before you ask. It is a request that the host answers like any other, for the host's general hours, and the call must end before your month ends. When the host accepts, your minutes are set aside, and the card amount is held and charged as for any call paid by card (sections 2 to 4). The card pays for the first minutes of the call and your member time for the rest; each part is settled by the time the host was in the call. The host's cancelling rule applies to both parts: a late cancellation, once the card amount is held, uses your member minutes and charges the card amount. If the host cancels, or your card cannot be held in time, nothing is charged and your minutes come back to you.`
- HA 10.4. Add after: `Section 10.7a says what happens instead in a month in which your hosting was stopped.`
  New text: `A member whose remaining time is shorter than your shortest call may ask for that call with the missing minutes paid by card at your regular price. It reaches you as a request, which you accept or not; the card part is a payment like any call's (section 6.2).`

**Risk that stays.** None beyond a card booking's own.

---

## Sources read

All opened on 23 December 2026.

Law and regulators:

- Stripe, saving a card and charging it later: https://docs.stripe.com/payments/save-and-reuse
- Stripe, European authentication and permission to reuse cards: https://docs.stripe.com/strong-customer-authentication
- Stripe, rules that block kinds of card: https://docs.stripe.com/radar/rules/reference
- Stripe, evidence in a bank dispute: https://docs.stripe.com/disputes/categories
- Checkout.com, the card companies' requirements for unscheduled payments (a summary, not the rules): https://www.checkout.com/docs/business-operations/ensure-regulatory-compliance/requirements-for-unscheduled-payments
- Visa, fees and rules page: https://www.visa.com/en-us/support/business/regulation-fees
- 12 C.F.R. § 1005.10 and § 1005.2 (Regulation E) and the official comments: https://www.law.cornell.edu/cfr/text/12/1005.10 , https://www.law.cornell.edu/cfr/text/12/1005.2 , https://www.law.cornell.edu/cfr/text/12/appendix-Supplement_I_to_part_1005
- 12 C.F.R. § 1026.12(e): https://www.law.cornell.edu/cfr/text/12/1026.12
- 29 U.S.C. § 203(m): https://www.law.cornell.edu/uscode/text/29/203
- US Department of Labor, Fact Sheet 15: https://www.dol.gov/agencies/whd/fact-sheets/15-tipped-employees-flsa
- California Business and Professions Code § 17602 and § 7453, Civil Code § 1671, Labor Code § 351, Code of Civil Procedure § 1520 (each marked verified 14 December 2026): https://california.public.law/codes/business_and_professions_code_section_17602 , https://california.public.law/codes/business_and_professions_code_section_7453 , https://california.public.law/codes/civil_code_section_1671 , https://california.public.law/codes/labor_code_section_351 , https://california.public.law/codes/code_of_civil_procedure_section_1520
- New York General Business Law § 527-a: https://www.nysenate.gov/legislation/laws/GBS/527-A
- Federal Trade Commission, Amazon Flex tips: https://www.ftc.gov/news-events/news/press-releases/2021/02/amazon-pay-617-million-settle-ftc-charges-it-withheld-some-customer-tips-amazon-flex-drivers
- Covington, the Trade Commission's new rulemaking on renewals (March 2026): https://www.cov.com/en/news-and-insights/insights/2026/03/ftc-launches-new-rulemaking-on-the-negative-option-rule
- Directive (EU) 2015/2366 (payment services), Articles 75, 76, 97: https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32015L2366
- Regulation (EU) 2015/751, Article 10: https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32015R0751
- Directive 2011/83/EU (consumer rights), text as of 28 May 2022: https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02011L0083-20220528
- European Commission, guidance on Directive 2011/83/EU (29 December 2021): https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:52021XC1229(04)
- Directive 93/13/EEC (unfair terms), Annex: https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:31993L0013
- European Data Protection Board, Recommendations 02/2021 (page; the file itself was not readable): https://www.edpb.europa.eu/our-work-tools/our-documents/recommendations/recommendations-022021-legal-basis-storage-credit-card_en ; read in CMS's summary: https://cms.law/en/hun/legal-updates/edpb-issues-recommendation-on-credit-card-data-storage-for-one-click-payments
- Stibbe, PSD3 and the Payment Services Regulation adopted (15 December 2026): https://www.stibbe.com/publications-and-insights/what-changes-now-that-the-european-parliament-has-adopted-psd3-and-the
- United Kingdom: Consumer Contracts Regulations 2013, regulations 28, 34, 36, 40: https://www.legislation.gov.uk/uksi/2013/3134/regulation/36 (and /28, /34, /40); Consumer Rights Act 2015, Schedule 2: https://www.legislation.gov.uk/ukpga/2015/15/schedule/2 ; Payment Surcharges Regulations 2012, regulation 6A: https://www.legislation.gov.uk/uksi/2012/3110/regulation/6A ; Digital Markets, Competition and Consumers Act 2024, section 230 and Part 4 Chapter 2: https://www.legislation.gov.uk/ukpga/2024/13/section/230 , https://www.legislation.gov.uk/ukpga/2024/13/part/4/chapter/2 ; the tips code of practice: https://www.gov.uk/government/publications/distributing-tips-fairly-statutory-code-of-practice/code-of-practice-on-fair-and-transparent-distribution-of-tips-html-version

Companies' own terms:

- Uber (4 November 2026): https://www.uber.com/legal/en/document/?name=general-terms-of-use&country=united-states&lang=en
- Airbnb Payments Terms (5 February 2026): https://www.airbnb.com/help/article/2909
- DoorDash (16 October 2026): https://help.doordash.com/legal/document?type=cx-terms-and-conditions&region=US&locale=en-US
- Patreon (27 May 2026): https://www.patreon.com/policy/legal
- Cameo: https://legal.cameo.com/termsofservice

Could not be opened, so nothing here rests on them: OnlyFans' terms; California's own
legislature site (a robot check); Visa's and Mastercard's full rule books and Visa's questions
and answers on added charges; the Australian regulator's page on unfair terms; the New York
Attorney General's page on DoorDash.
