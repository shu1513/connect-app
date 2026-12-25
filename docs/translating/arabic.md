# Arabic: how this app speaks

For whoever writes or checks the Arabic sentences in `src/words/ar/` (plan 171). The rules of every
language are in `plans/171-the-app-in-your-language.md`; this page is what is special to Arabic.
The choices here are Claude's, of 24 December 2026, until the founder or a native reader says otherwise.

## The voice

- **Modern Standard Arabic as Instagram and WhatsApp write it**, for readers from Morocco to the Gulf. No
  word of one country's dialect.
- **A request to the reader is the masculine singular imperative** ("سجّل الدخول", "افتح الرابط"), which Arabic
  apps use for everyone. "Please …" is "يُرجى" with a verbal noun ("يُرجى المحاولة مرة أخرى"), which addresses nobody.
- **A button, a title and a tick box's label are a verbal noun**, not a command: "حفظ", "إنشاء حساب",
  "تسجيل الدخول", "إلغاء الربط". It is the usual form on Arabic buttons and has no gender.
- **Wherever a neutral wording exists it is used**, so a woman is not addressed as a man: "تسجيل دخولك يتم
  باستخدام …" and not "تسجّل الدخول"; "لا حاجة إلى كلمة مرور" and not "لا تحتاج"; "تمت دعوتك" and not "مدعو".
  The past tense spoken to the reader ("نسيت", "حظرتهم", "أنشأت") is written the same for a man and a woman
  and is fine. The present tense spoken to the reader is masculine and is kept only where nothing neutral
  is natural ("المضيفون الذين تتابعهم", "فإنك توافق على").
