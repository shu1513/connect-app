import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACCOUNTS_WORDS } from "@/lib/home/accounts-words";
import { APP_NAME } from "@/lib/home/app-name";
import { APP_WORDS } from "@/lib/home/app-words";
import { CARDS_WORDS } from "@/lib/home/cards-words";
import { ID_CHECK_WORDS } from "@/lib/home/id-check-words";
import { PHOTO_PART_WORDS } from "@/lib/home/photo-words";
import { say } from "@/lib/home/say";
import { sentencesOf } from "@/lib/home/translated";
import { PICTURE } from "@/lib/projects/rules";
import { AREAS } from "@/words/areas";
import { ACCOUNTS_REFUSALS } from "./accounts-refusals";
import type { PhotoOutcome, PhotoResult } from "./photo";
import { PHOTO_REFUSALS } from "./photo-refusals";
import { PHOTO, type PhotoSource } from "./photo-rules";
import { PHOTO_TERMS } from "./photo-terms";
import { ENGLISH_NOTICE, noticeIn, PHOTO_WORDS, photoNotice, reasonSaid, type NoticeSaid } from "./photo-words";

// The photo part, which the Hosting page and the Account page both show, to a host and to someone with no host profile
// (plans/129). Its sentences stand in the areas "photo", "photo-terms" and "photo-refusals" since plans/171, piece 3f.
const page = readFileSync("src/components/photo-part.tsx", "utf8");
const P = PHOTO_PART_WORDS;
const app = (sentence: string) => say(sentence, { app: APP_NAME }, "en");

