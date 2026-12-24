# Edge cases: the contract itself and the company behind it

Written on 23 and 24 December 2026 by an edge-case hunter acting as the lawyer. Not a licensed
lawyer's advice. Area: Terms of Service sections 1 and 16 to 25, Host Agreement sections 1 and
18 to 20, Payment Terms opening and sections 13 to 15, all in the versions of 2026-12-23.

**The count.** 66 cases tested. 38 need a clause (E1 to E38). 28 are covered already (the list
at the end).

**How to read the clauses.** "Replace" quotes today's sentence as running text (the files wrap
lines). New clause numbers were free in the versions of 2026-12-23: Terms 1.7, 1.8, 2.5, 4.10,
17.8, 18.4, 19.4, 21.5, 21.6, 23.5, 24.2a, 25.16; Host Agreement 1.4, 7.8, 9.6, 18.8. Another
hunter may have picked the same number; the lead decides.

**One change serves the United Kingdom and Europe for all of them** (E38): the new clauses are
added to the list in Terms 22.2 that applies "only as far as your law allows".

**What was checked in the app.** How acceptance is written down (`src/legal/accept.ts`,
`src/legal/versions.ts`), plans 46 and 91, the footer that links the documents on every framed
page (`src/components/site-page.tsx`), the robots file (`src/app/robots.ts`), and that an email
address is changed only by writing to support (`src/lib/account/account-words.ts`).

---

### E1. The founder, an investor, Stripe or the next owner is sued beside the company

**What can happen.** Dan, a customer, sues the company, the founder in person, an investor and
Stripe over one bad call. Section 17.5 stops claims against people "personally", but the cap in
17.2 is "our" cap: nothing says it is one cap for everyone together, so Dan asks for US $100
from each, or says the cap does not protect the others at all. Investors, lenders, insurers,
sister companies, the next owner and the person who ran the trial are named nowhere. The
release in 19.2 names fewer people than 17.5 does.

**Covered today?** Weakly: Terms 17.1, 17.5, 19.2, 20.3 and 25.6 each name a different list of
people, and none says the cap is shared.

**The clause.**

Terms of Service, add at the end of section 17:

"17.8 **Who else is protected, and one limit for all.** Sections 16 to 21 protect not only
[COMPANY NAME] but also: every company that owns it, is owned by it or is under the same
ownership; every owner, founder, shareholder, investor, lender, director, officer, employee,
contractor, agent, adviser and insurer of any of them; whoever ran the Service before
[COMPANY NAME] did, and whoever runs it after; and the companies that run parts of the Service
for us (section 13.1), as far as a claim is about the Service. Together they are "the
protected people". Each of them may rely on those sections and enforce them as if named in
them. **The limit in section 17.2 is one limit for all claims and for all of the protected
people together.** It is not a limit for each claim, each event or each of them, and a claim
against one of them counts toward it. This section gives the companies of section 13.1 no
rights against us, and it does not change your own agreement with any of them (for example
with Stripe or with your bank)."

Terms of Service, 19.2. Replace "you release Connect, its owners, directors, officers and
staff from every claim, demand and loss" with "you release Connect and the protected people
(section 17.8) from every claim, demand and loss".

Terms of Service, 20.3. Replace "It also covers a claim you bring against a person or company
named in section 17.5 or against a company that runs part of the Service for us, where the
claim is about the Service." with "It also covers a claim you bring against any of the
protected people (section 17.8), where the claim is about the Service, and each of them may
ask for it to be arbitrated."

Terms of Service, 25.6. Replace the whole clause with:

"25.6 **Nobody else has rights.** These Terms give rights only to you and to us, except that
the protected people (section 17.8) may rely on sections 16 to 21 and enforce them, and Apple
may rely on section 13a. No other user gets a right from your agreement with us, and you get
none from theirs: what a host has agreed with us in the Host Agreement, and what a customer
has agreed in these Terms, are promises to us, not to you (section 9.6)."

The Host Agreement needs no change: its 18.4 already applies sections 16 and 17 of the Terms.

**Risk that stays.** A person answers for their own fraud whatever a contract says (17.5 says
so). Until a company exists, the founder is the party and not a "protected person" (g8, C8).

---

### E2. The day a company takes over, a sale, a merger, or a sale in an insolvency

**What can happen.** The founder forms a company and moves the Service into it. Maya, a host
who owes US $900 after a lost bank dispute, says she agreed with the founder, not the company,
so the company cannot collect; Dan says the founder still owes him in person; a third user
says nobody asked him again, so no terms bind him. The same questions come back at a sale, a
merger, or when a buyer takes the assets out of an insolvency. For some weeks Stripe, the web
address or a store listing may still be in the founder's own name.

**Covered today?** Weakly: Terms 25.4 allows passing "ours to a company that takes over the
Service". It does not say that debts, claims, consents and the record of acceptance pass, that
nobody is asked again, that the one who passes it on drops out, or what holds for a company in
the same group, a buyer of assets or a change of legal form.

