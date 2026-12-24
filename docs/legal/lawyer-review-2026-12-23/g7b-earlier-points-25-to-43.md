# The earlier points, sections 25 to 43: what is still open

Written on 23 December 2026 as a follow-up to `docs/legal/lawyer-review-2026-12-03.md`. It
does not repeat that review. For each of sections 25 to 43 of `docs/for-the-lawyer.md` it says
three things: whether the answer of 3 December is really in the newest documents, what the
research of today settles where the review left a question open, and what is still open.

This is research by a helper, not advice from a licensed lawyer. No company is formed, every
agreement is a draft, and none is in force. "Not checked" beside a point means that no source
was opened for it today.

The newest versions read for this file: Terms of Service 2026-12-17 (ToS), Payment Terms
2026-12-20 (PT), Host Agreement 2026-12-21 (HA), Privacy Policy 2026-12-24 (PP), Community
Rules 2026-12-03 (CR), Face Check Notice 2026-12-03.

**The five findings that matter most** (each is explained in its section):

1. Two sentences about "End call now" are no longer true (PT 8.3, ToS 7.5), and the costliest
   rule of the app is now told once, folded away (sections 25 and 40).
2. The list of steps the Service takes by itself is no longer complete (ToS 9.3a and PP 3;
   section 26).
3. The EU's Platform Work Directive, read at the source, says that a person, not a program,
   must decide to restrict or suspend an account. If it covers hosts, the automatic pauses may
   not run for hosts in the EU (sections 26 and 43, point 15).
4. Counting page visits the way it is built needs consent in the United Kingdom and, on the
   European data protection board's reading, in the EU. The review said no banner was needed.
   The founder's choice to keep the counting switched off is the right one (section 39).
5. The consent to the hidden member now rests on the Terms alone, because the line before a
   call was removed. The Terms can carry it, with two small changes (section 42).

---

## 25. "End call now"

**The question.** The review said the charge for the whole booked time stands because the
customer "is told three times and confirms". Is that still so, and do the documents say what
the app does today?

**The answer.** No longer, on both counts. Since 11 December a press on "End call now, for
both." ends the call at once, with no second question (`docs/for-the-lawyer.md`, section 69).
Since 14 December the rule itself sits under "Full details" on the booking page
(`src/lib/booking/book-words.ts`), and there is no tick box any more (plan 121). So the
customer is told once, in a folded place, and confirms nothing at the press. Two sentences in
the documents still describe the old screens and must be changed. The charge itself can still
stand, because Payment Terms 1.5 makes it the price of the reserved time and not a penalty,
but the proof that he was plainly told is thinner than the review assumed. The documents can
take over part of that work: the rule belongs in the short version at the top of the Terms,
which is the first thing a person sees of the agreement he accepts at sign-up.

**The law.** Stripe's own guide to bank disputes says what a card company looks at when a
customer says a service was cancelled or not received: the business's cancellation or refund
policy as the customer was given it, and an explanation of how and where he was given it
before the purchase. It also advises to disclose that policy clearly before the purchase
(Stripe, "Dispute reason code categories", read 23 December 2026). A rule under "Full details" on the page where he books is a disclosure
before purchase; a rule in view would be a stronger one. The rules the review named for this
point (California Civil Code § 1671; UK Consumer Rights Act 2015, Schedule 2; ParkingEye v.
Beavis) were not opened again today: not checked.

**Changes to the agreements.**

1. Payment Terms 8.3. Replace
   > You are told this when you book, and the Service says it again and asks you to confirm before the call is ended.

   with
   > The booking page says this before you book. The Service does not ask you again at the press: "End call now" ends the call at once.

2. Terms of Service 7.5. Replace
   > you are told this when you book and again before the call is ended.

   with
   > the booking page says so before you book, and "End call now" ends the call at once, with no second question.

3. Terms of Service, "The short version". Add after the bullet "**Calls are not recorded by us,
   and you may not record them.**"
   > - **If you end a booked call yourself with "End call now", you pay for your whole booked time** (Payment Terms, section 8).

**Risk that stays.** The founder decided both changes of the screens (no second question; the
rule folded). The law does not forbid either. The risk is in the proof: a customer who ends a
60-minute call in its second minute and is charged for all of it is the most likely bank
dispute in the app, and the answer to the bank now rests on one folded line and on the Terms.
In the UK and the EU a term about price escapes the fairness test only if it is plain and
prominent (not checked at the source today); a folded line is weak there.

**For the founder.** One short line in view on the booking page ("End the call yourself and
you still pay for the whole time") would restore most of the protection. No law demands it, so
it is your choice. The review asked for it (its app list, point 2); it is still open, and the
app has since moved the other way.

## 26. An account paused by the app itself, and the rating average

**The question.** Is the review's answer in the newest documents, and do the European rules it
rested on really say what it said?

**The answer.** Mostly yes, with three corrections.

First, the list in Terms of Service 9.3a begins "Today the Service by itself:" and is no
longer complete. Since 3 December the app also stops a host's hosting after two missed calls
and when she is away (HA 17.2a, 17.2b), refuses a second account for one ID, blocks a person
who owes for a call, answers bank disputes, and sends silent hosts their earnings. The Privacy
Policy's list has four of these but not the two host stops. Both lists need the missing lines.

Second, the review said that "the rule that was reached, in general words" is a sufficient
reason for a pause. For a host in the EU that is a little too easy. The platform-to-business
rule asks for "a reference to the specific facts or circumstances, including contents of third
party notifications, that led to the decision", though "in a proportionate manner". Host
Agreement 17.4 already promises "the rule and the facts we relied on", so the document is
right. The pause email is close: it says that several people who paid for calls reported her
in a short time and that the app decided by itself. What it leaves out is what the reports
were about.

Third, the Platform Work Directive. Read at the source, it says: "Any decision to restrict,
suspend or terminate the contractual relationship or the account of a person performing
platform work or any other decision of equivalent detriment shall be taken by a human being"
(Article 10(5)). If it covers Connect's hosts, the automatic pauses may not run for hosts in
the EU. Whether it covers them is open: see "Risk that stays".

The United Kingdom rule was confirmed: Articles 22A to 22D of the UK GDPR are in force since
5 February 2026, and what they ask (the person is told, can give their side, can get a person
to look, can contest) is in ToS 9.3a and 22.10, HA 17.2 and PP 3.

**The law.**

- Regulation (EU) 2019/1150 (platform-to-business), read on EUR-Lex. It covers a host who
  lives in the EU and sells to customers there, wherever Connect sits (Article 1(2)), and a
  "business user" includes "any private individual acting in a commercial or professional
  capacity" (Article 2(1)). Reasons are owed "prior to or at the time of the restriction or
  suspension taking effect" (Article 4(1)); 30 days' notice before the whole service is ended
  (Article 4(2)); what the reasons must hold is in Article 4(5), quoted above; recital 22 adds
  "in a proportionate manner". The duties to run a complaints system and to name two
  mediators do not apply to a small company (Articles 11(5) and 12(7)). A change of terms
  needs at least 15 days' notice (Article 3(2)); HA 19.2 gives 30.
- Regulation (EU) 2022/2065 (Digital Services Act), read on EUR-Lex. Every service must put in
  its terms "information on any policies, procedures, measures and tools used for the purpose
  of content moderation, including algorithmic decision-making and human review" (Article
  14(1)). A statement of reasons for a restriction must include "information on the use made
  of automated means in taking the decision" (Article 17(3)(c)). Article 17 has no exemption
  for small companies; the complaints and out-of-court rules of Articles 20 and 21 do (Article
  19).
