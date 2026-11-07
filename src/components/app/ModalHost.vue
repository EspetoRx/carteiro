<script setup lang="ts">
import { computed, type Component, type ComputedRef, type Ref } from "vue";
import AboutModal from "./AboutModal.vue";
import BaseModal from "../common/BaseModal.vue";
import CookieManagerModal from "../requests/CookieManagerModal.vue";
import CreateRequestModal from "../requests/CreateRequestModal.vue";
import DuplicateNamesModal from "../common/DuplicateNamesModal.vue";
import EnvironmentModals from "../environments/EnvironmentModals.vue";
import FileSessionRecoveryModal from "../files/FileSessionRecoveryModal.vue";
import GitCloneModal from "../git/GitCloneModal.vue";
import PasteRequestModal from "../requests/PasteRequestModal.vue";
import WorkspaceCreateModal from "../workspaces/WorkspaceCreateModal.vue";
import WorkspaceImportRenameModal from "../workspaces/WorkspaceImportRenameModal.vue";
import { useDuplicateNameHandling } from "../../composables/common/useDuplicateNameHandling";
import { appAlerts, dismissAppAlert } from "../../composables/app/useAppAlerts";
import {
  appConfirmations,
  dismissAppConfirmation,
} from "../../composables/app/useAppConfirmations";
import { useFlowActions } from "../../composables/flows/useFlowActions";
import {
  answerAutoSavePrompt,
  autoSavePrompt,
  fileAlreadyOpenNotice,
  type PersistedFileSession,
} from "../../composables/files/useFileSessions";
import { useWorkspaceActions } from "../../composables/workspaces/useWorkspaceActions";
import { useI18n } from "../../i18n";
import type { HttpMethod } from "../../types/requests/http";
import type { ProtocolType } from "../../types/requests/protocol";
import type { Workspace } from "../../types/workspaces/workspace";
import type { Tab } from "../../types/app/tab";
import type { ParsedRequestCode } from "../../utils/requests/requestCodeParser";

type DuplicateNameState = ReturnType<typeof useDuplicateNameHandling>;
type WorkspaceActionState = ReturnType<typeof useWorkspaceActions>;
type FlowActionState = ReturnType<typeof useFlowActions>;

export interface ModalHostOptions {
  isAboutOpen: Ref<boolean>;
  isCookieManagerOpen: Ref<boolean>;
  activeTab: ComputedRef<Tab | null>;
  isCreateWorkspaceModalOpen: Ref<boolean>;
  isGitCloneModalOpen: Ref<boolean>;
  isPasteRequestModalOpen: Ref<boolean>;
  isCreateRequestModalOpen: Ref<boolean>;
  fileRecoveryIssues: Ref<PersistedFileSession[]>;
  workspaces: Ref<Workspace[]>;
  flowToDelete: FlowActionState["flowToDelete"];
  workspaceToDelete: WorkspaceActionState["workspaceToDelete"];
  pendingImportRenames: DuplicateNameState["pendingImportRenames"];
  pendingDuplicateNames: DuplicateNameState["pendingDuplicateNames"];
  environmentModalOpen: ComputedRef<boolean>;
  finishImportRenames: DuplicateNameState["finishImportRenames"];
  applyDuplicateNameRenames: DuplicateNameState["applyDuplicateNameRenames"];
  cancelDeleteFlow: FlowActionState["cancelDeleteFlow"];
  confirmDeleteFlow: FlowActionState["confirmDeleteFlow"];
  cancelDeleteWorkspace: WorkspaceActionState["cancelDeleteWorkspace"];
  executeDeleteWorkspace: () => void;
  executeCreateWorkspace: (name: string) => void;
  handleGitRepositoryCloned: (payload: { path: string; name: string }) => void;
  deleteEnvironmentAndSyncWorkspaces: (id: string) => Promise<void>;
  keepRecoveredStructure: (session: PersistedFileSession) => void;
  discardRecoveredStructure: (session: PersistedFileSession) => boolean;
  openPastedRequest: (parsed: ParsedRequestCode) => void;
  handleConfirmCreateRequest: (payload: {
    name: string;
    method: HttpMethod;
    protocol: ProtocolType;
  }) => void;
}

