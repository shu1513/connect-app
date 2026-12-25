# Traditional Chinese: how this app speaks

For whoever writes or checks the Traditional Chinese sentences in `src/words/zh-Hant/` (plan 171). The rules
of every language are in `plans/171-the-app-in-your-language.md`; this page is what is special to Traditional Chinese.
The choices here are Claude's, of 24 December 2026, until the founder or a native reader says otherwise.

## The voice

- **Written for Taiwan first**, and also read in Hong Kong and Macau. Taiwan's words (帳號, 密碼, 登入, 網路,
  應用程式, 行事曆, 檢舉), never Simplified text turned character by character. Simplified Chinese is its own
  translation, in `src/words/zh-Hans/`.
- **「你」, never 「您」.** The app speaks to creators and their followers the way Instagram and TikTok do in Taiwan.
- Short, whole sentences. 「請」 where English says "please" and in front of a plain instruction; no stacked
  politeness (no 「敬請」, no 「煩請」).
- No explaining text that English does not have.

## Words that are fixed

| English | Traditional Chinese | Why |
| --- | --- | --- |
| call | 通話 | a call that rings; "video call" is 視訊通話; never 會議, never 對話 |
| one-on-one | 一對一 | 「一對一私人視訊通話」 |
| host | 主持人 | the role's name; 主持人頁面, 主持人協議; "Hosting" is 主持 |
| customer | 顧客 | |
| account | 帳號 | as Instagram in Taiwan; not 帳戶, not 賬號 |
| sign in / sign up | 登入 / 註冊 | 「建立帳號」 on the button |
| sign out | 登出 | |
| email | 電子郵件 | the address is 電子郵件地址; 「電子郵件」 alone on a short field label |
| password | 密碼 | |
| link | 連結 | |
| code / second step | 驗證碼 / 第二步驗證 | authenticator app: 驗證器應用程式; backup codes: 備用驗證碼 |
| confirm (an email address) | 確認 | |
| confirm (an ID) | 驗證 | 「驗證身分證件」, 「已驗證。」 |
| ID | 身分證件 | 身分, not 身份; the foot's "Identity check" is 身分驗證 |
| held (money, before it is taken) | 預授權 | the banks' own word for a pending card charge; never 已付款, and not 保留 or 預約, which are for a time |
| taken / charged (money) | 扣款 | 「將於…扣款」, 「不會扣款」 |
| paid back | 退回 | 「已退回你的卡片」 |
| cancel | 取消 | |
| book | 預約 | |
| request | 請求 | |
| member / membership | 會員 / 會員資格 | |
| project / contribution | 專案 / 贊助 | as crowdfunding sites in Taiwan say it; "Projects you support" is 你支持的專案 |
| tip (in a record) | 小費 | |
| connect / unlink | 連結 / 取消連結 | 「要取消連結 Google 日曆嗎？」; "no longer connected" is 已中斷連結 |
| block / unblock | 封鎖 / 解除封鎖 | |
| report (a person) | 檢舉 | |
| follow | 追蹤 | as Instagram in Taiwan |
| payouts | 撥款 | |
| rating | 評分 | |
| paused | 已暫停 | |
| terms | 條款 | the foot: 規範, 條款, 付款條款, 隱私權, 主持人協議, 版權與申訴 |
| Privacy Policy | 隱私權政策 | |
| calendar | 行事曆 | but "Google Calendar" is 「Google 日曆」, as Google writes it; Apple's is 「Apple 行事曆」; Outlook stays "Outlook" |

The founder's English wording rules hold in Traditional Chinese too, and are written here as each part of the
app is moved: before a call, money is 預授權 and never 已付款; a customer is never told a request was "declined";
a call is never 免費; the fee is named by what it is for.

## How things are written

- **Full-width punctuation** (，。：；？！（）), and the quotation marks **「 」** (inside them, 『 』). Never “ ” or " ".
- **A button or link that a sentence names stands in 「 」, with exactly the button's own words:** 「忘記密碼？」,
  「建立帳號」. Where the English sentence has a blank for it ({button}, {switch}, {forgot}), the blank is kept and
  the app fills it in. Several English sentences say "Forgot password" in plain words: they quote `forgotLink`
  of the area `sign-in`, 「忘記密碼？」, with its question mark.
- **One blank between Chinese and Latin letters, numbers or a blank**: 「連結 Google 日曆」, 「至少 12 個字元」,
  「正在開啟 {app}…」, 「與 {host} 的通話」. None beside full-width punctuation or 「 」: 「歡迎，{name}。」, 「移除「{app}」」.
- **The app's name and people's names need no ending.** Chinese has none, so `{app}`, `{host}`, `{name}` stand
  as they are; only the blank on each side is watched.
- **The names of the legal documents stay as the documents are named** ("Terms of Service"): the documents
  themselves are in English. They follow 「即表示你同意」 with a blank before the name and 「、」 or 「和」 between them.
  The short names at the foot of a page are Chinese.
- "Google", "Facebook", "Instagram", "TikTok", "YouTube", "Safari", "Chrome", "App Store", "Google Play" stay as they are.
- **The label of a tick box is written from the person's side, with 「我」:** 「通話前以電子郵件提醒我」,
  「我已年滿 18 歲。」.
- **A plural has one form:** `{n, plural, other {# 分鐘}}`. A length reads 「1 小時 30 分鐘」.
- **A date the device writes** (`<when></when>`) stands bare between two blanks: 「將於 <when></when> 扣款」,
  「用於你在 <when></when> 的通話」.
- Three dots for "busy" are one sign, as in English, not the doubled Chinese 「……」: 「儲存中…」.
- 稍候 is "wait a moment" (「請稍候…」); 稍後 is "later" (「請稍後再試」). 著作權 is the law's word in Taiwan; the
  foot says 版權, which Taiwan, Hong Kong and Macau all read.
