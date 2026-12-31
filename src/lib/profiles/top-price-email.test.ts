import { describe, expect, it } from "vitest";
import { topPriceEmail } from "./top-price-email";
import { APP_NAME } from "@/lib/home/app-name";

describe("the email a host gets when her price came down with her top price (plans/48)", () => {
  const { subject, text } = topPriceEmail({ name: "Hana" }, { topPricePer15Cents: 150_000, priceWas: 200_000 }, "https://connect.example");
  it("says the new price in its subject", () => {
    expect(subject).toBe(`Your price on ${APP_NAME} is now $6,000.00 per hour`);
  });
  it("says what the price was, what it is now, and that nothing already made changes", () => {
    expect(text).toContain("Hi Hana,");
    expect(text).toContain("it is now $6,000.00 per hour");
    expect(text).toContain("Your price was $8,000.00 per hour");
    expect(text).toContain("we have set it to $6,000.00");
    expect(text).toContain("Requests and calls already made keep the price they were made at.");
  });
  it("says where the host can change her price, and whom to write to", () => {
    // Not "any price up to": a host with members cannot go below her member price.
    expect(text).toContain("The highest it can be is $6,000.00 per hour");
    expect(text).not.toContain("any price");
    expect(text).toContain("https://connect.example/host");
    expect(text).toMatch(/write to \S+@\S+\./);
  });
});
