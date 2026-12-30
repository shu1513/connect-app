# Plan 87: "Share your link" opens Connect's own small menu

**Status:** Built on 6 December 2026 (see "As built" at the end). Written the same day by the
builder, after the founder pressed the button on a Mac and saw Apple's list (AirDrop, Mail,
Notes, Reminders). It changes what one button on the website does. Nothing changes in the
database, and nothing new is collected.

## For the founder: what this is

Until now a press on "Share your link" handed Maya's link to the share menu of her computer or
phone (plan 74). Connect does not choose what is in that menu. On a Mac it is Apple's list, with
no Facebook, Instagram, TikTok or Linktree in it.

Now a press opens a short list of Connect's own, right by the button, the same on every
computer and phone. The page around it stays as it is:

```
[ Share your link ]
┌──────────────────────────────────────────────┐
│ Copy link                                    │
│ Instagram   Copies your link, then opens …   │
│ TikTok      Copies your link, then opens …   │
│ X (Twitter) Write a post with your link      │
│ Facebook    Write a post with your link      │
│ Linktree    Copies your link, then opens …   │
│ More…       Messages and other apps          │   (on phones only)
└──────────────────────────────────────────────┘
```

(The first build, pull request 289, showed it as a window in the middle of a dimmed page. The
founder, the same day: "maybe it shouldn't be so intrusive that it takes the middle of the
screen and greys out the rest", like Apple's list had been. Changed in a second pull request.)

- **Copy link** copies the link. Beside the button it says "Link copied. Paste it in your bio."
  for four seconds, as before.
- **X and Facebook** each open their own "write a post" window in a new tab, with Maya's link
  already in it. These two are the real shares: X and Facebook each offer a web address
  for exactly this.
- **Instagram, TikTok and Linktree** let no other website put a link into a bio. So each of
  these copies the link, opens that service in a new tab, and beside the button it says where
  to paste, for example "Link copied. In the Instagram app, open Edit profile, then Links, and
  paste it." That sentence stays until she presses the button again, so it is still there when
  she comes back from the other tab.
- **More…** is only shown on a phone or tablet whose browser has a share menu. It opens the
  phone's own menu (Messages, WhatsApp and the rest), as the button did before.
- **A click anywhere beside the list, or the Escape key,** closes it. So does moving the page.
  Nothing is copied then.
- **If copying is blocked,** the full link is written out beside the button, as before.

## What the founder decided (6 December 2026)

1. The button should not open the computer's own share list.
2. It should offer a copy, and a share for Facebook, Instagram, TikTok and Linktree.
3. "Yes, build it" to: our own small menu with Copy link, Facebook, Instagram, TikTok and
   Linktree, and on phones one more line, "More…", for the phone's own menu.
4. After seeing the first build: not a window in the middle of a greyed page. A list by the
   button that leaves the page alone, as Apple's list did.
5. After the list was merged: the order is Copy link, Instagram, TikTok, X, Facebook, Linktree
   ("after copy link, instagram first, then ticktok, then facebook, then linktree", "how about
   X(tweeter)?", and then "X before facebook."). Built in a third pull request.

## The builder's choices (the founder can change any of them)

- A. **Where the list hangs.** Right under the button, its left edge on the button's. Where
  the whole list has no room under the button, it goes to the side of the button with more
  room. In a low window, where it has room on neither side, it is cut to the room there is and
  its lines scroll; it never lies over its own button. It has no title,
  no copy of the address and no "Close" line, to stay small: only the lines to choose from. The
  button also stands in the small box of an empty calendar week, where an ordinary hanging list
  would be cut off; this one is drawn over the whole page, so nothing cuts it. It does not
  follow the page: when the page is moved or the window changes its size, the list closes.
  (First built as a window in the middle of a dimmed page; the founder did not want that,
  decision 4.)
- B. **Names only, no logos.** The five services' logos are their trademarks. X's line reads
  "X (Twitter)", because many people still know it by the old name. Plain names are
  enough to find the right line.
- C. **Where each line leads.** X: its address for writing a post, `x.com/intent/post`, with
  the link (a visitor who is not signed in gets X's sign-in page, which leads on to the post).
  Facebook: its share address, `facebook.com/sharer/sharer.php`,
  with the link. Instagram: `instagram.com/accounts/edit/`, its "Edit profile" page. TikTok:
  `tiktok.com/profile`, which opens TikTok (a visitor who is not signed in gets its front page;
  where a signed-in host lands could not be seen here). Linktree: `linktr.ee/admin`,
  where "Add" is. On a phone that has the service's app, the phone may open the app instead of
  the website; that is the phone's doing, not Connect's.
- D. **What Instagram and TikTok do not allow, said honestly.** Instagram's website shows the
  bio's links but lets them be changed only in its phone app. TikTok gives the "Website" line
  only to some accounts; everybody else can paste the link into the bio text. The sentences
  beside the button say so ("In the Instagram app…", "…under Website, or in your bio").
- E. **"More…" only on a phone or tablet.** The page asks the browser two things: does it have
  a share menu, and is the main way of pointing a finger. A Mac with Safari has a share menu
  too, but its list is the one the founder did not want, so it gets no "More…".
- F. **The small grey tip under the button stays** ("For your Instagram, TikTok or Linktree bio,
  copy your link and paste it there."). It is still true. Say the word and it goes.
  **The founder said the word on 7 December 2026:** the tip is gone from both pages.
- G. **The Google note's "Copy link" (plan 73) does not change.** It only copies.
- H. **No new package.** The browser's own window (`<dialog>`), copying and sharing are used.
  The page is not dimmed, but while the list is open a click on the page only closes the list:
  it does not also press what is under the pointer. Apple's list behaves the same way.

## The build (one part, one pull request)

- `src/lib/share-link.ts`: the five services (name, small line, where it leads, the sentence
  after it) and the menu's words, beside the rule from plan 74 (`shareOrCopy`), which "More…"
  still uses. With tests.
- `src/components/copy-link.tsx`: "Share your link" opens the window. The three places that
  use the button (the home page's "Hosting" strip, the empty calendar week's box, the hosting
  settings page) do not change.
- `scripts/share-link-check.ts` and `scripts/home-browser-check.ts`: they press the button and
  then choose a line.
- `docs/module-record.md`: one section.

## How it is checked

- **Tests** (`src/lib/share-link.test.ts`): Facebook's address carries the link, safely
  written; the other three lead to the fixed addresses and each has its sentence; the rule
  behind "More…" as before.
- **`scripts/share-link-check.ts`** (a hidden Chrome; stand-ins for the clipboard, the share
  menu, "is this a phone" and for opening a new tab, so nothing really leaves the computer): on
  the home page and the settings page, a press opens the window and copies or shares nothing
  yet; each line does what is written above; "More…" is there only on a phone with a share
  menu; a click beside the list, Escape, and moving the page close it; the list hangs by the
  button, the page is not dimmed, and the list fits a phone-sized screen.
- **By hand, in a real browser:** the window on a computer and phone-sized, a real copy, and
  that the new tabs really open while the link is really in the clipboard.

## What cannot be checked on this computer

- Signed in at Facebook, Instagram, TikTok and Linktree: this computer has no accounts there,
  so only their sign-in pages were seen. Whether each opens the best page for a signed-in host
  is a look for the founder.
- A real iPhone and a real Android phone: whether a tap on "Instagram" opens the app, and where
  in the app.

## What is not built, and why (kept up to date)

- **The same menu in the phone apps.** The apps' "Share your link" opens the phone's own share
  menu, which on a phone does list Copy and the installed apps (Instagram, Facebook, TikTok,
  Messages). An own menu there needs a new building block for copying (`expo-clipboard`), and
  with it a newly built app on both test phones. It can be built; it waits for the founder's
  word, because the apps do not have the problem the founder saw on the Mac.
- **Two points from Astra's check of the list by the button, left out on purpose.** A page
  that was enlarged with two fingers on a phone: the list can lie partly outside the enlarged
  part, and is reached by moving the page with two fingers, like everything else on an enlarged
  page. And a "Close" line for people who steer an
  iPhone with a switch and cannot tap beside the list: they can leave through "Copy link",
  which changes nothing but the clipboard. A small cross can be added if the founder wants it;
  it was left out because the founder asked for less on the screen.
- **Logos** (choice B).
- **A ready-made picture of the host's page for Stories and Reels** (an idea from plan 74).

## Changed on 29 December 2026 (the founder, looking at the menu on the steps screen)

His words: "'Copy link with a sentence' is confusing (maybe it should just be removed), also instead of just
'Instagram', 'Tiktok', etc, how about 'Share on Instagram', 'Share on Tiktok', (instagram should come first then
tiktok then x then linktree then youtube then facebook)". Then: "Yes, build both". Built so:

- The line "Copy link with a sentence" is gone (it came with plan 165, rule 21). Every line that copies, copies
  her address alone.
- Each service's line reads "Share on …": one sentence with a blank, "Share on {place}", so another language can
  put the name where it belongs. The small grey line under each stays ("Copies my link, then opens Instagram",
  "Write a post with my link"), because four of the six cannot take a ready-made post: she pastes the link there.
- The order is his: Copy link, Instagram, TikTok, X, Linktree, YouTube, Facebook.
- **Mine, told to him with the picture: "X (Twitter)" became "Share on X".** He can have "(Twitter)" back.
- The list is shorter than before (394 dots high), so it fits under the button on the steps screen without
  scrolling; before, its last line was cut off there.
- The phone apps are not changed: their button opens the phone's own share list (see "What is not built").

## For the lawyer

Nothing new is collected or kept. One point was added to `docs/for-the-lawyer.md`: Connect
names five other companies in this menu and links to them, without their logos.

## As built (6 December 2026)

Two pull requests: 289 (the menu, as a window in the middle of a dimmed page) and the one after
it (the list by the button, after the founder's look). What follows is from the first; the
second is in the record under the same heading.

Built as planned, in one part. The tests, both check scripts and the looks by hand are written
down in `docs/module-record.md` ("'Share your link' opens Connect's own small menu"). In short:
the check script passes on both pages; real mouse clicks in a hidden Chrome left the link in
the real clipboard while the new tab opened; a visitor who is not signed in lands on
Instagram's sign-in page (which leads on to "Edit profile"), on TikTok's front page, and on
Linktree's sign-in page.

The second pull request (290) was also tried in Safari on the iPhone simulator: the list opens
under the button and stays open, a tap beside it closes it, and "Copy link" copies. A look in a
low window (about 420 by 490) then showed the list lying over its own button: Astra's point
about a phone held sideways, first left out as rare, is not rare in a small window. It was
built after all (choice A).
