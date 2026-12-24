# Applied, second round: Payment Terms, version 2026-12-23

File: `src/legal/documents/payment-terms/2026-12-23.ts`, edited in place. It grew from 50,062
to 58,574 characters. It loads, holds no backtick and no dollar-brace, no clause number stands
twice, nothing was renumbered, and the "⋯" character is gone. Not written or checked by a
licensed lawyer.

The count: 22 changes taken as proposed, 10 joined clauses, 12 parts left out or reworded
(no proposal was dropped whole).

## Taken

- opposing M5 -> 4a.6 ("Connect takes it for the host", no "collects").
- opposing M6 -> 4a.4 ("also where the call screen did not show the time").
- opposing M7 -> 4.1 (the one case of section 8.3) and 2.2 ("sections 4 and 8").
- opposing M8 -> 9.1 (no "⋯" button) and 12.1 ("before you ask").
- opposing M15 -> 2.2 ("We may keep a record ... evidence of what you agreed to").
- opposing I23 -> 8.3 ("The booking page says this before you book." deleted).
- opposing I25 -> 4.3 ("we may send you the part of the record").
- opposing I27 -> 4a.1, 6.6, 9.6 and 11.5 (four small facts that were settings).
- opposing L8 -> 11.5 (the sentence "For one host the fee is worked out the same way ..."
  deleted; with I27 the clause is two sentences shorter).
- opposing L9 -> 10.11a (the two sentences about emails deleted).
- consistency 2 -> 2.2 and 2.2a (the clause "2.2a Your cards" now stands after the whole of
  2.2, right before 2.3; no word changed).
