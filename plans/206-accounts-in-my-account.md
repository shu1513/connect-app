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

## The builder's choices (not the founder's words)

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

## Not built, and why

- **The other languages.** The changed sentences are English only; the 24 translations keep the older wording
  until the founder says "translate" (plan 171).
- **Linked accounts first, and "Connect" only for networks not yet linked** (offered to the founder earlier the
  same day): not answered, so not built. A host still sees all three buttons above her linked accounts.
- **A shorter sentence after linking**: not asked for.
- **The words of the removed Hosting row in the apps** ("None yet.", "My accounts", "How to connect an account")
  stay in the word files, unused, with their translations.

## Checks

See the entry in `docs/module-record.md`.