describe("a host's photo, as the website and the app both say it", () => {
  it("the part's sentences, in English as before, to the letter", () => {
    expect(P.title).toBe("My photo");
    expect(app(P.locked)).toBe(`Your photo was removed by ${APP_NAME}, and you cannot choose another one. If you have questions, write to us.`);
    expect(PHOTO_WORDS.locked).toBe(app(P.locked));
    expect(P.none).toBe("You have no photo yet. Your page shows the first letter of your name.");
    expect(P.fromPictures).toBe("Choose from my pictures");
    expect(P.fromCamera).toBe("Take a picture");
    expect([PHOTO_WORDS.useInstagram, PHOTO_WORDS.useTikTok, PHOTO_WORDS.useYouTube]).toEqual(["Use my Instagram photo", "Use my TikTok photo", "Use my YouTube photo"]);
    expect(P.update).toBe("Update");
    expect(P.upload).toBe("Upload a photo");
    expect(P.removed).toBe("Your photo was removed.");
    expect(P.noneToRemove).toBe("You have no photo to remove.");
    expect(P.wentWrong).toBe("Something went wrong. Your photo was not changed. Please try again.");
    expect(app(P.tiktokOnWebsite)).toBe(`Using your TikTok profile picture is done on ${APP_NAME}'s website for now, under "Hosting".`);
    expect(app(P.tiktokOnWebsiteAccount)).toBe(`Using your TikTok profile picture is done on ${APP_NAME}'s website for now, on your Account page.`);
    expect(app(P.connectOnWebsite)).toBe(`To use your Instagram, TikTok or YouTube picture, connect the account on ${APP_NAME}'s website first, on your Account page.`);
    expect(P.openOwn).toBe("Add, change or remove my photo");
    expect(P.openAccounts).toBe("My connected accounts");
    // Three that were glued from pieces on the page and in the door, each reading whole now.
    expect([P.uploadFirst, P.uploadAnother]).toEqual(["Upload a picture (JPEG, PNG or WebP, up to 10 MB)", "Upload another picture (JPEG, PNG or WebP, up to 10 MB)"]);
    expect([P.noneLetter, P.noneLetterForHosts]).toEqual(["You have no photo yet. Your page shows this letter.", "You have no photo yet. Hosts see this letter."]);
    expect(say(P.from, { network: "Instagram", name: "anna" }, "en")).toBe("From Instagram @anna.");
    // The page of the website someone ends on after TikTok, from the phone app: its own sentence, and the ID check's three.
    expect(app(P.doneWords)).toBe(`Return to the ${APP_NAME} app. You can close this page.`);
    expect([app(ID_CHECK_WORDS.done.tab), ID_CHECK_WORDS.done.title, app(ID_CHECK_WORDS.done.button)]).toEqual([`Back to ${APP_NAME}`, "Thank you", `Return to the ${APP_NAME} app`]);
  });

  it("what a step is refused with, and what the phone apps say by themselves, to the letter", () => {
    expect(PHOTO_REFUSALS.chooseAccount).toBe("Choose one of your confirmed accounts.");
    expect(PHOTO_REFUSALS.choosePicture).toBe("Please choose a picture.");
    expect(PHOTO_REFUSALS.tooLarge).toBe("A picture can be up to 10 MB.");
    expect(PHOTO_REFUSALS.unreadable).toBe("The upload could not be read. Please try again.");
    expect(PHOTO_REFUSALS.chooseOne).toBe("Please choose one picture.");
    expect(PHOTO_WORDS.needsProfile).toBe("You do not have a host profile yet.");
    expect(P.app.applyFirst).toBe("You can choose a photo here once you have applied to host.");
    expect(P.app.removeAsk).toBe("Remove your photo?");
    expect(P.app.noPicture).toBe("The phone did not hand over a picture. Nothing was sent. Please try again.");
    expect(P.app.left).toBe("You left this screen before the picture was ready. Nothing was sent.");
    expect(P.app.noTikTok).toBe("TikTok's page could not be opened on this phone. Nothing was changed. Please try again.");
    expect(app(P.app.noCamera)).toBe(`${APP_NAME} may not use the camera on this phone. You can allow it in the phone's settings, or choose a picture you already have.`);
    // Small words the photo screen reads from the area they stand in already (a sentence stands once).
    expect([APP_WORDS.notNow, CARDS_WORDS.remove, CARDS_WORDS.app.notKnown]).toEqual(["Not now", "Remove", "We could not tell whether that was done. Look at what the screen shows now before you try again."]);
    expect(say(ACCOUNTS_WORDS.unlinkSays, { account: "Instagram @anna" }, "en")).toBe("Unlink Instagram @anna");
  });

  it("the website's page, its upload address, its steps and the door read them in the reader's language", () => {
    for (const piece of ["{own.locked}", "own.use(NETWORKS.instagram.label)", "own.use(NETWORKS.tiktok.label)", "own.use(NETWORKS.youtube.label)", "own.photo.update", "{photo ? own.photo.uploadAnother : own.photo.uploadFirst}", "{own.photo.upload}", "{own.remove}"]) expect(page).toContain(piece);
    const upload = readFileSync("src/app/photo/route.ts", "utf8");
    for (const piece of ["refusals.choosePicture", "refusals.tooLarge", "PHOTO_REFUSALS.unreadable", "PHOTO_REFUSALS.chooseOne", 'words(language, "photo").wentWrong', 'photoNotice(result, "upload", language)']) expect(upload).toContain(piece);
    const actions = readFileSync("src/app/host/actions.ts", "utf8");
    for (const piece of ["new ProfileError(PHOTO_REFUSALS.chooseAccount)", "photoNotice(await takePhoto({ userId: user.id, network }), network, language)"]) expect(actions).toContain(piece);
    // The door: the upload, the other buttons, and "Remove" on the Account screen, each in the asker's language.
    expect(readFileSync("src/lib/app-door/photo-upload.ts", "utf8")).toContain('photoNotice(result, "upload", language)');
    expect(readFileSync("src/app/api/app/hosting/photo/[step]/route.ts", "utf8")).toContain("photoNotice(await takePhoto({ userId: me.id, network: step }), step, language)");
    expect(readFileSync("src/app/api/app/account/photo/remove/route.ts", "utf8")).toContain('words(asked.language, "photo")');
    // No sentence of the photo is written in a page, a step or a door file any more.
    for (const file of ["src/components/photo-part.tsx", "src/app/photo/route.ts", "src/app/photo/done/page.tsx", "src/lib/app-door/photo-upload.ts", "src/app/api/app/hosting/photo/[step]/route.ts", "src/app/api/app/hosting/photo/route.ts", "src/app/api/app/account/photo/remove/route.ts", "src/lib/profiles/tiktok-photo.ts"]) {
      // (Without its comments, which name the buttons. As the code would write a sentence: inside quotes, or bare between two tags.)
      const source = readFileSync(file, "utf8").split("\n").filter((line) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(line)).join("\n");
      for (const written of ['"Your photo was removed', '"You have no photo', "`You have no photo", '"Upload a', '"Use my ', '"Update"', 'Nothing was changed."', '"Please choose', '"A picture can be', "`Return to the", ">Thank you<", "\n              Remove\n", "\n          Upload a photo\n"]) expect(source, `${file}: ${written}`).not.toContain(written);
    }
  });

  it("no words of explanation stand in the photo part, on the website or in the app (the founder, 15 December 2026)", () => {
    for (const piece of ["We make our own copy", "checking service", "Your photo stays as it is", "fetches your profile picture again", "tries in 24 hours", "in a circle"]) {
      expect(page).not.toContain(piece);
      expect(readFileSync("src/app/account/page.tsx", "utf8")).not.toContain(piece);
      expect(sentencesOf(P).map((one) => one.english).join(" ")).not.toContain(piece);
    }
    const hosting = readFileSync("src/lib/app-door/hosting.ts", "utf8");
    // (Nobody reads a sentence above the photo in the apps: a host since 15 December 2026, everyone else since
    // 16 December 2026, the founder both times. The website still says who sees the photo and the accounts, below.)
    expect(hosting).toContain('intro: "",');
    // No date beside the photo, in the apps or on the website (the founder, 16 December 2026).
    expect(hosting).toContain('photo.network === "upload" ? [] : [own.from(label(photo.network), String(photo.sourceNameKey))],');
    expect(page).not.toContain("LocalTime");
    expect(hosting).toContain("after: null,");
  });

  it("the yes before the first photo names the companies the privacy page names, and is an area of its own", () => {
    const privacy = readFileSync("src/legal/documents/privacy-policy/2026-11-20.ts", "utf8");
    expect(privacy).toContain("OpenAI, Microsoft (Azure AI Content Safety), Sightengine");
    for (const company of ["OpenAI", "Microsoft (Azure AI Content Safety)", "Sightengine"]) expect(PHOTO_TERMS.consent).toContain(company);
    expect(PHOTO_TERMS.consent).toContain("without your name");
    // To the letter, as before.
    expect(PHOTO_TERMS).toEqual({
      title: "Before my photo is checked",
      consent:
        "Before anyone sees your photo, our copy of it is checked automatically, to keep out pictures that break the rules. For that check our copy is sent, without your name or anything else about you, to these companies: OpenAI, Microsoft (Azure AI Content Safety) and Sightengine. Do you agree to that?",
      agree: "I agree",
    });
    expect(AREAS["photo-terms"]).toBe(PHOTO_TERMS);
    // The door sends it from that area, with the apps' own "Not now" as the other answer.
    expect(readFileSync("src/lib/app-door/hosting.ts", "utf8")).toContain("consent: { title: own.terms.title, words: own.terms.consent, agree: own.terms.agree, no: own.notNow },");
    // The phone apps carry the area "photo" and neither of the two the server alone says.
    const carried = readFileSync("mobile/src/lib/words.ts", "utf8");
    expect(carried).toContain("photo: PHOTO_PART_WORDS,");
    for (const file of ["photo-terms", "photo-refusals"]) expect(carried).not.toContain(`profiles/${file}`);
  });

  it("the photo of someone with no host profile: the same part as a host's, with its own sentences, to the letter (plans/129)", () => {
    expect(P.whoSees).toBe("Hosts you ask for a call see your photo beside your name, and so do hosts you follow.");
    // Hosts see the name of a connected account (the founder, 15 December 2026; plans/132): said before connecting and while one is connected.
    expect(P.whoSeesWithAccounts).toBe("Hosts you ask for a call see your photo and your connected accounts beside your name, and so do hosts you follow.");
    expect(P.whoSeesAccounts).toBe("Hosts you ask for a call see your connected accounts beside your name, and so do hosts you follow.");
    const account = readFileSync("src/app/account/page.tsx", "utf8");
    // One part for everyone, on the Account page alone, under the photo at its top (the founder, 1 January 2027:
    // "My account only"). The Account page says whether the person is a host.
    expect(account).toContain('<TopPhoto userId={user.id} name={hostProfile?.displayName ?? user.name} said={photoSaid} open={saidAtPhoto(query)} host={Boolean(hostProfile)} label={web.photoTitle} gone={query.gone === "1"} />');
    expect(readFileSync("src/components/top-photo.tsx", "utf8")).toContain("<PhotoPart userId={userId} said={said} host={host} justRemoved={gone && !photo} />");
    // The Hosting page shows her photo without a camera, as a link to the Account page, and has no photo part.
    const hosting = readFileSync("src/app/host/page.tsx", "utf8");
    expect(hosting).toContain('<Link href="/account?at=photo#photo"');
    expect(hosting).not.toMatch(/PhotoPart|TopPhoto/);
    // Who sees it is said to someone with no host profile only (a host's photo is on her public page).
    // It names the accounts too once the person has connected one (plans/132; plans/206: the accounts themselves stand further down the page).
    expect(page).toContain("{!host && <p className=\"mt-2 text-sm opacity-70\">{connectedCount > 0 ? own.photo.whoSeesWithAccounts : own.photo.whoSees}</p>}");
    expect(page).toContain("{connectedCount > 0 && <p className=\"mt-2 text-sm opacity-70\">{own.photo.whoSeesAccounts}</p>}");
    // ("Your page now shows this letter" is a host's sentence: someone with no host profile has no page.)
    expect(page).toContain("justRemoved && host ? own.photo.letterInstead : host ? own.photo.noneLetter : own.photo.noneLetterForHosts");
    const actions = readFileSync("src/app/account/actions.ts", "utf8");
    for (const piece of ["said.removed : said.noneToRemove", "notice = said.wentWrong;"]) expect(actions).toContain(piece);
    // What only the app says, where the website shows a letter beside its own sentence.
    expect(P.noneForHosts).toBe("You have no photo yet. Hosts see the first letter of your name.");
  });

  it("nobody connects or unlinks an account in the photo part any more: that is \"My social media accounts\", on the same page (plans/206)", () => {
    for (const gone of ["connectInstagram", "connectTikTok", "connectYouTube", "removeConnected", "VideosSlide", "data-connected-accounts"]) expect(page, gone).not.toContain(gone);
    const part = readFileSync("src/components/accounts-part.tsx", "utf8");
    // Someone who does not host is offered a network that can give a photo right now and that they have not connected (plans/129, rule 7).
    expect(part).toContain('{ network: "instagram" as const, on: Boolean(bioSettings().instagram) && instagramSignInOn() && !has("instagram"), action: connectInstagram },');
    expect(part).toContain('{ network: "tiktok" as const, on: tiktokSignInOn() && !has("tiktok"), action: connectTikTok },');
    expect(part).toContain('{ network: "youtube" as const, on: youtubePhotoOn() && !has("youtube"), action: connectYouTube },');
    // None of them while their photo is removed and locked, as before the move.
    expect(part).toContain(").filter((one) => one.on && (host || !photoState.locked));");
    // A host has a button only for a network she has not linked by signing in yet (the founder, 1 January 2027: "B, hide linked ones").
    expect(part).toContain("const proven = (network: string) => connected.some((social) => social.network === network && countsForLive(social) && Boolean(social.providerAccountId));");
    expect(part).toContain("const buttons = host ? offered.filter((one) => !proven(one.network)) : offered;");
    // "Connecting an account is not possible at the moment." is said only while no sign-in is set up: not to a host who has linked them all.
    expect(part).toContain("{host && offered.length === 0 && (");
    // With nothing to connect and nothing connected they have no such part at all, unless a step left a sentence to say there.
    expect(part).toContain("if (!host && buttons.length === 0 && connected.length === 0 && !said) return null;");
    // The Account page draws it for everyone, and the Hosting page has none.
    expect(readFileSync("src/app/account/page.tsx", "utf8")).toContain("<AccountsPart userId={user.id} host={Boolean(hostProfile)} said={accountsSaidHere} language={language} now={new Date()} />");
    expect(readFileSync("src/app/host/page.tsx", "utf8")).not.toMatch(/AccountsPart|id="social"|connectInstagram|connectTikTok|removeSocial|pickHeading/);
    // Unlinking is one step for everyone, on the website and in the phone app (plans/137-disconnect-an-account.md).
    // It says something only when the photo went with the account; the sentence itself is pinned with the account words.
    expect(readFileSync("src/lib/profiles/disconnect.ts", "utf8")).toContain('return gone ? said.photoWentToo : "";');
  });

  it("holds sentences only, and says nothing about a project, a contribution, a diary or a tip", () => {
    for (const area of ["photo", "photo-terms", "photo-refusals"] as const) {
      const all = sentencesOf(AREAS[area]);
      expect(all.length).toBeGreaterThan(0);
      for (const one of all) for (const word of ["project", "contribut", "diary", " tip", "donat"]) expect(one.english.toLowerCase(), `${area}.${one.name}`).not.toContain(word);
    }
    const all = Object.values(PHOTO_WORDS).join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "donat"]) expect(all).not.toContain(word);
  });
});

