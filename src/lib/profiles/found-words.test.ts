import { describe, expect, it } from "vitest";
import { canBeAsked, factsText, FOUND_LINE_MAX, foundFacts, foundLine, foundTitle, siteFacts } from "./found-words";
import { lastingAddress } from "./social";

const youtube = { label: "YouTube", name: "mayacooks", url: "https://www.youtube.com/@mayacooks", lasting: "https://www.youtube.com/channel/UC1234567890abcdefghijkl" };
const instagram = { label: "Instagram", name: "maya.cooks", url: "https://www.instagram.com/maya.cooks", lasting: null };
const maya = { displayName: "Maya", about: "I teach beginners how to cook Japanese food at home.", socials: [youtube, instagram] };
const first = { minutes: 30, pricePer15Cents: 2000 };
const address = "https://creatorblvd.com/h/maya";

const offer = { takesRequests: true, pricePer15Cents: 2000, lengths: [15, 30], weekly: [{ membersOnly: false }], dates: [] };

describe("a host whose price is in her own money (plans/182, part 5)", () => {
  it("the line names her money, and machines are told its three letters", () => {
    expect(foundLine(maya, { ...first, currency: "aud" })).toContain("A$40.00 for 30 minutes.");
    expect(foundLine(maya, { ...first, currency: "usd" })).toBe(foundLine(maya, first));
    const offers = (currency?: string) => JSON.stringify(foundFacts(maya, { address, photo: null, asked: { pricePer15Cents: 2000, lengths: [30], ...(currency ? { currency } : {}) } }));
    expect(offers("aud")).toContain('"price":"40.00","priceCurrency":"AUD"');
    expect(offers("usd")).toBe(offers());
    expect(offers()).toContain('"priceCurrency":"USD"');
  });
});

describe("whether her page invites a stranger to book (plans/165, rule 8)", () => {
  it("does when she takes calls, can be paid, and has ordinary hours", () => {
    expect(canBeAsked(offer, false, "2026-12-22")).toBe(true);
  });

  it("does not without an offer, while requests are switched off, or while she cannot be paid", () => {
    expect(canBeAsked(null, false, "2026-12-22")).toBe(false);
    expect(canBeAsked(offer, true, "2026-12-22")).toBe(false);
    expect(canBeAsked({ ...offer, takesRequests: false }, false, "2026-12-22")).toBe(false);
  });

  it("does not for a price of zero: nothing here ever says free", () => {
    expect(canBeAsked({ ...offer, pricePer15Cents: 0 }, false, "2026-12-22")).toBe(false);
  });

  it("does not when all her hours are for her members", () => {
    expect(canBeAsked({ ...offer, weekly: [{ membersOnly: true }] }, false, "2026-12-22")).toBe(false);
    expect(canBeAsked({ ...offer, weekly: [], dates: [{ day: "2026-12-24", hours: [{ membersOnly: true }] }] }, false, "2026-12-22")).toBe(false);
  });

  it("counts ordinary hours on a date from today on, and not on a date that has passed", () => {
    const dated = { ...offer, weekly: [{ membersOnly: true }], dates: [{ day: "2026-12-22", hours: [{ membersOnly: false }] }] };
    expect(canBeAsked(dated, false, "2026-12-22")).toBe(true);
    expect(canBeAsked(dated, false, "2026-12-23")).toBe(false);
  });
});

describe("the title and the line of a search result (rules 6 to 8)", () => {
  it("invites to talk with her, by her name and account", () => {
    expect(foundTitle(maya, true)).toBe("Talk with Maya (YouTube @mayacooks) one-on-one");
    expect(foundLine(maya, first)).toBe(
      "Book a private one-on-one video call with Maya (YouTube @mayacooks) on Creator Blvd. $40.00 for 30 minutes. I teach beginners how to cook Japanese food at home.",
    );
  });

  it("says who she is, with no invitation and no price, when she cannot be asked", () => {
    expect(foundTitle(maya, false)).toBe("Maya (YouTube @mayacooks)");
    expect(foundLine(maya, null)).toBe("Maya (YouTube @mayacooks) on Creator Blvd, for private one-on-one video calls. I teach beginners how to cook Japanese food at home.");
  });

  it("is her name alone for a host with no account to show, and ends after the price without an about text", () => {
    const plain = { displayName: "Maya", about: "", socials: [] };
    expect(foundTitle(plain, true)).toBe("Talk with Maya one-on-one");
    expect(foundLine(plain, first)).toBe("Book a private one-on-one video call with Maya on Creator Blvd. $40.00 for 30 minutes.");
    expect(foundLine(plain, null)).toBe("Maya on Creator Blvd, for private one-on-one video calls.");
  });

  it("cuts a long about text at a whole word, with the three dots", () => {
    const long = { ...maya, about: "I teach beginners how to cook Japanese food at home.\n\nWe can talk about sushi rice, about choosing ingredients, and about your first dinner." };
    const line = foundLine(long, first);
    expect(Array.from(line).length).toBeLessThanOrEqual(FOUND_LINE_MAX);
    expect(line).toBe("Book a private one-on-one video call with Maya (YouTube @mayacooks) on Creator Blvd. $40.00 for 30 minutes. I teach beginners how to cook Japanese food at…");
  });

  it("never cuts the price or its length: with long names her about text gives way first, then her account", () => {
    const long = { displayName: "Maya Thompson Cooking Classes Online", about: "Sushi for beginners.", socials: [youtube] };
    const hourAndHalf = { minutes: 90, pricePer15Cents: 2000 };
    // The first sentences fit, with too little room left to begin her about text: the line ends after the price.
    expect(foundLine(long, hourAndHalf)).toBe("Book a private one-on-one video call with Maya Thompson Cooking Classes Online (YouTube @mayacooks) on Creator Blvd. $120.00 for 1 hour 30 minutes.");
    // With a long account name they do not fit: her account is left out, the price stands whole, and her about text has room again.
    const line = foundLine({ ...long, socials: [{ ...youtube, name: "japanesecookingclasseswithmaya" }] }, hourAndHalf);
    expect(line).toBe("Book a private one-on-one video call with Maya Thompson Cooking Classes Online on Creator Blvd. $120.00 for 1 hour 30 minutes. Sushi for beginners.");
    expect(Array.from(line).length).toBeLessThanOrEqual(FOUND_LINE_MAX);
    // The same when she cannot be asked.
    expect(foundLine({ ...long, socials: [{ ...youtube, name: "a".repeat(30) }], displayName: "M".repeat(100) }, null)).toBe(`${"M".repeat(100)} on Creator Blvd, for private one-on-one video calls.`);
  });

  it("writes an about text of several lines as one line", () => {
    expect(foundLine({ displayName: "Maya", about: "Cooking.\n\n  Sushi.", socials: [] }, null)).toBe("Maya on Creator Blvd, for private one-on-one video calls. Cooking. Sushi.");
  });
});

