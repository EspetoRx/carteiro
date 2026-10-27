<script setup lang="ts">
import { computed } from "vue";
import { PhFiles, PhCaretUp, PhFloppyDisk, PhX } from "@phosphor-icons/vue";
import { useI18n } from "../../../i18n";
import {
  fileSessions as allFileSessions,
  setFileSessionAutoSave,
  saveFileSessionNow,
} from "../../../composables/files/useFileSessions";
import FileSessionCloseDialog from "./FileSessionCloseDialog.vue";
import { useFileSessionClose } from "../../../composables/app/status-bar/useFileSessionClose";

defineProps<{ open: boolean }>();
const emit = defineEmits<{ (event: "toggle-menu"): void }>();
const { t, locale } = useI18n();
const fileSessions = computed(() =>
  allFileSessions.value.filter(session => !session.hidden),
);
const {
  fileClosePrompt,
  requestCloseFileSession,
  saveFileBeforeClose,
  closeFileFromMemory,
} = useFileSessionClose();
</script>

<template>
  <span
    v-if="fileSessions.length"
    class="status-item footer-workspace-selector footer-icon-menu file-sessions-menu"
  >
    <button
      type="button"
      class="footer-icon-btn file-sessions-trigger"
      :title="t('file.openFiles')"
      :aria-expanded="open"
      @click.stop="emit('toggle-menu')"
    >
      <PhFiles :size="16" aria-hidden="true" />
      <span class="file-sessions-label">{{ t("file.openFiles") }}</span>
      <span class="file-sessions-count">{{ fileSessions.length }}</span>
      <PhCaretUp :size="14" class="footer-icon-chevron" aria-hidden="true" />
    </button>
    <div
      v-if="open"
      class="footer-dropup file-sessions-dropup"
      role="list"
    >
      <div
        v-for="session in [...fileSessions].sort(
          (left, right) => right.lastActivity - left.lastActivity,
        )"
        :key="session.id"
        class="file-session-entry"
        :class="{ 'file-session-entry--dirty': session.dirty }"
        role="listitem"
        :title="session.path"
      >
        <span
          class="file-session-entry__indicator"
          :class="`file-session-entry__indicator--${session.operation}`"
          aria-hidden="true"
        ></span>
        <span class="file-session-entry__details">
          <strong class="file-session-entry__name">{{ session.name }}</strong>
          <span class="file-session-entry__meta">
            <template v-if="session.kind === 'workspace'">{{
              t("file.kind.workspace")
            }}</template>
            <template v-else-if="session.kind === 'environment'">{{
              t("file.kind.environment")
            }}</template>
            <template v-else-if="session.kind === 'flow'">{{
              t("file.kind.flow")
            }}</template>
            <template v-else>{{ t("file.kind.request") }}</template>
            <span aria-hidden="true">·</span>
            {{ session.autoSave ? t("file.autoSave") : t("file.memory") }}
          </span>
          <span class="file-session-entry__saved-at">
            {{
              session.lastSavedAt
                ? t("file.lastSaved", {
                    time: new Date(session.lastSavedAt).toLocaleString(
                      locale,
                    ),
                  })
                : t("file.notSavedThisSession")
            }}
          </span>
        </span>
        <span class="file-session-entry__state">
          <template v-if="session.operation === 'reading'">{{
            t("file.readingState")
          }}</template>
          <template v-else-if="session.operation === 'pending'">{{
            t("file.pendingState")
          }}</template>
          <template v-else-if="session.operation === 'writing'">{{
            t("file.writingState")
          }}</template>
          <template v-else-if="session.operation === 'error'">{{
            t("file.failedState")
          }}</template>
          <template v-else-if="session.dirty">{{
            t("file.unsavedState")
          }}</template>
          <template v-else>{{ t("file.savedState") }}</template>
        </span>
        <button
          type="button"
          class="file-session-entry__autosave"
          :class="{ 'file-session-entry__autosave--on': session.autoSave }"
          :aria-pressed="session.autoSave"
          :title="
            t(
              session.autoSave
                ? 'file.autoSaveToggleOff'
                : 'file.autoSaveToggleOn',
              { name: session.name },
            )
          "
          @click.stop="setFileSessionAutoSave(session.id, !session.autoSave)"
        >
          <PhFloppyDisk
            v-if="!session.autoSave"
            :size="16"
            weight="regular"
            aria-hidden="true"
          />
          {{ t("file.autoSave") }}: {{ session.autoSave ? "ON" : "OFF" }}
        </button>
        <span class="file-session-entry__actions">
          <button
            v-if="!session.autoSave"
            type="button"
            class="file-session-entry__autosave file-session-entry__save-now"
            :title="t('file.saveNow', { name: session.name })"
            :disabled="session.operation === 'writing'"
            @click.stop="saveFileSessionNow(session.id)"
          >
            <PhFloppyDisk :size="16" weight="regular" aria-hidden="true" />
          </button>
          <button
            type="button"
            class="file-session-entry__close"
            :title="t('file.closeFile', { name: session.name })"
            :aria-label="t('file.closeFile', { name: session.name })"
            :disabled="
              ['reading', 'pending', 'writing'].includes(session.operation)
            "
            @click.stop="requestCloseFileSession(session)"
          >
            <PhX :size="16" weight="bold" />
          </button>
        </span>
      </div>
    </div>
  </span>

  <FileSessionCloseDialog
    v-model="fileClosePrompt"
    @save="saveFileBeforeClose"
    @close="closeFileFromMemory"
  />
</template>
