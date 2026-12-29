import { describe, expect, it } from "vitest";
import { payoutAccountRequest, statementSuffix } from "./host-account";
import { HOST_WAY_COUNTRIES } from "./pay-way";
import { HOST_COUNTRIES } from "@/lib/profiles/countries";
import { APP_NAME } from "@/lib/home/app-name";

const jo = { id: "user_1", name: "Jo Host", email: "jo@example.test" };

describe("what Stripe is asked for when a host's payout account is opened", () => {
  // plans/83-a-host-changes-her-country.md: the account she had before a change of country was closed, and Stripe
  // must never answer with that one.
  it("gives a host who has changed her country a label of its own for every change, and everyone else the label they always had", () => {
    expect(payoutAccountRequest(jo, "US", null, 0).idempotencyKey).toBe("host-account:user_1");
    expect(payoutAccountRequest(jo, "GB", null, 0).idempotencyKey).toBe("host-account:user_1:GB");
    expect(payoutAccountRequest(jo, "CA", null, 1).idempotencyKey).toBe("host-account:user_1:CA:1");
    // Back to a country she had before: not the label the closed account was opened under.
    expect(payoutAccountRequest(jo, "US", null, 2).idempotencyKey).toBe("host-account:user_1:US:2");
    expect(payoutAccountRequest(jo, "GB", null, 2).idempotencyKey).toBe("host-account:user_1:GB:2");
    // Only the label differs: what Stripe is asked for is the same.
    expect(payoutAccountRequest(jo, "GB", null, 2).params).toEqual(payoutAccountRequest(jo, "GB", null).params);
  });
  it("is, for a host in the United States, exactly what it always was", () => {
    // Field for field the request the app sent before hosts abroad existed (src/lib/payments/hosts.ts at pull request 47).
    expect(payoutAccountRequest(jo, "US", "https://connect.example")).toEqual({
      params: {
        contact_email: "jo@example.test",
        display_name: "Jo Host",
        defaults: { responsibilities: { fees_collector: "application", losses_collector: "application" } },
        dashboard: "express",
        identity: { country: "us" },
        configuration: { recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } } },
      },
      idempotencyKey: "host-account:user_1",
    });
  });
  it("for a host abroad also asks for card payments, in their country, with what Stripe would otherwise ask them about a business", () => {
    const { params, idempotencyKey } = payoutAccountRequest(jo, "GB", "https://connect.example");
    expect(idempotencyKey).toBe("host-account:user_1:GB");
    expect(params).toEqual({
      contact_email: "jo@example.test",
      display_name: "Jo Host",
      defaults: {
        responsibilities: { fees_collector: "application", losses_collector: "application" },
        profile: { business_url: "https://connect.example", product_description: `Private one-on-one video calls with fans, booked and paid for on ${APP_NAME}.` },
      },
      dashboard: "express",
      identity: { country: "gb" },
      configuration: {
        recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } },
        // (Since plans/189 her customers' cards are charged in her name, so the name on card statements is set too.)
        merchant: { mcc: "8999", capabilities: { card_payments: { requested: true } }, statement_descriptor: { descriptor: "CONNECT CALL", prefix: "CONNECT" } },
      },
    });
  });
  it("for a host whose customers' cards are charged in the host's name also sets the name on card statements to Connect's", () => {
    for (const country of HOST_WAY_COUNTRIES) {
      const { params, idempotencyKey } = payoutAccountRequest(jo, country, "https://connect.example");
      expect(idempotencyKey).toBe(`host-account:user_1:${country}`);
      // Everything else is what a host abroad has always been opened with.
      const abroad = payoutAccountRequest(jo, "GB", "https://connect.example").params as { configuration: { recipient: unknown; merchant: Record<string, unknown> } };
      expect(params).toEqual({ ...abroad, identity: { country: country.toLowerCase() } });
    }
  });
  it("sets no name for card statements for a host in the United States: her account never takes a card payment", () => {
    const merchant = (payoutAccountRequest(jo, "US", null).params.configuration as { merchant?: Record<string, unknown> }).merchant;
    expect(merchant?.statement_descriptor).toBeUndefined();
    // Nor for a host in Hungary, who is paid Connect's way too (plans/189, "What is not built").
    expect((payoutAccountRequest(jo, "HU", null).params.configuration as { merchant?: Record<string, unknown> }).merchant?.statement_descriptor).toBeUndefined();
    // Every other country of the list is paid in the host's own name (plans/189).
    for (const { code } of HOST_COUNTRIES.filter((one) => one.code !== "US" && one.code !== "HU")) {
      const abroad = (payoutAccountRequest(jo, code, null).params.configuration as { merchant?: Record<string, unknown> }).merchant;
      expect(abroad?.statement_descriptor, code).toEqual({ descriptor: "CONNECT CALL", prefix: "CONNECT" });
    }
  });
  it("leaves the web address out when there is no public one to give", () => {
    const { params } = payoutAccountRequest(jo, "DE", null);
    expect((params.defaults as { profile: Record<string, unknown> }).profile).toEqual({ product_description: `Private one-on-one video calls with fans, booked and paid for on ${APP_NAME}.` });
    expect((params.identity as { country: string }).country).toBe("de");
  });
  it("uses one label for a person in a country, so a second press opens no second account", () => {
    expect(payoutAccountRequest(jo, "FR", null).idempotencyKey).toBe(payoutAccountRequest(jo, "FR", "https://connect.example").idempotencyKey);
    expect(payoutAccountRequest(jo, "US", null).idempotencyKey).toBe(payoutAccountRequest(jo, "US", "https://connect.example").idempotencyKey);
  });
  it("gives a host abroad another label than the US one, so a US account opened earlier and never saved does not block theirs", () => {
    expect(payoutAccountRequest(jo, "FR", null).idempotencyKey).not.toBe(payoutAccountRequest(jo, "US", null).idempotencyKey);
  });
});

describe("the host's short name on the customer's card statement", () => {
  it("is the first word of the name and the first letter of the second, in capitals", () => {
    expect(statementSuffix("Tom Tester")).toBe("TOM T");
    expect(statementSuffix("  maria   de la cruz ")).toBe("MARIA D");
    expect(statementSuffix("Cher")).toBe("CHER");
  });
  it("drops what Stripe does not take: accents, signs and anything that is not a Latin letter or a digit", () => {
    expect(statementSuffix("José Ñandú")).toBe("JOSE N");
    expect(statementSuffix("\"Tom*\" <Tester>")).toBe("TOM T");
    expect(statementSuffix("DJ 99")).toBe("DJ 9");
    // The second word stays the second: one without a Latin letter or digit is left out, not skipped over.
    expect(statementSuffix("Tom 田中 Smith")).toBe("TOM");
  });
  it("fits behind \"CONNECT* \" in Stripe's 22 characters", () => {
    expect(statementSuffix("Bartholomewington Smith")).toBe("BARTHOLOMEW S");
    for (const name of ["Bartholomewington Smith", "Maximilianus", "A B"]) expect(`CONNECT* ${statementSuffix(name)}`.length).toBeLessThanOrEqual(22);
  });
  it("is \"CALL\" for a name without a Latin letter", () => {
    expect(statementSuffix("山田 太郎")).toBe("CALL");
    expect(statementSuffix("123 456")).toBe("CALL");
    expect(statementSuffix("24 7 Fitness")).toBe("CALL");
    expect(statementSuffix("")).toBe("CALL");
  });
});
