# Admin handbook

For the people who work on the admin pages. Read it once; the pages themselves show only headings, counts and
buttons (plans/178-admin-for-a-support-team.md, part 2). The text here was on the pages until 25 December 2026.
Where a number is given, the code is what counts: a number here can fall behind.

The menu on every admin page: To do, People, Payments, Reports, Posts, Memberships, Projects, Emails, History, and
for a master also Money owed, Settings, Team.

## The two levels

An admin is a **master** or a **support** person (plans/178-admin-for-a-support-team.md, part 3). A master may do
everything. A support person may do everything but this list:

1. Settings: every site-wide switch.
2. Team: adding and removing a support person.
3. A refund after the host has collected. It is paid from the company's money and makes the host owe.
4. A refund of more than $100 of one payment, when the host has not collected. Everything that was given back of
   that payment before counts, and what is on its way, whoever gave it back, so a larger refund cannot be made in
   pieces. The same holds
   for a contribution and for a thank-you.
5. "Run a final collection" for a closed host.
6. Money hosts owe back, "Owed by hand", and bank disputes: the pages and every button on them.
7. "Settled by hand" on a membership, and the button that finishes the money of a report by hand ("I finished the
   money").
8. Moving an ID to another account, and setting an ID check aside.
9. A higher top price for one host.
10. The yearly earnings list and its download.

A support person does not see these buttons, links and menu lines, and the pages are "not found" for them. When
a support person meets one of these cases, they tell a master.

**Nobody acts on themselves**, a master either. A member of staff cannot decide the charge of a call they were in,
refund it, or answer its refund request as staff; cannot warn themselves, lift their own pause, decide on their own
host page or let themselves take calls again; cannot close a report they made or one about them, or read what is
kept with it; cannot cancel a membership they are in; cannot hold, release, let go or refund a contribution or
thank-you they gave or got; cannot show their own post again, let it go, let themselves post again, or lift the
hold on their own picture; and cannot end "kept for a case" on such a report or request, or open the reporter's
picture of a report about them. The page answers "This is about your own account, or something you were part of: another member
of staff does it." An admin's account cannot be paused or closed on these pages at all. The steps only a master has (the list above)
are the master's on their own things too: with one master, nobody else could do them.

**The app's alert emails** (a refund that does not add up, a bank dispute, a paused account that still has calls,
a picture to report, and the like) go to masters only.

## To do

The first page. It lists only what waits for a person, with a count. Press a row to get to its list. "Nothing to do"
means every count is zero.

## Payments

**Calls waiting for a decision.** These calls have an incomplete record, so nothing was charged. Choose an amount, or
release the hold. If nothing is decided by the time shown, the hold is released and nothing is charged. A call whose
customer reported that someone else took it is not listed: the app decides that one by the call's record. "Release
the hold, charge nothing" cannot be taken back, so it asks for the tick "I am
sure".

**Flagged.** Payments whose record changed after the charge, or that a customer's bank is disputing.

**Bank disputes.** A customer's bank is asking about a payment, or has taken it back until it decides. The money for a
disputed payment stays where it is. The app answers the bank by itself: the host of a disputed payment chooses within
24 hours, and no choice counts as "fight". Two kinds are left to a person, and each says so on its line: one the app
does not fight (a compliance dispute under the amount that was set; fighting one costs 500 dollars), and an appeal, in
which the bank waits for an answer and the app sends nothing. Both are answered in Stripe.

**On hold after a call.** The money for a call is taken about a day after it, so that the customer can first ask for a
refund. With a request it is taken when the host answers, and at the latest at the time shown. Refund requests are
answered under Reports.

**Earned and not yet collected.** Hosts collect their earnings themselves, so nothing is sent until a host presses the
button. This is every host's money that has been charged and not sent yet, less our fee. A host whose account is closed
cannot log in: "Run a final collection" sends it for them. It takes the usual payout fee of 25 cents; 25 cents
or less is sent whole. It cannot be taken back, so it asks for the tick "I am sure". For a host who deleted her own
account the helper does this by itself, once a day.

**Call payments.** Every payment of a call, newest call first, 50 a page. "Refund" opens "Refund a call" with that call
filled in.

**Refund a call.** Also for a call whose host has already collected. Then the customer is paid back from our money,
and the host owes what their share shrinks by; they are told, with the reason you give. For a call paid from a
membership, what is given back is the call's time: before the host has collected it goes back into the membership (or
to the member's card, if they can no longer book from that month); after she has collected, its money always goes
back to the member's card.

