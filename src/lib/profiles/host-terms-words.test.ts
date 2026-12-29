import { describe, expect, it, vi } from "vitest";

// Only words and kinds of refusal are tried here: everything that asks the database is covered by the check scripts.
vi.mock("@/db", async () => ({ db: {}, schema: await import("@/db/schema") }));
vi.mock("server-only", () => ({}));

import { readShown, STALE_AGREEMENTS } from "@/legal/accept";
import { HOSTING_DOCUMENTS } from "@/legal/versions";
import { APP_NAME } from "@/lib/home/app-name";
import { isRefusal } from "@/lib/home/refusal";
import { partsOf } from "@/lib/home/say";
import { sentencesOf } from "@/lib/home/translated";
import { agreementPieces, agreementSaid } from "@/lib/home/welcome-words";
import { refusalAreas, refusalSaid } from "@/words/said";
import { HOST_TERMS, hostBoxSaid, hostPressSentences, hostTickSaid, type HostTerms } from "./host-terms-words";
import { HOSTING_REFUSALS } from "./hosting-refusals";
import { HOST_PROFILE_REFUSALS } from "./host-profile-refusals";
import { hostBoxWords, HOSTING_WORDS } from "./hosting-words";
import { ProfileError } from "./profiles";

/** A sentence as a page's text reads once its marks are drawn. */
const read = (said: string | null) => partsOf(said ?? "").map((part) => (typeof part === "string" ? part : part.text)).join("");
const box = (owed: Parameters<typeof hostBoxSaid>[0]) => hostBoxSaid(owed, HOST_TERMS, APP_NAME, "en");
const NOTICE = "It says that our team may look at your ID picture at Stripe when a customer reports that someone else took one of your calls.";
const KEPT = "Your answer about how you offer calls is kept; you can change it here.";

