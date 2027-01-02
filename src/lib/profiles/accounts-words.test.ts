import { describe, expect, it } from "vitest";
import { ACCOUNTS_WORDS } from "@/lib/home/accounts-words";
import { APP_NAME } from "@/lib/home/app-name";
import { Refusal } from "@/lib/home/refusal";
import { say } from "@/lib/home/say";
import { connectYouTubeSaid, introOutcomeSaid, INTRO_WORDS, needsSignInAppSaid } from "@/lib/intro/words";
import { INTRO_VIDEO_WORDS } from "@/lib/intro/intro-words";
import { POST_WORDS, slideSaid, slideWords } from "@/lib/posts/words";
import { VIDEO_WORDS } from "@/lib/posts/video-words";
import { AREAS } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { ACCOUNTS_REFUSALS } from "./accounts-refusals";
import { ACCOUNTS_TERMS } from "./accounts-terms";
import { ACCOUNT_WORDS } from "./hosting-words";

/**
 * A host's accounts, connecting one, her intro video and her videos as posts
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3e): the sentences moved into words objects say in
 * English what the screens said before, to the letter, and a translation may put its blanks in any order.
 */
describe("her accounts, in English as before (the area \"accounts\")", () => {
  it("the list and its buttons, to the letter", () => {
    expect(ACCOUNT_WORDS.title).toBe("My social media accounts");
    expect(ACCOUNT_WORDS.none).toBe("Connecting an account is not possible at the moment. Please try again later, or write to us.");
    expect(ACCOUNT_WORDS.introApp).toBe(`You connect an account on ${APP_NAME}'s website, under "Hosting".`);
    expect(ACCOUNT_WORDS.confirmed).toBe("Confirmed. It is shown on your page.");
    expect(ACCOUNT_WORDS.confirmedNotShown).toBe("Confirmed. Shown on your page once the channel has a public video.");
    expect(ACCOUNT_WORDS.onWebsiteOnly).toBe(`An account is connected on ${APP_NAME}'s website, under "Hosting", by signing in at the network. Nothing is typed here any more.`);
    expect(ACCOUNT_WORDS.confirmedByHand).toBe("Confirmed. It is shown on your page. It does not count toward your page going live: for that, connect an Instagram, TikTok or YouTube account by signing in.");
    expect(ACCOUNT_WORDS.remove).toBe("Unlink");
    expect(ACCOUNT_WORDS.disconnectAsk("TikTok")).toBe("Unlink TikTok?");
    expect(ACCOUNT_WORDS.photoWentToo).toBe("Your photo came from that account, so it was removed too.");
    expect(ACCOUNT_WORDS.asHeading).toBe("Use as my heading");
    expect(ACCOUNT_WORDS.isHeading).toBe("This account is your heading: it stands under your name wherever people find or book you, and first on your page.");
    expect(ACCOUNT_WORDS.headingChanged).toBe("Done. That account is now your heading.");
    expect(ACCOUNT_WORDS.removed).toBe("That account is no longer on your profile.");
    expect(ACCOUNT_WORDS.connectYouTube).toBe("Connect my YouTube");
    expect(ACCOUNT_WORDS.connectTikTok).toBe("Connect my TikTok");
    expect(ACCOUNT_WORDS.connectInstagram).toBe("Connect my Instagram");
    expect(ACCOUNT_WORDS.needsProfile).toBe("You do not have a host profile yet.");
    // A screen reader's line for "Unlink" was the word, the network and the name in a row: the same as one sentence.
    expect(say(ACCOUNTS_WORDS.unlinkSays, { account: "Instagram @anna" }, "en")).toBe("Unlink Instagram @anna");
  });

  it("what the phone apps say by themselves, to the letter", () => {
    expect(ACCOUNTS_WORDS.noneYet).toBe("None yet.");
    expect(ACCOUNTS_WORDS.myAccounts).toBe("My accounts");
    expect(ACCOUNTS_WORDS.howToConnect).toBe("How to connect an account");
    expect(ACCOUNTS_WORDS.applyFirst).toBe("You can connect an account once you have applied to host.");
    expect(ACCOUNTS_WORDS.notKnown).toBe("We could not tell whether that was done. Look at what the screen shows now.");
  });

  it("what a return page says after a sign-in, to the letter, for each network", () => {
    for (const network of ["Instagram", "TikTok", "YouTube"]) {
      expect(say(ACCOUNTS_WORDS.off, { network }, "en")).toBe(`Connecting with ${network} is not switched on yet.`);
      expect(say(ACCOUNTS_WORDS.notConnected, { network }, "en")).toBe(`${network} was not connected. Nothing was changed. Please try again.`);
      expect(say(ACCOUNTS_WORDS.tryLater, { network }, "en")).toBe(`We could not connect ${network} right now. Please try again later.`);
      expect(say(ACCOUNTS_WORDS.saidNo, { network }, "en")).toBe(`You did not connect ${network}. Nothing was changed.`);
      expect(say(ACCOUNTS_WORDS.nowConfirmed, { network, name: "anna" }, "en")).toBe(`${network} @anna is confirmed.`);
    }
    expect(ACCOUNTS_WORDS.tooManyShared).toBe("You shared more Instagram accounts than we can look through. Nothing was changed. Please try again and share only one.");
    expect(ACCOUNTS_WORDS.nameNotShared).toBe("TikTok did not share your account's name with us. Nothing was changed. Please try again and leave both switches on at TikTok.");
    expect(ACCOUNTS_WORDS.channelNotShared).toBe("Google did not share your YouTube channel with us. Nothing was changed. Please try again and leave the YouTube box ticked on Google's screen.");
    expect(ACCOUNTS_WORDS.noChannel).toBe("That Google account has no YouTube channel. Nothing was changed. Please try again and choose the account your channel belongs to.");
    expect(say(ACCOUNTS_WORDS.noName, { app: APP_NAME }, "en")).toBe(
      `We could not use your channel's @name: ${APP_NAME} can keep a name of 3 to 30 English letters, digits, dots, dashes and underscores. Nothing was changed. Please write to us.`,
    );
  });

  it("\"confirmed\" with the line about her videos is the two halves a screen used to put together", () => {
    const whole = say(ACCOUNTS_WORDS.nowConfirmedWithVideos, { network: "YouTube", name: "anna", app: APP_NAME }, "en");
    expect(whole).toBe(`${say(ACCOUNTS_WORDS.nowConfirmed, { network: "YouTube", name: "anna" }, "en")}${POST_WORDS.onFromNow("YouTube")}`);
    expect(whole).toBe(`YouTube @anna is confirmed. Your new YouTube videos will now appear on your ${APP_NAME} page by themselves, and hosts you book see your newest videos. You can switch that off in Hosting, under the account.`);
  });

  it("someone whose videos are no posts is told that the hosts they book see them (plans/205: on by default)", () => {
    expect(say(ACCOUNTS_WORDS.nowConfirmedBooked, { network: "YouTube", name: "sam" }, "en")).toBe("YouTube @sam is confirmed. Hosts you book now see your newest YouTube videos. You can switch that off in Hosting, under the account.");
  });

  it("a translation may put the network and the name in another order", () => {
    const made = { ...ACCOUNTS_WORDS, nowConfirmed: "@{name} ({network}): bestätigt.", connect: "{network} verbinden", unlinkAsk: "{network} trennen?" } as unknown as typeof ACCOUNTS_WORDS;
    expect(say(made.nowConfirmed, { network: "TikTok", name: "anna" }, "de")).toBe("@anna (TikTok): bestätigt.");
    expect(say(made.unlinkAsk, { network: "TikTok" }, "de")).toBe("TikTok trennen?");
    expect(connectYouTubeSaid(made, "de")).toBe("YouTube verbinden");
  });

  it("holds sentences only, and nothing a phone store forbids", () => {
    for (const area of ["accounts", "accounts-terms", "accounts-refusals", "intro", "videos"] as const) {
      for (const sentence of Object.values(AREAS[area])) {
        expect(typeof sentence).toBe("string");
        for (const word of ["project", "contribut", "diary", " tip", "donat"]) expect((sentence as string).toLowerCase()).not.toContain(word);
      }
    }
  });
});