- consistency 10 -> section 11, opening ("may be offered on the website only").
- money E5 -> 9.7 (a bank's decision does not decide what is owed).
- money E8 -> new 4.4a.
- money E16 -> new 14.5.
- money E20 -> 4.3 (an incomplete record) and 9.5 (a fault that kept the customer out).
- money E21 -> new 1.7.
- money E22 -> 3.3 (what a hold can cost at the bank).
- money E24 -> new 14.4.
- money E25 -> 6.1 ("How you cancel").
- money E33 -> 2.2 (a card used without its owner's yes).
- contract E10 -> section 15.

## Joined

- **Opening paragraph:** opposing M8 + contract E4. M8's new sentence, with "a plain mistake
  aside (Terms of Service, section 25.16)" set into it.
- **1.3:** money E23 + opposing I5 (the bank's own charge for a payment made in the name of a
  host abroad).
- **2.2, the "Card terms" paragraph:** opposing M8, but the first sentence stays as it was
  (`registry.test.ts` reads it, and it says the same as M8's). The map of folds is gone; the
  bold sentence is M8's.
- **3.3 and 6.6:** money E22 + opposing I27. "ever" is gone in both; 6.6 keeps one short
  sentence and points to 3.3.
- **4.4a, 4a.6 and 9.7, one rule for money that stays unpaid:** money E5 + money E8 +
  opposing M5. The hunter wrote "owed to the host, and Connect collects it for the host" three
  times; M5's reading won, so all three say "Connect takes it for the host (section 1.1)".
  The collection agency, the stop on new calls and "stays owed after your account is closed"
  stand once, in 4.4a; 4a.6 and 9.7 point to it.
- **6.1 "How you cancel":** money E25 + contract E15. The fuller rule on an interruption is
  Terms of Service 4.10 (7 days to write); 6.1 points to it and no longer says "at once".
- **9.6a:** money E18 + contract E30 (a refund that was not owed). The 3 days and the 120
  days are written out, so it does not lean on 14.1.
- **13.1:** opposing I24 + contract E29, one exception. I24's promise "the page then shows it"
  became a condition ("for payments you agree to after the page ... has started to show it").
- **14.1:** money E7 + contract E30 ("a hold that was let go although the amount was owed" is
  an example of "not at all"; money received by error is 9.6a, and 14.1 points to it).
- **14.4:** money E24 + contract E15 and E27 (the Service's clock). It points to Terms of
  Service 4.10 for an interruption and to 12.3 for the 14 days counted in UTC.

## Left out, or worded differently

- money E21, "We do not watch how much you spend": written as "We have no duty to watch".
  Section 4a.5 says the Service adds up what a card has paid, so the hunter's sentence was
  not quite true. Its last sentence ("If you want to be sure nothing is charged, remove your
  cards") is untrue: a booked call is still charged on a removed card (2.2a), and a
  membership keeps its own card. It now says only that a card can be removed and a
  membership or contribution cancelled.
- money E7, "We never charge more in total than the page showed you": the page of a call now
  shows no total, and a bank's dispute fee can be owed on top. Now: "A correction never makes
  you pay more than these terms say you owe." "A person looks at it" is left out (a new
  promise); it points to 14.2.
- money E7, "the card the page showed": now "the card that was to be charged" (no screen).
- money E8, "We tell you the amount by email and how to pay it": now "We may ask you for it
  by email". Only a call now has a page to pay on today (the hunter's own check).
- money E8: added that nothing is owed where the terms say nothing is charged (3.4, 4.3, 6.1,
  8.6), so that 4.4a does not contradict them.
- money E16: the long text is replaced by the short one the brief asked for; closing the
  account, the calls and the memberships are in Terms of Service 24.4.
- money E18, "as section 14.1 says for a charge that was too little": the limits are written
  out in 9.6a itself.
- money E24, "The Service shows that moment in a time zone it names": written as a rule ("the
  moment its page gives ... is the one that counts"). Added "Where the Service allows a
  little more time, that is not a right", because the code gives 3 minutes more for some
  deadlines (`DEADLINE_CUSHION_MS`).
- money E25, "with the button on the call's page": no page is named. "An email to us is not a
  cancellation" got an exception for section 12.5, which lets a consumer in the United
  Kingdom and Europe cancel in writing.
- contract E29, "the country and the address ... that your card gives us, are true": a person
  cannot vouch for what a card reports, and we ask a customer for no address (Privacy Policy
  2.4). Now: "Where you give us a country or an address, you state that it is true".
- contract E10, "our notice of the change, and ... the reminder of section 10.5, come first":
  left out (a promise about the order of our emails). Section 15 also uses the narrower rule
  of Terms of Service 23.3 (a change does not touch the price, the cancelling rule or the
  refund rules), not "a change never applies".
- opposing M8, first sentence of the new "Card terms" paragraph: see "Joined".

## New clause numbers

- 1.7 **Limits, and no duty to watch your spending.**
- 4.4a **If money you owe cannot be taken.**
- 14.4 **Clocks, time zones and deadlines.**
- 14.5 **If a customer dies or can no longer manage their affairs.**

New titles on old numbers: 9.6a "If you are paid money that is not owed to you" (was "If you
are paid twice"); 14.1 "A charge that went wrong" (had none). 2.2a moved, same number.

## For the other documents

Pointers this round wrote into another document:

- **Terms of Service 25.16** (from the opening and 14.1): a plainly wrong price, time or
  amount on a page binds nobody.
- **Terms of Service 17.6** (from 2.2): the Service's records are evidence. Exists.
- **Terms of Service 18.4** (from 2.2 and 4.4a): loss a user causes us directly. It must say
  that a person who used a card that was not theirs owes the amount taken back and the bank's
  fee, and what an unpaid amount costs (interest, the cost of collecting). The brief does not
  list 18.4; it is the number contract E7 proposed. If it is not taken, both pointers go.
- **Terms of Service 4.10** (from 6.1 and 14.4): interruptions and time limits. It is in the
  Terms file already and points back to Payment Terms 14.4.
- **Terms of Service 24.4** (from 14.5): must say that the account is closed, calls ahead are
  cancelled, memberships and monthly contributions end, and which papers we may ask for.
- **Terms of Service 23.3** (from section 15): must say what a change does not touch. Section
  15 says "a call you had already asked for", because Payment Terms 1.4 and 6.1 fix the price
  and the cancelling rule at the request; contract E10's 23.3 says "already booked". The lead
  may want "asked for or booked" there.
- **Terms of Service 16.4** (from 1.7): every decision to pay is the user's own. Exists.

Clauses here that other documents point to, all present: 4.3 (Host Agreement 7.3 and 8.8),
4a.6 and 9.6a (Host Agreement 9.4b), 9.5 (Terms 9.5), section 9 (Terms 7.4a), 10.10 (Terms
24.2a), 14.4 (Terms 4.10), section 14 and the opening (Terms 25.16).

Needed elsewhere, proposed by nobody (not written):

- **Terms of Service 22.2** (what gives way in the United Kingdom and Europe) should name
  Payment Terms 2.2 (last sentence), 4.4a, 9.6a, 9.7 and 14.1: a bank's dispute fee asked of
  a consumer, and a card charged later without a new yes, are likely to be struck there.
- **Terms of Service 24.3** (what stays) should name the money clauses of the Payment Terms
  (4.4a, 4a.6, 9.6, 9.6a, 9.7, 14.1). 4.4a now says by itself that an amount owed stays owed
  after the account is closed.

## Tests

- No sentence that `src/legal/registry.test.ts` reads in the newest Payment Terms was changed
  or removed; the four Payment Terms tests pass.
- `2.2a **Your cards.** ...` moved (still found). `The words under "Card terms" say this for
  your own call, with the host's price.` was kept word for word on purpose.
- L8's two deleted sentences in 11.5 are not read by any test.
- No script under `scripts/` reads a sentence of the Payment Terms.
- `npx vitest run src/legal`: one test fails, about the Privacy Policy's followers sentence.
  That is another writer's document, not this one.

## Summary for the notice

We added what happens when money you owe cannot be taken from your card, when a charge or a
refund went wrong, and when a bank decides a dispute for you although the charge was right:
the amount stays owed (sections 4.4a, 9.6a, 9.7 and 14.1). We say more about holds and other
currencies, about how you cancel, and that every time limit is counted by the Service's own
clock (sections 1.3, 3.3, 6.1 and 14.4). We may set limits on payments, and we have no duty
to watch what you spend (section 1.7). A change of these terms applies to the later months of
a membership or a monthly contribution (section 15).

## For the founder

- **A card charged later without asking (14.1, 9.6a).** The 3 days and the 120 days are the
  hunter's choice. The card companies' own rules on a late charge were not checked.
- **The bank's dispute fee asked of a customer (9.7, 2.2).** Fine in the United States; likely
  struck for a consumer in the United Kingdom and Europe. The text says "as far as the law
  allows". State laws on collecting debts were not checked (opposing M5).
- **Section 15 is narrower than before.** A change now leaves the price, the cancelling rule
  and the refund rules of a booked call alone; the other rules of a new version apply to it.
  Before, a change "never" applied to such a call.
- **Spending (1.7).** The clause keeps the right to set a limit. No limit is built; a quiet
  upper limit for one customer in one month would protect more than the words.
- **An unclear record (4.3).** If nobody at Connect decides before the bank's hold runs out,
  nothing is charged and the host is not paid. That is what the code does; it is a promise now.
- **Old text nobody raised.** 4a.7 says "including a free call" (the rule is never "free" for
  a call). 12.1 still says the page shows whether a host is a private person. Not changed.