**A refund that is not finished.** "On its way": Stripe has accepted it and has not confirmed it yet; wait for it to
finish before another. "Recorded, not confirmed yet": it may have gone through, or it may not have reached Stripe. The
app finds out by itself; mostly that takes a few minutes, at the longest a day. Do not refund it again before the page
shows what happened.

**What the host will owe.** The page gives the amount if all that is left is refunded. A part may come to less, and it
is never more than is left of what was sent to the host. If the host then owes something, they are told, with your
reason, and can object before anything is taken. When the host has not collected the share, the refund comes out of
it and of our fee, and nobody owes anything.

**Earnings that still wait.** A host who gives no sign of life for 90 days is sent her earnings by the app. This list
shows the money that is still here all the same: hosts whose 90 days are over, and accounts that are closed or were
deleted. The oldest come first. The app pays nothing to any state by itself. When this list is looked at, and what
goes to which state, is for the accountant to say. Where a Stripe payout account exists, Stripe may hold an address
for that host; it can be read in Stripe's dashboard if the accountant ever needs it. The app never asks a host for an
address.

**Payments a bank sent back.** Stripe told us about these payments in the last 12 months. None of this money is with
us: it was sent to the host's Stripe payout account, Stripe paid her bank, and the bank sent it back to her Stripe
account. Stripe pays her bank again once the bank details there are right. Each host was told once, if she could still
be reached.

**Connection record.** A small program of ours can join each call as a hidden member. The video service then tells
our server, every few seconds, how good the host's connection is and how good the customer's is. Nothing passes through
anybody's phone, so neither of them can change it. The two people do not see it, and it is set up so that no sound and
no picture of the call is sent to it. Its switch is under Settings.

## Reports

**Refund requests waiting.** The host decides. A host cannot collect the money for a call until they have answered
its request. Open a call to see the connection record, to answer in the host's place before the money is taken, to
refund, or to close the request. "Close this request without an answer" takes the customer's held money in full and
lets the host's payment go ahead; it cannot be taken back, so it asks for the tick "I am sure".

**Open reports.** A picture the reporter added is seen by staff only. It is deleted 6 months after the report is
closed, unless it is still needed for an open case, and is never matched with a face by a machine.

**Closing an account from a report.** The person is emailed the reason. A host in the United Kingdom or Europe is owed
30 days' written notice before a page is closed for good (Host Agreement 17.5), unless the law requires it sooner, the
host broke the agreement repeatedly, or the reason is illegal or harmful content, fraud or a risk to someone's safety.
Suspend first, and close after the notice, when none of those applies.

**"Someone else took my call".** The app decides the call's money by itself, from the call's record, and the card says
what it decided. Staff have one button, "I compared: it is her", which closes the report. "Money the app could not
finish" lists reports whose money needs a person: finish it by hand, then press "I finished the money" (or "The
charge stands" where money of the call is still taken). Pausing or suspending the host stays a step of its own.

**Kept for a case.** The app does not delete a record (a report, a refund request, a call's record) while this is on.
It never switches itself off: end it when the case is over.

**Paused accounts.** An account is paused by the app itself when 5 different people who had a paid call with it report
it within 90 days (and they are at least 1 in 10 of the people it had paid calls with in that time; a report about a
post or a video of a host does not count), or when its average rating from paid calls is 2.0 or lower from 11 or more
people, at least 14 days after a warning email, or at once when 2 different customers report that someone else took
their call with a host, each a call with a price. A pause, by hand or by the app, pauses the account's memberships:
each member is paid back the time they had not used, and can resume once the pause is lifted. Its monthly
contributions wait too, and carry on by themselves after the lift. Lifting a pause is a fresh start: reports and
ratings from before no longer count toward a pause by the app.

## Posts

**Hosts' videos as posts.** A host's new public videos on a network that is switched on appear on her page by
themselves, played in the network's own player. A host can switch it off for herself on her Hosting page. Only the
channel's public list of newest videos is read (no key is needed): whatever she publishes for everyone is shown, with
no check of the video itself, except that a title with a word the message filter refuses is held back. A video she
deletes or makes private leaves a few hours later, once her list has been read twice without it. "Hide" takes one
video down for everyone, and it is never taken again. The host is not told.

**Hosts' text posts.** Nobody reads a post before it shows. "Take down" asks which rule; the host reads those words
under her post. The second post of a host that is taken down stops her posting, until "Let her post again".

**Hosts' intro videos.** One YouTube video of a host's own channel, at the top of her page. "Remove" takes it off her
page, and that video cannot be saved again. She is not told, and she can save another one.

## People

**Notes.** On a person's page, under their name. Write down what the next member of staff should know before they
answer this person: what the person asked, what was done, what was promised. A note is saved with your name and the
time. Nobody can change or remove one, so write only facts, in words the person could read: they may one day ask for
a copy. The person never sees the notes, and you never see the notes about your own account. The newest five stand
open; the older ones are folded under them. When a person has deleted their account, the notes about them are removed
together with their name.

**Help with logging in.** A person's page says whether their email address is confirmed and how they sign in (a
password, Google, Facebook). "Send the confirmation email again" stands only while the address is not confirmed.
"Send a password reset email" sends the person the same email they get from "Forgot password?": they choose the new
password themselves, by the link in it, within one hour. You never see the link and never see or set a password. Both
are the person's own buttons pressed for them, so they count against the same allowance: five of each kind to one
address in an hour. When that is used up, the page says so and nothing is sent. A closed account has neither button.
The email only ever goes to the address of the account, whoever asked you for it. "Emails" on the same page shows whether it was sent, is waiting, or failed.

