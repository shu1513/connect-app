# Plan 206: "My social media accounts" is on My account, for everyone

1 January 2027. Asked for by the founder, looking at a customer's Account page and at the Hosting page's row
"My social media accounts".

## What the founder asked for

Three messages, the same day:

1. Looking at the three "Connect my ..." buttons on the Hosting page and the long texts under them: "do you see
   how long and unnecessary these descriptions are? maybe just keep the instagram Creator instruction paragraph?"
   Then: "I think that we can do only Instagram's. how about 'Instagram requires a Creator or Business account.
   You can switch for free in about a minute: In Instagram's settings, choose "Account type and tools", then
   "Switch to professional account", then "Creator". You keep your followers, posts and name.'"
2. Looking at a customer's Account page: "I don't think that we should have the 'Show my Youtube videos' switch
   and its descriptions. we already have the youtube switch in 'My social media account' should probably be in
   the my account section instead of hosting section because customers can also link their social medias. In
   that case, we won't need this extra switch".
3. Shown three real pictures of what the Hosting page could keep in the row's place (A: the row as it was, B: one
   plain line leading to My account, C: nothing), he answered: "C".

## What is built

1. **One part, "My social media accounts", on the Account page, for everyone** (`src/components/accounts-part.tsx`,
   the section `id="social"`, right under "My details"). In it: the "Connect my ..." buttons, every linked account
   with "Unlink", and beside a YouTube channel the one switch "Show my YouTube videos" (plan 205). A host has two
   things more, which are about her page: what is not ordinary about an account there ("Confirmed. Shown on your
   page once the channel has a public video."), and "Use as my heading".
2. **The Hosting page has nothing about accounts any more** (his "C"): no row, no line, no link. An older link to
   `/host?at=social#social` is sent on to the part on the Account page.
3. **The photo's choices lose their accounts.** Someone who does not host had the "Connect my ..." buttons, the
   list with "Unlink" and the switch inside the photo's fold-out; those are gone from there. The photo's own
   buttons ("Use my YouTube photo", upload, "Remove") stay.
4. **Every step lands back in the part**, with its sentence at the part's top: connecting (all three networks'
   return addresses), "Unlink", "Use as my heading", the switch. One exception, as before: unlinking the account
   the photo came from lands at the photo, open, where another is chosen.
5. **Under the buttons, one text only**, under Instagram, in the founder's wording (see "The builder's choices").
   Nothing under TikTok and nothing under YouTube. The long Meta paragraph is gone.
6. **Phone apps, the same move.** The Account screen has a button "My social media accounts" for everyone. A host
   is led to her accounts screen (as before, with "Use as my heading"); someone who does not host to a new screen
   (`mobile/src/app/accounts.tsx`) with their accounts, "Unlink" and the switch. The Hosting screen has no
   accounts row; the photo screen has no accounts list. Connecting stays on the website (plan 137).

7. **The part's name is "My socials"**, and a host has one line under it: "Link my socials so followers can find
   me by my handles." The founder, the same day, while this was being built: "instead of 'My social media
   accounts', can we rename it to 'My linked social' something like that?" and "for hosts, should we have a one
   sentence description saying 'followers find me by my linked socials handles'?", then his wording: "link my
   socials so followers can find me by (or should it be with) my handles." The line is true: search finds a host
   by a linked account's name (`src/lib/profiles/search.ts`). Someone who does not host is not shown it. In the
   apps it stands on a host's accounts screen.

8. **A "Connect" button stands only for a network that is not linked yet.** Asked whether the part should be a
   folding row, the builder advised against it and showed three real pictures: A (as built), B ("Connect" only
   for what is not linked), C (a folding row). The founder: "B, hide linked ones". A host who has linked all
   three sees no button and no Instagram text, only her accounts. (Someone who does not host already had this.)

## The builder's choices (not the founder's words)

- **Where the button stays beside a linked account:** an account our people confirmed by hand (it "does not count
  toward your page going live" until she signs in), and an account with no number of its own yet (the screen
  tells her to press "Connect my YouTube" once more). Both need the sign-in, so its button stays.
- **Replacing an account with another on the same network** is now "Unlink", then "Connect". Before, she pressed
  "Connect" again. One gap, told to the founder: an approved host's ONLY account cannot be unlinked ("Your page
  needs one confirmed Instagram, TikTok or YouTube account. Connect another one first, or write to us."), so to
  replace it with another account on the same network she first links a second network, or writes to us.