/** The sentence as it was glued before plans/171, piece 3f, word for word: what English has to stay. */
function before(result: PhotoResult, network: PhotoSource): string {
  const label = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", upload: "social media" }[network];
  const upload = network === "upload";
  const later = "Please try again in a few minutes.";
  if (result.outcome === "not_accepted" && result.tookDown) {
    return "That photo did not pass the check. It is the photo you had, so it was taken down. Please use another photo.";
  }
  const said: Record<PhotoOutcome, string> = {
    shown: "",
    not_accepted: "That photo did not pass the check. Please use another photo.",
    refused_before: "That photo did not pass the check before. Please use another photo.",
    no_picture: upload
      ? `We could not read your picture. Nothing was changed. ${later}`
      : network === "instagram"
        ? "We could not read a profile picture for your Instagram account. It must be a Creator or Business account. If you have changed its name, connect the account again first."
        : network === "youtube"
          ? "We could not read a profile picture for your YouTube channel. Nothing was changed."
          : "TikTok did not give us a profile picture for your account. Nothing was changed.",
    not_fetched: upload ? `We could not read your picture right now. Nothing was changed. ${later}` : `We could not fetch your photo right now. Nothing was changed. ${later}`,
    unusable: `${upload ? "That picture" : "Your profile picture"} cannot be used. ${result.detail ?? ""}`.trim(),
    not_checked: `Your photo could not be checked right now, so nothing was changed. ${later}`,
    stopped: `Something changed while we were ${upload ? "checking your picture" : "fetching your photo"}, so nothing was taken. Look below to see where things stand.`,
    cannot: "Your account cannot do this at the moment. Nothing was changed.",
    locked: `Your photo was removed by ${APP_NAME}, and you cannot choose another one.`,
    no_account: `Connect your ${label} account first.`,
    running: "Your last try for a photo is still under way. If you were sent to TikTok, finish there. Otherwise wait two minutes and try again.",
    limit: `You have tried ${PHOTO.triesPerDay} times in the last 24 hours, which is the limit. Please try again tomorrow.`,
    busy: "Many people are using this right now. Please try again in a little while.",
    no_checker: `Photos cannot be checked right now, so none can be taken. ${later}`,
    place_taken: "Another picture is being worked on right now. Please try again in a moment.",
    failed: "Something went wrong on our side, and we could not finish. Look below to see whether your photo changed before you try again.",
    other_account: `You signed in at ${label} with a different account from the one you connected here. Nothing was changed.`,
    taken_account: `That ${label} account is confirmed for another person. Nothing was changed. If it is yours, write to us.`,
    already_returned: "This sign-in was already used, or something changed in the meantime. Nothing more was done. Look below to see where things stand.",
  };
  return said[result.outcome];
}

