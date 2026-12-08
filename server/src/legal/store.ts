import type { Db } from "mongodb";
import { z } from "zod";
import { emptyLegalInfo, LEGAL_FIELD_MAX, type LegalInfo, legalFieldNames } from "../../../shared/legal.ts";

/** Every field is optional text: an admin fills them in over time, the public pages show what is missing. */
export const legalInfoSchema = z.strictObject(
  Object.fromEntries(legalFieldNames.map((field) => [field, z.string().trim().max(LEGAL_FIELD_MAX).default("")])) as Record<
    keyof LegalInfo,
    z.ZodDefault<z.ZodString>
  >,
);

interface SettingsDocument extends Partial<LegalInfo> {
  _id: string;
}

const DOCUMENT_ID = "legal";

/** The legal information, one document of the "settings" collection (so it is in every backup). */
export const createLegalStore = (db: Db) => {
  const settings = db.collection<SettingsDocument>("settings");

  const get = async (): Promise<LegalInfo> => {
    const { _id, ...stored } = (await settings.findOne({ _id: DOCUMENT_ID })) ?? { _id: DOCUMENT_ID };
    return { ...emptyLegalInfo(), ...stored };
  };

  const save = async (info: LegalInfo) => {
    await settings.replaceOne({ _id: DOCUMENT_ID }, info, { upsert: true });
    return get();
  };

  return { get, save };
};

export type LegalStore = ReturnType<typeof createLegalStore>;
