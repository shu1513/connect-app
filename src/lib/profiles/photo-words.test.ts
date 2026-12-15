import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ownPhotoIntro, PHOTO_WORDS, photoIntro } from "./photo-words";
import { APP_NAME } from "@/lib/home/app-name";

// A host's photo part, which the Hosting page and the Account page both show. It writes the app's name as {APP_NAME}; its sentences are compared with the name written out.
const page = readFileSync("src/components/host-photo-part.tsx", "utf8").replaceAll("${APP_NAME}", APP_NAME).replaceAll("{APP_NAME}", APP_NAME);

describe("a host's photo, as the website and the app both say it", () => {
  it("the sentences are the ones the website's page, its upload address and its buttons use", () => {
    // The website's page sets a moment of time into some of these and writes them in pieces; the pieces are looked
    // for in its source, so a rewording there is noticed here.
    for (const piece of [PHOTO_WORDS.locked, PHOTO_WORDS.useInstagram, PHOTO_WORDS.uploadFirst, PHOTO_WORDS.uploadAnother, PHOTO_WORDS.uploadKinds, "Your photo stays as it is until a new one has passed the check.", "fetches your profile picture again, for when you have changed it."]) expect(page).toContain(piece);
    const upload = readFileSync("src/app/photo/route.ts", "utf8");
    for (const piece of [PHOTO_WORDS.tooLarge, PHOTO_WORDS.choosePicture, PHOTO_WORDS.unreadable, PHOTO_WORDS.chooseOne, PHOTO_WORDS.wentWrong]) expect(upload).toContain(piece);
    const actions = readFileSync("src/app/host/actions.ts", "utf8");
    for (const piece of [PHOTO_WORDS.removed, PHOTO_WORDS.noneToRemove, PHOTO_WORDS.chooseAccount]) expect(actions).toContain(piece);
  });

  it("what the section says first is the website's sentence, without the part about TikTok", () => {
    expect(photoIntro({ instagram: false })).toBe(
      "Your page and the search results can show a photo in place of the first letter of your name. You can upload a picture. We make our own copy and have it checked automatically before anyone sees it. For the check, our copy is sent to a checking service, without your name. We keep our copy until you remove it (the privacy page says when we must keep one longer). You have one photo at a time, and 5 tries in 24 hours. Of a picture you upload, the middle is shown, in a circle. When you ask another host for a call, they see this photo beside your name.",
    );
    expect(photoIntro({ instagram: true })).toContain("You can upload a picture, or use the profile picture of your confirmed Instagram account. We make our own copy");
    expect(photoIntro({ instagram: true }).endsWith(" On Instagram it works for Creator and Business accounts.")).toBe(true);
    for (const piece of ["Your page and the search results can show a photo in place of the first letter of your name. You can upload a picture", "We make our own copy and have it checked automatically before anyone sees it.", "shown, in a circle. When you ask another host for a call, they see this photo beside your name.", "On Instagram it works for Creator and Business accounts."]) expect(page).toContain(piece);
  });

  it("the yes before the first photo names the companies the privacy page names", () => {
    const privacy = readFileSync("src/legal/documents/privacy-policy/2026-11-20.ts", "utf8");
    expect(privacy).toContain("OpenAI, Microsoft (Azure AI Content Safety), Sightengine");
    for (const company of ["OpenAI", "Microsoft (Azure AI Content Safety)", "Sightengine"]) expect(PHOTO_WORDS.consent).toContain(company);
    expect(PHOTO_WORDS.consent).toContain("without your name");
  });

  it("the photo of someone with no host profile: the Account page's sentences, to the letter, and read from here by that page", () => {
    expect(ownPhotoIntro()).toBe(
      `You can add a photo. Hosts you ask for a call see it beside your name, and so do hosts you follow. ${APP_NAME}'s own staff can see it too, to keep the rules; nobody else does. If you become a host, it is shown on your public page. The middle of your picture is shown, in a circle. We make our own copy and have it checked automatically before anyone sees it; for the check, our copy is sent to a checking service, without your name. We keep our copy until you remove it (the privacy page says when we must keep one longer). You have one photo at a time, and 5 tries in 24 hours.`,
    );
    expect(PHOTO_WORDS.staysUntilCheck).toBe("Your photo stays as it is until a new one has passed the check.");
    const account = readFileSync("src/app/account/page.tsx", "utf8");
    for (const piece of ["{ownPhotoIntro()}", "{PHOTO_WORDS.staysUntilCheck}", "{PHOTO_WORDS.locked}"]) expect(account).toContain(piece);
    // A host has there what her Hosting page has: the one part both pages show, each saying which page it stands on.
    expect(account).toContain('<HostPhotoPart userId={user.id} name={hostProfile.displayName} back="account" />');
    expect(readFileSync("src/app/host/page.tsx", "utf8")).toContain('<HostPhotoPart userId={user.id} name={profile.displayName} back="host" />');
    for (const piece of [PHOTO_WORDS.uploadFirst, PHOTO_WORDS.uploadAnother, PHOTO_WORDS.uploadKinds, PHOTO_WORDS.remove]) expect(account).toContain(piece);
    const actions = readFileSync("src/app/account/actions.ts", "utf8");
    for (const piece of [PHOTO_WORDS.removed, PHOTO_WORDS.noneToRemove, PHOTO_WORDS.wentWrong]) expect(actions).toContain(piece);
    // What only the app says, where the website shows a letter beside its own sentence.
    expect(PHOTO_WORDS.noneForHosts).toBe("You have no photo yet. Hosts see the first letter of your name.");
    expect(account).toContain("You have no photo yet. Hosts see this letter.");
  });

  it("says nothing about a project, a contribution, a diary or a tip", () => {
    const all = [...Object.values(PHOTO_WORDS), photoIntro({ instagram: true }), ownPhotoIntro()].join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "donat"]) expect(all).not.toContain(word);
  });
});
