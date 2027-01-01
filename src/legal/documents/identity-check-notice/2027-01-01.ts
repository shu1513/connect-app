// The text of this document as it stood in this version. A version that has been shown to people is never
// edited: a change is a new file beside this one, named in ../../registry.ts (plans/46-agreements-live.md).
const text = `# Connect Identity Check Notice

You agree to this notice before your first identity check. A host agrees to it by accepting the
[Host Agreement](host-agreement.md), whose section 2.1b names it. Anyone else agrees to it by
pressing a button that starts an identity check and takes you to Stripe: this notice is linked
beside that button. Please read it before you go on. It is also our written policy on face
data, which the law of some places (among them Illinois, Texas and Washington) requires us to
publish.

## 1. What happens

Every host must pass an identity check before they can take a call. A host's page may be shown
before the check, but until they have passed it the host cannot accept a request for a call,
switch on "available now", offer a membership, keep or propose a time for someone, or do the
other things section 2.1 of the [Host Agreement](host-agreement.md) names. A
customer does not have to,
unless a host only takes calls from people who have, the call costs nothing, the customer
wants to, or we ask for it (for example where we have reason to doubt a person's age). We may
ask a host or a customer to do the check again at any time: for example when a check was set
aside, or when we have reason to doubt a person's age or who holds an account. A new check is
made in the same way and for the same purposes (section 2), under this notice as it then
stands. If you have not agreed to that version yet, it is linked beside the button that starts
the check.

**You have three tries.** A try is a check that Stripe ran and answered. Opening Stripe's page
and leaving it, or saying no on Stripe's first page, uses none; a check you opened and did not
send in is cancelled at Stripe when you start again. A check whose ID number we could not
read, or one our staff set aside, does not count either. After three tries that did not pass,
the Service starts no further check for you (section 7 says what to do).

**Where Stripe will not check a person because of their age.** Stripe checks nobody who is
younger than the age at which a person becomes an adult where they live. In some places that
age is 19 or 21. If Stripe will not check you for that reason, the Service starts no further
check for you and tells you so (section 7).

The check is done by Stripe, on Stripe's own pages. You take a photo of an identity document
and a live picture of your face. Stripe reads the document and **compares your face with the
photo on it. To do that it makes measurements of your face.** Some laws call such measurements
"biometric identifiers" or "biometric information".

## 2. Why

For three things only: to confirm that you are a real person, that you are 18 or older, and
that the same ID is not used for more than one account.

**What a passed check does not mean.** It tells us what a document and a picture showed at one
moment. It is not a background check, and it is not our promise to anyone about who you are or
how you will behave.

## 3. What Connect gets, and what it never gets

Stripe tells Connect: whether the check passed, your date of birth, the name on your
document, and the number of your document with its kind and the country that issued it (for a
driving licence, also the state or province on it). Where a check did not pass, Stripe also
tells Connect its reason.

- We use your date of birth only to check whether you are 18 or older. We do not keep it.
  That holds for a check that passed and for one that Stripe would not run because of your
  age: if Stripe gives us a date of birth for such a check, we use it for the same age check.
  An identity check pauses an account only when a full date of birth shows that the person is
  under 18. That Stripe would not check a person pauses nobody.
- We keep the result (passed or not), "18 or older" (yes or no), and the name on the document,
  which only our own staff can see. Where Stripe would not check a person because of their
  age, we keep that fact with the check. If the date of birth shows that the person is under
  18, we keep that result too.
- **We do not keep Stripe's reason for a check that did not pass,** except the fact that
  Stripe would not check a person because of their age. We read the reason from Stripe when
  we show you the result. While you have tries left, we tell you what to do: that the ID has
  expired, that the picture of your face did not match the photo on the ID, or that this kind
  of ID cannot be checked. For any other reason you then read only that the check did not go
  through.
- **We do not keep the number of your document.** We use it for one thing: our server makes a
  scrambled mark from it with a secret key, and forgets the number. We keep the mark. It cannot
  be turned back into the number. It tells us two things only: whether the same document was
  already used for another account, and, when you do the check again, whether you showed the
  same document as before.
- **One ID is linked to one account.** If the ID you show is already linked to another
  account, the Service refuses the check by itself, and tells you so. It counts as one of your
  tries. If the other account is open, we also send it a short email, which says that someone
  tried to use the same ID and names nobody. If you think the refusal is wrong, section 7 says what to do.
- **Connect never stores the photo of your document, the picture of your face, or any
  measurement of your face.** They stay with Stripe. Connect does not receive them either,
  except in the one case section 3a describes.
- **Connect's staff do not look at them, with one exception, for hosts only:** if a
  customer reports that someone else took a call of yours, a member of our staff may look at
  the pictures of your check in Stripe's own dashboard, and compare them by eye with what the
  customer saw and with your public accounts. We do not copy them.

A host can see that your ID is confirmed. A host never sees your document, your picture from
the check, or the name on your document.

## 3a. The face check before a call, for hosts with an open report

This concerns a host only, and only while a customer's report that someone else took one of
that host's calls is open. The host is asked for one face check, before the next call the host
enters. A pass closes the report, and the host is not asked again because of it. Until the
host passes, the host is asked before entering each call:

- A short video of the host's face is taken in the browser, to make sure that a live person is
  in front of the camera. One picture from it is compared with the picture of the host's face
  from the identity check. **To do both, measurements of the face are made.**
- **Amazon Web Services, Inc. ("AWS") does this with its service Amazon Rekognition, as
  Connect's service provider.** The browser sends the video straight to AWS, and AWS gives
  our server one picture from it. Our server fetches the picture of the face from Stripe at
  that moment and sends both to AWS for the comparison. Both pictures pass through our
  server's memory for that moment only, and are not written anywhere.
- It is used for one thing only: to confirm that the person entering the call is the person
  who passed the identity check for that host page.
- The host is shown the [Face Check Notice](face-check-notice.md) first, with a box that is
  not ticked. Without the tick no face check is made. A host in the European Union or the
  United Kingdom who does not tick it can still enter the call,
  and a member of our staff compares the pictures by eye instead, as section 3 describes. A
  host anywhere else who does not tick it cannot enter that call.
- Connect keeps one line for each check: who, which call (if it was made before one), whether
  it passed, and when.
- **If another customer reports the same** within the host's next 10 calls or within 90 days,
  whichever ends first, the Service puts the host on hold: nobody can book the host until the
  host passes a face check, which the host can start at any time from the host's own pages.
  That check is made in the same way. It closes no report: the host is asked once more,
  before the next call. While the host is on hold, a new identity check that shows the same
  ID ends the hold and closes no report either.
- **If Stripe no longer has the picture of the host's face,** no face check can be made. The
  host is asked to do the identity check of section 2 again before the next call, and
  everything this notice says about the identity check holds for that check too. A new check
  that the Service can tell shows the same ID stands for the face check and closes the report.
  Where it cannot tell (another ID, or an earlier check from before the Service marked IDs), a
  member of our staff compares by eye first, as section 3 describes, and the host cannot enter
  calls until then.

## 4. What is not done with it

Neither Connect, nor Stripe or AWS on our behalf, uses the measurements of your face for
anything but the identity check and the face check of section 3a. They are not used to
recognise you during a call, for advertising, or to rank hosts. **We do not sell, rent, trade
or otherwise profit from them, and we do not pass them to anyone except Stripe and the
companies Stripe uses to carry out the identity check, and AWS for the face check,** unless
you agree or the law requires it. Stripe is also responsible in its own right for what it
collects in the check, under its own privacy policy and the notice it shows you before the
check, and uses it to run and improve its identity and fraud services (the Privacy Policy,
section 4.3).

## 5. How long it is kept, and when it is destroyed

- **By Stripe:** the pictures and the measurements made from them are kept by Stripe for
  [VERIFIED PERIOD FROM STRIPE] and then destroyed. Stripe's own notice, shown to you before
  the check, says the same and prevails if it differs.
- **By AWS, for the face check of section 3a:** we ask AWS to store no pictures for us, and
  we have told AWS not to use them to improve its own services. AWS deletes what it needed
  for the check within [VERIFIED PERIOD FROM AWS].
- **By Connect:** the pictures that section 3a describes pass through the memory of our
  server only for the comparison. We do not save them, whether the check is passed or not, and
  we keep no measurements of a face, from the identity check or from a face check. **Our rule
  for destroying face data:** if a picture or a measurement were ever kept by us all the same,
  we destroy it as soon as the check it was for is done, and in every case within three years
  of your last use of Connect, or sooner where the law of your place sets a shorter time (in
  Texas, within one year after the reason for collecting it has ended).
- The result of the identity check, and the line for each face check (who, which call,
  whether it passed, when), are kept as the Privacy Policy says.
- **The mark of your ID** (section 3) is kept while you have an account. When you delete your
  account yourself, the mark is let go at once, so you can open a new account with the same ID
  later. It is kept longer in three cases only: for 5 years if the account was paused when you
  deleted it; while money for a call is still owed; and while a report about the account, from
  a person who had a paid call with it, is open. In those cases we keep the mark alone, with
  nothing else about you but the number of the deleted account. We look once a day whether
  the reason has ended, so the mark can stay up to a day longer. An account that we closed
  still counts as an account here: its mark is kept, so that the same ID cannot be used for a
  new one (Terms of Service, section 2.3).

Face data is protected at least as carefully as the other confidential information we handle.

## 6. Your consent

**How you agree.** If you host, you agree to this notice by accepting the Host Agreement (its
section 2.1b), and that agreement covers each identity check you start as a host under the
version of this notice in effect when you accept it. If you do not host, you agree by pressing
a button that starts an identity check, beside which this notice is linked. You agree to a
version of this notice once: a later check under the same version does not ask again. If this
notice changes, you agree to the new version before your next check: by pressing a button that
starts a check, beside which it is linked, or, if you host and have passed the check, with the
button on your Hosting page that names it. Before it takes any picture, Stripe asks you again on its own
page, and you can say no there: then no check is made.

Either way you confirm that you have read this notice, and **you agree in
writing that Stripe, for Connect, may collect the picture of your face and your identity
document, make and use measurements of your face to compare the two, and keep them for the
time stated in section 5.** If you host, you also agree that our staff may look at those
pictures at Stripe in the one case section 3 describes. The face check of section 3a has a
consent of its own, asked with the Face Check Notice right before the first such check.

**The check must be your own.** You also promise: "I am doing this
check myself, with my own ID. If I host calls, I am the person customers will see on them. If
someone else manages my page, they must hand this step to me." If we learn that someone else
did the check for a host's page, we set that check aside and hide the page until the person
customers see on its calls has passed the check. A document that is false, altered or someone
else's, or a picture that is not a live picture of your own face, breaks the Terms of Service.
We may close the account and tell Stripe and the authorities.

You do not have to do the check. If you choose not to, you can still use Connect as a customer
for paid calls with hosts who do not ask for it; you cannot take calls as a host.

## 6a. For people in Washington and Nevada: consumer health data

The laws of Washington and Nevada on "consumer health data" may count the measurements of a
face among such data. For people in those states this section is our consumer health data
privacy policy.

- **What is collected:** the measurements of your face that are made in the identity check and,
  for a host, in the face check of section 3a. What a person chooses to write about their own
  health is not part of these checks; the Privacy Policy (sections 2.4 and 10) says how such
  words are handled.
- **Where it comes from:** from you, through the pictures you take.
- **Why:** only for the two checks, as sections 2 and 3a say. It is collected only with the
  consent section 6 describes, and not used for anything else without a new consent.
- **Who receives it:** Stripe and the companies Stripe uses for the identity check; Amazon Web
  Services for the face check. AWS acts for us. Stripe acts for us and is also responsible in
  its own right (section 4). We share it with nobody else, and we do not sell it.
- **Your rights:** you can ask whether we collect, share or sell such data about you, ask for
  a copy and for a list of those it was shared with, withdraw your consent, and ask for it to
  be deleted. Write to [PRIVACY EMAIL]. We answer within 45 days. If we say no, reply to our
  answer and we look again; if you are still not satisfied you can complain to the Attorney
  General of your state.

## 7. If something is wrong

- **The result is wrong** (for example, it gives an age under 18 and you are an adult, and your
  account was paused): write to [SUPPORT EMAIL]. A person looks at it.
- **The check was refused because the ID is linked to another account,** and you do not know
  that account, or you can no longer get into it: write to [SUPPORT EMAIL]. A person looks at
  it. Please do not send us the ID.
- **Your three tries are used up, or Stripe will not check your ID because of your age:** write
  to [SUPPORT EMAIL]. A person looks at it. Please do not send us the ID.
- **You cannot or do not want to have your face compared:** do not start the check. Connect
  offers no other way to confirm who you are. Section 6 says what you can still use without
  the check.
- **You want the data deleted, or you withdraw your consent:** write to [PRIVACY EMAIL]. We ask
  Stripe to delete what it can. This does not undo a check that was already made, and we may
  have to keep the result, and the mark of your ID in the cases section 5 names. The mark does
  not rest on your consent: we keep it for our legitimate interest in one ID being linked to
  one account (the Privacy Policy, section 3), and you can object to it as that policy says.

Please do not email us your document or a picture of yourself.
`;

export default text;
