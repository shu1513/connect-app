# Plan 172: no pop-up in the middle of the screen

**The founder, 23 December 2026**, on seeing the "i" beside "Follow up" open a box in the middle of the screen with
the page greyed out: "This is extremely intrusive. we have other popups where you click and there is just a little
popup where you clicked and you can 'x' it and the other parts of the screen is not greyed out." And: "we should have
NO intrusive pop up of this center then grey out the rest anywhere in the app."

## The rule

Nothing opens in the middle of the screen, and nothing greys out the page. A box opens right at what was pressed.

- **A box that only says something** (an "i"): a little box under the "i", with its own "×". The rest of the page
  stays in use. Website: `src/components/about-pop.tsx`. Apps: the little box inside the card
  (`mobile/src/home/not-lately.tsx`).
- **A box that asks before something happens** ("Are you sure…"): the same sentence and the same two buttons, as a
  little box under the pressed button (over it where there is no room under). No grey. A press beside it, the Escape
  key or its own second button close it and do nothing else. Website: `src/components/pop-at.ts` (`showAt`,
  `closeBeside`, `POP_LOOK`). It is still the browser's own dialog opened over the page, so the keyboard stays in it
  and no part of the page can cut it off; only its place and its look changed. (Mine: for a question that ends or
  cancels something, the page behind does not react until the question is answered or closed.)

## Parts

1. **Website, the small ones (this part).** The "i" beside "earned" on Home and Insights; and the seven questions:
   "Cancel this call", "End call" (check screen of a call now), "End membership", a large tip, "Block", "Decline",
   "Cancel request". The old `src/components/insights-about.tsx` is gone.
2. **Website, the large ones. Built (23 December 2026).** A pressed calendar block (`calendar-box.tsx`, on Home,
   on her calendar and on her hours page), "Propose another time" and "Invite" (`propose-box.tsx`), "Invite Sam"
   with her hours (`invite-hours-box.tsx`). They hold a whole calendar or a call's card, so they cannot be
   "little". Nothing is greyed out. On a wide screen a block's box and "Propose another time" stand at what was
   pressed (under it; over it where there is room only there; else as near as the screen allows) and stay on the
   screen when the page moves, because she works in them while the page under them changes. "Invite Sam" opens
   with a page, so nothing was pressed: it stands at the top of the screen. On a phone-width screen they keep their
   places (a block's box at the lower edge, the two with a calendar fill the screen). Still the browser's own
   dialog: the keyboard stays inside and Escape closes. `showLargeAt`, `watchPresses`, `pressedLast` in
   `src/components/pop-at.ts`. It is placed again when its own size or the window's changes.
3. **Website, the two that open by themselves. Built (23 December 2026).** The box when someone asks for a call
   right now (`now-requests-box.tsx`, it rings) and the invitation to a membership after a call
   (`invitation-pop.tsx`). Nothing was pressed, so there is no "where you clicked": both stand at the top of the
   screen, on a phone too, with nothing greyed out (`POP_LOOK_TOP`). The place is my choice: the founder was asked
   and went on to something else; he sees it in pictures. What they do is unchanged, with one addition: a press on
   the page beside the invitation closes it, as "Not now" does (with no grey the page looks usable, so a press on
   it must not do nothing). The ringing box already did that ("put aside").
4. **Both phone apps. Built (23 December 2026).**
   - **The 31 questions and notices** that used the phone's own alert (always in the middle of a dimmed screen):
     "Accept", "Cancel this call", "End call", "Block", "Unlink", "Remove", leaving unsaved hours, the "i" beside
     "earned", a notice that could not be opened, and so on. Each is now a little box where she pressed, with an X,
     and nothing greyed out (`askAt` and `AskArea` in `mobile/src/ui/ask-box.tsx`; where it stands:
     `mobile/src/lib/ask-box-rules.ts`). Under the finger; over it where there is room only there. With nothing
     pressed lately (a notice that comes by itself) it stands at the top. The X, a press beside the box and
     Android's back button do what the "no" button does; for a notice with one button, what that button does.
     For 0.4 seconds after it opens it takes no touch, so a double press answers nothing (Android's back button
     and a screen reader's "go back" always count at once: no finger made them). A screen reader is put on
     the box and finds only the box while it is up.
   - **The calendar's box and "Decline"** (it has a field for a note): at the lower edge of the screen, over the
     keyboard, nothing greyed out, as on a narrow web page.
   - **The call request that rings and the invitation**: at the top of the screen, nothing greyed out. A touch on
     the screen beside the invitation closes it, as "Not now" does.
   - Not touched: what the phone itself asks (camera, microphone, notifications), a photo opened to fill the
     screen, and the "⋯" menu, which already opens at its dots with nothing greyed out.
   - A question never goes away unanswered: one that a newer question replaces, or whose box is closed around
     it, is answered as its X answers it (the photo screen and the question before notifications wait for the
     answer). Inside a box of the phone's own, Android's back button closes the question first, then the box. The
     keyboard is put away when a question comes. (Astra's read.)
   - Left as it was with the phone's own alert, on purpose: a question stays up when the screen under it changes.
   - Not done: the little box does not move when the phone is turned while it is up (it is closed by any press).

`src/components/copy-link.tsx` already opens a short list right by its button with nothing greyed; it stays.

## Checks

- Part 4: `mobile/src/lib/ask-box-rules.test.ts` (where the box stands, what closing it does). Looked at on the
  iPhone simulator and the Android test phone: "Accept" (little box at the button), "Decline" (lower edge), a
  calendar block's box (lower edge) and "Accept" pressed inside it (the little box is drawn inside that box).

- Part 2: `scripts/home-browser-check.ts` (a block's box stands at the block, "Propose another time" at its
  button, nothing grey), `scripts/invite-hours-browser-check.ts` (nothing grey, at the top),
  `scripts/hosting-browser-check.ts` (her hours page still works with the box open).

- `scripts/follow-up-check.ts`: the "i" is a little box, no dialog, the people stay pressable.
- `scripts/home-browser-check.ts`, `scripts/home-check.ts`: "Decline" and "Cancel request" still ask first and still
  do what they did.
