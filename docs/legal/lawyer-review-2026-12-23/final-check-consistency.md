# Final check: the eight documents against each other and against the app

24 December 2026. This is the last look before the seven new versions are published as drafts.
I read all eight documents in full, the six writers' logs, the summaries in
`src/legal/versions.ts`, the notice email in `src/legal/notices.ts`, and the code for the
sentences I doubted. I changed nothing.

Short names: ToS (Terms of Service), HA (Host Agreement), PT (Payment Terms), PP (Privacy
Policy), CR (Community Rules), CP (Copyright Policy), ICN (Identity Check Notice), FCN (Face
Check Notice).

**The result: 13 findings. 1 must fix, 12 should fix.** Nothing is broken in the frame: every
file loads, every pointer lands, no clause number stands twice.

Every quote below stands exactly once in its file (checked by script against the `.ts` file).
A quote of two lines is given as the two lines of the file. Clause numbers do not change with
any fix.

---

## Must fix

### 1. HA 19.2 and the hosts' notice email still freeze the whole agreement for booked calls

**Where:** `host-agreement/2026-12-23.ts`, section 19.2, last sentence; and
`src/legal/notices.ts`, the email to hosts.

**The words (HA, two lines):**

> took effect, having been told of it by email, counts as accepting it. A
> change does not apply to calls already booked or membership months already begun.

**What is wrong.** ToS 23.3 and PT 15 were narrowed in round 2: an earlier call keeps only its
price, its cancelling rule and its refund rules, and everything else follows the new version.
HA 19.2 kept the old flat rule, and the Host Agreement comes first on hosting (ToS 1.5). So for
a host, a call booked before a change, and every membership month already begun, would stay
wholly under the old agreement: a new rule on taking money back, on stopping her hosting or on
liability would not reach it. It also says "booked" where the Terms say "asked for or booked".

**New text (HA, in place of the two lines):**

> took effect, having been told of it by email, counts as accepting it. A
> change does not touch the price, the cancelling rule or the refund rules of a call that was
> already asked for or booked, or of a membership month that had already begun; section 6.7 says
> what holds for our fees. Everything else follows the new version from its day, as section 23.3
> of the Terms of Service says.

**The email (`src/legal/notices.ts`).** The words:

> The change does not apply to calls already booked or to membership months already begun.

New:

> A call already asked for or booked and a membership month already begun keep the price, the cancelling rule and the refund rules they were agreed with.

The test `src/legal/notices.test.ts` looks for the old words ("does not apply to calls already
booked or to membership months already begun"): change it with the email. The Host Agreement's
summary in `versions.ts` should then get one more sentence, for example: "A change of this
agreement leaves the price, the cancelling rule and the refund rules of an earlier call as they
were; everything else follows the new version (19.2)."

The other sentence of the email (for the Terms, the Payment Terms and the Community Rules) is
right: it agrees with ToS 23.3 and PT 15.

---

## Should fix

### 2. PT 6.3 takes away the charge that ToS 24.1 keeps for a customer who deletes his account

**Where:** `payment-terms/2026-12-23.ts`, section 6.3.

**The words:**

> or for safety), you pay nothing.

**What is wrong.** ToS 24.1 says that a call cancelled because a customer closes his own
account, inside the time in which cancelling is charged, "may be charged as the Payment Terms
say for a late cancellation". PT 6.3 says that when we cancel a call because an account was
closed "you pay nothing", and the Payment Terms come first on money (ToS 1.5). So the Payment
Terms cancel the right the Terms keep: a customer could escape a late-cancellation charge by
deleting his account. Both sentences are older text. Today the app charges nobody for such a
call (`src/lib/profiles/delete-words.ts`: "Nobody is charged for it"); "may" covers that.

**New text:**

> or for safety), you pay nothing. One case is different: a call that is cancelled because you closed your own account may be charged as section 6.1 says for a late cancellation (Terms of Service, section 24.1).

### 3. The Face Check Notice says "not paused"; HA 17.2a now counts a failed face check as a missed call

**Where:** `host-agreement/2026-12-23.ts`, section 17.2a (new in round 2).

