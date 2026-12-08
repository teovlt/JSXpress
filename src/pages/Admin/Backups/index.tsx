import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError, api } from "@/lib/api";

interface BackupFile {
  name: string;
  sizeBytes: number;
  createdAt: string;
}

interface BackupsState {
  enabled: boolean;
  schedule: string | null;
  emailsCopies: boolean;
  backups: BackupFile[];
}

const formatSize = (bytes: number, locale: string) =>
  new Intl.NumberFormat(locale, { style: "unit", unit: bytes < 1024 * 1024 ? "kilobyte" : "megabyte", maximumFractionDigits: 1 }).format(
    bytes < 1024 * 1024 ? bytes / 1024 : bytes / 1024 / 1024,
  );

/** Encrypted backups of the database: the automatic ones and those made from here, ready to download. */
export const AdminBackups = () => {
  const { t, i18n } = useTranslation();
  const [state, setState] = useState<BackupsState>();
  const [running, setRunning] = useState(false);

  const load = useCallback(async () => {
    try {
      setState(await api<BackupsState>("/admin/backups"));
    } catch {
      toast.error(t("authErrors.UNKNOWN"));
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  const backUpNow = async () => {
    setRunning(true);
    try {
      await api("/admin/backups", { method: "POST" });
      toast.success(t("admin.backups.done"));
      await load();
    } catch (error) {
      toast.error(error instanceof ApiError && error.status === 409 ? t("admin.backups.disabled") : t("admin.backups.failed"));
    } finally {
      setRunning(false);
    }
  };

  if (!state) return null;

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("admin.backups.title")}</h1>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t("admin.backups.statusTitle")}</h2>
          </CardTitle>
          <CardDescription>{t("admin.backups.statusDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <ul className="flex flex-col gap-1 text-sm">
            <li>
              {!state.enabled
                ? t("admin.backups.disabled")
                : state.schedule
                  ? t("admin.backups.scheduled", { schedule: state.schedule })
                  : t("admin.backups.manualOnly")}
            </li>
            {state.enabled && <li>{state.emailsCopies ? t("admin.backups.emailed") : t("admin.backups.notEmailed")}</li>}
          </ul>
          <div>
            <Button onClick={backUpNow} disabled={!state.enabled || running}>
              {running ? t("admin.backups.running") : t("admin.backups.now")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t("admin.backups.listTitle")}</h2>
          </CardTitle>
          <CardDescription>{t("admin.backups.listDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          {state.backups.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("admin.backups.empty")}</p>
          ) : (
            <ul className="divide-y">
              {state.backups.map((backup) => (
                <li key={backup.name} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="font-medium">
                      {new Date(backup.createdAt).toLocaleString(i18n.language, { dateStyle: "long", timeStyle: "short" })}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {backup.name} · {formatSize(backup.sizeBytes, i18n.language)}
                    </p>
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <a href={`/api/admin/backups/${encodeURIComponent(backup.name)}`} download>
                      {t("admin.backups.download")}
                    </a>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
};
