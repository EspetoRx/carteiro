<!-- src/components/AppStatusBar.vue -->
<script setup lang="ts">
import { useI18n } from "../../i18n";
import {
  fileSessions as allFileSessions,
  setFileSessionAutoSave,
  saveFileSessionNow,
  closeFileSession,
  type FileSessionView,
} from "../../composables/useFileSessions";
import { computed, ref, onMounted, onUnmounted } from "vue";
import {
  PhCaretUp,
  PhCaretDown,
  PhCheck,
  PhDesk,
  PhFloppyDisk,
  PhPaintRoller,
  PhPassword,
  PhMoon,
  PhSun,
  PhComputerTower,
  PhGlobe,
  PhFiles,
  PhTerminal,
  PhX,
  PhGitBranch,
} from "@phosphor-icons/vue";
import { Icon } from "@iconify/vue";
import {
  systemThemeOption,
  themeGroups,
  type ThemeMode,
} from "../../utils/themes";

const fileSessions = computed(() =>
  allFileSessions.value.filter((session) => !session.hidden),
);

const { t, locale, locales, setLocale } = useI18n();

const props = defineProps<{
  themeMode: ThemeMode;
  requestStatus: { label: string; state: string };
  gitActionStatus?: { message: string; state: "success" | "error" } | null;
  workspaces: any[];
  activeWorkspaceId: string;
  activeEnvironmentName: string;
  environments: Array<{ id: string; name: string }>;
  activeEnvId: string;
  tabCount: number;
  devToolsOpen: boolean;
  gitConnected: boolean;
  gitBranch: string;
}>();

const activeWorkspaceName = computed(
  () =>
    props.workspaces.find(
      (workspace) => workspace.id === props.activeWorkspaceId,
    )?.name ?? t("status.default"),
);

const emit = defineEmits<{
  (e: "select-workspace", workspaceId: string): void;
  (e: "select-env", envId: string): void;
  (e: "set-theme", mode: ThemeMode): void;
  (e: "toggle-dev-tools"): void;
}>();

const isFooterWorkspaceMenuOpen = ref(false);
const isFooterEnvMenuOpen = ref(false);
const isFileSessionsMenuOpen = ref(false);
const isThemeMenuOpen = ref(false);
const isLangMenuOpen = ref(false);
const fileClosePrompt = ref<{
  session: FileSessionView;
  step: "save" | "memory";
  error: string;
} | null>(null);

function closeFooterMenus() {
  isFooterWorkspaceMenuOpen.value = false;
  isFooterEnvMenuOpen.value = false;
  isFileSessionsMenuOpen.value = false;
  isThemeMenuOpen.value = false;
  isLangMenuOpen.value = false;
}

function toggleFooterMenu(event: MouseEvent) {
  event.stopPropagation();
  const next = !isFooterWorkspaceMenuOpen.value;
  closeFooterMenus();
  isFooterWorkspaceMenuOpen.value = next;
}

function toggleEnvMenu(event: MouseEvent) {
  event.stopPropagation();
  const next = !isFooterEnvMenuOpen.value;
  closeFooterMenus();
  isFooterEnvMenuOpen.value = next;
}

function toggleFileSessionsMenu(event: MouseEvent) {
  event.stopPropagation();
  const next = !isFileSessionsMenuOpen.value;
  closeFooterMenus();
  isFileSessionsMenuOpen.value = next;
}

function toggleThemeMenu(event: MouseEvent) {
  event.stopPropagation();
  const next = !isThemeMenuOpen.value;
  closeFooterMenus();
  isThemeMenuOpen.value = next;
}

function toggleLangMenu(event: MouseEvent) {
  event.stopPropagation();
  const next = !isLangMenuOpen.value;
  closeFooterMenus();
  isLangMenuOpen.value = next;
}

function requestCloseFileSession(session: FileSessionView) {
  if (["reading", "pending", "writing"].includes(session.operation)) return;
  fileClosePrompt.value = {
    session,
    step: session.dirty ? "save" : "memory",
    error: "",
  };
}

async function saveFileBeforeClose() {
  const prompt = fileClosePrompt.value;
  if (!prompt) return;
  const saved = await saveFileSessionNow(prompt.session.id);
  if (saved) {
    prompt.step = "memory";
    prompt.error = "";
  } else {
    prompt.error = t("file.closeSaveFailed");
  }
}

