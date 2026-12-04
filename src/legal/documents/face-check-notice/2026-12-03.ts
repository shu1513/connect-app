// The text of this document as it stood in this version. A version that has been shown to people is never
// edited: a change is a new file beside this one, named in ../../registry.ts (plans/46-agreements-live.md).
const text = `# Connect Face Check Notice

This notice is shown to a host right before a face check, beside the box that must be ticked.
It is short on purpose. Our full written policy on face data, which the law of some places
(among them Illinois, Texas and Washington) requires us to publish, is the
[Identity Check Notice](identity-check-notice.md).

## 1. When you are asked

Only when a customer has told us that someone else took one of your calls, and only until our
staff have looked into that report. Until then you are asked for a face check before you enter
each call you host. Nobody else is ever asked.

## 2. What is collected

A short video of your face is taken in your browser, to make sure that a live person is in
front of the camera and not a photo or a recording. One picture from it is then compared with
the picture of your face from your identity check, which our server fetches from Stripe at that
moment. Both pictures pass through our server's memory for that moment and are not saved
there. **To do both, measurements of your face are made.** Some laws call such measurements
"biometric identifiers" or "biometric information".

## 3. Why

For one thing only: to confirm that the person who enters the call is the person who passed
the identity check for this host page.

## 4. Who does it

Amazon Web Services, Inc. ("AWS") does the check with its service Amazon Rekognition, as
Connect's service provider and on our instructions. Your browser sends the video straight to
AWS, and our server sends AWS the picture from your identity check. AWS may use them only to
do this check for us. We have told AWS not to use them to improve its own services.

## 5. How long it is kept

**It is not kept.** The video, the pictures and the measurements are used for the check and
are not stored by Connect: not in our database, not in our files and not in our records of
what happened. We ask AWS to store no pictures for us; AWS deletes what it needed for the
check within [VERIFIED PERIOD FROM AWS]. Connect keeps one line: that a check was made for
this call, whether it passed, and when. If a picture or a measurement from a face check ever
came into our hands, we would destroy it when the report is closed. The picture Stripe holds
from your identity check is a different thing: it is kept by Stripe for the time the
[Identity Check Notice](identity-check-notice.md) names.

## 6. What follows

- **Passed:** you enter the call. A pass counts for that one call.
- **Not passed:** you can try again, up to 3 times for each call. After the third time you
  cannot enter that call. If it has not started yet, it is cancelled. The customer is not
  charged for it and you are not paid for it, as when a host does not come, and our staff are
  told. Your account is not paused because of it.
- **The check cannot be made** (for example because Stripe no longer has the picture from
  your identity check): you cannot enter the call until our staff have looked. No try is
  counted.
- A check that fails is not a finding that you did anything wrong: poor light is a known cause.
  If it fails and you are the host, write to [SUPPORT EMAIL]. A person looks at it.

## 7. Your consent, and how to say no

By ticking the box below this notice and pressing the button you confirm that you have read
it, and **you agree in writing that AWS, for Connect, may collect a video and a picture of your
face, and make and use measurements of your face to check that you are a live person and to
compare you with the picture from your identity check, as this notice describes. You also
agree in writing that Connect may fetch the picture of your face from your identity check at
Stripe, give it to AWS for this comparison, and receive the result.** Ticking the box and
pressing the button is your signature. We ask once for each version of this notice.

A pass, a fail and a check that could not be made are the results of a measurement, and a
measurement can be wrong. We do not promise that the check is right, and section 6 says what
you can do when it is not.

You do not have to agree. To say no, leave the box unticked.

- **If you host from the European Union or the United Kingdom:** you can enter your call
  without the face check. A member of our staff then compares your pictures by eye instead,
  as section 3 of the Identity Check Notice describes.
- **If you host from anywhere else:** without the face check you cannot enter this call. The
  customer is not charged for it.

If a disability, something you wear for your faith or your health, or a technical problem
keeps you from doing the check, write to [SUPPORT EMAIL] before the call and a person will
look at what can be done.

To take your consent back later, write to [PRIVACY EMAIL]. From then on you are treated as
someone who has not ticked the box.
`;

export default text;
