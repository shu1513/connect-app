# Applied: the four small documents (legal review of 23 December 2026)

Written by the writer of the four small documents. Three got a new version; one did not.

- Community Rules: `src/legal/documents/community-rules/2026-12-23.ts` (from 2026-12-03).
- Copyright and Content Complaints Policy: `src/legal/documents/copyright-policy/2026-12-23.ts`
  (from 2026-12-03).
- Identity Check Notice: `src/legal/documents/identity-check-notice/2026-12-23.ts` (from
  2026-12-05).
- Face Check Notice: **no new version.** None of the nine research files proposes a change to
  it. It is still true to the app: the list of countries that may enter without the face check
  is the 27 EU states and the United Kingdom (`BY_EYE_COUNTRIES` in
  `src/lib/safety/face-words.ts`), as the notice says.

All three new files load, and the site's own reader (`src/legal/parse.ts`) finds no problem in
them. Sizes: Community Rules 7,055 to 8,708 letters (37 lines in, 21 out); Copyright Policy
7,426 to 8,340 (22 in, 13 out); Identity Check Notice 10,823 to 11,077 (3 in, 1 out).

---

## Community Rules

### Summary for the notice

Three sentences that sounded like a promise of safety now only describe the rules (the opening,
rule 10 and the paragraph on reports). The rules now name posts and the videos Connect shows
from your own accounts: rule 12 covers those videos, and a new rule 12a covers posts. "If
someone breaks the rules" now says that the button in a call now reads "End call", and what to
do where there is no "Report" link. "What we do about it" says how we tell a person which rule
it is about, and names the steps the Service takes by itself for hosts' text posts.

### Taken

- g8, C10: opening paragraph, "These rules keep it safe." became "These rules say what is not
  allowed here."
- g8, C10: rule 10, "That is what keeps both people protected." became "The refund rules and
  the reporting tools of Connect apply only to a call that was paid for on Connect."
- g8, C10: "If someone breaks the rules", "Reports of a person under 18, and of threats, are
  treated as urgent." became "We try to look first at reports of a person under 18 and of
  threats."
- g5, 58-B: opening paragraph, the list of places now holds "in posts, in videos shown from
  your accounts".
- g5, 58-C: rule 12, the two new sentences about a video shown from your own channel or
  account (yours to show; not made for children, not for adults only).
- g5, 90-E (i): new rule 12a, "Posts" (wording adjusted, see "Joined").
- g5, 90-E (iii): "What we do about it", a first sentence that there is no tolerance for
  breaches (wording adjusted, see "Joined").
