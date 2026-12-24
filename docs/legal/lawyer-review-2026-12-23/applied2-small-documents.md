# Applied, second round: the three small documents (24 December 2026)

Written by the second-round writer of the Community Rules, the Copyright and Content Complaints
Policy and the Identity Check Notice. Not a licensed lawyer's work. The Face Check Notice was
not touched.

- Community Rules: `src/legal/documents/community-rules/2026-12-23.ts`
- Copyright Policy: `src/legal/documents/copyright-policy/2026-12-23.ts`
- Identity Check Notice: `src/legal/documents/identity-check-notice/2026-12-23.ts`

Short names for the six input files: consistency (`check-consistency.md`), opposing
(`check-opposing-counsel.md`), calls (`edge-calls-people.md`), content
(`edge-content-data.md`), contract (`edge-contract-company.md`), money (`edge-money.md`).

All three files load, the site's own reader (`src/legal/parse.ts`) finds no problem in them,
and `npx vitest run src/legal` passed in full (65 tests) after my edits to the three
documents. A later run showed one failure, in a sentence of the Privacy Policy that its own
writer was changing at that moment (`registry.test.ts`, line 137, the follower sentence); it
reads none of my three documents. No clause number stands twice. Every pointer
inside each document lands.

**The count.** 27 changes taken (10 in the Community Rules, 10 in the Copyright Policy, 7 in
the Identity Check Notice), 6 joins, 4 things left out or narrowed. No new clause number.

---

## Community Rules

### Taken

- content E3 (its "risk that stays") -> the opening: "Talking about relationships, feelings or
  health on a call is fine."
- calls E37 -> rule 4: the same respect for the people who work for Connect.
- calls E36 -> rule 5: no asking for a loan, or for money or gifts outside Connect; no
  raffles, prize draws or contests a person has to pay, book or tip to enter.