describe("what a host agrees to when she applies (the area \"host-terms\", plans/171, piece 3c)", () => {
  it("the line above the website's button, to the letter: it names the button, and no box is ticked (plans/181, part 2)", () => {
    const pressed = (titles: string[]) => read(agreementSaid(hostPressSentences(HOST_TERMS), "Continue", titles, "en"));
    expect(pressed(["Host Agreement"])).toBe('By pressing "Continue" you agree to the Host Agreement.');
    expect(pressed(["Host Agreement", "Identity Check Notice"])).toBe('By pressing "Continue" you agree to the Host Agreement and the Identity Check Notice.');
    // Each document's name stands in its own mark, and no sentence is made up for more documents than two.
    expect(agreementPieces(agreementSaid(hostPressSentences(HOST_TERMS), "Save", ["Host Agreement", "Identity Check Notice"], "en")!, 2)).toEqual(['By pressing "Save" you agree to the ', { document: 0 }, " and the ", { document: 1 }, "."]);
    expect(agreementSaid(hostPressSentences(HOST_TERMS), "Save", [], "en")).toBeNull();
    expect(agreementSaid(hostPressSentences(HOST_TERMS), "Save", ["a", "b", "c"], "en")).toBeNull();
    // The website has no sentence for a tick any more.
    expect(Object.keys(HOST_TERMS)).not.toContain("tickTwo");
  });

  it("what a form showed is read strictly: a part that is not \"name@version\", or a document with two versions, says nothing", () => {
    expect(readShown("host-agreement@2026-12-26")).toEqual({ "host-agreement": "2026-12-26" });
    expect(readShown("host-agreement@2026-12-26|identity-check-notice@2026-12-26")).toEqual({ "host-agreement": "2026-12-26", "identity-check-notice": "2026-12-26" });
    expect(readShown("host-agreement@2026-12-26|host-agreement@2026-12-26")).toEqual({ "host-agreement": "2026-12-26" });
    for (const sent of [null, undefined, "", "host-agreement", "host-agreement@", "@2026-12-26", "host-agreement@2026-12-26@junk", "host-agreement@2026-12-25|host-agreement@2026-12-26", "host-agreement@2026-12-26|host-agreement@2026-12-25", "something-else@2026-12-26"]) expect(readShown(sent)).toEqual({});
    // One unclear document takes nothing from another that is clear.
    expect(readShown("host-agreement@2026-12-25|host-agreement@2026-12-26|identity-check-notice@2026-12-26")).toEqual({ "identity-check-notice": "2026-12-26" });
  });

  it("the tick in the phone apps, to the letter: the Host Agreement alone, and with the Identity Check Notice", () => {
    // The phone apps have always put a comma between two documents.
    expect(read(hostTickSaid(HOST_TERMS, ["Host Agreement"], "en"))).toBe("I have read and accept the Host Agreement.");
    expect(read(hostTickSaid(HOST_TERMS, ["Host Agreement", "Identity Check Notice"], "en"))).toBe("I have read and accept the Host Agreement, Identity Check Notice.");
    // The beginning older copies of the app put the names after is the beginning of the whole sentence.
    expect(HOST_TERMS.tickOne.startsWith(`${HOSTING_WORDS.agreementTick} `)).toBe(true);
  });

  it("each document's name stands in its own mark, so that it is drawn as a link to that document's version", () => {
    expect(agreementPieces(hostTickSaid(HOST_TERMS, ["Host Agreement"], "en")!, 1)).toEqual(["I have read and accept the ", { document: 0 }, "."]);
    expect(agreementPieces(hostTickSaid(HOST_TERMS, ["Host Agreement", "Identity Check Notice"], "en")!, 2)).toEqual(["I have read and accept the ", { document: 0 }, ", ", { document: 1 }, "."]);
  });

  it("no sentence leaves a document out: there is one for each number of documents the tick can accept, and none is made up for more", () => {
    // Applying shows the hosting documents; the box can add the Identity Check Notice (src/legal/accept.ts, `hostBoxAgreements`).
    expect(HOSTING_DOCUMENTS).toEqual(["host-agreement"]);
    expect(hostTickSaid(HOST_TERMS, [], "en")).toBeNull();
    expect(hostTickSaid(HOST_TERMS, ["a", "b", "c"], "en")).toBeNull();
  });

  it("a translation may name the documents in another order: each place still stands for its own document", () => {
    const other = { ...HOST_TERMS, tickTwoApp: "<second>{second}</second> und <first>{first}</first> habe ich gelesen und nehme sie an." } as unknown as HostTerms;
    const said = hostTickSaid(other, ["Host Agreement", "Identity Check Notice"], "de")!;
    expect(read(said)).toBe("Identity Check Notice und Host Agreement habe ich gelesen und nehme sie an.");
    expect(agreementPieces(said, 2)).toEqual([{ document: 1 }, " und ", { document: 0 }, " habe ich gelesen und nehme sie an."]);
  });

  it("\"business or private\", and the link that opens a document, to the letter", () => {
    // One short line with two choices and no sentence under it (the founder, 27 December 2026); "(most common)"
    // beside the first, and the one line behind the small "i", are his of 28 December 2026.
    expect(HOST_TERMS.sellerQuestion).toBe("How do you offer paid calls?");
    expect(HOST_TERMS.sellerPrivate).toBe("As an individual (most common)");
    expect(HOST_TERMS.sellerBusiness).toBe("As a business");
    expect(HOST_TERMS.sellerAboutRule).toBe("EU rules require a business to give customers its real name and a contact address.");
    expect(Object.keys(HOST_TERMS)).not.toContain("sellerAboutAlone");
    expect(Object.keys(HOST_TERMS)).not.toContain("sellerHint");
    expect(HOST_TERMS.read).toBe("Read the {document}");
  });

  it("the box at the top asks for what is missing, each reading to the letter", () => {
    // The box that asks for both: no sentence under its title (the founder, 27 December 2026).
    expect(box({ agreementOnly: false, acceptedBefore: false })).toEqual({ title: "Two things we need from you", text: "" });
    expect(box({ agreementOnly: true, acceptedBefore: true })).toEqual({ title: "The Host Agreement has a new version", text: `Please read the new version and accept it below. ${KEPT}` });
    expect(box({ agreementOnly: true, acceptedBefore: false })).toEqual({ title: "One thing we need from you", text: `Hosts on ${APP_NAME} accept the Host Agreement. Please read it and accept it below. ${KEPT}` });
    expect(box({ agreementOnly: false, acceptedBefore: true, notice: "only" })).toEqual({ title: "The Identity Check Notice has a new version", text: `${NOTICE} Please read the new version and accept it below. ${KEPT}` });
    // The notice owed as well adds no sentence (the founder, 28 December 2026): a title that counts, counts it.
    expect(box({ agreementOnly: true, acceptedBefore: true, notice: "also" })).toEqual({ title: "The Host Agreement has a new version", text: `Please read the new version and accept it below. ${KEPT}` });
    expect(box({ agreementOnly: false, acceptedBefore: false, notice: "also" })).toEqual({ title: "Three things we need from you", text: "" });
    expect(box({ agreementOnly: true, acceptedBefore: false, notice: "also" })).toEqual({ title: "Two things we need from you", text: `Hosts on ${APP_NAME} accept the Host Agreement. Please read it and accept it below. ${KEPT}` });
    for (const agreementOnly of [true, false]) for (const acceptedBefore of [true, false]) expect(box({ agreementOnly, acceptedBefore, notice: "also" }).text).not.toContain("ID picture");
    // The English copy the check scripts read is the same thing.
    for (const agreementOnly of [true, false]) for (const acceptedBefore of [true, false]) for (const notice of [undefined, "also", "only"] as const) expect(hostBoxWords({ agreementOnly, acceptedBefore, notice })).toEqual(box({ agreementOnly, acceptedBefore, notice }));
  });

  it("the box in a made-up translation: the site's name goes where the translation puts it", () => {
    // (The box that asks for one thing: the box that asks for both has no sentence under its title any more.)
    const other = { ...HOST_TERMS, box: { ...HOST_TERMS.box, one: { title: "Eine Sache", text: "Bitte annehmen: so ist es bei {app}." }, both: { title: "Zwei Sachen" } } } as unknown as HostTerms;
    expect(hostBoxSaid({ agreementOnly: true, acceptedBefore: false }, other, APP_NAME, "de")).toEqual({ title: "Eine Sache", text: `Bitte annehmen: so ist es bei ${APP_NAME}.` });
    // With the notice owed as well: the title that counts two, and no sentence more.
    expect(hostBoxSaid({ agreementOnly: true, acceptedBefore: false, notice: "also" }, other, APP_NAME, "de")).toEqual({ title: "Zwei Sachen", text: `Bitte annehmen: so ist es bei ${APP_NAME}.` });
  });

  it("says nothing about a project, a contribution, a diary or a tip (the phone apps are sent these words)", () => {
    const all = sentencesOf(HOST_TERMS).map((one) => one.english).join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "donat"]) expect(all).not.toContain(word);
  });
});

