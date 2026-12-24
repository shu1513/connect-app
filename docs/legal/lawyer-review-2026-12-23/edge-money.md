# Edge cases: money

Written on 23 and 24 December 2026 by the edge-case hunter for money. Not written or checked
by a licensed lawyer. Nothing here changes a document: the clauses below are proposals for the
lead's writers.

**What was tested.** 75 situations in which money goes wrong, against the Payment Terms (PT),
the Host Agreement (HA) and the Terms of Service (ToS) of 23 December 2026, and against what
the code does (`src/lib/payments`, `disputes`, `refunds`, `membership`, `contributions`,
`attendance`, `booking`). 33 need a clause (E1 to E33, the most money or blame first). 42 are
covered already and are listed at the end.

**Short forms.** "Add after 7.3" means a new numbered clause there. "Replace" quotes the
current words exactly (line breaks ignored). Every new number was checked to be free in the
versions of 23 December.

**One thing to do if these are taken.** HA 17.8 ("What stays") must name the new clauses.
Replace it with: "17.8 **What stays.** Sections 2.5, 5.2, 5.4a, 5.5a, 7.3, 7.4, 7.4a, 7.6 to
7.8, 8, 9, 13 (as far as it says), 14.4, 14.5, 15, 16, 17.3a, 17.3b, 18 and 19 stay in force
after this agreement ends."

---

### E1. Stripe or a bank freezes the money we hold for hosts

**What can happen.** Stripe puts a reserve on Connect's own account after a wave of disputes,
or ends its agreement with Connect, and holds the balance for 90 days or more. In that balance
sit the earnings of 300 hosts who have not pressed "Collect". Ana has US $2,000 waiting and
sues Connect for it, with interest. Under HA 5.2 the customer has paid her, and "if we fail to
pass on money that is due to you, your claim is against us". Nothing says what happens when the
money exists but Connect cannot reach it, that it is not kept apart for her, or who keeps
interest on it.

**Covered today?** Weakly: HA 5.4 ("We do not pay interest"), 5.5 ("not a bank, an escrow
service"), 7.4 (a hold "Stripe ... requires", which is about a hold on her, not on us). A
claimant's lawyer would say: you are my agent, you took my money, pay me now and account for
what it earned.

**The clause.**

HA 5.4. Replace "We do not pay interest." with:

"We do not pay interest on money that waits, however long it waits and whatever the reason,
and any interest or other gain that arises on it while it waits is ours."

HA. Add after 5.4:

"5.4a **Where the money waits, and what can happen to it there.** Money we take for you waits
at Stripe, in an account of ours, until you collect it (for a host of section 21 it is in your
own Stripe account: section 21.2). It is not kept in a separate account in your name, it may
stand together with other money, it is not held in trust for you, and no deposit insurance
covers it for you. If Stripe, a bank or a card company delays, holds, freezes or takes back
money that we took for you, for a reason other than our own breach of our agreement with them,
we pay you that money when, and as far as, it is released to us, and we owe you nothing more
for the wait. We tell you when this happens, unless the law forbids it."

**Risk that stays.** A court may still hold an agent to account for money it received, above
all where the freeze was caused by Connect's own conduct; the clause says so itself ("other
than our own breach"). "Not held in trust" must be read by the lawyer beside the
"agent of the payee" question (README, last section): some states' money-transmitter rules
look at how an agent keeps the payee's money. Airbnb says the same in substance: it "may
combine amounts that it collects from Guests and invest them" and "will retain any interest it
earns" (Airbnb Payments Terms, 3.9).

### E2. The money for a call that took place is never taken

**What can happen.** Ben talks with host Ana for an hour, US $400. The hold on his card was
placed two days before. Then one of these: his bank lets the hold run out early; the bank
refuses at the moment the money is taken; the record of the call needs a person's look and
nobody decides before the hold's end, so the app lets the hold go (the code does exactly this:
`decisionDeadline` in `src/lib/payments/rules.ts`, "the hold is released and nothing is
charged"); or Stripe or our own helper is down on the day. Ana did the work and asks Connect
for her US $380.

**Covered today?** Weakly. HA 7.3 says "Until the money has been taken from the card, there is
nothing to collect." HA 8.7 says clearly that we do not pay in the customer's place, but only
for a call now. For a booked call nothing says so, and where the failure was ours she would
argue that we owe her share as her agent.

**The clause.** HA 7.3. Replace:

"7.3 **Nothing is ready before the money exists.** A customer's card is first only held. Until
the money has been taken from the card, there is nothing to collect."

with:

"7.3 **Nothing is ready before the money exists.** A customer's card is first only held. Until
the money has been taken from the card, there is nothing to collect. **If the money is never
taken, you are not paid for that call, and we do not pay it in the customer's place.** That can
happen without any fault of yours: the customer's bank lets a hold run out or refuses the
payment after the call; the record of the call is not clear and no decision is made before the
hold runs out (section 8.3; Payment Terms, section 4.3); or the Service, Stripe or the video
service fails at the moment the money should be held or taken. We may try to take the money
again, or ask the customer for it, and if it arrives your share is added to your earnings like
any other. We are not obliged to, we do not promise that a hold lasts or that a charge
succeeds, and sections 16 and 17 of the Terms of Service apply to such a failure. Section 5.4
is about money we have taken, not about money that was never taken. You may not ask the
customer for it yourself (section 5.3)."

(The words "Payment Terms, section 4.3" point at the sentence E20 adds there. Without E20,
drop them.)

**Risk that stays.** Where our own carelessness lost the money, a court can still award her a
loss, up to the cap of ToS 17.2. In the United Kingdom and the European Union a host who is a
business is held to this if it is reasonable; that we carry none of our own fault may be cut
back there.

### E3. Calls that are not real: the same person on both sides, a friend, a stolen card

**What can happen.** Carl opens a host page. With a second account, or with a friend, he
"books" his own calls with stolen cards or with money he wants to move, collects after 24
hours and is gone. Months later the banks take every payment back from Connect, with a fee
each, and the card companies put Connect in a monitoring programme. Or a host and her friends
book each other to lift their numbers in suggestions. The code refuses a booking with one's
own account (`bookings.ts`, "You cannot book a call with yourself"), but not a second account
or a helper.

**Covered today?** Weakly. HA 5.5 forbids using the Service "to move money to another person";
HA 7.4 allows a hold for suspected fraud; HA 8.3 a refund for "fraud"; Community Rules 5 "No
scams". Nothing names the conduct, nothing lets us keep what the payments cost us (on a full
refund HA 6.5 gives our fee back, although Stripe keeps its own), and the customer's side has
no rule at all.

**The clause.**

HA. Add after 5.5:

"5.5a **Payments that are not real.** A payment on Connect must be for a real call,
membership, project or tip between two different people who deal with each other honestly. You
may not, yourself or through anyone else: book or pay for your own calls, membership, project
or tips, from another account or through a person who acts for you; arrange with a customer
that money is paid through Connect in order to move it, to turn a card into cash, to raise
your numbers or your place in suggestions, or to share it between you afterwards; take a
payment that you know, or should know, is made with a card the customer may not use; or give a
customer back, outside Connect, any part of what they paid. If we believe, acting reasonably,
that a payment was of this kind, we may hold it and your other earnings (section 7.4), cancel
or refund it, and close your page. You then earn nothing from it, you owe back what you
collected of it, and you also owe us what it cost us and we cannot get back: what the card
payment and its refund cost us, a bank's dispute fees, and any fine a card company or Stripe
puts on us because of it. We may tell Stripe, the bank and the authorities what we know."

