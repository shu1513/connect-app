# Plan 171, part 4: everything else a person sees

Written on 25 December 2026, against main after part 3 (pull requests 656 to 662). The count this plan
stands on is beside it: `04-everything-else-inventory.md` (about 1,850 sentences in about 250 files, 12
pieces). The main plan is `../171-the-app-in-your-language.md`; the rules of part 2
(`02-a-customers-way.md`, "The rules this part is built by") and of part 3 (`03-a-hosts-way.md`) hold here
too and are not repeated.

## What the founder will see after this part

Sam set German. **After part 4 he still reads English on every screen**, because a new or changed English
sentence stays English until the founder says "translate". Part 4 makes the rest of the app ABLE to be
said in a language: memberships from both sides (the invitation, joining, a member's booking, the month's
payment, her members and her membership page), messages, the tip's own pages, a host's project with
contributions and the diary (website only, as today), a refund request and her answer with "Call
connection", a bank dispute, money owed, reports and blocks with "someone else took my call" and the face
check, a paused account, deleting an account, and the connection check. And the 214 spots parts 2 and 3
left in English with a mark "part 4" on screens they moved.

After this part no screen a person sees is written in the code any more, apart from what stays English for
good. Every language stays closed. When the founder says "translate", one round fills parts 2, 3 and 4
together.

## Rules that are new in this part (my choices, each can be changed in one place)

1. **Part 4's refusals know their sentence.** Nine kinds of error (a membership's, a project's, a
   contribution's, a report's, a request's, the face check's, a report picture's, a choice's, a block's)
   become refusals in areas ending "-refusals". What only the founder or the helper reads stays a plain
   English error.
2. **The nine places where the code compares English text decide by name instead.** The saved or compared
   text itself stays English in the database; what a person reads is looked up from it when it is shown
   (why a membership ended, why an account is paused, the reason on a pay-back line, "This message was
   removed.", "A deleted account").
3. **What a person agrees to, or is told about money and their rights, goes into "-terms" areas**, so a
   round of translating can leave it out until the lawyer has answered. Sixteen wordings (the count names
   each): joining a membership, a member's booking, cancelling inside 14 days, a host changing or ending a
   membership, the tip page's line, a contribution, a refund, a bank dispute, money owed, a report, a
   block, the face check, a paused account, deleting an account, the connection check's camera sentence,
   a held-back message. No recorded version changes. Each is a lawyer point in the same change.
4. **Membership sentences reach the apps through the door only**, in the reader's language, as today in
   English. The apps pack no membership area: their membership screens stay behind the founder's switch
   and draw what the server sends.
5. **Words the phone stores do not allow stay out of the apps by AREA**: projects, contributions, the
   diary and the tip's own pages go into areas only the website reads (about 390 sentences).
6. **A sentence glued from pieces becomes one whole sentence** with blanks for its amount, day or name
   (money owed and the membership words most of all). English reads to the letter as before.
7. **Explaining paragraphs move as they are.** Cutting text is not this plan's job; what the count found is
   listed for the founder at the end of the part.
8. **Emails and notifications inside these files stay as they are**, with a mark "part 5". The founder's
   own pages and what only he reads stay English for good.

## The pieces, in order

- **4a. What the others stand on** (about 30 sentences; first, alone): the nine refusal kinds, the nine
  comparisons by name, the apps' shared leftovers and one set of "Not found" lines for eight screens.
- **4j. The connection check** (22; any time, it shares nothing).
- **Round one, side by side, joined into one change:** 4b memberships, a customer's side, with every
  membership refusal (395); 4e messages (75); 4f refunds, her answer, the app's own answer, "Call
  connection" (190); 4h bank disputes and money owed (140); 4k the tip's own pages, projects,
  contributions and the diary, website only, built as two halves that share no file (360).
- **Round two, side by side, joined into one change:** 4c a member's booking and member time on the
  shared screens (200); 4d memberships, a host's side (170); 4g reports, blocks, "someone else took my
  call", the face check (175); 4i a paused account and deleting an account (72).
- **4l. What is left over** (18; last, website only): the unsubscribe page and one sign-in sentence.

Each change gets the usual flow: tests, the real check scripts on the private database, a look with the
marks on the website and both phones, Astra's read, the fixes worth taking, CodeRabbit (or my own second
read at its limit), merge when green. The count holds the files each piece owns and who goes first where
two pieces meet.

## What only the founder can decide (asked when a piece reaches it)

- **Reports in other languages** (piece 4g): a person will write a report in their own language, and the
  founder reads it. Not blocking the build: the screens move either way; it matters on the day a language
  opens.
- Whether the wording of rule 3 may be shown translated before the lawyer has read it: the same open
  question as in parts 2 and 3. Not blocking: the "-terms" areas let a round leave it out.
