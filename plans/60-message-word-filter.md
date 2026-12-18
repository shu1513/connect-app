# Plan 60: a word filter for messages

**Status:** built on 30 November 2026, by the builder, from the founder's wish of that day.
Changed the same day, on the founder's word: the hand-made word list was replaced by the
open-source package `obscenity`, and that was then tuned for Connect, the last time by the
founder's rule "I don't want to restrict people".

## For the founder

Apple asks every app in which people write to each other for four things: a way to report, a
way to block, a contact address, and "a method for filtering objectionable material from being
posted". Connect had the first three. You asked for "the simple word-list filter" as the
fourth, and then for "some kind of existing tried and true standard open source thing"
instead of a list we write ourselves. This is it.

An example. Cory writes to his host Hana, and his message has a slur in it. He presses Send.
The message is not sent. Hana never sees it, and Connect does not keep it. Under the box Cory
reads: **"Your message was not sent. It has words that Connect does not allow. Please take
them out and send it again."** What he typed is still in the box, so he can take the word out
and send the rest. Nothing else happens to Cory: no strike is counted and his account is not
paused. It is the same on the website and in the phone apps, and the same for a host.

**Where the words come from.** They are not ours. Connect uses `obscenity`, a profanity
filter that anyone can read and use for free:

- **Package:** `obscenity`, by jo3-l, at https://github.com/jo3-l/obscenity
- **Licence:** MIT. It may be used in a paid product at no cost; the licence text must stay
  with the code, and it does (it comes with the package).
- **Version:** exactly **0.4.6**, pinned in `package.json` with no "^" or "~". A newer version
  can judge a word differently, so it is only raised on purpose.
- **What we use of it:** its English word set and its "recommended English" way of matching,
  as the base.

It runs on Connect's own server. No outside company sees a message, and no AI is involved.

**Why so little is refused.** You said: "I don't want to restrict people." A host and a
customer are two adults who booked a paid call, and they should be able to write the way they
talk: swear, joke, and speak about their real life, their body and their health included. As
it comes, obscenity is made for public chat rooms and refuses all of that, even "room 455".
So we turned it far down. It now refuses only what is almost never part of a natural,
friendly conversation: slurs, a few crude names that are there to degrade a person, and a
few crude words for sex acts. When we were in doubt about a word, we let it through. For
anything abusive that still gets through, the person has "Report" and "Block", and a report
reaches you. The filter is the smallest of the four things Apple asks for, not the one that
keeps people safe.

## What changes, and for whom

- **For someone who writes a message** (a host or a customer, on the website or in an app): a
  message in which the filter finds a word is refused, with the sentence above. The words
  stay in the box.
- **For the person written to:** nothing arrives, and no notification is made.
- **For Connect:** nothing of a refused message is saved. No count, no record, no email to the
  founder.
- **Nothing else changes.** Who may write when, the limits, report, block, the customer's
  switch for a host, and the automatic pause are as they were.

## What is refused, and what goes through

The examples here are sentences in the unit test, so they stay true.

**Refused**

- **Slurs.** About a person's race or origin: the n-word in its spellings, "chink", "kike",
  "spic", "gook", "paki", "wetback", "beaner", "raghead", "towelhead", "abo", and a few rarer
  ones obscenity knows. About gay people: "fag", "faggot". About trans people: "tranny",
  "trannies", "shemale".
- **Crude names that degrade a person:** "cunt", "slut" ("slutty"), "whore", "cocksucker".
- **Crude words for sex acts:** "blowjob", "handjob", "deepthroat", "gangbang", "cum",
  "cumshot", "jizz", "fisting", "doggystyle", "double penetration", "fingerbang".
- **Capitals do not matter**, and neither does what stands around the word: "SLUT", "(slut)".
  A repeated letter ("sluuut") and a look-alike letter from another alphabet are caught.

**Goes through**

