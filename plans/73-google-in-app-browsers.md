# Plan 73: "Continue with Google" inside Instagram and TikTok

**Status:** A plan only. Nothing is built. Written 1 December 2026 by the builder, from the code
as it is on `main` after pull request 194, from the framework's own documents for the version
the app uses (Next.js 16.4.5), and from what the founder asked that day. Astra checked it the
same day (what was taken is at the end). It changes the sign-in page and the sign-up page of the website. Nothing changes in the
database, in the phone apps, or in who may sign in.

## For the founder: what this is

Maya puts her Connect link in her Instagram bio. Her fan Ben taps it. Instagram does not hand
the link to Safari: it opens the page in a small browser of its own, inside Instagram. TikTok,
Facebook, Snapchat and others do the same, and a Linktree link opened from Instagram stays in
there too.

Ben wants to book, so he comes to "Create your account" and taps "Continue with Google". Google
refuses a sign-in that comes from such a built-in browser. Ben lands on a Google page that
says "Error 403: disallowed_useragent", with no way forward. Signing up with an email address
would have worked, but nothing told him so.

After this plan, Connect notices that Ben is inside Instagram and shows this where the Google
button was:

```
+--------------------------------------------------+
| Google sign-in may not work inside Instagram.    |
|                                                  |
| Use your email below. Or open this page in       |
| Safari or Chrome: tap the ⋯ or share button on   |
| this screen and choose "Open in browser", or     |
| copy the link and paste it there.                |
|                                                  |
| [ Copy link ]                                    |
| Try Google anyway                                |
+--------------------------------------------------+

  Your name   [                    ]
  Email       [                    ]
  Password    [                    ]
  [ Create account ]
```

The email form under it is exactly as today. In Safari, Chrome and every other ordinary
browser nothing changes at all.

## What the founder decided (1 December 2026)

1. **Fix it "the best way".** That is all the founder said. Every choice below is the
   builder's, and the founder can change any of them.

## The builder's choices

**Noticing a built-in browser.**

- A. **On the server, in one place.** Every browser sends its name with every request (the
  "User-Agent" line). The sign-in page and the sign-up page are already built fresh for each
  visitor, so they read that name and tell the form. The note is there from the first moment:
  no Google button that appears and then disappears. Nothing extra runs in the fan's browser.
- B. **A short list of marks, plus two general ones.** The apps write their own mark into the
  name. By name: Instagram (`Instagram`), Threads (`Barcelona`), Facebook (`FBAN/`, `FBAV/`,
  `FB_IAB`), Messenger (`Messenger`, `Orca`), TikTok (`musical_ly`, `trill_`,
  `BytedanceWebview`, `TikTok`), Snapchat (`Snapchat`), LinkedIn (`LinkedInApp`), Pinterest
  (`Pinterest`) and X on iPhone (`Twitter for iPhone`). Then two general marks for every app
  not on the list: on Android the letters `; wv)`, which Android itself writes for a browser
  built into an app; on an iPhone or iPad a name without `Safari/`, which Safari, Chrome and
  Firefox there all carry and a built-in browser does not. The marks are from the builder's
  knowledge and from the two real names already in the project's tests
  (`src/lib/visits/rules.test.ts`); the real try below confirms them. **The app's own mark is
  looked for first,** before anything about `Safari/`: TikTok on an iPhone can carry
  `Safari/` in its name and is still TikTok's built-in browser.
- C. **The note names the app when it is on the list** ("inside Instagram"). For the two
  general marks it says "inside this app". It says "may not work", not "does not work": the
  check reads a name, it does not know what Google will answer.
- D. **When the check is wrong, nobody is locked out.** Two ways to be wrong:
  - *It misses a built-in browser* (a new app, a changed mark). The fan sees the Google button
    as today and Google's error as today. Nothing is worse than now.
  - *It takes an ordinary browser for a built-in one.* The note has the small link "Try Google
    anyway", which does exactly what the button does. This matters for someone like Gina, who
    joined with Google and has no password: she is never left without a way in.
  - The email form is never hidden, moved or switched off by any of this. The check only
    decides what stands where the Google button stands.

**What the fan sees.**

- E. **The note replaces the button; it does not sit beside it.** A button that is known to
  fail should not be the biggest thing on the page. The "or" line between the button and the
  form goes away with it.
- F. **"Copy link"** copies the address of the page Ben is on, with the page he was heading
  for. He pastes it into Safari, signs in with Google there, and lands on Maya's booking page.
  It is the existing "Copy your link" button with other words. Where the built-in browser
  refuses to copy, the address is written out to select by hand, as that button already does.
