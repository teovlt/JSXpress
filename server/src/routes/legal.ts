import { Router } from "express";
import type { LegalStore } from "../legal/store.ts";

/** GET /api/legal: what the legal notice and the privacy policy show. Public: it is on every site anyway. */
export const legalRouter = (store: LegalStore) => {
  const router = Router();
  router.get("/", async (_req, res) => {
    res.json(await store.get());
  });
  return router;
};