- **Ordinary swearing, all of it:** "fuck" and its family ("that was fucking great", "fuck
  off", "motherfucker"), "shit", "piss", "damn", "crap", "ass", "arse", "bastard",
  "bollocks", "twat", "wanker", "prick", "dick".
- **Words people need to talk about real life:** "sex", "rape", "incest", "porn"; the body
  and health ("penis", "vagina", "anus", "anal", "semen", "orgasm", "masturbate"); and the
  crude body words "cock", "pussy", "tits", "boobs".
- **Words with an everyday meaning or a name:** French "retard" (late), Spanish "negro"
  (black), "spastic" (a medical word), "scat" (singing), "dyke" (a sea wall), and the names
  Dick, Hooker, Dyke and Cummings.
- **The innocent phrases that were still refused before:** "a prick of the needle", "a chink
  in the armour", "a booby prize", "great tits" (the birds), "a dyke by the sea", "fagioli",
  "a fag end", "cummerbund".
- **Everyday phrases that hold a word which stays refused:** "cumin", "cum laude", "a chink
  of light", "ABO blood group", "slut-shaming". Only the phrase goes through: "cum", "chink",
  "abo", "fag" and "slut" by themselves are still refused.
- **A refused word inside an ordinary longer word:** "Scunthorpe", "cocktail".
- **Whole numbers and email addresses:** "room 455", "717". Obscenity read some digits and
  symbols as letters ("455" as "ass"). That step is left out, so no number is refused (every
  number up to two million was tried). The price: a digit in place of a letter ("5lut") is
  not caught.
- **Other languages.** The words are English. A swear word or a slur in French, Spanish or
  German goes through.

**The borderline calls, and why**

- **"bitch" goes through.** Adults say it all the time without attacking anyone: "life's a
  bitch", "stop bitching", "son of a bitch".
- **"cunt", "slut" and "whore" stay refused.** They are almost only used to put a person
  down. "slut-shaming" goes through, because people talk about it.
- **"cock", "pussy", "tits" and "boobs" go through.** They are in the same class as "dick",
  which had to go through as a name: crude, but also ordinary swearing ("what a cock-up",
  "don't be a pussy") and everyday words (a rooster, a cat, a bird).
- **"dyke" goes through.** It is a surname (Dyke, Dykes, Thorndyke), a sea wall, and a word
  lesbians use for themselves. The filter cannot tell these from the insult.
- **"negro" goes through.** It is the everyday Spanish, Portuguese and Italian word for
  "black", and hosts speak many languages.
- **"spastic" and "retard" go through, so no word about disability is refused.** One is a
  medical word ("spastic colon", "spasticity") that people with the condition need; the
  other is French for "late". Both insults pass with them.
- **"fag" and "kike" stay refused**, although each has an innocent use: "a fag" is a
  cigarette in the UK, and "Kike" is a Spanish short name for Enrique. Both are among the
  worst slurs in English. "a fag end" and "fagioli" go through.
- **"dildo", "porn", "orgy", "hentai" go through.** They name a thing or a subject. They are
  not aimed at a person.
- **"cum" stays refused**, so the British "a kitchen-cum-diner" is refused too. "cum laude",
  "cumin", "cummerbund" and "Cummings" go through.

**How it was tuned** (all in `src/lib/conversations/filter.ts`):

1. *Words taken off obscenity's set:* 43 of its 69. What is left of it are slurs, the crude
   names and the crude words for sex acts.
2. *Phrases let through:* the everyday phrases above, by obscenity's own list of allowed
   terms.
3. *Words added,* because obscenity does not know them: "spic", "gook", "paki", "wetback",
   "beaner", "raghead", "towelhead", "shemale", "trannies", "jizz", and "cocksucker". Each as
   a whole word, so "a spice rack" and "the Pakistan team" go through.
4. *One step left out:* the one that reads digits and symbols as letters.

## Which files

- `src/lib/conversations/filter.ts` (new): builds the filter from `obscenity`, tuned as
  described above, and has the one function that says whether a text holds a word that is not
  allowed. It is the one place to change what is refused. The hand-made list
  (`word-list.ts`) is deleted.
- `package.json` and `package-lock.json`: `obscenity` at exactly 0.4.6.
- `src/lib/conversations/send.ts`: `sendMessage`, the one step through which every message
  goes, from the website and from the apps, asks that function before anything is saved. It
  asks after its two older questions: "is this the same press again of a message that already
  went through?" (then the answer is still "sent", also if the filter would refuse the word
  today) and "may this person write at all?".
- `src/lib/conversations/words.ts`: the sentence for the sender (`notAllowed`).
- `src/lib/conversations/read.ts`: `refusedWords` gives that sentence for this refusal. The
  website's box and the apps' door both read it from there, so no page and no app screen
  needed a change. An app that is already installed shows the sentence too.

## How it is checked

- `src/lib/conversations/filter.test.ts` (new, a unit test): every sentence of "What is
  refused, and what goes through" above, the refused and the allowed; and that the package is
  pinned to one exact version.