- Directive (EU) 2024/2831 (platform work), read on EUR-Lex. A "digital labour platform" is a
  service that, among other things, "involves, as a necessary and essential component, the
  organisation of work performed by individuals in return for payment" and uses automated
  monitoring or decision-making (Article 2(1)(a)). Recital 20 says organising work needs "at a
  minimum a significant role in matching the demand for the service with the supply of work",
  and that a service which only lets providers reach customers is not one. The rules on
  automated decisions cover people with no employment contract too (Article 1(2)). Article
  11 (written reasons, a review within two weeks) does not apply to people who are business
  users under Regulation 2019/1150 (Article 11(5)). Article 10(5) has no such exception.
  EU countries had to bring it into their laws by 2 December 2026 (Article 29). What each
  country did: not checked.
- GDPR Article 22 (read at gdpr-info.eu) and the UK Data (Use and Access) Act 2025, section 80
  (read at legislation.gov.uk): as the review said.
- Ratings in the United States. A term in a standard contract that stops or punishes a
  person's review is void (15 U.S.C. § 45b, read). ToS 4.8 says nothing stops an honest
  opinion. The FTC's rule on reviews forbids presenting shown reviews as most or all reviews
  when some were held back for being negative (16 C.F.R. § 465.7(b), read). Connect shows
  averages only and ToS 4.8 says "We do not remove or change a rating because it is low",
  which fits. If Connect ever removes ratings "given in revenge", it must do so by a test that
  does not depend on the rating being low.
- US state privacy laws on decisions by machine: California's new rules took effect on
  1 January 2026 (California Privacy Protection Agency, read). Whether Connect is large enough
  to fall under them, and what the other states ask: not checked.

**How others do it.** Uber's Community Guidelines (last changed 11 August 2025) say that each
city has a minimum average rating, that a person under it can lose access, that Uber tells a
person whose rating nears it, and that an account can be put on hold while a report is
looked at. They publish no number in that text. Patreon's Terms (27 May 2026) allow closing an
account at any time at Patreon's own discretion, with an appeal for a mistake. Connect's
documents are at least as careful as both.

**Changes to the agreements.**

1. Terms of Service 9.3a. Add after the bullet "decides some refund requests about a bad
   connection (Payment Terms, section 9.3)."
   > The Service also, by itself:
   >
   > - stops a host's hosting after two missed booked calls in a row, and when a host is away and requests go unanswered (Host Agreement, sections 17.2a and 17.2b);
   > - refuses an identity check with an ID that is already linked to another account;
   > - for a call that is paid for after it, does not let a person who still owes for such a call ask for or book a new one, and refuses some cards (Payment Terms, section 4a);
   > - answers a bank dispute with the records of the booking and the call, and stops new bookings and payments by that customer while the dispute is open;
   > - sends a host the earnings that are ready after 90 days without a sign of life (Host Agreement, section 7.7).
   >
   > The Privacy Policy, section 3, describes these steps.

2. Privacy Policy, section 3, "Steps taken without a person". Add after the bullet "**Someone
   else took a host's call:**"
   > - **A host who misses calls or is away:** a host's hosting is stopped when the host was not there for two booked calls in a row, and when the host has not opened Connect for 14 days and requests from three different customers ended unanswered in that time. The host is told by email and can start again with a button; after one more missed call only we can start it again (Host Agreement, sections 17.2a and 17.2b).