**Host profiles.** Nobody approves a host page. It goes live by itself once the host has connected one Instagram,
YouTube or TikTok account by signing in there. The identity check comes later: a host must pass it before she can
accept a call, be available now, offer a membership, or keep or propose a time. A page that is not live yet says what
is missing. "Suspend" and "Approve" are for the rare case: suspend a page that must be down, or must stay down (a page
whose last account was taken off comes back by itself when such an account is confirmed again); approve a page that
was suspended or declined.

**Confirmed accounts and identity checks.** For the rare case that a page is run by someone other than the person on
its calls. "Take this account off this profile" deletes a confirmed account from a page, with a photo taken from it, so
that its real owner can confirm it; if the page is left with no automatically confirmed account, it is hidden, and it
comes back by itself when one is confirmed again: suspend the page if it must stay down. Nothing moves to another host
by itself. "The ID check was done by someone else" sets the passed check aside and suspends the page: its memberships
and contributions end, its future calls are cancelled at no charge, and the check can be taken again. Approve the page
once the person customers see has passed it. The host is emailed each time.

**ID checks refused: the ID is linked to another account.** One ID can be linked to one account only. A check with an
ID that another account already has is refused by the app itself, and nobody has to do anything: the person uses their
first account, or deletes it and opens the ID page again. This list is for the rare wrong match, when someone writes
to us: another person passed the check with their ID, or a number was misread. "Move it to them" sets aside the other
account's passed check for this ID, gives the ID to the refused person, and passes their check. It suspends nothing.
If the other account is a host who used someone else's ID, press "The ID check was done by someone else" on her line
first.

**A higher top price for one host.** Every host can charge up to $1,000.00 per 15 minutes. One host can be let charge
more, up to $2,500.00. Give this only to a host who was checked by a person: the whole price of a call is held on the
customer's card, and we carry the loss when a customer's bank takes a payment back. To take it away again, choose the
host and press "Put back to $1,000.00". If a host's price is above the new top price, it comes down to it at once and
the host is told by email; requests and calls already made keep their price.

**Accounts connected by people who do not host.** Connected for the person's photo. Hosts they ask for a call and
hosts they follow see the account's name; nobody else does. An account belongs to one person: take one off when its
real owner writes that they cannot connect it. A photo taken from it goes with it, and the person is emailed (unless
their account is closed).

**Photos.** A photo is a picture the person uploaded, or the profile picture of their connected Instagram, TikTok or
YouTube account, checked by an outside service before it was shown. A customer's photo is seen only by hosts they have
asked for a call and hosts they follow. "Remove" deletes it; the person can choose one again. "Remove and report" is
for a photo suspected of showing child abuse: nobody sees it again, it is kept exactly as it is, and the person can
choose no other.

**Removed and reported (photos, and pictures of projects).** These are kept exactly as they were and shown by nothing
in the app. Report each to the authorities the way the lawyer has said, then write down on the page when the report
was made.

**Close an account.** For fakes, abuse, or when a person asks. The account is logged out everywhere and cannot log
in, and its calls that have not started are cancelled at no charge. Nothing is deleted but the host's photo, and the
account can be opened again. The person is emailed the reason given. For a host in the United Kingdom or Europe, see
"Closing an account from a report" above: 30 days' written notice first.

## Memberships

The page shows where every membership stands. It changes one thing: a new membership can be cancelled within 14 days
here, when the member asked in writing (the form is on that membership), and such a request that could not be finished
in time can be noted as settled by hand. The switch that opens memberships is under Settings.

**Cancelled within 14 days, not finished.** Each of these was asked in time and is on record, so the 14 days cannot
run out on it. The helper finishes it by itself as soon as it can; what a rule stops needs a person.

