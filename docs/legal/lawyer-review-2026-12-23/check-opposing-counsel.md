# Check: the three new versions, read by the other side's lawyer and then by a judge

Written on 24 December 2026 by a checking helper acting as the lawyer. Not a licensed
lawyer's advice. Nothing was edited: the lead applies the fixes.

**What was read.** The new Terms of Service, Host Agreement and Payment Terms (all
2026-12-23), each in full, and each against the version before it with `git diff --no-index`.
The three "applied" logs, `g8-core-protection-clauses.md` in full, the parts of g1 and g2
behind the clauses questioned here, and `docs/legal/README.md`.

**How to read this.** "Must-fix" means: a judge could use it against us, or it takes away
protection we had, and the fix costs nothing. "Improvement" means: safer or shorter, the
lead's choice. Quoted text is joined across line breaks. "Current" is in the file today,
"New" is ready to paste.

**The count.** 16 must-fix. 27 improvements. 11 cuts for length.

**The short result.** The core is sound: the cap, the release, the class waiver and the
one-year limit each still fall alone if they fall. Nothing new is likely to bring down the
whole arbitration section. But the new text has three weak spots in section 20 itself, two
survival lists that leave out the money clauses, four sentences in the Payment Terms that a
customer's lawyer would quote back at us, and about twenty new sentences that promise
something no law asks us to promise.

**Two rulings respected.** The narrower carve-out in Terms 17.3 and the cap on what a
claimant pays (20.7, first two sentences) are not findings here. M2 is about the sentences
that follow that cap, not the cap.

---

## Must-fix

### M1. Terms 20.11 and 20.8: what happens when the class waiver fails, or the provider will not run the stages

**What is wrong.** Three things.

First, 20.11 says: "If any part of this section other than 20.6 or 20.8 cannot be enforced,
the rest stays." It then says what happens if 20.8 fails. It says nothing for 20.6. The other
side will read the silence this way: "20.6 is named as an exception to 'the rest stays', so if
the class waiver fails for my claim, the rest does not stay, and the whole arbitration section
is gone." 20.6 itself says the opposite (only that claim goes to court). Two readings of the
most important sentence in the section is one too many.

Second, our way out under 20.8 works only if a **court** strikes 20.8, or after the first
group and the mediation. g8 itself says the provider "may decline" to run our stages. If it
does, 20.5 only sends us to another provider. Then every claim runs at once and each one
costs us fees: the very thing 20.8 was rewritten to stop.

Third, 20.8 starts when 25 claims "are brought". Since waiting claims "are not filed with the
provider", "brought" has to mean the notice of 20.2. The text does not say so. A law firm
will say the rule starts only once 25 are filed, with fees due for each.

**Why it matters.** This is the clause that decides whether 1,000 claims cost us nothing or
several hundred thousand dollars.

**Fix.** In 20.8, first sentence:

Current:
> If 25 or more claims that are alike are brought against us by the same or coordinated
> lawyers, they are handled in groups:

New:
> If 25 or more claims that are alike are raised against us by the same or coordinated
> lawyers, by a notice under 20.2 or by a filing with the provider, they are handled in
> groups:

Replace 20.11:

Current:
> 20.11 **If part of this section fails.** If any part of this section other than 20.6 or 20.8
> cannot be enforced, the rest stays. If a court decides that 20.8 cannot be enforced for a
> group of claims, those claims are decided in court under section 21 and not in arbitration;
> nothing else in this section changes. This section stays in force after your account is
> closed.

New:
> 20.11 **If part of this section fails.** If a part of this section cannot be enforced, the
> rest stays, with two special rules. If 20.6 cannot be enforced for a claim or a remedy, that
> claim or remedy is decided in court as 20.6 says, never in a class or group arbitration, and
> everything else stays in arbitration. If a court decides that 20.8 cannot be enforced for a
> group of claims, or the provider will not handle them in the way 20.8 sets out, those claims
> are decided in court under section 21 and not in arbitration; nothing else in this section
> changes. A claim that goes to court under this section is still brought for one person only,
> as section 21.2 says. This section stays in force after your account is closed.

**Risk that stays.** In a California court the class waiver of 21.2 will probably not hold for
claims under its consumer law (g8 says so). So claims that leave arbitration there can still
become one class action. No wording cures that.

### M2. Terms 20.7: the offer to settle fights the cap in the same clause

**What is wrong.** The clause first says: "You never pay the provider more to start a claim
than it would cost you to file the same claim in a court where you live; we pay the rest of
what the provider's rules ask." Five sentences later it says a person who refuses our offer
and then wins less "pays the costs the other side had from then on", and "Costs" means "the
provider's and the arbitrator's fees". Those are the fees we just promised to pay.

**Why it matters.** A contract is read against its writer, so the first sentence wins and the
second does nothing, except that a California judge still counts it as a term that scares
people off claiming. California also forbids a provider to run a consumer arbitration under
a term that makes a losing consumer pay the other side's fees (Code of Civil Procedure
section 1284.3(a)). "As far as the law allows" saves it there, but says nothing about which
sentence wins elsewhere. The rule is at the market's level (DoorDash has one); it only needs
to say plainly how it fits the cap.

Also: "or longer if the provider or the arbitrator allows it". In California an extension of
the due date must be agreed by all parties (section 1281.98(a)(2)). If we lean on a
provider's extension there, we can lose the right to arbitrate.

**Fix.**

Current:
> Each of us has 45 days from the date of the provider's invoice to pay a fee or a cost that is
> ours to pay, or longer if the provider or the arbitrator allows it.

New:
> Each of us has 45 days from the date of the provider's invoice to pay a fee or a cost that is
> ours to pay, or longer if you and we both agree in writing.

