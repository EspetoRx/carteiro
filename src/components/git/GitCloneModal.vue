<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { useI18n } from "../../i18n";
import { PhFolderOpen, PhGitBranch, PhX } from "@phosphor-icons/vue";
import BaseModal from "../common/BaseModal.vue";

const props = defineProps<{ isOpen: boolean }>();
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

const destinationPath = computed(() => {
  const separator = parentPath.value.includes("\\") ? "\\" : "/";
  return `${parentPath.value.replace(/[\\/]+$/, "")}${separator}${folderName.value.trim()}`;
});

watch(
  () => props.isOpen,
  (isOpen) => {
    if (isOpen) {
      remoteUrl.value = "";
      parentPath.value = "";
      folderName.value = "";
      error.value = "";
    }
  },
);

function suggestedFolderName(url: string) {
  const segment = url.trim().replace(/[?#].*$/, "").split(/[/:]/).pop() || "";
  return segment.replace(/\.git$/i, "").replace(/[^a-zA-Z0-9._-]/g, "-");
}

function updateSuggestedName() {
  if (!folderName.value.trim()) folderName.value = suggestedFolderName(remoteUrl.value);
}

async function chooseParentFolder() {
  try {
    const selected = await open({ directory: true, multiple: false });
    if (typeof selected === "string") parentPath.value = selected;
  } catch (cause) {
    error.value = String(cause);
  }
}

async function clone() {
  if (!remoteUrl.value.trim() || !parentPath.value || !folderName.value.trim()) return;
  if (folderName.value.includes("/") || folderName.value.includes("\\")) {
    error.value = t("gitClone.invalidFolderName");
    return;
  }
  loading.value = true;
  error.value = "";
  try {
    await invoke("git_clone_repository", {
      remoteUrl: remoteUrl.value.trim(),
      destinationPath: destinationPath.value,
    });
    emit("cloned", { path: destinationPath.value, name: folderName.value.trim() });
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
    :show-close-button="false"
    @close="emit('close')"
  >
    <template #header="{ titleId }">
      <header class="git-clone-header">
        <h2 :id="titleId">
          <PhGitBranch :size="19" /> {{ t("gitClone.title") }}
        </h2>
        <button
          type="button"
          :aria-label="t('common.close')"
          @click="emit('close')"
        >
          <PhX :size="18" />
        </button>
      </header>
    </template>
    <form @submit.prevent="clone">
      <label>
        {{ t("gitClone.url") }}
        <input v-model="remoteUrl" autofocus required :placeholder="t('gitClone.urlPlaceholder')" @blur="updateSuggestedName" />
      </label>
      <label>
        {{ t("gitClone.destination") }}
        <span class="git-clone-folder-picker">
          <input :value="parentPath" readonly required :placeholder="t('gitClone.chooseDestination')" />
          <button type="button" @click="chooseParentFolder"><PhFolderOpen :size="16" /></button>
        </span>
      </label>
      <label>
        {{ t("gitClone.folderName") }}
        <input v-model="folderName" required :placeholder="t('gitClone.folderPlaceholder')" />
      </label>
      <p v-if="error" class="git-clone-error">{{ error }}</p>
    </form>
    <template #actions>
      <button type="button" class="git-clone-cancel" :disabled="loading" @click="emit('close')">
        {{ t("common.cancel") }}
      </button>
      <button
        type="button"
        class="git-clone-submit"
        :disabled="loading || !remoteUrl.trim() || !parentPath || !folderName.trim()"
        @click="clone"
      >
        {{ loading ? t("gitClone.cloning") : t("gitClone.clone") }}
      </button>
    </template>
  </BaseModal>
</template>

<style scoped src="../../styles/git/git-clone-modal.css"></style>