describe("the texts before connecting an account (the area \"accounts-terms\"), to the letter", () => {
  it("say what they said", () => {
    expect(ACCOUNT_WORDS.connectYouTubeWords).toBe(
      `You sign in at Google and allow ${APP_NAME} to see your YouTube account, and your channel is confirmed at once. Google's screen says we can "view your YouTube account"; we read which channel is yours, its number and its @name, and nothing else. We cannot post, change or delete anything, and we never see your password.`,
    );
    expect(ACCOUNT_WORDS.connectYouTubeWords).toBe(say(ACCOUNTS_TERMS.youtube, { app: APP_NAME }, "en"));
    expect(ACCOUNTS_TERMS.tiktok).toBe("You sign in at TikTok, and your account is confirmed at once. We never see your TikTok password.");
    expect(ACCOUNTS_TERMS.instagram).toBe(
      "You sign in at Meta and share the account with us. On Meta's first screen you can choose \"Continue with Instagram\" and use your Instagram name and password: you need no Facebook account and no Facebook Page. Meta will then ask you to pick a business portfolio and the account to share; share only the one for your page. Meta's screen says we can \"access profile and posts\"; we read the account's number and name and nothing else. We never see your password.",
    );
    expect(ACCOUNTS_TERMS.instagramKind).toBe(
      "Instagram lets only Creator and Business accounts sign in to other services. If yours is a personal account, you can switch it for free in about a minute: in the Instagram app, open your settings, then \"Account type and tools\", then \"Switch to professional account\", and choose \"Creator\". You keep your followers, your posts and your name.",
    );
    expect(ACCOUNT_WORDS.connectTikTokWords).toBe(ACCOUNTS_TERMS.tiktok);
    expect(ACCOUNT_WORDS.connectInstagramWords).toBe(ACCOUNTS_TERMS.instagram);
    expect(ACCOUNT_WORDS.instagramKind).toBe(ACCOUNTS_TERMS.instagramKind);
  });
});

