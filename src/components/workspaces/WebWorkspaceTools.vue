<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "../../i18n";
import type { Workspace } from "../../types/workspaces/workspace";
import {
  browserWorkspaceStorage,
  loadBrowserWorkspaceBackups,
  workspaceRecoveryCopy,
  type WorkspaceBackup,
} from "../../utils/workspaces/browserWorkspaceBackup";

defineProps<{ hasActiveWorkspace: boolean }>();
const emit = defineEmits<{
  (event: "import-file"): void;
  (event: "export"): void;
  (event: "recover", workspace: Workspace): void;
}>();
const { t, locale } = useI18n();
const { localError, backupError, savedAt } = browserWorkspaceStorage;
const backups = ref<WorkspaceBackup[]>([]);
const searched = ref(false);
const busy = ref(false);
const errorMessage = ref("");
const persistenceMessage = ref("");

function formatDate(date: string) {
  return new Date(date).toLocaleString(locale.value);
}

function recoverWorkspace(workspace: Workspace) {
  errorMessage.value = "";
  try {
    emit("recover", workspaceRecoveryCopy(workspace));
  } catch (error) {
    console.error("Unable to prepare workspace recovery copy:", error);
    errorMessage.value = t("workspace.alert.import", {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

async function findBackups() {
  busy.value = true;
  errorMessage.value = "";
  searched.value = false;
  try {
    backups.value = await loadBrowserWorkspaceBackups();
    searched.value = true;
  } catch (error) {
    console.error("Unable to load workspace recovery copies:", error);
    errorMessage.value = t("webWorkspace.backupError", {
      error: error instanceof Error ? error.message : String(error),
    });
  } finally {
    busy.value = false;
  }
}

async function requestPersistence() {
  busy.value = true;
  errorMessage.value = "";
  try {
    const granted = await navigator.storage?.persist?.();
    persistenceMessage.value = t(
      granted ? "webWorkspace.granted" : "webWorkspace.denied",
    );
  } catch (error) {
    console.error("Unable to request persistent browser storage:", error);
    errorMessage.value = t("webWorkspace.storageError", {
      error: error instanceof Error ? error.message : String(error),
    });
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <details class="web-workspace-tools">
    <summary>{{ t("webWorkspace.title") }}<span v-if="localError || backupError"> !</span></summary>
    <div class="web-workspace-tools__content">
      <p>{{ t("webWorkspace.storage") }}</p>
      <p>{{ t("webWorkspace.files") }}</p>
      <p>{{ t("webWorkspace.desktop") }}</p>
      <div class="web-workspace-tools__actions">
        <button type="button" class="save-choice-secondary" @click="emit('import-file')">
          {{ t("ws.import") }}
        </button>
        <button type="button" class="save-choice-secondary" :disabled="!hasActiveWorkspace" @click="emit('export')">
          {{ t("ws.export") }}
        </button>
        <button type="button" class="save-choice-secondary" :disabled="busy" @click="findBackups">
          {{ t("webWorkspace.recover") }}
        </button>
        <button type="button" class="save-choice-secondary" :disabled="busy" @click="requestPersistence">
          {{ t("webWorkspace.persistent") }}
        </button>
      </div>
      <p v-if="savedAt" role="status">{{ t("webWorkspace.saved", { date: formatDate(savedAt) }) }}</p>
      <p v-if="persistenceMessage" role="status">{{ persistenceMessage }}</p>
      <p v-if="searched && !backups.length" role="status">{{ t("webWorkspace.empty") }}</p>
      <div v-for="(backup, index) in backups" :key="index">
        <p>{{ formatDate(backup.savedAt) }}</p>
        <ul>
          <li v-for="workspace in backup.workspaces" :key="workspace.id">
            <span>{{ workspace.name }}</span>
            <button
              type="button"
              class="save-choice-secondary"
              :aria-label="`${t('webWorkspace.restore')}: ${workspace.name}`"
              @click="recoverWorkspace(workspace)"
            >{{ t("webWorkspace.restore") }}</button>
          </li>
        </ul>
      </div>
      <p v-if="localError" class="settings-error" role="alert">{{ t("webWorkspace.storageError", { error: localError }) }}</p>
      <p v-if="backupError" class="settings-error" role="alert">{{ t("webWorkspace.backupError", { error: backupError }) }}</p>
      <p v-if="errorMessage" class="settings-error" role="alert">{{ errorMessage }}</p>
    </div>
  </details>
</template>

<style scoped>
.web-workspace-tools {
  flex-shrink: 0;
  padding: 10px;
  border-bottom: 1px solid var(--border-color);
  font-size: 12px;
  overflow-wrap: anywhere;
}
.web-workspace-tools summary { cursor: pointer; }
.web-workspace-tools__content { max-height: 45vh; overflow: auto; }
.web-workspace-tools__actions { display: flex; flex-wrap: wrap; gap: 6px; }
.web-workspace-tools button { white-space: normal; text-align: start; }
.web-workspace-tools ul { padding-inline-start: 20px; }
.web-workspace-tools li { margin-block: 8px; }
.web-workspace-tools li span { display: block; margin-bottom: 4px; }
</style>
