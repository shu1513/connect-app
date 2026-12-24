# Edge cases: content, other platforms and people's data

Written on 23 and 24 December 2026 by the edge-case hunter for this area, after the new versions
were written. **Nothing here was written or checked by a licensed lawyer.** No document was
changed: every clause below is a proposal for the lead's writers.

Short names: ToS (Terms of Service 2026-12-23), HA (Host Agreement 2026-12-23), PP (Privacy
Policy 2026-12-25), CR (Community Rules 2026-12-23), CP (Copyright and Content Complaints Policy
2026-12-23), PT (Payment Terms 2026-12-23).

**How many.** 66 cases tested. 31 need a clause (E1 to E31, ordered by how much money or blame
is at stake). 35 are covered already (the list at the end).

**Where several cases add to the same place.** ToS 14 gets sentences from E16, E19 and E28; ToS
10.5 from E6 and E31; ToS 16.2 from E2 (E21 uses the same new bullet); ToS 8.2 from E1, E21 and
E22; PP 9.2 from E11 and E12; PP 4.4 from E25 and E26. Each is written so that the pieces can
stand one after the other.

**New blanks.** None. The security address in E22 uses [SUPPORT EMAIL] with a word in the
subject line.

---

## The cases that need a clause

### E1. A visitor with no account has agreed to nothing

**What can happen.** A tester for a law firm in California opens Maya's page without signing
in. Her introduction video loads YouTube's player at once, before any press (PP 4.5). The firm
files a group claim under California's wiretap law, which sets a fixed sum for each person. Our
arbitration section and our "no group claims" rule do not reach him: he never pressed a button
that accepts the Terms. The same gap helps a company that copies every host page with a
program while signed out, to sell the list or to train a model.

**Covered today?** Weakly. ToS 1.2 says the Terms "cover your use of the Connect website", but
1.4 says a person accepts them "when you create your account". Nothing says a visitor accepts
anything. In Meta v. Bright Data (January 2024) a federal court read Meta's terms as binding
account holders only, so copying public pages while signed out broke no contract. Checked in
the app: every page's foot links "Terms", "Payment terms" and "Privacy"
(`src/components/site-page.tsx`); no page shows a sentence such as "by using this site you
agree".

**The clause.**

ToS, add after 1.4:

> 1.4a **If you use the website without an account.** You can look at the front page, at hosts'
> pages and at these documents without an account. These Terms apply to that use too. By
> opening or using any page of the Service you agree to sections 4, 8.2, 9.6, 11, 13, 16 to 22
> and 25, and you are told of the Privacy Policy, whose section 4.5 says what a host's page
> loads from another company. If you do not agree, do not use the Service. A link to these
> Terms stands at the foot of every page.

ToS 8.2, replace "- copy, scrape or collect information from the Service by automated means, or
use the Service" with:

> - copy, scrape or collect information from the Service by automated means, signed in or not,
>   or use the Service

**Risk that stays.** Large. United States courts hold a visitor to terms only when the notice
was in plain view and the visitor did something that shows agreement; a link at the foot of a
page has often failed (g8, C1). So 1.4a helps against a company that copies pages (it knows
the terms) more than against a wiretap claim. What would really close it is in the app, not in
words: the introduction video loading nothing from YouTube until a press (the review's README
lists this for the United Kingdom and Europe only; this case is a reason to do it everywhere),
or one line in view on a host's page for a person who is not signed in. In the United Kingdom
and Europe a consumer cannot be bound this way, and consent to YouTube's cookies cannot be
given this way.

### E2. A break-in: a reused password, a lost phone, a leak at ours or at a company we use

**What can happen.** Sam uses the same password as on a shop that leaked. A stranger signs in
as Sam, reads which hosts he talks to and what he wrote to them, and books calls on his saved
card. Or Maya loses her phone with the app signed in (a sign-in lasts 30 days and renews:
`src/lib/auth.ts`). Or the company that stores our data, sends our email or carries the video
has a leak. Each can end in a claim for negligence, under a state's breach law, or as a group.

**Covered today?** Weakly. ToS 3.2 makes a person answer for their account "unless it was done
because of our own failure to keep the Service reasonably secure"; 16.2 promises no security;
17 caps what we owe; PP 8 says no system is perfectly secure. Missing: what the person must do
(an own password, a locked phone, a safe mailbox, telling us at once); that what is done
before they tell us counts as theirs; what we may do (sign out, pause, hold); that we have no
duty to notice; a leak at a company we use; and information that a fault shows to the wrong
person.

**The clause.**

ToS 3.2, replace "3.2 **Keep your sign-in safe.** Do not share your password or your sign-in.
You are responsible for what is done through your account, unless it was done because of our
own failure to keep the Service reasonably secure. Tell us at once at [SUPPORT EMAIL] if you
think someone else has used your account." with:

> 3.2 **Keep your sign-in safe.** Do not share your password or your sign-in. Use a password
> that you use nowhere else. Keep safe the email account, and the Google or Facebook account,
> that you sign in with: whoever can read your email can set a new password here. Keep your
> phone and your computer locked, and sign out on a device that other people use. You are
> responsible for what is done through your account, unless it was done because of our own
> failure to keep the Service reasonably secure. Tell us at once at [SUPPORT EMAIL] if you
> think someone else has used your account, or if a device that is signed in is lost.
>
> 3.2a **If someone else gets into your account.** Until you have told us, we may treat
> everything done through your account as done by you: requests, bookings, payments, messages,
> changes to your page, and collecting earnings. We have no duty to notice that it was not you.
> When you tell us, or when we suspect it ourselves, we may sign the account out everywhere,
> ask for a new password, pause the account, cancel calls that have not started and hold money
> that is on its way, for as long as we think necessary, and we may ask you to show that the
> account is yours before we open it again. We do not pay for what another person did or saw
> in your account because of a password used elsewhere, a lost or shared device, a sign-in you
> gave away, a message that tricked you, or a break-in at your email, Google or Facebook
> account. Your rights against your bank or card company for a payment you did not make stay
> as they are, and so does section 17.3.

ToS 13.3, add at the end:

> The same holds for a break-in at such a company, and for a leak or a loss of information
> there, that we could not reasonably have prevented.

ToS 16.2, replace "- **THAT THE SERVICE WILL BE UNINTERRUPTED, SECURE OR FREE OF ERRORS, OR
THAT A VIDEO CONNECTION WILL WORK;**" with:

> - **THAT THE SERVICE WILL BE UNINTERRUPTED, SECURE OR FREE OF ERRORS, THAT A VIDEO CONNECTION
>   WILL WORK, THAT THE SERVICE, ITS EMAILS AND THE LINKS AND VIDEOS ON IT ARE FREE OF VIRUSES
>   AND OTHER HARMFUL PROGRAMS, THAT NOBODY WILL EVER GET INTO THE SERVICE OR INTO YOUR ACCOUNT
>   WITHOUT PERMISSION, OR THAT WHAT YOU PUT ON THE SERVICE WILL NEVER BE LOST OR BE SEEN BY
>   SOMEONE IT WAS NOT MEANT FOR;**

PP 8, add at the end:

> You have a part in this too: a password you use nowhere else, a locked phone and a safe email
> account (the Terms of Service, section 3.2). If we have to tell you of a breach, we may do it
> by email to the address of your account or by a notice on the Service. Telling you is not an
> admission that we did anything wrong.

**Risk that stays.** No wording limits a sum that a law gives a person for a breach
(California gives a set sum for each person and each incident and voids any waiver: Civil Code
sections 1798.150 and 1798.192, not checked, the pages refused the fetch), a regulator's fine,
or the duty to tell people. What keeps such a case small is the arbitration section and its
"one person at a time" rule (ToS 20), which E1 shows do not reach visitors. In the United
Kingdom and Europe the sentence "We do not pay for" gives way to ToS 22.2.