ToS 8.2. Add before "- use the Service to send unwanted advertising; or":

"- book or pay for a call, a membership, a contribution or a tip with yourself, with an
  account you control, or with a person you have an arrangement with, in order to move money,
  to turn a card into cash, or to raise anyone's numbers or ratings;"

**Risk that stays.** A person who planned this is gone before the clause is read. Its use is
the right to hold everything at the first sign, and a clear ground for the bank and the
police. The hold of HA 7.4 and the reserve of E12 are what save money.

### E4. A host owes us and leaves, stops paying, or becomes insolvent

**What can happen.** Dana collected US $6,000. Four months later three payments are taken back
by banks. Her Stripe balance is empty, Stripe cannot draw on her bank in her country, and she
has closed her page. Or she files for bankruptcy while US $900 of new earnings wait with us
and she owes US $2,500: her trustee asks for the US $900 in full and offers us cents on the
dollar for the rest.

**Covered today?** Weakly. HA 9.4 lets us take the amount "from your later earnings" (earnings
of earlier calls that are not collected are arguably not "later"), ends with "a request to
pay", and names no interest, no cost of collecting and no collection agency. ToS 17.7 has a
general set-off. Nothing makes her share a net amount, which is what counts in a bankruptcy.

**The clause.**

HA 9.4. Replace "We may also take what you owe us from your later earnings before you collect
them." with:

"We may also take what you owe us from any earnings of yours that have not been collected,
whenever they were earned and whatever they are for (calls, memberships, contributions or
tips), and from earnings on any other account you hold or open."

HA 9.4. Replace "If neither covers it within 30 days, we may send you a request to pay, and you
agree to pay within 30 days." with:

"If neither covers it within 30 days, we may send you a request to pay, and you agree to pay
within 30 days. An amount still unpaid after that carries interest of 1% a month, or the
highest rate the law of your place allows if that is lower, from the day it was due. We may
pass it to a collection agency or a lawyer, and you owe our reasonable costs of collecting it,
including reasonable legal fees, as far as the law allows. Closing your page, or our closing
it, does not end what you owe."

HA. Add after 9.4:

"9.4a **One account between you and us.** Everything this agreement has us pay you, and
everything it has you pay back to us (refunds, payments a bank took back, amounts that reached
you by mistake, and the amounts of sections 5.5a, 16 and 18.2), belongs to one running account
between you and us. What is due to you at any moment is what is left of your earnings after
what you owe. Taking what you owe into account is how your share is worked out, not a separate
claim of ours against you, and it stays so if you become insolvent, as far as the law allows."

**The law.** In a United States bankruptcy a set-off is stopped by the automatic stay (11
U.S.C. 362(a)(7)), while recoupment, the netting of amounts that arise from the same
transaction, is not; the Supreme Court noted recoupment in bankruptcy in Reiter v. Cooper, 507
U.S. 258, 265 n.2 (1993). Read in the Justice Department's manual and in court summaries, not
in the opinion itself:
<https://www.justice.gov/archives/usam/civil-resource-manual-67-setoff-and-recoupment-bankruptcy>.
Courts differ on how narrowly "same transaction" is read; 9.4a is written to put every payment
under one agreement and one account. Airbnb: unpaid amounts may go to "a collections agency"
(Airbnb Payments Terms, 5.2) and funds sent in error are taken "from any future Payouts"
(5.4.1).

**Risk that stays.** A host with no earnings and no assets pays nothing, whatever is written.
The interest rate must be checked against the law of each host country; "the highest rate the
law allows if that is lower" is there for that.

### E5. The bank decides for the customer although the charge was right

**What can happen.** Ben has a two-hour call now for US $800, then tells his bank "I did not
authorise this". The app answers with its records; the bank sides with its cardholder anyway.
Connect loses US $800 and a US $15 fee, and takes the host's share back from her. Does Ben
still owe anything? PT 9.7 says only that he "cannot make new bookings or payments until we
allow it again". It says "you still owe the charge" only where the bank decides against him.

**Covered today?** Weakly. ToS 6.3 has his promise not to reverse a charge the Terms allowed,
but no clause says the debt survives the bank's decision.

**The clause.** PT 9.7. Replace "If the bank decides for you although our records showed that
these terms allowed the charge, you cannot make new bookings or payments until we allow it
again." with:

"A bank's decision settles what happens to the card payment. It does not decide what you owe
under these terms. If the bank decides for you although these terms allowed the charge, you
still owe the amount (to the host, and Connect collects it for the host), together with the
fee the bank charged us for the dispute, and you cannot make new bookings or payments until it
is paid and we allow it again. We may ask you for it, take it out of anything we owe you, and
pass it to a collection agency or a lawyer, as the law allows."

**Risk that stays.** A consumer in the United Kingdom or the European Union keeps the bank
rights the law gives; asking the dispute fee of a consumer there is likely to be struck (ToS
22 gives way). In the United States a seller may still claim a debt after losing a
chargeback; whether a card company's own rules limit asking the cardholder directly was not
checked.

### E6. A payout goes to a wrong bank account, or someone else collects

**What can happen.** Ana types her bank number at Stripe with one digit wrong. It is a real
account, a stranger's, and US $3,100 arrive there. Or someone gets into her Connect account,
opens Stripe's form through it, puts in another bank and presses "Collect". Or the money
reaches her Stripe account and Stripe then holds it, asks her for papers for six weeks, or
closes her account. Each time she asks Connect to pay again.

**Covered today?** Weakly. HA 2.3 ("Stripe, not Connect, checks the details it asks of you and
pays your bank"), HA 7.7 ("From that moment it is in your payout account at Stripe, under your
own agreement with Stripe", said only for money we send after 90 days), ToS 3.2 (she answers
for her account). No clause says that a payment to the bank on file counts as payment to her.

**The clause.** HA. Add at the end of section 7:

"7.8 **Your bank details, and what happens after the money is sent.** You give your bank
details to Stripe, not to us, and you answer for them being right, being yours and staying so.
Money sent to your payout account, and money Stripe pays from it to the bank account given
there, counts as paid to you, also where the details were wrong, the bank account was closed
or was not yours, or someone who had your sign-in changed them or pressed "Collect". We need
not pay such money a second time, and we are not obliged to get it back, though we may help
you ask Stripe. A bank's or Stripe's charge for a payment that failed or came back is yours,
and may be taken from your earnings. Once money is in your payout account, what Stripe does
with it (paying it late, holding a part back, asking you for more, freezing or closing the
account, or paying no less than its smallest amount for your country) is between you and
Stripe under your own agreement with Stripe; we do not control it and are not responsible for
it. Tell us at once at [SUPPORT EMAIL] if you think someone else has used your account (Terms
of Service, section 3.2)."

Checked: bank details are typed into Stripe's own hosted form (`src/lib/payments/hosts.ts`,
`accountLinks`); a returned payout stays in her Stripe account and she is told
(`payout-came-back.ts`). Airbnb: "not responsible for any loss suffered by you as a result of
incorrect Payout Method information provided by you" (Airbnb Payments Terms, 3.10).

**Risk that stays.** ToS 3.2 keeps our own failure to keep the Service reasonably secure
outside this; that carve-out should stay, or the clause is at risk.