3. Host Agreement 17.7. Replace
   > we are willing to try to settle it with these mediators: [MEDIATOR 1], [MEDIATOR 2].

   with
   > we are willing to try to settle it with a mediator that you and we both agree on.

   The duty to name two mediators does not apply to a small company (Regulation 2019/1150,
   Article 12(7)), so the two blanks can go. If Connect grows past a small company (50
   people or 10 million euros a year, by the EU's definition, which was not opened today),
   the names must come back.

**Risk that stays.** Hosts in the EU from the first day, with automatic pauses switched on,
is a founder decision that carries a real risk under the Platform Work Directive. The argument
that Connect is not a "digital labour platform" is a fair one: Connect hands out no work, the
customer picks a creator by name, the host sets her own price and hours, and she brings her
own audience (HA 3.7). The argument the other way is also fair: Connect has a search and an
"Available now" row, takes the payment, rates hosts and pauses them by program, and the
directive counts payment handling and matching as signs of organising work. If a court or an
authority in an EU country takes the second view, the pause by program is unlawful there, and
Article 7(1)(b) (no automated processing of "private conversations") would also touch the
word filter on a host's messages.

**For the founder.** Two choices. (a) Before any real host in the EU can be paused: let the
program only propose a pause for EU hosts, and have a person press the button. The review
asked for this (its app list, point 19); it is not built. (b) Host Agreement 17.6 promises a
written answer "within 14 days". The law does not ask a small company for a fixed time. For
one person who answers everything, "we aim to answer within 14 days, and at the latest within
30" would be safer. I left it, because the review chose 14 days on purpose.

**What the app would need.** For a host in the EU, the pause email should also say what the
reports were about, in a few general words and without names or the number (Regulation
2019/1150, Article 4(5); Digital Services Act, Article 17(3)(b)). An email is not a screen, so
this adds no text to the app.

## 27. A paused account pauses its memberships

**The question.** Are the review's changes in, and was the sentence that "was not always
true" corrected?

**The answer.** The changes are in (PT 10.10 to 10.12, HA 10.7 and 10.7a, PT 11.7). The
untrue sentence is still there. A member whose own price is already lower than the host's new
price does not "pay less from your next month".

**The law.** Nothing new. A sentence in an agreement that promises a lower price than the
customer gets is the kind of statement a customer can hold a company to.

**Changes to the agreements.** Payment Terms 10.8. Replace
> If the host lowers the member price, you pay less from your next month.

with
> You never pay more than the host's member price: if the host lowers it below what you pay, you pay the lower price from your next month.

The same sentence in the app's own membership wording should follow with its next version
(the review's app list, point 18; still open).

## 28. The connection check in the phone apps sends the camera's picture

**The question.** The review said the Privacy Policy "already names the video service and that
it stores nothing". Does it describe this check?

**The answer.** Not quite. The Privacy Policy names the video service for calls (section
4.3), but no sentence says that the apps' own connection test sends the camera's picture. The
test is short, started by the person, and told on its screen, so the gap is small. One
sentence closes it.

**The law.** Apple asks that an app say clearly and completely what it uses the camera
for, and that there be consent and a clear sign when the camera is used to make a record (App
Review Guidelines 5.1.1 and 2.5.14, read 23 December 2026). The screen does both. The GDPR
duty to say what is collected and who receives it (Article 13) was not opened today: not
checked.

**Changes to the agreements.** Privacy Policy 2.2. Add after the bullet "**Connection
grades:**"
> - **The connection test:** when you test your connection yourself, the website sends a made-up test picture. A Connect app sends your camera's picture for a few seconds to the video service, into a test room that nobody else can enter. It is not recorded or kept, by us or by the video service for us, and the microphone is not used.

## 29. A time kept for one person, booked without a second yes

**The question.** Is the review's answer in the newest documents?

**The answer.** Yes. Host Agreement 4.10, Terms of Service 5.1 and 5.5 and Payment Terms 3.1
carry it. Nothing found that changes it.

**Changes to the agreements.** None: the documents already cover this (HA 4.10, ToS 5.5).

## 30. Settling money when a person deletes their own account

**The question.** Is the answer in the documents, and do the rules it rested on (unclaimed
property, what may be kept after deletion) hold at the source?

**The answer.** Yes, and the sources support it. Host Agreement 7.7 now says what a closed
account is sent, and 6.4 names the 25 cents for each send. Keeping her email address while
money is owed is covered by the GDPR's exception for legal claims. The founder's wish to hold
no postal address is workable under California's law as it reads today: the duty to write to
the owner before money goes to the state arises only "if the holder has in its records an
address for the apparent owner".

**The law.**

- GDPR Article 17(3) (read at gdpr-info.eu): the right to erasure does not apply where the
  data are needed "for compliance with a legal obligation" or "for the establishment, exercise
  or defence of legal claims".
- California Code of Civil Procedure §§ 1510, 1520 and 1522 (read at california.public.law,
  page checked 14 December 2026): three years; the notice condition quoted above, for $50 or
  more; money goes to California where the last known address in the holder's records is
  there, or where there is no address in the records and the holder is domiciled there.
- Texas v. New Jersey, 379 U.S. 674 (1965) (read at law.cornell.edu): a debt goes to the
  state of the creditor's last known address in the debtor's records; with no address, to the
  state where the company is formed, until another state proves a better right.
- Apple (developer support page on account deletion, read today): deletion removes the
  account and its data, except what the developer is required by law to keep, and the app
  must tell people what is and is not kept. Google Play (Play Console Help, read today): data
  may be kept for reasons such as security, fraud prevention or a legal duty, and the
  developer must tell users clearly. The delete screen and PP 7 do this.
- A customer's bank can usually dispute a payment within 120 days of it, counted from the day
  of the service where that is later, and the card networks' rules can allow more (Stripe,
  "How disputes work", read today).

**How others do it.** Airbnb's Payments Terms (5 February 2026), section 7, say only that
where it cannot pay out it may send the money to the authority the law names. Connect's 7.7
says the same thing more fully.

**Changes to the agreements.** None: the documents already cover this (HA 6.4, 7.7, 9.4,
17.8; PP 7).

**For the founder.** With no address on record, unclaimed money of every host goes to the
state where the company is formed. That makes the choice of that state (the blank "[STATE]" in
HA 7.7) a money decision. Delaware's rules were not read today (its site would not show
them): not checked.

## 31. Removing a person's details after they deleted their account

**The question.** Are the review's answers in the documents?

**The answer.** Yes, and one of them is now built: the Privacy Policy's "Kept longer while a
case is open" (plan 81) is the "keep this, there is a case" rule the review asked for. The
periods are still blanks with proposals (7 years for money records, 3 years for reports).

**The law.** The IRS asks a business to keep records for 3 years as a rule, 6 years where
income was left out, 7 years for a bad-debt claim, and employment tax records for at least 4
years (IRS, "How long should I keep records?", read today). So 7 years is the longest of the
US periods, not the usual one. It can be defended in the United States. For people in the UK
and the EU a shorter period would be easier to defend; which period each country's tax law
sets: not checked.

**Changes to the agreements.** None: the documents already cover this (PP 7 and 9). The
blanks stay for the lawyer and the accountant.

## 32. A host's earnings wait until she collects them, with no end date

**The question.** The review called this the point it "would change" and said no Stripe limit
was found for money in the platform's own balance. What holds today?

**The answer.** The founder changed the design on 4 December: a host who gives no sign of
life for 90 days is sent her money (section 32a). That answers most of the worry. One case is
left: a host who keeps signing in and never presses "Collect". Her money still waits with no
end date. On that case the review's reading of Stripe needs a correction. Stripe's page on
balances, under the heading "Hold funds", lists both ways of holding (in the platform's
balance, or in the host's Stripe balance) and then says that, for compliance reasons, funds
can be held for a time that depends on the country of the business: Thailand 10 days, United
States 2 years, all other countries 90 days. So the limit may well
apply to money Connect has not yet sent. Stripe must be asked.

**The law.**

- California Financial Code § 2010(l) (read at california.public.law): a payment is outside
  the money-transmission law where the one who receives it "is an agent of the payee" under "a
  preexisting written contract" and delivery to the agent "satisfies the payor's obligation to
  the payee". HA 5.1 and 5.2 and PT 1.1 say exactly this.
- 31 C.F.R. § 1010.100(ff)(5)(ii) (read at law.cornell.edu): a person is not a money
  transmitter who "Acts as a payment processor to facilitate the purchase of, or payment of a
  bill for, a good or service" by agreement with the seller, or who "Accepts and transmits
  funds only integral to the sale of goods or the provision of services".
- Stripe, "Understanding Connect account balances" and "Using manual payouts" (read today):
  the periods above; Stripe advises platforms not to hold funds without a clear purpose and
  to ask a legal adviser when unsure; and it says that it does not provide escrow services.

**How others do it.** Airbnb's Payments Terms 4.1 to 4.3 use the same agent wording: the host
appoints Airbnb Payments as her agent for collecting payment, and the guest's duty to the host
ends on payment. Fiverr's Payment Terms say that holding sellers' balances is done by its
payment providers and not by Fiverr.

**Changes to the agreements.** None: the documents already cover this. HA 7.7 lets Connect
send earnings sooner "where the law, Stripe or a bank requires it", so a shorter limit can be
switched on without a new version.

**Risk that stays.** Both exemptions describe someone who passes payments on. Money that sits
for a year at the owner's wish looks less like that. The 90-day send for silent hosts shrinks
this risk; the active host who never collects keeps it alive.

**For the founder.** Add one question to the letter to Stripe: "Does your holding period (90
days outside the United States, 2 years inside) also apply to money that waits in our platform
balance for a host?" If yes, the app would need to send every host's ready money by itself
before that time, whether or not she signs in.

