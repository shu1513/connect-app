/**
 * The texts of the legal documents (plans/46-agreements-live.md): one file for each version under
 * ./documents, named here. The list of versions itself, with the days, is in versions.ts; this
 * file adds the words, and the checks that need them.
 */
import type { LinkFor } from "./parse";
import communityRules20261120 from "./documents/community-rules/2026-11-20";
import communityRules20261130 from "./documents/community-rules/2026-11-30";
import communityRules20261203 from "./documents/community-rules/2026-12-03";
import communityRules20261223 from "./documents/community-rules/2026-12-23";
import communityRules20261231 from "./documents/community-rules/2026-12-31";
import copyrightPolicy20261120 from "./documents/copyright-policy/2026-11-20";
import copyrightPolicy20261203 from "./documents/copyright-policy/2026-12-03";
import copyrightPolicy20261223 from "./documents/copyright-policy/2026-12-23";
import faceCheckNotice20261130 from "./documents/face-check-notice/2026-11-30";
import faceCheckNotice20261203 from "./documents/face-check-notice/2026-12-03";
import faceCheckNotice20261226 from "./documents/face-check-notice/2026-12-26";
import hostAgreement20261120 from "./documents/host-agreement/2026-11-20";
import hostAgreement20261130 from "./documents/host-agreement/2026-11-30";
import hostAgreement20261203 from "./documents/host-agreement/2026-12-03";
import hostAgreement20261204 from "./documents/host-agreement/2026-12-04";
import hostAgreement20261205 from "./documents/host-agreement/2026-12-05";
import hostAgreement20261206 from "./documents/host-agreement/2026-12-06";
import hostAgreement20261207 from "./documents/host-agreement/2026-12-07";
import hostAgreement20261208 from "./documents/host-agreement/2026-12-08";
import hostAgreement20261209 from "./documents/host-agreement/2026-12-09";
import hostAgreement20261210 from "./documents/host-agreement/2026-12-10";
import hostAgreement20261211 from "./documents/host-agreement/2026-12-11";
import hostAgreement20261212 from "./documents/host-agreement/2026-12-12";
import hostAgreement20261213 from "./documents/host-agreement/2026-12-13";
import hostAgreement20261214 from "./documents/host-agreement/2026-12-14";
import hostAgreement20261215 from "./documents/host-agreement/2026-12-15";
import hostAgreement20261217 from "./documents/host-agreement/2026-12-17";
import hostAgreement20261220 from "./documents/host-agreement/2026-12-20";
import hostAgreement20261221 from "./documents/host-agreement/2026-12-21";
import hostAgreement20261223 from "./documents/host-agreement/2026-12-23";
import hostAgreement20261225 from "./documents/host-agreement/2026-12-25";
import hostAgreement20261226 from "./documents/host-agreement/2026-12-26";
import hostAgreement20261228 from "./documents/host-agreement/2026-12-28";
import hostAgreement20261229 from "./documents/host-agreement/2026-12-29";
import hostAgreement20261230 from "./documents/host-agreement/2026-12-30";
import hostAgreement20261231 from "./documents/host-agreement/2026-12-31";
import identityCheckNotice20261120 from "./documents/identity-check-notice/2026-11-20";
import identityCheckNotice20261130 from "./documents/identity-check-notice/2026-11-30";
import identityCheckNotice20261201 from "./documents/identity-check-notice/2026-12-01";
import identityCheckNotice20261203 from "./documents/identity-check-notice/2026-12-03";
import identityCheckNotice20261204 from "./documents/identity-check-notice/2026-12-04";
import identityCheckNotice20261205 from "./documents/identity-check-notice/2026-12-05";
import identityCheckNotice20261223 from "./documents/identity-check-notice/2026-12-23";
import identityCheckNotice20261226 from "./documents/identity-check-notice/2026-12-26";
import identityCheckNotice20261230 from "./documents/identity-check-notice/2026-12-30";
import identityCheckNotice20270101 from "./documents/identity-check-notice/2027-01-01";
import paymentTerms20261120 from "./documents/payment-terms/2026-11-20";
import paymentTerms20261203 from "./documents/payment-terms/2026-12-03";
import paymentTerms20261206 from "./documents/payment-terms/2026-12-06";
import paymentTerms20261211 from "./documents/payment-terms/2026-12-11";
import paymentTerms20261215 from "./documents/payment-terms/2026-12-15";
import paymentTerms20261217 from "./documents/payment-terms/2026-12-17";
import paymentTerms20261219 from "./documents/payment-terms/2026-12-19";
import paymentTerms20261220 from "./documents/payment-terms/2026-12-20";
import paymentTerms20261223 from "./documents/payment-terms/2026-12-23";
import paymentTerms20261225 from "./documents/payment-terms/2026-12-25";
import paymentTerms20261228 from "./documents/payment-terms/2026-12-28";
import paymentTerms20261230 from "./documents/payment-terms/2026-12-30";
import paymentTerms20261231 from "./documents/payment-terms/2026-12-31";
import privacyPolicy20261120 from "./documents/privacy-policy/2026-11-20";
import privacyPolicy20261130 from "./documents/privacy-policy/2026-11-30";
import privacyPolicy20261201 from "./documents/privacy-policy/2026-12-01";
import privacyPolicy20261202 from "./documents/privacy-policy/2026-12-02";
import privacyPolicy20261203 from "./documents/privacy-policy/2026-12-03";
import privacyPolicy20261204 from "./documents/privacy-policy/2026-12-04";
import privacyPolicy20261205 from "./documents/privacy-policy/2026-12-05";
import privacyPolicy20261206 from "./documents/privacy-policy/2026-12-06";
import privacyPolicy20261207 from "./documents/privacy-policy/2026-12-07";
import privacyPolicy20261208 from "./documents/privacy-policy/2026-12-08";
import privacyPolicy20261209 from "./documents/privacy-policy/2026-12-09";
import privacyPolicy20261210 from "./documents/privacy-policy/2026-12-10";
import privacyPolicy20261211 from "./documents/privacy-policy/2026-12-11";
import privacyPolicy20261212 from "./documents/privacy-policy/2026-12-12";
import privacyPolicy20261214 from "./documents/privacy-policy/2026-12-14";
import privacyPolicy20261216 from "./documents/privacy-policy/2026-12-16";
import privacyPolicy20261217 from "./documents/privacy-policy/2026-12-17";
import privacyPolicy20261219 from "./documents/privacy-policy/2026-12-19";
import privacyPolicy20261221 from "./documents/privacy-policy/2026-12-21";
import privacyPolicy20261222 from "./documents/privacy-policy/2026-12-22";
import privacyPolicy20261223 from "./documents/privacy-policy/2026-12-23";
import privacyPolicy20261224 from "./documents/privacy-policy/2026-12-24";
import privacyPolicy20261225 from "./documents/privacy-policy/2026-12-25";
import privacyPolicy20261226 from "./documents/privacy-policy/2026-12-26";
import privacyPolicy20261230 from "./documents/privacy-policy/2026-12-30";
import privacyPolicy20261231 from "./documents/privacy-policy/2026-12-31";
import termsOfService20261120 from "./documents/terms-of-service/2026-11-20";
import termsOfService20261130 from "./documents/terms-of-service/2026-11-30";
import termsOfService20261203 from "./documents/terms-of-service/2026-12-03";
import termsOfService20261204 from "./documents/terms-of-service/2026-12-04";
import termsOfService20261206 from "./documents/terms-of-service/2026-12-06";
import termsOfService20261207 from "./documents/terms-of-service/2026-12-07";
import termsOfService20261208 from "./documents/terms-of-service/2026-12-08";
import termsOfService20261214 from "./documents/terms-of-service/2026-12-14";
import termsOfService20261215 from "./documents/terms-of-service/2026-12-15";
import termsOfService20261217 from "./documents/terms-of-service/2026-12-17";
import termsOfService20261223 from "./documents/terms-of-service/2026-12-23";
import termsOfService20261226 from "./documents/terms-of-service/2026-12-26";
import termsOfService20261231 from "./documents/terms-of-service/2026-12-31";

