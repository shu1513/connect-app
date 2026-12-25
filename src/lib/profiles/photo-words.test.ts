import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PHOTO_WORDS } from "./photo-words";
import { APP_NAME } from "@/lib/home/app-name";

// The photo part, which the Hosting page and the Account page both show, to a host and to someone with no host profile
// (plans/129). It writes the app's name as {APP_NAME}; its sentences are compared with the name written out.
const page = readFileSync("src/components/photo-part.tsx", "utf8").replaceAll("${APP_NAME}", APP_NAME).replaceAll("{APP_NAME}", APP_NAME);

describe("a host's photo, as the website and the app both say it", () => {
  it("the sentences are the ones the website's page, its upload address and its buttons use", () => {
    // The website's page sets a moment of time into some of these and writes them in pieces; the pieces are looked
    // for in its source, so a rewording there is noticed here.
    for (const piece of [PHOTO_WORDS.locked, PHOTO_WORDS.useInstagram, PHOTO_WORDS.useTikTok, PHOTO_WORDS.useYouTube, PHOTO_WORDS.uploadFirst, PHOTO_WORDS.uploadAnother, PHOTO_WORDS.uploadKinds]) expect(page).toContain(piece);
    const upload = readFileSync("src/app/photo/route.ts", "utf8");
    for (const piece of [PHOTO_WORDS.tooLarge, PHOTO_WORDS.choosePicture, PHOTO_WORDS.unreadable, PHOTO_WORDS.chooseOne, PHOTO_WORDS.wentWrong]) expect(upload).toContain(piece);
    const actions = readFileSync("src/app/host/actions.ts", "utf8");
    for (const piece of [PHOTO_WORDS.removed, PHOTO_WORDS.noneToRemove, PHOTO_WORDS.chooseAccount]) expect(actions).toContain(piece);
  });

  it("no words of explanation stand in the photo part, on the website or in the app (the founder, 15 December 2026)", () => {
    for (const piece of ["We make our own copy", "checking service", "Your photo stays as it is", "fetches your profile picture again", "tries in 24 hours", "in a circle"]) {
      expect(page).not.toContain(piece);
      expect(readFileSync("src/app/account/page.tsx", "utf8")).not.toContain(piece);
    }
    const hosting = readFileSync("src/lib/app-door/hosting.ts", "utf8");
    // (Nobody reads a sentence above the photo in the apps: a host since 15 December 2026, everyone else since
    // 16 December 2026, the founder both times. The website still says who sees the photo and the accounts, below.)
    expect(hosting).toContain('intro: "",');
    // No date beside the photo, in the apps or on the website (the founder, 16 December 2026).
    expect(hosting).toContain('photo.network === "upload" ? [] : [`From ${label(photo.network)} @${photo.sourceNameKey}.`],');
    expect(page).not.toContain("LocalTime");
    expect(hosting).toContain("after: null,");
  });

  it("the yes before the first photo names the companies the privacy page names", () => {
    const privacy = readFileSync("src/legal/documents/privacy-policy/2026-11-20.ts", "utf8");
    expect(privacy).toContain("OpenAI, Microsoft (Azure AI Content Safety), Sightengine");
    for (const company of ["OpenAI", "Microsoft (Azure AI Content Safety)", "Sightengine"]) expect(PHOTO_WORDS.consent).toContain(company);
    expect(PHOTO_WORDS.consent).toContain("without your name");
  });

  it("the photo of someone with no host profile: the same part as a host's, with its own sentences, to the letter (plans/129)", () => {
    expect(PHOTO_WORDS.whoSees).toBe("Hosts you ask for a call see your photo beside your name, and so do hosts you follow.");
    // Hosts see the name of a connected account (the founder, 15 December 2026; plans/132): said before connecting and while one is connected.
    expect(PHOTO_WORDS.whoSeesWithAccounts).toBe("Hosts you ask for a call see your photo and your connected accounts beside your name, and so do hosts you follow.");
    expect(PHOTO_WORDS.whoSeesAccounts).toBe("Hosts you ask for a call see your connected accounts beside your name, and so do hosts you follow.");
    const account = readFileSync("src/app/account/page.tsx", "utf8");
    // One part for everyone: the Account page says whether the person is a host, the Hosting page is a host's.
    expect(account).toContain('<PhotoPart userId={user.id} name={hostProfile?.displayName ?? user.name} back="account" said={photoSaid} host={Boolean(hostProfile)} />');
    expect(readFileSync("src/app/host/page.tsx", "utf8")).toContain('<PhotoPart userId={user.id} name={profile.displayName} back="host" said={photoSaid} host />');
    // Who sees it is said to someone with no host profile only (a host's photo is on her public page).
    expect(page).toContain("{!host && <p className=\"mt-2 text-sm opacity-70\">{connected.length > 0 || connect.length > 0 ? PHOTO_WORDS.whoSeesWithAccounts : PHOTO_WORDS.whoSees}</p>}");
    expect(page).toContain("{accounts && <p className=\"mt-2 text-sm opacity-70\">{PHOTO_WORDS.whoSeesAccounts}</p>}");
    expect(page).toContain('`You have no photo yet. ${host ? "Your page shows" : "Hosts see"} this letter.`');
    for (const piece of [PHOTO_WORDS.uploadFirst, PHOTO_WORDS.uploadAnother, PHOTO_WORDS.uploadKinds, PHOTO_WORDS.remove]) expect(page).toContain(piece);
    const actions = readFileSync("src/app/account/actions.ts", "utf8");
    for (const piece of [PHOTO_WORDS.removed, PHOTO_WORDS.noneToRemove, PHOTO_WORDS.wentWrong]) expect(actions).toContain(piece);
    // What only the app says, where the website shows a letter beside its own sentence.
    expect(PHOTO_WORDS.noneForHosts).toBe("You have no photo yet. Hosts see the first letter of your name.");
  });

  it("someone with no host profile connects an account in the photo part, and a host does not (plans/129)", () => {
    // The three buttons carry the words of the Hosting page's buttons, and only stand there for someone who is no host.
    for (const piece of ["mine.connect(NETWORKS.instagram.label)", "mine.connect(NETWORKS.tiktok.label)", "mine.connect(NETWORKS.youtube.label)"]) expect(page).toContain(piece);
    expect(page).toContain("const connect = host\n    ? []");
    expect(page).toContain("const connected = host ? [] :");
    // A network that cannot give a photo right now is not offered: connecting it would lead nowhere.
    expect(page).toContain("].filter((one) => one.on && !confirmed(one.network));");
    // A connected account can be taken away again, also beside a photo that was removed and reported.
    expect(page.split("{accounts}").length).toBe(3);
    // Removing it says something only when the photo went with it.
    // (The step is one for the website and the phone app, plans/137-disconnect-an-account.md; the sentence itself is pinned with the account words.)
    expect(readFileSync("src/app/account/actions.ts", "utf8")).toContain("notice = await disconnectOwn(user.id,");
    expect(readFileSync("src/lib/profiles/disconnect.ts", "utf8")).toContain('return gone ? said.photoWentToo : "";');
  });

  it("says nothing about a project, a contribution, a diary or a tip", () => {
    const all = Object.values(PHOTO_WORDS).join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "donat"]) expect(all).not.toContain(word);
  });
});