**The words:**

> was in it. While your hosting is stopped nobody can book you or ask you for a call,

**What is wrong.** The Face Check Notice (section 6), which a host agrees to and which cannot be
changed, says of a check that is not passed: "Your account is not paused because of it." The new
sentence in HA 17.2a counts such a call as missed, and two missed calls in a row stop her
hosting. Both are true in words (a stop of hosting is not a pause of the account), but a host
can read them as opposite, and the notice comes first for its step (ToS 1.5). The Host
Agreement's log raised this for the founder. The fix is one sentence on the Host Agreement's
side. This is the only sentence of the seven new versions that I found against the notice.

**New text:**

> was in it. That is a stop of your hosting for missed calls, as this section says; your account is not paused because of a face check (the Face Check Notice). While your hosting is stopped nobody can book you or ask you for a call,

### 4. ToS 24.4 says "requires" where 9.5, 9.7 and the Privacy Policy say "requires or allows"

**Where:** `terms-of-service/2026-12-23.ts`, section 24.4 (a user dies).

**The words:**

> of an account only where the law requires us to.**

**What is wrong.** ToS 9.7 lets us hand over information where the law "requires or allows it"
(a request from the police, protecting a person, a legal claim). ToS 9.5 and PP 11 were brought
to the same words in this round. 24.4 kept "requires", so for a dead user's account we would
have promised more than anywhere else, and could not answer a lawful request the law only
allows.

**New text:**

> of an account only where the law requires or allows it (section 9.7).**

### 5. ToS 9.4 promises to name a rule in cases where 9.3c and 24.2 say there is none

**Where:** `terms-of-service/2026-12-23.ts`, section 9.4.

**The words:**

> it is about, unless the law or another person's safety means we cannot. We do not tell you who

**What is wrong.** 9.4 says that whenever we pause or close an account we tell the person which
rule it is about. But 9.3c lets us pause "before we have decided anything", and 24.2 lets us
close a customer's account "for any other reason, or without giving one". Used as written,
those two clauses break the promise in 9.4. The Host Agreement already has the exception (17.4,
"Except where this agreement says that no reason is given").

**New text:**

> it is about, unless the law or another person's safety means we cannot. That does not hold where we pause an account while we look into it (section 9.3c), or close one under section 24.2 without giving a reason: there is then no rule to name. We do not tell you who

### 6. PT 15 says "asked for" where ToS 23.3 and the notice email say "asked for or booked"

**Where:** `payment-terms/2026-12-23.ts`, section 15.

**The words (two lines):**

> not touch the price, the cancelling rule or the refund rules of a call you had already asked
> for, a membership month that had begun, a single contribution or a tip you had already agreed