describe("what a step on an account is refused with (the area \"accounts-refusals\")", () => {
  it("to the letter", () => {
    expect(ACCOUNTS_REFUSALS.lastConfirmed).toBe("Your page needs one confirmed Instagram, TikTok or YouTube account. Connect another one first, or write to us.");
    expect(ACCOUNTS_REFUSALS.takenByAnother).toBe("That account is already confirmed for another person. If it is yours, write to us.");
    expect(ACCOUNTS_REFUSALS.cannotNow).toBe("Your account cannot do this at the moment. Nothing was changed.");
    expect(ACCOUNTS_REFUSALS.signInNotTheOne).toBe("Your profile changed in the meantime. Nothing was changed. Please start again.");
    expect(ACCOUNTS_REFUSALS.noInstagramShared).toBe("Meta did not share an Instagram account with us. Nothing was changed. It must be a Creator or Business account.");
    expect(ACCOUNTS_REFUSALS.severalInstagramShared).toBe("You shared more than one Instagram account. Nothing was changed. Please try again and share only one.");
    expect(ACCOUNTS_REFUSALS.gone).toBe("That account is no longer on your profile.");
    expect(ACCOUNTS_REFUSALS.headingMustCount).toBe("Only an Instagram, TikTok or YouTube account that we confirmed automatically can be your heading.");
  });

  it("a refusal that names the company says it as before, and is found again by the screen that shows it", () => {
    for (const company of ["Google", "TikTok", "Meta"]) {
      const refusal = new Refusal(ACCOUNTS_REFUSALS.answerNotRead, { company });
      expect(refusal.message).toBe(`${company}'s answer could not be read. Nothing was changed.`);
      expect(refusalSaid(refusal, "en")).toBe(refusal.message);
    }
    expect(refusalSaid(new Refusal(ACCOUNTS_REFUSALS.lastConfirmed), "en")).toBe(ACCOUNTS_REFUSALS.lastConfirmed);
  });
});