- **"My socials", not "My linked socials".** The part also shows the "Connect" buttons to someone who has linked
  nothing, where "linked" reads wrong. He was told so and shown a picture; "by", not "with", and a capital "L".

- **A small "in" after the colon.** He wrote "... in about a minute: In Instagram's settings, ...". It is built
  with "in", as one sentence. He was told, and did not answer that one point.
- **The sign-up steps are unchanged.** "Connect and verify my accounts" on `/start` still links an account on the
  way, and the guided way in the apps still ends on her accounts screen.
- **Who may connect what is as it was.** A host: every network whose sign-in is set up. Someone who does not
  host: a network that can give a photo, and that they have not connected yet (plan 129, rule 7). With nothing
  to connect and nothing connected, such a person has no part at all.
- **One "Unlink" for everyone.** The customer's own step (`removeConnected`) is removed; they press the host's.
  A customer is now told "YouTube unlinked." where before nothing was said (the line was just gone).
- **The sentence "Hosts you ask for a call see your photo and your connected accounts ..."** stays in the photo's
  fold-out, and names the accounts once one is connected. Before, it named them as soon as a "Connect" button
  stood there too (plan 132: "said before connecting"). The buttons are no longer there, so before connecting it
  is the plain photo sentence. Nothing under the new part says who sees a connected account: the founder wants no
  explaining text; the Privacy Policy says it (section 4.1). Lawyer file, section 159.
- **In the apps, her intro video keeps a row on the Hosting screen** ("My intro video"), as the website has. It
  was a box at the foot of her accounts screen, which is no longer reached from Hosting. The row opens that
  screen showing only the intro video. The sentence for a video that cannot be played now ends 'under "Hosting",
  "My intro video"'.
- **Sentences that named the place** now say "My account": "You can switch that off in My account, under the
  account." (after linking), and the apps' "You connect an account on Creator Blvd's website, under "My
  account"."
- **The photo screen of a locked photo** is no longer opened from the apps' Account screen: the only thing left
  to do there was unlinking, which has its own screen now.

## After Astra's read (commit e057135af)

Taken:

- **Someone who does not host, whose photo was removed and locked, is offered nothing to connect**, as before the
  move (their account is for their photo and its name).
- **A sentence a step left is still said** when the part would otherwise not be drawn for such a person (the last
  account was just unlinked and nothing can be connected, or a sign-in could not start).
- **Host-only sentences are no longer said to someone who does not host:** "People can no longer find you by
  your YouTube handle." in the box before unlinking, and "Your page now shows this letter instead of your photo."
- **An old link `/host?at=social`** leads to the part for someone with no host profile too (it was sent to the
  sign-up steps first).
- **The email after our people take an account off a host's profile** said "you can confirm it again on your
  Hosting page:" with a link to `/host`. It now says "on your Account page:" and links to `/account#social`.
  (An existing email, corrected; none added.)

After the second read (commit 4b9a8e9e2), taken: the box before unlinking never opens on nothing (where only
the account goes, it names the account, as the apps do), and a host is told "People can no longer find you by
your YouTube handle." only while that account is shown on her page. Not taken: a signed-out person with an old
link `/host?at=social`, and a host whose country move finishes in that same request, lose the way to the part.

Not taken:

- **A paused person who does not host cannot switch the videos off in the phone app** (the server sends a paused
  person no accounts there). It was so before this plan, when the list was on the photo screen; on the website a
  paused person can. Left for a change of its own.
- **An installed app from before this plan**, with a locked photo, no longer finds its way to "Unlink". Nobody
  real has one installed.

## Not built, and why

- **The other languages.** The changed sentences are English only; the 24 translations keep the older wording
  until the founder says "translate" (plan 171).
- **Linked accounts first** (offered to the founder earlier the same day): not answered, so not built. The
  buttons still stand above the linked accounts. (Its other half, "Connect" only for networks not yet linked, is
  point 8.)
- **A shorter sentence after linking**: not asked for.
- **The words of the removed Hosting row in the apps** ("None yet.", "My accounts", "How to connect an account")
  stay in the word files, unused, with their translations.

## Checks

See the entry in `docs/module-record.md`.
