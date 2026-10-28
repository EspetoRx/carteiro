<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { useI18n } from "../../i18n";
import {
  validateGitCloneDestination,
  type GitCloneDestinationError,
} from "../../composables/git/workspace/useGitCloneValidation";
import { PhFolderOpen, PhGitBranch, PhX } from "@phosphor-icons/vue";
import BaseModal from "../common/BaseModal.vue";

const props = defineProps<{
  isOpen: boolean;
  workspaces: Array<{ name: string }>;
}>();
const emit = defineEmits<{
  (event: "close"): void;
  (event: "cloned", payload: { path: string; name: string }): void;
}>();
const { t } = useI18n();
const remoteUrl = ref("");
const parentPath = ref("");
const folderName = ref("");
const loading = ref(false);
const error = ref("");
const destinationError = ref<GitCloneDestinationError | null>(null);
const validationPending = ref(false);
let validationId = 0;

const workspaceNameConflict = computed(() => {
  const name = folderName.value.trim().toLowerCase();
  return Boolean(
    name &&
      props.workspaces.some(
      (workspace) => workspace.name.trim().toLowerCase() === name,
      ),
  );
});
const visibleError = computed(() => {
  if (workspaceNameConflict.value) return t("gitClone.duplicateWorkspaceName");
  if (destinationError.value === "invalid_folder_name")
    return t("gitClone.invalidFolderName");
  if (destinationError.value === "parent_not_reachable")
    return t("gitClone.parentNotReachable");
  if (destinationError.value === "target_exists")
    return t("gitClone.targetExists");
  if (destinationError.value === "validation_failed")
    return t("gitClone.validationFailed");
  return error.value;
});
const parentInvalid = computed(
  () => destinationError.value === "parent_not_reachable",
);
const folderInvalid = computed(
  () =>
    workspaceNameConflict.value ||
    destinationError.value === "invalid_folder_name" ||
    destinationError.value === "target_exists",
);
const canClone = computed(
  () =>
    !loading.value &&
    !validationPending.value &&
    !workspaceNameConflict.value &&
    !destinationError.value &&
    Boolean(remoteUrl.value.trim() && parentPath.value && folderName.value.trim()),
);

watch(
  () => props.isOpen,
  (isOpen) => {
    if (isOpen) {
      remoteUrl.value = "";
      parentPath.value = "";
      folderName.value = "";
      error.value = "";
      destinationError.value = null;
    }
  },
);

watch([parentPath, folderName], async ([parent, name]) => {
  const requestId = ++validationId;
  destinationError.value = null;
  error.value = "";
  if (!parent || !name.trim() || workspaceNameConflict.value) {
    validationPending.value = false;
    return;
  }

  validationPending.value = true;
  const result = await validateGitCloneDestination(parent, name.trim());
  if (requestId !== validationId) return;
  destinationError.value = result;
  validationPending.value = false;
});

function suggestedFolderName(url: string) {
  const segment = url.trim().replace(/[?#].*$/, "").split(/[/:]/).pop() || "";
  return segment.replace(/\.git$/i, "").replace(/[^a-zA-Z0-9._-]/g, "-");
}

function updateSuggestedName() {
  if (!folderName.value.trim()) folderName.value = suggestedFolderName(remoteUrl.value);
}

async function chooseParentFolder() {
  try {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const selected = await open({ directory: true, multiple: false });
    if (typeof selected === "string") parentPath.value = selected;
  } catch (cause) {
    error.value = String(cause);
  }
}

async function clone() {
  if (!remoteUrl.value.trim() || !parentPath.value || !folderName.value.trim()) return;
  if (workspaceNameConflict.value) {
    destinationError.value = null;
    return;
  }
  const cloneRemoteUrl = remoteUrl.value.trim();
  const cloneParentPath = parentPath.value;
  const cloneFolderName = folderName.value.trim();
  const cloneDestinationPath = `${cloneParentPath.replace(/[\\/]+$/, "")}${cloneParentPath.includes("\\") ? "\\" : "/"}${cloneFolderName}`;
  loading.value = true;
  error.value = "";
  try {
    const validationResult = await validateGitCloneDestination(
      cloneParentPath,
      cloneFolderName,
    );
    if (validationResult) {
      destinationError.value = validationResult;
      return;
    }
    destinationError.value = null;
    await invoke("git_clone_repository", {
      remoteUrl: cloneRemoteUrl,
      destinationPath: cloneDestinationPath,
    });
    emit("cloned", { path: cloneDestinationPath, name: cloneFolderName });
    emit("close");
  } catch (cause) {
    error.value = String(cause);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <BaseModal
    :open="isOpen"
    :title="t('gitClone.title')"
    dialog-class="git-clone-modal"
    @close="emit('close')"
  >
    <form @submit.prevent="clone">
      <label>
        {{ t("gitClone.url") }}
        <input id="git-clone-url" v-model="remoteUrl" autofocus required :disabled="loading" :placeholder="t('gitClone.urlPlaceholder')" @blur="updateSuggestedName" />
      </label>
      <label>
        {{ t("gitClone.destination") }}
        <span class="git-clone-folder-picker">
          <input
            id="git-clone-parent"
            v-model="parentPath"
            required
            :disabled="loading"
            :class="{ 'git-clone-invalid': parentInvalid }"
            :aria-invalid="parentInvalid"
            :aria-describedby="visibleError ? 'git-clone-error' : undefined"
            :placeholder="t('gitClone.chooseDestination')"
          />
          <button id="git-clone-choose-parent" type="button" :disabled="loading" @click="chooseParentFolder"><PhFolderOpen :size="16" /></button>
        </span>
      </label>
      <label>
        {{ t("gitClone.folderName") }}
        <input
          id="git-clone-folder"
          v-model="folderName"
          required
          :disabled="loading"
          :placeholder="t('gitClone.folderPlaceholder')"
          :class="{ 'git-clone-invalid': folderInvalid }"
          :aria-invalid="folderInvalid"
          :aria-describedby="visibleError ? 'git-clone-error' : undefined"
        />
      </label>
      <p v-if="visibleError" id="git-clone-error" class="git-clone-error" role="alert">{{ visibleError }}</p>
    </form>
    <template #actions>
      <button id="git-clone-cancel" type="button" class="git-clone-cancel save-choice-secondary" :disabled="loading" @click="emit('close')">
        <PhX :size="16" aria-hidden="true" />
        {{ t("common.cancel") }}
      </button>
      <button
        id="git-clone-submit"
        type="button"
        class="git-clone-submit"
        :disabled="!canClone"
        @click="clone"
      >
        <PhGitBranch :size="16" aria-hidden="true" />
        {{ loading ? t("gitClone.cloning") : t("gitClone.clone") }}
      </button>
    </template>
  </BaseModal>
</template>

<style scoped src="../../styles/git/git-clone-modal.css"></style>
