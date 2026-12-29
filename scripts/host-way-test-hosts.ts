/**
 * For the check scripts of plans/78 (hosts whose customers' cards are charged in the host's own
 * name): Stripe's own test values for a person in each country, and what a script sends in the
 * host's place to an account opened without a Stripe dashboard. Stripe's test mode only.
 */
export type TestHost = {
  currency: string;
  phone: string;
  address?: { city: string; postal_code?: string; state?: string };
  bank: Record<string, string>;
  individual?: Record<string, unknown>;
  /** Stripe asks for something only its own form can take, so a script cannot make this account able to pay a bank. */
  bankOnlyByForm?: true;
  /** One of Stripe's test cards from this country, where Stripe has one (it has none for Gibraltar). */
  homeCard?: string;
};

/** Stripe's own test values for an activated account of a person in each country. */
export const TEST_HOSTS: Record<string, TestHost> = {
  AU: { currency: "aud", phone: "+61400000000", address: { city: "Sydney", state: "NSW", postal_code: "2000" }, bank: { routing_number: "110000", account_number: "000123456" }, homeCard: "pm_card_au" },
  GI: { currency: "gbp", phone: "+35020012345", address: { city: "Gibraltar", postal_code: "GX11 1AA" }, bank: { account_number: "GI75NWBK000000007099453" } },
  HK: { currency: "hkd", phone: "0000000000", address: { city: "Hong Kong" }, bank: { routing_number: "110-000", account_number: "000123-456" }, individual: { id_number: "000000000" }, homeCard: "pm_card_hk" },
  JP: {
    currency: "jpy",
    phone: "+81312345678",
    bank: { routing_number: "1100000", account_number: "0001234", account_holder_name: "ジェニー ローゼン" },
    individual: {
      first_name_kana: "ジェニー",
      last_name_kana: "ローゼン",
      first_name_kanji: "ジェニー",
      last_name_kanji: "ローゼン",
      address_kana: { postal_code: "1500001", state: "トウキヨウト", city: "シブヤク", town: "ジングウマエ 1-", line1: "1-1" },
      address_kanji: { postal_code: "1500001", state: "東京都", city: "渋谷区", town: "神宮前 1丁目", line1: "1-1" },
      verification: { document: { front: "file_identity_document_success" } },
    },
    homeCard: "pm_card_jp",
  },
  NZ: { currency: "nzd", phone: "+64211234567", address: { city: "Auckland", postal_code: "1010" }, bank: { routing_number: "110000", account_number: "0000000010" }, homeCard: "pm_card_nz" },
  // (Singapore: before it pays a bank, Stripe asks the host for a "proof of liveness", a check of the living person
  // that only Stripe's own form can make. Tried in test mode on 3 December 2026: no value a script may send is taken.)
  SG: {
    currency: "sgd",
    phone: "+6581234567",
    address: { city: "Singapore", postal_code: "018956" },
    bank: { routing_number: "1100-000", account_number: "000123456" },
    individual: { full_name_aliases: [""], nationality: "SG", id_number: "000000000", verification: { document: { front: "file_identity_document_success" } } },
    bankOnlyByForm: true,
    homeCard: "pm_card_sg",
  },
  // Paid in her own name since plans/188 (every country outside the United States), with Stripe's test bank accounts
  // for each country (docs.stripe.com/connect/testing, "Bank numbers").
  GB: { currency: "gbp", phone: "+442071234567", address: { city: "London", postal_code: "SW1A 1AA" }, bank: { routing_number: "108800", account_number: "00012345" }, homeCard: "pm_card_gb" },
  BE: { currency: "eur", phone: "0000000000", address: { city: "Brussels", postal_code: "1000" }, bank: { account_number: "BE62510007547061" }, homeCard: "pm_card_be" },
  SE: { currency: "sek", phone: "0000000000", address: { city: "Stockholm", postal_code: "111 20" }, bank: { account_number: "SE3550000000054910000003" }, homeCard: "pm_card_se" },
  CH: { currency: "chf", phone: "0000000000", address: { city: "Zurich", postal_code: "8001" }, bank: { account_number: "CH9300762011623852957" }, homeCard: "pm_card_ch" },
  // (Hungary is paid Connect's way, in US dollars: plans/188, "What is not built". Its test values are here for the
  // account of a host who moves there: scripts/own-currency-check.ts.)
  HU: { currency: "huf", phone: "0000000000", address: { city: "Budapest", postal_code: "1051" }, bank: { account_number: "HU42117730161111101800000000" }, homeCard: "pm_card_hu" },
};

/** What a script sends, in the host's place, to an account opened without a Stripe dashboard: a person, the agreement, a bank account. */
export function hostsTyping(country: string, email: string): Record<string, unknown> {
  const test = TEST_HOSTS[country];
  return {
    business_type: "individual",
    individual: {
      first_name: "Jenny",
      last_name: "Rosen",
      dob: { day: 1, month: 1, year: 1901 },
      email,
      phone: test.phone,
      ...(test.address ? { address: { line1: "address_full_match", country, ...test.address } } : {}),
      ...(test.individual ?? {}),
    },
    tos_acceptance: { date: Math.floor(Date.now() / 1000), ip: "8.8.8.8" },
    external_account: { object: "bank_account", country, currency: test.currency, ...test.bank },
  };
}