- G. **One sentence about the app's own menu,** in general words ("tap the ⋯ or share button
  on this screen and choose 'Open in browser'"). Each app calls that menu item something
  slightly different and renames it now and then, so the note does not quote any app exactly.
- H. **On the sign-in page the note speaks to the person who joined with Google:** "Sign in
  with your email below. If you joined with Google, open this page in Safari or Chrome: ..."
  and then the same two ways as on the sign-up page. It does not send her to "Forgot
  password?": that path comes back to the sign-in page without the page she was heading for,
  so the booking would be lost. The copied link carries it.
- I. **No button that tries to throw the fan out into Safari or Chrome.** On an iPhone there
  is no supported way to do that. On Android there is a special kind of link that opens Chrome,
  but some apps block it, and where it is blocked it is a button that does nothing: the very
  thing this plan removes. It is under "Not built now" as the first add-on.
- J. **Shown only where Google sign-in is switched on.** Without Google's keys there is no
  Google button today and no note after this plan.

## Every place the Google button appears

Searched in the whole code. It is one button (`GoogleButton` in
`src/components/auth-forms.tsx`), used twice:

- the sign-in form (`LoginForm`), on `/login`;
- the sign-up form (`SignUpForm`), on `/signup`.

Every "please sign in first" in the site (booking, "Call now", following, the account pages,
the admin pages) sends the person to one of these two pages, so both forms cover all of them.
There is no "connect Google" button in the account page, and a YouTube account is confirmed by
Connect reading the channel, not by a Google sign-in.

**The phone apps are not affected.** They have no Google sign-in: only email and password.
The few website pages the apps open (the legal texts, a report's
page, the face check) open in the phone's own browser sheet, which Google accepts and which
carries none of the marks above, so the Google button there stays and works.

## The build (one part, one pull request)

- `src/lib/in-app-browser.ts` (new, with tests): plain rules with nothing of the server in
  them. One function takes the browser's name and answers "ordinary browser", or "built-in
  browser" with the app's name when it is on the list. The note's sentences live here too.
- `src/app/login/page.tsx` and `src/app/signup/page.tsx`: read the name with
  `(await headers()).get("user-agent")` and hand the answer to the form. `headers` is
  asynchronous in this version of the framework (its document
  `01-app/03-api-reference/04-functions/headers.md`); both pages are already built per request.
- `src/components/auth-forms.tsx`: both forms show the note instead of `GoogleButton` when told
  so. "Try Google anyway" calls the same sign-in as the button.
- `src/components/copy-link.tsx`: the words on the button become a setting, and the address
  may be left out, in which case it is the address of the page at the moment of the press.
  "Copy your link" on the host's home page stays as it is.
- `docs/module-record.md`: one line.

## How it is checked

**Tests of the plain rules** (`src/lib/in-app-browser.test.ts`), with browser names in the
shape the apps send (two are the real ones from the project's tests, the rest are written from
the builder's knowledge):

- Built-in, with the right app named: Instagram on iPhone and on Android, Threads, Facebook on
  both, Messenger, TikTok on both, TikTok on iPhone with `Safari/` in its name, Snapchat,
  LinkedIn, Pinterest, X on iPhone.
- Built-in without a name: a bare built-in browser on iPhone and one on Android.
- Ordinary: Safari on iPhone and iPad, Chrome and Firefox on iPhone, Chrome and Samsung's
  browser on Android, Chrome, Safari, Firefox and Edge on a computer, and no name at all.
- The note's sentences with a name and without one.

**A check script, `scripts/google-in-app-check.ts`,** in the style of
`scripts/link-preview-check.ts`: it reads `/login` and `/signup` from the running app under
different browser names. It makes no people and writes nothing, so it needs no clean-up.

- As Safari: "Continue with Google" is there and the note is not.
- As Instagram on iPhone, as TikTok on Android and as a bare built-in browser: the note is
  there (naming Instagram, TikTok, "this app"), "Copy link" and "Try Google anyway" are there,
  and the "Continue with Google" button is not.
- In every case the email form is complete: its fields and its button.
- The page the fan was heading for (`?next=`) is still carried by the links in the form.
- With Google's keys not set: no button and no note under any name. (The script says which of
  the two cases the running app is in, and the builder runs it in both. Any made-up values
  for the two keys are enough to show the button; nothing is asked of Google.)

**A look.** The builder opens both pages in the hidden Chrome at a phone's width, named as
Instagram, presses "Copy link", and puts the two pictures into the pull request.