### E7. A charge that went wrong: too little, not at all, or to the wrong card

**What can happen.** A fault takes US $4.00 where US $400.00 was owed, or nothing at all, or
the amount from the card Ben had removed and not from the one the page showed. Today PT 14.1
lets us charge the difference only "within 30 days of the call", a deadline we set for
ourselves; it speaks only of "an error of ours" (not Stripe's or a bank's); and it is silent
on a wrong card and on what Ben owes once the 30 days are over.

**Covered today?** Weakly: PT 14.1.

**The clause.** PT 14.1. Replace:

"14.1 If we charge you more than these terms allow because of an error of ours, we give the
difference back as soon as we know. That is all we owe you for the error, as far as the law
allows. If we charge you less, we may charge the difference within 30 days of the call, and we
tell you first."

with:

"14.1 **A charge that went wrong.** A charge can go wrong through an error of ours, of Stripe
or of a bank: too much, too little, twice, to another card of yours than the one the page
showed, or not at all.

- **Too much, twice, or not owed:** we give the difference back once we know. That is all we
  owe you for the error, as far as the law allows; we do not pay bank charges, interest or
  other loss that followed from it.
- **Too little, or not at all:** you still owe what these terms say. An error does not change
  the price you were shown and agreed to. We tell you by email what was charged, what should
  have been, and why. No sooner than 3 days after that email, and within 120 days of the day
  the amount should have been charged, we may charge the difference to the card you used, or
  to another card saved in your account, without asking you again: you agree to this now.
  After those 120 days, or if no card can be charged, the amount stays owed and you can pay
  it; we then charge no card for it without your new approval.
- **The wrong card of yours:** we may give the amount back to that card and charge it to the
  card the page showed.

We never charge more in total than the page showed you. If you think a correction is wrong,
write to [SUPPORT EMAIL] and a person looks at it."

Why a time limit stays on the card (and none on the debt): a right to charge a saved card at
any later time, with no end, is the kind of term a court strikes and a bank reverses. The 3
days and the 120 days limit only the charge made without asking; the debt has no end date.
The 120 days are the hunter's choice (the usual length of a card dispute window; the card
companies' own rules on late charges were not checked).

**Risk that stays.** In the United Kingdom and the European Union a later charge without a
new yes may still be judged unfair; there we would have to ask.

### E8. Money was held, the call took place, and the bank will not hand it over

**What can happen.** Close to E2, seen from the customer's side. Ben's card is closed between
the hold and the day the money is taken, or his bank drops the hold. PT says what happens when
a hold cannot be placed (3.4) and when a bank refuses in a call now (4a.6). For a booked call,
added time, a late cancellation or a member's month it says nothing: is the amount still owed?

**Covered today?** No.

**The clause.** PT. Add after 4.4:

"4.4a **If held money cannot be taken.** A hold is a bank's promise, and a bank can go back on
it: a hold can run out early, a card can be closed, a bank can refuse at the moment the money
is taken. If money these terms say you owe (for a call, for time you added, for a late
cancellation, or for a membership month in which you used time) cannot be taken from your
card, you still owe it. We tell you the amount by email and how to pay it, and section 14.1
applies to charging it. Until it is paid we may stop you from asking for or booking new calls.
The amount is owed to the host, and Connect collects it for the host: pay it on Connect only.
If it stays unpaid, we may pass it to a collection agency or a lawyer, as the law allows."

Checked: only a call now has a built "you owe" page and a stop on new calls today
(`src/lib/payments/owing.ts`). The clause therefore says "we may" and "we tell you ... how to
pay it", and describes no screen. Tips and contributions are left out on purpose: they can be
cancelled until the money is taken, and chasing an unpaid tip would cost more than it brings.

### E9. A tax office claims tax on past payments

**What can happen.** In 2028 a state, or Australia's tax office, decides that Connect was the
seller for tax purposes on every call sold to people there since 2026, or that Connect should
have held back 24% from Ana's earnings because her tax number was wrong. Connect pays US
$40,000 with interest. HA 9.3 says a host owes "any amount due under section 16 (tax we had to
pay for you)", but no sentence in section 16 creates that debt: 16.2a only lets us take tax
out of payments from the day we start, and 16.2 only lets us hold back.

**Covered today?** Weakly (a cross-reference that points at nothing).

**The clause.**

HA. Add after 16.2a:

"16.2b **A tax claimed later.** If a tax office later decides that we should have collected,
held back or paid a tax on payments already made to you (a sales tax, VAT or goods and
services tax on your sales, or tax that should have been held back from your earnings), and
makes us pay it, you owe us that tax, as far as the law allows us to ask it of you, also for
past years and also after your page is closed. You owe us the interest and penalties on it too
where they arose because what you told us was untrue or incomplete, or because you did not
give us what section 16.2 asks. Section 9.4 says how we recover it, and we may hold your
earnings while such a claim is open (section 7.4)."

HA 16.4. Replace "16.4 We do not give tax advice." with:

"16.4 We do not give tax advice. A report we make names what the law says it must, which can
be the whole amount customers paid for your calls, before our fees and before refunds. The
yearly statement the Service offers is a summary for your convenience, not a tax form: check
it against your own records."

**Risk that stays.** Some tax laws forbid passing a marketplace's own tax on to the seller
after the fact ("as far as the law allows us to ask it of you" gives way there). Tax we should
have added to the customer's price cannot be asked of the customer later: PT 13.1 says the
price shown is what they pay.

### E10. A court, a tax office or a third person claims a host's earnings

**What can happen.** A tax levy, a garnishment for child support, or a bankruptcy trustee's
letter arrives for Ana's earnings. Or her former manager writes: "30% of everything she earns
is mine, pay me." If Connect pays the authority, Ana says it paid the wrong person; if it pays
Ana, the authority can make Connect pay again.

**Covered today?** Weakly. HA 7.4 lets us hold where "a court or an authority requires it". It
does not let us pay someone else, and says nothing of private claims.

**The clause.** HA. Add after 7.4:

"7.4a **Orders and claims of other people.** If a court, a tax office, a trustee in a
bankruptcy or another authority with the power to do so orders us or Stripe to hold your
money, or to pay it to someone else (for example a levy, a garnishment or an order to pay
child support), we may do as the order says, for as long as it says. We need not question the
order or defend you against it, and we tell you of it unless the law forbids that. Money paid
under such an order counts as paid to you. Apart from such an order we pay only you, into your
own payout account. What you have agreed with a manager, an agency, a partner or anyone else
about your earnings is between you and them: we take no part in it, we pay nobody on your
instruction, and section 18.2 applies if such a person claims against us."

### E11. Money of a person the sanctions law forbids us to deal with

**What can happen.** After a call was paid, Connect learns that the host, or the customer, is
on the United States Treasury's list. United States law then requires the money to be blocked
and reported: it may be neither paid out nor refunded. The host claims her earnings, the
customer his refund.

**Covered today?** Weakly. ToS 2.3 and 25.10 forbid the use; HA 7.4 covers a hold "the law"
requires, for a host only. Nothing covers a refund that may not be made, or our silence.

**The clause.** ToS 25.10. Replace:

"25.10 **Trade rules.** You may not use the Service where United States export or sanctions law
forbids it."

with:

"25.10 **Trade rules, and money we must block.** You may not use the Service where United
States export or sanctions law forbids it, and you state that you are not a person, and do not
act for a person, that this law forbids us to deal with (section 2.3). If we learn or have
good reason to believe otherwise, or the law on sanctions or on money laundering requires it,
we may at once close the account, cancel what is booked and hold the money connected with it.
Where that law says so we must keep the money blocked, report it to the authorities, and
neither pay it out nor give it back, for as long as the law says. We may be forbidden to tell
you why. We pay no interest on blocked money beyond what that law requires, and we are not
liable to you for doing what such a law requires."

**The law.** A blocking must be reported within 10 business days (31 C.F.R. 501.603), and the
Treasury's guidance asks that blocked funds stand in an interest-bearing account; that is why
the clause says "beyond what that law requires". Read on the Treasury's and Cornell's pages
through a search summary, not in full: <https://www.law.cornell.edu/cfr/text/31/501.603>,
<https://ofac.treasury.gov/faqs/32>. How Stripe handles a blocked balance for a platform: not
checked.

### E12. A host whose payments are likely to come back

**What can happen.** A new host with the top price of US $2,500 for 15 minutes has six calls
in her first week, US $90,000, all from two customers, and can collect each 24 hours after it
ends. Bank disputes can arrive for 120 days and more. HA 7.4 allows a hold only on "good
reason to suspect fraud, a breach ... or that a payment will be reversed": a pattern that is
merely risky is not yet a suspicion.

**Covered today?** Weakly: HA 7.4 (fourth bullet), HA 7.2 ("Today:").

**The clause.** HA 7.4. Add before "- Stripe or a court or an authority requires it; or":

"- the size or the pattern of your payments gives us good reason to expect refunds, bank
  disputes or reversals after you have collected (for example a very high price, a sudden jump
  in payments, several disputes, or many payments from one person): we may then keep back a
  part of your earnings as a reserve, for up to 180 days after each payment, and make new
  earnings ready later than section 7.2 says;"

**Risk that stays.** None in the wording. The app has no reserve today (the founder decided
"no reserve" for a call now); the clause only keeps the right.

### E13. Our own one-year time limit bars our own claims for money

**What can happen.** ToS 21.3 says a claim "must be started within one year after the person
bringing it knew ... of the facts", and "This is the same for you and for us." A bank can take
a payment back many months after the call; the 14 days' notice, an objection and two periods
of 30 days in HA 9.4 follow. A host who simply does not answer for a year is then free of the
debt. The same limit would cut off a tax claim of E9.

**Covered today?** No: the Terms cut against us here.

**The clause.** ToS 21.3. Add at the end:

"This section 21.3 also does not apply to a claim for an amount of money that these Terms or
the documents of section 1.3 say is owed, by you to us or by us to you (for example a charge,
a refund, earnings, or money to be paid back after a bank dispute): for such a claim the time
the law gives applies. Taking an amount into account under section 17.7, or under section 9 of
the Host Agreement, is not a claim that has to be started, and has no time limit."

Why both ways: a time limit that binds only the user is the kind a court strikes. What we give
up is small. A customer's claim that a charge was wrong is still met by PT 14.2 (60 days), a
host's by HA 7.6 (60 days), and earnings we hold can never become ours by time anyway (the
unclaimed-property laws, HA 7.7).

### E14. The Service shows a wrong price by an error

**What can happen.** A fault shows Ana's US $150.00 for 15 minutes as US $1.50, and forty
people book within an hour. ToS 5.3 says "The price that counts is the one the Service itself
shows you on the booking page", and ToS 16.4 calls that "written promises". So the forty
calls are owed at US $1.50, and Ana asks Connect for the difference. Or the fault shows US
$15,000 and a customer is charged it.

**Covered today?** No for the low price. The too-high price is covered by PT 14.1 (E7).

**The clause.**

ToS 5.3. Add at the end:

"**An obvious error.** If, through an error of the Service, a page shows a price, a length or
a rule that is plainly not the host's (for example a price a hundred times lower or higher
than the host set), no call is owed at it: we or the host may cancel such a booking before the
call, at no charge to you. If the call has taken place, you pay no more than the page showed
you."

HA. Add after 6.1:

"6.1a **A price shown wrongly.** If an error of the Service shows or charges a customer a
price that is not the one you set, we put the page right when we know of it. A call booked at
the wrong price may be cancelled by you or by us at no charge, and we do not hold that
cancellation against you. If the call takes place, the customer pays what the page showed, or
your real price if that is lower, and you are paid your share of what the customer paid.
That, and section 17.6, is all we owe you for such an error. A price you typed wrongly
yourself is your price until you change it: a call booked at it keeps it (section 6.1), and
you may cancel that call."

**Risk that stays.** For calls that took place at the low price before anyone noticed, the
loss is the host's under this clause; a court may give her part of it where the fault was
ours, up to the cap. A consumer keeps the low price for a call already held.

### E15. Connect stops the service, or is sold

**What can happen.** The founder closes Connect. 200 hosts have earnings waiting, 60 of them
have no working payout account; 150 members are in a paid month; some hosts owe money.
ToS 24.2 says only that "calls that cannot take place are not charged", HA 17.2 only that "We
may also stop offering hosting in your country, or altogether". Hosts claim the income they
would have had; members claim their month.

**Covered today?** Weakly: ToS 24.2, 25.4 (passing the agreement on); HA 17.2, 17.3, 18.5
("that the Service ... will continue" is not promised).

**The clause.**

HA. Add after 17.3 (after 17.3a of E16, if that is taken):

"17.3b **If we stop the Service, or it passes to another company.** If we stop offering the
Service, or hosting in your country, calls that cannot take place are cancelled at no charge,
memberships and monthly contributions end, and unused membership time is paid back as section
10.7 says. What you have earned from calls that took place stays yours, and is sent to your
payout account as section 7.7 says for a closed account: keep that account working, because
money that cannot be sent is dealt with as the law on unclaimed property says. What you owe us
stays owed. We owe you nothing for calls, customers, members or income you would have had if
the Service had gone on (section 18.5). If the Service passes to another company (Terms of
Service, section 25.4), that company takes our place in this agreement: it pays what is due
to you, and what you owe is owed to it."

ToS 24.2. Replace "We may also stop offering the Service altogether; if we do, we tell you at
least 30 days ahead where we can, and calls that cannot take place are not charged." with:

"We may also stop offering the Service altogether; if we do, we tell you at least 30 days
ahead where we can, and calls that cannot take place are not charged. Your memberships and
monthly contributions then end, the price of unused membership time of the month you paid for
is paid back to your card, and nothing else is owed to you because the Service stops."

(17.3a is used by E16.)

### E16. A host or a customer dies, or can no longer manage their affairs

**What can happen.** Host Ana dies. Her twelve members are charged again on the first of the
month; her earnings of US $4,000 wait; her brother writes and asks for the money and for her
page. Or a customer's daughter writes that her father has dementia and spent US $9,000 on
calls in a month, and asks for all of it back. No document mentions death or a person who
cannot act.

**Covered today?** No. (The automatic stops of HA 17.2a and 17.2b end a dead host's bookings
after some weeks, by chance, not by rule.)

**The clause.**

HA. Add after 17.3:

"17.3a **If a host dies or can no longer manage their affairs.** A host page cannot be
inherited or passed on (Terms of Service, section 25.4). When we are told, and shown proof we
accept, that a host has died or can no longer act for themselves, we close the page as section
17.3 says. Until we are told, the Service goes on as this agreement says, and we are not
responsible for payments, bookings or renewals made in that time. Money that is due goes to
the host's payout account as section 7.7 says. Where that cannot be done, we pay it to the
person who shows us, with the papers a court or the law of that place asks for, that they may
receive it, and paying that person frees us. What the host owes us (section 9) is owed by the
estate, and is taken first."

PT. Add at the end of section 14:

"14.5 **If a customer dies or can no longer manage their affairs.** When we are told, and
shown proof we accept, that a customer has died or can no longer act for themselves, we close
the account: calls that have not started are cancelled, and memberships and monthly
contributions end from that day. Until we are told, the Service goes on as these terms say.
Charges made before we were told stand. Giving one back is the host's decision, or ours under
section 9.5, and nothing in these terms obliges us to. Money owed back goes to the card that
paid (section 9.6)."

**Risk that stays.** A contract made by a person who could not understand it can be undone by
a court, whatever these terms say, and the refund then comes out of the host's share (HA 8.3,
"the law ... require[s] a refund"). This case touches the hunter for accounts too: the lead
should keep one clause on death, not two.

### E17. A person who is both host and customer owes on one side

**What can happen.** Eve hosts and also books calls. As a customer she owes US $300 for a call
now her bank refused; that debt is owed to the other host (PT 4a.6), not to Connect, so the
set-off of ToS 17.7 ("anything you owe us") does not reach it. Meanwhile US $500 of her own
earnings wait, and she collects them.

**Covered today?** Weakly: ToS 17.7; HA 9.4 (only money she owes us as a host).

**The clause.** HA. Add after 9.4a (E4):

"9.4b **If you also book calls as a customer.** You are one person with one account. If you
owe money as a customer (for example for a call now your bank refused: Payment Terms, section
4a.6; or money paid to you that was not owed: Payment Terms, section 9.6a), we may take it
from your earnings as a host before you collect them, after telling you as section 9.4 says,
and pass on to the other host what is theirs. And while you owe us money as a host, we may
keep back a refund that is due to you as a customer, up to what you owe."

Checked: plan 42 makes one person both; nothing in the code nets the two sides today, so the
clause is a right only.

### E18. A customer is paid money that is not owed to him

**What can happen.** A staff slip refunds Ben US $500 for a US $50 call. Or a refund meant for
another customer goes to his card. Or he gets a refund from the host and then wins a bank
dispute for the same payment. PT 9.6a covers only "the same money twice".

**Covered today?** Weakly: PT 9.6a.

**The clause.** PT 9.6a. Replace:

"9.6a **If you are paid twice.** If you receive the same money twice (for example from us in
another way, and again from your bank after a dispute), you owe the second amount back and
agree to return it within 14 days of our asking. We may tell your bank, with proof, of a
payment we made to you in another way, and we may take what you owe out of any later amount we
owe you."

with:

"9.6a **If you are paid money that is not owed to you.** If you receive money from us or
through us that these terms do not give you (the same money twice, for example from us in
another way and again from your bank after a dispute; a refund of more than you paid; a refund
meant for someone else; or a refund and, for the same payment, a reversal by your bank), you
owe that amount back and agree to return it within 14 days of our asking. We may tell your
bank, with proof, of a payment we made to you; we may take what you owe out of any later
amount we owe you; and, after telling you by email at least 3 days before, we may charge it to
the card the money went to, up to the amount you received in error, as section 14.1 says for a
charge that was too little. Until it is returned we may stop you from making new bookings and
payments."

### E19. Payments and deals outside Connect

**What can happen.** After two calls Ana tells Ben: "Next time pay me by Venmo, it's cheaper."
He sends US $200 and she never calls. He asks Connect for a refund and reports Connect to his
bank. Or he lends her US $5,000 "for the project". On her side, the only answer to moving
customers off Connect is closing her page.

**Covered today?** Weakly. The rule exists (HA 5.3, 14.1, 14.2, 4.11; ToS 6.4, 16.3; Community
Rules 10). What is missing: a plain sentence that we owe nothing for money paid elsewhere, and
a money remedy against the host.

**The clause.**

ToS 6.4. Add at the end:

"**If you pay a host in any other way, or give or lend a host money or anything else outside
Connect, you do it entirely at your own risk.** We did not take that payment, we cannot give
it back, cancel it or look into it, the refund rules do not apply to it, and we owe you
nothing for it. The same is true of anything else you and another user agree on outside the
Service (goods, meetings in person, loans, gifts, investments): it is between the two of you,
and section 19 applies."

HA. Add at the end of section 14:

"14.4 **If you take payment outside Connect** for something section 14.1 covers, you owe us
the fee we would have kept if it had been paid on Connect (section 6.2), worked out on what
you were paid or, if we cannot find that out, on your price for the calls concerned. That is
an agreed price for the use you made of the Service, not a penalty, and it is in addition to
what section 17.2 allows.

14.5 **What is paid or agreed outside Connect is outside this agreement.** We give no refund,
keep no record and answer no bank for a payment that did not go through Connect, and we take
no part in any other deal between you and a person you met here (goods, meetings in person,
loans, gifts, work). Sections 18.1 and 18.2 apply to it."

Kept narrow on purpose: 14.4 reaches only what 14.1 already forbids (payment for a Connect
call, membership, contribution or tip). A wider ban on dealing with people met here would
count against "self-employed" (HA 3.3, 14.3). How Upwork and Fiverr word their own rule: not
read (both pages refused to be fetched).

### E20. The record of a call is unclear, or the Service fails in the middle of a call

**What can happen.** The video service drops for four minutes in the middle of a booked call.
Its messages arrive incomplete, so the record contradicts itself. In the code such a call
"needs review": a person decides, and if nobody does before the hold's end, nothing is charged
(`attendance/calc.ts`, `payments/rules.ts`). PT says this only for a call now (4a.5). And a
customer whom our own fault kept out of a booked call is still charged for the host's waiting
time (PT 4.1), with no named way to a refund; the host whose call was cut asks us for the
lost half hour.

**Covered today?** Weakly: PT 4.3 ("That record decides"), 4a.5, 9.5 ("the charge was a
mistake"); ToS 16.2, 17.1; HA 18.4.

**The clause.**

PT 4.3. Add after "That record decides the charge, unless you show that it is clearly wrong.":

"**Where the record is incomplete or contradicts itself** (for example after a fault of the
video service or of ours), a person at Connect decides what is charged from what the record
does show: anything from nothing to the price of the time you booked, never more. If no
decision is made before your bank's hold would run out, the hold is let go and nothing is
charged. Section 4a.5 says what applies to a call now."

PT 9.5. Replace "the charge was a mistake or a fraud;" with:

"the charge was a mistake or a fraud; a fault of the Service or of the video service kept you
out of the call or cut it short;"

HA 8.3. Replace "- we find that the charge was made by mistake, by fraud, or for a call that
broke the Community Rules;" with:

"- we find that the charge was made by mistake, by fraud, or for a call that broke the
  Community Rules, or that a fault of the Service or of the video service kept the customer
  out of the call or cut it short;"

HA. Add at the end of section 8:

"8.8 **When the Service, the video or the payment fails.** A call can fail to start, break off
or be cut short because the Service, the video service, Stripe or the internet failed, on our
side, yours or the customer's. You are then paid by the record, as for any call: for the time
the record shows (sections 4.2 and 8.1) and, where the record is incomplete, what a person at
Connect decides, from nothing up to the booked price (Payment Terms, section 4.3). We owe you
nothing for the time that was lost, for a call that did not take place, or for a customer you
might have kept; sections 16 and 17 of the Terms of Service apply. If a failure of ours kept
you out of a call, tell us: section 17.2a says how a stop that rests on it is looked at."

### E21. A customer spends more than he can afford

**What can happen.** A lonely man has call-now calls for six hours a night with one host: US
$40,000 in a month. His family says Connect watched it happen and should have stopped it. PT
4a.4 says "You choose no upper amount", ToS 16.4 that every decision to pay is his. Nothing
says that we may set limits and are not obliged to, or that we do not watch spending.

**Covered today?** Weakly: ToS 16.4; PT 4a.4; HA 4.6 (the host may not use "distress or
loneliness").

**The clause.** PT. Add after 1.6:

"1.7 **Limits, and no watch over your spending.** We may limit how much, or how often, you can
pay on Connect in a day or a month, refuse a card, a payment or a booking, or ask you to
confirm a card or your identity first, where we think it right for safety or against fraud.
We are not obliged to do any of this. **We do not watch how much you spend, with one host or
in all, and we do not judge whether you can afford it: that is yours to decide** (Terms of
Service, section 16.4). If you want to be sure nothing is charged, remove your cards under
"Your cards"."

**Risk that stays.** A regulator or a court looking at a plainly vulnerable person is not
bound by this. It is a point for the founder more than for the wording: a quiet upper limit
for one customer in one month would do more than any clause.

### E22. What a hold costs the customer at his bank

**What can happen.** Ben books with a debit card. The US $300 hold takes the money out of his
account two days before the call; his rent bounces and his bank charges US $35. Or he fixes a
failed card with a second one and sees two pending amounts for five days. He asks Connect to
pay the fees.

**Covered today?** Weakly: PT 3.3 (a hold is not a charge; the bank decides how fast it
shows), 6.6 (two amounts after a move); ToS 17.1.

**The clause.** PT 3.3. Replace:

"3.3 **A hold is not a charge.** A hold sets money aside on your card so that it can be charged
later. Your bank may show it as "pending". How long a bank takes to show a released hold as
gone is up to the bank."

with:

"3.3 **A hold is not a charge.** A hold sets money aside on your card so that it can be charged
later. Your bank may show it as "pending". How long a bank takes to show a released hold as
gone is up to the bank. While a hold stands you cannot spend that money, and on a debit card
it is taken out of what you can use. When a hold is placed anew (you fix a payment with
another card, a call is moved, a call now runs into a new part), your bank may show more than
one pending amount for a few days; only what these terms say is ever taken. **We are not
responsible for what a hold costs you at your bank:** a fee, interest, an overdrawn account,
or another payment of yours that your bank refuses meanwhile. Use a card that has room for
it."

### E23. Another currency: a refund is worth less, a take-back costs more

**What can happen.** Ben in London pays US $500; his bank takes £402 and a 3% fee. A week
later he is refunded US $500; the rate has moved and he gets £391, and the fee stays with the
bank. He asks Connect for £23. On the host's side: Ana in Poland received 1,950 złoty for a
share of US $480; when a dispute is lost four months later, taking US $480 back costs her
2,060 złoty.

**Covered today?** Weakly: PT 1.3 (the bank converts, for a charge); HA 7.5 (Stripe converts,
for a payout). Neither speaks of money going back. (For the six countries HA 21.8a already
says it, the other way round.)

**The clause.**

PT 1.3. Replace:

"1.3 Prices are in US dollars. If your card is in another currency, your bank converts the
amount and may charge you for that. We do not control it and do not receive it."

with:

"1.3 Prices are in US dollars, and so is every hold, charge and refund. If your card is in
another currency, your bank converts each of them at its own rate of that day and may charge
you for it. We do not control that and do not receive it. A hold can therefore show as a
slightly different amount from the charge that follows. **A refund gives back the US dollar
amount: if the exchange rate has moved, or your bank keeps its charge, you may get back less
of your own money than left your account. That difference is not ours to make up.**"

HA 7.5. Replace:

"7.5 **Other currencies.** If your bank account is not in US dollars, Stripe converts the money
at its own rate when it pays you. We do not control that rate."

with:

"7.5 **Other currencies.** If your bank account is not in US dollars, Stripe converts the money
at its own rate when it pays you. We do not control that rate. What you owe us (section 9) is
owed in US dollars. When it is taken from your payout account or your bank, Stripe converts it
at its rate of that day, and if you need more of your own money to pay it back than you
received, that difference is yours. Section 21.8a says what applies to a host of section 21
instead."

### E24. Clocks, time zones and summer time

**What can happen.** Ben books "Sunday 3:00 PM" with a host in London. That night the clocks
change in the United States but not yet in Britain; his own calendar entry, typed by hand,
now shows the wrong hour, he joins an hour late and is charged for the host's waiting time.
Or he presses "Cancel" at what his phone shows as 2:59 PM; the server receives it at 3:00:04
and the late charge applies. No document says whose clock counts. Nothing in any of them
mentions a time zone.

**Covered today?** No. (ToS 16.2 covers reminders that fail to arrive; PT 12.3 names universal
time for one deadline only.)

**The clause.** PT. Add at the end of section 14:

"14.4 **Clocks, time zones and deadlines.** A call is fixed for one moment in time. The
Service shows that moment in a time zone it names. If your device, your own calendar or a
reminder shows another hour (because you travelled, your device is set to another zone, or
the clocks changed for summer or winter time where you or the host live), the moment itself
has not moved, and the Service's page is what counts. Every time limit in these terms (the
time for free cancelling, the 24 hours for a refund request, the days of a hold, the end of a
membership month, the 14 days of section 10.2) is counted by the Service's own clock, to the
second, and an action counts at the moment the Service receives it, not when you pressed or
sent it. Being there at the right moment, and acting before a time limit, is your part."

Checked: times are stored as moments and shown with the zone's name (plans 58 and 148, #406);
deadlines are compared on the server, with a cushion of 3 minutes in the person's favour for a
refund request (`DEADLINE_CUSHION_MS`), which the clause does not promise. The Payment Terms
apply to hosts too (HA 1.2), so no second clause is needed there.

### E25. The customer could not cancel in time, or "cancelled" by message

**What can happen.** Ben wants to cancel 20 minutes before the free time ends; Connect is down
for half an hour. Or he writes to the host in a message, "can't make it, sorry", and thinks
that is a cancellation. Either way the full booked price is charged, and he blames Connect.

**Covered today?** No. (PT 6.1 gives the rule, not the way; PT 9.5 lets us refund a charge
that "was a mistake".)

**The clause.** PT 6.1. Add after "You are shown this rule, with the exact time, before you ask
for the call.":

"**How you cancel.** You cancel with the button on the call's page. A message to the host, or
an email to us, is not a cancellation. A cancellation counts at the moment the Service
receives it (section 14.4). If the Service was not working and you could not cancel in time,
write to [SUPPORT EMAIL] at once and say when you tried: we may treat your cancellation as in
time, and whether we do is our decision (section 9.5)."

(If E24 is not taken, drop "(section 14.4)".)

### E26. A wrong number on the earnings page; money that reached a host by someone's mistake