## 32a. A silent host is sent her earnings after 90 days

**The question.** This section came after the review and was never answered. Its fourteen
points ask whether the send, the 25 cents, the email notice and the missing postal address
hold.

**The answer.** The design is sound and the words of Host Agreement 6.4 and 7.7 carry it. In
the order of the points:

1. *Does the send end Connect's duty?* Once the money is in her own payout account at Stripe,
   Connect has paid its debt, and 7.7 says "Money sent this way counts as collected". One
   sentence more makes that plain (below). If her bank then sends the payment back, the money
   sits in her Stripe balance, where Stripe's own limit applies (90 days outside the United
   States, 2 years inside). Whose report it would stand on after years: not settled; one more
   question for Stripe.
2. *After how long is unsent money reportable?* Three years in California for this kind of
   debt (§ 1520). Whether any state treats a self-employed seller's proceeds like wages: not
   checked. Until a company exists there is no "holder" but the founder in person, which is
   one more reason to form it first.
3. *What counts as a sign of life.* The list is on the careful side. Leaving out her emails
   can only mean she is paid sooner.
4. *One date for all her money.* Nothing forbids paying a person her own money early into the
   account she named.
5. *The letter, with no postal address.* California asks for the notice only where the holder
   "has in its records an address" (§ 1520), so with none in Connect's records no letter by
   post is owed there. Whether an address that sits at Stripe counts as being in Connect's
   records is not settled. Do not copy Stripe's addresses into Connect's database: that would
   decide the question against the founder's wish. Other states: not checked.
6. *What the email must say and when.* Not settled; for the accountant with the yearly look.
7. *The 25 cents.* California forbids a charge "imposed because of the inactive or unclaimed
   status" of money on its way to the state, and adds that a holder may not take a charge it
   would not have taken had the owner claimed the money (§ 1522). The 25 cents is neither: it
   is the same charge she pays when she presses "Collect" herself, it is taken only when money
   is really sent, and at 90 days nothing is near the state's three years. HA 6.4 says all of
   this. An amount of 25 cents or less that waits stays hers and would one day belong on a
   report like any other. The charge "for each send" to a closed account stands on the same
   reasoning.
8. *A host who owes Connect.* HA 9 lets Connect "take what you owe us from your later
   earnings before you collect them". What is then reported is what is left. Not checked in
   any state's law.
9. *The new words, and hosts under an older version.* The words are right. A silent host is
   by definition one who has not opened Connect, so she will not have accepted a later change
   to 7.7. Because nothing is in force yet, every real host will accept 7.7 at sign-up. Later
   changes to the 90 days should therefore be made only in her favour, or with the 30 days'
   email notice of HA 19.2.
10. *Holding other people's money.* See section 32.
11. *The date of last use.* It is in the Privacy Policy (2.2 and 7). Reading a host's address
    at Stripe for a report to a state is not described anywhere; if the founder ever does it,
    the Privacy Policy must say so first.
12. *The reminders.* Not counting Connect's own emails as her sign of life is right. The send
    email and the "could not send" email are about her money, not advertising, so they rightly
    go to a host who switched reminders off.
13. *The Terms' list of automatic steps* must name the send: it is in the change proposed in
    section 26. *A bounced email:* the contract asks nothing more; the money stays owed and the
    law on unclaimed property is the backstop. *Holding back tax:* for the accountant; not
    checked.
13a. *A payment the bank sends back:* as point 1. One notice is enough under the agreement.
14. *For the accountant:* unchanged.

**The law.** California Code of Civil Procedure §§ 1510, 1520, 1522; Texas v. New Jersey;
Stripe's holding periods: all as in sections 30 and 32. The E-SIGN Act's rules on electronic
notices protect consumers (15 U.S.C. § 7001(c), read today); a host is a business, so her
agreement in 7.7 to notices by email is enough as a matter of contract. It cannot replace a
letter that a state's law demands where an address is on record.

**Changes to the agreements.** Host Agreement 7.7. Add after "Money sent this way counts as
collected."
> From that moment it is in your payout account at Stripe, under your own agreement with Stripe, and no longer waits with us.

**For the founder.** Add to the letter to Stripe: "When a payout to a host's bank is returned
and the money sits in her Stripe balance, who reports it as unclaimed property if she never
corrects her bank details?"

## 33. A word filter that stops some messages

**The question.** Is the answer in the documents, and do the US and EU rules hold at the
source?

**The answer.** Yes. Terms of Service 7a.4 describes the filter and has the sender agree to
it, 7a.6 and 16.2 say it promises nothing, and the Privacy Policy lists it among the steps
taken without a person.

**The law.**

- 47 U.S.C. § 230 (read at law.cornell.edu): a service is not treated as the speaker of what
  users write ((c)(1)), and is not liable for "any action voluntarily taken in good faith to
  restrict access to" material it finds objectionable ((c)(2)(A)).
- Digital Services Act, Article 14(1), quoted in section 26: the terms must describe the
  tools used. ToS 7a.4 does.
- Apple's App Review Guideline 1.2 (read today) asks an app with users' content for four
  things: a way to filter objectionable material, a way to report, a way to block abusive
  users, and published contact details. The filter is the first of the four.
- EU secrecy of communications (Directive 2002/58/EC, Article 5(1), read on EUR-Lex): listening
  to or otherwise intercepting communications "by persons other than users, without the
  consent of the users concerned" is forbidden on public communications services. If Connect's
  messages count as such a service, the sender's agreement in 7a.4 is the consent, and a
  refused message never reaches the other person. Whether Connect is such a service at all is
  discussed in section 42.

**Changes to the agreements.** None: the documents already cover this (ToS 7a.4, 7a.6, 16.2;
PP 3).