import { dayOf, DOCUMENT_NAMES, DOCUMENTS, isDocumentName, NOTICE_DAYS, versionsOf, type DocumentName } from "./versions";

export * from "./versions";

/** Every version's text. A version named in versions.ts without a text here fails a test. */
export const TEXTS: Record<DocumentName, Record<string, string>> = {
  "terms-of-service": { "2026-11-20": termsOfService20261120, "2026-11-30": termsOfService20261130, "2026-12-03": termsOfService20261203, "2026-12-04": termsOfService20261204, "2026-12-06": termsOfService20261206, "2026-12-07": termsOfService20261207, "2026-12-08": termsOfService20261208, "2026-12-14": termsOfService20261214, "2026-12-15": termsOfService20261215, "2026-12-17": termsOfService20261217, "2026-12-23": termsOfService20261223, "2026-12-26": termsOfService20261226, "2026-12-31": termsOfService20261231 },
  "payment-terms": { "2026-11-20": paymentTerms20261120, "2026-12-03": paymentTerms20261203, "2026-12-06": paymentTerms20261206, "2026-12-11": paymentTerms20261211, "2026-12-15": paymentTerms20261215, "2026-12-17": paymentTerms20261217, "2026-12-19": paymentTerms20261219, "2026-12-20": paymentTerms20261220, "2026-12-23": paymentTerms20261223, "2026-12-25": paymentTerms20261225, "2026-12-28": paymentTerms20261228, "2026-12-30": paymentTerms20261230, "2026-12-31": paymentTerms20261231 },
  "community-rules": { "2026-11-20": communityRules20261120, "2026-11-30": communityRules20261130, "2026-12-03": communityRules20261203, "2026-12-23": communityRules20261223, "2026-12-31": communityRules20261231 },
  "host-agreement": { "2026-11-20": hostAgreement20261120, "2026-11-30": hostAgreement20261130, "2026-12-03": hostAgreement20261203, "2026-12-04": hostAgreement20261204, "2026-12-05": hostAgreement20261205, "2026-12-06": hostAgreement20261206, "2026-12-07": hostAgreement20261207, "2026-12-08": hostAgreement20261208, "2026-12-09": hostAgreement20261209, "2026-12-10": hostAgreement20261210, "2026-12-11": hostAgreement20261211, "2026-12-12": hostAgreement20261212, "2026-12-13": hostAgreement20261213, "2026-12-14": hostAgreement20261214, "2026-12-15": hostAgreement20261215, "2026-12-17": hostAgreement20261217, "2026-12-20": hostAgreement20261220, "2026-12-21": hostAgreement20261221, "2026-12-23": hostAgreement20261223, "2026-12-25": hostAgreement20261225, "2026-12-26": hostAgreement20261226, "2026-12-28": hostAgreement20261228, "2026-12-29": hostAgreement20261229, "2026-12-30": hostAgreement20261230, "2026-12-31": hostAgreement20261231 },
  "privacy-policy": { "2026-11-20": privacyPolicy20261120, "2026-11-30": privacyPolicy20261130, "2026-12-01": privacyPolicy20261201, "2026-12-02": privacyPolicy20261202, "2026-12-03": privacyPolicy20261203, "2026-12-04": privacyPolicy20261204, "2026-12-05": privacyPolicy20261205, "2026-12-06": privacyPolicy20261206, "2026-12-07": privacyPolicy20261207, "2026-12-08": privacyPolicy20261208, "2026-12-09": privacyPolicy20261209, "2026-12-10": privacyPolicy20261210, "2026-12-11": privacyPolicy20261211, "2026-12-12": privacyPolicy20261212, "2026-12-14": privacyPolicy20261214, "2026-12-16": privacyPolicy20261216, "2026-12-17": privacyPolicy20261217, "2026-12-19": privacyPolicy20261219, "2026-12-21": privacyPolicy20261221, "2026-12-22": privacyPolicy20261222, "2026-12-23": privacyPolicy20261223, "2026-12-24": privacyPolicy20261224, "2026-12-25": privacyPolicy20261225, "2026-12-26": privacyPolicy20261226, "2026-12-30": privacyPolicy20261230, "2026-12-31": privacyPolicy20261231 },
  "copyright-policy": { "2026-11-20": copyrightPolicy20261120, "2026-12-03": copyrightPolicy20261203, "2026-12-23": copyrightPolicy20261223 },
  "identity-check-notice": { "2026-11-20": identityCheckNotice20261120, "2026-11-30": identityCheckNotice20261130, "2026-12-01": identityCheckNotice20261201, "2026-12-03": identityCheckNotice20261203, "2026-12-04": identityCheckNotice20261204, "2026-12-05": identityCheckNotice20261205, "2026-12-23": identityCheckNotice20261223, "2026-12-26": identityCheckNotice20261226, "2026-12-30": identityCheckNotice20261230, "2027-01-01": identityCheckNotice20270101 },
  "face-check-notice": { "2026-11-30": faceCheckNotice20261130, "2026-12-03": faceCheckNotice20261203, "2026-12-26": faceCheckNotice20261226 },
};