**What can happen.** A fault shows Ana "US $1,840 ready" where US $184 is right; HA 12.3 says
"for what is yours and what you can collect, your earnings page and your statements are what
counts", so she claims the US $1,840. Or Stripe pays her bank twice by its own error: HA 9.3
covers only "any amount we paid you by mistake".

**Covered today?** Weakly: HA 7.6 (she must tell us within 60 days; nothing about our own
right to correct), 9.3, 12.3.

**The clause.**

HA 7.6. Replace:

"7.6 **Check your earnings.** Tell us within 60 days if you think a payment to you is wrong or
missing. After that we may treat the record as correct, unless the law gives you longer."

with:

"7.6 **Check your earnings.** Tell us within 60 days if you think a payment to you is wrong or
missing. After that we may treat the record as correct, unless the law gives you longer. We
may correct an error in your earnings page, in a statement or in a payment at any time, in
either direction, and we tell you when a correction changes what you can collect. An amount
shown by error is not owed to you because it was shown."

HA 9.3. Replace "any amount we paid you by mistake;" with:

"any amount that reached you by a mistake of ours, of Stripe or of a bank (for example a
payment sent twice, or a share worked out too high);"

### E27. The host expects money that these rules never charge

**What can happen.** Ben cancels ten minutes before the call, far too late. Ana reads HA 8.1:
"a customer who cancels later pays the full booked price, and you are paid your share of it".
But the call was booked five days ahead and the hold was due only two days before; or the
hold had failed and he had until the evening to fix it. PT 6.1 says: "If the price had not
yet been held on your card, nothing is charged." The code agrees (`cancellationOutcome`:
"Without a hold there is nothing to charge"). HA 8.1 leaves it out. The same for a charge
under US $0.50, which PT 4.3 never takes.

**Covered today?** Weakly: only on the customer's side (PT 6.1, 4.3), which HA 8.1 makes
binding on her "in particular" with a sentence that says the opposite.

**The clause.** HA 8.1. Replace:

"- a customer who cancels later pays the full booked price, and you are paid your share of it
  (not while your hosting is stopped: sections 17.2a and 17.2b);"

with:

"- a customer who cancels later pays the full booked price, and you are paid your share of it
  (not while your hosting is stopped: sections 17.2a and 17.2b). **Only money that was already
  held on the customer's card can be charged for a late cancellation:** if the price had not
  yet been held when they cancelled, nothing is charged and you are paid nothing;
- an amount below the smallest charge a card payment allows (US $0.50) is not charged, and
  you are paid nothing for it;"

### E28. A cent of rounding, a fee as large as the charge, the card's country

**What can happen.** After a part refund Ana's share is one cent less than her own sum. On a
charge of US $0.60 the fee (4.9% plus 30 cents) is 33 cents, and with a tip of US $2.00 at a
low price the share is small; she asks where it is written that the fee can be most of a
payment. A customer's card of a United States bank is reported by Stripe as foreign, and she
pays 1.5% more.

**Covered today?** Weakly: HA 6.1 and PT 1.4 ("rounded to the nearest cent", for the price
only); HA 6.2 (the rates, not how they are rounded or who says where a card is from).

**The clause.** HA 6.2. Replace "The rest is your share. Your page for earnings shows the split
for every payment." with:

"The rest is your share. Your page for earnings shows the split for every payment. The
percentages are added together and the fee is rounded once, to the nearest cent; after a part
refund your share is rounded to the nearest cent and the fee is the rest. On a very small
charge the fee can be most or all of the amount, and your share can be nothing; it is never
less than nothing. Whether a card was issued outside the United States is what Stripe tells us
about that card, and its answer decides. Where the Service's sum and your own differ by a
cent because of rounding, the Service's sum decides."

Checked against `splitCharge` and `splitAfterRefunds` in `src/lib/payments/pricing.ts`: the
percentages are added first and rounded once (halves up); the fee is never more than the
charge; after a refund the share is rounded and the fee is the remainder.

### E29. Money, gifts or threats in exchange for a rating, a report or a refund

**What can happen.** A customer writes: "Refund me, or I give you one star and report you."
Or a host offers her regulars a free ten minutes for five stars, or a customer offers a tip
for a "good word". HA 12.1 forbids the host to ask "for a rating in exchange for anything".
The customer is bound by nothing of the kind, and neither side is forbidden to threaten.

**Covered today?** Weakly: HA 12.1 (hosts only); ToS 9.1 (a report must be true); Community
Rules 5 ("No tricks to get money").

**The clause.** ToS 8.2. Add before "- use the Service to send unwanted advertising; or":

"- offer, ask for, give or accept money, a refund, a tip, a gift, a lower price or anything
  else in exchange for a rating, a report, or the taking back of one; or threaten a low
  rating, a report or a bank dispute to get a refund, a lower price or anything else;"

### E30. Fines the card companies put on Connect because of one host

**What can happen.** One host draws twenty bank disputes in a month. Beyond each bank's fee,
the card companies' monitoring programmes charge Connect per dispute, and Stripe passes the
charge on. HA 9.2 gives us "that fee" only, the bank's own dispute fee.