- A status describes its thing and agrees with it, not with the person: a membership is "موقوفة مؤقتًا",
  "منتهية", "عضوية نشطة"; an account is "موقوف مؤقتًا". A contribution ("مساهمة") and a tip ("إكرامية") are
  both feminine ("منتهية", "سارية"); their shared lines ("تم الدفع", "بانتظار بطاقتك", "المبلغ معلّق على
  بطاقتك") have no gender, so a tip's own lines read the same as a contribution's.
- Short, whole sentences. No explaining text that English does not have.

## Words that are fixed

| English | Arabic | Why |
| --- | --- | --- |
| call | مكالمة ("مكالمة فيديو") | a call that rings; never "اجتماع" or "محادثة" |
| one-on-one | فردية ("مكالمات فيديو خاصة وفردية") | |
| host | مضيف | the role's name, as Airbnb says it; "كمضيف", "اتفاقية المضيف"; hosting is "الاستضافة" |
| customer | عميل | |
| account | حساب | the page is "صفحة حسابك" |
| sign in | تسجيل الدخول ("سجّل الدخول") | |
| sign up | إنشاء حساب ("أنشئ حسابًا") | never "التسجيل", which is too close to "تسجيل الدخول" |
| sign out | تسجيل الخروج | |
| email (the address) | عنوان البريد الإلكتروني | "البريد الإلكتروني" alone on a short field label |
| email (the message) | رسالة ("رسالة بالبريد الإلكتروني" the first time) | |
| password | كلمة المرور | |
| link | رابط | |
| code / second step | رمز / الخطوة الثانية | the authenticator app is "تطبيق المصادقة" |
| confirm | تأكيد | "تأكيد هويتك", "تم التأكيد" |
| book (a call) | حجز | the word for a time only, never for money |
| held (money, before it is taken) | معلّق ("المبلغ معلّق على بطاقتك") | the statement's word for a pending amount; never "مدفوع", and not "محجوز", which is for a time |
| taken / charged (money) | يُخصم ("وسيُخصم في …", "لم يُخصم أي مبلغ") | the bank's word |
| paid / paid back | تم الدفع / أُعيد … إلى بطاقتك | |
| cancel | إلغاء | for a held payment and for a membership alike |
| paused | موقوف مؤقتًا | not "معلّق": that is the held money, and Instagram's word for a suspended account |
| switched on / off | مفعّل / معطّل ("تفعيل", "يعطّل") | |
| member / membership | عضو / عضوية | |
| project / contribution | مشروع / مساهمة | |
| tip (in a record) | إكرامية | |
| connect / unlink | ربط / إلغاء الربط | "إلغاء ربط تقويم Google؟" |
| block / unblock | حظر / إلغاء الحظر | |
| ID | الهوية | "هويتك"; the foot's "Identity check" is "التحقق من الهوية" |
| payouts | العائدات | Airbnb's word for what a host is paid out |
| notifications / reminder | الإشعارات / تذكير | |
| continue / to carry on | متابعة / للمتابعة | "المتابعة باستخدام Google". The same root as "follow" ("تتابعهم"): a later "Follow" button needs a look |
| press / tap | اضغط على | |
| terms / document / version | الشروط / مستند / نسخة (of a document), إصدار (of the app) | |

The founder's English wording rules hold in Arabic too: before a call, money is "معلّق" and a card is
confirmed, never paid; a customer is never told a request was declined; a call is never "مجانية"; the fee
is named by what it is for.

## How things are written

- **Quotation marks are «…»**, around a button or link a sentence names, with exactly that button's Arabic
  words: «إنشاء حساب», «هل نسيت كلمة المرور؟». They turn the right way in right-to-left text by themselves.
  Where English has a blank for the button ({button}, {switch}, {forgot}), the blank is kept.
- **"Forgot password" is always quoted as the link reads:** «هل نسيت كلمة المرور؟».
- **The Arabic comma ، and question mark ؟**; a full stop as in English. Two halves of a sentence are joined
  with "، و…", not with a semicolon. "…" is one sign: "جارٍ الحفظ…". Something in progress is "جارٍ" with a noun.
- **Nothing is glued to a blank or a Latin name:** no "بـ{service}", no "لـ{host}", no "و{second}". Use a
  whole word in front ("باستخدام {service}", "إلى {host}", "مع {host}", "في {app}", "لدى {app}"). "And" before
  a blank stands alone with a space: "<first>{first}</first> و <second>{second}</second>". The one exception
  is `both` in `lengths`, "{hours} و{minutes}": both blanks are filled with our own Arabic words.
- **A sentence begins with an Arabic word, not with a blank or a Latin name**, because a phone may lay a
  line out from the left when its first letter is Latin: "يفيد {service} بأن …", "طريقتك الوحيدة … هي Facebook",
  "مرحبًا {name}، يُرجى …" (the greeting stands where English begins with the bare name). Only the short
  list rows "{project}، من {host}" and "{amount} …" begin with their blank.
- **The names of the legal documents stay in English**, after a colon: "فإنك توافق على هذه المستندات: …"
  ("هذا المستند" for one, "هذين المستندين" for two). The short names at the foot of a page are Arabic.
- "Google", "Facebook", "Instagram", "TikTok", "Safari", "Chrome", "Outlook", "Microsoft", "Apple", "App Store",
  "Google Play" stay in Latin letters. The calendars are "تقويم Google" and "تقويم Apple".
- **The label of a tick box is written from the person's side, as a verbal noun:** "إرسال تذكير إلى بريدي
  الإلكتروني قبل مكالماتي". "I am 18 or older" is "عمري 18 عامًا أو أكثر".
- **A plural has all six Arabic forms**, with the noun in the right form and no digit for one and two:
  `{minutes, plural, zero {# دقيقة} one {دقيقة واحدة} two {دقيقتان} few {# دقائق} many {# دقيقة} other {# دقيقة}}`.
  A number that is a plain blank ({n}) cannot bend its noun, so the sentence is turned so no counted noun
  follows it: "لا يقل عدد أحرفها عن {n}".
- **Marks on letters** are few: the doubled letter where it helps reading ("سجّل", "تعذّر", "معلّق"), the
  ending "ًا" ("حسابًا", "مؤقتًا"), and "يُرجى", "يُخصم", "عُد". No other vowel marks.
- Digits are written as the app writes them (1, 2, 3); a date in `<when></when>` comes after "في".