## 34. Stand-in hosts: someone else takes a creator's calls

**The question.** The task said this feature "was not built" and asked for a few lines only.

**The answer.** Please check that statement: `plans/62-stand-in-hosts.md` says "All four parts
are built", the code is there (`src/app/face-check/`), and the newest Terms, Host Agreement
and Privacy Policy describe the report, the face check and the pause. The review's answers
are in those documents (HA 2.5, 2.7, 7.4, 8.3; ToS 4.4, 4.5, 7.2, 7.6; PP 4.2). I did no new
research on it, as asked. Three things of the review are still open: Stripe's written yes to
fetching the ID picture for the face check; the "say no and still enter" rule for Iceland,
Liechtenstein, Norway and Switzerland (the Face Check Notice of 3 December still says
"European Union or the United Kingdom"); and Amazon's two blanks. One new point from today's
reading: if the Platform Work Directive covers hosts (section 26), its Article 7(1)(f) forbids
using face data "to establish that person's identity by comparing that data to stored
biometric data of natural persons in a database". Comparing a host with her own ID picture
only is arguably not that; not checked further. Illinois' face-data law and Stripe's identity
terms: not checked today.

**Changes to the agreements.** None proposed here.

## 35. Small points from the walk of the phone apps

**The question.** Is anything of the review's answer still open?

**The answer.** No. The one open item was a sentence of its own for the tick box of a kept
time; the tick boxes were removed on 14 December (plan 121), so the point is gone. ToS 5.5
still says that booking a kept time fixes the call.

**Changes to the agreements.** None: the documents already cover this (ToS 5.5, 9.2).

## 36. A card typed in again is kept until the call is over

**The question.** Is the review's answer in the documents after cards became saved cards?

**The answer.** Yes. Payment Terms 2.2 and 2.2a now cover saved cards as a whole and keep the
special case: a card put in after another failed "is kept for that call only". Whether a
saved card without a tick box holds is another helper's subject (section 76 of the file).

**Changes to the agreements.** None: the documents already cover this (PT 2.2, 2.2a).

## 37. Projects are switched off, and the agreements still describe them

**The question.** Is the review's answer in the documents?

**The answer.** Yes: ToS 4.9 ("not every feature is always offered") and the heads of PT 11
and HA 11. The same answer covers visit counting, which is described and switched off; one
small wording change for it is in section 39.

**Changes to the agreements.** None: the documents already cover this (ToS 4.9).

## 38. A host's link shows as a card

**The question.** Do the three documents say the same thing about what the card carries?

**The answer.** No. The Terms say the card carries "name, photo, confirmed account, price",
which is what the app sends. The Host Agreement and the Privacy Policy say "name, photo and
description", and leave out the price and the account name. The host's permission in HA 13.1
is what Connect relies on, so it should name what is really sent.

**The law.** Nothing new. A permission covers what it names.

**Changes to the agreements.**

1. Host Agreement 13.1. Replace
   > other apps make a small card of it with your name, photo and description and may keep their own copy

   with
   > other apps make a small card of it from the public details of your page (name, photo, confirmed account, price) and may keep their own copy

2. Privacy Policy 4.1. Replace
   > the app it is shared in fetches the host's name, photo and description from us to show a small card

   with
   > the app it is shared in fetches the public details of the host's page (name, photo, confirmed account, price) from us to show a small card

## 39. Counting visits to a host's page

**The question.** The review said no consent banner is needed because "Nothing is stored on,
or read from, the device". Does that hold at the source? And was the founder right to leave
the counting off?

**The answer.** It does not hold in the United Kingdom, and it is doubtful in the EU. The
founder's choice to leave it off is right. In the United States nothing stands in the way.

*United Kingdom.* Since 5 February 2026 the rule is wider than cookies. The new regulation 6
says that storing or gaining access to information in a device "includes a reference to
collecting or monitoring information automatically emitted by the terminal equipment". An
internet address and a browser's name are such information, and the count is made from them.
There is a new exception for statistics, with a notice and a way to object, but it says in so
many words that it "does not include a reference to collecting or monitoring information
automatically emitted by the terminal equipment". So the count as built needs consent in the
UK.

*European Union.* The data protection board's guidelines of 16 October 2024 read the cookie
rule the same wide way: a script that tells the browser to send information is "gaining
access"; so is using the browser's name from the request; and an internet address counts
unless the service "can ensure" that it does not come from the user's own device. The website
sends its count by a small script and mixes the internet address and browser name into the
mark. On that reading the rule applies. The guidelines do not say whether an exemption fits;
counting for a host's statistics is not "strictly necessary" for a page the visitor asked for.
Some countries exempt simple visitor counting: not checked.

*The time zone (section 41)* falls under the same rule and passes it: see there.

**The law.**

- Privacy and Electronic Communications Regulations 2003, regulation 6 and Schedule A1, as
  put in by the Data (Use and Access) Act 2025, section 112 and Schedule 12 (read at
  legislation.gov.uk; in force 5 February 2026).
- Directive 2002/58/EC, Article 5(3) (read on EUR-Lex): storing or gaining access needs
  consent, except for "the sole purpose of carrying out the transmission" or where "strictly
  necessary" for a service "explicitly requested by the subscriber or user".
- European Data Protection Board, Guidelines 2/2023 on the technical scope of Article 5(3),
  version 2.0, 16 October 2024 (the text read; paragraphs 32 to 33, 43, 51 to 56).
- The UK regulator's own guidance: its website refused automated reading: not checked.

**Changes to the agreements.** Privacy Policy 2.2, "Visits to a host's page". The policy says
the count happens; today it does not. Replace
> When you open a host's page, we count the visit, so that the host can see how many visits their page had.

with
> Where we have switched this on, we count the visit when you open a host's page, so that the host can see how many visits their page had.

**Risk that stays.** None while the switch is off.

**For the founder.** Three ways to switch it on later. (a) United States visitors only: no
change needed. (b) Everywhere, without consent: count plain page loads on the server and drop
the "once a day" mark, so that nothing from the device is used beyond the request for the page
itself. The numbers get rougher (a person who opens the page five times counts five times).
(c) Everywhere as built: ask UK and EU visitors for consent first, which means a banner. I
would take (a) or (b).

**What the app would need.** Only if the count is switched on for visitors in the UK or the EU
as built: a consent question before the count (PECR regulation 6; Directive 2002/58/EC,
Article 5(3)).

## 40. The booking page folds most of its points

**The question.** The review said folding is enough for most points, but that the cost of
"End call now" should stay in view. What happened since?