**The scripts that sign people up and in** (`journey-check`, `accounts-check`) are run as
well; they use the email form, which does not change.

## What cannot be checked on this computer

- Real Instagram, TikTok, Facebook and Snapchat on a real iPhone and a real Android phone:
  whether each still writes the mark the list expects, whether "Copy link" is allowed inside
  it, what its menu item is really called, and whether Google still refuses there.
- The apps' browser sheet on both phones: that it is taken for an ordinary browser (the report
  page asks for a sign-in there).
- A real try needs the site on a public address, the same temporary tunnel that plan 71's try
  waits for, with the founder's yes. Then: put the tunnel link in an Instagram bio or message
  and a TikTok bio, tap it on both phones, and go to "Create your account".

## For the lawyer

Nothing. No new information is collected, kept or sent anywhere. The browser's name comes with
every request already; it is looked at for that one page and not stored. No agreement or
policy text changes, so `docs/for-the-lawyer.md` gets no new section.

## Not built now

- **"Open in Chrome" on Android** (choice I). The first add-on, once the real try shows that
  the special link works inside Instagram and TikTok on a real Android phone.
- **Forcing Safari open on iPhone.** Only undocumented tricks exist; they break without notice.
- **Signing in with a link or a code sent by email, without a password.** It would work in
  every built-in browser and is the bigger answer, but it is a new way to sign in and needs
  its own plan.
- **A hint on the host's page itself,** before the fan reaches sign-in ("for the best
  experience open this in your browser").
- **Counting how often the note is shown.**
- **Sign-in at Instagram or TikTok for hosts** ("Connect your Instagram") from inside a
  built-in browser. Not looked at; hosts do this from their settings, not from a bio link.
- **Whether a video call works inside a built-in browser.** Noticed while writing this, not
  looked at: a fan who signs up inside Instagram may later open the call there too, and such
  browsers do not all hand out the camera and microphone. Worth its own look.

## Open questions for the founder

None that stop the build. Two to look at:

1. Choice E and D together: the Google button is replaced by the note, with "Try Google
   anyway" as a small link. The other way would be to keep the button and put a warning above
   it.
2. The last point under "Not built now": whether calls inside Instagram's browser should be
   looked at next.

## Astra's check of the plan (1 December 2026)

Two points, both true and both taken.

- *1. "Forgot password?" loses the booking.* True: after a new password is saved the person
  is sent to the sign-in page without the page she was heading for (`NewPasswordForm` in
  `src/components/auth-forms.tsx`). Taken: choice H no longer names "Forgot password?"; a
  person who joined with Google is told to open the page in Safari or Chrome, and the copied
  link carries the booking. Not taken, because nobody asked for it: teaching the
  forgotten-password path to carry the page.
- *2. The note was more certain than the check.* True: Google accepts the phone's own browser
  sheet inside an app, and the check only reads a name. Taken: the note says "Google sign-in
  may not work inside Instagram." (choice C). Also true: TikTok on an iPhone can carry
  `Safari/`. The plan already looked for the named apps as well as the general marks; it now
  says in words that the app's mark comes first (choice B), and that TikTok name is one of
  the tests. The example name in the test is written by the builder in the shape Astra's
  source describes; the builder could not open that page from this computer.

## Astra's check of the code (1 December 2026)

Two points, both true and both taken.

- *1. A fan inside WeChat was told "inside Messenger".* WeChat writes `MicroMessenger` into its
  name, and the mark `Messenger` matched it. Taken as Astra said: `Messenger` must begin a
  word, so WeChat falls to the general marks and reads "inside this app". Two WeChat names are
  tests now. WeChat is not added to the list by name: nobody asked for it.
- *2. The check script's line about "Forgot password?" proved too little.* It looked in the
  whole page for one phrase, so a link to the reset page inside the note would have passed.
  Taken: the script cuts the note out of the page and wants no "password" and no "forgot" in
  it, and it wants the sign-in form to keep its own "Forgot password?" link.

## What the stand-in review found, and what was taken (1 December 2026)

CodeRabbit declined pull request 196, so a fresh Fable review read the diff in its place. It
found nothing that stops the merge, and one small point.

- *1. Messenger on an Android phone can write its mark in capital letters (`FB_IAB/MESSENGER`)
  and was then named "Facebook".* Taken: it is one more mark in the Messenger rule and one more
  name in the tests. Only the app's name in the note was wrong; the note itself showed. The
  mark is from the reviewer's and the builder's memory, not from a real phone, like the rest
  of the list.