- content E19 -> rule 6: what you write to each other, and a person's messages and notes.
- calls E35 -> rule 6: honest opinion, the police, a court, a regulator, your lawyer.
- calls E15 -> rule 7: recording and pictures stay banned also when the other person agrees
  (the lead's ruling), with a pointer to Terms of Service 7.2.
- calls E1 -> rule 8: "report the call to us" became "You can report the call to us
  afterwards, but we cannot send help and a report is not read as it happens."
- calls E22 -> rule 8: do not pass on secrets that are not yours to share.
- content E24 -> rule 12: no untrue statement of fact that harms the name of a person or a
  business.
- opposing I22, M9 and L5, applied here because the same text stands in this document ->
  "What we do about it", second paragraph (see "Joined").

### Joined

- **Rule 6 (content E19 + calls E35).** One rule. E19's wider ban (messages and notes) and both
  readers' exceptions in one last sentence: "This rule does not stop you giving your honest
  opinion of a call, of a host or of Connect, or showing these things to us with a report, to
  the police, a court, a regulator or your lawyer." I wrote "This rule" so that the exception
  does not open rule 2 (never send a picture of a child) or rule 7 (one still picture only).
- **Rule 8 (calls E1 + calls E22).** Both sit in the one rule, E22's sentence after "No
  instructions for harming yourself or others", as its reader asked.
- **"What we do about it", second paragraph (opposing I22 + M9 + L5).** The paragraph repeated
  the list of Terms of Service 9.3a, said a hidden post stays hidden "until a person has
  looked at it" (I22: that promises a look), and ended "The Terms of Service (section 9.3a)
  list these steps" (M9: the list is not complete). The lead already ruled the same cut for
  the Host Agreement (L5). It now reads: "Some steps are taken by the Service itself, without
  a person, for example pausing an account that several different people reported within a
  short time. Section 9.3a of the Terms of Service lists the main ones. A program can be
  wrong. If you think a step was wrong, write to [SUPPORT EMAIL] and a person will look at
  it." Nothing is lost: "You agree to that" and the full list are in Terms 9.3a. If the lead
  wants the old paragraph back, it is in git.

### Left out

- Nothing a reader proposed for this document was left out.
- Not changed, on purpose: "Reports are read by a person at Connect", "We tell the person
  which rule it is about" and rule 2's "It is reported to the authorities and ends the account
  for good". They are older sentences, no reader asked to change them, and consistency 7
  checked the second one and found it right. See "For the founder".

### New clause numbers

- None.

---

## Copyright and Content Complaints Policy

### Taken

- content E18 -> section 1, new last paragraph: only a notice to the agent counts; the sender
  agrees that we may pass the whole notice on, keep it and show it to a court.
- content E18 -> section 4: closing follows the person, not the account.
- content E5 -> section 5, last paragraph: the three promises (a confirmation, speed, a
  reasoned answer) are gone.
- content E6 -> section 5, new paragraph after it: we may tell the poster what the complaint
  says and who made it; a complaint known to be untrue can make the sender liable.
- content E5 -> section 6: the confirmation and "without undue delay" now stand only in the
  section for the European Union.
- calls E7 -> section 7: "We tell the user concerned" became "We may tell the user concerned
  before we answer, unless the law or a risk to someone's safety prevents it; we are not
  obliged to."
- content E5 -> section 8: no contract, no promise of a way or a time, no liability for a
  good-faith removal or non-removal.
- content E5 and E18, "Write in English" -> the opening, once (see "Joined").
- The lead's rule for this policy (promise nothing to people who agreed to no limit), no
  reader's number -> section 2, first sentence: "we remove or hide the material promptly ...
  and give them a copy" became "we act on it as that Act asks: we remove or hide the
  material, tell the person who posted it, and may give them a copy of the notice (section
  1)."
- The same rule -> section 5, the point about a child: "We remove it at once" became "When we
  learn of such content we remove it, report it to the authorities, and keep the evidence as
  the law requires." The duty to report and to keep evidence is the law's and stays; only our
  own promise of a time is gone.

### Joined

- **Section 8 (the old text + content E5).** One paragraph. Where E5 wrote "It is not a
  promise ... except where this page names a time that the law itself sets (sections 3, 5 and
  6)", I wrote: "Nothing on this page is a promise to act in any particular way or by any
  particular time. Where it names a time that the law itself sets (sections 3, 5 and 6), the
  duty is the law's, and this page adds nothing to it." Reason: E5's "except" admits that the
  48 hours are our own promise. The law behind them (the Take It Down Act) lets the
  authorities enforce it and gives a private person no claim; our page should not hand one
  over. The 48 hours themselves stay in section 5, word for word.
- **Section 5 (content E5 + content E6).** E5's new last paragraph, then E6's paragraph, as
  both readers asked.
- **"Write in English" (content E5 for section 5, content E18 for section 1).** Said once, in
  the opening, for every kind of notice: "Please write in English." Section 6 keeps its own
  "in English", which European law asks us to state.

### Left out

- content E5, the sentence "A person at Connect reads what reaches these addresses." It
  promises that a person reads every complaint. Opposing I22 calls that kind of sentence a
  promise, and the brief lets that reading win.
- content E6, the words "and we take it into account". Written as "we may take it into
  account and cannot promise it" ("we may, never we will").
- consistency 7 and 8 name this policy (sections 6 and 2) but propose no change to it: their
  fixes are in the Host Agreement and the Terms. Section 6 was already narrowed in the first
  round; section 2 speaks of a video "at the top of a host's page" only where there is one.

### New clause numbers

- None. The new paragraphs have no number.

---

## Identity Check Notice

This is a consent text, so each change is as small as its fix needs.

### Taken

- consistency 19 -> section 1: "start a project" added. Checked: `src/lib/projects/projects.ts`
  refuses a host who has not passed ("Confirm who you are before you start a project.").
  **Corrected on 24 December 2026, before this draft was ever online:** the phone apps show this
  notice whole, and they may say nothing of a project. The founder chose a pointer in its place:
  "... or do the other things section 2.1 of the Host Agreement names." (The lawyer file,
  section 118, point 49.)
- calls E34 -> section 1, end of the first paragraph: we may ask for the check again.
- consistency 1 -> section 4, new last sentence: Stripe is also responsible in its own right
  and uses what it collects to run and improve its identity and fraud services. This matches
  the Privacy Policy, section 4.3 ("each independent controllers").
- consistency 1 -> section 6a: "They act for us." became "AWS acts for us. Stripe acts for us
  and is also responsible in its own right (section 4)."
- calls E33 -> section 5, the point on the mark of an ID: an account that we closed keeps its
  mark. Checked: `claimIn` in `src/lib/safety/id-claims.ts` treats a closed holder as still
  holding the ID, and nothing lets the mark go when we close an account.
- calls E34 -> section 6: a false, altered or borrowed document, or a picture that is not a
  live picture of your own face.
- A fault I found while checking (the "old difference" in the closing note of the consistency
  file, point 6) -> section 3a. It said only the picture from Stripe passes through our
  server. In the code the picture taken from the live video comes back to our server too, and
  our server sends both to AWS (`livenessResult` and `similarity` in
  `src/lib/safety/face-services.ts`). The Face Check Notice says so correctly. Section 3a now
  reads: "The browser sends the video straight to AWS, and AWS gives our server one picture
  from it. Our server fetches the picture of the face from Stripe at that moment and sends
  both to AWS for the comparison. Both pictures pass through our server's memory for that
  moment only, and are not written anywhere."

### Joined

- Nothing: no two readers wrote for the same sentence.

### Left out

- calls E34, the example "when the document has run out". Connect is not told when a document
  runs out (section 3 lists what Stripe tells us), so the example would hint at a check we
  cannot make. The right itself ("at any time") is there.
- calls E12 notes that the tick's sentence speaks of someone who "manages my page" while the
  Terms forbid sharing a sign-in. Its fix is in Host Agreement 2.5. The tick's sentence must
  stay word for word: `registry.test.ts` reads it against the words on the screen.
- Section 2 ("For three things only") was not widened. See "For the other documents", point 7.

### New clause numbers

- None.

---

## For the other documents

Pointers I wrote or kept, and what must stand there:

1. Community Rules, rule 7 -> **Terms of Service 7.2**: must say that recording is banned also
   when the other person agrees (calls E15), with the exception for live captions.
2. Community Rules, "What we do about it" -> **Terms of Service 9.3a**: must hold the list of
   steps the Service takes by itself, with the three steps for text posts, and M9's words
   ("These are the main ones today"). The Community Rules no longer repeat the list.
3. Community Rules, "On a call" -> **Payment Terms, section 8** (older pointer, unchanged).
4. Copyright Policy, section 4 -> **Terms of Service 2.3**: must bar a person whose account we
   closed from opening another (it does today; calls E20 rewrites it and must keep that).
5. Identity Check Notice, section 5 -> **Terms of Service 2.3**: the same.
6. Identity Check Notice, section 4 -> **Privacy Policy 4.3**, the Stripe row: must keep "each
   independent controllers" and "to run and improve its identity and fraud services". If the
   Privacy Policy's writer changes those words, section 4 of the notice must follow.
7. Identity Check Notice, section 7 -> **Privacy Policy 3 and 9** (older pointers, unchanged).

Pointers from other documents that land in mine, checked: Terms 9.7 (calls E7) and Privacy
Policy 4.4 (content E25) -> Copyright Policy 7; Privacy Policy 9.2a (content E13) -> Copyright
Policy 5; Terms 10.5 (content E6) -> the Copyright Policy as a whole. All still say what those
clauses claim.

Clauses in other documents that nobody proposed and that I did not write:

- **Privacy Policy, section 7, the row "The scrambled mark of your ID".** It says "While you
  have an account" and names three cases. The notice now also says that an account we closed
  keeps its mark. The row needs the same half-sentence, or the two disagree.
- **Terms of Service 3.2 (calls E10), 3.3a (content E9) and 9.3c (calls E6)** each let us ask
  for the identity check to find out whose account it is. Section 2 of the notice gives three
  purposes only (a real person, 18 or older, one ID for one account). Section 1 now names
  "who holds an account" as a reason to ask again, "for the same purposes". A lawyer should
  confirm that this use sits inside the three purposes; if not, section 2 needs a fourth, and
  that is a change to a consent text that I did not make.
- **Terms of Service 1.5 (contract E28)** will rank the Community Rules and the Copyright
  Policy after the Terms, and each notice first for its own step. Nothing in my three
  documents says otherwise.

## Tests

- No sentence that `src/legal/registry.test.ts` reads was changed or removed. Still there:
  in the Community Rules "you may take one still picture of a call and send it only to
  Connect with a report."; in the Identity Check Notice the tick's sentence and "a member of
  our staff may look at the pictures of your check in Stripe's own dashboard".
- No script under `scripts/` reads a sentence I changed (searched for nine of them).
- **`src/legal/versions.ts`, not edited, two summaries are no longer true.** Community Rules:
  the words "and names the steps the Service takes by itself for hosts' text posts". Identity
  Check Notice: "Nothing else changed."

## Summary for the notice

- **Community Rules.** Recording a call or taking pictures of it is not allowed even when the
  other person agrees. What you write to each other is private like what is said on a call,
  and you stay free to give your honest opinion and to tell the police, a court or your
  lawyer. New in the rules: no asking for loans or gifts outside Connect, no prize draws, no
  passing on secrets that are not yours, no untrue statements that harm someone's name, and
  respect for the people who work for Connect. A report is not a way to get help in an
  emergency.
- **Copyright Policy.** Only a notice sent to our copyright agent counts as a copyright
  notice, and we may pass a notice or a complaint on to the person it is about. Closing an
  account for repeated copying follows the person. The policy says how we handle notices and
  is not a promise to act in a particular way or by a particular time; the steps European law
  sets are in section 6. We may tell a user about a request from the police or a court, and
  are not obliged to.
- **Identity Check Notice.** We may ask for the check again, and a false or borrowed document
  can close the account. Section 4 now says that Stripe is also responsible in its own right
  for what it collects, as the Privacy Policy says. An account that we closed keeps the mark
  of its ID. Section 3a says more exactly which pictures pass through our server during a
  face check.

## For the founder

1. **Face Check Notice.** No reader proposed a change to it, and I made none. Consistency 6
   and 20 touch it; their fixes are in the Terms and the Host Agreement. After my correction
   of section 3a, the two notices say the same about the pictures.
2. **Section 3a of the Identity Check Notice was wrong in one detail** (see "Taken"). It is
   the public policy on face data, so I corrected it rather than leave it. A lawyer should
   read the new sentence.
3. **The mark of an ID for an account we closed has no end date.** The code keeps it for as
   long as the account's line exists. How long that may be is a privacy question for the
   lawyer (calls E33 says the same).
4. **"We may ask for the check again" is a right the app cannot carry out by itself today.**
   A person who has passed is refused a new check ("You have already passed the identity
   check."), and a person may start three checks. Staff must set the old check aside by hand
   first.
5. **Copyright Policy: two sentences softened that no reader named** (section 2 and the point
   about a child in section 5), under the rule that this page must promise nothing to people
   without an account. The 48 hours for an intimate picture stay, because the law sets them.
   If you would rather keep "at once" for pictures of children, it is one line to put back.
6. **Three older promises stay in the Community Rules:** "Reports are read by a person at
   Connect", "We tell the person which rule it is about", and "It is reported to the
   authorities and ends the account for good". Terms of Service 9.6 says that none of this is
   a promise in a single case, which covers users. They are your choice to soften.
7. **Rule 7 now forbids recording even when both agree.** A coach and a customer who both
   want a recording cannot have one on Connect. That is the lead's ruling, written here so
   that you see it.
8. **Still open from the first round:** the copyright agent must be registered with the US
   Copyright Office, or sections 1 to 4 of the Copyright Policy protect nothing. And the app
   cannot yet keep unreported messages past 12 months when an authority asks (section 7,
   "Keeping records"); staff would have to save them by hand.