const props = defineProps<{ options: ModalHostOptions }>();
const { t } = useI18n();
const activeAlert = computed(() => appAlerts.value[0] ?? null);
const activeConfirmation = computed(() => appConfirmations.value[0] ?? null);

const modals = computed(() => {
  const options = props.options;
  const entries: Array<{
    id: string;
    component: Component;
    props: Record<string, unknown>;
  }> = [];
  const add = (
    id: string,
    component: Component,
    componentProps: Record<string, unknown>,
  ) => entries.push({ id, component, props: componentProps });

  if (options.environmentModalOpen.value) {
    add("environment", EnvironmentModals, {
      onDeleteEnvironment: options.deleteEnvironmentAndSyncWorkspaces,
    });
  }
  if (options.isAboutOpen.value) {
    add("about", AboutModal, {
      isOpen: true,
      onClose: () => (options.isAboutOpen.value = false),
    });
  }
  if (options.isCookieManagerOpen.value) {
    add("cookie-manager", CookieManagerModal, {
      isOpen: true,
      currentUrl: options.activeTab.value?.url || "",
      onClose: () => (options.isCookieManagerOpen.value = false),
    });
  }
  const flowToDelete = options.flowToDelete.value;
  if (flowToDelete) {
    add("flow-delete", BaseModal, {
      spec: {
        kind: "confirmation",
        open: true,
        title: t("flow.delete"),
        description: t("modal.deleteFlowMessage", {
          name: flowToDelete.name,
        }),
        confirmLabel: t("common.delete"),
        cancelLabel: t("common.cancel"),
        danger: true,
        dialogClass: "flow-delete-dialog",
      },
      onClose: options.cancelDeleteFlow,
      onConfirm: options.confirmDeleteFlow,
    });
  }
  if (options.isCreateWorkspaceModalOpen.value) {
    add("workspace-create", WorkspaceCreateModal, {
      isOpen: true,
      workspaces: options.workspaces.value,
      onClose: () => (options.isCreateWorkspaceModalOpen.value = false),
      onConfirm: options.executeCreateWorkspace,
    });
  }
  if (options.isGitCloneModalOpen.value) {
    add("git-clone", GitCloneModal, {
      isOpen: true,
      workspaces: options.workspaces.value,
      onClose: () => (options.isGitCloneModalOpen.value = false),
      onCloned: options.handleGitRepositoryCloned,
    });
  }
  if (options.pendingImportRenames.value) {
    const pending = options.pendingImportRenames.value;
    add("workspace-import-rename", WorkspaceImportRenameModal, {
      isOpen: true,
      workspaceName: pending.workspaceName,
      workspaceNameConflict: pending.workspaceNameConflict,
      existingWorkspaceNames: pending.existingWorkspaceNames,
      environmentNames: pending.environmentNames,
      conflictingEnvironments: pending.conflictingEnvironments,
      existingEnvironmentNames: pending.existingEnvironmentNames,
      onClose: () => options.finishImportRenames(null),
      onConfirm: options.finishImportRenames,
    });
  }
  if (
    options.pendingDuplicateNames.value &&
    !options.pendingImportRenames.value
  ) {
    const pending = options.pendingDuplicateNames.value;
    add("duplicate-names", DuplicateNamesModal, {
      duplicates: pending.duplicates,
      allEntries: pending.allEntries,
      onClose: () => (options.pendingDuplicateNames.value = null),
      onConfirm: options.applyDuplicateNameRenames,
    });
  }
  if (autoSavePrompt.value) {
    add("auto-save-prompt", BaseModal, {
      spec: {
        kind: "confirmation",
        open: true,
        title: t("file.autoSave"),
        dialogClass: "file-autosave-dialog",
        description: t("file.autoSavePrompt", {
          name: autoSavePrompt.value.name,
        }),
        confirmLabel: t("file.autoSaveEnable"),
        cancelLabel: t("file.autoSaveKeepMemory"),
        actionsClass: "create-actions modal-actions-spaced",
      },
      onClose: () => answerAutoSavePrompt(false),
      onConfirm: () => answerAutoSavePrompt(true),
    });
  }
  if (fileAlreadyOpenNotice.value) {
    add("file-already-open", BaseModal, {
      spec: {
        kind: "confirmation",
        open: true,
        title: t("file.alreadyOpenTitle"),
        description: t("file.alreadyOpen", {
          name: fileAlreadyOpenNotice.value.name,
        }),
        confirmLabel: t("common.close"),
        actionsClass: "create-actions modal-actions-spaced",
      },
      onClose: () => (fileAlreadyOpenNotice.value = null),
      onConfirm: () => (fileAlreadyOpenNotice.value = null),
    });
  }
  const workspaceToDelete = options.workspaceToDelete.value;
  if (workspaceToDelete) {
    add("workspace-delete", BaseModal, {
      spec: {
        kind: "confirmation",
        open: true,
        title: t("modal.deleteWorkspace"),
        description: t("modal.deleteWorkspaceMessage", {
          name: workspaceToDelete.name,
        }),
        confirmLabel: t("common.delete"),
        cancelLabel: t("common.cancel"),
        danger: true,
        dialogClass: "delete-confirm-box workspace-delete-dialog",
        actionsClass: "create-actions modal-actions-spaced",
      },
      onClose: options.cancelDeleteWorkspace,
      onConfirm: options.executeDeleteWorkspace,
    });
  }
  if (activeAlert.value) {
    const alert = activeAlert.value;
    add("alert", BaseModal, {
      spec: {
        kind: "confirmation",
        open: true,
        title: alert.title ?? t("common.error"),
        description: alert.message,
        confirmLabel: t("common.ok"),
        dialogClass: "delete-confirm-box",
        actionsClass: "create-actions modal-actions-spaced",
      },
      descriptionClass: "app-alert-message",
      closeOnOverlay: false,
      onClose: () => dismissAppAlert(alert.id),
      onConfirm: () => dismissAppAlert(alert.id),
    });
  }
  if (options.fileRecoveryIssues.value.length) {
    add("file-session-recovery", FileSessionRecoveryModal, {
      sessions: options.fileRecoveryIssues.value,
      onKeep: (id: string) => {
        const session = options.fileRecoveryIssues.value.find(
          (item) => item.id === id,
        );
        if (session) options.keepRecoveredStructure(session);
      },
      onDiscard: (id: string) => {
        const session = options.fileRecoveryIssues.value.find(
          (item) => item.id === id,
        );
        if (session) options.discardRecoveredStructure(session);
      },
    });
  }
  if (options.isPasteRequestModalOpen.value) {
    add("paste-request", PasteRequestModal, {
      isOpen: true,
      onClose: () => (options.isPasteRequestModalOpen.value = false),
      onImport: options.openPastedRequest,
    });
  }
  if (options.isCreateRequestModalOpen.value) {
    add("create-request", CreateRequestModal, {
      isOpen: true,
      onClose: () => (options.isCreateRequestModalOpen.value = false),
      onConfirm: options.handleConfirmCreateRequest,
    });
  }
  if (activeConfirmation.value) {
    const confirmation = activeConfirmation.value;
    add("app-confirmation", BaseModal, {
      spec: {
        kind: "confirmation",
        open: true,
        title: confirmation.title ?? t("common.confirm"),
        description: confirmation.message,
        confirmLabel: confirmation.confirmLabel ?? t("common.ok"),
        cancelLabel: confirmation.cancelLabel ?? t("common.cancel"),
        danger: confirmation.danger,
        actionsClass: "create-actions modal-actions-spaced",
      },
      closeOnOverlay: false,
      onClose: () => dismissAppConfirmation(confirmation.id, false),
      onConfirm: () => dismissAppConfirmation(confirmation.id, true),
    });
  }
  return entries;
});
</script>

<template>
  <component
    :is="modal.component"
    v-for="modal in modals"
    :key="modal.id"
    v-bind="modal.props"
  />
</template>