describe("her intro video (the area \"intro\")", () => {
  it("what a press on \"Save\" answers, to the letter", () => {
    expect(INTRO_WORDS.outcome("saved", "anna")).toBe("Saved. Your intro video is on your page now.");
    expect(INTRO_WORDS.outcome("bad_link", "anna")).toBe('That is not a link to a YouTube video. Paste the link from YouTube\'s "Share" button.');
    expect(INTRO_WORDS.outcome("no_channel", "anna")).toBe("Connect your YouTube channel first.");
    expect(INTRO_WORDS.outcome("needs_sign_in", "anna")).toBe('Press "Connect my YouTube" once more. Then save your video.');
    expect(INTRO_WORDS.outcome("no_video", "anna")).toBe('We could not find this video. If it is private, set it to "Unlisted" or "Public" at YouTube.');
    expect(INTRO_WORDS.outcome("other_channel", "anna")).toBe("This video is not from your YouTube channel @anna. Paste a link to a video from that channel.");
    expect(INTRO_WORDS.outcome("no_embedding", "anna")).toBe('YouTube does not let this video play on other sites. In YouTube Studio, open the video and tick "Allow embedding".');
    expect(INTRO_WORDS.outcome("for_kids", "anna")).toBe('This video is marked "made for kids" at YouTube. It cannot be your intro video.');
    expect(INTRO_WORDS.outcome("taken_down", "anna")).toBe(`This video was taken down by ${APP_NAME}. It cannot be your intro video.`);
    expect(INTRO_WORDS.outcome("limit", "anna")).toBe("You have tried too often. Please try again in an hour.");
    expect(INTRO_WORDS.outcome("not_open", "anna")).toBe("Intro videos are not open yet.");
    expect(INTRO_WORDS.outcome("try_later", "anna")).toBe("We could not ask YouTube right now. Please try again later.");
  });

  it("the part on her Hosting page and on her own page, to the letter", () => {
    expect(INTRO_WORDS.title).toBe("My intro video");
    expect(INTRO_WORDS.linkLabel).toBe("Link to a YouTube video from my channel");
    expect(INTRO_WORDS.linkHint).toBe("It can be public or unlisted.");
    expect(INTRO_WORDS.save).toBe("Save");
    expect(INTRO_WORDS.remove).toBe("Remove");
    expect(INTRO_WORDS.isSet).toBe("Your intro video is on your page.");
    expect(INTRO_WORDS.seePage).toBe("See my page");
    expect(INTRO_WORDS.connectFirst).toBe("Connect your YouTube channel first.");
    expect(INTRO_WORDS.connectNotOpen).toBe("Connecting YouTube is not open yet.");
    expect(INTRO_WORDS.notOpen).toBe("Not open yet.");
    expect(INTRO_WORDS.removed).toBe("Removed. Your page shows no intro video.");
    expect(INTRO_WORDS.play("Anna")).toBe("Play Anna's intro video");
    expect(INTRO_WORDS.frameTitle("Anna")).toBe("Anna's intro video");
    expect(INTRO_WORDS.ownCannotPlay).toBe("Your intro video cannot be played. Choose another one on your Hosting page.");
    expect(INTRO_WORDS.toHosting).toBe("Hosting");
    expect(INTRO_WORDS.ownCannotPlayApp).toBe('Your intro video cannot be played. Choose another one under "Hosting", "My accounts".');
    expect(INTRO_WORDS.needsSignInApp).toBe(`On ${APP_NAME}'s website, under "Hosting", press "Connect my YouTube" once more. Then save your video here.`);
    expect(INTRO_WORDS.connectFirstApp).toBe(`Connect your YouTube channel first, on ${APP_NAME}'s website, under "Hosting".`);
  });

  it("a translation names the button as its own screen says it, and may move the blanks", () => {
    const accounts = { connect: "{network} verbinden" } as unknown as Pick<typeof ACCOUNTS_WORDS, "connect">;
    const made = { ...INTRO_VIDEO_WORDS, needsSignIn: "Dann speichern. Zuerst: „{button}“.", otherChannel: "@{name}: nicht dein Kanal.", needsSignInApp: "„{button}“ auf der Website von {app}." } as unknown as typeof INTRO_VIDEO_WORDS;
    expect(introOutcomeSaid("needs_sign_in", "anna", made, accounts, "de")).toBe("Dann speichern. Zuerst: „YouTube verbinden“.");
    expect(introOutcomeSaid("other_channel", "anna", made, accounts, "de")).toBe("@anna: nicht dein Kanal.");
    // A sentence that still waits keeps the button's ENGLISH name: never 'Press "YouTube verbinden" once more.'
    expect(introOutcomeSaid("needs_sign_in", "anna", INTRO_VIDEO_WORDS, accounts, "de")).toBe('Press "Connect my YouTube" once more. Then save your video.');
    expect(needsSignInAppSaid(INTRO_VIDEO_WORDS, accounts, "de")).toBe(INTRO_WORDS.needsSignInApp);
    expect(needsSignInAppSaid(made, accounts, "de")).toBe(`„YouTube verbinden“ auf der Website von ${APP_NAME}.`);
  });
});