Current:
> that side does not recover its own costs from after the offer and pays the costs the other
> side had from then on, as far as the law allows. "Costs" here means the provider's and the
> arbitrator's fees, not lawyers' fees.

New:
> that side does not recover its own costs from after the offer and pays the costs the other
> side had from then on. This is the one case in which you can pay more than the first
> sentences of this section 20.7 say. It applies only where the law of the place where you
> live allows it; where that law does not, the offer only stops that side recovering its own
> costs from after the offer. "Costs" here means the provider's and the arbitrator's fees, not
> lawyers' fees.

### M3. Terms 20.3: the new exception hands every claimant a first trip to court

**What is wrong.** New words: a court decides "whether a claim is one that the law does not
allow to be sent to arbitration (20.4)". The law asks for this only for claims of sexual
assault and sexual harassment (9 U.S.C. § 402(b); g8 opened it, I did not open it again).
As written, any claimant can say "the law does not allow my claim to be arbitrated" and have
a judge decide first. That undoes the sentence before it, which gives that question to the
arbitrator.

A second, older weakness in the same sentence: "decides whether a dispute must be arbitrated"
does not clearly say that the arbitrator also decides whether section 20 itself is valid.
Courts ask for "clear and unmistakable" words here.

**Why it matters.** Carve-out widened beyond what the law requires. The research gives a
good reason for the narrow version only.

**Fix.**

Current:
> The arbitrator, and not a court, decides whether a dispute must be arbitrated, except that a
> court decides whether the class-action waiver in 20.6 or the rules for many claims in 20.8
> are valid, whether the step in 20.2 was taken, and whether a claim is one that the law does
> not allow to be sent to arbitration (20.4).

New:
> The arbitrator, and not a court, decides whether a dispute must be arbitrated, including
> whether this section 20 is valid, can be enforced and covers the dispute. There are three
> exceptions, which a court decides: whether the class-action waiver in 20.6 or the rules for
> many claims in 20.8 are valid; whether the step in 20.2 was taken; and whether a claim is a
> claim of sexual assault or sexual harassment that federal law lets you bring in court
> (20.4).

### M4. Host Agreement 17.8 and Terms 24.3: the lists of what stays leave out the money clauses

**What is wrong.** Host Agreement 17.8 keeps "Sections 2.5, 5.2, 7.4, 7.7, 8, 9, 13 (as far as
it says), 15, 16, 18 and 19". Missing: 2.2 (the earlier payout account stays open for
take-backs), the new 2.3 (her permission for us to act in her Stripe account), all of section
3 with the new 3.10 (a claim to be an employee always comes after the end), 14, 17.6 ("That
is all we owe you for a wrong decision"), and all of section 21 (take-backs in the six
countries). The writer's log flags 2.3 and 21; nobody fixed it.

Terms 24.3 was not updated for the new clauses either. It leaves out 6.3 (no reversing a
proper charge), 7.2 (no recording, no keeping the picture), the new part of 8.2 (no AI
training) and 9.6 (no duty to watch).

**Why it matters.** A host who closes her page and then loses a bank dispute will say: "My
permission in 2.3 ended with the agreement." A person who closes the account and then posts
a recording will say the ban ended too.

**Fix.** Host Agreement:

Current:
> 17.8 **What stays.** Sections 2.5, 5.2, 7.4, 7.7, 8, 9, 13 (as far as it says), 15, 16, 18
> and 19 stay in force after this agreement ends.

New:
> 17.8 **What stays.** Sections 2.2, 2.3, 2.5, 3, 4.8, 5.2, 6.5, 7.4, 7.6, 7.7, 8, 9, 12.3, 13
> (as far as it says), 14, 15, 16, 17.3, 17.6, 18, 19 and 21 stay in force after this
> agreement ends, and so does every other part that, by what it says, is meant to apply
> afterwards.

Terms:

Current:
> Sections 1.6, 5.2, 7a.3 to 7a.6, 9.1, 9.3a, 10.3 (as far as it says), 11, 12, 13a, 14, 16 to
> 22 and 25 stay in force.

New:
> Sections 1.6, 4.3 to 4.6, 5.2, 6.3, 7.2, 7a.3 to 7a.6, 8.2, 9.1, 9.3a, 9.6, 10.3 (as far as
> it says), 10.4, 11, 12, 13a, 14, 15.1, 16 to 22, 23.4 and 25 stay in force, and so does every
> other part that, by what it says, is meant to apply after an account is closed.

### M5. Payment Terms 4a.6: "Connect collects it for the host" are the words of the debt-collection law

**What is wrong.** New sentence, about the unpaid part of a call now: "The amount is owed to
the host, and Connect collects it for the host."

**Why it matters.** United States law calls a "debt collector" anyone who "regularly collects
or attempts to collect ... debts owed or due ... another" (15 U.S.C. § 1692a(6)). Our sentence
says exactly that about ourselves, for a consumer's unpaid bill, followed by emails that ask
for payment and a block on new calls. We are probably outside that law, because the debt
began with us and was not overdue when we got it (exceptions (F)(ii) and (F)(iii) of the same
paragraph). But there is no reason to describe ourselves in the statute's own words, and
several states have stricter laws of their own (not checked). The rest of the documents say
"takes the payment for the host". Say that here too.

**Fix.**

Current:
> The amount is owed to the host, and Connect collects it for the host. You pay it on Connect
> only.

New:
> You pay it on Connect only, like any other payment for a call: Connect takes it for the
> host (section 1.1).

Host Agreement 8.7 ("The unpaid amount is the customer's debt to you, not ours") can stay: it
is said to the host and protects us from her.

