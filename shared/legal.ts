/**
 * What the legal notice ("mentions légales") and the privacy policy need to know about the site's publisher and its
 * host. Filled in from the back office (/admin/legal), stored in MongoDB, shown on the public legal pages.
 * Plain values only: this file is read by the front-end and by the server.
 */
export const legalFields = {
  publisher: [
    "publisherName",
    "publisherStatus",
    "publisherAddress",
    "publisherRegistration",
    "publisherVat",
    "publisherEmail",
    "publisherPhone",
    "publicationDirector",
  ],
  host: ["hostName", "hostAddress", "hostContact"],
} as const;

export type LegalField = (typeof legalFields)[keyof typeof legalFields][number];

export type LegalInfo = Record<LegalField, string>;

export const legalFieldNames: readonly LegalField[] = [...legalFields.publisher, ...legalFields.host];

/** Longest value accepted for one field. */
export const LEGAL_FIELD_MAX = 300;

export const emptyLegalInfo = (): LegalInfo => Object.fromEntries(legalFieldNames.map((field) => [field, ""])) as LegalInfo;