describe("what a try for a photo answers with (plans/171, piece 3f)", () => {
  const outcomes: PhotoOutcome[] = ["shown", "not_accepted", "refused_before", "no_picture", "not_fetched", "unusable", "not_checked", "stopped", "cannot", "locked", "no_account", "running", "limit", "busy", "no_checker", "place_taken", "failed", "other_account", "taken_account", "already_returned"];
  const networks: PhotoSource[] = ["instagram", "tiktok", "youtube", "upload"];
  /** Every reason a file is no picture we can use, as it is thrown: English, with the number filled in. */
  const reasons = (Object.keys(PHOTO_REFUSALS) as Array<keyof typeof PHOTO_REFUSALS>).map((name) => say(PHOTO_REFUSALS[name] as string, { points: PICTURE.minSide }, "en"));

  it("English is what it was, word for word, for every outcome, every network and every reason", () => {
    let compared = 0;
    for (const network of networks) {
      for (const outcome of outcomes) {
        for (const result of [{ outcome }, { outcome, tookDown: true }, { outcome, detail: "" }, ...reasons.map((detail) => ({ outcome, detail }))] as PhotoResult[]) {
          expect(photoNotice(result, network), `${network} ${outcome} ${result.detail ?? ""}`).toBe(before(result, network));
          expect(noticeIn(result, network, ENGLISH_NOTICE, "en")).toBe(before(result, network));
          compared += 1;
        }
      }
    }
    expect(compared).toBe(4 * 20 * (3 + reasons.length));
    // The sentence that stands with the accounts' refusals, and the two the return from TikTok shares with connecting.
    expect(ACCOUNTS_REFUSALS.cannotNow).toBe("Your account cannot do this at the moment. Nothing was changed.");
    expect(ACCOUNTS_WORDS.nameNotShared).toBe("TikTok did not share your account's name with us. Nothing was changed. Please try again and leave both switches on at TikTok.");
    expect(say(ACCOUNTS_WORDS.off, { network: "TikTok" }, "en")).toBe("Connecting with TikTok is not switched on yet.");
    expect(P.notFinished).toBe("Your photo was not taken from TikTok. Nothing was changed. Please try again.");
    expect(P.leftTikTok).toBe("You did not finish at TikTok. Nothing was changed.");
  });

  it("the reasons a file is no picture we can use, to the letter, as the copy of a picture throws them", () => {
    expect(reasons.slice(2)).toEqual([
      "A picture can be up to 10 MB.",
      "The upload could not be read. Please try again.",
      "Please choose one picture.",
      "Please use a JPEG, PNG or WebP picture.",
      "A picture that moves cannot be used. Please use a still picture.",
      "That file could not be read as a picture. Please try another one.",
      "That picture is too large. Please use one with fewer than 50 million points.",
      `That picture is too small. It needs at least ${PICTURE.minSide} points on each side.`,
      `That picture is too long and thin. Once it is shrunk to fit, it needs at least ${PICTURE.minSide} points on each side.`,
      "That picture is too detailed to be kept under 1 MB. Please try another one.",
    ]);
    // The copy reads them from the area, so each stands once.
    const copy = readFileSync("src/lib/projects/copy.ts", "utf8");
    expect(copy).toContain('import { PHOTO_REFUSALS } from "@/lib/profiles/photo-refusals";');
    for (const sentence of ["A picture can be", "Please use a JPEG", "A picture that moves", "That file could not", "That picture is"]) expect(copy).not.toContain(sentence);
  });

  it("a translation may put its blanks in another order, and the reason is looked up from the English the try keeps", () => {
    const made: NoticeSaid = {
      photo: {
        ...P,
        unusableUpload: "Dieses Bild geht nicht.",
        otherAccount: "Nichts wurde geändert: bei {network} war es ein anderes Konto.",
        limit: "Heute schon {tries, plural, one {# Versuch} other {# Versuche}}. Bitte morgen wieder.",
        lockedTry: "{app} hat dein Foto entfernt.",
        from: "@{name} ({network})",
      } as unknown as typeof P,
      refusals: { ...PHOTO_REFUSALS, tooSmall: "Je Seite mindestens {points, plural, one {# Punkt} other {# Punkte}}: das Bild ist zu klein." } as unknown as typeof PHOTO_REFUSALS,
      cannot: "Dein Konto kann das gerade nicht.",
      row: "{before}  {next}",
    };
    const tooSmall = say(PHOTO_REFUSALS.tooSmall, { points: PICTURE.minSide }, "en");
    expect(noticeIn({ outcome: "unusable", detail: tooSmall }, "upload", made, "de")).toBe(`Dieses Bild geht nicht.  Je Seite mindestens ${PICTURE.minSide} Punkte: das Bild ist zu klein.`);
    expect(noticeIn({ outcome: "unusable" }, "upload", made, "de")).toBe("Dieses Bild geht nicht.");
    expect(noticeIn({ outcome: "other_account" }, "tiktok", made, "de")).toBe("Nichts wurde geändert: bei TikTok war es ein anderes Konto.");
    expect(noticeIn({ outcome: "limit" }, "instagram", made, "de")).toBe(`Heute schon ${PHOTO.triesPerDay} Versuche. Bitte morgen wieder.`);
    expect(noticeIn({ outcome: "locked" }, "upload", made, "de")).toBe(`${APP_NAME} hat dein Foto entfernt.`);
    expect(noticeIn({ outcome: "cannot" }, "youtube", made, "de")).toBe("Dein Konto kann das gerade nicht.");
    expect(say(made.photo.from, { network: "Instagram", name: "anna" }, "de")).toBe("@anna (Instagram)");
    // A reason that is no sentence of the area (an older try's, say) is shown as it came.
    expect(reasonSaid("Something else.", made.refusals, "de")).toBe("Something else.");
    expect(noticeIn({ outcome: "unusable", detail: "Something else." }, "tiktok", made, "de")).toBe("Your profile picture cannot be used.  Something else.");
  });

  it("the return from TikTok says its sentence in the reader's language, and knows a try under way from the try, not from words", () => {
    const tiktok = readFileSync("src/lib/profiles/tiktok-photo.ts", "utf8");
    expect(tiktok).toContain("return { said, again: Boolean(mine) && running };");
    expect(tiktok).not.toContain('said === photoNotice({ outcome: "running" }');
    // What a try is ended with stays English: it is kept in the database and compared.
    for (const kept of ['detail: "the host did not finish at TikTok"', 'detail: "a permission was not given at TikTok"']) expect(tiktok).toContain(kept);
    expect(readFileSync("src/app/api/social/tiktok/return/route.ts", "utf8")).toContain("finishTikTokPhoto({ ...back, language })");
    expect(readFileSync("src/app/api/app/hosting/photo/[step]/route.ts", "utf8")).toContain("tikTokTryState({ userId: me.id, tryId, now: new Date(), language })");
  });
});