/** The text of one version, or null when there is no such version. */
export function textOf(name: DocumentName, version: string): string | null {
  return TEXTS[name][version] ?? null;
}

const DAY_MS = 24 * 3_600_000;

/**
 * The blanks still in a text, each once: "[COMPANY NAME]", "[PERIOD: we propose 2 years]", and a number that
 * is still to be settled, "[12]". The text is wrapped, so a blank can run over two lines ("[LEGAL" / "EMAIL]");
 * the lines are joined before looking. The same shape as the reader's own (parse.ts).
 */
export function blanksIn(text: string): string[] {
  return [...new Set(text.replace(/\s+/g, " ").match(/\[(?:[A-Z][A-Z0-9 ,'-]+|[0-9]+)(?::[^\]]*)?\]/g) ?? [])];
}

/** Where a link inside a document leads: another document by its file name, a path of the site, or an address outside. */
export const linkFor: LinkFor = (target) => {
  if (/^https?:\/\//.test(target)) return { href: target, outside: true };
  if (target.startsWith("/")) return { href: target, outside: false };
  const name = target.replace(/\.md$/, "");
  return isDocumentName(name) ? { href: DOCUMENTS[name].path, outside: false } : null;
};

/**
 * What is wrong with the list and its texts, in words. Empty when all is well; a test fails otherwise.
 */
export function registryProblems(): string[] {
  const problems: string[] = [];
  for (const name of DOCUMENT_NAMES) {
    const versions = versionsOf(name);
    if (versions.length === 0) problems.push(`${name} has no version`);
    const seen = new Set<string>();
    versions.forEach((v, index) => {
      if (seen.has(v.version)) problems.push(`${name} names the version ${v.version} twice`);
      seen.add(v.version);
      const text = textOf(name, v.version) ?? "";
      if (!text.trim()) problems.push(`${name} ${v.version} has no text`);
      if (Number.isNaN(dayOf(v.effectiveFrom).getTime()) || Number.isNaN(dayOf(v.addedOn).getTime())) problems.push(`${name} ${v.version} has a day that is not a day`);
      if (!v.draft && blanksIn(text).length > 0) problems.push(`${name} ${v.version} is published but still has blanks: ${blanksIn(text).slice(0, 3).join(", ")}`);
      if (index > 0 && !v.summary.trim()) problems.push(`${name} ${v.version} does not say what changed`);
      const before = versions[index - 1];
      // The 30 days are owed to people who hold a version in force. After a draft nothing was in force.
      // Two versions on one day: which one is in effect, and which one people were told about, would depend on their order in the list.
      if (before && before.effectiveFrom === v.effectiveFrom) problems.push(`${name} ${v.version} takes effect on the same day as ${before.version}`);
      if (v.urgent !== undefined && !v.urgent.trim()) problems.push(`${name} ${v.version} is marked urgent without saying why`);
      if (before && !before.draft && !v.urgent?.trim() && dayOf(v.effectiveFrom).getTime() - dayOf(v.addedOn).getTime() < NOTICE_DAYS * DAY_MS) {
        problems.push(`${name} ${v.version} takes effect less than ${NOTICE_DAYS} days after it was added, and gives no reason for the hurry`);
      }
      if (before && v.draft && !before.draft) problems.push(`${name} ${v.version} is a draft after a published version`);
    });
  }
  return problems;
}