**Memberships to look at.** The list "To do" counts. A month with a problem needs a person. A month whose charge the
member's bank disputes is frozen: nothing new of it is paid back or collected until the bank decides (a step that was
already written down is still finished). If the bank decided against us, the month stays frozen; settle it by hand. A
pay-back is listed once it has been owed for an hour; it is tried again every hour.

**Every membership.** The most recently changed first. For each month, the six places its money is in always add up to
what was paid.

**Cancelling for a member within 14 days.** Members can do this themselves on their membership's page; the form is for
one who wrote to us instead. The membership ends at once. An amount that is still only held is let go. If the month
was taken, what was not used goes back to the card, and calls still to come are cancelled (a call under way is worked
out as usual). Time that was used, and a call cancelled late or missed that was already charged, stay paid for. This
cannot be undone.

## Projects

**Picture checking.** Every picture is checked before anyone but its host can see it. A picture a checker flags is
refused by itself and not kept; nobody has to decide those. The services are asked in the order shown; the next one
is only asked when the one before is used up or cannot be reached. "Shown after a check for nudity only": every outside
service was out when these were uploaded, so only our own checker has looked at them; each gets its full check as soon
as a service answers again. "Waiting for a check": only their hosts can see these, and each is tried again by itself.
"Held": nobody but staff can see these, and no checking service is sent them, until the hold is lifted.

While a service has a fault, new pictures wait and are shown to nobody. The way out: put the right key into the
settings, or take that service's key out, which takes it out of the queue. Our own checker is the last in the queue:
it only looks for nudity, and is only asked when every service above is out.

**Refunding a contribution.** If the host's share has not been sent yet, it gets smaller by the same proportion, and
so does our fee. If it has been sent, the contributor is paid back from our money, and the host then owes her share of
it back: the page says up to how much if all of it is refunded (a part refund may come to less, and never more than is
left of what was sent to her). She is told. The app takes it by itself only if she had accepted a published Host
Agreement before this payment, 14 days after her notice arrived, and she can object; otherwise it waits for staff.

**Contributions and tips that need a look.** Payments with a problem, payments of one person who has given a host
more than $1,000 in 30 days, single payments over $1,000, payments that are held back or were released, and payments
whose charge is disputed. Each step here needs a reason, which is kept. Every other payment is reached through its
project, under "Every project", or under "Every tip".

## Money owed

**Money hosts owe back.** A host owes a share back when they had collected it and the payment was then taken back by
the customer's bank, or refunded by us.

**Owed by hand.** What the app has said to pay somebody by hand. The app moves no money for these and works nothing
out: each line is the amount as it was given. Close a line when it is paid (or, for an objection, when it is decided
that nothing is owed), with a note. While a line is open, that person's details are kept. One kind of line is more
than a note: a member's time that could not be paid back to the card. Closing that one also settles it in the
membership, either way.

## Settings

Every switch is here.

**Stop switches.** "No new requests for calls", "Nobody can join a call", and "No messages between hosts and
customers" (they can still read their conversations, and report from them).

**Memberships.** Off: nobody can invite, join, resume or get a new month. Months that have already started go on, and
money that is owed is still paid back. A host who is not named is treated as if this were off.

**Projects.** Off is where this switch starts. Off: no host can start a project, write or change a post, and nothing
of a project is shown to anyone but staff: no diary, no box on a host's page, no news, and not the host's own project
pages. Nothing is deleted, and posts and pictures can still be looked at and hidden under Projects. One thing stays:
someone who has already contributed still sees their own contribution, with the project's name, on its page and on
their account page. A host who is not named is treated as if this were off; a named host's project shows as before.

**Tips.** A customer can give a host a tip after a call. Off: nobody is asked, no tip can be started or paid, and
tips that are only held are let go. Tips whose money was taken stay as they are.

**Hosts' videos as posts.** One tick per network. Not ticked: that network is not read, and none of its videos is
shown anywhere.

**Hosts' text posts.** Off: nobody can write a post and no text post is shown anywhere. Nothing is deleted. "Count
post results" off: no view, press or request is counted, and no host sees a number under a post.

**The phone apps.** These are for the iPhone and Android apps only; the website does not read them. A thing switched
off here is also refused by the server, so an old copy of the app cannot reach it. The other switches still rule
first: memberships that are off for everyone are off in the apps too. In the middle position of "Memberships in the
apps", members can spend time they have already paid for, and nothing in the app can take a monthly payment. A member
can always see and cancel their own membership, in every position. "Tips in the apps" also needs tips to be on for
the website; keep it off until Apple's rule about a tip after a call is clear. "Messages in the apps" off: the apps
have no Messages; reports still go through, and the website is untouched.