**The clause.** Terms of Service, 25.4. Replace the whole clause ("25.4 **Passing this
agreement on.** You may not pass your account or your rights under these Terms to anyone else.
We may pass ours to a company that takes over the Service, and we will tell you if we do; if
you do not want to continue, you may close your account.") with:

"25.4 **Passing this agreement on.** You may not pass your account, your rights or duties
under these Terms, or a claim against us to anyone else, and an attempt to do so has no
effect. These Terms bind whoever comes after you by law (for example your estate) and anyone
who claims through you.

**We may pass ours on, whole or in part, without asking you again:** to a company formed to
run the Service; to a company that takes over the Service or the part of it you use; to a
company that owns us, is owned by us or is under the same ownership; to a buyer of our
business or of its assets, also in an insolvency; or by a merger or a change of our legal
form. You agree to this now. Everything passes: these Terms and every other agreement you
have with us, the record of what you accepted and when, your consents, what you owe us, what
we owe you, and every claim and defence. From the day it takes over, the new company stands
in our place. Your acceptance counts as given to it, and you are not asked to accept again
because of the change alone. From that day the one who passed the agreement on is released
and owes you nothing more under it, as far as the law allows and provided the new company has
taken on what was owed to you; it keeps the protection of sections 16 to 21 for the time
before. We tell you by email or on the Service. If you do not want to continue, you may close
your account (section 24.1). A change of who owns us is not a passing on. We may also have
other companies do any part of what we do.

**Accounts held for us.** A person or company that holds an account, a listing or an address
for the Service (for example the payment account, an app-store listing or the web address)
holds it for [COMPANY NAME]. That makes them no party to these Terms: your agreement is with
[COMPANY NAME] alone (section 17.5)."

Host Agreement, 19.3. Add at the end: "When section 25.4 of the Terms passes this agreement
to another company, your appointment of us in section 5 and what you authorise in sections
2.3, 9.4 and 21 pass with it."

United Kingdom and Europe: a term that lets a trader transfer the contract "where this may
serve to reduce the guarantees for the consumer, without the latter's agreement" is on the
list of terms that may be unfair (Directive 93/13, Annex, point 1(p), read). The right to
close the account is the usual answer; the release of the old party holds there only as far
as the law allows (E38).

**Risk that stays.** A release given in advance works in United States law where the
agreement is clear and the new party takes on the duties (the rule on novation; not checked
at the source). A judge may still keep the old party bound for what was owed on the day of
the change. So the founder should pass the Service on only when nothing is in dispute, and
the first version in force should name the company (E3). Airbnb (with 30 days' notice), Uber
and Discord all let the company assign without the user's consent (read); none releases the
old party in words.

---

### E3. People who used the trial, and the first version that is in force

**What can happen.** Lena signed up in December 2026, pressed "Create account" under drafts
marked "Draft. Not in force yet", and had a call. In 2027 the first real version is
published. Her 30 days to opt out of arbitration (20.9: "within 30 days of first accepting
these Terms") ran out during the trial, when nothing was in force; she never got 30 days'
notice of the "change"; she says the founder promised her things by message during the trial;
and her claim is about a trial call.

**Covered today?** Weakly: Terms 20.3 reaches claims "that arose before you accepted", and
25.1 replaces "anything said before". Nothing speaks of the trial, of the opt-out clock, of
the missing 30 days, or of trial data and test money.

**The clause.** Terms of Service, add at the end of section 1, in the first version that is
published:

"1.7 **If you used the Service before these Terms were in force.** Before [EFFECTIVE DATE] the
Service was being tried out, and the documents shown then were marked as drafts and were not
in force. If you had an account then:

- these Terms, in this version, are your first agreement with us. They replace the drafts and
  everything said or shown during the trial (section 25.1). The 30 days of section 23.2 are
  not owed for this first version: you are asked to accept it the next time you open the
  Service;
- for you, the 30 days of section 20.9 count from the day you accept this version;
- sections 16 to 21 apply also to anything connected with your use of the Service during the
  trial, as far as the law allows, and whoever ran the trial is one of the protected people
  (section 17.8);
- we may have removed or reset what the trial left behind (test accounts, ratings, bookings,
  messages, amounts shown). Where the trial ran with test payments, amounts shown from that
  time are not money, and nothing is owed for them. Real money taken or owed during the trial
  is settled as these Terms and the Host Agreement say;
- if you do not accept, do not use the Service; write to [SUPPORT EMAIL] and we close the
  account."

Host Agreement, add at the end of section 1, in the first published version:

"1.4 **If you hosted before this agreement was in force.** Section 1.7 of the Terms of Service
applies to this agreement in the same way. This version is your first Host Agreement with us.
It replaces the drafts and everything said to you while the Service was being tried out, and
nothing shown as earned with test payments is owed."

Checked: the first published version is asked of everyone at the next visit, and the 30 days
are not given for it (plan 46, decisions 3 and 12).

**Risk that stays.** During the trial itself nothing protects the founder: the page says "not
in force", and a clause cannot bind before it is in force. A limit that reaches back to the
trial is only as good as "as far as the law allows". The cure is outside the documents: keep
the trial to test payments and invited people until the company exists.

---

### E4. A plainly wrong price, time or amount on a screen, and screens that say less

**What can happen.** A bug shows Maya's 60-minute call at US $5.00, not US $500.00, and Dan
books it. The Terms say the booking page's price "counts" (5.3), is a "written promise" (16.4)
and "is what applies" (Payment Terms, opening). So Dan holds the host to US $5.00 and Maya
claims US $495 from us. Other forms: an email says 3 PM and the call's page says 4 PM; a help
page or a support answer says a rule differently; the one-sentence summary in the email about
new terms leaves out a change; and, since the founder cut text from the screens, a user says
"the screen never told me, so the rule does not apply".

**Covered today?** No for the mistake. Weakly for the rest: 1.6 (other statements are no
promise), 7.7 (the call's page beats a calendar), 25.13 (headings), Payment Terms 2.2 (card
terms apply "whether or not you opened the fold"). No general rule.

**The clause.** Terms of Service, add at the end of section 25:

"25.16 **Mistakes, and which words count.**

- **A plain mistake on a screen or in a message.** If a price, an amount, a time, a length, a
  name or a rule that the Service shows or sends is plainly wrong because of an error or a
  fault (for example a price far from the host's own price, a time that cannot be, or an
  amount worked out wrongly), it binds neither the host nor us. We may correct it. A request
  or a booking made on it may be cancelled by us or by the host before the call, at no charge
  to you, and we tell you. If the call has taken place, you are not charged more than you
  were shown unless you knew, or must have seen, that it was wrong. This is the one exception
  to section 5.3 and to the opening of the Payment Terms. Section 14 of the Payment Terms
  says what happens to a wrong charge.
- **A plain mistake in these documents** (a wrong section number, a typing mistake, a word
  left out, a mistake in our name or address) is read as it was plainly meant, and we may
  correct it. It changes nothing in what you agreed to, or in who your agreement is with.
- **A screen, an email or a button may say a rule in fewer words, or leave it out.** The rule
  in these documents still applies. Help pages, examples, answers to common questions, the
  summary at the top of a document and the summary of changes in a notice are there to help:
  where one of them differs from a numbered section, the numbered section decides.
- **Where two of our own statements about the same call or payment differ,** this order
  decides: first the page of that call or payment on the Service (for the price and the rules
  of a booking, the page where you booked: section 5.3); then these documents; then an email
  or a notification about it; then anything else. Section 1.5 says which document comes
  first, and section 7.7 what holds for a calendar.
- An answer from our support explains. It changes nothing in these documents (section 25.1)."

Terms of Service, 16.4, last paragraph. Replace "those are written promises." with "those are
written promises, a plain mistake aside (section 25.16)."

Payment Terms, opening. Replace "and what that page shows you is what applies to that
payment.**" with "and what that page shows you is what applies to that payment, a plain
mistake aside (Terms of Service, section 25.16).**"

Host Agreement, add at the end of section 18:

"18.8 **Errors of the Service.** Section 25.16 of the Terms of Service applies to you. If the
Service shows a customer a wrong price, time or length for you, charges a customer too little
or too much, shows you a wrong amount, or sends you too much or too little, we may correct
it. You are paid your share of what the customer finally paid under the Payment Terms; what
was sent to you beyond that you owe back (section 9.3); what was missing we send. That is all
we owe you for such an error (section 17.6)."

**Risk that stays.** A court undoes a contract for one side's mistake only when the mistake is
plain or the other side should have seen it, and keeping the bargain would be unfair
(California: Donovan v. RRL Corp., 2001; the opinion could not be opened, read only in a
search summary). A small error (US $45 for US $50) stays with us.

---

### E5. Stripe, a bank or an authority freezes or takes the money we hold for hosts

**What can happen.** Stripe ends or restricts the platform account and holds the whole balance
for 90 or 180 days, or a bank or a court freezes it. US $40,000 of hosts' earnings sit in it.
Host Agreement 5.2 and 5.4 say the claim is against us and is not limited by the cap. Every
host can demand her money at once, from a company whose money is frozen, or from the founder.

**Covered today?** Weakly: Host Agreement 7.4 lets us hold "where Stripe or a court or an
authority requires it". It does not say the money is not yet due, who bears a loss the host
caused, or that nothing is owed for the wait.

**The clause.** Host Agreement, add at the end of section 7:

"7.8 **Money that another company or an authority holds back.** The money customers pay for
your calls reaches us through Stripe and the banks. If Stripe, a bank, a card company, a
court or an authority holds, freezes, takes back or does not release money that we took for
you, and the reason is not our own breach of our agreement with them, that money is not ready
for you (section 7.2) until it is released to us. We owe no interest and nothing else for
the wait, and we tell you when we know. We may ask you for information that helps to have it
released. If it was held or taken because of something you did, or because of your calls,
your content or your account, the loss is yours (sections 9.3 and 18.2)."

Checked: for hosts in the six countries of section 21 the money is in the host's own Stripe
account, so this clause matters for the other 33.

**Risk that stays.** If the money is never released, through nobody's fault, a court will
likely still hold that we owe the host: the customer has paid her by paying us (Terms 5.2).
The clause buys time, not a discharge. Only a reserve or insurance covers that.

---

### E6. The Service is shut down for good, or leaves a country or a kind of user

**What can happen.** The founder closes the Service, or Stripe stops serving a country, or a
regulator stops calls there in a week. Members have paid for a month, hosts have earnings
waiting and bookings ahead, and people want their records. A host claims her lost income; a
member claims the rest of a year she "counted on".

**Covered today?** Weakly: Terms 24.2 has one sentence ("we tell you at least 30 days ahead
where we can, and calls that cannot take place are not charged"), and Host Agreement 17.2 one
("We may also stop offering hosting in your country, or altogether."). Neither says what
happens to members' time, earnings and records, or that nothing else is owed.

**The clause.** Terms of Service, 24.2. Replace the last sentence ("We may also stop offering
the Service altogether; if we do, we tell you at least 30 days ahead where we can, and calls
that cannot take place are not charged.") with "Section 24.2a says what happens if we stop the
Service or a part of it." Then add after 24.2:

"24.2a **If we stop the Service, or a part of it.** We may stop offering the Service
altogether, in a country, to a kind of user or in an app, and we may take a feature away
(section 4.9), for any reason: a law, an order, a company we depend on, or the cost. Where we
can, we tell the people it concerns by email at least 30 days ahead. Where a law, an order, a
security risk or another company's decision leaves less time, we tell you as soon as we
reasonably can. When it happens:

- requests end, and calls that can no longer take place are cancelled at no charge to the
  customer;
- memberships and monthly contributions that can no longer run end, nothing further is
  charged, and unused membership time of the month you paid for is paid back as section 10.10
  of the Payment Terms says;
- a host's earnings are sent as section 7.7 of the Host Agreement says for a closed account;
- you can save or print your records before that day. After it we keep and delete
  information as the Privacy Policy says, and we are not obliged to keep anything for you
  beyond what the law requires.

**That is all we owe you because the Service, or a part of it, stops.** Nobody is promised
that the Service, a feature, a price or a fee continues, and we owe nothing for calls,
customers, members, followers, income or content you no longer have because of it (sections
16 and 17)."

Host Agreement, 17.2. Replace "We may also stop offering hosting in your country, or
altogether." with "We may also stop offering hosting in your country, or altogether. Section
24.2a of the Terms of Service says what then happens."

**Risk that stays.** For a business host in the European Union or the United Kingdom the law
asks 30 days' notice before her whole service is ended, with few exceptions (Regulation
2019/1150, Article 4; not checked at the source). A sudden exit forced by Stripe is not
clearly one of them. If the company itself becomes insolvent, hosts are ordinary creditors
for money we hold; no wording changes that.

---

### E7. Loss a user causes us directly: scraping, an attack, a false bank dispute, unpaid money

**What can happen.** A company copies every host page for weeks and the hosting bill doubles.
A customer has his bank reverse ten calls he had, and each costs us the bank's dispute fee. A
person tests stolen cards on the Service and Stripe fines us. Section 18 covers only claims
"someone makes against us". Our own loss, interest and the cost of collecting are written
nowhere.

**Covered today?** Weakly: Terms 18.1 (claims by others only), 6.3 (a promise not to reverse
an allowed charge), 17.7 (set-off).

**The clause.** Terms of Service, add at the end of section 18:

"18.4 **Loss you cause us yourself.** Section 18.1 is about claims by others. You also answer
to us for loss you cause us directly by breaking these Terms on purpose, by fraud, or by
misusing the Service: for example by copying or collecting from the Service against section
8.2, by attacking it or getting around its limits, by using a card or an account that is not
yours, by having your bank take back a charge that these Terms allowed, or by giving us
untrue information. That loss includes what it reasonably costs us to find it, stop it and
repair it; the fees and fines that a bank, a card company, Stripe or another company charges
us because of it; and the amount itself where money was wrongly taken back or paid out. A
charge that these Terms allowed stays owed after your bank has taken it back. **If you owe us
money and do not pay it when it is due,** we may add interest at the rate the law sets for
unpaid debts, and you pay what collecting it reasonably costs us (for example a collection
agency's charge and court costs), as far as the law of your place allows. Section 17.7 says
how we may take what you owe from what we owe you. Section 17.2 does not limit what you owe
under this section 18."

**Risk that stays, and a choice for the lead.** Lawyers' fees are left out on purpose. In
California a clause that gives one side its lawyers' fees for enforcing the contract gives
them to whoever wins, and that cannot be waived (Civil Code section 1717(a), read). We are
more often the one sued, so such a clause could cost more than it brings. If the lead wants
it anyway, add "and reasonable lawyers' fees" after "court costs" and accept that it cuts
both ways. Whether the card networks let a merchant ask again for a payment a bank took back:
not checked.

---

### E8. We need a court order within days, and the arbitration section stands in the way

**What can happen.** A customer posts a recording of a call with Maya. A former host keeps
writing to her old customers with data from Connect. Someone harasses staff. Section 17.7
gives a court order only for breaches of 7.2, 8 and 11, and the way out of arbitration in
20.4 is narrower still: "the misuse of intellectual property, or unauthorised access". A
recording is neither, so the other side says: arbitrate first.

**Covered today?** Weakly: Terms 17.7 and 20.4, with two different short lists.

**The clause.** Terms of Service, 17.7. Replace the whole clause with:

"17.7 **Our remedies.** Some breaches cause harm that money cannot repair, and you agree that
these do: recording a call or passing on anything from one (section 7.2); breaking section 8;
misusing the Service, its content or our name and marks (section 11); misusing what you
learned about another user; taking payment for a Connect call outside Connect (section 6.4);
getting around a block, a pause or a closed account; and threatening or harassing our staff
or another user. We may ask any court that has authority, also one where you live, for an
order to stop it or to keep things as they are, at once, and also while an arbitration is
being started or is running, without having to prove loss and, where the law allows, without
posting a bond. That is in addition to anything else the law allows. Our rights and remedies
add to each other; using one does not give up another. **Set-off.** We may set off anything
you owe us, under any of these documents and whether you owe it as a customer or as a host,
against anything we owe you. You may not hold back or set off what you owe."

Terms of Service, 20.4, second point. Replace "- Either of us may ask a court for an order to
stop the misuse of intellectual property, or unauthorised access to the Service." with:

"- Either of us may ask a court for an order to stop, for the time being or for good, the
  misuse of intellectual property, unauthorised access to or misuse of the Service, the
  recording of a call or the passing on of anything from one, or another breach that section
  17.7 names, and for an order that keeps things as they are until an arbitrator can decide.
  Asking a court for this does not give up the arbitration of anything else."

The way out stays open to "either of us": a way out for the company alone is one of the
things California courts hold against an arbitration clause (not checked at the source).

**Risk that stays.** The judge, not the contract, decides on a bond: a federal court may
grant an urgent order "only if the movant gives security in an amount that the court
considers proper" (Federal Rule of Civil Procedure 65(c), read). The words help; they do not
bind the judge. Uber keeps this way out to intellectual property; DoorDash allows "temporary
or preliminary injunctive relief" of any kind (both read).

---

### E9. A visitor with no account, and a scraper who stays signed out

**What can happen.** A data company copies every public host page (name, photo, price,
accounts) without ever signing up. The ban on scraping and on AI training in 8.2 binds
people who "accept" by creating an account (1.4). The company says it accepted nothing. A
visitor harmed by something on a public page says the limits of sections 16 and 17 do not
bind him either.

**Covered today?** No. Section 1.2 says the Terms "cover your use" of the website; section 1.4
ties acceptance to sign-up alone.

**The clause.** Terms of Service, add at the end of section 1:

"1.8 **If you use the Service without an account.** Parts of the Service can be seen without
an account or while signed out (for example a host's page, the search and these documents).
By using them you agree to these Terms as far as they can apply to such use, whether or not
you ever create an account or sign in: in particular sections 4, 8.2, 10.6, 11, 13, 16 to 21
and 25. The foot of the pages of the website links these Terms. If you do not agree, do not
use the Service. Section 8.2 applies to everything on the Service, whether it can be seen
with or without signing in, and it binds you before, while and after you have an account."

Checked: the footer of every framed page and of the front page links "Terms"
(`LEGAL_LINKS` in `src/components/site-page.tsx`); the live call page has no footer.

**Risk that stays.** A link in a footer binds only a visitor who can be shown to have known
of the terms; courts often refuse it for ordinary visitors. It works best against a
professional scraper who knows such terms exist. The wording still matters: Meta lost its
contract claim against a scraper because its terms did not reach "logged-out scraping of
public data", during and after the scraper's accounts (Meta Platforms v. Bright Data, N.D.
Cal., 23 January 2024, order read, pages 1 to 4 and 36 to 37). DoorDash binds users "whether
or not you have created an account or are logged into an account" (read). The robots file
lets every reader in, and 8.2 already carves that out; the two must stay in step.

---

### E10. A member says the terms of the day she joined apply to her membership for ever

**What can happen.** Nora joins Maya's membership in 2027. In 2029 a new version changes the
liability and arbitration sections. Terms 23.3 says "Calls, memberships and payments that
were agreed before the change stay under the version that applied when they were agreed."
Nora says her membership was agreed in 2027, so the 2027 terms govern it for as long as it
renews. The Payment Terms, section 15, say "a membership month that had begun", and "a
contribution or tip you had already agreed to", which for a monthly contribution reads the
same way.

**Covered today?** Weakly: the two documents disagree, and the wider sentence is in the Terms.

**The clause.** Terms of Service, 23.3. Replace the whole clause with:

"23.3 **If you do not agree,** stop using the Service and ask us to close your account before
the change takes effect (section 24.1 says what closing does to booked calls). **What a
change does not touch:** a call that was already booked, a membership month that had already
begun, and a payment you had already agreed to keep the price, the cancelling rule and the
refund rules they were agreed with. Everything else follows the new version from its day:
your later calls, the later months of a membership or of a monthly contribution, and, for
facts that happen from that day on, sections 16 to 21. A membership or a monthly contribution
is not frozen at the version of the day you joined."

Payment Terms, section 15. Replace the whole section text with:

"We may change these Payment Terms as section 23 of the Terms of Service says. A change never
applies to a call you had already asked for, a membership month that had begun, a single
contribution or a tip you had already agreed to, or a month of a monthly contribution that
was already held on your card. It applies to every later call, and to every later month of a
membership or a monthly contribution: our notice of the change, and for a membership the
reminder of section 10.5, come first, and you can cancel before that month begins."

**Risk that stays.** None in the United States beyond what g8, C2 says of changes in general.

---

### E11. Clauses that stop binding the day an account is closed

**What can happen.** A customer closes his account and then posts the recording he made, or
has his bank reverse last month's calls. A former host says she was an employee after all. A
host in Japan closes her account, and a refund then has to come out of her Stripe account.
The lists of what "stays in force" leave out the ban on recording (7.2), on scraping (8.2),
the promise about bank reversals (6.3), and in the Host Agreement section 3 (self-employed),
section 5 (the payment agency), 17.6 (all we owe for a wrong decision) and 21.8 (money that
goes back in the six countries).

**Covered today?** Weakly: Terms 24.3 and Host Agreement 17.8 are closed lists with gaps.

**The clause.** Terms of Service, 24.3. Replace the whole clause with:

"24.3 **What stays.** Closing an account, by you or by us, does not cancel money already
owed and does not undo anything done or agreed before. These stay in force: sections 1, 3.2,
5.2, 6.3, 6.4, 7.2, 7.3, 7a.3 to 7a.6, 8.2, 9.1, 9.3a, 9.6, 10.3 (as far as it says), 10.4,
11, 12, 13, 13a, 14, 15.1, 16 to 22, 23.4, 24 and 25, and every other part of these documents
that by its sense is meant to go on after an account is closed. The bans on recording a call
and on passing on anything from one (section 7.2), and on copying or collecting from the
Service (section 8.2), bind you for good. We keep information after an account is closed as
the Privacy Policy says."

Host Agreement, 17.8. Replace the whole clause with:

"17.8 **What stays.** The end of this agreement does not cancel money owed in either
direction and does not undo anything done before. Sections 1, 2.2 (your earlier payout
account), 2.3, 2.5, 3, 4.8, 5, 6.5, 7.4 to 7.8, 8, 9, 13 (as far as it says), 15, 16, 17.3,
17.6, 18, 19 and 21.8 stay in force after this agreement ends, for everything that happened
while it was in force, and so does every other part that by its sense is meant to go on."

(If E5 and E12 are not taken, write "7.4 to 7.7".) Section 14 is left out on purpose: after
the end there are no Connect calls, and a rule about a former host's later dealings with her
own customers would speak against section 3.

**Risk that stays.** Airbnb names every section as surviving ("Sections 1 through 28", read).
In Meta v. Bright Data the court found no breach "after terminating its accounts" either,
because the conduct had nothing to do with the accounts; E9 answers that part.

---

### E12. A host goes bankrupt, or is both host and customer, while she owes us

**What can happen.** Maya owes US $1,200 after lost bank disputes and has US $800 of new
earnings waiting. She files for bankruptcy; her trustee demands the US $800 and offers us a
place in the queue for the US $1,200. Or Maya, as a customer, received a refund twice, and
asks whether we may take it from her host earnings.

**Covered today?** Weakly: Host Agreement 9.4 ("We may also take what you owe us from your
later earnings") and Terms 17.7 (set-off). Neither says the two sides are one account, which
is what holds in an insolvency, or names the two roles.

**The clause.** Host Agreement, add at the end of section 9:

"9.6 **One account between you and us.** Everything this agreement makes you earn, and
everything it makes you owe back (a refund, a payment a bank took back, an amount sent by
mistake, a fee, a cost under section 18.2), come from the same dealings and are counted
against each other. What is yours is the balance that is left. We may work out that balance
and pay only it, also if you become insolvent or are made bankrupt, or if someone else claims
your earnings, as far as the law allows. Section 9.4 says how you are told and how you can
object. If you host and also book calls as a customer, what you owe us in one role may be
taken from what we owe you in the other (Terms of Service, section 17.7)."

(The words for the two roles in Terms 17.7 are in E8.)

**Risk that stays.** United States bankruptcy law lets a creditor net amounts that arise
from the same dealings ("recoupment") where plain set-off is stopped; how far depends on the
court (not checked at the source). A clause that ends the agreement because of a bankruptcy
is not enforceable there, so none is proposed.

---

### E13. A court, a tax office, a trustee or two quarrelling people claim a host's earnings

**What can happen.** A tax office or a court orders us to pay Maya's earnings to it. Maya's
manager and Maya both claim the account. A trustee in the bankruptcy of a customer who tipped
Maya US $20,000 demands the money back from us as a gift made while insolvent. A court orders
that money paid with a stolen card be handed over. In each case we pay or hold, and Maya then
claims the same money from us.

**Covered today?** Weakly: Host Agreement 7.4 allows a hold where "a court or an authority
requires it"; 9.2 covers only what "the bank takes back".

**The clause.** Host Agreement, 7.4. Add at the end:

"**Orders and competing claims.** If a court, a tax office or another authority orders us to
hold your earnings or to pay them to someone else, we follow the order, and what we pay under
it counts as paid to you. If more than one person claims an account or the money in it (for
example after a death, a separation, a dispute with a manager, or a stolen account), we may
hold the money until those people have agreed in writing or a court has decided, or pay it
into a court. We may keep from it what dealing with the order or the claims reasonably cost
us, as far as the law allows. We owe nothing more for acting in this way."

Host Agreement, 9.3. Replace the whole clause with:

"9.3 **Other money you owe us.** You also owe us: any refund under section 8 of money you had
already collected; any amount we paid you by mistake; any amount that a court, a trustee in a
bankruptcy, a receiver or an authority makes us give back or pay because of a payment made to
you, as if a bank had taken that payment back (section 9.2); and any amount due under section
16 (tax we had to pay for you) or section 18.2."

**Risk that stays.** Whether we must pay at all in such a case is for the court; the clause
only passes the loss on to the host who received the money.

---

### E14. "But your support said...", "the founder told me...", and one favour that becomes a right

**What can happen.** The founder writes to a creator: "join now and you will never pay more
than 3%". A support answer says "refunds are always possible within a week". A host was let
off twice for a missed call and says the third time is covered too. Terms 1.6 says such
statements are "not a promise". Nothing says that a new version or a signed writing are the
only ways the documents change, and "no waiver" is one short sentence.

**Covered today?** Weakly: Terms 1.6, 16.4, 25.1, 25.3; Host Agreement 18.5.

**The clause.** Terms of Service, 25.1. Replace the whole clause with:

"25.1 **The whole agreement, and how it changes.** These Terms and the documents in section
1.3 are the whole agreement between you and us about the Service. They replace everything
said, written or shown before: earlier versions (except as section 23.3 says), drafts, what
was said while the Service was being tried out, and anything in an email, a message, a post,
a call or a conversation. **These documents change in two ways only:** by a new version
(section 23), or by a writing that names the section it changes, is addressed to you by name,
and is sent by us from [LEGAL EMAIL] or signed by an officer of [COMPANY NAME]. Nothing else
changes them or adds to them: not an answer from our support, not what an employee, a
contractor or a founder says or writes anywhere else, not a screen that says less, and not
what we did for you or for anyone else before. A special arrangement that the Service itself
shows in your account (for example a higher top price for a host) lasts only as long as
these documents or that page say, and we may end it."

Terms of Service, 25.3. Replace the whole clause with:

"25.3 **No waiver.** If we do not enforce a right, or enforce it late, or only in part, or
against some people and not others, we have not given it up. We give up a right only in a
writing as section 25.1 describes, and only for the one case it names. What we do out of
goodwill (a refund we did not owe, a rule we did not apply, a second chance) is not an
admission that we owed it and gives no right to it the next time. Where these documents name
a time in which we answer or tell you something, we aim to keep it; being late does not undo
our decision and gives no claim to money, as far as the law allows."

United Kingdom and Europe: a term "limiting the seller's or supplier's obligation to respect
commitments undertaken by his agents or making his commitments subject to compliance with a
particular formality" may be unfair (Directive 93/13, Annex, point 1(n), read). E38 covers it.

**Risk that stays.** A court can still hold a company to a clear promise a person relied on,
above all one made by the founder in writing. Do not make one.

---

### E15. The Service is down for an hour, and a deadline passes

**What can happen.** Dan wants to cancel 25 hours before a call with a 24-hour rule. The site
is down for two hours; when it is back he is inside the late window and is charged in full.
Maya could not answer a refund request, or a bank dispute, within her 24 hours for the same
reason. A planned update stops calls for ten minutes.

**Covered today?** Weakly: Terms 4.9, 16.2 and 17.1 say we promise no uptime and owe nothing
for an interruption. Nothing says what an interruption does to a time limit.

**The clause.** Terms of Service, add at the end of section 4:

"4.10 **Interruptions, and time limits.** The Service can be unavailable, slow or faulty, in
whole or in part, with or without warning: for maintenance, for an update, because of a
fault, or because a company we depend on is down. We may stop it for a time whenever we think
that is needed. **Every time limit in these documents (to cancel, to answer, to ask for a
refund, to approve a payment, to accept, to collect) is counted by the Service's own clock,
and is not made longer by an interruption or by a problem with your device, your connection,
your browser or your email.** Where a fault of the Service itself, and not your own
equipment, kept you from doing something in time, write to [SUPPORT EMAIL] within 7 days and
say what happened. We may then treat it as done in time, or give back a charge. Whether we
do is our decision, and that, with sections 16 and 17, is all we owe for an interruption."

**Risk that stays.** A judge may not let us keep a late-cancellation charge that only our own
outage caused. In practice the founder should give such a charge back; Payment Terms 9.5
already allows it.

---

### E16. An event outside our control that the list does not name

**What can happen.** Apple removes the app the day before a member's calls. Stripe changes
its rules for a country. A regulator orders calls stopped. An epidemic or a strike closes a
data centre. Section 25.5 names seven events and says only that we "are not in breach".

**Covered today?** Weakly: Terms 25.5.

**The clause.** Terms of Service, 25.5. Replace the whole clause with:

"25.5 **Things outside our control.** We are not in breach of these Terms, and not liable,
for a failure or a delay caused by an event we could not reasonably control, such as: a
failure of the internet, of power or of a telephone network; an attack on our systems or on
those of a company we depend on; a failure, a refusal or a change of rules by a company we
depend on (a payment company, a bank or a card network, a video provider, a hosting, email
or notification provider, a social network, an app store that removes or blocks an app); a
law, a court order or an act of a government or a regulator; a natural disaster, a fire or a
flood; an epidemic; a strike; a war, unrest or an act of terrorism. Our times for doing
anything are extended for as long as the event lasts. While it lasts we may pause the Service
or the part affected, and cancel calls that cannot take place at no charge to the customer.
If it lasts, we may stop that part for good (section 24.2a). This section does not excuse a
payment that you owe."

Airbnb's list names "pandemics, epidemics or disease, strikes" among others (read). Discord
has no such clause (read).

---

### E17. A legal notice sent to the wrong place, and papers we must serve abroad

**What can happen.** A lawyer sends a demand, or an arbitration opt-out, to the support
address, to the founder's private email, or in a message on a social network, and later says
the 60 days of section 20.2 have run. We must serve court papers on a scraper in another
country. Section 25.8 says only "Send legal notices to us at [LEGAL EMAIL] and [ADDRESS]":
"and" can be read as both.

**Covered today?** Weakly: Terms 25.8 is strong for notices from us, thin for notices to us.

**The clause.** Terms of Service, 25.8. Replace the last sentence ("Send legal notices to us
at [LEGAL EMAIL] and [ADDRESS].") with:

"**Notices to us.** A legal notice to us (a claim, a notice under section 20.2, an opt-out
under section 20.9 or 20.10, a demand, court or arbitration papers) counts only if it is in
writing, in English, names you and the email address of your account, says what it is about,
and is sent to [LEGAL EMAIL] or delivered to [ADDRESS] by post or courier with proof of
delivery. It counts from the day we receive it. A message to our support, in a conversation
on the Service, on a social network, to an app store, or to an employee's or a founder's own
address is not a legal notice to us. This does not change how the law says court papers must
be served on us, or a notice that the law lets you give in another way. **Papers for you.**
Where the law allows, you agree that we may send you court or arbitration papers at the email
address of your account."

**Risk that stays.** Some laws name their own way of giving notice (California's consumer law
asks for a letter by certified mail; not checked at the source). The clause gives way to
them. Uber deems a user's notice given "when received by Uber" (read).

---

### E18. A claim sold to a claims company, brought through an heir, or carried by an association

**What can happen.** A claims-buying company collects 3,000 users' claims and sues in its own
name, saying it never agreed to arbitrate. The estate of a user, or an insurer who paid him,
sues. An association or a law firm starts a group case in a country that allows one, and
users who waived class actions are swept into it.

**Covered today?** Weakly: Terms 25.4 forbids passing on "your account or your rights under
these Terms" (not a claim), and 20.6 and 21.2 waive class actions for "you".

**The clause.** The ban on passing on a claim, and "anyone who claims through you", are in
E2. Terms of Service, add at the end of section 21 (outside section 20 on purpose, so that a
judge who dislikes it cannot hold it against the arbitration section):

"21.6 **Claims brought by others.** As far as the law allows: a person or company that brings
your claim, or a claim that comes from your use of the Service, is bound by sections 16 to 21
as you are; and if an association, a claims company or anyone else brings a group or
representative case that covers you although these Terms do not let you join one, you will
take no money from it, and you will leave it where you are given the choice. Nothing here
stops an authority from acting on its own, or you from talking to one (section 20.4)."

**Risk that stays.** A state, a regulator or a consumer body is never bound by a user's
contract. In Canada, Australia, the European Union (representative actions) and Israel a
group case can go ahead whatever the Terms say; 21.2 and this clause bow to that with "as far
as the law allows".

---

### E19. "I never read them", "the link did not open", "someone else pressed", and a lost record

**What can happen.** A user says he never opened the links, or that the link was broken on
his phone. A manager created the account for a creator. Years later the line in the
acceptance table is missing after a database fault. Section 17.6 names three kinds of record
and no copies, no versions and no records held at Stripe or the video service.

**Covered today?** Weakly: Terms 1.4, 15.1, 17.6, 25.9.

**The clause.** Terms of Service, 1.4. Add at the end:

"Pressing the button is your agreement whether or not you opened the links or read the
documents. If a link does not open, do not press the button: the documents are linked at the
foot of the pages of the website, and you can ask [SUPPORT EMAIL] for a copy. Nobody can use
an account without having taken this step. So if our record of your acceptance is ever
missing or incomplete, your having used an account shows that you accepted the version in
force when you created it, and every later version you were asked to accept in order to go
on (section 17.6). Whoever presses the button for another person states that they are
allowed to, and is bound by these Terms themselves as well; and whoever then uses the account
takes it and these Terms as their own."

Terms of Service, 17.6. Replace the whole clause with:

"17.6 **Our records.** The Service's own records are the evidence of what they record between
you and us, unless you show that they are wrong: what you were shown and agreed to, in which
version and when; what you pressed, sent, booked, cancelled or answered, and when, by the
Service's clock; when each person was connected to a call; the notices and emails we sent and
when; and payments. Records that a company keeps for us as part of the Service (for example
Stripe and the video service) count as ours. A copy or a printout of a record is as good as
the record. The Service keeps every version of these documents as it stood, and the version
our record names for you is the one you accepted. We are not obliged to keep any record
longer than the law and the Privacy Policy say, and a record that is no longer there is not a
sign that something did not happen."

Checked: nobody can use the Service signed in without the stamp of the versions in force
(`holdsGeneral`, `acceptGeneralAgreements`); a version shown that is not the current one is
refused (`shownIsCurrent`); every version's file is kept (`src/legal/versions.ts`).

**Risk that stays.** The company must still prove what the screen looked like (g8, C1: keep a
dated picture of each screen). For consumers in the United Kingdom and Europe a term that
shifts the burden of proof may be unfair (Annex, point 1(q), read); 22.2 already lists 17.6.

---

### E20. New terms: the lock before a booked call, a late joiner, the day by UTC, the summary

**What can happen.** A new version takes effect on the 10th. Dan has a call on the 10th, will
not press "Accept", cannot enter, and is charged for the time the host waited. He calls that
blackmail. Lena signed up on the 1st and says she was owed 30 days. A user in California is
asked on the evening of the 9th, because the day starts in universal time. The email said
"we changed section 9"; the new version also changed section 17.

**Covered today?** Weakly: Terms 23.2 says "you cannot go on using the Service until you
have". The Host Agreement (19.2) spells out the booked call and the late joiner for hosts;
the Terms do not for customers. The clock and the summary are named nowhere.

**The clause.** Terms of Service, 23.2. Add at the end:

"The 30 days count from the day we send the email, not from the day it is read (section
25.8). A version takes effect at the start of its day in universal time (UTC), which can be
the evening before where you live. **If you created your account less than 30 days before
that day,** we email you about the coming version when you join; it applies to you from its
day all the same, and pressing the button then is also your agreement to the shorter notice.
**Accept before a booked call.** Until you have accepted you cannot enter a call. A booked
call you do not enter for that reason is treated as a call you did not come to (Payment
Terms, section 7). **The summary is not the change.** Our email and the notice say in a
sentence or two what changes. That summary is a help: the new version itself, which the email
links, is what you accept."

Terms of Service, add at the end of section 23:

"23.5 **Small corrections.** A change that only corrects a plain mistake (section 25.16),
fills in or updates a name, an address or a link, makes a sentence clearer without changing a
right or a duty, or only gives you more, may take effect when we post it, with no notice
period."

Checked: a person who accepts while a version is coming is emailed about it in the same step
(`queueNoticesFor` in `acceptGeneralAgreements`); a version's day starts in UTC
(`effectiveFrom` in `src/legal/versions.ts`); the summary sentence is the `summary` field
there, used in the email and on the page.

**Risk that stays.** Today the app asks everyone to accept again after any new version of the
three general documents, also a small correction. That is safe; 23.5 only keeps the right to
do less.

---

### E21. One person, host and customer: which opt-out, which rights

**What can happen.** Maya joined as a customer in 2027 and becomes a host in 2029. The Host
Agreement (19.1) promises "your right to opt out within 30 days as section 20 says", but
those 30 days ran from her first acceptance of the Terms, two years ago. Her lawyer says the
promised right is empty, and asks a court to set the arbitration clause aside for her claim
that she was an employee. Separately, when she books a call herself she is a consumer, and
she says her consumer rights reach her hosting too.

**Covered today?** Weakly: Host Agreement 1.2 and 19.1.

**The clause.** Host Agreement, 19.1. Replace "and your right to opt out within 30 days as
section 20 says." with:

"and your right to opt out. **Opting out as a host.** You can refuse arbitration for disputes
about hosting by writing to [LEGAL EMAIL], from the email address of your account, within 30
days of first accepting this agreement. That covers disputes about hosting only, and it has
no effect on your host page. An opt-out you sent in time under section 20.9 of the Terms
covers this agreement too."

Host Agreement, 1.2. Add at the end:

"**Two roles.** If you host and also book calls, each thing you do is judged by the role you
did it in. What you do as a host is done in the course of your own business: rights that the
law gives only to consumers, and section 22 of the Terms of Service where it speaks of
consumers, do not reach your hosting, as far as the law allows, also if you are a consumer
when you book a call yourself. The limit in section 17.2 of the Terms is one limit for both
roles together."

Why a fresh 30 days, although it gives a host a way out: the claim that costs most is that
hosts are employees, brought as a group. A real chance to opt out is what courts point to
when they enforce an arbitration clause against workers (the Uber driver cases; not checked
at the source). Few people use it.

**Risk that stays.** A private host in the United Kingdom or Europe may still count as a
consumer towards us; the words "as far as the law allows" give way there.

---

### E22. A person who could not agree: a minor, a person under a guardian, a company behind a host

**What can happen.** A 16-year-old ticks "18 or older", has six calls and then wants every
payment back because a minor's contract can be undone. A court has put a guardian in charge
of a customer's money; the guardian wants US $3,000 of tips back. A creator's earnings go to
her own company, and an agency runs her account; when money is owed back, each points at the
other.

**Covered today?** Weakly: Terms 2.1, 2.2 and 2.4 state the rules and 18.1 names "someone
under 18"; Host Agreement 2.5 covers a manager. Nothing says what follows when the statement
was untrue, or binds the company behind a host.

**The clause.** Terms of Service, add at the end of section 2:

"2.5 **If you were not able to agree.** Each time you use the Service you state that sections
2.1 to 2.3 are true of you. We rely on that and are not obliged to check it. If it was not
true (you were under 18, a court had put someone else in charge of your affairs, or the law
of your place forbade it), we may close the account; calls that took place stay paid for, as
far as the law allows; and you, and whoever is responsible for you by law or let you use
their card or account, answer for what follows (section 18). **If you use the Service for a
company, or through one** (for example your own company receives your earnings, or an agency
or a manager helps you), the account is still yours alone (section 2.4): you state that you
are allowed to bind that company, it is bound by these documents together with you, and you
stay bound in person."

Terms of Service, 3.1. Add at the end: "We rely on what you tell us without checking it, and
we are not obliged to check. If it is not true, or not kept up to date, what follows from
that is yours to bear (sections 9.3 and 18)."

**Risk that stays.** A minor can undo a contract in most states whatever it says, and a
parent is not bound by a child's tick (not checked at the source). The clause helps against
the adult who lent the card or the account, and with the company behind a host. Discord binds
the "legal entity" a person acts for (read).

---

### E23. A user abroad, a host we must chase in her own country, and a person who moves

**What can happen.** A host in Japan owes US $4,000 and ignores a judgment from [COUNTY],
which a Japanese court may not enforce. Section 21.2 makes us, too, sue only at home. A user
in Brazil says the Service broke Brazilian law and that we promised it was lawful there. A
customer moves from London to Texas: does section 20 now apply, and when did his 30 days to
opt out run?

**Covered today?** Weakly: Terms 20.1, 21.1, 21.2, 21.4, 22.

**The clause.** Terms of Service, add at the end of section 21:

"21.5 **Outside the United States, and where you live.** We run the Service from the United
States. We do not say that it, or anything on it, is lawful or suitable where you are; using
it from another country is your choice, and keeping to that country's law is your part. The
United Nations Convention on Contracts for the International Sale of Goods does not apply.
Court and arbitration proceedings are held in English. **Where you live.** Where these
documents turn on where you live, that is the place where you ordinarily lived when the facts
behind the matter happened; the country you gave us, your card's country and where you used
the Service from are evidence of it. If section 20 comes to apply to you because you moved to
the United States, the 30 days of section 20.9 count from the first day you use the Service
while living there. **Where we may also go.** Whatever section 21.2 says, we may ask a court
in the place where you live, or where the harm is happening, for an order under section 17.7;
we may bring a claim for money you owe us there; and we may have a decision enforced wherever
you or your property are. Section 22.4 stays as it is for the people it covers."

**Risk that stays, and a choice for a licensed lawyer.** A court judgment from the United
States is hard to enforce in many countries; an arbitration award is far easier (the New York
Convention; not checked at the source). For hosts who host as a business outside the United
States, the United Kingdom and Europe, arbitration under international rules would protect
more than "courts in [COUNTY]", and would also keep group cases away. It needs its own
provider and rules, so no clause is proposed here. Australia fines unfair terms in standard
contracts with small businesses, which hosts there are (not checked at the source).

---

### E24. A sanctioned person, blocked money, and a tip used to pass money on

**What can happen.** A host turns out to be on a United States sanctions list after US $2,000
was earned. The law then forbids us to pay her and may require us to block the money and
report it; she sues for her earnings. Two people use large tips to move money between them.

**Covered today?** Weakly: Terms 2.3 and 25.10 forbid use; 13a.3 has Apple's statement. No
right to block money or to act without notice; nothing on bribes or hiding money.

**The clause.** Terms of Service, 25.10. Replace the whole clause with:

"25.10 **Trade rules, sanctions and bribes.** You may not use the Service where United States
export or sanctions law, or the sanctions law of another place that applies to us or to you,
forbids it. You state, each time you use the Service, that you are not on a sanctions list,
not owned or controlled by someone who is, not in or ordinarily living in a place under an
embargo, and not acting for any such person. You may not use a call, a membership, a
contribution or a tip to pass money to such a person, to hide where money comes from, or to
give or take a bribe. Where we believe that one of these laws requires it, we may refuse or
end an account, cancel calls, hold or block money, and report to the authorities, at once and
without telling you first, and we owe nothing for doing so. Money that the law makes us block
stays blocked until the law lets it go."

**Risk that stays.** The app blocks no country at sign-up (`docs/for-the-lawyer.md`, section
14). The clause gives the right; it does not do the screening. The rules on blocked money
were not checked at the source.

---

### E25. A user's own lawsuit drags us in as a witness

**What can happen.** Dan sues Maya over advice she gave on a call, or a divorce court wants
to know whom a customer called. Each side sends us an order to hand over records and to
answer questions. We are no party, and answering costs lawyer's time.

**Covered today?** No. Terms 19.1 says such a dispute "is between the two of you".

**The clause.** Terms of Service, add at the end of section 19:

"19.4 **If you bring us into your dispute.** If you, or someone you are in a dispute with,
ask a court or an authority to make us hand over records or give evidence in a matter that we
are not a party to, you agree to pay what answering reasonably costs us (our time, copies and
reasonable legal costs), as far as the law allows. We hand over records only where the law
requires it, as the Privacy Policy and the Copyright Policy say."

---

### E26. A judge strikes part of a clause

**What can happen.** A court finds the one-year time limit, or one word of the cap, invalid
for one consumer in one state. The other side says the whole clause, or the whole document,
falls with it, for everyone.

**Covered today?** Weakly: Terms 25.2 ("applied as far as it can be and the rest stays");
17.4 and 20.11 for their own sections.

**The clause.** Terms of Service, 25.2. Replace the whole clause with:

"25.2 **If part is invalid.** If a court or an arbitrator finds part of these documents
invalid or not enforceable, for a person, a place or a kind of claim, that part is cut back
only as far as is needed, and only for that person, place or claim: it is applied as far as
it can be, or replaced by the valid rule that comes closest to what it says, and the rest
stays in force. A sentence can be cut out of a clause without the clause falling. Sections
17.4 and 20.11 say what holds for the limits of our liability and for arbitration."

**Risk that stays.** A court that finds several unfair terms may refuse to repair the clause
at all. That is why each new clause here keeps the carve-outs the law requires.

---

### E27. "We may", "today", a day, the singular: how a hostile reader reads them

**What can happen.** The documents say "Today the Service by itself..." in dozens of places; a
user reads each as a promise that it stays so. "We may give a refund" is read as "we must,
when it is fair". "A customer" is said not to cover two. A doubt is read against us because
we wrote the text.

**Covered today?** Weakly: Terms 25.13 (headings, "such as", "including"), 9.6 (safety
practices are no promise), 4.9 (features may change).

**The clause.** Terms of Service, 25.13. Replace the whole clause with:

"25.13 **How to read these documents.** Headings and "the short version" are there to help
you read. Where they differ from a numbered section, the numbered section decides. "Such as",
"for example" and "including" introduce examples, not a complete list. A word in the singular
covers the plural, and the other way round. "We may" means that we are free to do it or not,
as we decide; it never means that we must. "Today", "at present" and "for now" describe how
the Service works on the day of this version: they promise nothing for later (section 4.9).
"In writing" includes email and a message on the Service. A "day" is a calendar day, and a
number of hours or days is counted by the Service's clock. A law, a company or another
document that is named means it as it stands at the time. These documents are not read
against us only because we wrote them, as far as the law allows."

**Risk that stays.** For consumers, California and European law read a doubt against the
writer whatever the contract says (not checked at the source). The last sentence helps with
hosts. Discord says "including" means "including without limitation" (read).

---

### E28. The Privacy Policy, the Community Rules or a notice says something else than the Terms

**What can happen.** The Privacy Policy says a record is deleted after 6 months; it was kept
7. A user sues for breach of contract, calling the policy part of the agreement. Or the
Identity Check Notice and the Terms differ on a detail of the check. Section 1.5 ranks only
three documents.

**Covered today?** Weakly: Terms 1.3 ("It is a notice, not a contract") and 1.5.

**The clause.** Terms of Service, 1.5. Add at the end:

"The Community Rules and the Copyright Policy come after these Terms. A notice you agreed to
for one step (the Identity Check Notice, the Face Check Notice) comes first for that step.
The Privacy Policy describes what we do with information and gives you the rights the law
gives you. Where it says how long we keep something, or what we do "today", it describes our
practice and is not a promise in this contract (section 1.3)."

**Risk that stays.** A regulator holds a company to its privacy policy whatever the Terms
say. This clause only keeps the policy out of contract claims.

---

### E29. A new law makes us add a tax to the price

**What can happen.** A state or a country requires that a tax on a host's call be charged on
top and shown, by the marketplace. Payment Terms 13.1 says "The price you see is what you
pay" and that such a tax "comes out of the price you were shown". If the law forbids
including it, we would pay it out of a 2% fee.

**Covered today?** Weakly: Payment Terms 13.1; Host Agreement 16 (not this hunter's area).

**The clause.** Payment Terms, 13.1. Add at the end:

"The one exception: where a law does not allow a tax to be included in this way and requires
it to be added and shown, we may add it for payments you agree to after the page starts to
show it. The page shows it before you pay. You state that the country and the address you
give us, or that your card gives us, are true; if a tax becomes due because they were not,
you owe it."

---

### E30. Money a customer got by our mistake

**What can happen.** A fault refunds Dan twice, or lets a hold go that should have been
charged. Payment Terms 14.1 covers a charge that was too high or too low; 9.6a covers "the
same money twice" from us and from a bank. A refund that was simply not owed, or too large,
is named nowhere.

**Covered today?** Weakly: Payment Terms 14.1 and 9.6a.

**The clause.** Payment Terms, 14.1. Add after "If we charge you less, we may charge the
difference within 30 days of the call, and we tell you first.":

"The same holds for money you received from us or from your bank by an error (a refund that
was not owed or was too large, a hold let go that should have been charged): you owe it
back, we tell you first, and we may charge it to the card it went to or take it from a later
amount we owe you."

---

### E31. A claim against us that a host or a customer caused: who runs the defence, and late news

**What can happen.** Someone sues us over what Maya said on a call. The Host Agreement
(18.2) makes her pay our costs but, unlike Terms 18.2, does not say that we run the defence
or that she may not settle for us. Terms 18.2 promises "We will tell you about such a claim
promptly"; told three months late, the user says the promise was broken, so she owes nothing.

**Covered today?** Weakly: Terms 18.2; Host Agreement 18.2.

**The clause.** Terms of Service, 18.2. Replace "We will tell you about such a claim
promptly." with "We tell you about such a claim once we know that it concerns you. A delay in
telling you frees you only as far as the delay harmed the defence."

Host Agreement, 18.2. Add at the end: "Sections 18.2 and 18.4 of the Terms of Service apply:
we may run the defence with lawyers we choose, you help as we reasonably ask, and you may not
settle a claim or admit anything for us."

---

### E32. A notice period we set ourselves and miss

**What can happen.** The Terms say we answer a complaint "within 14 days" (22.9; Host
Agreement 17.6) or "within 30 days" (Host Agreement 8.3). The founder is ill and answers on
day 20. The host says the pause is void and claims her lost income for the six days.

**Covered today?** No.

**The clause.** The last sentence of the new Terms 25.3 in E14 ("Where these documents name a
time in which we answer or tell you something, we aim to keep it; being late does not undo
our decision and gives no claim to money, as far as the law allows.").

**Risk that stays.** For business hosts in the United Kingdom and Europe, handling complaints
within a reasonable time is a duty by law (Regulation 2019/1150, Article 11; not checked at
the source). The sentence gives way there.

---

### E33. The class waiver read as if it left "private attorney general" cases open

**What can happen.** A California host brings a claim "for the State" for herself and all
other hosts, under the law that lets a worker sue in the State's place. Section 20.6 says
"CLASS, A GROUP OR A REPRESENTATIVE ACTION" and sends what cannot be waived to court after
the arbitration. The words do not name this kind of case, and the Host Agreement says only
"as an individual".

**Covered today?** Weakly: Terms 20.6; Host Agreement 19.1.

**The clause.** Terms of Service, 20.6. Replace "AND NOT AS A PLAINTIFF OR MEMBER OF A CLASS,
A GROUP OR A REPRESENTATIVE ACTION." with "AND NOT AS A PLAINTIFF OR MEMBER OF A CLASS, A
GROUP, A REPRESENTATIVE ACTION OR AN ACTION BROUGHT IN THE PLACE OF THE STATE OR THE PUBLIC."

**Risk that stays.** California does not let a worker give up the part of such a case that
is brought for other workers; that part stays in court, as 20.6 already provides (the rule of
Viking River and Adolph v. Uber; not checked at the source).

---

### E34. A customer says the Host Agreement's rules were promises to him

**What can happen.** The Host Agreement says a host "takes every call personally" and must
pass the identity check. A customer harmed by a stand-in sues us for not enforcing "our own
contract", as the person the rule was written for.

**Covered today?** Weakly: Terms 9.6 and 25.6.

**The clause.** The second sentence of the new 25.6 in E1 ("No other user gets a right from
your agreement with us...").

---

### E35. The founder's own name on Stripe, the web address or a store listing

**What can happen.** The company exists, but for some weeks the Stripe account, the web
address or the store listing is still in the founder's name, and the card statement shows
it. A claimant says the founder is therefore the seller and the party.

**Covered today?** No.

**The clause.** The paragraph "Accounts held for us" in the new 25.4 in E2.

**Risk that stays.** Words do not replace moving the accounts. A court looks at who really
took the money.

---

### E36. A host's page promise against "we may end a special arrangement"

**What can happen.** The founder gives one host a lower fee or a higher top price as a
favour, by email. Later it is taken back; she says it was agreed for good.

**Covered today?** Weakly: Host Agreement 6.1 covers the higher top price only.

**The clause.** The last sentence of the new Terms 25.1 in E14, which Host Agreement 19.3
applies to hosts.

---

### E37. Arbitration "if you live in the United States": judged on which day?

**What can happen.** Section 20.1 turns on where a person lives and names no day. A user who
lived in Ohio during the call and in Spain when he sues says section 22 applies; one who
moved the other way says he never had a chance to opt out.

**Covered today?** Weakly: Terms 20.1 and 22.

**The clause.** The paragraph "Where you live" in the new 21.5 in E23.

---

### E38. The United Kingdom and Europe: the new clauses added to the list that gives way

**What can happen.** Several clauses above (E2, E4, E7, E14, E15, E17, E19) would be unfair
terms for a consumer there if they applied in full.

**Covered today?** For the old clauses, yes: Terms 22.2.

**The clause.** Terms of Service, 22.2. Replace "Sections 16, 17 and 19.2 (including 16.4,
17.5 and 17.6) apply to you only as far as your law allows;" with "Sections 1.6, 1.8, 2.5,
4.10, 16, 17, 18.4, 19.2, 19.4, 21.5, 21.6, 25.1, 25.3, 25.4, 25.8 and 25.16 (including 16.4,
17.5, 17.6 and 17.8) apply to you only as far as your law allows;"

---

## Covered already

Tested and found clearly covered. One line each.

1. A translation differs from the English: Terms 25.9.
2. An email from us bounces because the address is old: Terms 25.8, 3.1, 3.4.
3. Signing up with Google or Facebook, or in a phone app: Terms 1.4, 3.3, 13a.
4. Someone else made an account with your email address: Terms 1.4.
5. A user goes on using the Service after a change without being asked: Terms 23.2, last
   sentence (g8, C2 calls it the weak kind, and the new "yes" is what binds).
6. The wrong version shown at the button: the app refuses it (`shownIsCurrent`), and 17.6.
7. A new version reaching back to a dispute already raised: Terms 23.4.
8. A change to the arbitration section: Terms 20.10.
9. A claim after the time limit: Terms 21.3, with Texas and Florida.
10. A claim in the wrong court, a jury, a class action in court: Terms 21.2, 21.4.
11. Many claims at once from one law firm: Terms 20.8, 20.11.
12. A claim of sexual assault or harassment: Terms 20.4.
13. Small claims, and a report to an authority: Terms 20.4.
14. Consumers in the United Kingdom, the European Economic Area and Switzerland: Terms 22.
15. California and New Jersey: Terms 21.4, 25.11, 25.12.
16. No partnership, agency or employment; no user speaks for us: Terms 4.2, 25.7; Host
    Agreement 3.1, 3.5.
17. Apple as a third-party beneficiary: Terms 13a.3, 25.6.
18. A feature taken away or switched off: Terms 4.9.
19. A fee or a price limit changed for hosts: Host Agreement 6.1, 6.7.
20. A customer's account closed for no reason: Terms 24.2 (30 days).
21. The name on the screens differs from "Connect", or changes: Terms 1.1, 25.15.
22. An outage of another company (Stripe, the video service): Terms 13.3, 17.1.
23. A cyberattack: Terms 3.2, 17.1, 25.5. Claims under data-breach laws cannot be waived;
    the class waiver is what protects.
24. Electronic signatures and notices: Terms 15.1, 1.4.
25. Ideas a user sends us: Terms 12.
26. A user's promise about content, and claims by others because of it: Terms 10.4, 18.1.
27. A claim about a call sent against us: Terms 5.1, 19.1 to 19.3.
28. United States Government users: Terms 25.14.

## Sources read

Opened and read on 23 and 24 December 2026:

- California Civil Code section 1717: <https://california.public.law/codes/civil_code_section_1717>
- Directive 93/13/EEC, Annex, points 1(j), 1(n), 1(p), 1(q): <https://www.legislation.gov.uk/eudr/1993/13/annex>
- Federal Rule of Civil Procedure 65(c): <https://www.law.cornell.edu/rules/frcp/rule_65>
- Meta Platforms v. Bright Data, N.D. Cal., order of 23 January 2024, pages 1 to 4 and 36 to
  37: <https://storage.courtlistener.com/recap/gov.uscourts.cand.406956/gov.uscourts.cand.406956.181.0.pdf>
- Airbnb, Terms of Service (the first 100,000 characters): <https://www.airbnb.com/help/article/2908>
- Uber, General Terms of Use: <https://www.uber.com/legal/en/document/?name=general-terms-of-use&country=united-states&lang=en>
- DoorDash, Consumer Terms (the first 100,000 characters, to section 14): <https://help.doordash.com/legal/document?type=cx-terms-and-conditions&region=US&locale=en-US>
- Discord, Terms of Service: <https://discord.com/terms>

Not checked at the source (each is marked in the text): Donovan v. RRL Corp. (Justia refused
the page; a search summary only); the rule on novation and release in advance; recoupment in
bankruptcy; the New York Convention; Regulation (EU) 2019/1150, Articles 4 and 11; the Uber
driver cases on opt-outs; the California cases on a one-sided way out of arbitration; Viking
River and Adolph v. Uber; the rule that a consumer contract is read against its writer; the
rule that a minor may undo a
contract; California's notice rule for consumer claims; the United States rules on blocked
money; Australia's law on unfair terms; the card networks' rules. Upwork's agreement could
not be fetched and was not used.

In the repository: the Terms of Service, Host Agreement and Payment Terms of 2026-12-23 (the
Terms in full; Host Agreement sections 1 to 9 and 17 to 21; Payment Terms opening, sections 1
to 3 and 9 to 15); Privacy Policy 2026-12-25, section 4.4; `docs/legal/README.md`;
`docs/legal/lawyer-review-2026-12-23/README.md`, `g8-core-protection-clauses.md` and
`applied-terms-of-service.md`; `docs/for-the-lawyer.md`, sections 9, 10, 14, 17 and 117;
`plans/46-agreements-live.md` and `plans/91-accept-new-terms-when-opening-connect.md`;
`src/legal/accept.ts`, `src/legal/versions.ts`, `src/lib/terms.ts`,
`src/components/site-page.tsx`, `src/app/robots.ts`.