### M6. Payment Terms 4a.4: "whatever the call screen showed"

**What is wrong.** New: "what you owe follows the Service's record of the call (section 4.3),
whatever the call screen showed or did not show."

**Why it matters.** "Did not show" is fair: there is no running clock, and the text says so
in bold. "Showed" goes further: it says the customer pays by our record even if our own
screen told him something else. No court will hold a person to a bill that contradicts what
our own screen displayed, and the sentence fights two others: the opening paragraph ("what
that page shows you is what applies") and 4.3 ("unless you show that it is clearly wrong").
This is a call with no upper amount, up to 24 times the 15-minute price. It is the clause a
judge will read most strictly in the whole document. Do not give him an unfair sentence to
start from.

**Fix.**

Current:
> Keeping track of the time is your part: what you owe follows the Service's record of the
> call (section 4.3), whatever the call screen showed or did not show.

New:
> Keeping track of the time is your part: what you owe follows the Service's record of the
> call (section 4.3), also where the call screen did not show the time.

### M7. Payment Terms 4.1 and 2.2 against 8.3: the "End call now" charge contradicts the main charging rule

**What is wrong.** 4.1 says without exception: "You are charged for the time the host was
connected to the call during the time you booked". 8.3 says a customer who ends the call pays
"the rest of the time you booked" too, when the host is no longer connected. And the list of
what a saved card may be charged for (2.2) names sections 3, 4, 5 and 6, not 8.

**Why it matters.** This is the charge customers will fight most ("I hung up after five
minutes and paid for thirty"). Their lawyer will say: 4.1 is the rule, my card permission
points to 4.1, and a doubt is read against Connect. 1.6 helps us, but the fix is two short
changes.

**Fix.** In 4.1, add after the first sentence:

New:
> There is one case in which you pay for booked time although the host was no longer
> connected: when you end the call yourself (section 8.3).

In 2.2:

Current:
> - charge it after the call for what you owe (section 4);

New:
> - charge it after the call for what you owe (sections 4 and 8);

### M8. Payment Terms 2.2, the opening paragraph and 9.1: the contract now describes where our own screens hide things

**What is wrong.** New text tells the reader that the card permission is "inside "Full
details" above the button (for a call now, in a fold of their own)", that a phone app "may
show them in a fold of their own, or beside a box you tick", and that pressing the button
binds "whether or not you opened the fold". The opening paragraph now says the page shows the
rule "in view or under "Full details"". 9.1 says the refund request is "behind the "⋯"
button".

**Why it matters.** Two reasons. These are facts about screens, in three layouts, and the
first redesign makes them untrue. And they read as our own admission that the permission to
charge a card, and the way to ask for a refund within 24 hours, are out of sight. The
protection is in one sentence only: "You agreed to this section 2.2 when you accepted these
terms." Keep that, drop the map. The opening paragraph also still says "always", and makes
the page win on every rule, so a rule the page leaves out can be said not to apply.

**Fix.** Opening paragraph:

Current:
> **The page where you pay always shows the exact amount, time and rule for your own payment,
> in view or under "Full details" on that page, and what that page shows you is what applies
> to that payment.**

New:
> **The page where you pay shows the amount, the time and the main rules for your own
> payment. Where that page and this document give a different amount or time, the page
> decides for that payment; every other rule of this document applies as well.**

2.2:

Current:
> The words under "Card terms" say this for your own call, with the host's price. On the
> website they are on the page where you ask, inside "Full details" above the button (for a
> call now, in a fold of their own). A phone app may show them in a fold of their own, or
> beside a box you tick. **You agreed to this section 2.2 when you accepted these terms.
> Pressing the button applies it to that call, whether or not you opened the fold.**

New:
> The page where you ask repeats this for your own call, with the host's price, under "Card
> terms". **You agreed to this section 2.2 when you accepted these terms, and pressing the
> button that sends your request applies it to that call.**

9.1:

Current:
> you can ask for a refund on the call's page (on the website, behind the "⋯" button there),
> once for each call,

New:
> you can ask for a refund on the call's page, once for each call,

The same kind of screen detail is in Payment Terms 12.1 and Terms 22.7 ("under "Full
details""): write "before you ask" there. One test in `registry.test.ts` reads the "Card
terms" sentence.

### M9. Terms 9.3a and 25.13: the list of automatic steps reads as complete

**What is wrong.** 9.3a says "Some steps are taken by our software ... You agree to that.
Today the Service by itself:" and then lists thirteen. The notice summary in
`src/legal/versions.ts` calls it "the full list". The Service does more by itself than the
list holds (it ends a call now, switches "available now" on and off, sets a price down to the
limit, limits requests, makes a customer follow a host, sends earnings for the six countries
after 75 days).

**Why it matters.** "You agreed to these thirteen" is what the other side will say about
step fourteen. Also, 25.13 says only that ""Such as" and "including" introduce examples". The
documents mostly say "for example" and "today".

**Fix.** 9.3a:

Current:
> You agree to that. Today the Service by itself:

New:
> You agree to that. These are the main ones today. There are others, and we may add, change
> or drop steps. Today the Service by itself:

25.13:

Current:
> "Such as" and "including" introduce examples, not a complete list.

New:
> "Such as", "including" and "for example" introduce examples, not a complete list. "Today"
> marks how the Service works on the effective date; it can change as these documents say.

In `versions.ts`, change "the full list of steps" to "a list of the main steps".

### M10. Host Agreement 3.10: "we may at once stop offering hosting in that place"

**What is wrong.** New clause: if an authority finds that a host was our employee, "we may at
once stop offering hosting in that place, or change how it is offered there".

**Why it matters.** We already have this right, without a trigger, in 17.2: "We may also stop
offering hosting in your country, or altogether." Said here, tied to a host winning her case,
it reads as a threat: go to the labour office and we shut your country down. In a case about
her status this sentence would be the first one read to the judge, as proof that we punish
hosts who claim rights, and punishing a person for a wage claim is itself unlawful in many
places (not checked). It adds no right and costs a lot.

**Fix.**

Current:
> everything you were paid through the Service for that time counts toward whatever the law
> then says we owe you, as far as that law allows; we may at once stop offering hosting in
> that place, or change how it is offered there; and the rest of this agreement stays in
> force.

New:
> everything you were paid through the Service for that time counts toward whatever the law
> then says we owe you, as far as that law allows, and the rest of this agreement stays in
> force.

### M11. Host Agreement 4.13: "free ... to leave it unanswered" is not true

**What is wrong.** New: "you are free to decline it or to leave it unanswered." But 17.2b
stops her hosting when three people's requests run out unanswered while she is away.

**Why it matters.** Section 3 rests on "declining a request has no consequence" (3.7). That
stays true. Not answering has a consequence, and the agreement must not say otherwise: the
UK court in the Uber case looked hard at what happens to a person who does not respond.

**Fix.**

Current:
> A request on short notice is a request like any other: you are free to decline it or to
> leave it unanswered.

New:
> A request on short notice is a request like any other: you are free to decline it. Section
> 17.2b says what happens when requests run out unanswered while you are away.

### M12. Terms 15.4b: a promise about every advertising email

**What is wrong.** New: "Every advertising email from us says that it is one, gives our
postal address, and has a link that stops such emails."

**Why it matters.** The federal law on advertising email asks these three things of us, but
it gives the person who received the email no right to sue (not checked at the source).
Written into the contract, each of the three becomes a promise, and a missing address line
becomes a breach of contract that anyone can claim. The research file (g6) wanted the user to
know how to stop the emails. One sentence does that.

**Fix.**

Current:
> Every advertising email from us says that it is one, gives our postal address, and has a
> link that stops such emails. Stopping them does not stop the emails in section 15.2.

New:
> You can stop advertising emails from us with the link in them. Stopping them does not stop
> the emails in section 15.2.

### M13. Terms 7a.1a and Host Agreement 4.11a: "Nobody at Connect reads a note unless it is reported", "and we then read it"

**What is wrong.** Terms 7a.1a: "Nobody at Connect reads a note unless it is reported." In
the same clause 7a.5 is made to apply (we hand notes to the authorities), and Host Agreement
15.3 says we read notes for "a legal claim or the law". So the "nobody" is already untrue on
our own text. Host Agreement 4.11a: "The person can report it, and we then read it" is a
promise to act on a report. Terms 9.6 says we make no such promise.

**Why it matters.** A platform is protected for what users write, not for its own promise to
read reports (the Yolo case in g8). And "nobody reads" is a privacy promise we cannot keep in
a dispute.

**Fix.** Terms 7a.1a:

Current:
> Nobody at Connect reads a note unless it is reported.

New:
> We do not read notes as a matter of routine.

Host Agreement 4.11a:

Current:
> Nobody at Connect reads a note before it is shown. The person can report it, and we then
> read it.

New:
> Nobody at Connect reads a note before it is shown. The person can report it, and we may
> then read it and act as section 17 allows.

### M14. Host Agreement 4.2, 8.1 and 4.12: "instant call" no longer means anything

**What is wrong.** The Payment Terms writer removed "instant call" everywhere, because a paid
call with a chosen length that starts at once no longer exists. The Host Agreement still says
"(for an instant call, the time you were both connected)" in 4.2 and "(for an instant call,
only for time you were both there)" in 8.1. And 4.12 says the Service "may offer" calls now
without a length, while Payment Terms 4.2 says "A paid call now has no fixed length."

**Why it matters.** These are the sentences that say what a host is paid when a customer is
late. An undefined term there is read against us, and three names for one thing ("instant
call", "call now", "your "available now" calls") invite a fourth reading.

**Fix.** 4.2: replace "for an instant call" with "for a call now". 8.1, last point: the same.
4.12, first sentence:

Current:
> The Service may offer your "available now" calls without a length to choose.

New:
> A paid call that you take while you are "available now" is a "call now": it has no length
> to choose (Payment Terms, section 4a).

### M15. Payment Terms 2.2 and Terms 15.2: promises to keep records

**What is wrong.** Payment Terms 2.2, new: "We keep a record of the words you were shown, of
the moment you pressed the button, and of the card." Terms 15.2, new: "Your account keeps the
record of every request and call, and you can save or print it at any time."

**Why it matters.** The first is meant to help us prove consent. Written as a promise, it
does the opposite on the day a record is missing: "Their own terms say they keep it; they
cannot show it; decide against them." The second promises every record for ever, which
contradicts the keeping periods of the Privacy Policy.

**Fix.** Payment Terms 2.2:

Current:
> We keep a record of the words you were shown, of the moment you pressed the button, and of
> the card.

New:
> We may keep a record of the words you were shown, of the moment you pressed the button, and
> of the card; such a record is evidence of what you agreed to (Terms of Service, section
> 17.6).

Terms 15.2:

Current:
> Your account keeps the record of every request and call, and you can save or print it at
> any time.

New:
> Your account shows your requests and calls for as long as the Privacy Policy says we keep
> them, and you can save or print them while they are shown.

### M16. Host Agreement 13.8: three small promises in the search-engine clause

**What is wrong.** "You ask us to make the public part of your page as easy to find as we
can": a host can read "as we can" as our duty to do our best at it. "we stop handing it over
at once": copies in caches and feeds do not stop at once. "if you ask us ... we ask the large
search engines to drop their copies": a promise no law asks of us for a host in the United
States.

**Fix.**

Current:
> **You ask us to make the public part of your page as easy to find as we can, and you
> expressly agree that we hand it to search engines, AI services and other websites and apps,
> in a form made for machines:**

New:
> **You ask us to let the public part of your page be found, and you expressly agree that we
> may hand it to search engines, AI services and other websites and apps, in a form made for
> machines:**

Current:
> When you hide your page, unlink an account or close your account, we stop handing it over
> at once, and if you ask us at [SUPPORT EMAIL] we ask the large search engines to drop their
> copies.

New:
> When you hide your page, unlink an account or close your account, we stop handing it over;
> it can take some time until that shows everywhere. If you ask us at [SUPPORT EMAIL], we may
> ask the large search engines to drop their copies.

---

## Improvements

### I1. Terms 10.3: the permission covers "on the Service" only

The permission is "to show it on the Service". But the Service puts a person's name (and
photo) into emails, phone notifications, calendar entries (7.7: "An entry names the other
person") and link previews. Those are not "on the Service" as 1.2 defines it.

Current:
> and to show it on the Service to the people the Service is built to show it to.

New:
> and to show it to the people the Service is built to show it to: on the Service, and in the
> emails, notifications, calendar entries and link previews that the Service sends or makes.

### I2. Terms 24.2: 30 days' notice to close a customer's account, for everyone

The right to close without a reason is new and good. The 30 days are a deadline we set
ourselves. g8 gives a reason for the United Kingdom and Europe only (their unfair-terms
rules); it says itself that in the United States closing at will is fine and that Discord,
Cameo and Patreon give no notice. The founder's rule says: keep the stricter reading.

Current:
> We may also close a customer's account for any other reason, or without giving one, by
> telling you by email at least 30 days before; calls you had booked for after that day are
> cancelled at no charge to you.

New:
> We may also close a customer's account at any time for any other reason, or without giving
> one, by telling you by email; calls you had booked that have not started are cancelled at
> no charge to you.

Add to section 22:
> 22.13 **Closing your account without a reason.** If we close your account under the second
> sentence of section 24.2, we tell you by email at least 30 days before.

### I3. Terms 21.3: the one-year limit now binds our own money claims in so many words

"This is the same for you and for us" is right (g8: a one-sided limit was struck in 2025).
But it also covers what hosts and customers owe us. Taking money back through Stripe is not
"starting a claim", and the text should say so, so that nobody argues a take-back is barred
after a year.

Add after "This is the same for you and for us.":
> Taking back, holding or setting off money as these documents allow is not starting a claim,
> and stays possible after that time.

### I4. Terms 4.9: one sentence that makes the many new numbers settings, and seven softer sentences

The Payment Terms say at the top that their numbers "are the ones in force on the effective
date". The Terms and the Host Agreement have no such sentence, and the new text is full of
exact numbers and "we do not" sentences about screens.

Add at the end of Terms 4.9:
> The numbers and times these documents give for how a feature works (for example how long a
> request waits, or how long you can rate) are the ones in force on the effective date. We
> may change them, and the Service shows the ones that apply. This does not cover prices, our
> fees, or the time you have to cancel, to ask for a refund or to object: those change only
> as section 23 and the Host Agreement say.

And soften these new sentences in the Terms:

- The short version. Current: "It gets no sound and no picture of your call". New: "It is set
  up to get no sound and no picture of your call". (7.3 already says "is set up so that".)
- 7.1a. Current: "that moment can come up to 2 minutes after the press". New: "that moment
  can come some time after the press (today up to about 2 minutes)".
- 7.1a. Delete: "For every other call you see your own picture first and press a button to
  enter." Change "Your browser or phone still asks for its own permission the first time" to
  "Your browser or phone may still ask for its own permission."
- 4.8. Current: "Nobody is shown the rating one particular person gave, only averages." New:
  "Users are shown averages, not the rating one particular person gave."
- 9.2. Current: "You can block a person where the Service shows "Block": on a call's page, in
  a conversation, and on a host's page." New: "You can block a person where the Service shows
  "Block"."
- 13.2a. Current: "We do not choose, watch or check these videos." New: "We do not watch
  these videos or check what is in them." (9.3a says we check a video's title, and 22.8 says
  we choose a "Suggested" one.)
- 7.7. Delete "and we do not read such answers".
- 14. Current: "and a host you unfollowed is not followed again for you". New: "and the
  Service is set up not to follow a host for you again once you have unfollowed".

### I5. Terms 5.3 and 5.4a, Payment Terms 1.3: the price that counts, and the bank's own fee

5.3 says the price that counts is the one "on the booking page at the moment you book". A
call now, a membership, added time and a tip have no booking page. 16.4 already says "the
page where you book or pay".

Current:
> **The price that counts is the one the Service itself shows you on the booking page at the
> moment you book.**

New:
> **The price that counts is the one the Service itself shows you on the page where you book,
> ask or pay, at that moment.**

5.4a says "A host's move changes nothing in what you pay". For a host in the six countries
the card is charged in the host's own name (5.2), and a customer's bank can then add its own
charge for a payment abroad (not checked for each bank).

Current:
> A host's move changes nothing in what you pay or in your rights under these Terms.

New:
> A host's move changes nothing in the price or in your rights under these Terms. Where a
> payment is made in the host's own name (section 5.2), your bank may treat it as a payment
> abroad and add a charge of its own; we do not control or receive it.

Payment Terms 1.3, add at the end:
> The same can happen where the payment is made in the name of a host in another country
> (section 1.1a).

### I6. Terms 8.2: the AI exception, and "a program that acts for you"

The exception lets "search engines and AI services ... use what they read there in their own
services", with no end and no limit. Say that it is a permission we can end.

Current:
> The one exception: search engines and AI services may read the pages that our robots file
> opens to them, as that file says, and use what they read there in their own services;

New:
> The one exception: search engines and AI services may read the pages that our robots file
> opens to them, as that file says, and use what they read there in their own services. We
> can end or narrow this permission at any time by changing that file, and it gives no right
> in anything the file does not open;

"use a program that acts for you to sign up, book, pay or write" also catches a password
manager, a screen reader and voice typing.

Current:
> - use a program that acts for you to sign up, book, pay or write on the Service;

New:
> - let a bot or an AI agent sign up, book, pay or write on the Service for you (a tool that
>   only helps you type, read or fill in a form is not meant);

### I7. Terms 19.2: the release protects fewer people than 17.5

17.5 was widened (agents, advisers, a company that owns or takes over Connect). The release
still names "Connect, its owners, directors, officers and staff".

Current:
> you release Connect, its owners, directors, officers and staff from every claim,

New:
> you release Connect and everyone named in section 17.5 from every claim,

### I8. Terms 13a.3: "claims about the app go to us" at the support address

The new Apple line sends "Questions, complaints and claims" to the support address and
phone. 20.2 wants a signed notice at the legal address. A law firm will say its email to
support was the notice.

Add at the end of that point:
> A notice of a dispute still has to be sent as section 20.2 says.

### I9. Terms 22.12: "always ... free of charge"

"You can always end the contract, free of charge, before a change takes effect". But 24.1
charges a late cancellation when an account is closed close to a booked call.

Current:
> You can always end the contract, free of charge, before a change takes effect (section
> 23.3).

New:
> You can end the contract before a change takes effect by closing your account (sections
> 23.3 and 24.1). Closing it costs nothing in itself.

### I10. Terms 4.5: "you have been given both"

"Both" can mean our Privacy Policy and Google's, or YouTube's terms and Google's policy.

Current:
> you confirm that you have been given both, and that we handle

New:
> you confirm that you have been shown our Privacy Policy and the Google Privacy Policy, and
> that we handle

### I11. Terms 7.2: "Only our staff see a picture"

There is no staff yet, and a lawyer, an insurer or a company that stores the picture for us
also sees it.

Current:
> Only our staff see a picture sent with a report, unless

New:
> A picture sent with a report is seen only by the people who handle reports for us, unless

### I12. Terms 1.4 and Host Agreement 1.3: do not describe the screen, and do not narrow how a new version is accepted

Terms 1.4 now says the form names the documents "right above its button" (it said "beside").
If one layout differs, the other side quotes our own Terms to show the notice was not where
we said. Host Agreement 1.3 used to say "again whenever we ask you to accept a new version".
It now describes one screen only, so any other way of asking looks unplanned.

Terms 1.4. Current: "names and links these documents right above its button". New: "names
and links these documents at its button".

Host Agreement 1.3:

Current:
> You accept a new version by pressing the button on the screen that asks you to: the sentence
> beside that button names the button and links the new version, and pressing it is your
> agreement and your signature.

New:
> You accept a new version whenever we ask you to: today by pressing the button on a screen
> that names and links the new version. Pressing it is your agreement and your signature.
> Section 19.2 says more.

### I13. Host Agreement 2.3: the permission reads as a closed list, and "only"

"what this agreement describes:" followed by a list will be read as the whole list. It lacks
charging in her name (21.2), our fees and charges (6, 21.5), and holds (7.4). And "we use
them only to run the Service" shuts out using her account details for a tax report, a fraud
check or a claim.

Current:
> You authorise us to do, in your payout account and for you, what this agreement describes:
> to have your share of payments sent to it, to have it paid out to your bank when you collect
> or when section 7.7 or 21.7 says, to give refunds, to answer a bank about a dispute, and to
> have amounts taken back as sections 9 and 21.8 say.

New:
> You authorise us to do, in your payout account and for you, everything this agreement
> describes. That includes: to have payments charged in your name where section 21 applies,
> to have your share of payments sent to it, to keep or take our fees and charges, to have it
> paid out to your bank when you collect or when section 7.7 or 21.7 says, to give refunds,
> to answer a bank about a dispute, to hold money back as section 7.4 says, and to have
> amounts taken back as sections 9 and 21.8 say.

Current: "we use them only to run the Service". New: "we use them to run the Service, to meet
the law and to protect our rights".

### I14. Host Agreement 6.7: reasons for a fee change

The old text was "We may change our fees." The new one lists four cost reasons after "for
example". A host will argue that only reasons of that kind count.

Current:
> We may change our fees, for example when Stripe changes its prices,

New:
> We may change our fees for any reason, for example when Stripe changes its prices,

### I15. Host Agreement 18.5a: "says less"

"Where a sentence there says less than this agreement, this agreement decides." The danger
is a page that says more ("paid within 24 hours").

New:
> Where a sentence there differs from this agreement, this agreement decides.

### I16. Host Agreement 8.7: a debt she may not collect and we need not collect

New: "The unpaid amount is the customer's debt to you, not ours. You may not ask the customer
for it yourself or take it outside Connect". Together with "we are not obliged to collect",
she has a debt nobody may collect. Her lawyer will say that a rule which leaves her no way at
all is unfair, and turn to us.

Add after "(sections 5.3 and 9.1).":
> This does not take away a right the law gives you to claim it in a court.

### I17. Host Agreement 9.4 against 9.2 (older text)

9.2: for a dispute caused by her breach "you owe us that fee too". 9.4: "For one bank dispute
you never owe more than the bank took back."

New 9.4, last sentence:
> For one bank dispute you never owe more than the bank took back, plus the bank's fee where
> section 9.2 says you owe it.

### I18. Host Agreement 16.2a: "We tell you before we start"

A tax duty can be found out late, or start at once. No law asks us to give notice first.

Current:
> We tell you before we start doing this for a country or a state.

New:
> We tell you when we start doing this for a country or a state, beforehand where we can.

### I19. Host Agreement 21.8a: "the difference is ours"

"you give back no more of your own money than arrived ... if the exchange rate has moved
since, the difference is ours." This is a promise that we pay a currency loss. If Stripe
already works a refund out at the rate of the first payment, it is only a description, and
should be written as one. How Stripe does this was not checked.

If it is Stripe's own rule, new:
> When a payment is refunded, Stripe takes back the amount in your money at the rate of the
> payment it belongs to.

If it is not, the founder should decide whether to carry that loss.

### I20. Host Agreement 17.4 against the new "without giving a reason"

New in 2.1: "We may hide a page whose host has not passed the check, at any time and without
giving a reason." New in 13.5: "at any time and without giving a reason". But 17.4 promises
every host "the reasons, including the rule and the facts we relied on" for any restriction.
The promise wins when the two clash.

17.4, new beginning:
> 17.4 **Telling you why.** Except where this agreement says that no reason is given (sections
> 2.1 and 13.5), when we restrict or close your page we tell you by email,

### I21. Host Agreement, the short version: two consents a host will not expect

The writer's log says it: the short version does not mention that her videos become posts
the moment she connects a channel (13.5), or that her page is handed to search engines and AI
services (13.8). A permission that surprises is weaker when it is only in section 13. Add:

> - **Your public videos show on Connect as posts** from the moment you connect a channel, and
>   **your page is handed to search engines and AI services.** You can switch each off:
>   sections 13.5 and 13.8.

### I22. Promises about safety (three small ones)

- Host Agreement 2.1, new: "your account is paused at once and your page is no longer shown".
  Delete "at once".
- Terms 9.3a, new: a text post is hidden "until a person at Connect has looked at it". That
  promises that a person will look. New: "it then stays hidden unless a person at Connect
  restores it".
- Terms 4.4 (older text, the largest safety statement in the document): "Every host has
  passed an identity check before they take a call". If one host ever slips through, this is
  the sentence in the complaint. New: "The Service is built so that a host must pass an
  identity check before taking a call".

### I23. Terms 7.5 and Payment Terms 8.3: "You are told this when you book"

Terms 7.5: "You are told this when you book." Payment Terms 8.3: "The booking page says this
before you book." Both state a fact about a screen. The Terms now say the rule themselves, in
bold, in the short version. Delete both sentences.

### I24. Payment Terms 13.1: tax "comes out of the price you were shown"

New: "That stays so where a law makes Connect, and not the host, collect such a tax: it comes
out of the price you were shown." This binds us to a price with tax inside, everywhere. Some
sales-tax laws ask that the tax be shown apart. Texas, for one, punishes a seller who tells a
customer that the tax is not part of the price he pays, and lets a seller pay it for him only
if the receipt shows the tax apart (Tax Code § 151.704).

New:
> That stays so where a law makes Connect, and not the host, collect such a tax: it comes out
> of the price you were shown, unless that law says the tax must be shown or added apart. The
> page where you pay then shows it before you pay.

### I25. Payment Terms 4.3: "ask ... and we send it to you"

A new promise (the writer's log names it). The record also holds the host's connection times.

Current:
> If you want the record behind a charge, ask [SUPPORT EMAIL] and we send it to you.

New:
> If you think a charge is wrong, write to [SUPPORT EMAIL] (section 9.7); we may send you the
> part of the record that the charge rests on.

### I26. Host Agreement: four new facts about screens and timing

- 4.12. Current: "switches it on again for you by itself,** within 5 minutes,". New:
  "switches it on again for you by itself,** shortly after,".
- 2.2. Current: "Your earlier payout account stays open at Stripe, unused,". New: "Your
  earlier payout account is left open at Stripe, where Stripe allows it,".
- 17.2b. Current: "you get no warning before it beyond the email about each request". New:
  "you get no separate warning before it".
- 12.2. Delete: "No host has more than three posts among ten while another host still has one
  to show." Add at the end of 12.2: "This says what counts most today; we may change it."

### I27. Payment Terms: four new facts that are settings

- 11.5. Delete ": today it offers none once you have rated the call 3 stars or fewer".
- 6.6. Current: "only one amount is ever taken". New: "only one amount is taken".
- 4a.1. Current: "You can ask for a new call at once, unless section 4a.7 stops you." New:
  "Nothing in these terms stops you asking for a new call, unless section 4a.7 does."
- 9.6. Current: "a person at Connect writes to the email address of your account". New: "we
  write to the email address of your account".

---

## Cuts for length (no protection lost)

L1. **Terms 7.7** says the same thing three times. About half the length:
> 7.7 **Your own calendar is only a copy.** We may put a booked call into your own calendar,
> by a calendar file in our emails or by the "Add to calendar" button. That entry is a copy
> for your convenience. It can be missing, late or out of date. **The time and the state of a
> call that its page on Connect shows are the ones that count, and a call is moved or
> cancelled only on Connect:** answering an invitation, or deleting or moving an entry,
> changes nothing on Connect, and the rules on cancelling late and on not showing up apply
> whatever your calendar showed. An entry names the other person of the call; who can see
> your calendar is for you to check.

L2. **Terms 22.8 and Host Agreement 12.2.** The law asks for the main things that decide the
order, not the weights. Delete "(a person counts double in this when a paid call is part of
that link; only the fact that a paid call took place is used, never an amount)" in 22.8 and
"(such a person counts double when a paid call is part of that link)" in 12.2. Each weight
is one more fact that a small change to the feed makes untrue.

L3. **Host Agreement 13.9** repeats Terms 4.5 (YouTube API Services, the YouTube terms). Keep
only its last three sentences (taking the permission back at the network), and begin them
with "Terms of Service, section 4.5, applies."

L4. **Host Agreement 15.2a and 15.2b** repeat 15.2. One sentence added to 15.2 does both:
"This holds for the list of your followers and for customers' names in a calendar of your
own: do not copy, export or match them, and do not use them to reach anyone outside
Connect." Keep "A follower has not asked you for anything."

L5. **Host Agreement 17.2 (the bold paragraph on automatic pauses) and 13.7a (the two
automatic steps)** repeat Terms 9.3a. Replace each list with "Section 9.3a of the Terms of
Service lists the steps the Service takes by itself", and keep the sentences on how to
complain.

L6. **Host Agreement 17.2a and 17.2b** each end with the same four sentences ("not a finding
that you broke this agreement", "a record can be wrong", "write to ...", "section 17.6").
Say it once, in 17.6: "A stop or a pause by the Service itself is not a finding that you
broke this agreement."

L7. **Host Agreement 3.8 and 6.4, the reasons.** "The lowest is there because every paid
call has costs of its own (the card payment and the video), and the highest because a payment
that a bank takes back is first our loss" and "It is set at the fixed amount Stripe charges
us for sending money." A reason written into a contract is a fact we must keep true. Keep the
first only if g1's point on host status (the limits are not wage-setting) is worth it to the
lead; delete the second.

L8. **Payment Terms 11.5** is the longest clause in the document. Delete "For one host the fee
is worked out the same way for everyone, whatever card or way of paying is used." and the
sentence in I27. Check `registry.test.ts` first: it reads sentences of this clause.

L9. **Payment Terms 10.11a**, last two sentences ("We do not email you about the stop itself
... We do email you when ..."). They add promises about emails and no right. Delete.

L10. **Terms 1.1 and 25.15** both speak of the name of the Service. Move the one new right of
25.15 into 1.1 ("We may change that name; a change of name alone changes nothing in what you
agreed to") and delete 25.15.

L11. **Terms 4.5.** Delete "or, for a few accounts connected before 9 December 2026, by
placing a code in its profile". Write "by signing in at that network or by another check we
accepted at the time".

---

## Asked for, checked, and found sound

- **If the one-year limit fails** (21.3): its own last sentence sends that claim back to the
  time the law gives "and nothing else in these Terms changes". It stands outside section 20.
  Good.
- **If the cap fails** (17.2): 17.4 makes each limit stand alone. Good.
- **If the class waiver fails** (20.6): only that claim goes to court. Good, once 20.11 says
  the same (M1).
- **If the many-claims rule fails** (20.8): the claims go to court, one by one. Good, with
  the gap in M1.
- **The release** (19.2): the words of California's section 1542 match the statute as g8
  quotes it (not opened again).
- **New Jersey** (25.12): it now says which clauses do not apply there and that the rest
  applies in full. Good.
- **Removing "you have had the chance to ask any question"** (16.4): right. It was untrue,
  and an untrue sentence weakens the clause around it.
- **5.2, "that risk is never yours":** a new promise, but the structure needs it (paying the
  host's agent is paying the host). Keep.
- **The offer to settle as such** (20.7): at the market's level. Only its fit with the cap
  needs words (M2).
- **Host Agreement 17.7** (no named mediators): no protection lost.

## Risks that no wording fixes

- A call now has no upper amount and no running clock, and a known card is first checked
  after 75 minutes. The Payment Terms say all of it plainly, which is the most a text can do.
  A judge will still ask what the screen showed. That is for the app.
- The card permission and the refund request sit in folds. M8 takes the admission out of the
  contract; it does not move them into view.
- Host Agreement 19.2: a host must accept a new version before she can enter a call that was
  booked under the old one, or the call counts as missed. A host who refuses will say she was
  pressed. The clean answer is in the app (let her enter calls booked before), not in words.

## Law opened for this check

- 15 U.S.C. § 1692a (who is a "debt collector", and exception (F)):
  <https://www.law.cornell.edu/uscode/text/15/1692a>
- California Code of Civil Procedure § 1284.3 (no consumer arbitration under a term that
  makes a losing consumer pay the other side's fees):
  <https://codes.findlaw.com/ca/code-of-civil-procedure/ccp-sect-1284-3/>
- California Code of Civil Procedure § 1281.98 (the agreement may state the number of days;
  an extension must be agreed by all parties):
  <https://codes.findlaw.com/ca/code-of-civil-procedure/ccp-sect-1281-98/>
- Texas Tax Code § 151.704: <https://texas.public.law/statutes/tex._tax_code_section_151.704>
- DoorDash's consumer terms, to see how its offer rule and its fee rule are worded (the first
  100,000 characters only; its rule is built on an "offer of judgment"):
  <https://help.doordash.com/legal/document?type=cx-terms-and-conditions&region=US&locale=en-US>

**Not checked:** state laws on collecting debts; the laws against punishing a person for a
wage claim; who may sue under the federal law on advertising email; banks' charges for
payments abroad; how Stripe works out a refund in another currency; 9 U.S.C. § 402 and
California Civil Code § 1542 (taken from g8, which opened them).