function closeFileFromMemory(removeFromMemory: boolean) {
  const prompt = fileClosePrompt.value;
  if (!prompt) return;
  if (!closeFileSession(prompt.session.id, removeFromMemory)) {
    prompt.error = t("file.closeRemoveFailed");
    return;
  }
  fileClosePrompt.value = null;
}

function handleDocumentClick(event: MouseEvent) {
  const target = event.target as HTMLElement;
  if (
    !target.closest(".app-menu") &&
    !target.closest(".footer-workspace-selector")
  ) {
    closeFooterMenus();
  }
}

onMounted(() => {
  document.addEventListener("click", handleDocumentClick);
});

onUnmounted(() => {
  document.removeEventListener("click", handleDocumentClick);
});
</script>

<template>
  <footer
    class="app-status-bar"
    aria-label="Application status"
    style="overflow: visible !important; position: relative; z-index: 50"
  >
    <span class="status-item" :class="`status-item--${requestStatus.state}`">
      <span class="status-indicator" aria-hidden="true"></span>
      <span class="status-label">{{ requestStatus.label }}</span>
    </span>
    <span
      v-if="gitActionStatus"
      class="status-item git-command-status"
      :class="`status-item--${gitActionStatus.state}`"
      :title="gitActionStatus.message"
      role="status"
    >
      <span class="status-indicator" aria-hidden="true"></span>
      <PhGitBranch :size="14" aria-hidden="true" />
      <span class="status-label">{{ gitActionStatus.message }}</span>
    </span>
    <span
      v-if="gitConnected"
      class="status-item git-status-indicator"
      :title="`${t('status.gitConnected')}: ${gitBranch || t('git.detachedHead')}`"
      :aria-label="`${t('status.gitConnected')}: ${gitBranch || t('git.detachedHead')}`"
    >
      <PhGitBranch :size="15" aria-hidden="true" />
      <span>{{ gitBranch || t("git.detachedHead") }}</span>
    </span>

    <span
      v-if="fileSessions.length"
      class="status-item footer-workspace-selector footer-icon-menu file-sessions-menu"
    >
      <button
        type="button"
        class="footer-icon-btn file-sessions-trigger"
        :title="t('file.openFiles')"
        :aria-expanded="isFileSessionsMenuOpen"
        @click="toggleFileSessionsMenu"
      >
        <PhFiles :size="16" aria-hidden="true" />
        <span class="file-sessions-label">{{ t("file.openFiles") }}</span>
        <span class="file-sessions-count">{{ fileSessions.length }}</span>
        <PhCaretUp :size="14" class="footer-icon-chevron" aria-hidden="true" />
      </button>
      <div
        v-if="isFileSessionsMenuOpen"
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

    <span
      class="status-item footer-workspace-selector"
      style="
        position: relative;
        display: inline-flex;
        align-items: center;
        overflow: visible;
      "
    >
      <span class="footer-selector-label">{{ t("status.environment") }}</span>
      <button
        type="button"
        class="footer-workspace-btn"
        :title="`${t('status.environment')} ${activeEnvironmentName}`"
        :aria-label="`${t('status.environment')} ${activeEnvironmentName}`"
        @click="toggleEnvMenu"
        style="
          background: transparent;
          border: none;
          color: inherit;
          cursor: pointer;
          font-weight: bold;
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 2px 6px;
          border-radius: 4px;
          font-size: 11px;
        "
      >
        <PhPassword
          class="footer-selector-icon"
          :size="14"
          aria-hidden="true"
        />
        <span class="footer-selector-value">{{
          activeEnvironmentName == "Default"
            ? "No Environment"
            : activeEnvironmentName
        }}</span>
        <PhCaretDown class="footer-selector-chevron" :size="12" aria-hidden="true" />
      </button>

      <div
        v-if="isFooterEnvMenuOpen"
        class="footer-dropup"
      >
        <button
          type="button"
          class="footer-dropup-item"
          :class="{ selected: !environments.some((e) => e.id === activeEnvId) }"
          @click="
            emit('select-env', '');
            isFooterEnvMenuOpen = false;
          "
        >
          <span v-if="environments.some((e) => e.id === activeEnvId)">
            <PhPassword :size="18" weight="regular"></PhPassword>
          </span>
          <span v-else>
            <PhCheck :size="18" weight="regular"></PhCheck>
          </span>
          <span>{{
            t("env.none") != "Default" ? t("env.none") : "No Environment"
          }}</span>
        </button>
        <button
          v-for="env in environments"
          :key="env.id"
          type="button"
          class="footer-dropup-item"
          :class="{ selected: env.id === activeEnvId }"
          @click="
            emit('select-env', env.id);
            isFooterEnvMenuOpen = false;
          "
        >
          <span v-if="env.id === activeEnvId">
            <PhCheck :size="18" weight="regular"></PhCheck>
          </span>
          <span v-else
            ><PhPassword :size="18" weight="regular"></PhPassword
          ></span>
          <span v-if="env.name != 'Default'">{{ env.name }}</span>
          <span v-else>No environment</span>
        </button>
      </div>
    </span>

    <!-- Workspace Interativo no Rodapé com Dropup corrigido -->
    <span
      class="status-item footer-workspace-selector"
      style="
        position: relative;
        display: inline-flex;
        align-items: center;
        overflow: visible;
      "
    >
      <span class="footer-selector-label">{{
        t("status.workspace") != "Default"
          ? t("status.workspace")
          : "No Workspace"
      }}</span>
      <button
        type="button"
        class="footer-workspace-btn"
        :title="`${t('status.workspace')} ${activeWorkspaceName}`"
        :aria-label="`${t('status.workspace')} ${activeWorkspaceName}`"
        @click="toggleFooterMenu"
        style="
          background: transparent;
          border: none;
          color: inherit;
          cursor: pointer;
          font-weight: bold;
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 2px 6px;
          border-radius: 4px;
          font-size: 11px;
        "
      >
        <PhDesk class="footer-selector-icon" :size="14" aria-hidden="true" />
        <span class="footer-selector-value">{{
          activeWorkspaceName !== "Default"
            ? activeWorkspaceName
            : "No Workspace"
        }}</span>
        <PhCaretDown class="footer-selector-chevron" :size="12" aria-hidden="true" />
      </button>

      <!-- Menu Dropdown/Dropup Forçado -->
      <div
        v-if="isFooterWorkspaceMenuOpen"
        class="footer-dropup"
      >
        <button
          v-for="ws in workspaces"
          :key="ws.id"
          type="button"
          class="footer-dropup-item"
          :class="{ selected: ws.id === activeWorkspaceId }"
          @click="
            emit('select-workspace', ws.id);
            isFooterWorkspaceMenuOpen = false;
          "
        >
          <span v-if="ws.id === activeWorkspaceId">
            <PhCheck :size="18" weight="regular"></PhCheck>
          </span>
          <span v-else>
            <PhDesk :size="18" weight="regular"></PhDesk>
          </span>
          <span>{{ ws.name != "Default" ? ws.name : "No Workspace" }}</span>
        </button>
      </div>
    </span>

    <span class="status-item status-item--right">
      <PhFiles class="status-compact-icon" :size="14" aria-hidden="true" />
      <span class="status-metric-value">{{ tabCount }}</span>
      <span class="status-metric-label">{{
        tabCount === 1 ? t("status.tab") : t("status.tabs")
      }}</span>
    </span>
    <button
      type="button"
      class="footer-icon-btn footer-panel-toggle"
      :class="{ active: devToolsOpen }"
      :title="t('devTools.toggle')"
      :aria-label="t('devTools.toggle')"
      :aria-pressed="devToolsOpen"
      @click="emit('toggle-dev-tools')"
    >
      <PhTerminal :size="16" aria-hidden="true" />
    </button>

    <span class="status-item footer-workspace-selector footer-icon-menu">
      <button
        type="button"
        class="footer-icon-btn"
        :title="t('view.appearance')"
        @click="toggleThemeMenu"
      >
        <span><PhPaintRoller :size="18" weight="regular"></PhPaintRoller></span>
        <span class="footer-icon-chevron"
          ><PhCaretUp :size="12" weight="regular"></PhCaretUp
        ></span>
      </button>
      <div
        v-if="isThemeMenuOpen"
        class="footer-dropup footer-dropup--right footer-dropup--themes"
      >
        <div
          v-for="group in themeGroups"
          :key="group.scheme"
          class="footer-theme-group"
        >
          <div class="footer-theme-group__label">{{ group.label }}</div>
          <button
            v-for="option in group.options"
            :key="option.id"
            type="button"
            class="footer-dropup-item"
            :class="{ selected: themeMode === option.id }"
            @click="
              emit('set-theme', option.id);
              isThemeMenuOpen = false;
            "
          >
            <span v-if="themeMode === option.id">
              <PhCheck :size="18"></PhCheck>
            </span>
            <PhSun v-else-if="group.scheme === 'light'" :size="18" />
            <PhMoon v-else :size="18" />
            <span>{{ option.label }}</span>
          </button>
        </div>
        <button
          type="button"
          class="footer-dropup-item"
          :class="{ selected: themeMode === systemThemeOption.id }"
          @click="
            emit('set-theme', systemThemeOption.id);
            isThemeMenuOpen = false;
          "
        >
          <span v-if="themeMode === systemThemeOption.id">
            <PhCheck :size="18"></PhCheck>
          </span>
          <PhComputerTower v-else :size="18" />
          <span>{{ t(systemThemeOption.labelKey) }}</span>
        </button>
      </div>
    </span>

    <span class="status-item footer-workspace-selector footer-icon-menu">
      <button
        type="button"
        class="footer-icon-btn"
        :title="t('view.language')"
        @click="toggleLangMenu"
      >
        <span><PhGlobe :size="18"></PhGlobe></span>
        <span class="footer-icon-chevron"
          ><PhCaretUp :size="12"></PhCaretUp
        ></span>
      </button>
      <div v-if="isLangMenuOpen" class="footer-dropup footer-dropup--right">
        <button
          v-for="option in locales"
          :key="option.code"
          type="button"
          class="footer-dropup-item"
          :class="{ selected: locale === option.code }"
          @click="
            setLocale(option.code);
            isLangMenuOpen = false;
          "
        >
          <span><Icon :icon="option.flag"></Icon></span>
          <span>{{ option.label }}</span>
          <PhCheck
            v-if="locale === option.code"
            :size="16"
            class="footer-dropup-check"
            aria-hidden="true"
          />
        </button>
      </div>
    </span>

    <div
      v-if="fileClosePrompt"
      class="file-close-overlay"
      role="presentation"
      @click.self="fileClosePrompt = null"
    >
      <section
        class="file-close-dialog"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="'file-close-title'"
      >
        <h2 id="file-close-title">{{ t("file.closeTitle") }}</h2>
        <p v-if="fileClosePrompt.step === 'save'">
          {{
            t("file.closeSavePrompt", {
              name: fileClosePrompt.session.name,
            })
          }}
        </p>
        <p v-else>
          {{
            t("file.closeMemoryPrompt", {
              name: fileClosePrompt.session.name,
            })
          }}
        </p>
        <p
          v-if="fileClosePrompt.error"
          class="file-close-dialog__error"
          role="alert"
        >
          {{ fileClosePrompt.error }}
        </p>
        <div class="file-close-dialog__actions">
          <template v-if="fileClosePrompt.step === 'save'">
            <button
              type="button"
              class="save-choice-secondary"
              @click="fileClosePrompt = null"
            >
              {{ t("common.cancel") }}
            </button>
            <button
              type="button"
              class="save-choice-secondary"
              @click="fileClosePrompt.step = 'memory'"
            >
              {{ t("file.closeWithoutSaving") }}
            </button>
            <button
              type="button"
              class="save-choice-primary"
              :disabled="fileClosePrompt.session.operation === 'writing'"
              @click="saveFileBeforeClose"
            >
              {{ t("file.closeSaveChanges") }}
            </button>
          </template>
          <template v-else>
            <button
              type="button"
              class="save-choice-secondary"
              @click="fileClosePrompt = null"
            >
              {{ t("common.cancel") }}
            </button>
            <button
              type="button"
              class="save-choice-secondary file-close-dialog__remove"
              @click="closeFileFromMemory(true)"
            >
              {{ t("file.removeFromMemory") }}
            </button>
            <button
              type="button"
              class="save-choice-primary"
              @click="closeFileFromMemory(false)"
            >
              {{ t("file.keepInMemory") }}
            </button>
          </template>
        </div>
      </section>
    </div>
  </footer>
</template>

<style scoped src="../../styles/layout/app-status-bar.css"></style>
