# Plan 192: the membership row without a tick box, and a question before "Unlink"

Two small changes to the Hosting page, both decided by the founder on 30 December 2026 while he looked at real
pictures of it. There was no planning round: he chose from pictures, and this file records what he chose.

## Part 1: no tick box in the "Membership" row

**The problem, in his words.** The form opened with "Offer a membership" already ticked. "host sees that it is ticked
and may think that it is already offered. you see my logic?"

**What stands now.**

- The row itself says how things are, in grey at its end: "Not offered", "On" or "Off".
- The form has no tick box. Its button ("See what this changes") always leads to the screen that offers the
  membership, or changes it. Nothing is offered until she presses "Save this change" there, as before.
- While her membership is on, a small underlined "Switch off" stands under "Your membership is on." It leads to the
  same screen that says what this changes, with the price and the time as they are saved.
- A membership that is off is switched on by the form's button. That screen is then headed "Switch your membership
  on?" (it used to be headed as any change).

Astra was asked before this was built. It advised taking the tick box out and showing the saved state, with separate
actions for on and off. Its extra button "Create my membership" was left out: the form's own button does that.

## Part 2: a question before "Unlink", and her photo right after

**The founder:** "if they click "Unlink", there should be a confirmation popup".

- **A box in the middle of the screen**, with the page greyed out behind it. This is the one exception to the rule
  of no centre pop-ups (plan 172): "I think a box in the middle is ok right? since it is sort of something we try to
  discourage." Astra and I had advised the small box at the word; he chose the middle ("I like Picture B").
- **The lines in the box.** "Unlink Instagram?", then "People can no longer find you by your Instagram handle."
  (his point: "the important word is that people can no longer find you via instagram handle"). A second line
  stands only where it is true: "This also removes your profile photo, which came from Instagram.", or the same
  about her posts, or both. He rejected "Your photo from this account will be removed too." ("seems like we are
  punishing them") and "Your profile photo comes from Instagram, so it goes too." ("sounds not professional").
- **The buttons.** "Not now" is the button; "Unlink" is a small underlined word beside it. A press within half a
  second of the box opening is not taken.
- **After it.** The notice reads "Instagram unlinked." He rejected "That account is no longer on your profile.": it
  "seems like my profile has been removed".
- **Her photo, right after unlinking** (his choice between "before" and "right after"). Where the unlinking took her
  profile photo with it, the page comes back with "My photo" open, scrolled to the top of the screen, with the
  notice in it. The line beside her letter reads "Your page now shows this letter instead of your photo." A photo
  step before the unlinking was not built: a photo check that fails must never stand in the way of unlinking.
- **Catching her eye.** He asked about centring the row or "flashing 3 times". Astra and I both advised against
  flashing (it reads as an alarm, and it is a problem for people sensitive to blinking). Built, on his "Build it":
  an orange outline round the row that fades away once, over a second and a half. The row stays white. Someone
  who asked their device for less motion sees no outline.

## How it is built

- Website, membership: `src/app/host/membership.tsx` (the row's grey words, no tick box, "Switch off"),
  `src/components/month-total.tsx`, `src/lib/membership/host-page.ts` (`switch_on`), the sentences in
  `src/lib/membership/host-sentences.ts`.
- Website, unlinking: `src/app/host/unlink-button.tsx` (the box), `removeSocial` in `src/app/host/actions.ts` (the
  notice, and `at=photo&gone=1` where her photo went), `src/components/show-part.tsx` (to the top, keyboard on the
  row), `warm.partLit` in `src/components/warm-ui.css` (the outline), `justRemoved` in `src/components/photo-part.tsx`.
- Phone apps, membership: the tick is gone from `mobile/src/app/host-membership/index.tsx`; the server sends
  `change.switchOff` while her membership is on.
- Phone apps, unlinking: the server sends `askLines` with each account, and the app's question shows them under
  "Unlink Instagram?". The step answers "Instagram unlinked." and `photoGone: true` where her photo went; the app
  then opens her photo screen with that sentence at its top (`mobile/src/lib/just-said.ts`, never through a link).

## What is not built, and why

- **The phone apps keep their own question box** (`askAt`), with "Not now" and "Unlink" as its two buttons. The
  middle-of-the-screen box and the fading outline are the website's.
- **In the phone apps the photo screen still says "You have no photo yet. …"** after such an unlinking. The app's
  photo screen draws no letter beside that sentence, so the website's new line does not fit there as it is.
- **A customer's "Unlink" on the Account page is unchanged** (website and apps). "People can no longer find you by
  your handle" is true of a host only: nobody searches for a customer.
- **The new sentences are English only** until the next round of translating (plan 171).
- **Commas between the networks in the grey words of "My social media accounts"** ("TikTok YouTube"): asked, not
  answered.
