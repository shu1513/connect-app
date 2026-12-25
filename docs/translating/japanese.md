# Japanese: how this app speaks

For whoever writes or checks the Japanese sentences in `src/words/ja/` (plan 171). The rules of every
language are in `plans/171-the-app-in-your-language.md`; this page is what is special to Japanese.
The choices here are Claude's, of 24 December 2026, until the founder or a native reader says otherwise.

## The voice

- **Polite です/ます, as Instagram and LINE write.** No heavy honorifics (no いたします, no でございます); one
  soft form where English says "please" ("もう一度お試しください", "ご連絡ください").
- **No あなた.** Japanese drops "you" and "your": "Your account" is 「アカウント」, "Your name" is 「名前」.
- **Buttons and titles are short, in the noun or plain form:** 「ログイン」「保存」「リンクを送信」「ホストになる」.
  Something in progress ends in 中 and the one sign "…": 「保存中…」.
- Short, whole sentences. No explaining text that English does not have.

## Words that are fixed

| English | Japanese | Why |
| --- | --- | --- |
| call | 通話 (ビデオ通話) | a video call that rings; never ミーティング or 会話 |
| one-on-one | 1対1 | 「1対1のプライベートなビデオ通話」 |
| host | ホスト | the role's name; 「ホストページ」「ホスト規約」; "Hosting" as a heading is 「ホスト活動」 |
| customer | ゲスト | the word Japanese apps pair with ホスト; お客様 cannot be said of oneself ("As a customer:") |
| account | アカウント | |
| sign in / sign up | ログイン / 登録 | 「アカウントを作成」 on the button |
| sign out | ログアウト | |
| email (the address) | メールアドレス | メール alone is the message |
| link | リンク | |
| second step | 2段階認証 | the code after the password; the app that makes it is 「認証アプリ」 |
| held (money, before it is taken) | 保留 (保留中) | the word card and wallet apps show for a pending charge; never 支払い済み, and never 予約 or 仮押さえ, which are for a time |
| taken (money) | 請求 (請求されます) | "nothing was charged" is 「請求はありませんでした」 |
| paid back | 返金 | |
| cancel (a held payment, a call) | キャンセル | 解約 is for ending a membership |
| member / membership | メンバー / メンバーシップ | as YouTube says it |
| project / contribution | プロジェクト / 支援 | the crowdfunding word; "Projects you support" is 「支援しているプロジェクト」 |
| tip (in a record) | チップ | |
| connect / unlink | 連携 / 連携を解除 | 「Google カレンダーとの連携を解除しますか？」 |
| subscribe (Apple Calendar) | 照会 | Apple's own word for a subscribed calendar, which the iPhone shows next |
| block / unblock | ブロック / ブロックを解除 | |
| ID | 本人確認 | the check; "Confirm your ID" is 「本人確認をする」, 「確認済み」/「未確認」 |
| payouts | 入金 | Stripe's own Japanese word, which a host sees in Stripe's forms |
| paused | 一時停止中 | |
| terms | 規約 | the foot's short names: 「利用規約」「支払い規約」「ホスト規約」 |
| time zone | タイムゾーン | |
| reminder / notifications | リマインダー / 通知 | |

The founder's English wording rules hold in Japanese too, and are written here as each part of the app
is moved: before a call, money is "held" (保留) and a card is "confirmed", never "paid"; a customer is never
told a request was "declined"; a call is never "free" (無料); the fee is named by what it is for.

## How things are written

- **Quotation marks are 「 」.** A button or link that a sentence names stands in them, with exactly the
  button's Japanese words: 「パスワードを忘れた場合」, 「アカウントを作成」. Where the English sentence has a
  blank for it ({button}, {switch}, {forgot}), the blank is kept and the app fills it in.
- **"Forgot password" is always quoted as 「パスワードを忘れた場合」**, the words of the link on the sign-in
  page (`forgotLink`). Only the page's own heading asks: 「パスワードをお忘れですか？」.
- **The app's name and a person's name stand in their plain form.** Only a particle follows a blank
  ("{app}のアカウント", "{service}でログイン"), never a suffix: "{app}のアプリ", not "{app}アプリ"; "{app}の中では",
  not "{app}内". A person's name gets さん, a separate word: "{host}さんとの通話", "{name}さん、ようこそ。".
- **The names of the legal documents stay as the documents are named** ("Terms of Service"): the documents
  themselves are in English. They are followed by a particle only: "…<first>{first}</first>に同意したことになります。".
  The short names at the foot of a page are Japanese.
- **The label of a tick box is written from the person's side, in the plain form:**
  「通話の前にリマインダーをメールで受け取る」; "I am 18 or older." is 「18歳以上です。」.
- **One plural form, `other`, and no space before the counter:** `{minutes, plural, other {#分}}`. Hours and
  minutes together have no space: 「1時間30分」.
- **Punctuation is always full-width:** 。 、 ： （ ） ？ and never the half-width , : ; ? ( ) in Japanese text,
  also in a label that the app follows with a value ("メールアドレス：", "ホストとして："). Half-width signs
  stay only inside blanks, marks, email addresses and Latin names. No space between Latin and Japanese
  letters, except "Google カレンダー", which Google writes that way, and around an email address in a
  sentence ("{supportEmail} までご連絡ください"). Apple's is "Appleカレンダー", Microsoft's "Outlookの予定表".
- **An email's subject starts with the app's name in 【 】**, as Japanese services write: 【{app}】パスワードの再設定.
- A date the device writes (`<when></when>`) is followed by a particle: "<when></when>に請求されます".
- Three dots for "busy" are one sign, as in English: 「保存中…」.
