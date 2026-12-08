import type { LegalInfo } from "@shared/legal";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

/** The publisher and host details entered in /admin/legal. `undefined` while loading, `null` if the API failed. */
export const useLegalInfo = () => {
  const [info, setInfo] = useState<LegalInfo | null>();

  useEffect(() => {
    let current = true;
    api<LegalInfo>("/legal").then(
      (loaded) => current && setInfo(loaded),
      () => current && setInfo(null),
    );
    return () => {
      current = false;
    };
  }, []);

  return info;
};