- The frame around a legal page ("Version of", "Draft. Not in force yet.") and the 51 names of languages a
  host speaks: they stay English until he says otherwise.

## What stays English after this part, on purpose

- All of it in every language, until "translate".
- Part 5: every email, phone notification and calendar file (about 600 lines in these files).
- For good: the founder's pages and what only he or the helper reads (about 500 lines), the legal
  documents and the Identity Check Notice, Stripe's own texts, what people wrote themselves, and the text
  the database keeps (rule 2).
- The word filter for messages knows English words only. That is how it works today; it is noted for the
  founder with the open questions, not changed here.

## For the lawyer

Each "-terms" area of rule 3 gets a point in `docs/for-the-lawyer.md`, section 116, from point 45 on, in
the change that makes it.

## How it is checked

As parts 2 and 3: unit tests that hold English word for word (and one made-up language in another
order), the older check scripts for each screen run on the private database `influencer_app_lang_check`
(24 scripts name part 4's words; each piece brings its own up to date), the test server
"languages-check" with marks, the iPhone simulator and the Android test phone. Memberships in the apps
are looked at with the founder's switch for them turned on in the private database only.

## As built

### Pieces 4a and 4j: what part 4 stands on, and the connection check (one change, 25 December 2026)

Built by two helpers side by side, joined and looked through by me. Nothing is translated; every language
stays closed.

**4a, what the others stand on.** Eight kinds of error are refusals that know their sentence now (a
membership's with its three kinds, a project's, a request's, a report's, the face check's, a report
picture's, a choice's, a block's; a contribution's already was one). No thrown sentence moved yet: each
later piece moves its own, and a plain English throw reads as before. Where the code compared English
text it decides by name: the refund address, the report form, a member's booking, the founder's urgent
email. Two saved texts are written and read through one named constant each (the stand-in report's
sentence, the prepaid-card reason); nothing saved changed. In the apps: 29 screens say the connection
line in the reader's language instead of a fixed English one, a small group `app-pieces` (6 sentences:
"OK", "Photo of {name}", "Show more days", "Choose: {label}", "Change: {label}", "{label}: not chosen
yet"), and one shared piece for "Not found" with its line and "Back".

**4j, the connection check.** The website's page and box, the box on a call's page, the door's address,
the apps' two screens and the Account button. Groups: `connection` (13, the apps carry it),
`connection-terms` (2, the apps carry it: the app says it before it asks the server anything; the one
"-terms" group the apps hold), `connection-refusals` (2). "Test my connection" is read from `hosting`,
where it stood already.

**What stays English on these screens, on purpose.**

- The line under "Not found" in six app screens: each is its screen's own and moves with its piece (4b,
  4c, 4d, 4e, 4g).
- One net in the door for more time still reads a refusal's English for the word "membership": it keeps
  membership words from the apps, and a refusal's own text is always English.
- The screen-reader labels of the apps' list of open times, glued with commas (found, left).

**For the lawyer:** point 45 of section 116 (the camera's picture in the connection check).

**Astra's read (GPT-6.3 Astra, high, 25 December 2026).** No change to English wording, to payment
decisions, to stored reasons or to who can see a private error. All eight kinds of error with their
subclasses keep their text, name and catches; no place that catches refusals in general now shows a
founder-only message. Every changed comparison decides as before, also for bookings ended before this
change. The 50 swaps of the connection line in 29 app files keep the English and none runs before the
language is known. The connection check's wording matches in all 25 languages; its door keeps its
statuses and codes.

Taken:

- Five of the six app screens with "Not found" still wrote the heading and "Back" themselves: they draw
  the shared piece now, each with its own line (still English until its piece). The sixth, a
  membership's screen, is being moved by piece 4b.
- A time zone's name could be German inside a waiting English line ("Time zone: Westeuropa…"), on the
  website's and the apps' lists of open times: the name follows its line (part 2's code, fixed in the
  same go).
- The field for a day or a time wrote its value by a line that has no word of its own ("{label}:
  {value}"), which can never be told from a waiting one: the value is drawn as a thing that stands
  alone, the reader's way at once.
- The lawyer point: written (it was added after the commits Astra read).

Not taken, and why:

- "Change: {label}" for a screen reader can hold a translated label inside a waiting sentence, if one
  group were translated without the other: a round translates all groups together.
- A refusal written out whole as data would now show its sentence and values beside its text: Astra
  found no place that does, and neither did I.

**Checked.** Website tests 3,820, app tests 660, types and lint clean on both, the count of waiting
sentences runs (125 groups before the connection check's three). On the private test database:
`connection-check` and `app-connection-check` pass. Looked at with the test server's marks: the
website's "Test my connection" page; the check's screen on the iPhone and on Android.
