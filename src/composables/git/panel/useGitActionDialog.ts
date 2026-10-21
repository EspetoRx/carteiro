import { nextTick, reactive, ref, toRefs, type Ref } from "vue";
import { useI18n } from "../../../i18n";
import type { GitActionDialog, GitActionField } from "../../../types/git/panel";
import type { GitRepository } from "./useGitRepository";

export function useGitActionDialog(repository: GitRepository, isActionsMenuOpen: Ref<boolean>) {
  const { t } = useI18n();
  const { commandOutput } = toRefs(repository);
  const gitActionDialog = ref<GitActionDialog | null>(null);
  const gitActionDialogError = ref("");
  const gitActionDialogSubmitting = ref(false);

  function openGitActionDialog(
    title: string,
    submitLabel: string,
    fields: GitActionField[],
    onSubmit: (values: Record<string, string>) => Promise<boolean | void>,
    description?: string,
    danger = false,
  ) {
    if (!fields.length) return;
    gitActionDialogError.value = "";
    isActionsMenuOpen.value = false;
    void nextTick(() => {
      gitActionDialog.value = { title, submitLabel, description, danger, fields, onSubmit };
      void nextTick(() =>
        document
          .querySelector<HTMLInputElement | HTMLSelectElement>(
            ".git-action-dialog input, .git-action-dialog select",
          )
          ?.focus(),
      );
    });
  }

  function closeGitActionDialog() {
    if (gitActionDialogSubmitting.value) return;
    gitActionDialog.value = null;
    gitActionDialogError.value = "";
  }

  async function submitGitActionDialog() {
    const dialog = gitActionDialog.value;
    if (!dialog || gitActionDialogSubmitting.value) return;
    const values = Object.fromEntries(
      dialog.fields.map((field) => [field.key, field.value.trim()]),
    );
    const missing = dialog.fields.find(
      (field) => !field.optional && !values[field.key],
    );
    if (missing) {
      gitActionDialogError.value = t("git.menu.fieldRequired", {
        field: missing.label,
      });
      return;
    }
    gitActionDialogSubmitting.value = true;
    gitActionDialogError.value = "";
    commandOutput.value = "";
    try {
      const succeeded = await dialog.onSubmit(values);
      if (succeeded !== false) {
        gitActionDialog.value = null;
      } else if (commandOutput.value) {
        gitActionDialogError.value = commandOutput.value;
      }
    } catch (error) {
      gitActionDialogError.value = String(error);
    } finally {
      gitActionDialogSubmitting.value = false;
    }
  }

  return reactive({
    gitActionDialog,
    gitActionDialogError,
    gitActionDialogSubmitting,
    openGitActionDialog,
    closeGitActionDialog,
    submitGitActionDialog,
  });
}

export type GitDialog = ReturnType<typeof useGitActionDialog>;