describe("her videos as posts (the area \"videos\")", () => {
  it("the section on her page and the slide under an account, to the letter", () => {
    expect(POST_WORDS.title("Anna")).toBe("New from Anna");
    expect(POST_WORDS.cookies("YouTube")).toBe("Playing loads YouTube's player. YouTube sets its own cookies.");
    expect(POST_WORDS.play("My day")).toBe("Play: My day");
    expect(POST_WORDS.more).toBe("Show more");
    expect(POST_WORDS.report).toBe("Report");
    expect(POST_WORDS.hide).toBe("Hide");
    expect(POST_WORDS.showAgain).toBe("Show again");
    expect(POST_WORDS.hiddenNote).toBe("Hidden. Only I see this.");
    expect(POST_WORDS.ownNote).toBe("Only I see the buttons under each video.");
    expect(POST_WORDS.hiddenDone).toBe(`Done. That video is hidden on ${APP_NAME}.`);
    expect(POST_WORDS.shownDone).toBe("Done. That video is shown again.");
    expect(POST_WORDS.heldDone).toBe(`That video is not shown on ${APP_NAME}, because of a word in its title. Change the title on the network and it shows again by itself.`);
    // One slide since plans/205-one-videos-slide.md (the founder, 1 January 2027: "Show my Youtube videos").
    expect(POST_WORDS.slide("YouTube")).toBe("Show my YouTube videos");
    expect(POST_WORDS.slideOnBooked("YouTube")).toBe("Hosts you book see your newest YouTube videos.");
    expect(POST_WORDS.slideOn("YouTube")).toBe(`On. Your new YouTube videos appear on your ${APP_NAME} page by themselves, and play in YouTube's own player. Switch this off and they are removed from ${APP_NAME} at once.`);
    expect(POST_WORDS.failing("YouTube")).toBe("We have not been able to read your YouTube channel for a few days, so no new videos are added. If you closed or moved the channel, remove it here and add your channel again.");
    expect(POST_WORDS.aboutVideo).toBe("Tell us what is wrong with this video. Only our team reads this.");
  });

  it("what moving the slide answers, to the letter", () => {
    expect(slideWords("on", "YouTube", "anna")).toBe(`Done. Your new YouTube videos will appear on your ${APP_NAME} page.`);
    expect(slideWords("off", "YouTube", "anna")).toBe(`Done. Your YouTube videos are no longer shown on ${APP_NAME}.`);
    expect(slideWords("sign_in", "YouTube", "anna")).toBe(
      `Before we show the videos of @anna, we need to see once more that the channel is yours. Press "Connect my YouTube" on ${APP_NAME}'s website, under "Hosting", and sign in once. Your videos are shown from then on.`,
    );
    expect(slideWords("sign_in", "YouTube", "anna", false)).toBe(
      "Before we show the videos of @anna, we need to see once more that the channel is yours, by a sign-in at YouTube. That is not possible at the moment. Please try again later, or write to us.",
    );
    expect(slideWords("gone", "YouTube", "anna")).toBe("This made no change. Look at the account below to see where it stands.");
    expect(slideWords("taken", "YouTube", "anna")).toBe("The videos of that channel are shown for another host already. If the channel is yours, write to us.");
    expect(slideWords("anything else", "YouTube", "anna")).toBe("We could not do that right now. Please try again in a few minutes.");
    // A word the code reads is never taken for an outcome of its own.
    expect(slideWords("toString", "YouTube", "anna")).toBe("We could not do that right now. Please try again in a few minutes.");
  });

  it("a translation may put the channel, the network and the button in another order", () => {
    const made = { ...VIDEO_WORDS, slideNowOn: "{app}: neue Videos von {network} erscheinen.", slideSignIn: "„{button}“ drücken ({app}), dann zeigen wir @{name}." } as unknown as typeof VIDEO_WORDS;
    const accounts = { connect: "{network} verbinden" } as unknown as Pick<typeof ACCOUNTS_WORDS, "connect">;
    expect(slideSaid("on", "TikTok", "anna", true, made, accounts, "de")).toBe(`${APP_NAME}: neue Videos von TikTok erscheinen.`);
    expect(slideSaid("sign_in", "YouTube", "anna", true, made, accounts, "de")).toBe(`„YouTube verbinden“ drücken (${APP_NAME}), dann zeigen wir @anna.`);
    // A sentence that still waits keeps the button's ENGLISH name.
    expect(slideSaid("sign_in", "YouTube", "anna", true, VIDEO_WORDS, accounts, "de")).toBe(slideWords("sign_in", "YouTube", "anna"));
  });
});