**Languages.** A ticked language is open to everybody. "Look at the site in a language" shows a language that is not
open yet to the person who presses it.

**A host's own currency.** On for everyone is where it starts: someone who applies from a country outside the
United States has her prices in that country's currency, by itself (euros in Belgium, pounds in the United
Kingdom, kronor in Sweden; Japan and Hungary stay in US dollars until the yen and the forint are built), and a reader abroad sees a
rough "about" figure beside a price. Off: every new host's price is in US dollars. A host who already has a price
in her own currency keeps it either way. Every host outside the United States and Hungary is paid in her own name: the short
name of her page stands on the customer's card statement, and her earnings wait in her own Stripe account until
she collects (plan 189).

**Amounts in other currencies.** What support may refund of one payment ($100) is the same number in euros,
pounds, francs and the Canadian, Australian, New Zealand and Singapore dollar; 500 in zloty and lei; 1,000 in
kronor and Hong Kong dollars; 2,500 in Czech koruna. The refund page shows the limit in the
payment's own currency.

**Deleting an account.** On: a person can delete their own account, for good, on the website (at /account/delete) and
in the apps. Off: nobody sees "Delete my account", and the server refuses a press. Keep this off until settling money
and the wiping are built too (plan 45, parts 19b and 19c). "Close account" by staff is not touched by it.

**Visits to host pages.** On: a visit to a host's page is counted (one browser once a day, without a cookie), and
each host reads "Last 7 days: 42 visits to your page · 3 call requests" on her page "Insights". Off: nothing is
counted, no signal is sent, and no host sees the line; the totals counted so far are kept. Keep this off for real
visitors until the lawyer has answered (docs/for-the-lawyer.md, section 39).

**Face check before a call.** On: a host with an open report "Someone else took my call" must pass a face check before
entering each call, until the report is closed. After 3 failed tries she cannot enter that call, its customer is not
charged, and an email goes to us; nothing is paused. Off: no host is asked, and nobody is kept out. Switch it off only
in an emergency (for example when the check wrongly keeps hosts out). While the page says "It is NOT set up" (an
Amazon setting or the restricted Stripe key is missing), a host with such a report cannot enter her calls (a host in
the EU or the UK can still say no and enter), and an email comes for each such call: set it up, or switch the check
off.

**Hosts in six more countries.** On: people can apply as hosts from Australia, Gibraltar, Hong Kong, Japan, New
Zealand and Singapore. Their customers' cards are charged in the host's own name, and their fee is their own
country's (it is shown on the sign-up form as soon as the country is picked). Off: these countries are not on the
sign-up list, and no host can change her country to one. A host who is there already goes on as before: her calls,
her members and her earnings are not touched.

**Notify me when a time opens.** On: customers can ask to be told when a time opens.

**Connection record.** Off: the hidden member joins no call, and the app is as it was without it. Record only: it
joins calls and the grades are saved for 60 days; nothing is refunded by them, and hosts still decide every refund
request. On: as "Record only", and when a customer asks for a refund because of the connection, the app answers "Full
refund" by itself if the record is clear: the host's connection was poor or lost, while the customer's own was fine,
for at least a quarter of their time together and never less than 2 minutes, with both grades known for nine tenths of
that time. In every other case the host decides. Both people are told at once, with the record. Nothing is said about
it on the call's page; the Privacy Policy and the Terms of Service say it. The switch starts on "On". Before real
calls: the new Privacy Policy, Terms of Service, Host Agreement and Payment Terms must be in force and the lawyer must
have answered (docs/for-the-lawyer.md, section 42), and the hidden member's program must be running. While the program
does not run, or its secret (QUALITY_MEMBER_SECRET) is not set on the server, no new grades are saved, and a call
without a clear record goes to the host. Grades that were saved before still count.

## Team

Only a master has this page. One line per admin: name, email address, level, whether the second login step is set
up, and the last thing they did.

**Add a support person.** Type the email address of their account. The account must exist already (the person
signs up first, like anyone), have its email address confirmed, and be open. The person then logs in and is asked
to set up the second login step (a 6-digit code from an app on their phone); before that, no admin page opens for
them. Tell them yourself: the app sends no email about it.

**Remove.** Takes the access away and logs the person out everywhere, at once. Their account stays an ordinary
account. Adding them again undoes it; they set up the second step again.

**A second master** is not made on a screen, and a master is not removed on one. It is a step by hand in the
database: in the table `admins`, set `role` to `master` for that person's line.

## History

Every step staff took, newest first, 50 a page. Two choices narrow it: "Staff member" (everyone who ever did a
step, also someone who has left the team), and "Done to", the email address of a person's account. Both can be
used together.