describe("what applying and the box are refused with (the area \"hosting-refusals\")", () => {
  it("each sentence, to the letter", () => {
    expect(HOSTING_REFUSALS).toEqual({
      tickFirst: "Please tick the box to accept the Host Agreement.",
      sellerKind: "Please say whether you offer calls as a business or as a private person.",
      country: "Choose the country you are based in from the list. For now, hosts can only be paid in those countries.",
      payoutsElsewhere: "You started setting up a payout account for the United States, so you cannot apply from another country here. Please write to support.",
      alreadyHost: "You already have a host profile.",
      accountCannot: "Your account cannot do this at the moment.",
      noProfile: "You do not have a host profile yet.",
    });
    // The one reason an agreement is refused for (src/legal/accept.ts) and a handle that is taken stand once, in the
    // areas "agreement-refusals" and "host-profile-refusals": applying throws them from there.
    expect(STALE_AGREEMENTS).toBe("These documents have changed since this page was opened. Please read them again.");
    expect(HOST_PROFILE_REFUSALS.handleTaken).toBe("That handle is not available.");
    expect(HOSTING_REFUSALS).not.toHaveProperty("documentsChanged");
    expect(HOSTING_REFUSALS).not.toHaveProperty("handleTaken");
  });

  it("thrown from its entry, a refusal keeps its English message and knows its sentence; the area is one the refusals are looked for in", () => {
    const error = new ProfileError(HOSTING_REFUSALS.tickFirst);
    expect(error.message).toBe("Please tick the box to accept the Host Agreement.");
    expect(isRefusal(error, HOSTING_REFUSALS.tickFirst)).toBe(true);
    expect(isRefusal(error, HOSTING_REFUSALS.noProfile)).toBe(false);
    expect(refusalAreas()).toContain("hosting-refusals");
    // No language has it yet: every reader gets English.
    expect(refusalSaid(error, "de")).toBe(error.message);
    // Said from the area once a translation is there: shown here on a made-up one, handed in the place of the files.
    expect(refusalSaid(error, "en", ["hosting-refusals"])).toBe(error.message);
  });
});