- g5, 90-E (iv): "What we do about it", how the person is told which rule (narrowed, see "Held
  back").
- g5, 90-E (v): "What we do about it", the three automatic steps for posts, in the sentence
  about steps taken without a person (with "where hosts can write text posts", see "Joined").
- g3, section 86, and g5, 90-E (ii): the point "Anywhere else" (joined, see below).
- g3, section 97: the point "On a call" now reads "End call now" (in a call now: "End call").

### Joined

- **"Anywhere else" (g3 section 86 and g5 90-E (ii)).** g3 rewrote the point because a request
  has no "Report" link any more; g5 only added "the post" to the old list. Kept g3's rewrite,
  with g5's "post" and the old "diary post" in its list, and with "for example" before the
  list so that it stays true wherever a link is added or removed: "use the "Report" link where
  there is one, for example on a person's page, a call, a conversation, a post or a diary
  post. Where there is none, for example beside a request someone sent you, decline the
  request and write to [SUPPORT EMAIL]."
- **No tolerance (g5 90-E (iii)) against "promise nothing" (g8 C10).** g5 wants a sentence that
  shows no tolerance for breaches, because Apple's reviewers look for it. g8 removes every
  sentence that reads as our own promise. Kept the sentence, worded as a statement about
  Connect and not as something we undertake: "Content or behaviour that breaks these rules is
  not tolerated on Connect." (g5 wrote "Connect does not tolerate content or behaviour that
  breaks these rules.") The sentences "We cannot promise how fast, or what we will do about
  any one report" and Terms of Service 9.6 stay beside it.
- **Rule 12a and the automatic steps, while text posts are switched off.** The founder's switch
  "Hosts can write text posts" is off (lawyer file, section 90); a host's YouTube videos are
  shown as posts (section 56). g5's Host Agreement clause says "Where we have switched them
  on"; its wording for the Community Rules has no such words. So that every sentence is true
  today, rule 12a now begins "A host's post is shown to everyone who is signed in: a video
  shown from the host's own channel and, where the Service lets hosts write them, a text
  post", says "No web addresses in a text post", and the three automatic steps stand behind
  "where hosts can write text posts". Terms of Service 4.9 already says that the documents may
  describe a feature that is switched off. Nothing has to be published again on the day the
  switch is turned on.

### Held back

- g5, 90-E (iv), the words "otherwise by email". g5 proposed "(for a post, in a line beside it
  on the person's own page; otherwise by email)". "Otherwise by email" would promise an email
  for every step, also a warning or a removed picture; the Terms (9.4) promise an email only
  for a pause or a closing, and no law asks for more. The line beside a post names a rule only
  for a text post that was taken down ("Removed by Connect: " and the founder's words); I found
  no such line for a video that staff hide. The sentence now reads: "We tell the person which
  rule it is about (by email when we pause or close an account; for a host's text post that we
  took down, in a line beside it on the host's own page), unless the law or someone's safety
  prevents it."
- g3, section 63: no change to the Community Rules for the name "Creator Blvd" (the helper
  says none is needed).

### New clause numbers

- Rule **12a**, "Posts": the number g5 proposed (90-E (i)). No other rule moved.

### Pointers to other documents' new clauses

- "The Terms of Service (section 9.3a) list these steps." The section exists; the three steps
  for posts are in it only if the writer of the Terms takes g5 90-B (ii). If that writer holds
  them back, the Community Rules name three steps the Terms do not list.
- "(Payment Terms, section 8)" in the point "On a call": an existing section, unchanged
  pointer.

### Tests to update

- None of the sentences `registry.test.ts` looks for in the Community Rules was touched ("you
  may take one still picture of a call and send it only to Connect with a report." is still
  there).
- `registry.test.ts`, the test of `generalStamp` (lines 300 to 304): its last stamps end in
  "community-rules@2026-12-03" and will change once the version 2026-12-23 is registered and
  in effect.

---

## Copyright and Content Complaints Policy

### Summary for the notice

This policy now covers videos that Connect shows from a person's own YouTube channel: the
opening, section 1 (what a notice must name), section 2 (on a complete notice we take our link
off Connect; the video itself stays at the network) and section 4 (such a notice counts like
any other toward closing an account). Section 6 adds a second way to ask us to look again, and
says where a host reads the reasons for a text post we took down.

### Taken

- g5, 56-J (i): opening paragraph (wording adjusted, see "Joined").
- g5, 56-J (ii): section 1, item 3: "the address (URL) of the host's page, post or diary post,
  and which picture, text or video".
- g5, 56-J (iii): section 2, the new paragraph "A video that is kept at another network"
  (wording adjusted, see "Joined").
- g5, 56-J (iv): section 4, "We close, in appropriate circumstances, the accounts of people who
  repeatedly post, or have Connect show, what is not theirs. A notice about a video shown from
  a host's own channel counts like any other."
- g5, 90-F: section 6, "by replying to that message or by writing to [SUPPORT EMAIL]", and the
  sentence about a host's post (narrowed, see "Held back").

### Joined

- **YouTube today, Instagram and TikTok later (g5 56-J (i) and (iii)).** g5 wrote "YouTube,
  Instagram or TikTok" as plain fact. Only YouTube is built. Used the form g5 itself uses in
  Terms of Service 13.2a: "YouTube (and, where we offer it, ... Instagram or TikTok)".
- **Customers too (g5 56-J (i) with g4 section 113).** Since 23 December a customer can show
  his newest YouTube videos to the hosts he books; their pictures pass through Connect's
  server. The opening therefore reads "Hosts and customers put photos, pictures, text and links
  on Connect, and can have Connect show videos from their own YouTube channels", not "hosts
  have Connect show".

### Held back

- g5, 90-F, second sentence, in part. g5 proposed "For a host's post, the reasons are shown to
  the host on the host's own page." Today that is true only for a text post that was taken
  down. A text post hidden by reports reads "Not shown. Our team is looking at this post.",
  which names no rule, and g5 itself lists the fuller line under "What the app would need".
  The sentence now reads: "For a host's text post that we took down, the reasons are shown to
  the host in a line beside the post on the host's own page."

### New clause numbers

- None. The new paragraph in section 2 has a bold lead-in and no number.

### Pointers to other documents' new clauses

- None by number. The policy now speaks of "a host's post" and "the introduction video", which
  the Host Agreement describes in the new sections g5 proposed (13.5, 13.6, 13.7) and the Terms
  in the new 13.2a.

### Tests to update

- None. No test reads the text of the Copyright Policy.

---

## Identity Check Notice

### Summary for the notice

Section 7 now says that, when you ask for deletion or withdraw your consent, we may also have
to keep the scrambled mark of your ID in the cases section 5 names. It says that the mark rests
on our legitimate interest in one ID being linked to one account, not on your consent, and that
you can object. Nothing else changed.

### Taken

- g4, section 49: section 7, last point, replaced as proposed, word for word.

### Joined

- Nothing.

### Held back

- Nothing was proposed and not taken. (g7a section 12 and g7b sections 34 and 43 say "no
  change" for this notice.)

### New clause numbers

- None.

### Pointers to other documents' new clauses

- "(the Privacy Policy, section 3)": the row "Link one ID to one account only", which exists
  today and which g4 section 49 rewords to end "You can object (section 9)".
- "you can object to it as that policy says": this leans on the new paragraph "Your right to
  object" that g4 section 53 adds to Privacy Policy 9.2. If the writer of the Privacy Policy
  holds either back, this sentence points at nothing.

### Tests to update

- None. The two sentences `registry.test.ts` looks for in the notice in effect (the sentence of
  the tick box, and "a member of our staff may look at the pictures of your check in Stripe's
  own dashboard") are untouched.

---

## Face Check Notice

No new version and no summary: no helper proposed a change. The test of the notice in effect
(`registry.test.ts`, line 168) is not affected.

---

## Anything the lead should look at

1. **Text posts are switched off, and three clauses of the Community Rules speak of them**
   (rule 12a, the line about how a host is told, the automatic steps), each behind "where ...
   text posts". Please check that the writers of the Terms (90-B, 90-C), the Host Agreement
   (90-A) and the Privacy Policy (90-G) went the same way. If they held text posts back
   altogether, the simplest fix here is to strike the half-sentence that begins "and, where
   hosts can write text posts," and the words "for a host's text post that we took down, in a
   line beside it on the host's own page" from the Community Rules, and the one sentence in
   section 6 of the Copyright Policy.
2. **"Each independent controllers" and the Identity Check Notice.** g4 section 49 puts
   Stripe's required sentence into the Privacy Policy only (Stripe's terms ask for it there).
   The notice still says "Neither Connect, nor Stripe or AWS on our behalf, uses the
   measurements of your face for anything but the identity check" (section 4) and "They act
   for us" (section 6a). Both stay true, because of "on our behalf", but they tell less than
   the new Privacy Policy sentence, which says Stripe also uses the information "to run and
   improve its identity and fraud services". I added nothing, because no helper proposed it
   and the notice is the written consent under the face-data laws: a lawyer should choose the
   words. If the lead wants the two documents to match now, one sentence at the end of section
   4 would do it: "Stripe is also responsible in its own right for what it collects in the
   check, under its own privacy policy and the notice it shows you before the check (the
   Privacy Policy, section 4.3)."
3. **Copyright Policy, section 7, "Keeping records".** g4 (section 45, "What the app would
   need") notes that the app cannot yet hold a conversation's messages past 12 months when an
   authority asks, so the promise of 90 days cannot be kept by the app for messages that were
   not reported. No helper proposed other words, and the duty is the law's own (18 U.S.C.
   § 2703(f)), so the sentence stays. Until the app can do it, staff would have to save the
   messages by hand.
4. **Two gaps in the app behind sentences that stay.** (a) The Community Rules say "We tell
   the person which rule it is about". For a host's video that staff hide, I found no line or
   email that names a rule. (b) For hosts in the European Union the line on a hidden or removed
   post should give the rule, say whether a program took the step, and say how to object (g5
   section 90, "What the app would need").
5. **Rule 12 now forbids showing a channel or a video made for children or marked adults-only.**
   The app does not check this for posts (the founder's decision of 8 December). The rule puts
   the duty on the host, as g5 intends; YouTube's own rules still ask Connect for the look-up
   (g5 section 56, "What the app would need").
6. **A new version of the Community Rules is a new general stamp:** everyone is asked to accept
   again, together with the new Terms and Payment Terms.
7. **For the founder, repeated by g5 and g7a:** the copyright agent is still not registered
   with the US Copyright Office. Without it the policy gives no safe harbour, whatever it says.
8. **The check command in the writers' brief prints "undefined"** for every document, old or
   new, because the loader wraps the text once more. This one prints the length:
   `npx tsx -e "import('./src/legal/documents/<name>/<version>.ts').then(m => console.log((typeof m.default === 'string' ? m.default : m.default.default).length))"`