### E3. Sensitive things a customer chooses to write

**What can happen.** Sam, in Seattle, writes in the note with his request: "I was diagnosed
with depression last month and want to talk about it." We store the note, show it to the host,
and keep showing it on her page about him for as long as the two can see each other (PP 4.1).
Washington's health-data law counts any personal information that "identifies the consumer's
past, present, or future physical or mental health status" as consumer health data, counts
"retain" and "receive" as collecting, has no size limit, and lets people sue (RCW 19.373.010,
read today). European law asks for a person's explicit consent for the same kind of words.

**Covered today?** No. PP 2.4 lists what we do not ask for; PP 10 names as sensitive only "the
identity-check result, account sign-ins, and the contents of messages", and its Washington
paragraph speaks only of face measurements. CR opens with "Talking about relationships,
feelings or health is fine", which is true of a call (nothing is kept) but a note and a
message are kept. HA 15.3 tells the host what not to write; nothing tells the customer.

**The clause.**

ToS, add after 10.4:

> 10.4a **Private things you choose to write.** We do not ask you for anything about your
> health, your beliefs, your sex life, your money or the like, and you never have to write any
> of it. A call is not kept; what you write is. If you put something of this kind into a note
> with a request, into a message or onto your page, you do so by your own choice and for that
> host or customer to read: you ask us to store it and to show it to them as we do with
> everything else you write (the Privacy Policy, sections 4.1 and 7), and you agree to that. Do
> not write such things about another person.

PP 2.4, add at the end:

> We do not ask for information about your health, your beliefs, your sex life or the like. If
> you write such a thing yourself, in a note with a request, in a message or on your page, we
> store it and show it to the person you wrote it for, like your other words, because you
> asked us to by writing it there. We use it for nothing else, and you can ask us to delete it
> (section 9).

PP 10, the paragraph "**Washington and Nevada.**", add at the end:

> Words about your health that you choose to write to a host (section 2.4) may count as such
> data too. We collect them only to pass on what you wrote to the person you wrote it to. We
> share them with nobody but that person and the companies in section 4.3 that store and carry
> them for us, and we never sell them. You can take your consent back and have them deleted:
> [PRIVACY EMAIL].

**Risk that stays.** Washington asks for a separate health-data privacy policy with its own
link on the home page (g7b, the point on Washington's link). If a lawyer finds that a
customer's own words count, the three sentences above must go into that policy as well. In
Europe, "consent by writing it" is arguable and not certain. The words "Talking about ...
health is fine" in CR invite such notes; a lawyer may want them to say "on a call".

### E4. Our advertising with a host's name and face, the card we draw, and what stays after she leaves

**What can happen.** We run an advertisement on Instagram: Maya's photo and "Talk to Maya
one-to-one". Maya lives in New York and says she never agreed in writing to be used in
advertising. Or she closes her page, and the advertisement, the card that chat apps kept and
the emails in her customers' mailboxes still show her.

**Covered today?** Weakly. HA 13.2: "We may mention your display name, handle and photo when we
tell people about Connect (for example on our front page or in a list of hosts) while your
page is open." "Mention" and the two examples do not clearly reach a paid advertisement on
another network. New York requires "written consent first obtained" for a name or picture used
"for advertising purposes" (Civil Rights Law section 51, read today). ToS 10.3 allows copies
"in the sizes and formats the Service needs", but the app draws a new picture from her photo,
her name, her price and our name for link previews (`src/app/h/[handle]/preview`, plan 71).
Patreon and Cameo take a far wider licence, for good, over a creator's name and likeness.

**The clause.**

HA 13.2, replace the whole paragraph "13.2 **Promotion.** We may mention ... and we will
stop." with:

> 13.2 **Promotion.** While your page is open, you give us your written consent to use your
> display name, your handle, your photo, your description, your prices, your star average and
> the names of your connected accounts to make your page and Connect known: on the Service, in
> our emails and notifications, in the app stores, and in advertisements and posts on other
> websites, apps and social networks. We may crop and resize your photo and set it beside your
> name, your price and our own name, for example in the card that is drawn when your link is
> shared. We pay nothing for this and need not ask you before each use. We do not say that you
> recommend Connect, and we do not use your videos or your voice in an advertisement, unless
> you agree to that separately. Tell us at [SUPPORT EMAIL] if you do not want to appear in
> advertisements outside the Service, and we will stop making new ones with you. An
> advertisement that is already running or printed, and a copy that someone else has kept, may
> stay for a time after you tell us or after your page is closed. As far as the law allows,
> you will not object to a use this section permits because your photo was cropped or your
> name was not given beside it.

ToS 10.3, add after "and except for copies in backups, which are overwritten in the ordinary
way.":

> Emails that were already sent to other people, and entries in their own calendars, still
> show your name after that; we cannot take those back.

**Risk that stays.** Whether a ticked box counts as "written consent" in New York is accepted
in practice but was not checked in a court decision. California Civil Code section 3344: not
checked. The Privacy Policy says "We use no advertising tools": an advertisement that only
shows a host is consistent with it, but an advertisement aimed with a list of users' email
addresses would not be, and the policy would have to change first.

### E5. The complaints policy promises an answer to people who never agreed to our limits

**What can happen.** Dana has no account. She writes that a host's page uses her picture. CP 5
says: "We confirm that we received your notice, look at it without delay, and tell you what we
decided and why." The email is missed for three weeks. Dana's lawyer says we broke our own
promise. Courts in the United States have let people sue a platform for breaking a specific
promise to act, where the platform would otherwise be protected (Barnes v. Yahoo and Calise v.
Meta, in the review of 3 December). Dana accepted no Terms, so no cap and no arbitration.

**Covered today?** Weakly. CP 8 says the page is no promise "that any content will be found,
removed or kept off Connect", but the sentence in CP 5 promises three other things: a
confirmation, speed and a reasoned answer. Only European law asks for those, and CP 6 is the
place for them.

**The clause.**

CP 5, replace the last paragraph "Please say exactly where the content is (the address of the
page or post), why you believe it is illegal or breaks our rules, and who you are. We confirm
that we received your notice, look at it without delay, and tell you what we decided and why."
with:

> Please say exactly where the content is (the address of the page or post), why you believe
> it is illegal or breaks our rules, and who you are. Write in English. A person at Connect
> reads what reaches these addresses. We decide what, if anything, to do, and we may act on a
> complaint without deciding who is right.

CP 6, replace "We tell you our decision and how you can challenge it." with:

> We confirm that we received it, decide without undue delay, and tell you our decision and
> how you can challenge it.

CP 8, add at the end:

> Sending us a notice or a complaint, and our answering it, makes no contract between you and
> us. It is not a promise to act in any particular way or by any particular time, except where
> this page names a time that the law itself sets (sections 3, 5 and 6). As far as the law
> allows, we are not liable to the person who complained, or to the person who posted, for
> removing or not removing content in good faith.

**Risk that stays.** The 48 hours for an intimate picture (CP 5) and the European steps (CP 6)
are set by law and must stay as promises.

### E6. Content taken down on a complaint that was wrong, or made to hurt a rival

**What can happen.** A rival of Maya's sends us a made-up complaint that her photo is his. We
take the photo off, her page looks empty for a week, and she loses bookings. Or a court abroad
orders a host to remove a sentence, and the winner sends the order to us.