**What is wrong.** The same rule in three places should have the same reach. A call can be
booked without a request of its own (with membership time, or from a host's invitation), and
the Payment Terms come first on money.

**New text:**

> not touch the price, the cancelling rule or the refund rules of a call you had already asked
> for or booked, a membership month that had begun, a single contribution or a tip you had already agreed

### 7. Three sentences still say that ToS 9.3a lists all the steps the Service takes by itself

**Where:** ToS 22.10, HA 13.7a, HA 17.2.

**What is wrong.** ToS 9.3a now says "These are the main ones today. There are others". The
Community Rules and the Privacy Policy were changed to match. These three were not, and ToS
22.10 is the one that people in the United Kingdom and Europe rely on.

ToS 22.10, the words:

> Section 9.3a lists them.

New:

> Section 9.3a lists the main ones.

HA 13.7a, the words:

> posting, at any time. Section 9.3a of the Terms of Service lists the steps the Service takes

New:

> posting, at any time. Section 9.3a of the Terms of Service lists the main steps the Service takes

HA 17.2, the words:

> the Terms of Service lists the steps the Service takes by itself. You are told by email which

New:

> the Terms of Service lists the main steps the Service takes by itself. You are told by email which

### 8. ToS 23.3: the key sentence can be read two ways

**Where:** `terms-of-service/2026-12-23.ts`, section 23.3.

**The words (two lines):**

> begun, and a payment you had already agreed to keep the price, the cancelling rule and the
> refund rules they were agreed with. Everything else follows the new version from its day:

**What is wrong.** "a payment you had already agreed to keep the price" reads at first as "you
agreed to keep the price", and the sentence then has no verb. This is the sentence that says
what a change leaves alone.

**New text:**

> begun, and a payment you had already agreed to: each keeps the price, the cancelling rule and the
> refund rules it was agreed with. Everything else follows the new version from its day:

### 9. HA 1.2 (new) says section 22 of the Terms does not reach hosting; HA 19.1 applies 22.4 to it

**Where:** `host-agreement/2026-12-23.ts`, section 1.2 (the new "Two roles" sentence).

**The words:**

> the Terms of Service where it speaks of consumers, do not reach your hosting, as far as the

**What is wrong.** 19.1 begins: "Sections 20, 21 and 22.4 of the Terms of Service apply to
disputes between you and us about this agreement". 22.4 is a consumer clause of section 22. The
new sentence in 1.2 says the opposite in the same document. The smallest fix lets 19.1 decide
for disputes. (Whether 19.1 should name 22.4 at all is a question for the lawyer, not for this
round.)

**New text:**

> the Terms of Service where it speaks of consumers, do not reach your hosting (section 19.1 says what holds for disputes), as far as the

### 10. ToS 24.3 (what stays) names no clause of the Payment Terms

**Where:** `terms-of-service/2026-12-23.ts`, section 24.3.

**The words:**

> 15.6, 16 to 22, 23.4, 24 and 25, rules 6 and 7 of the Community Rules, and every other part

**What is wrong.** Every clause the list names exists. Inside the Terms I found nothing missing
that matters. But the list names two Community Rules and no money clause of the Payment Terms,
although those are the ones most used after an account is closed. The Payment Terms' log asked
for them. Today they rest on "money already owed" and on the catch-all.

**New text:**

> 15.6, 16 to 22, 23.4, 24 and 25, rules 6 and 7 of the Community Rules, sections 4.4a, 4a.6, 9.6, 9.6a, 9.7, 14.1 and 14.5 of the Payment Terms, and every other part

### 11. ToS 22.2 (what gives way for United Kingdom and Europe) leaves out seven clauses that take away what we owe

**Where:** `terms-of-service/2026-12-23.ts`, section 22.2, first two lines.

**The words (two lines):**

> 22.2 **Our liability.** Sections 1.4, 1.4a, 1.6, 1.7, 2.6, 3.2, 3.2a, 3.3a, 4.7, 4.9, 4.10,
> 7.1, 7.2, 7.2a, 7.4a, 9.3a, 9.3c, 9.6, 9.6a, 9.7, 10.4a, 10.5, 13.3, 13a.4, 14, 15.6, 16, 17

**What is wrong.** Every clause named exists, also the Payment Terms clauses and, in 22.3,
sections 18.4 and 19.4. Missing are 2.5 (we do not say what is lawful where you are), 4.6 (no
professional advice), 5.3 (a price seen elsewhere), 6.4 (money paid outside Connect), 7.7 (your
calendar is only a copy), 7a.6 (no promise about messages) and 9.5 (a false statement of age).
The catch-all ("every other part of these Terms that limits or takes away what we owe you")
covers them, so this is low; a whole list is safer under the consumer law it is written for.

**New text:**

> 22.2 **Our liability.** Sections 1.4, 1.4a, 1.6, 1.7, 2.5, 2.6, 3.2, 3.2a, 3.3a, 4.6, 4.7, 4.9, 4.10, 5.3, 6.4,
> 7.1, 7.2, 7.2a, 7.4a, 7.7, 7a.6, 9.3a, 9.3c, 9.5, 9.6, 9.6a, 9.7, 10.4a, 10.5, 13.3, 13a.4, 14, 15.6, 16, 17

### 12. HA 17.8 (what stays) leaves out three money clauses that work after the end

**Where:** `host-agreement/2026-12-23.ts`, section 17.8.

**The words:**

> 2.4b, 2.5, 3, 4.8, 5, 6.5, 7.3 to 7.8, 8, 9, 12.3, 13 (as far as it says), 14, 15, 16, 17.3,

**What is wrong.** Every clause named exists. Missing are 6.4 (the 25 cents we keep each time we
send earnings "once your account is closed") and 10.7 and 10.7a (members' unused time is paid
back to them and not to the host). The catch-all covers them; low.

**New text:**

> 2.4b, 2.5, 3, 4.8, 5, 6.4, 6.5, 7.3 to 7.8, 8, 9, 10.7, 10.7a, 12.3, 13 (as far as it says), 14, 15, 16, 17.3,

### 13. `versions.ts`: the Payment Terms summary names 9.6a in the wrong sentence

**Where:** `src/legal/versions.ts`, `SECOND_REVIEW`, "payment-terms".

**The words:**

> (sections 1.1a, 6.3a, 6.6, 9.6, 9.6a and 10.11a)

**What is wrong.** That sentence is about the card statement, moving a call, a stopped host and
a refund that cannot reach the card. 9.6a is about money paid to you that is not owed, and the
summary names it again, rightly, three sentences later.

**New text:**

> (sections 1.1a, 6.3a, 6.6, 9.6 and 10.11a)

---

## What I checked and found right

**The frame.** `npx vitest run src/legal` passes (3 files, 65 tests). All eight texts load. None
holds a backslash, a backtick or a `${`. No clause number stands twice. Every heading has its
blank lines, no list runs into a paragraph, every bold mark and every bracket is closed, and no
quotation mark is left open. No doubled word, no editing mark, no sentence starting with a small
letter. The seam of the Terms at "## 16." reads clean.

**Pointers.** Every "section N" and "rule N", and every bare number in a list, lands on a clause
that exists, in all eight documents. I read the 141 pointers from one document to another, with
every pointer the six logs list under "For the other documents": each lands on a clause that
says what the pointing sentence claims, apart from finding 7. Nothing points to the deleted
25.15.

**Said twice.** These agree everywhere they appear: 24 hours to ask for a refund and 24 hours
for the host to answer; the connection numbers (a quarter, 2 minutes, nine tenths); 14 days to
ask for a person and an answer within 30; 90 days without a sign of life, with reminders at 30
and 60; a call now of 6 hours at most; the tip fee (2.9% and 30 cents, $4.55 of $5) and the tip
from $2 to $500; 60 days to object to a charge; messages kept 12 months and a report picture 6
months; ratings shown from five people and changed after three more; the smallest charge of US
$0.50. The button is "End call now" everywhere, and "End call" in a call now. Every quoted
button name in the documents is found in the app's code with the same spelling.

**True of the app.** A person who has not accepted a new version cannot enter a call
(`plans/91-accept-new-terms-when-opening-connect.md`), as ToS 23.2 and HA 19.2 say. "A little
more time" (PT 14.4) is real (`DEADLINE_CUSHION_MS`, 3 minutes). A host who does not enter after
a failed face check is "not there", so the call counts as missed, as HA 17.2a says. Deleting
one's own account cancels calls at no charge (see finding 2). The features that are built but
switched off (follower emails, the quiet-host email, text posts, suggestions, visit counting,
"Connect your YouTube", the "Notify me" email) are written with "where the Service offers it"
or "we may".

**The summaries in `versions.ts`.** Every clause the seven summaries name exists and is about
what the summary says. The stale words the logs warned of are gone ("25.15", "30 days' notice
(24.2)", "the full list of steps", "Nothing else changed"). Only finding 13 is left.

**The notice email.** The sentence for the Terms, the Payment Terms and the Community Rules
agrees with ToS 23.3 and PT 15. The pointer to section 20.10 lands. The sentence for hosts is
finding 1.

**The Face Check Notice.** One sentence matters (finding 3). ICN 3a now agrees with the notice
on which pictures pass through our server.

**Weighed by the writers and left alone here:** PT 4a.7 ("including a free call"), PT 12.1, ICN
2 ("three things only"), HA 9.4 (1% interest) against ToS 18.4, HA 21.8a.