**The answer.** The line was not brought back; more was folded (14 and 21 December), and the
tick box is gone. See section 25, which has the document changes. The review's second point
(keep a dated picture of the page for each layout) matters more now that there is no tick to
record: the proof of what a customer was shown is the layout of the day.

**Changes to the agreements.** None beyond section 25.

**For the founder.** Keep a dated screenshot of the booking page, with "Full details" open and
closed, each time its layout changes. It costs nothing and is the first thing a bank or a
court asks for.

## 41. The time zone read from the browser or the phone

**The question.** Does reading the time zone need consent after all, given section 39?

**The answer.** No. It is "access" in the wide sense of section 39, but it is needed to show
call times correctly to a person who is signing up to book calls, which is the exemption for
what is "strictly necessary" for a service the person asked for (Directive 2002/58/EC, Article
5(3); UK Schedule A1, paragraph 4, "strictly necessary for the provision of an information
society service"). Privacy Policy 2.1 says it is read and can be changed.

**Changes to the agreements.** None: the documents already cover this (PP 2.1).

## 42. A hidden member in every call, and a refund the app decides by itself

**The question.** The review said the hidden member is lawful and that people are told "in
three places... Keep all three". On 16 December the founder removed the third, the line
before a call. Are the two agreements enough, in every US state looked at, and in Europe?

**The answer.** In the United States, yes, with two small changes to the Terms. The laws on
listening in protect what is said and shown, and the hidden member receives none of it. For
the states that ask for everyone's consent, consent given in the Terms before any call is
consent, as long as it comes before the measuring and not after. What the removed line added
was a reminder at the moment of joining. The law does not ask for that where nothing of the
conversation is taken.

**The law.**

- Federal (18 U.S.C. §§ 2510 and 2511, read at law.cornell.edu): to "intercept" is to acquire
  "the contents" of a communication, and contents are "any information concerning the
  substance, purport, or meaning of that communication". A grade of the connection is none of
  these. One party's consent is enough in any case (§ 2511(2)(d)).
- California (Penal Code §§ 631, 632, 638.50, 638.51, read at california.public.law): § 631
  is about learning "the contents or meaning" of a message without the consent of all; § 632
  about recording or eavesdropping on a confidential communication. Neither fits. § 638.51
  covers a device that records "dialing, routing, addressing, or signaling information... but
  not the contents"; a provider may use one to operate, maintain and test its service, and
  "If the consent of the user of that service has been obtained". ToS 7.3 is that consent.
  A new law, SB 690, signed on 30 September 2026, lets only the Attorney General sue a
  private company over § 638.51 for conduct on a website or app, and leaves §§ 631 and 632 as
  they are (as reported by Morgan Lewis on 1 October 2026). Other law firms give 1 January
  2027 as its start. The bill text itself was not opened.
- Consent must come first. In Javier v. Assurance IQ (9th Cir., 31 May 2022, a memorandum
  that binds no other case, read from the court's own file) the court held that § 631 needs
  prior consent and that agreeing to a privacy policy after the capture does not count. Every
  real user will accept ToS 7.3 at sign-up, before any call.
- Illinois (720 ILCS 5/14-2(a)(3), read at ilga.gov) forbids intercepting "in a surreptitious
  manner, any private electronic communication" without the consent of all parties. A hidden
  member is surreptitious, so here the consent in the Terms does real work.
- Washington (RCW 9.73.030, read) forbids intercepting or recording a private communication
  without everyone's consent. Florida (§ 934.02, read) defines contents as the federal law
  does. Pennsylvania and Massachusetts: not checked.
- The cases on software from another company in a website chat (whether the vendor is a
  "third party" or a "tool"): a law firm's note on Thomas v. Papa John's (9th Cir. 2025)
  says a party to a conversation cannot eavesdrop on itself (Crowell, 26 June 2025, read).
  The Ninth Circuit has not settled the vendor question; the decisions themselves were not
  read: not checked. It matters little here, because the hidden member takes no content.
- The video service: LiveKit's terms (last updated 19 November 2026, read) say it takes no
  right in customers' data and does not use it to train models.
- Europe (Directive 2002/58/EC, Articles 5 and 6, and Directive (EU) 2018/1972, Article 2,
  read on EUR-Lex). The review left this "not checked". If Connect's calls are an
  "interpersonal communications service" (a service that "enables direct interpersonal and
  interactive exchange of information... between a finite number of persons"), the secrecy
  rules apply to Connect itself. The definition leaves out a service where talking is "merely
  a minor ancillary feature", and on Connect the call is the product, so it may well be in.
  Then the grades are "traffic data", which the provider may process where "necessary for the
  purposes of subscriber billing" for as long as "the bill may lawfully be challenged"
  (Article 6(2)), and must tell users which data and for how long (Article 6(4)). Working out
  a refund is billing; the Privacy Policy names the grades and their 60 days. So the review's
  guess holds. Being such a service would bring other duties in the EU that nobody has looked
  at: not checked.
- The refund decided by the app: GDPR Article 22 and UK Articles 22A to 22C allow it with the
  safeguards the documents give. The host's notice carries the 14 days
  (`src/lib/quality-member/words.ts`); the review's wish that it also carry the 30 days is
  still open and small.

**How others do it.** Zoom's Privacy Statement (7 December 2026) lists performance data
and device details among what it collects in meetings and tells people in the statement only,
with no question at the moment of joining. That is the pattern Connect now follows.

**Changes to the agreements.**

1. Terms of Service 7.3. Replace
   > **By starting or joining a call you agree to this.**

   with
   > **You agree to this when you accept these Terms and each time you start or join a call, for us and for the video service that carries the call for us.**

2. Terms of Service, "The short version". Add after the bullet proposed in section 25
   > - During a call our software measures how good each person's connection is. It gets no sound and no picture of your call (section 7.3).

**Risk that stays.** Small in the United States: a claim would have to argue that a grade of a
connection is the "contents" of a talk. A little larger in Illinois, where the member being
hidden is itself an element, and in any state whose court finds that a sentence in the Terms,
accepted by a button with no tick box, was not real consent. The founder removed the line
before a call; nothing forbids that.

**For the founder.** If you ever want the strongest position at no cost in words: show the
measuring member's presence as a small dot or icon on the call screen. A thing that is shown
is not "surreptitious". This is a feature choice, not a need.

## 43. Points raised by the review of 3 December 2026

**The question.** Eighteen points for a licensed lawyer. Which can research settle today?

**The answer.** In the order of the file. Where a point belongs to another helper's group, it
says so.

1. *The sign-up sentence without a tick box.* Decided by the founder; the screen has changed
   since (section 66 of the file). The cases were not read again: not checked.
2. *California law and court for a California customer.* The reading is right. Civil Code
   § 1799.208 (read at california.public.law) forbids making a consumer resolve "outside of
   California a claim arising in California", in court or in arbitration, or under another
   state's law; such a term is voidable and the consumer can get lawyers' fees; it applies to
   contracts from 1 January 2025. ToS 21.4 gives exactly this. Other states: not checked.
3. *Washington's consumer health data link.* The law says: "A regulated entity and a small
   business shall prominently publish a link to its consumer health data privacy policy on
   its homepage" (RCW 19.373.020(1)(b), read). The link is not built. See "What the app would
   need" below.
4. *Apple's and Google's terms.* Apple's rule for apps with users' content is met (section
   33). Apple's minimum licence terms and Google Play's child-safety standard: not checked.
5. *YouTube.* Read today (YouTube API Services Developer Policies). An app's terms must
   say that its users agree to be bound by the YouTube Terms of Service (III.A.1), and its
   privacy policy must name and link Google's Privacy Policy (III.A.2). ToS 4.5 and PP 2.3 do
   both. Stored data that was read without the user's own sign-in must be deleted or read
   afresh after 30 calendar days (III.E.4.d). So a saved channel name and follower number must be read
   afresh at least every 30 days, or deleted. Whether the app does: for the builder to
   confirm.
6. *UK Online Safety Act, section 72.* Read: every regulated user-to-user service must tell
   users of "their right to bring a claim for breach of contract" where content is taken down
   or they are suspended "in breach of the terms" (subsection (1), in force 10 January 2024).
   It does not weaken ToS 9.4. The right exists only where Connect acted against its own
   terms, and the terms give Connect wide freedom to act. The two read together without
   trouble.
7. *"What a booking buys".* See section 25. California Civil Code § 1671: not checked.
8. *Which legal paper the authorities need.* Not checked.
9. *New Jersey.* Not checked.
10. *The fee on a tip.* Settled by the founder on 11 December: the fee now comes out of the
    tip and nothing is added on top (PT 1.2 and 11.5). The question about added fees is gone.
11. *Sanctions.* Not checked. Still open: the app does not refuse sign-up from such places.
12. *Promise-free wording, and Europe.* The Digital Services Act asks that terms describe
    what is done (Article 14(1)), not that they promise results. Section 22 of the Terms gives
    UK and EU users their firmer rights. Nothing to change.
13. *The arbitration section.* Another helper's subject. Not checked.
14. *The public code repository.* It is still public today (checked with GitHub). No duty to
    keep it public was found; none was searched for in depth.
15. *The Platform Work Directive.* See section 26. Read at the source; the review had not.
16. *Other states' laws on listening in.* See section 42. Washington, Illinois and Florida
    read; Pennsylvania and Massachusetts not checked.
17. *The Face Check Notice and Stripe's identity terms.* Not checked. Still for the letter to
    Stripe.
18. *The report picture kept 6 months.* The bank's time supports it: a customer can usually
    dispute within 120 days of the payment, counted from the call where that is later, and
    the card networks can allow more (Stripe, read today). Six months from the closing of the
    report covers that with room. One year would be hard to tie to any reason. The policy
    should name the reason, because keeping a picture to answer a dispute is a purpose of its
    own (change below). The documents say that only Connect's staff see the picture, and the
    app sends it to nobody; keep it so. If it is ever to go to a bank, the Privacy Policy must
    say so first. Counting from the closing of the report and not from the payment keeps some
    pictures longer than the bank's time needs; that is defensible while reports are closed
    promptly. The "remove and report" step for such a picture is still not built.

**Changes to the agreements.** Privacy Policy 7, the row "A picture you added to a report".
Replace
> Deleted 6 months after the report is closed. Longer while a case is open (below this table)

with
> Deleted 6 months after the report is closed, because a bank can still dispute the call's payment for months after a call and our staff may need to look at the picture again. Longer while a case is open (below this table)

**What the app would need.** A link named "Consumer Health Data" on the front page, to
section 6a of the Identity Check Notice, before any host in Washington State does an identity
or face check (RCW 19.373.020(1)(b)). It is one link in the footer, not a sentence. Whether
Connect's use of a face picture makes it a "regulated entity" turns on that law's definitions,
which were not opened: not checked.

---

## What is still open today, from the review's lists (sections 25 to 43 only)

**"What the founder must do":**

- The letter to Stripe (point 2): not sent as far as the files show. For these sections it
  must ask about earnings that wait, staff looking at ID pictures, and fetching the ID picture
  for the face check. Two new questions from today are in sections 32 and 32a.
- The two money designs (point 4): both decided. The tip fee comes out of the tip. A silent
  host is paid after 90 days. Only the active host who never collects is left (section 32).
- The blanks (point 5): open. In these sections: "[STATE]" in HA 7.7, the support and host
  complaints addresses, the periods in PP 7, Amazon's times. The two mediator blanks can go
  (section 26).
- The code repository (point 7): still public.
- The accountant's yearly look at unclaimed money (point 12): open.
- A support address that a person reads daily (point 13): open, and needed before the first
  automatic pause.
- Before the UK or the EU (point 14): the written risk assessments are open. The Platform
  Work Directive names such an assessment as a duty too, where it applies (Article 8).

**"What the app needs":**

- The cost of "End call now" back in view (point 2): not done; the app moved the other way.
- A "last active" date and a reminder about waiting money (point 4): done (plan 79).
- "Keep this, there is a case" (point 5): done as a rule (plan 81).
- The "Consumer Health Data" link (point 6): not built.
- A "remove and report" step for a report's picture (point 9): not built.
- A refund request on a call that was also reported goes to Connect too (point 10): not seen
  built.
- The face check's "say no and still enter" rule for four more countries, and a staff switch
  for one host (point 12): not seen built; the notice still names the EU and the UK only.
- The 14 and 30 days in the host's refund notice (point 17): the 14 days are in, the 30 are
  not.
- Small ones (point 18): the membership sentence about a lowered price is still open
  (section 27); the sentence for a kept time is gone with the tick boxes.
- For hosts in the UK and the EU, a person decides before a pause (point 19): not built.

**"Choices for the founder":**

- The fee on a tip (choice 1): decided.
- Earnings that wait (choice 2): decided, see above.
- Keeping a deleted person's name for 120 days (choice 4): decided against; it stands.
- What is switched on at launch (choice 6): the hidden member and the automatic refund are
  on, and the line before a call is gone (section 42); visit counting is off, which today's
  research supports (section 39).

**Not settled by this research:** whether the Platform Work Directive covers hosts, and what
each EU country made of it; whether Stripe's holding period applies to the platform's own
balance; whose report a returned payout stands on; whether an address held at Stripe counts
as Connect's record; Pennsylvania and Massachusetts on listening in; Delaware's unclaimed
property rules; and every point above marked "not checked".

## Sources read

All opened on 23 December 2026 unless a date is given.

United States, federal:

- 18 U.S.C. § 2510: https://www.law.cornell.edu/uscode/text/18/2510
- 18 U.S.C. § 2511: https://www.law.cornell.edu/uscode/text/18/2511
- 15 U.S.C. § 45b (Consumer Review Fairness Act): https://www.law.cornell.edu/uscode/text/15/45b
- 47 U.S.C. § 230: https://www.law.cornell.edu/uscode/text/47/230
- 15 U.S.C. § 7001 (E-SIGN): https://www.law.cornell.edu/uscode/text/15/7001
- 31 C.F.R. § 1010.100: https://www.law.cornell.edu/cfr/text/31/1010.100
- 16 C.F.R. § 465.7: https://www.law.cornell.edu/cfr/text/16/465.7
- Texas v. New Jersey, 379 U.S. 674 (1965): https://www.law.cornell.edu/supremecourt/text/379/674
- Javier v. Assurance IQ, No. 21-16351 (9th Cir. 31 May 2022, memorandum):
  https://cdn.ca9.uscourts.gov/datastore/memoranda/2022/05/31/21-16351.pdf
- IRS, "How long should I keep records?":
  https://www.irs.gov/businesses/small-businesses-self-employed/how-long-should-i-keep-records

United States, states:

- California Penal Code §§ 631, 632, 638.50, 638.51 (pages checked 14 December 2026):
  https://california.public.law/codes/penal_code_section_631 ,
  https://california.public.law/codes/penal_code_section_632 ,
  https://california.public.law/codes/penal_code_section_638.50 ,
  https://california.public.law/codes/penal_code_section_638.51
- California Code of Civil Procedure §§ 1510, 1520, 1522:
  https://california.public.law/codes/code_of_civil_procedure_section_1510 ,
  https://california.public.law/codes/code_of_civil_procedure_section_1520 ,
  https://california.public.law/codes/code_of_civil_procedure_section_1522
- California Financial Code § 2010: https://california.public.law/codes/financial_code_section_2010
- California Civil Code § 1799.208: https://california.public.law/codes/civil_code_section_1799.208
- California Privacy Protection Agency, rules page: https://cppa.ca.gov/regulations/ccpa_updates.html
- SB 690, as reported by Morgan Lewis (1 October 2026):
  https://www.morganlewis.com/pubs/2026/10/california-eliminates-private-right-of-action-under-cipas-pen-register-and-trap-and-trace-provision
- Crowell, note on Thomas v. Papa John's (26 June 2025):
  https://www.crowell.com/en/insights/client-alerts/ninth-circuit-affirms-that-cipa-only-applies-to-third-party-eavesdropping
- Illinois, 720 ILCS 5/14-2:
  https://www.ilga.gov/Documents/legislation/ilcs/documents/072000050K14-2.htm
- Washington, RCW 9.73.030: https://app.leg.wa.gov/rcw/default.aspx?cite=9.73.030
- Washington, RCW 19.373.020: https://app.leg.wa.gov/rcw/default.aspx?cite=19.373.020
- Florida Statutes § 934.02:
  http://www.leg.state.fl.us/statutes/index.cfm?App_mode=Display_Statute&URL=0900-0999/0934/Sections/0934.02.html

European Union:

- Regulation (EU) 2019/1150: https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32019R1150
- Regulation (EU) 2022/2065: https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32022R2065
- Directive (EU) 2024/2831: https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=OJ:L_202402831
- Directive 2002/58/EC, consolidated:
  https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02002L0058-20091219
- Directive (EU) 2018/1972, Article 2:
  https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32018L1972
- GDPR Articles 17 and 22: https://gdpr-info.eu/art-17-gdpr/ , https://gdpr-info.eu/art-22-gdpr/
- European Data Protection Board, Guidelines 2/2023, version 2.0 (16 October 2024):
  https://www.edpb.europa.eu/system/files/2024-10/edpb_guidelines_202302_technical_scope_art_53_eprivacydirective_v2_en_0.pdf

United Kingdom:

- Data (Use and Access) Act 2025, section 80: https://www.legislation.gov.uk/ukpga/2025/18/section/80
- The same Act, section 112: https://www.legislation.gov.uk/ukpga/2025/18/section/112
- The same Act, Schedule 12: https://www.legislation.gov.uk/ukpga/2025/18/schedule/12
- Online Safety Act 2023, section 72: https://www.legislation.gov.uk/ukpga/2023/50/section/72

Companies' own pages:

- Stripe, "Understanding Connect account balances": https://docs.stripe.com/connect/account-balances
- Stripe, "Using manual payouts": https://docs.stripe.com/connect/manual-payouts
- Stripe, "Create separate charges and transfers":
  https://docs.stripe.com/connect/separate-charges-and-transfers
- Stripe, "How disputes work": https://docs.stripe.com/disputes/how-disputes-work
- Stripe, "Dispute reason code categories": https://docs.stripe.com/disputes/categories
- LiveKit, Terms of Service (19 November 2026): https://livekit.com/legal/terms-of-service
- LiveKit, documentation on subscribing to tracks: https://docs.livekit.io/home/client/tracks/subscribe/
- Apple, App Review Guidelines: https://developer.apple.com/app-store/review/guidelines/
- Apple, "Offering account deletion in your app":
  https://developer.apple.com/support/offering-account-deletion-in-your-app/
- Google Play, account deletion requirement:
  https://support.google.com/googleplay/android-developer/answer/13327111?hl=en
- YouTube API Services Developer Policies: https://developers.google.com/youtube/terms/developer-policies
- Airbnb Payments Terms of Service (5 February 2026; the first third of the page):
  https://www.airbnb.com/help/article/2909
- Patreon Terms of Use (27 May 2026): https://www.patreon.com/policy/legal
- Uber Community Guidelines (11 August 2025):
  https://www.uber.com/legal/en/document/?name=general-community-guidelines&country=united-states&lang=en
- Fiverr Payment Terms: https://www.fiverr.com/legal-portal/legal-terms/payment-terms-of-service
- Zoom Privacy Statement (7 December 2026): https://www.zoom.com/en/trust/privacy/privacy-statement/

Opened but not readable, so nothing is cited from them: the UK Information Commissioner's
guidance (a robot check), California's official code site (refused), Delaware's code site
(empty page), Upwork's terms (refused), and the federal eCFR site (redirected; Cornell's copy
was read instead).