- `src/lib/conversations/words.test.ts`: the sentence, to the letter.
- `scripts/conversation-check.ts` (the website's check for messages): a message with a
  refused word is not sent, nothing of it is saved, and the sender's sentence is the one
  above; a stranger who writes such a word still reads only "not found"; the same press again
  of a saved message with a refused word gets its number back.
- `scripts/app-conversations-check.ts` (the apps' check for messages): the same send through
  the apps' door is refused with the same sentence, and nothing is saved.
- `scripts/conversation-check.ts` and `scripts/app-notices-check.ts` put a random id into some
  of their test messages. A random id can spell a refused word by chance, and the check would
  then fail for no reason. The id is now written in letters that make no word.

The unit tests were run and pass. The check scripts were changed but not run in this build
(they need the shared test database).

## What to tell Apple in the review notes

Put this into "Notes" under "App Review Information" in App Store Connect. The three places
in square brackets are yours to fill in.

> **User-generated content (guideline 1.2).** People write two kinds of things in Connect.
> A host and a customer who have a video call booked with each other, or have had one, can
> send each other private text messages. And a host can publish short text posts (up to 500
> characters, words only: no pictures, no links) on her page; the people who follow her see
> them on their home screen. There are no groups, no comments under a post, and no pictures
> in messages. Connect has the four things the guideline asks for:
>
> 1. **Filtering.** Every message and every post is checked on our server, before it is
>    delivered or published, by a profanity filter (built on the open-source library
>    "obscenity") for slurs and crude sexual words. A message or post with such a word is
>    not sent and not stored. The writer reads: "Your message was not sent. It has words that
>    Connect does not allow. Please take them out and send it again." A post with a web
>    address is refused the same way. To see it: sign in as [test account], open "Messages",
>    open the conversation that is there, and send a message with the word "slut".
> 2. **Reporting.** In a conversation, every message from the other person has "Report". A
>    report blocks that person at once and reaches our team, who answer within [24 hours].
>    Every post has "•••" at its top right, with "Report". A post that three people report
>    within seven days is hidden until our team has looked at it; our team can take any post
>    down, and a host who has had two posts taken down can no longer post.
> 3. **Blocking.** The conversation's screen has "Block". The other person can then no longer
>    write to or book the person who blocked them. A host's page has "Block" too: after it,
>    none of her posts are shown to the person who blocked her.
> 4. **Contact.** Our support address, [address], is on the "Messages" screen.
>
> People agree to our Terms and Community Rules before they can send messages. Only a host
> who has passed our ID check can post.

(Changed with plan 144, part 4, on 18 December 2026: the notes said "There are no public
posts". While the founder's switch "Hosts can write text posts" is off, nobody can post and
no post is shown: then send the notes with the sentences about posts taken out, and "There
are no public posts" put back.)

These things must be true before you send this:

- **Two test accounts with a conversation that already has a message in it.** A booked call
  lets the two write, but "Messages" lists a conversation only once it holds a message. So
  during setup: book a call between the two, send one ordinary message as the host ("Looking
  forward to our call"), then sign in as the reviewer's account and see that the conversation
  is listed and that a reply goes through. The host's message is also the one that shows the
  reviewer "Report". Part 20 of plan 45 already asks for test accounts for the reviewers.
- **A post to look at, if the switch for text posts is on.** The test host writes one post, so
  the reviewer's account, which follows her, finds it on its home screen with "•••" and
  "Report".
- **A real support address.** Today the app shows a stand-in.
- **Who reads reports, and how fast.** Write only a time you will keep. Apple asks for "timely"
  answers.

Apple decides for itself whether a word filter is enough.

## Whose decisions

**The founder's:** a filter that runs in our own code, with no outside service and no AI;
`obscenity` 0.4.6 as the base; the rule "I don't want to restrict people": refuse only slurs
and the few crude sexual words used mainly to degrade or harass a person, let through
ordinary swearing ("fuck" included) and the words people need for real life ("rape", "sex",
body words), and lean towards letting through when in doubt; no strike counting and no
automatic pause.

**The builder's, as the founder asked ("you decide the list"):**

- **Every single word**, by that rule. The borderline ones are listed above, each with its
  reason.
- **Digits and symbols are not read as letters at all.** The same step that catches "b1tch"
  refuses "717".
- **"pussies" is no longer refused.** It was added back earlier; with "pussy" let through it
  made no sense.
- **The sentence does not name the word** that was found. It would mean Connect writing a slur
  back to the person.
- **Messages only**, as you first said. Other things people write for each other (a refund
  request's text, a host's page, a diary) are not checked.

## Not built

No strike counting and no automatic pause (your decision). No record of refused messages. No
words in other languages. No page for the founder to change the words: they are changed in
the code.
