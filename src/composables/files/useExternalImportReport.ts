import { useI18n } from "../../i18n";
import { showAppAlert } from "../app/useAppAlerts";
import {
  summarizeImportWarnings,
  type ImportReportScope,
} from "../../utils/files/external-import/report";
import type { ImportedBundle } from "../../utils/files/external-import/types";

const MAX_SUBJECTS = 5;

/** Shows what could not be converted after importing files from another API client. */
export function useExternalImportReport() {
  const { t } = useI18n();

  function reportImportWarnings(bundles: ImportedBundle[], scope: ImportReportScope) {
    const groups = summarizeImportWarnings(bundles, scope);
    if (!groups.length) return;
    const lines = groups.map(({ code, subjects }) => {
      const shown = subjects.slice(0, MAX_SUBJECTS).join(", ");
      const more = subjects.length > MAX_SUBJECTS
        ? ` ${t("importReport.more", { count: subjects.length - MAX_SUBJECTS })}`
        : "";
      return `• ${t(`importReport.${code}`, { count: subjects.length })}: ${shown}${more}`;
    });
    showAppAlert([t("importReport.intro"), "", ...lines].join("\n"), {
      title: t("importReport.title"),
    });
  }

  return { reportImportWarnings };
}