**Covered today?** Weakly: HA 9.2; HA 18.2 (losses from her breach, "if someone makes a claim
against us").

**The clause.** HA 9.2. Replace "in which case you owe us that fee too." with:

"in which case you owe us that fee too, and any fine or extra charge that a card company or
Stripe puts on us because of disputes or fraud on your payments."

### E31. The price changes between the request and the host's yes

**What can happen.** Ben asks for 30 minutes at US $40. Before accepting, Ana raises her price
to US $80, then accepts, and expects the new price. The code keeps the price the customer saw
(`bookings.ts`: the price is compared with what he was shown and written on the request). PT
1.4 says so to the customer; HA 6.1 says only "Calls already booked keep their price", and a
request is not yet booked.

**Covered today?** Weakly: PT 1.4, through HA 8.1.

**The clause.** HA 6.1. Add after the first "Calls already booked keep their price.":

"A request keeps the price and the cancelling rule the customer was shown when they sent it:
if you accept it, you accept that price, also if you have changed yours since."

### E32. A host presses the wrong answer to a refund request

**What can happen.** Ana means "charge in full" and presses "charge nothing" for a US $600
call. The hold is let go at once and cannot be placed again. She asks Connect to charge the
customer after all, or to pay her.

**Covered today?** No. (HA 8.2 lists her three answers; nothing says an answer stands.)

**The clause.** HA 8.2. Add at the end:

"An answer you give, and a refund you give from your earnings page, is final: money that was
let go or given back is not charged again, also if you pressed the wrong button."

### E33. A card used without its owner's yes

**What can happen.** A student books calls with his father's card. The father sees the
statement and has the bank take US $700 back. The host owes her share back (HA 9.2), Connect
bears the fee. PT 2.2 has the student's word that the owner allowed it, but no sentence that
he owes anything if that was untrue; ToS 18.1 reaches only "a claim against us".

**Covered today?** Weakly: PT 2.2 (last sentence); ToS 6.3, 18.1.

**The clause.** PT 2.2. Replace "**You confirm that the card is yours, or that its owner allows
you to use it for this.**" with:

"**You confirm that the card is yours, or that its owner allows you to use it for this.** If
that is not so, you owe the host and us what it costs: the amount a bank takes back, and the
bank's fee for the dispute."

---

## For the founder: two points no clause can settle

- **Refunds cost Connect money each time.** HA 6.5 gives the whole fee back on a full refund
  made after the money was taken, and the code does so (`splitAfterRefunds`). Stripe keeps its
  own charge for the payment. A clause saying "the payment processing fee is not given back"
  would not be true to the app today, so none is proposed; E3 takes that cost back only for
  payments that were not real.
- **A reserve and a spending limit** (E12, E21) are rights in these clauses and nothing more.
  Both would need to be built to help.

## Covered already

Tested and found clearly covered. One line each, with the clause.

1. Charged too much or twice by our error: PT 14.1 (kept in E7).
2. A customer goes to the bank after a refund, or gets both: PT 9.6a (widened in E18).
3. A refund to a closed card: PT 9.6 (another way to pay, after proof of who paid).
4. A refund that can never be paid: PT 9.6; HA 8.5 (unclaimed-property law; never ours).
5. A card fails after a call now: PT 4a.6, 4a.7; HA 8.7 (the host carries it; no new calls).
6. A stolen card, or a child using a parent's account: ToS 3.2, 6.3; PT 2.2; the take-back
   falls on the host, HA 9.2 (E33 adds the claim against the user).
7. A hold cannot be placed before a call: PT 3.4 (cancelled, nothing charged; cannot be joined).
8. A released hold still shows at the bank: PT 3.3.
9. A hold that would run out before a decision: PT 4.4, 9.1, 8.6 (taken earlier, or let go).
10. A call runs past its booked end: PT 4.1 ("never more than the price of the time you booked").
11. A call now runs on and on: PT 4a.1, 4a.4 (6 hours, 24 times the price for 15 minutes).
12. The call screen showed no clock or a wrong one: PT 4a.4; ToS 17.6 (the record decides).
13. The bank does not answer in time during a call now: PT 4a.5, 4a.6.
14. A dropped connection ends a call now: PT 4a.1 (30 seconds; nobody's fault).
15. A connection grade that was wrong: PT 9.3; HA 8.3 (a person looks within 14 days).
16. A bank dispute after the host collected: HA 9.1 to 9.4 (14 days' notice; never more than
    the bank took), HA 21.8 for the six countries.
17. A dispute or refund after the host closed her page: HA 17.8; ToS 24.3.
18. Earnings never collected: HA 7.7 (sent after 90 days; unclaimed-property law).
19. A payout the bank sends back: HA 7.7 (told by email, tried again); E6 adds the cost.
20. Stripe will not open or keep a host's account: HA 2.3, 17.2.
21. A host moves to another country: HA 2.2, 21.9 (the old account stays for take-backs).
22. A country we can no longer pay: HA 2.2, 17.2 (last line), 7.7.
23. A tax the law makes us collect from now on: HA 16.2a; PT 13.1.
24. Tax forms, held-back tax, earnings held until forms come: HA 16.2.
25. Stripe changes its prices: HA 6.2, 6.4, 6.7, 21.3 (the difference is ours; 30 days' notice).
26. A promise of earnings nobody made: HA 3.8, 12.3, 18.5, 18.5a; ToS 1.6.
27. "Scheduled" and "earned" totals taken for money owed: HA 12.3.
28. A member when the host changes price or hours: PT 10.8; HA 10.5, 10.6.
29. Members when a host leaves, is closed, paused or stopped: PT 10.10, 10.11, 10.11a; HA
    10.7, 10.7a (unused time of the month paid back; the host's share of it is not yet hers:
    HA 10.4, 21.6).
30. A membership whose card fails: PT 10.9 (no member booking; paused after 7 days).
31. A membership treated as a balance or a gift card: PT 10.1.
32. A tip given by mistake or for the wrong amount: PT 11.3 (free to cancel until taken),
    11.5 (confirmed, twice from US $100), 11.6.
33. A contribution that bought nothing: PT 11.1.
34. Connect used to hold or move money: HA 5.5; PT 14.3.
35. A moved call and two pending amounts: PT 6.6.
36. The full price after ending early, after a late cancellation, after a block: PT 1.5, 6.1,
    6.1a, 8.3.
37. A price seen in a search engine, an AI answer or a link preview: ToS 5.3.
38. Connect fails to pass money on: ToS 5.2; HA 5.2 (the customer never pays twice).
39. A higher top price taken back: HA 6.1.
40. The exchange rate moves before a refund, six countries: HA 21.8a; money waiting 75 days:
    HA 21.7.
41. New terms and a call already booked: PT 15; HA 6.7, 19.2; ToS 23.3.
42. A host presses "give the money back" in a dispute and regrets it: HA 9.1 ("your share of
    that payment is gone").

## Sources read

**In the repository.** `src/legal/documents/payment-terms/2026-12-23.ts` and
`host-agreement/2026-12-23.ts` in full; `terms-of-service/2026-12-23.ts` sections 1 to 6, 8,
9, 16 to 19 and 21 to 26; `community-rules/2026-12-23.ts` (the money rules, by search);
`docs/legal/README.md`; `docs/legal/lawyer-review-2026-12-23/README.md` and
`g8-core-protection-clauses.md` (C11). Code: `src/lib/payments/pricing.ts`, `rules.ts`,
`owed.ts`, `owing.ts`, `pay-after.ts`, `payout-came-back.ts`, `own-money.ts`, `take.ts`,
`fee-parts.ts`, `hosts.ts`; `src/lib/disputes/rules.ts`, `takeback-rules.ts`,
`owed-by-hand-rules.ts`; `src/lib/booking/bookings.ts` (price at the request, no booking with
oneself); `src/lib/attendance/calc.test.ts` (a record that needs review). Plans: the titles of
all, and 42 and 83 by search.

**Other companies' terms, opened and read.**

- Airbnb Payments Terms of Service (last updated 5 February 2026), sections 3.9, 3.10, 5.2,
  5.3.1, 5.4, 7: <https://www.airbnb.com/help/article/2909>. Only the first third of the page
  was read.
- Patreon Terms of Use (last updated 27 May 2026), "Payments", "Tax", "Fees":
  <https://www.patreon.com/policy/legal>. ("If your balance becomes negative, we reserve the
  right to recover those funds from future payments"; "may also block or withhold access to
  these funds".)
- Stripe Services Agreement (last modified 28 September 2026), sections 7.2, 7.4, 7.5:
  <https://stripe.com/legal/ssa>. Stripe may "deduct, recoup or setoff" and debit the user's
  bank account; the first two thirds of the page were read.
- Stripe Connected Account Agreement (last updated 18 November 2025), sections 2, 4.2, 5:
  <https://stripe.com/legal/connect-account>.

**Law, read through a search summary and not at the source.**

- Recoupment and the automatic stay; Reiter v. Cooper, 507 U.S. 258 (1993):
  <https://www.justice.gov/archives/usam/civil-resource-manual-67-setoff-and-recoupment-bankruptcy>.
- Blocked property: 31 C.F.R. 501.603 <https://www.law.cornell.edu/cfr/text/31/501.603>; the
  Treasury's question 32 <https://ofac.treasury.gov/faqs/32>.

**Not read (the pages refused).** Upwork's terms (<https://www.upwork.com/legal>), Fiverr's
payment terms, Etsy's payments policy.

**Not checked.** The card companies' rules on a late charge to a saved card (E7, E18) and on
asking a cardholder for money after a lost dispute (E5); the highest interest rate on a
business debt in each host country (E4); whether a state's money-transmitter rules care how an
agent of the payee keeps the money (E1); how Stripe treats a blocked balance (E11).
