# Turkish: how this app speaks

For whoever writes or checks the Turkish sentences in `src/words/tr/` (plan 171). The rules of every
language are in `plans/171-the-app-in-your-language.md`; this page is what is special to Turkish.
The choices here are Claude's, of 24 December 2026, until the founder or a native reader says otherwise.

## The voice

- **"sen", never "siz".** Instagram and TikTok speak to people this way in Turkish ("Giriş yap",
  "Şifreni mi unuttun?", "Hesabın var mı?"). Two people together are "siz" only because they are two
  ("birbirinizle").
- Short, whole sentences. "Lütfen" only where English says "please".
- No explaining text that English does not have.

## Words that are fixed

| English | Turkish | Why |
| --- | --- | --- |
| call (the noun) | görüşme | "görüntülü görüşme" where the video is named. Not "arama": it also means "search", and "ara" is both "call" and "look for". Never "toplantı" or "sohbet" |
| to call someone | aramak | the verb for ringing someone, for the parts still to come ("Şimdi ara") |
| book (a call) | ayırtmak | "görüşme ayırtmak"; "rezerve et" is left free for the button "Reserve" |
| host | host | the role's name, a common noun in small letters: "hostlar", "host sayfan", "Host sözleşmesi". Not "ev sahibi" (it reads as "landlord") and not "sunucu" (a server) |
| hosting (a heading) | Hostluk | |
| customer | müşteri | |
| account | hesap | |
| sign in / sign up | giriş yap / kaydol | "Hesap oluştur" on the button |
| sign out | çıkış yap | "cihazlardan çıkış yapıldı" |
| email (the address) | e-posta adresi | "E-posta" alone on a short field label |
| password | şifre | as Instagram; not "parola" |
| link | bağlantı | |
| confirm (an email address) | onaylamak | |
| confirm (an ID) | doğrulamak | "Kimliğini doğrula", "Doğrulandı." |
| ID | kimlik | |
| second step | ikinci adım | the code after the password; "kimlik doğrulama uygulaması", "yedek kodlar" |
| held (money, before it is taken) | provizyonda / provizyona alındı | the banks' own word on a statement; never "ödendi", and not "rezerve" or "ayrıldı", which are for a time |
| taken, charged (money) | çekilmek | "kartından çekilecek", "bir şey çekilmedi" |
| paid back | iade edildi | |
| cancel | iptal etmek | |
| paused | duraklatıldı | |
| member / membership | üye / üyelik | |
| project / contribution | proje / katkı | |
| tip (in a record) | bahşiş | |
| connect / unlink | bağla / bağlantıyı kes | "Google Takvim bağlantısı kesilsin mi?" |
| block / unblock | engelle / engeli kaldır | |
| report (someone) | şikâyet et | |
| payouts | kazanç ödemeleri | plain "ödemeler" would read as what a customer pays |
| ratings | puanlar | |
| request | istek | |
| one-on-one | bire bir | two words; "birebir" means "identical" |
| terms / Privacy Policy | koşullar / Gizlilik İlkesi | |
| time zone | saat dilimi | |

The founder's English wording rules hold in Turkish too: before a call, money is "provizyonda" and never
"ödendi"; a call is never "ücretsiz"; a customer is never told a request was "reddedildi".

## How things are written

- **Nothing is ever attached to a blank.** Turkish endings change with the last vowel of the word, and a blank
  is filled with a raw name, so a blank always stands in its plain form with a separate word after it:
  "{host} ile", "{host} için", "{app} uygulaması", "{app} hesabın", "{app} web sitesinde",
  "{supportEmail} adresine", "{email} adresine", "{service} ile", "{service} üzerinden",
  "“{button}” düğmesine", "“{switch}” seçeneğini", "“{forgot}” bağlantısını". Never "{host}'la", "{app}'e".
- **A date the device writes** (`<when></when>`) is followed by "tarihinde" or "tarihindeki".
- **Names that are fixed words, not blanks, take their ending after an apostrophe:** "Google Takvim'i",
  "Outlook'u", "App Store'da", "Google Play'de", "Facebook'ta", "Chrome'da". The apostrophe is the straight one.
- **Quotation marks are “ ”.** A button or link that a sentence names is quoted with exactly its Turkish
  words. The link "Forgot password?" is “Şifreni mi unuttun?” wherever a sentence names it.
- **The names of the legal documents stay as the documents are named** ("Terms of Service"), after a colon,
  so they need no ending: "… şu belgeleri kabul etmiş olursun: <first>{first}</first> ve …". For a new
  version: "şu belgelerin güncellenmiş sürümlerini". The short names at the foot of a page are Turkish.
- "Google Takvim" and "Apple Takvim" as Google and Apple write them; "Outlook" stays.
- **The label of a tick box is written from the person's side, as a wish, and addresses nobody:**
  "Görüşmelerimden önce e-postayla hatırlatma gönderilsin", not "… gönder".
- **A plural has the two forms the tool asks for, with the same words in both,** because a Turkish noun
  stays singular after a number: `{n, plural, one {# dakika} other {# dakika}}`.
- A question to the person ends in the question word written apart: "Yeni misin?", "Gelmedi mi?".
- "şikâyet" keeps its circumflex.
- Three dots for "busy" are one sign, as in English: "Kaydediliyor…".