describe("the facts for machines (rule 11)", () => {
  it("says who she is, names her accounts, and lists each length with the sum her page shows", () => {
    expect(foundFacts(maya, { address, photo: "https://creatorblvd.com/host-photos/p1", asked: { pricePer15Cents: 2000, lengths: [30, 15, 60] } })).toEqual({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "ProfilePage",
          "@id": address,
          url: address,
          name: "Maya (YouTube @mayacooks)",
          mainEntity: {
            "@type": "Person",
            "@id": `${address}#person`,
            name: "Maya",
            alternateName: ["mayacooks", "maya.cooks"],
            url: address,
            description: "I teach beginners how to cook Japanese food at home.",
            image: "https://creatorblvd.com/host-photos/p1",
            // A YouTube channel by its lasting address, every other account by the address the page shows.
            sameAs: ["https://www.youtube.com/channel/UC1234567890abcdefghijkl", "https://www.instagram.com/maya.cooks"],
          },
        },
        {
          "@type": "Service",
          "@id": `${address}#call`,
          name: "One-on-one video call with Maya",
          serviceType: "One-on-one video call",
          provider: { "@id": `${address}#person` },
          url: address,
          offers: [
            { "@type": "Offer", name: "15 minutes", price: "20.00", priceCurrency: "USD", url: address },
            { "@type": "Offer", name: "30 minutes", price: "40.00", priceCurrency: "USD", url: address },
            { "@type": "Offer", name: "1 hour", price: "80.00", priceCurrency: "USD", url: address },
          ],
        },
      ],
    });
  });

  it("leaves out what she does not have: no accounts, no photo, no about text, nothing to book", () => {
    const [page, service] = foundFacts({ displayName: "Maya", about: "", socials: [] }, { address, photo: null, asked: null })["@graph"];
    expect(page.mainEntity).toEqual({ "@type": "Person", "@id": `${address}#person`, name: "Maya", url: address });
    expect(service).not.toHaveProperty("offers");
  });

  it("names an account once when two networks carry the same name", () => {
    const twice = { ...maya, socials: [youtube, { ...instagram, name: "mayacooks" }] };
    const [page] = foundFacts(twice, { address, photo: null, asked: null })["@graph"];
    expect(page.mainEntity).toMatchObject({ alternateName: ["mayacooks"] });
  });

  it("writes her own words so that they cannot end the block", () => {
    const text = factsText(foundFacts({ ...maya, displayName: "</script><script>alert(1)" }, { address, photo: null, asked: null }));
    expect(text).not.toContain("<");
    expect(JSON.parse(text)["@graph"][0].mainEntity.name).toBe("</script><script>alert(1)");
  });

  it("says what the site is, on the home page (rule 19)", () => {
    expect(siteFacts("https://creatorblvd.com")).toEqual({ "@context": "https://schema.org", "@type": "WebSite", name: "Creator Blvd", url: "https://creatorblvd.com", description: "Book a private one-on-one video call with a creator." });
  });
});

describe("an account's lasting address (rule 11)", () => {
  it("is a YouTube channel's own address, from its lasting number", () => {
    expect(lastingAddress("youtube", "UC1234567890abcdefghijkl")).toBe("https://www.youtube.com/channel/UC1234567890abcdefghijkl");
  });

  it("is nothing for another network, for a number that is no channel number, and for an account with no number", () => {
    expect(lastingAddress("tiktok", "UC1234567890abcdefghijkl")).toBeNull();
    expect(lastingAddress("youtube", "12345")).toBeNull();
    expect(lastingAddress("youtube", null)).toBeNull();
  });
});