**Covered today?** Weakly. ToS 10.5: "We may remove or hide any content that we believe breaks
these Terms or the law." A complaint we have not judged is not a belief. HA 17.6 limits what a
host is owed for a wrong decision; nothing says the same to a customer, and nothing says that
we may act without deciding who is right, or that the claim for a false complaint lies against
the person who made it. For copyright the law already protects a good-faith removal
"regardless of whether the material or activity is ultimately determined to be infringing" and
makes a person who "knowingly materially misrepresents" pay (17 U.S.C. 512(g)(1) and (f), read
today). For every other kind of complaint only the contract protects us. CP does not say
whether a complainant's name is passed on outside copyright.

**The clause.**

ToS 10.5, add at the end:

> **Complaints about your content.** When someone complains about your content (the Copyright
> Policy), or a court or an authority orders something about it, whether or not the order is
> addressed to us, we may remove or hide it without first deciding who is right and without
> asking you, and we need not put it back. If the complaint was wrong, your claim is against
> the person who made it. If we were wrong to remove something, putting it back is all we owe
> you, as far as the law allows; sections 16 and 17 apply.

CP 5, add as a new paragraph after the one replaced in E5:

> We may tell the person who posted the content what the complaint says, and who made it where
> that is needed to answer it or the law requires it. Say so if you have a reason to stay
> unnamed, and we take it into account. A complaint you know to be untrue, or one made to harm
> someone, can make you liable to that person and to us.

**Risk that stays.** A person in the United Kingdom keeps a claim for breach of contract (ToS
22.11). A rival with no account is bound by nothing we write; the host's claim against him is
the law's, not ours.

### E7. A handle or a name that is a brand, a famous person or someone else's; a handle taken again after its host left

**What can happen.** A fan account signs in at Instagram and opens a page under the handle
"taylorswift" with her name as display name. Or two people, a creator and her former manager,
each say the same YouTube channel and the same handle are theirs. Or Maya deletes her account:
the app replaces her handle with a made-up one (`src/lib/profiles/wiping.ts`), "maya" becomes
free, a stranger takes it, and every old link, chat card and search result now leads fans to
the stranger.

**Covered today?** Weakly. HA 13.3 has the host promise that "your name and page do not
suggest that you are someone you are not", ToS 9.3 lets us "take a confirmed social account
off a page", and CP 5 takes trademark complaints. Nothing says that a handle is not property,
that we may refuse, change or take one back, who decides between two claimants, or what
happens to a handle after a page closes. The form tells a host "only support can change it
later" (`src/lib/profiles/hosting-words.ts`). The list of handles nobody can take holds our
own words and the networks' names only (`src/lib/profiles/handles.ts`). Discord's terms keep
the right to delete, change or reclaim a username and forbid selling one.

**The clause.**

HA, add after 13.3:

> 13.3a **Your handle and your display name.** Your handle is the address of your page on
> Connect. We lend it to you for as long as your page is open. It is not your property, and you
> may not sell it, rent it out or pass it to someone else. You choose it and your display name
> yourself, and nobody at Connect checks them first. Do not choose one that is, or is easily
> taken for, another person's name, a company's name or a trademark, unless it is your own, and
> do not take a handle to keep it from someone or to sell it. We may refuse, change or take
> back a handle or a display name at any time, with or without a complaint: for example where
> it misleads, where someone shows us a better right to it, where a page has not been used for
> a long time, or where the law or a network asks it. Where two people claim the same name,
> handle or social account, we may decide between them as we think right, and we may go by who
> can sign in at the network that day; we owe the other nothing. When your page is closed your
> handle becomes free, and someone else may take it later: links, cards and search results
> that others made with it may then lead to that person's page, or nowhere. We are not
> responsible for that, or for what a changed or lost handle costs you.

ToS 4.5, add after the sentence that ends "or that the account will always belong to them.":

> A host chooses their own handle and display name, and nobody at Connect checks them. A
> handle that one host gave up can later be taken by another, so an old link may lead to a
> different person.

**Risk that stays.** A famous person's claim that her name or face was used to sell is, in
some United States courts, outside the protection a platform has for what its users post (not
checked). The contract gives us the right to act fast and the host's duty to pay our costs (HA
18.2), not immunity. The app could keep a deleted handle out of use for a time; that is a
feature, not built and not asked for.

### E8. A user dies, or can no longer act for himself

**What can happen.** Sam dies. His membership with Maya goes on charging his card each month
until someone notices. His widow writes to us for his messages and for the months paid after
his death. Or Maya dies with earnings waiting, and her brother asks us to send them to him.

**Covered today?** No. ToS 25.4 says an account cannot be passed on, and HA 7.7 sends a silent
host's earnings to her own payout account after 90 days (which works for a death too, without
anyone deciding). Nothing says who may ask what, what papers we may want, that charges before
we were told stand, or that we hand over no contents. State laws on a dead person's online
accounts let the person a court named ask for some records; Delaware's, read today, lets
contents be given only where the federal law on stored messages allows it, voids some limits
in terms of service, and protects a company "acting in good faith" (12 Del. C. sections 5004
to 5006).

**The clause.**

ToS, add after 24.1:

> 24.1a **If a person dies or can no longer act.** An account is for one person and cannot be
> inherited or passed on (section 25.4). When we are shown, by papers we consider enough (for
> example a death certificate and a court's paper naming the person who acts for the estate),
> that the holder of an account has died or can no longer act for themselves, we may close the
> account, cancel calls that have not started at no charge, and end memberships and monthly
> contributions from the day we were told. Payments made before that day stand, unless the
> Payment Terms give them back. Money a host had earned is sent to the host's payout account as
> the Host Agreement says (its section 7.7), and is otherwise dealt with as the law on estates
> and on unclaimed property requires; we may wait for a court's order before paying anyone
> else. We give nobody the password, and we hand over no messages, notes or other contents of
> the account unless the law requires us to. We may give the person who acts for the estate a
> list of the account's payments. We may refuse a request we cannot check, and we are not
> liable for acting in good faith on papers that looked genuine.

**Risk that stays.** A state's law may give the estate more than this clause does, and then
that law decides. The laws of the other states were not checked. Months charged to a dead
member's card can be taken back by his bank as a dispute whatever we write.

### E9. A person loses the way they sign in

**What can happen.** Lena signed up with Facebook. Meta closes her Facebook account, or Meta
ends "Continue with Facebook" for Connect. She has a booked call tomorrow and a membership
that renews next week. Or a stranger writes to support: "I am Maya, I lost my email, please
change the address", and, once in, collects Maya's customers and her page.

**Covered today?** Weakly. ToS 3.3 says the other company's terms apply; HA 2.1a covers a
network cutting off the sign-in for connecting an account; PP 9.2 says an email address is
changed by writing "from the address we have". Nothing covers a person who has neither, our
right to refuse, or what goes on meanwhile. Checked: "Forgot password?" sets a password by a
link to the account's email address, also for a person who joined with Facebook (PP 2.1).

**The clause.**

ToS, add after 3.3:

> 3.3a **If you lose the way you sign in.** Signing in with Google or Facebook works only while
> that company offers it to us and while you have your account there. Either can end without
> our doing. You can then set a password with "Forgot password?", which sends a link to the
> email address of your Connect account. If you can no longer read mail at that address either,
> write to [SUPPORT EMAIL]. We may ask you to show that the account is yours in a way we
> choose, for example the identity check. We may refuse if we are not satisfied, and the
> account then stays closed to you. We are not liable for refusing, or for letting in a person
> who showed us what we asked for. While you cannot sign in, your booked calls, your
> memberships and what is charged for them go on as before; write to us if you want them
> stopped.

**Risk that stays.** None that wording can add to. A customer in the United Kingdom or Europe
who is charged while locked out by our own fault keeps the law's remedies (ToS 22).

### E10. A person closes his account, then publishes what he took

**What can happen.** Tom records a call in secret, or copies a host's messages and her list of
open times, closes his account the same day, and posts it all. He says the Terms ended with
his account.

**Covered today?** Weakly. ToS 24.3 lists what stays in force: "Sections 1.6, 5.2, 7a.3 to
7a.6, 9.1, 9.3a, 10.3 (as far as it says), 11, 12, 13a, 14, 16 to 22 and 25". The ban on
recording and on keeping a picture (7.2), the bans on copying and on training software (8.2),
his promises about his content (10.4) and section 13 are not on it. HA 17.8 leaves out 4.8 (no
recording by a host). In Meta v. Bright Data the court also refused to read an open-ended
"stays in force" clause as a promise for life, so the list should be exact and say for how
long.

**The clause.**

ToS 24.3, replace "Sections 1.6, 5.2, 7a.3 to 7a.6, 9.1, 9.3a, 10.3 (as far as it says), 11,
12, 13a, 14, 16 to 22 and 25 stay in force." with:

> Sections 1.6, 5.2, 7.2, 7a.3 to 7a.6, 8.2, 9.1, 9.3a, 10.3 (as far as it says), 10.4, 10.5,
> 11, 12, 13, 13a, 14, 15.1, 16 to 22 and 25 stay in force, and so do rules 6 and 7 of the
> Community Rules. The bans in sections 7.2 and 8.2 and in those two rules go on for as long
> as you hold anything you took from a call or from the Service.

(If E1, E2 and E8 are taken, add 1.4a, 3.2a and 24.1a to the list.)

HA 17.8, replace "Sections 2.5, 5.2, 7.4, 7.7, 8, 9, 13 (as far as it says), 15, 16, 18 and 19"
with:

> Sections 2.5, 4.8, 5.2, 7.4, 7.7, 8, 9, 13 (as far as it says), 15, 16, 18 and 19

### E11. A request about an account from someone who is not its owner

**What can happen.** Sam's wife writes: "Does my husband have an account, and which hosts does
he call?" A mother asks for her adult daughter's earnings history. A lawyer's letter demands
"all data" of a client without a signed permission. An answer of any kind, even "he has no
account with that host", gives away something private.

**Covered today?** Weakly. PP 9.2 says to write "from the email address of your account" and
"We may ask you to show that you are the account's owner"; PP 10 allows an "authorised agent
... with your written permission". Nothing says that everyone else gets no answer at all.

**The clause.**

PP 9.2, add after "We may ask you to show that you are the account's owner.":

> **A request from someone else.** We act on a request about an account only when it comes
> from the account's own email address, or from a person who shows us that the law lets them
> act for the account's holder: an agent with the holder's signed permission, a guardian, or
> the person a court has named to act for someone who has died. A husband, a wife, a partner,
> a parent of an adult, an employer or a manager has no such right by that fact alone, and we
> tell them nothing, not even whether an account exists. A lawyer's letter is treated the same
> way. We may ask for papers and check them with the holder.

### E12. A request to see, correct or delete that we cannot fully meet

**What can happen.** Maya, paused after reports, asks for "everything you hold about me,
including who reported me and what they wrote". Sam asks us to delete his identity pictures
(they are at Stripe), to remove his name from a host's calendar at Google, and to change a
host's note that calls him "rude". Each expects a yes because PP 9.2 lists the rights without
their limits.

**Covered today?** Weakly. PP 9.2 says "delete what we hold, where we have no reason in law to
keep it"; PP 6 says of notes "we may leave out what is about another person"; ToS 9.4 says we
do not tell who reported. The limits are scattered and several are missing: other people's
copies, companies that hold things in their own right, opinions, and requests made again and
again.

**The clause.**

PP 9.2, add before "**To close your account and have your information deleted,**":

> **What we cannot do, or need not do.**
>
> - We keep what section 7 says we keep (for example records of payments, reports, what you
>   agreed to, and records held for an open case), and copies in backups until they are
>   overwritten.
> - We cannot reach what other people already have: an email we sent them, an entry in their
>   own calendar, a copy or a picture of their screen they made, a card another app kept.
> - We cannot delete or change what another company holds in its own right: Stripe (your card,
>   the pictures of your identity check, a payout account), Google, Meta and TikTok, a mail or
>   calendar company, a search engine or an AI service. Ask that company; sections 2.3, 4.3
>   and 4.4 say who they are.
> - A copy we give you leaves out what would tell you about another person: who reported you,
>   what a person wrote in a report or a refund request beyond what you were already shown,
>   and the rating one particular person gave.
> - We correct facts. A rating, a report and a host's note are another person's view: we can
>   add that you disagree, and we need not change them.
> - We may refuse a request that only repeats an earlier one or is plainly unfounded, and tell
>   you so.

**Risk that stays.** European and United Kingdom law weigh the other person's interest case by
case; "leaves out" is the usual result, not a certain one. The app has no tool for staff to
give a customer a copy of a host's notes (the README lists it as not built).

### E13. Information about a person who never signed up

**What can happen.** Maya's photo shows her sister. Sam's request note says "my wife Anna is
ill". A report picture shows a flatmate in the background. Someone types Dana's email address
at sign-up, or joins with a Facebook account whose address now belongs to Dana, and Dana gets
our emails about a stranger's calls. Each of these people has rights and none has read
anything of ours.

**Covered today?** Weakly. ToS 1.4 tells the owner of a wrongly used address to write to us;
CP 5 takes complaints about content from people without an account. The Privacy Policy speaks
only to "you" as a user: it does not say that we may hold something about a person with no
account, or how such a person asks.

**The clause.**

PP, add after section 9.2 (before 9.3):

> ### 9.2a If you have no account
>
> We may hold something about a person who never signed up: a face in a photo, in a diary
> picture or in a still picture sent with a report; a name or a detail that someone wrote in a
> note, a message, a request, a report or a post; and an email address that someone typed as
> their own. We did not ask for it, we usually do not know that it is there, and we cannot
> look for it without your help. If you think we hold something about you, write to
> [PRIVACY EMAIL], and tell us where it is or who put it there and how we can know that it is
> about you. You have the rights in section 9.2 as far as the law where you live gives them;
> we may leave out what would tell you about another person. If our emails reach you and you
> have no account, tell us at [SUPPORT EMAIL]: we stop them and close the account that used
> your address. For a picture or a text about you that anyone can see on Connect, the
> [Copyright and Content Complaints Policy](copyright-policy.md), section 5, is the quicker
> way.

**Risk that stays.** European law wants such a person told within a month where that is
possible; for a name inside someone's note it is not, and the law accepts that. A notice on
the site is the most a service can do.

### E14. Children's information we never meant to have

**What can happen.** A father writes that his 15-year-old made an account with his card, and
asks for everything the boy wrote and whom he talked to. Or a host's child walks through the
picture on a call, or stands in her diary photo.

**Covered today?** Weakly. PP 11: "We do not knowingly collect information from anyone under
18. If we learn that a person under 18 has an account, we stop its use and delete the
information we do not have to keep." ToS 2.1 and 9.5 cover the account. Missing: that we rely
on the person's own statement and have no duty to check; that we may ask for proof of age and
of who is writing; that a parent is not handed the contents; what is kept; and a child who is
only seen.

**The clause.**

PP 11, replace the whole section text with:

> Connect is for adults, and it is not directed to children. We do not knowingly collect
> information from anyone under 18, and never knowingly from a child under 13. A person who
> signs up states that they are 18 or older, and we rely on that until we learn otherwise; we
> have no duty to check. If we learn that a person under 18 has an account, we stop its use and
> delete the information we do not have to keep. Section 7 says what we keep, for example
> records of payments, and reports. A parent or guardian who believes their child has an
> account can write to [SUPPORT EMAIL]. We may ask for what we need to be sure of the child's
> age and of who is writing. We close the account, and we hand over nothing that was in it
> unless the law requires that. A child may be seen or heard on a call, or shown in a picture,
> although the rules forbid it: we keep nothing of a call, and we remove such a picture when we
> learn of it. If you believe a child is using Connect, write to [SUPPORT EMAIL].

**Risk that stays.** Money a child paid is a question for the Payment Terms and for the law on
contracts made by minors (in most states a child can undo one); it is outside this area and is
flagged for the hunter of payments.

### E15. A host's helpers, what she keeps outside Connect, and a leak on her side

**What can happen.** Maya's manager signs in with her password to answer requests, as managers
of creators commonly do. He sees every customer's name, note and message and the totals each
paid. He leaves the agency and keeps the list from her calendar. Or Maya's own mailbox is
broken into and the calendar entries naming her customers are read. The customers blame
Connect.

**Covered today?** Weakly. ToS 3.2 forbids sharing a sign-in; HA 2.5 says a manager may help
and she stays responsible; HA 15.2, 15.2a and 15.2b forbid sharing, copying and contact
elsewhere, and 18.2 makes her pay our costs. Missing: that a helper's acts and eyes count as
hers; a duty to tell us of a loss on her side; a duty to delete what she holds outside when
asked and when she leaves; and our right to a court order (ToS 17.7 names only ToS 7.2, 8 and
11).

**The clause.**

HA, add after 15.2b:

> 15.2c **People who help you, and what you keep outside Connect.** Your sign-in is yours
> alone (Terms of Service, section 3.2). If you let a manager, an assistant or anyone else see
> your account, your screen or your calendar all the same, everything they see or do there
> counts as seen and done by you, this section 15 binds them through you, and you end their
> access the moment they stop helping you. If anything about a customer or a follower that you
> hold outside Connect (in a calendar, in a mailbox, on paper, in a picture of your screen) is
> lost, stolen or seen by someone who should not see it, tell us at once at [SUPPORT EMAIL].
> When a customer asks you, when we ask you, and when your page is closed, delete what you hold
> about customers and followers outside Connect, except what the law makes you keep for your
> own taxes.

HA, add at the end of section 15:

> 15.7 **Stopping misuse.** A breach of this section 15 or of section 14 can cause harm that
> money cannot repair. Section 17.7 of the Terms of Service applies to it: we may ask a court
> for an order to stop it, in addition to pausing or closing your page and to section 18.2. A
> customer or a follower whose information you misused may have a claim against you
> personally, and we may tell them what we know about it where the law allows.

**Risk that stays.** In Europe a host who offers calls as a business may be a "controller" of
her own, and we may be asked whether we chose our hosts with care. HA 15.4 says each answers
for their own use; that sentence was not tested in a court.

### E16. A host's notes that are false, cruel, or about health

**What can happen.** Maya writes in her notes about Sam: "creepy, probably on medication".
Sam asks to see what is held about him (PP 6 lets him), reads it, and claims against Connect
for storing it.

**Covered today?** Weakly. HA 15.3 forbids such notes and lets us hand them over; HA 18.2
makes her pay for "what you did with information about a customer"; PP 6 says we ask hosts
not to write sensitive things. But HA 18.1, the list of what she is responsible for, names
calls, page, posts, diary and videos, and leaves out notes, reminders and messages. And
nothing tells the customer that a note is the host's word and not ours.

**The clause.**

HA 18.1, replace "You are responsible for what you say and do on your calls, on your page, in
your posts and in your diary," with:

> You are responsible for what you say and do on your calls, on your page, in your posts, in
> your diary, in your messages and in your notes and reminders,

ToS 14, add at the end:

> A host's notes and reminders are the host's own words, not ours. We do not read or check
> them in the ordinary course, and they can be wrong.

### E17. A network closes, bans or changes a host's channel after her page is live

**What can happen.** TikTok bans Maya's account, or she sells her YouTube channel, or renames
it. Her Connect page goes on showing "account confirmed" with a link that now leads to a dead
page or to a stranger, and what we hand to search engines still says the account is hers.
A customer books because of the badge.

**Covered today?** Weakly. ToS 4.5 says we do not check again and that the badge does not mean
"the account will always belong to them"; HA 2.4 says "If you lose control of a social account
on your page, take it off your page at once." "Lose control" does not clearly cover a ban, a
sale or a new name. Checked: a host whose page is live cannot remove her last account herself
(PP 9.1), so she must be able to tell us instead. HA 2.1a covers the sign-in being cut off,
and 13.5 lets us stop posts; neither says that her photo, her posts or her introduction video
may vanish because the network changed something, with nothing owed.

**The clause.**

HA 2.4, replace "If you lose control of a social account on your page, take it off your page at
once." with:

> If you lose control of a social account on your page, or you close, sell, give away or
> rename it, or the network closes, suspends or restricts it, take it off your page at once,
> and tell us at [SUPPORT EMAIL] where the Service does not let you take it off. We do not
> check an account again after you connected it (Terms of Service, section 4.5). Until you
> act, your page goes on saying that the account is yours, and what follows from that is
> yours to bear (section 18.2). We may take such an account off your page ourselves, and hide
> a page that is left with none.

HA 2.1a, add at the end:

> The same holds for what the Service shows from an account. A network may change what it
> lets us read or show, may ask us to delete what we got through it, or may remove your video
> or your channel. Your posts, your introduction video, a photo taken from that account, or
> the account itself may then disappear from your page without notice. We are not responsible
> for that and owe nothing for it.

### E18. A copyright notice sent the wrong way, and a repeat copier who comes back

**What can happen.** A photographer writes to [SUPPORT EMAIL], or presses "Report" on a page,
or tells a member of staff, that a host's photo is his, and later says we "knew" and did
nothing. Or a host closed after three notices signs up again with a new email address and
connects the same Instagram account.

**Covered today?** Weakly. CP 1 names the agent and the six parts of a notice. The law says a
notice that does not meet them "shall not be considered" in deciding whether we knew (17
U.S.C. 512(c)(3)(B)(i), read today), and that the protection holds only for a service with a
named agent (512(c)(2)). CP does not say that only a notice to the agent counts. CP 5 even
offers [SUPPORT EMAIL] for other complaints, which blurs it. CP 4 closes "accounts"; ToS 2.3
bars a person whose account we closed, but CP 4 does not say that the ban follows the person.

**The clause.**

CP 1, add at the end:

> **Only a notice sent to the agent above counts as a notice under that Act.** A report link,
> a message to a host, a post somewhere else, or a word to anyone else at Connect may not
> reach the agent and may not be acted on. Write in English. By sending a notice you agree
> that we may give it whole, with your name and contact details, to the person who posted the
> material, and may keep it and show it to a court or an authority.

CP 4, add after "We may close an account sooner.":

> Closing follows the person, not the account. A person whose account we closed under this
> section may not open another (the Terms of Service, section 2.3), and we may close any
> account we believe is theirs and refuse a social account that stood on the closed page.

**Risk that stays.** A court can still find that we knew of a copy from facts that were plain
to see, whatever the notice looked like. The agent must be registered with the Copyright
Office (the README has it on the founder's list) or none of section 512 protects us.

### E19. A customer publishes a host's messages; a screenshot another user took

**What can happen.** Tom posts on X a picture of his conversation with Maya, with her name,
to mock her. Or Maya removes a post, and a follower has already taken a picture of it.

**Covered today?** Weakly. CR 6: "What is said on a call stays between the two of you. Do not
pass on, post or threaten to post another person's private information, what they told you in
confidence, or their picture." Messages are not named. ToS 7.2 forbids pictures of a call
only. ToS 10.3 warns of copies kept by apps and search engines, not by other users. A ban must
leave honest opinions free: a contract term that restricts a customer's review is void, but a
service may keep out content that holds "the personal information or likeness of another
person" (15 U.S.C. 45b, read today).

**The clause.**

CR, replace rule 6 with:

> **6. No sharing someone's private details.** What is said on a call stays between the two of
> you, and so does what you write to each other. Do not pass on, post or threaten to post
> another person's private information, what they told you in confidence, their messages or
> notes to you, or their picture. You may always show these to us with a report, to the
> police, to a court or to your lawyer, and you may always give your honest opinion of a host
> or of Connect.

ToS 14, add at the end:

> Anything you show another person on the Service (your name, your photo, your page, a post, a
> message) can be copied or photographed by that person and kept after you have removed it
> here. We cannot prevent that or undo it.

### E20. An email or a notification seen by the wrong person

**What can happen.** Sam's account uses the family's shared address. His wife reads "Your call
with Maya Lopez is booked for Friday 9 PM". Or his work calendar adds the call by itself. Or
he changed address last year and the old one, now someone else's, still gets his receipts.

**Covered today?** Weakly. ToS 25.8 says a notice counts as given when sent, also to an old
address; 16.2 promises no arrival; 7.7 says who can see a calendar "is for you to check".
Nothing says the same for the mailbox and the phone, or that an email names the other person.
Checked: emails about a call name the other person; phone notifications name nobody ("You
have a call coming up.", `src/lib/notifications/phone-words.ts`).

**The clause.**

ToS, add after 15.5:

> 15.6 **Who can see what we send you.** Our emails name the other person of a call and say
> when it is. A notification on your phone shows a short line on its screen. They go to the
> email address and the phones you gave us. Anyone who can open that mailbox, see that screen
> or look at your calendar can read them: a shared or a work address, a family computer, a
> phone lying unlocked, an address you no longer use. Choosing an address and devices that
> only you see, and telling us when your address changes, is for you to do. We are not
> responsible for what someone else learns that way.

### E21. A virus, or a link or a video that harms

**What can happen.** A host's diary link, or the social account linked from her page, leads to
a page that installs a harmful program on a customer's phone. Or a user sends a harmful link
in a message.

**Covered today?** Weakly. ToS 13.2 says we are "not responsible" for other websites; 8.2
forbids to "interfere with the Service"; CR 12 says a link "must not lead to anything these
rules forbid". No sentence forbids harmful programs by name, and 16.2 does not say that the
Service is not promised to be free of them (Cameo's terms do, in their warranty section).

**The clause.**

ToS 8.2, replace "- interfere with the Service, test it for weaknesses without our written
permission, or get around its security or its limits;" with:

> - interfere with the Service, put a virus or any other harmful program, file or link on it
>   or send one to another user, test it for weaknesses without our written permission
>   (section 8.3), or get around its security or its limits;

ToS 16.2: the new bullet in E2 already holds "FREE OF VIRUSES AND OTHER HARMFUL PROGRAMS".

(If E22 is not taken, leave "(section 8.3)" out.)

### E22. Someone finds a security flaw

**What can happen.** A student finds that changing a number in a web address shows another
person's booking. ToS 8.2 forbids testing "without our written permission" and names no way to
tell us. He stays silent, or posts it publicly, or asks for money. Either way the first we
hear of it is the damage.

**Covered today?** Weakly. The ban is there; a safe way to report is not. Checked: the site
has no security file (`public/` holds none) and no security address. Discord's terms say it
supports responsible reporting and name a page for it.

**The clause.**

ToS, add after 8.2:

> 8.3 **If you find a weakness.** Do not test the Service for weaknesses without our written
> permission (section 8.2). If you come across one, tell us and nobody else: write to
> [SUPPORT EMAIL] with "SECURITY" in the subject line and enough detail for us to find it. Do
> not use it. Do not look at, copy, change or delete anyone's information beyond the least
> that shows the problem, do not disturb the Service, and delete what you saw once we have
> your report. We do not intend to take legal action against a person who kept to this
> paragraph in good faith. We pay no reward, and a report is an idea under section 12. This
> paragraph gives no permission to test, and it does not speak for the other companies whose
> services we use.

**Risk that stays.** "We do not intend" is weaker comfort for an honest finder than "we will
not", and stronger for us. Most companies write "will not"; the choice is the founder's. The
United States Justice Department's 2022 policy on good-faith security research: not checked,
the page came back empty.

### E23. A host uses our name to advertise herself

**What can happen.** Maya opens an Instagram account "@creatorblvd_official", buys search
advertising on our name, or posts "Creator Blvd's top partner: I make $5,000 a month here."
People take it for our own statement about what hosts earn.

**Covered today?** Weakly. ToS 11.1 keeps our name and marks; ToS 4.2 says a host cannot speak
for us; HA 13.8 ends: "What you post on your own channels about your Connect page is yours to
answer for". Nothing gives her the small permission she does need (to say "book me on
Connect"), and nothing forbids the uses above by name. Patreon gives creators a licence to use
its logo and marks to promote their own pages, and nothing wider.

**The clause.**

HA, add after 13.9:

> 13.10 **Using our name.** You may say that you take calls on Connect, and use the name of
> the Service and the link to your page for that, in the form the Service gives them to you
> (for example through "Share your link"). Nothing more. Do not use our name or logo as if it
> were yours: not in a handle, an account name or a web address, and not as a search word you
> pay for. Do not say or suggest that you work for us, speak for us, are recommended or
> checked by us, or are our partner. Do not say what a host earns or will earn on Connect, or
> anything else about the Service that is not true. We may end this permission at any time by
> telling you, and it ends when your page is closed.

### E24. An untrue statement about a person or a business on a page or in a post

**What can happen.** A host's description says: "Unlike @coachdan, who was fired for
stealing". Dan sues the host and Connect. In the United States the law protects us for a
user's words; in the United Kingdom and elsewhere it protects us only if we act once told.

**Covered today?** Weakly. CR 4 forbids harassment and CR 12a forbids writing about "any
private person" in a post. No rule forbids an untrue statement of fact about a named person or
a business, on a page, in a description or about a public figure. Without a rule, removing it
rests on "breaks ... the law" (ToS 10.5), which means judging a libel claim. CP 5 ("is illegal
in another way") is the way to tell us, and HA 18.2 makes the host pay.

**The clause.**

CR, rule 12, add after "A link must not lead to anything these rules forbid.":

> Do not state as fact, on your page or anywhere else on Connect, something untrue that harms
> the name of a person or a business.

**Risk that stays.** The United Kingdom's rules for website operators give a short time to act
on a libel complaint (not checked). Text posts and diaries are switched off today; a host's
description is not.

### E25. A request from a court or an authority abroad, and using records to protect ourselves

**What can happen.** A court in Germany orders us to name the host behind a page. A police
force in Canada asks, without a treaty request, whether a person has an account. Or we want to
give a fraud team at a bank, or Stripe, the sign-in records of a person who used stolen cards.
PP 4.4 says we give information to the authorities "when the law requires it, and when we
believe in good faith that it is needed to protect someone's life or safety". If we answer a
request that United States law allows but does not require, we have done something our own
notice does not say.

**Covered today?** Weakly. CP 7 says which paper we ask for and that a request from abroad
"must come through a treaty process or another way United States law accepts". ToS 9.3 lets us
tell an authority "where the law requires or allows it". PP 4.4 is narrower than both, and
names neither fraud nor our own rights.

**The clause.**

PP 4.4, replace "- **The authorities,** when the law requires it, and when we believe in good
faith that it is needed to protect someone's life or safety." with:

> - **The authorities,** when the law requires it; when a court or an authority of the United
>   States or of the country you live in asks in a way the law allows us to answer; and when
>   we believe in good faith that it is needed to protect someone's life or safety, to look
>   into or stop fraud or a break-in, or to protect our own rights or another user's. The
>   Copyright and Content Complaints Policy, section 7, says what paper we ask for. We are not
>   obliged to fight a request for you.

**Risk that stays.** For the contents of messages the federal law on stored messages decides,
whatever a notice says (CP 7).

### E26. Connect is sold, takes an investor, or fails

**What can happen.** An investor's lawyers ask to see the user records before putting money
in. Or the company fails and its list of users is its only asset. PP 4.4 allows passing
information to "**A buyer of our business,** if Connect is sold or merged". An investor, a
lender, a look before a sale, a sale of only a part, and an insolvency are not a sale or a
merger. What a privacy notice says binds the seller in an insolvency too.

**Covered today?** Weakly, as quoted.

**The clause.**

PP 4.4, replace "- **A buyer of our business,** if Connect is sold or merged; we will tell you
before your information is used under a different policy." with:

> - **A buyer, an investor or a successor.** If Connect, or the part of it that runs the
>   Service, is sold, merged, financed, reorganised or wound up, also in an insolvency, the
>   information we hold goes to the company that takes the Service over. People who look at
>   such a deal, and their advisers, may see what they need under a duty of confidence. A
>   company in the same group as ours may receive information to help run the Service.
>   Whoever takes the Service over is bound by this policy as it stands that day; we will
>   tell you before your information is used under a different policy.

### E27. Uses the Privacy Policy does not name: fixing faults, counting, collecting debts

**What can happen.** The founder looks through bookings to find out why calls fail on one kind
of phone, counts how many members hosts have for a talk with an investor, and writes to a
customer who owes for a call now. A regulator, or a person's lawyer in a claim, asks where the
policy says so. PP 3 is a closed list of uses with a legal ground for each; a use that is not
on it is a use without notice.

**Covered today?** No for the first two; weakly for the third ("defend and bring legal
claims").

**The clause.**

PP 3, add three rows to the table, after the row "Keep the service secure: ...":

> | Find and fix faults, see from our own records how the Service is used, and plan and test changes to it. We use no other company's analytics tool for this (section 2.4) | Our legitimate interest in a service that works and gets better. You can object (section 9) |
> | Count things in a way that names nobody (for example how many calls took place in a month), and use and publish such numbers | Our legitimate interest in knowing and showing how the Service does. Such a number is not information about you |
> | Apply and enforce our agreements, and collect money that is owed | To perform our contract with you; our legitimate interest |

### E28. A claim built on the Privacy Policy itself, or on a mistake in it

**What can happen.** The policy says a record is deleted after 60 days; a fault keeps it for
90. A person claims breach of contract, to get around the cap and the arbitration section.

**Covered today?** Weakly. ToS 1.3 and the policy's first paragraph say it is "a notice, not a
contract". Nothing says that a claim about how we handled information is still a claim
"connected with the Service", so that the cap, the arbitration section and the time limit
apply to it.

**The clause.**

ToS 14, add at the end:

> **The Privacy Policy describes what we do; it gives you no claim under this contract.** A
> claim about how we handled information about you is a claim connected with the Service:
> sections 16, 17, 20 and 21 apply to it as far as the law allows. The rights that the privacy
> law of your place gives you stay as they are.

**Risk that stays.** A sentence in the policy that is untrue can be "deceptive" under United
States consumer law, and a regulator is bound by no contract. The cure is the writers' rule:
every sentence true to the app. Three places in the policy name a time we set ourselves (30
days for a refund answer, 30 days to confirm a complaint, one month for a request): they are
asked by law or close to it, and they must be kept in practice.

### E29. A page translated by a phone, and words in a language we do not read

**What can happen.** Yuki reads the Terms through her browser's automatic translation, which
turns "you pay for your whole booked time" into its opposite. Or a host's page, a message or a
report is in Korean, and nobody at Connect can read it; the report sits, or a program
translates it wrongly and we act on the wrong meaning.

**Covered today?** Weakly. ToS 25.9 covers a translation "of the Service" shown to a person
and says a program may have made it. It does not name a translation made by the person's own
browser or phone, the words of other users, or what reaches us in another language. ToS 7a.6
says the word check knows "only some words in English".

**The clause.**

ToS 25.9, add at the end:

> The same holds when your own browser, your phone or another program translates a page: we do
> not control that translation and are not responsible for it. What hosts and customers write
> is in the language they chose. We do not translate it, and we may be unable to read or
> check it. Write to us in English. Where you write in another language we may use a program
> to read it, and as far as the law allows we do not answer for a mistake that comes from
> that.

**Risk that stays.** In some places (the review names Germany, France and Quebec) what a
consumer was shown in his language decides, whatever 25.9 says.

### E30. The phone app is removed from a store, or an old version stops working

**What can happen.** Apple takes the app out of its store over a rule about what users post,
or we end an old version that has a fault. A host misses a call because her app no longer
opens, or thinks that deleting the app ended her account and her members' payments.

**Covered today?** Weakly. ToS 4.9 says a feature may be "on the website and not in an app";
13a says Apple has no duty to support the app. Nothing covers a forced update, a removal by a
store, or what removing the app does and does not do. Checked: what the app keeps on the phone
is deleted at sign-out (PP 12).

**The clause.**

ToS, add after 13a.3:

> 13a.4 **Updates, and the stores' own decisions.** An app may need an update to go on working.
> We may stop an older version from working, or stop offering an app, at any time; the website
> is where the whole Service is. Apple and Google decide by their own rules whether an app is
> offered in their stores and what it may contain, and they can remove it. We are not
> responsible for that. Removing an app from your phone does not close your account, cancel a
> call or end a membership.

### E31. A person leaves and wants everything they put in

**What can happen.** Maya closes her page and asks for her notes about 200 customers, her
posts and her message history "as a file". Or a fault loses a host's notes.

**Covered today?** Weakly. ToS 10.5: "We are not obliged to keep, show or give back any
content." ToS 17.1 excludes loss of data. HA 12.5 lets a host ask for "your statements and
records" after closing, and HA 15.2a forbids exporting followers. Nothing says that there is
no export, or tells people to keep their own copies; PP 9.2 gives a copy of "what you gave us"
only where the law of the person's place gives that right.

**The clause.**

ToS 10.5, add at the end (after the paragraph from E6):

> **Keep your own copies.** The Service is not a place to keep things. It offers no way to
> take your content out in one piece, and content can be removed or lost. Keep your own copy
> of anything you want to keep. What the law of your place lets you ask of us is in the
> Privacy Policy, section 9.

---

## Covered already

Tested and found covered clearly. One line each, with the clause.

1. A photo or text that is not the poster's, or shows a person who did not agree: ToS 10.4; HA
   13.3; CR 12.
2. A customer's photo or name that is someone else's: ToS 10.4; CR 3.
3. What we may do with a customer's name and photo (shown to hosts asked or followed, never in
   advertising): ToS 10.3 and 14; PP 4.1.
4. A profile picture fetched from Instagram, TikTok or YouTube that the host has no right to:
   HA 13.3, first point.
5. A video shown from a host's channel with someone else's music or pictures: HA 13.5; CR 12;
   CP 2 and 4.
6. An embedded video that is illegal, for adults or made for children, and what YouTube's
   player shows beside it: ToS 13.2a; HA 13.5 and 13.6; CR 12.
7. An unlisted video that becomes public as an introduction video: HA 13.6.
8. A copy kept by a search engine, an AI service or a chat app's link card after removal here:
   ToS 10.3; HA 13.1 and 13.8; PP 4.1 and 4.4.
9. An old or wrong price repeated by a search engine or an AI assistant: ToS 5.3.
10. Handing a host's page to search engines and AI services, and "we do not sell": HA 13.8
    (she directs it); PP 3 and 4.4.
11. A counter-notice, and putting material back: CP 3.
12. A false report or complaint by a user: ToS 9.1 and 18.1; CR 13.
13. Content we left up, and a report we did not act on: ToS 9.6, 16.4 and 17.1.
14. A step taken by a program that was wrong (a refused picture, a hidden post): ToS 9.3a; HA
    13.7a and 17.6.
15. An intimate picture shared without consent, and pictures of children: CP 5; CR 1 and 2; PP
    4.4.
16. A network cutting off its sign-in for connecting accounts, or dropping Connect: HA 2.1a.
17. YouTube's own rules and Google's limits on what we read: ToS 4.5; HA 13.9; PP 2.3 and 4.5.
18. A connected account that is not, or is no longer, the person's own: ToS 14 (last
    sentence); HA 13.3.
19. A host who writes to a customer or follower on another network, sells her list or builds a
    mailing list: HA 15.2 and 15.2a; PP 4.1.
20. A customer's name in the host's own calendar, and the host's in his: HA 15.2b; ToS 7.7; PP
    4.1.
21. A customer asks to see or delete a host's notes about him: PP 6; HA 15.3.
22. A recording, a screenshot or an AI note-taker in a call: ToS 7.2; CR 7; HA 4.8.
23. What the other person hears and may repeat: ToS 14 and 16.4, last point.
24. Messages kept 12 months, read only on a report, not encrypted end to end: ToS 7a.3 to
    7a.5; PP 7.
25. The word check misses a word or stops an innocent one: ToS 7a.6 and 10.5.
26. Someone signs up with another person's email address: ToS 1.4 (and E13 for the owner).
27. A Facebook email address that was never confirmed: ToS 3.3.
28. A notice sent to an old or wrong address still counts: ToS 25.8.
29. Copying by program, use to train AI, reverse engineering, a program that acts for a
    person: ToS 8.2 and 11.2 (for visitors see E1).
30. Police and courts in the United States, emergencies, keeping records on request, civil
    cases: CP 7.
31. Records we must keep after a deletion request, and backups: PP 7 and 9.2.
32. A person closed for breaking the rules who returns: ToS 2.3 and 8.2; CR 11; PP 7 (the
    scrambled mark of the ID).
33. Example pictures and stories on our own pages: ToS 1.6.
34. Ideas and comments sent to us: ToS 12.
35. Apple's required terms for the app: ToS 13a.

---

## Sources read

**The documents and the app (all read on 23 and 24 December 2026).**

- The new versions in full: Privacy Policy 2026-12-25, Copyright Policy 2026-12-23, Community
  Rules 2026-12-23, Terms of Service 2026-12-23. Host Agreement 2026-12-23: sections 1, 2,
  11 to 15, 17 to 20 and 7.7 in full, the headings of the rest. Payment Terms: headings and
  section 1.
- `docs/legal/lawyer-review-2026-12-23/README.md`, and by search for the topics of this area:
  g4, g5, g7b, g8 and `docs/legal/lawyer-review-2026-12-03.md` (Barnes v. Yahoo, Calise v.
  Meta, Doe v. Grindr; the wiretap note at g5 section 85; publicity rights at g5 section 72).
- Code: `src/lib/profiles/handles.ts` (handle rules and the list nobody can take),
  `src/lib/profiles/hosting-words.ts` (a handle cannot be changed later),
  `src/lib/profiles/wiping.ts` and `delete-words.ts` (what deleting an account removes; a
  deleted host's handle is replaced, so it becomes free), `src/app/account/delete/page.tsx`
  (deleting is behind a switch), `src/lib/auth.ts` (a sign-in lasts 30 days; a new password
  signs out everywhere), `src/lib/notifications/phone-words.ts` (phone notifications name
  nobody), `src/app/robots.ts` (every reader is let in), `src/components/site-page.tsx` (the
  foot of every page links the Terms), `src/app/h/[handle]/preview` and
  `plans/71-link-preview.md` (the card drawn from a host's photo), `public/` (no security
  file).

**Law, opened and read on 24 December 2026.**

- 17 U.S.C. 512, subsections (c)(2), (c)(3)(B)(i), (f), (g)(1), (g)(2)(C), (i)(1)(A):
  https://www.law.cornell.edu/uscode/text/17/512
- 15 U.S.C. 45b (the Consumer Review Fairness Act), subsections (a)(2), (b)(1) to (b)(3):
  https://www.law.cornell.edu/uscode/text/15/45b
- Washington, RCW 19.373.010 (definitions of "consumer health data" and "collect"):
  https://app.leg.wa.gov/RCW/default.aspx?cite=19.373.010
- New York Civil Rights Law section 51: https://www.nysenate.gov/legislation/laws/CVR/51
- Delaware Code, Title 12, Chapter 50 (access to a dead person's digital accounts), sections
  5004 to 5006: https://delcode.delaware.gov/title12/c050/index.html
- Meta Platforms v. Bright Data (N.D. Cal., 23 January 2024), read in a law professor's blog
  and not in the decision itself:
  https://blog.ericgoldman.org/archives/2024/01/game-on-bright-data-scores-major-victory-in-web-scraping-dispute-with-meta-guest-blog-post.htm
- California wiretap claims against websites with other companies' code, a law firm's survey
  of 14 April 2026 (sums for each violation; consent must come before the code loads; a weak
  way of accepting terms invites challenge):
  https://btlaw.com/en/insights/alerts/2026/cipa-ecpa-website-tracking-privacy-litigation-in-2026

**How others do it, opened and read on 24 December 2026.**

- Discord, Terms of Service (effective 15 December 2026): usernames may be changed or
  reclaimed and not sold; the user answers for the account and must report a break-in;
  responsible reporting of security flaws is supported: https://discord.com/terms
- Patreon, Terms of Use (updated 27 May 2026): a licence for good over creations with any
  name, voice or likeness in them; creators may use Patreon's marks to promote their pages;
  the user answers for everything done while signed in: https://www.patreon.com/policy/legal
- Cameo, Site Terms of Service (updated 7 May 2025; the first 100,000 letters of the page
  only): no liability for unauthorised access to an account or to its servers, or for viruses
  passed through the site; a licence for good over what users submit:
  https://legal.cameo.com/termsofservice

**Not checked.**

- California Civil Code sections 1798.150 and 1798.192 (a set sum after a breach; a waiver is
  void) and section 3344 (a person's name or picture in advertising): the pages refused the
  fetch.
- The uniform act on access to a dead person's digital accounts as most states passed it: the
  search found no source. Only Delaware's own chapter was read.
- The United States Justice Department's 2022 policy on good-faith security research: the
  page came back empty.
- The United Kingdom's rules for website operators on libel complaints; whether a claim over
  a person's name or face lies outside a platform's protection in United States courts;
  whether a ticked box is "written consent" in New York.
