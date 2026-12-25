# Hindi: how this app speaks

For whoever writes or checks the Hindi sentences in `src/words/hi/` (plan 171). The rules of every
language are in `plans/171-the-app-in-your-language.md`; this page is what is special to Hindi.
The choices here are Claude's, of 24 December 2026, until the founder or a native reader says otherwise.

## The voice

- **"आप", never "तुम" or "तू".** Every Hindi app (Instagram, WhatsApp, YouTube) says "आप", with the polite
  request form: "साइन इन करें", "अकाउंट बनाएँ".
- **Devanagari with the English loanwords Hindi apps really use** (अकाउंट, पासवर्ड, ईमेल, लिंक, कॉल, सेव,
  कन्फ़र्म, पॉज़), not Sanskrit-style words nobody uses on a phone (no "खाता", "कूटशब्द", "पुष्टि").
- **Wordings that fit anyone.** Hindi verbs show the gender of the person spoken to ("आप कर सकते हैं" /
  "कर सकती हैं", "भूल गए" / "भूल गईं"). Sentences are turned so that no verb agrees with the reader:
  "आपने … नहीं किया" (the verb follows the thing), "… किया जा सकता है", "… चालू है", "आपको शर्तें स्वीकार हैं",
  "पासवर्ड याद नहीं?". Lists of the reader's things use "आपके … किए हुए": "आपके फ़ॉलो किए हुए होस्ट".
- "कृपया" only where English says "please". No explaining text that English does not have.

## Words that are fixed

| English | Hindi | Why |
| --- | --- | --- |
| call | कॉल | feminine: "आपकी कॉल", "कॉल हो सकती हैं"; never "मीटिंग" or "बातचीत" |
| host | होस्ट | the role's name; "होस्ट बनें", "होस्ट पेज", "होस्टिंग" |
| customer | ग्राहक | |
| account | अकाउंट | as Instagram; never "खाता" (that is a bank account) |
| sign in / sign up | साइन इन करें / साइन अप करें | "अकाउंट बनाएँ" on the button |
| sign out | साइन आउट करें | |
| email | ईमेल | the address is "ईमेल एड्रेस"; "एड्रेस" alone where English says "address" |
| password | पासवर्ड | |
| link | लिंक | |
| confirm | कन्फ़र्म करें | an address, an ID; as Instagram |
| step / second step | स्टेप / दूसरा स्टेप | the code after the password |
| held (money, before it is taken) | होल्ड ("कार्ड पर होल्ड है", "होल्ड पर") | the word Indian banks and card apps use; never "पेमेंट" and never "ब्लॉक", which is for a person |
| taken (money) | काटा जाना ("काटा जाएगा") | the everyday word for money leaving a card |
| charged | चार्ज होना | "कुछ भी चार्ज नहीं हुआ" |
| paid | पेमेंट हो गया | |
| cancel | रद्द करें | a held payment, a request, a call, a membership |
| member / membership | मेंबर / मेंबरशिप | as YouTube; "सदस्यता" there means "subscribe" |
| project / contribution | प्रोजेक्ट / योगदान | |
| tip | टिप | feminine |
| unlink | अनलिंक करें | "Google Calendar अनलिंक करें?" |
| connect | कनेक्ट करें | a calendar, Facebook |
| block / unblock | ब्लॉक करें / अनब्लॉक करें | |
| ID | आईडी | feminine: "अपनी आईडी कन्फ़र्म करें" |
| payouts | पेआउट | |
| paused | पॉज़ ("अकाउंट पॉज़ है", "पॉज़ पर") | "रोका गया" reads as stopped for good |
| one-on-one | वन-ऑन-वन | |
| terms / accept | शर्तें / स्वीकार करें | |
| version | वर्शन | |
| continue, carry on | जारी रखें / "जारी रखने के लिए" | |
| try again | फिर से कोशिश करें | |
| request | रिक्वेस्ट | |
| characters | कैरेक्टर | |

The founder's English wording rules hold in Hindi too, and are written here as each part of the app
is moved: before a call, money is "होल्ड" and a card is "कन्फ़र्म", never "पेमेंट"; a customer is never told
a request was "declined"; a call is never "मुफ़्त" or "फ़्री"; the fee is named by what it is for.

## How things are written

- **A sentence ends with a full stop ("."), not the danda ("।")**, as Instagram, Facebook and WhatsApp
  write Hindi today. (The code also puts a "." after the email address on the account page.)
- **Numbers are written with the digits 0 to 9**, never Devanagari digits.
- **Spelling:** the dot under फ़ and ज़ is always written (फ़ॉलो, फ़ोन, ज़ोन, कन्फ़र्म, पॉज़), not under ख and ग
  (खत्म, गलत). The request form ends in "एँ" (बनाएँ, दिखाएँ, जाएँ); "यहाँ", "वहाँ".
- **A name or blank never gets an ending.** Hindi's postpositions are separate words, so they simply follow
  the blank: "{host} के साथ", "{app} पर", "{supportEmail} पर लिखें", "<when></when> को". But "का / की / के"
  must agree with the next word, never with the person in the blank: write "{project}, होस्ट: {host}",
  not "{host} का {project}".
- **The app's name stays "Creator Blvd"** and stands as its own word: "{app} पर अपना अकाउंट", "{app} ऐप".
- **A button or link that a sentence names is quoted in “ ”, with exactly the button's Hindi words:**
  “पासवर्ड याद नहीं?”, “अकाउंट बनाएँ”. Where the English sentence has a blank for it ({button}, {switch},
  {forgot}), the blank is kept and the app fills it in.
- **The names of the legal documents stay as the documents are named** ("Terms of Service"), after a
  colon: "… आप इन दस्तावेज़ों से सहमत हैं: <first>{first}</first> और <second>{second}</second>." A new
  version is "नए वर्शन से सहमत हैं". The short names at the foot of a page are Hindi.
- "Google", "Facebook", "Instagram", "TikTok", "YouTube", "Safari", "Chrome", "Outlook", "Microsoft",
  "App Store", "Google Play" stay in Latin letters. "Google Calendar" as Google writes it; Apple's is
  "Apple कैलेंडर" (the app is called "कैलेंडर" on a Hindi iPhone).
- **The label of a tick box is written from the person's side, as a request to the app:**
  "मेरी कॉल से पहले मुझे ईमेल से रिमाइंडर भेजें"; "मेरी उम्र 18 साल या उससे ज़्यादा है."
- **A status line agrees with the thing it is said of:** a contribution ("योगदान") is masculine
  ("काटा जाएगा", "खत्म हो गया"), a tip ("टिप") and a membership ("मेंबरशिप") are feminine ("काटी जाएगी",
  "रद्द हो गई", "खत्म हो गई"). "पेमेंट हो गया." and "आपके कार्ड का इंतज़ार है." fit both.
- A plural has the two Hindi forms (`one` is for 0 and 1): `{hours, plural, one {# घंटा} other {# घंटे}}`.
  "मिनट" is the same in both.
- Three dots for "busy" are one sign, as in English: "सेव हो रहा है…".
