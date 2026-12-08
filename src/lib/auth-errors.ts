import type { TFunction } from "i18next";

/** Turns a Better Auth error into a translated sentence (codes listed under "authErrors" in the locales). */
export const authErrorMessage = (t: TFunction, error: { code?: string; message?: string } | null | undefined) =>
  t(`authErrors.${error?.code ?? "UNKNOWN"}`, { defaultValue: error?.message || t("authErrors.UNKNOWN") });
