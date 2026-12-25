# Simplified Chinese: how this app speaks

For whoever writes or checks the Simplified Chinese sentences in `src/words/zh-Hans/` (plan 171). The rules
of every language are in `plans/171-the-app-in-your-language.md`; this page is what is special to Simplified
Chinese. Traditional Chinese is a separate translation (`src/words/zh-Hant/`, `chinese-traditional.md`).
The choices here are Claude's, of 24 December 2026, until the founder or a native reader says otherwise.

## The voice

- **"你", never "您".** The app speaks to creators and their followers the way Instagram and Douyin do.
- **Mainland usage and vocabulary:** 账号, 密码, 登录, 视频通话, 邮箱, 链接, 应用.
- Short, whole sentences. "请" where the app asks the person to do something; not in front of every button.
- No explaining text that English does not have.

## Words that are fixed

| English | Chinese | Why |
| --- | --- | --- |
| call | 通话 (视频通话) | a video call that rings; never 会议, never 聊天 |
| host | 达人 | the role's name, the word Douyin and Xiaohongshu use for a creator: 成为达人, 达人主页, 达人协议. Not 主播 (a live broadcast), not 主持人 (a meeting) |
| customer | 客户 | |
| account | 账号 | never 帐号, never 账户 |
| sign in / sign up | 登录 / 注册 | "Create account" on the button is 创建账号 |
| sign out | 退出登录 | |
| email (the address) | 邮箱 | the message itself is 邮件; "write to" is 发邮件至 |
| link | 链接 | |
| confirm (an email address, an ID) | 验证 | 已验证 / 未验证; "confirm that you are 18" is 确认 |
| code / second step | 验证码 / 两步验证 | authenticator app: 身份验证器应用; backup code: 备用验证码 |
| held (money, before it is taken) | 预授权 | the banks' own word for a hold on a card; never 已付款 / 支付, and not 预留 or 预订, which are for a time |
| taken (money) | 扣款 | 将于 … 扣款, 未扣款 |
| paid back | 退回 | |
| cancel | 取消 | a held payment, a request, a call and a membership alike |
| member / membership | 会员 | one word for both, as Chinese apps have it: 你的会员 |
| project / contribution | 项目 / 赞助 | "Projects you support" is 你支持的项目; never 捐款 (a donation) |
| tip (in a record) | 打赏 | the word Chinese apps use for money given to a creator; not 小费 |
| connect (a calendar, Facebook) | 绑定 | "no longer connected" is 绑定已失效 |
| unlink | 解绑 | 解绑 Google 日历？ |
| block / unblock | 拉黑 / 取消拉黑 | as Instagram says it in Simplified Chinese |
| ID | 身份证件 | 验证身份证件; the page "Identity check" is 身份验证 |
| payouts | 提现 | Stripe's own word in Simplified Chinese |
| card | 银行卡 | covers credit and debit cards |
| book | 预约 | |
| follow | 关注 | 你关注的达人 |
| report | 举报 | |
| one-on-one | 一对一 | |
| paused | 已暂停 (a membership), 已被暂停 (an account) | |
| Hosting (the row and heading) | 达人中心 | |
| time zone | 时区 | |

The founder's English wording rules hold in Chinese too, and are written here as each part of the app is
moved: before a call, money is "held" (预授权), never "paid"; a customer is never told a request was
"declined"; a call is never "free" (never 免费); the fee is named by what it is for.

## How things are written

- **Full-width Chinese punctuation** in every sentence: ， 。 ： ； ？ ！ （ ） and 、 between the items of a
  list. Never the half-width signs of English next to Chinese text. `words:put` does not check this, so look.
- **Quotation marks are “ ”.** A button or link that a sentence names stands in them, with exactly the
  button's Chinese words: “忘记密码？”, “创建账号”. Where English has a blank for it ({button}, {switch},
  {forgot}) the blank is kept inside the marks. Every sentence that says "Forgot password" in plain words
  quotes `forgotLink` of the area `sign-in`, with its question mark: “忘记密码？”.
- **One space between Chinese text and a Latin word, a number, or a blank** that the app fills with a name,
  an address, an amount or a number: 绑定 Google 日历, 至少 12 个字符, 与 {host} 的通话, 每月 {amount}.
  **No space next to a full-width sign or a quotation mark:** {name}，请…, 点击“{button}”. No space around
  a mark whose words are Chinese (`我们的<privacy>隐私政策</privacy>说明了…`); one space around a mark that
  holds an English name (`同意 <first>{first}</first> 和 <second>{second}</second>`) and around
  `<when></when>`, where the device writes a date that begins with a number.
- **Names need no endings in Chinese,** so every blank stands in its plain form. The app's name stays
  "Creator Blvd" with a space on each side: 你的 {app} 账号.
- **The names of the legal documents stay as the documents are named** ("Terms of Service"): the documents
  themselves are in English. The short names at the foot of a page are Chinese (服务条款, 达人协议).
- "Google", "Facebook", "Instagram", "TikTok", "Safari", "Chrome", "Outlook", "Microsoft", "App Store",
  "Google Play" stay as they are. The calendars are "Google 日历" and "Apple 日历".
- **The label of a tick box is written from the person's side:** 通话前通过邮件提醒我, 我已年满 18 周岁。
- A sentence that accepts documents says 点击“{button}”即表示你同意 …, and for a new version 更新后的 ….
- **A plural has one form:** `{minutes, plural, other {# 分钟}}`, with a space after the number. An hour
  and minutes read "1 小时 30 分钟".
- Three dots for "busy" are one sign, as in English, after 正在…: 正在保存…
- "Press" and "tap" are both 点击.
