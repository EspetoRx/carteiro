<!-- src/components/AppHeader.vue -->
<script setup lang="ts">
import { onMounted, onUnmounted, ref, computed } from "vue";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { HistoryItem } from "../../types/sidebar";
import { useI18n, type Locale } from "../../i18n";
import {
  systemThemeOption,
  themeGroups,
  type ThemeMode,
} from "../../utils/themes";
import {
  PhCookie,
  PhExport,
  PhFile,
  PhFileDoc,
  PhGear,
  PhInfo,
  PhPlus,
  PhPower,
  PhX,
  PhXCircle,
  PhFiles,
  PhDownloadSimple,
  PhTrashSimple,
  PhPassword,
  PhBracketsCurly,
  PhArrowDown,
  PhArrowUp,
  PhPlay,
  PhClock,
  PhEye,
  PhMinus,
  PhSquare,
  PhBracketsSquare,
  PhPaintRoller,
  PhMoon,
  PhSun,
  PhComputerTower,
  PhGlobe,
  PhCheck,
  PhDesk,
  PhBookmarkSimple,
  PhCaretDown,
  PhCaretRight,
  PhGitBranch,
  PhTerminal,
} from "@phosphor-icons/vue";
import { Icon } from "@iconify/vue";
import { formatShortcut, getShortcutBinding } from "../../utils/shortcuts";

const { t, locale, locales, setLocale } = useI18n();
const isDesktop = isTauri();
const isLanguageOpen = ref(false);
const platform = (() => {
  const value = navigator.platform.toLowerCase();
  if (value.startsWith("mac")) return "macos";
  if (value.startsWith("win")) return "windows";
  return "linux";
})();

function shortcut(id: string) {
  return formatShortcut(getShortcutBinding(id, platform), platform);
}

const props = withDefaults(
  defineProps<{
    tabCount?: number;
    canSaveToCollection?: boolean;
    canSaveMultipleToCollection?: boolean;
    themeMode?: ThemeMode;
    workspaces?: Array<{ id: string; name: string }>;
    activeWorkspaceId?: string;
    environments?: Array<{ id: string; name: string }>;
    activeEnvId?: string;
    flows?: Array<{ id: string; name: string }>;
    history?: HistoryItem[];
    currentUrl?: string;
    devToolsOpen?: boolean;
  }>(),
  {
    tabCount: 1,
    canSaveToCollection: false,
    canSaveMultipleToCollection: false,
    themeMode: "system",
    workspaces: () => [],
    activeWorkspaceId: "",
    environments: () => [],
    activeEnvId: "",
    flows: () => [],
    history: () => [],
    devToolsOpen: false,
  },
);

const emit = defineEmits<{
  (e: "new-tab"): void;
  (e: "paste-request"): void;
  (e: "close-tab"): void;
  (e: "close-all-tabs"): void;
  (e: "open"): void;
  (e: "save"): void;
  (e: "save-multiple"): void;
  (e: "save-to-collection"): void;
  (e: "save-multiple-to-collection"): void;
  (e: "cookie-manager"): void;
  (e: "documentation"): void;
  (e: "release-notes"): void;
  (e: "settings"): void;
  (e: "about"): void;
  (e: "set-theme", mode: ThemeMode): void;
  (e: "toggle-dev-tools"): void;
  (e: "create-workspace"): void;
  (e: "clone-workspace-from-git"): void;
  (e: "delete-workspace"): void;
  (e: "import-workspace"): void;
  (e: "export-workspace"): void; // <-- Novo evento de exportação adicionado
  (e: "select-workspace", id: string): void;
  (e: "next-workspace"): void;
  (e: "previous-workspace"): void;
  (e: "export-workspace-by-id", id: string): void;
  (e: "delete-workspace-by-id", id: string): void;
  (e: "select-env", id: string): void;
  (e: "create-env"): void;
  (e: "import-env"): void;
  (e: "export-env", id: string): void;
  (e: "export-active-env"): void;
  (e: "delete-env", id: string): void;
  (e: "delete-active-env"): void;
  (e: "next-env"): void;
  (e: "previous-env"): void;
  (e: "create-flow"): void;
  (e: "import-flow"): void;
  (e: "export-flow", id: string): void;
  (e: "delete-flow", id: string): void;
  (e: "select-history", item: HistoryItem): void;
  (e: "delete-history", id: string): void;
  (e: "clear-history"): void;
  (e: "add-variable"): void;
}>();

const openMenu = ref<string | null>(null);
const isAppearanceOpen = ref(false);
const openEnvSubmenu = ref<string | null>(null);
const isMaximized = ref(false);
const isFullscreen = ref(false);
let isChangingWindowSize = false;
let brandDragTimer: number | null = null;
let brandDragStarted = false;
const isBrandDragCursorVisible = ref(false);

function toggleEnvSubmenu(name: string) {
  openEnvSubmenu.value = openEnvSubmenu.value === name ? null : name;
}

const activeWorkspaceName = computed(() => {
  const current = props.workspaces.find(
    (w) => w.id === props.activeWorkspaceId,
  );
  return current ? current.name : t("ws.select");
});

const activeWorkspaceIndex = computed(() =>
  props.workspaces.findIndex(
    (workspace) => workspace.id === props.activeWorkspaceId,
  ),
);
const canGoToNextWorkspace = computed(
  () =>
    props.workspaces.length > 1 &&
    activeWorkspaceIndex.value >= 0 &&
    activeWorkspaceIndex.value < props.workspaces.length - 1,
);
const canGoToPreviousWorkspace = computed(
  () => props.workspaces.length > 1 && activeWorkspaceIndex.value > 0,
);

const activeEnvName = computed(() => {
  const current = props.environments.find((e) => e.id === props.activeEnvId);
  return current ? current.name : t("env.none");
});

const hasActiveEnv = computed(() =>
  props.environments.some((e) => e.id === props.activeEnvId),
);

function toggleMenu(menu: string) {
  const nextMenu = openMenu.value === menu ? null : menu;
  openMenu.value = nextMenu;
  if (nextMenu !== "view") {
    isAppearanceOpen.value = false;
    isLanguageOpen.value = false;
  }
  openEnvSubmenu.value = null;
}

function activateMenuOnHover(menu: string) {
  if (openMenu.value === null || openMenu.value === menu) return;
  openMenu.value = menu;
  isAppearanceOpen.value = false;
  isLanguageOpen.value = false;
  openEnvSubmenu.value = null;
}

function closeMenus() {
  openMenu.value = null;
  isAppearanceOpen.value = false;
  isLanguageOpen.value = false;
  openEnvSubmenu.value = null;
}

function toggleAppearance() {
  isAppearanceOpen.value = !isAppearanceOpen.value;
}

async function run(action: () => void | Promise<void>) {
  await action();
  closeMenus();
}

function handleCloseTab() {
  if (props.tabCount > 0) emit("close-tab");
}

function handleCloseAllTabs() {
  if (props.tabCount > 0) emit("close-all-tabs");
}

function handleLocale(code: Locale) {
  setLocale(code);
  closeMenus();
}

function handleTheme(mode: ThemeMode) {
  emit("set-theme", mode);
  closeMenus();
}

function historyEntryTitle(item: HistoryItem) {
  const title = item.title || item.url || t("history.untitled");
  const methodPrefix = new RegExp(
    `^\\s*\\[?${item.method}\\]?\\s*(?::|[-–])?\\s+`,
    "i",
  );
  const strippedTitle = title.replace(methodPrefix, "").trim();
  return strippedTitle || item.url || t("history.untitled");
}

async function toggleFullScreen() {
  if (!isDesktop) return;
  try {
    const appWindow = getCurrentWindow();
    const shouldEnterFullscreen = !(await appWindow.isFullscreen());
    await appWindow.setFullscreen(shouldEnterFullscreen);
    isFullscreen.value = shouldEnterFullscreen;
  } catch {
    if (typeof document === "undefined") return;
    if (document.fullscreenElement) await document.exitFullscreen?.();
    else await document.documentElement.requestFullscreen?.();
    isFullscreen.value = Boolean(document.fullscreenElement);
  }
}

async function minimizeWindow() {
  if (!isDesktop) return;
  try {
    await getCurrentWindow().minimize();
  } catch (error) {
    console.error("Unable to minimize the application window.", error);
  }
}

async function startWindowDragging(event?: MouseEvent) {
  if (!isDesktop) return;
  if (event && event.button !== 0) return;
  event?.preventDefault();
  window.getSelection()?.removeAllRanges();

  try {
    await getCurrentWindow().startDragging();
  } catch (error) {
    console.error("Unable to drag the application window.", error);
  }
}

function startBrandDragOnHold(event: MouseEvent) {
  if (!isDesktop) return;
  if (event.button !== 0) return;
  if (brandDragTimer !== null) window.clearTimeout(brandDragTimer);
  brandDragStarted = false;
  isBrandDragCursorVisible.value = false;
  brandDragTimer = window.setTimeout(() => {
    brandDragTimer = null;
    brandDragStarted = true;
    isBrandDragCursorVisible.value = true;
    void startWindowDragging();
  }, 250);
}

function finishBrandDragHold() {
  if (brandDragTimer !== null) {
    window.clearTimeout(brandDragTimer);
    brandDragTimer = null;
  }

  isBrandDragCursorVisible.value = false;
  if (brandDragStarted) window.setTimeout(() => (brandDragStarted = false), 0);
}

function handleBrandMenuClick() {
  if (brandDragStarted) {
    brandDragStarted = false;
    return;
  }
  toggleMenu("app");
}

async function toggleMaximizeWindow() {
  if (!isDesktop) return;
  if (isChangingWindowSize) return;
  isChangingWindowSize = true;

  try {
    const appWindow = getCurrentWindow();
    const shouldMaximize = !(await appWindow.isMaximized());
    if (shouldMaximize) await appWindow.maximize();
    else await appWindow.unmaximize();
    isMaximized.value = shouldMaximize;
  } catch (error) {
    console.error("Unable to toggle the application window size.", error);
  } finally {
    isChangingWindowSize = false;
  }
}

async function toggleWindowControl() {
  if (platform === "macos") await toggleFullScreen();
  else await toggleMaximizeWindow();
}

async function closeWindow() {
  if (!isDesktop) return;
  try {
    await getCurrentWindow().close();
  } catch (error) {
    console.error("Unable to close the application window.", error);
  }
}

async function quitCarteiro() {
  if (!isDesktop) return;
  try {
    await invoke("quit_application");
  } catch {
    console.error("Unable to quit Carteiro.");
  }
}

function handleDocumentClick(event: MouseEvent) {
  const target = event.target as HTMLElement;
  if (!target.closest(".app-menu")) closeMenus();
}

onMounted(() => {
  document.addEventListener("click", handleDocumentClick);
  window.addEventListener("mouseup", finishBrandDragHold);
});
onUnmounted(() => {
  document.removeEventListener("click", handleDocumentClick);
  window.removeEventListener("mouseup", finishBrandDragHold);
  if (brandDragTimer !== null) window.clearTimeout(brandDragTimer);
});
</script>

<template>
  <header class="app-header" :class="`platform-${platform}`">
    <div class="header-left">
      <div
        class="app-menu app-brand-menu"
        @mouseenter="activateMenuOnHover('app')"
      >
        <button
          class="brand-menu-trigger"
          :class="{
            active: openMenu === 'app',
            'brand-menu-dragging': isBrandDragCursorVisible,
          }"
          type="button"
          aria-label="Carteiro application menu"
          @mousedown.left="startBrandDragOnHold"
          @click.stop="handleBrandMenuClick"
        >
          <img
            class="app-logo"
            src="../../assets/carteiro.png"
            alt="Carteiro"
          />
          <span class="app-title">Carteiro</span>
        </button>

        <div v-if="openMenu === 'app'" class="dropdown-menu">
          <button
            class="dropdown-item history-entry"
            type="button"
            @click="run(() => emit('about'))"
          >
            <span class="menu-icon"><PhInfo :size="18"></PhInfo></span>
            <span>{{ t("app.about") }}</span>
            <span class="menu-shortcut">{{ shortcut("about-carteiro") }}</span>
          </button>
          <button
            class="dropdown-item"
            type="button"
            @click="run(() => emit('documentation'))"
            data-menu-action="open-documentation"
          >
            <span class="menu-icon"><PhFileDoc :size="18"></PhFileDoc></span>
            <span>{{ t("app.documentation") }}</span>
            <span class="menu-shortcut">{{ shortcut("open-documentation") }}</span>
          </button>
          <button
            class="dropdown-item"
            type="button"
            @click="run(() => emit('release-notes'))"
            data-menu-action="release-notes"
          >
            <span class="menu-icon"><PhFileDoc :size="18"></PhFileDoc></span>
            <span>{{ t("app.releaseNotes") }}</span>
            <span class="menu-shortcut">{{ shortcut("release-notes") }}</span>
          </button>
          <div class="dropdown-divider"></div>
          <button
            class="dropdown-item"
            type="button"
            @click="run(() => emit('settings'))"
          >
            <span class="menu-icon"><PhGear :size="18"></PhGear></span>
            <span>{{ t("app.settings") }}</span>
            <span class="menu-shortcut">{{ shortcut("open-settings") }}</span>
          </button>
          <div v-if="isDesktop" class="dropdown-divider"></div>
          <button
            v-if="isDesktop"
            class="dropdown-item"
            type="button"
            @click="run(quitCarteiro)"
          >
            <span class="menu-icon"><PhPower :size="18"></PhPower></span>
            <span>{{ t("app.quit") }}</span>
            <span class="menu-shortcut">Cmd/Ctrl+Q</span>
          </button>
        </div>
      </div>

      <nav class="app-menu-bar" aria-label="Application menu">
        <div class="app-menu" @mouseenter="activateMenuOnHover('file')">
          <button
            class="icon-menu-btn"
            :class="{ active: openMenu === 'file' }"
            type="button"
            @click.stop="toggleMenu('file')"
          >
            <PhFile :size="18"></PhFile>
            {{ t("menu.file") }}
          </button>
          <div v-if="openMenu === 'file'" class="dropdown-menu">
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('new-tab'))"
            >
              <span class="menu-icon"><PhPlus :size="18"></PhPlus></span>
              <span>{{ t("file.newRequest") }}</span>
              <span class="menu-shortcut">{{ shortcut("new-request") }}</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('paste-request'))"
            >
              <span class="menu-icon"><PhBracketsCurly :size="18"></PhBracketsCurly></span>
              <span>{{ t("file.pasteRequest") }}</span>
              <span class="menu-shortcut">{{ shortcut("paste-request") }}</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              :disabled="tabCount == 0"
              @click="run(handleCloseTab)"
            >
              <span class="menu-icon"><PhX :size="18"></PhX></span>
              <span>{{ t("file.closeRequest") }}</span>
              <span class="menu-shortcut">{{ shortcut("close-request") }}</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              :disabled="tabCount == 0"
              @click="run(handleCloseAllTabs)"
            >
              <span class="menu-icon"><PhXCircle :size="18"></PhXCircle></span>
              <span>{{ t("file.closeAll") }}</span>
              <span class="menu-shortcut">{{ shortcut("close-all-requests") }}</span>
            </button>
            <div class="dropdown-divider"></div>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('open'))"
            >
              <span class="menu-icon"><PhFile :size="18"></PhFile></span>
              <span>{{ t("file.open") }}</span>
              <span class="menu-shortcut">{{ shortcut("open-request") }}</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('save'))"
            >
              <span class="menu-icon"><PhExport :size="18"></PhExport></span>
              <span>{{ t("file.save") }}</span>
              <span class="menu-shortcut">{{ shortcut("save-request") }}</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              :disabled="tabCount === 0"
              @click="run(() => emit('save-multiple'))"
            >
              <span class="menu-icon"><PhFiles :size="18"></PhFiles></span>
              <span>{{ t("file.saveMultiple") }}</span>
              <span class="menu-shortcut">{{ shortcut("save-multiple-requests") }}</span>
            </button>
            <button
              v-if="canSaveToCollection"
              class="dropdown-item"
              type="button"
              @click="run(() => emit('save-to-collection'))"
            >
              <span class="menu-icon"><PhBookmarkSimple :size="18" /></span>
              <span>{{ t("file.saveToCollection") }}</span>
              <span class="menu-shortcut">{{ shortcut("save-to-collection") }}</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              :disabled="!canSaveMultipleToCollection"
              @click="run(() => emit('save-multiple-to-collection'))"
            >
              <span class="menu-icon"><PhFiles :size="18" /></span>
              <span>{{ t("file.saveMultipleToCollection") }}</span>
            </button>
            <div class="dropdown-divider"></div>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('cookie-manager'))"
            >
              <span class="menu-icon"><PhCookie :size="18"></PhCookie></span>
              <span>{{ t("cookies.open") }}</span>
              <span class="menu-shortcut">{{ shortcut("cookie-manager") }}</span>
            </button>
          </div>
        </div>

        <!-- Menu Workspaces (Gerenciamento: Novo, Importar, Exportar e Deletar) -->
        <div class="app-menu" @mouseenter="activateMenuOnHover('workspaces')">
          <button
            class="icon-menu-btn"
            :class="{ active: openMenu === 'workspaces' }"
            type="button"
            @click.stop="toggleMenu('workspaces')"
          >
            <PhDesk :size="20"></PhDesk>
            {{ t("menu.workspaces") }}
          </button>
          <div v-if="openMenu === 'workspaces'" class="dropdown-menu">
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('create-workspace'))"
            >
              <span class="menu-icon"><PhPlus :size="18"></PhPlus></span>
              <span>{{ t("ws.new") }}</span>
              <span class="menu-shortcut">{{ shortcut("new-workspace") }}</span>
            </button>
            <button
              v-if="isDesktop"
              class="dropdown-item"
              type="button"
              @click="run(() => emit('clone-workspace-from-git'))"
            >
              <span class="menu-icon"><PhGitBranch :size="18" /></span>
              <span>{{ t("ws.cloneFromGit") }}</span>
              <span class="menu-shortcut">{{ shortcut("clone-workspace-from-git") }}</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('import-workspace'))"
            >
              <span class="menu-icon"
                ><PhDownloadSimple :size="18"></PhDownloadSimple
              ></span>
              <span>{{ t("ws.import") }}</span>
              <span class="menu-shortcut">{{ shortcut("import-workspace") }}</span>
            </button>
            <div class="dropdown-divider"></div>
            <button
              class="dropdown-item"
              type="button"
              :disabled="!canGoToNextWorkspace"
              @click="run(() => emit('next-workspace'))"
            >
              <span class="menu-icon"><PhArrowDown :size="18" /></span>
              <span>{{ t("ws.next") }}</span>
              <span class="menu-shortcut">{{ shortcut("next-workspace") }}</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              :disabled="!canGoToPreviousWorkspace"
              @click="run(() => emit('previous-workspace'))"
            >
              <span class="menu-icon"><PhArrowUp :size="18" /></span>
              <span>{{ t("ws.previous") }}</span>
              <span class="menu-shortcut">{{ shortcut("previous-workspace") }}</span>
            </button>
            <div class="dropdown-divider"></div>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('export-workspace'))"
            >
              <span class="menu-icon"><PhExport :size="18" /></span>
              <span>{{ t("ws.export") }}</span>
              <span class="menu-shortcut">{{ shortcut("export-workspace") }}</span>
            </button>
            <div class="dropdown-submenu">
              <button
                class="dropdown-submenu-toggle"
                type="button"
                :disabled="workspaces.length === 0"
                :aria-expanded="openEnvSubmenu === 'workspace-export-any'"
                @click.stop="toggleEnvSubmenu('workspace-export-any')"
              >
                <span class="menu-icon"><PhExport :size="18" /></span>
                <span>{{ t("ws.exportAny") }}</span>
                <span class="submenu-chevron">
                  <PhCaretDown
                    v-if="openEnvSubmenu === 'workspace-export-any'"
                    :size="14"
                    aria-hidden="true"
                  />
                  <PhCaretRight v-else :size="14" aria-hidden="true" />
                </span>
              </button>
              <div
                v-if="openEnvSubmenu === 'workspace-export-any'"
                class="dropdown-submenu-options"
              >
                <button
                  v-for="workspace in workspaces"
                  :key="workspace.id"
                  class="dropdown-item"
                  type="button"
                  @click="run(() => emit('export-workspace-by-id', workspace.id))"
                >
                  <span class="linha-alinhada">
                    <PhDesk :size="18" aria-hidden="true" />
                    {{ workspace.name }}
                  </span>
                </button>
              </div>
            </div>
            <div class="dropdown-divider"></div>
            <button
              class="dropdown-item delete-workspace-item"
              type="button"
              :disabled="workspaces.length <= 1"
              @click="run(() => emit('delete-workspace'))"
            >
              <span class="menu-icon"><PhTrashSimple :size="18" /></span>
              <span>{{ t("ws.delete") }}</span>
              <span class="menu-shortcut">{{ shortcut("delete-workspace") }}</span>
            </button>
            <div class="dropdown-submenu">
              <button
                class="dropdown-submenu-toggle delete-workspace-item"
                type="button"
                :disabled="workspaces.length <= 1"
                :aria-expanded="openEnvSubmenu === 'workspace-delete-any'"
                @click.stop="toggleEnvSubmenu('workspace-delete-any')"
              >
                <span class="menu-icon"><PhTrashSimple :size="18" /></span>
                <span>{{ t("ws.deleteAny") }}</span>
                <span class="submenu-chevron">
                  <PhCaretDown
                    v-if="openEnvSubmenu === 'workspace-delete-any'"
                    :size="14"
                    aria-hidden="true"
                  />
                  <PhCaretRight v-else :size="14" aria-hidden="true" />
                </span>
              </button>
              <div
                v-if="openEnvSubmenu === 'workspace-delete-any'"
                class="dropdown-submenu-options"
              >
                <button
                  v-for="workspace in workspaces"
                  :key="workspace.id"
                  class="dropdown-item delete-workspace-item"
                  type="button"
                  @click="run(() => emit('delete-workspace-by-id', workspace.id))"
                >
                  <span class="linha-alinhada">
                    <PhDesk :size="18" aria-hidden="true" />
                    {{ workspace.name }}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div
          class="app-menu"
          @mouseenter="activateMenuOnHover('environments')"
        >
          <button
            class="icon-menu-btn"
            :class="{ active: openMenu === 'environments' }"
            type="button"
            @click.stop="toggleMenu('environments')"
          >
            <PhPassword :size="20"></PhPassword>
            {{ t("menu.environments") }}
          </button>
          <div v-if="openMenu === 'environments'" class="dropdown-menu">
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('create-env'))"
            >
              <span class="menu-icon"><PhPlus :size="18"></PhPlus></span>
              <span>{{ t("env.new") }}</span>
              <span class="menu-shortcut">{{ shortcut("new-environment") }}</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              :disabled="environments.length === 0"
              @click="run(() => emit('add-variable'))"
            >
              <span class="menu-icon"
                ><PhBracketsCurly :size="18"></PhBracketsCurly
              ></span>
              <span>{{ t("env.addVariable") }}</span>
              <span class="menu-shortcut">{{ shortcut("add-variable") }}</span>
            </button>
            <div class="dropdown-divider"></div>
            <button
              class="dropdown-item"
              type="button"
              :disabled="environments.length === 0 || environments.length == 1"
              @click="run(() => emit('next-env'))"
            >
              <span class="menu-icon"
                ><PhArrowDown :size="18"></PhArrowDown
              ></span>
              <span>{{ t("env.next") }}</span>
              <span class="menu-shortcut">{{ shortcut("next-environment") }}</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              :disabled="environments.length === 0 || environments.length == 1"
              @click="run(() => emit('previous-env'))"
            >
              <span class="menu-icon"><PhArrowUp :size="18"></PhArrowUp></span>
              <span>{{ t("env.previous") }}</span>
              <span class="menu-shortcut">{{ shortcut("previous-environment") }}</span>
            </button>
            <div class="dropdown-divider"></div>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('import-env'))"
            >
              <span class="menu-icon"
                ><PhDownloadSimple :size="18"></PhDownloadSimple
              ></span>
              <span>{{ t("env.import") }}</span>
              <span class="menu-shortcut">{{ shortcut("import-environment") }}</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              :disabled="!hasActiveEnv"
              @click="run(() => emit('export-active-env'))"
            >
              <span class="menu-icon"><PhExport :size="18"></PhExport></span>
              <span>{{ t("env.exportActive") }}</span>
              <span class="menu-shortcut">{{ shortcut("export-active-environment") }}</span>
            </button>
            <div class="dropdown-submenu">
              <button
                class="dropdown-submenu-toggle"
                type="button"
                :disabled="environments.length === 0"
                :aria-expanded="openEnvSubmenu === 'export'"
                @click.stop="toggleEnvSubmenu('export')"
              >
                <span class="menu-icon"><PhExport :size="18"></PhExport></span>
                <span>{{ t("env.export") }}</span>
                <span class="submenu-chevron">
                  <PhCaretDown v-if="openEnvSubmenu === 'export'" :size="14" aria-hidden="true" />
                  <PhCaretRight v-else :size="14" aria-hidden="true" />
                </span>
              </button>
              <div
                v-if="openEnvSubmenu === 'export'"
                class="dropdown-submenu-options"
              >
                <button
                  v-for="env in environments"
                  :key="env.id"
                  class="dropdown-item"
                  type="button"
                  @click="run(() => emit('export-env', env.id))"
                >
                  <span class="linha-alinhada"
                    ><PhPassword :size="18"></PhPassword>{{ env.name }}</span
                  >
                </button>
              </div>
            </div>
            <div class="dropdown-divider"></div>
            <button
              class="dropdown-item delete-workspace-item"
              type="button"
              :disabled="!environments.some((env) => env.id === activeEnvId)"
              @click="run(() => emit('delete-active-env'))"
            >
              <span class="menu-icon"
                ><PhTrashSimple :size="18"></PhTrashSimple
              ></span>
              <span>{{ t("env.deleteActive") }}</span>
              <span class="menu-shortcut">{{ shortcut("delete-active-environment") }}</span>
            </button>
            <div class="dropdown-submenu">
              <button
                class="dropdown-submenu-toggle delete-workspace-item"
                type="button"
                :disabled="environments.length === 0"
                :aria-expanded="openEnvSubmenu === 'delete'"
                @click.stop="toggleEnvSubmenu('delete')"
              >
                <span class="menu-icon"
                  ><PhTrashSimple :size="18"></PhTrashSimple
                ></span>
                <span>{{ t("env.delete") }}</span>
                <span class="submenu-chevron">
                  <PhCaretDown v-if="openEnvSubmenu === 'delete'" :size="14" aria-hidden="true" />
                  <PhCaretRight v-else :size="14" aria-hidden="true" />
                </span>
              </button>
              <div
                v-if="openEnvSubmenu === 'delete'"
                class="dropdown-submenu-options"
              >
                <button
                  v-for="env in environments"
                  :key="env.id"
                  class="dropdown-item delete-workspace-item"
                  type="button"
                  @click="run(() => emit('delete-env', env.id))"
                >
                  <span class="linha-alinhada"
                    ><PhPassword :size="18"></PhPassword>{{ env.name }}</span
                  >
                </button>
              </div>
            </div>
          </div>
        </div>

        <div class="app-menu" @mouseenter="activateMenuOnHover('flows')">
          <button
            class="icon-menu-btn"
            :class="{ active: openMenu === 'flows' }"
            type="button"
            @click.stop="toggleMenu('flows')"
          >
            <PhPlay :size="18"></PhPlay>
            {{ t("menu.flows") }}
          </button>
          <div v-if="openMenu === 'flows'" class="dropdown-menu">
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('create-flow'))"
            >
              <span class="menu-icon"><PhPlus :size="18"></PhPlus></span>
              <span>{{ t("flow.new") }}</span>
              <span class="menu-shortcut">{{ shortcut("new-flow") }}</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('import-flow'))"
            >
              <span class="menu-icon"
                ><PhDownloadSimple :size="18"></PhDownloadSimple
              ></span>
              <span>{{ t("flow.import") }}</span>
              <span class="menu-shortcut">{{ shortcut("import-flow") }}</span>
            </button>
            <div class="dropdown-divider"></div>
            <div class="dropdown-submenu">
              <button
                class="dropdown-submenu-toggle"
                type="button"
                :disabled="flows.length === 0"
                :aria-expanded="openEnvSubmenu === 'flow-export'"
                @click.stop="toggleEnvSubmenu('flow-export')"
              >
                <span class="menu-icon"><PhExport :size="18"></PhExport></span>
                <span>{{ t("flow.export") }}</span>
                <span class="submenu-chevron">
                  <PhCaretDown v-if="openEnvSubmenu === 'flow-export'" :size="14" aria-hidden="true" />
                  <PhCaretRight v-else :size="14" aria-hidden="true" />
                </span>
              </button>
              <div
                v-if="openEnvSubmenu === 'flow-export'"
                class="dropdown-submenu-options"
              >
                <button
                  v-for="flow in flows"
                  :key="flow.id"
                  class="dropdown-item"
                  type="button"
                  @click="run(() => emit('export-flow', flow.id))"
                >
                  <span class="linha-alinhada"
                    ><PhPlay :size="18"></PhPlay>{{ flow.name }}</span
                  >
                </button>
              </div>
            </div>
            <div class="dropdown-submenu">
              <button
                class="dropdown-submenu-toggle delete-workspace-item"
                type="button"
                :disabled="flows.length === 0"
                :aria-expanded="openEnvSubmenu === 'flow-delete'"
                @click.stop="toggleEnvSubmenu('flow-delete')"
              >
                <span class="menu-icon"
                  ><PhTrashSimple :size="18"></PhTrashSimple
                ></span>
                <span>{{ t("flow.delete") }}</span>
                <span class="submenu-chevron">
                  <PhCaretDown v-if="openEnvSubmenu === 'flow-delete'" :size="14" aria-hidden="true" />
                  <PhCaretRight v-else :size="14" aria-hidden="true" />
                </span>
              </button>
              <div
                v-if="openEnvSubmenu === 'flow-delete'"
                class="dropdown-submenu-options"
              >
                <button
                  v-for="flow in flows"
                  :key="flow.id"
                  class="dropdown-item delete-workspace-item"
                  type="button"
                  @click="run(() => emit('delete-flow', flow.id))"
                >
                  <span class="linha-alinhada"
                    ><PhPlay :size="18"></PhPlay>{{ flow.name }}</span
                  >
                </button>
              </div>
            </div>
          </div>
        </div>

        <div class="app-menu" @mouseenter="activateMenuOnHover('history')">
          <button
            class="icon-menu-btn"
            :class="{ active: openMenu === 'history' }"
            type="button"
            @click.stop="toggleMenu('history')"
          >
            <PhClock :size="20"></PhClock>
            {{ t("menu.history") }}
          </button>
          <div
            v-if="openMenu === 'history'"
            class="dropdown-menu"
            style="min-width: 340px; max-height: 360px; overflow-y: auto"
          >
            <button
              class="dropdown-item delete-workspace-item"
              type="button"
              :disabled="history.length === 0"
              @click="run(() => emit('clear-history'))"
            >
              <span class="menu-icon"
                ><PhTrashSimple :size="18"></PhTrashSimple
              ></span>
              <span>{{ t("history.clear") }}</span>
              <span class="menu-shortcut">{{ shortcut("clear-history") }}</span>
            </button>
            <div class="dropdown-divider"></div>
            <div
              v-if="history.length === 0"
              class="dropdown-item"
              aria-disabled="true"
            >
              <span>{{ t("history.empty") }}</span>
            </div>
            <div
              v-for="item in history"
              :key="item.id"
              style="display: flex; align-items: center"
            >
              <button
                class="dropdown-item"
                type="button"
                style="flex: 1; min-width: 0"
                :title="item.url"
                @click="run(() => emit('select-history', item))"
              >
                <span class="history-method">{{ item.method }}</span>
                <span
                  class="history-entry-title"
                  >{{ historyEntryTitle(item) }}</span
                >
              </button>
              <button
                class="dropdown-item delete-workspace-item"
                type="button"
                style="width: auto; flex-shrink: 0"
                :title="t('history.remove')"
                @click.stop="emit('delete-history', item.id)"
              >
                <PhX :size="18"></PhX>
              </button>
            </div>
          </div>
        </div>

        <div class="app-menu" @mouseenter="activateMenuOnHover('view')">
          <button
            class="icon-menu-btn"
            :class="{ active: openMenu === 'view' }"
            type="button"
            @click.stop="toggleMenu('view')"
          >
            <PhEye :size="18"></PhEye>
            {{ t("menu.view") }}
          </button>
          <div v-if="openMenu === 'view'" class="dropdown-menu">
            <button
              class="dropdown-item"
              type="button"
              @click="run(toggleFullScreen)"
            >
              <span class="menu-icon"
                ><PhBracketsSquare :size="18"></PhBracketsSquare
              ></span>
              <span>{{ t("view.fullScreen") }}</span>
              <span class="menu-shortcut">Ctrl/Cmd+Enter</span>
            </button>
            <button
              class="dropdown-item"
              :class="{ selected: devToolsOpen }"
              type="button"
              @click="run(() => emit('toggle-dev-tools'))"
            >
              <span class="menu-icon"><PhTerminal :size="18" /></span>
              <span>{{ t("devTools.title") }}</span>
            </button>
            <div class="dropdown-submenu">
              <button
                class="dropdown-submenu-toggle"
                type="button"
                :aria-expanded="isAppearanceOpen"
                @click.stop="toggleAppearance"
              >
                <span class="menu-icon"
                  ><PhPaintRoller :size="18"></PhPaintRoller
                ></span>
                <span>{{ t("view.appearance") }}</span>
                <span class="submenu-chevron">
                  <PhCaretDown v-if="isAppearanceOpen" :size="14" aria-hidden="true" />
                  <PhCaretRight v-else :size="14" aria-hidden="true" />
                </span>
              </button>
              <div
                v-if="isAppearanceOpen"
                class="dropdown-submenu-options appearance-theme-options"
              >
                <div v-for="group in themeGroups" :key="group.scheme">
                  <div class="appearance-theme-group">{{ group.label }}</div>
                  <button
                    v-for="option in group.options"
                    :key="option.id"
                    class="dropdown-item"
                    type="button"
                    :class="{ selected: themeMode === option.id }"
                    @click="handleTheme(option.id)"
                  >
                    <span class="menu-icon">
                      <PhSun v-if="group.scheme === 'light'" :size="18" />
                      <PhMoon v-else :size="18" />
                    </span>
                    <span>{{ option.label }}</span>
                  </button>
                </div>
                <button
                  class="dropdown-item"
                  type="button"
                  :class="{ selected: themeMode === systemThemeOption.id }"
                  @click="handleTheme(systemThemeOption.id)"
                >
                  <span class="menu-icon"
                    ><PhComputerTower :size="18"></PhComputerTower
                  ></span>
                  <span>{{ t(systemThemeOption.labelKey) }}</span>
                </button>
              </div>
            </div>
            <div class="dropdown-submenu">
              <button
                class="dropdown-submenu-toggle"
                type="button"
                :aria-expanded="isLanguageOpen"
                @click.stop="isLanguageOpen = !isLanguageOpen"
              >
                <span class="menu-icon"><PhGlobe :size="18"></PhGlobe></span>
                <span>{{ t("view.language") }}</span>
                <span class="submenu-chevron">
                  <PhCaretDown v-if="isLanguageOpen" :size="14" aria-hidden="true" />
                  <PhCaretRight v-else :size="14" aria-hidden="true" />
                </span>
              </button>
              <div v-if="isLanguageOpen" class="dropdown-submenu-options">
                <button
                  v-for="option in locales"
                  :key="option.code"
                  class="dropdown-item"
                  type="button"
                  :class="{ selected: locale === option.code } + 'flag-wraper'"
                  @click="handleLocale(option.code)"
                >
                  <span class="menu-icon"
                    ><Icon :icon="option.flag" width="24"
                  /></span>
                  <span>{{ option.label }}</span>
                  <span class="menu-shortcut">
                    <PhCheck
                      v-if="locale === option.code"
                      :size="16"
                      aria-hidden="true"
                    />
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </nav>
    </div>

    <div
      v-if="isDesktop"
      class="titlebar-drag-region"
      @mousedown.left="startWindowDragging"
      @dblclick.prevent.stop="toggleMaximizeWindow"
    ></div>

    <!-- Botão de Seleção de Workspace robusto e alinhado à direita -->
    <div class="header-right">
      <div
        class="app-menu workspace-selector-menu"
        style="margin-right: 8px"
      >
        <button
          class="real-action-button"
          :class="{ active: openMenu === 'env-selector' }"
          type="button"
          :aria-label="t('menu.environments')"
          :title="t('menu.environments')"
          @click.stop="toggleMenu('env-selector')"
        >
          <span class="linha-alinhada-2">
            <span class="ws-icon"><PhPassword :size="18"></PhPassword></span>
            <span class="ws-name">{{ activeEnvName }}</span>
          </span>
          <PhCaretDown class="ws-chevron" :size="14" aria-hidden="true" />
        </button>
        <div
          v-if="openMenu === 'env-selector'"
          class="dropdown-menu dropdown-menu-right"
          style="right: 0; left: auto"
        >
          <button
            class="dropdown-item"
            type="button"
            :class="{ selected: !hasActiveEnv }"
            @click="run(() => emit('select-env', ''))"
          >
            <span class="menu-icon" v-if="hasActiveEnv"
              ><PhPassword :size="18"></PhPassword
            ></span>
            <span v-else><PhCheck :size="18"></PhCheck></span>
            <span>{{ t("env.none") }}</span>
          </button>
          <button
            v-for="env in environments"
            :key="env.id"
            class="dropdown-item"
            type="button"
            :class="{ selected: env.id === activeEnvId }"
            @click="run(() => emit('select-env', env.id))"
          >
            <span class="menu-icon" v-if="env.id != activeEnvId"
              ><PhPassword :size="18"></PhPassword
            ></span>
            <span v-else class="menu-icon"><PhCheck :size="18"></PhCheck></span>
            <span>{{ env.name }}</span>
          </button>
        </div>
      </div>

      <div
        class="app-menu workspace-selector-menu"
      >
        <button
          class="real-action-button"
          :class="{ active: openMenu === 'workspace-selector' }"
          type="button"
          :aria-label="`${t('menu.workspaces')}: ${activeWorkspaceName}`"
          :title="t('menu.workspaces')"
          @click.stop="toggleMenu('workspace-selector')"
        >
          <span class="ws-icon"><PhDesk :size="18"></PhDesk></span>
          <span class="ws-name">{{
            activeWorkspaceName != "Default"
              ? activeWorkspaceName
              : "No Workspace"
          }}</span>
          <PhCaretDown class="ws-chevron" :size="14" aria-hidden="true" />
        </button>
        <div
          v-if="openMenu === 'workspace-selector'"
          class="dropdown-menu dropdown-menu-right"
          style="right: 0; left: auto"
        >
          <button
            v-for="ws in workspaces"
            :key="ws.id"
            class="dropdown-item"
            type="button"
            :class="{ selected: ws.id === activeWorkspaceId }"
            @click="run(() => emit('select-workspace', ws.id))"
          >
            <span class="menu-icon" v-if="ws.id === activeWorkspaceId"
              ><PhCheck :size="18"></PhCheck
            ></span>
            <span v-else class="menu-icon"><PhDesk :size="18"></PhDesk></span>
            <span>{{ ws.name != "Default" ? ws.name : "No Workspace" }}</span>
          </button>
        </div>
      </div>
    </div>

    <div v-if="isDesktop" class="window-controls" aria-label="Window controls">
      <button
        class="window-control window-control-minimize"
        type="button"
        aria-label="Minimize window"
        title="Minimize"
        @click="minimizeWindow"
      >
        <PhMinus :size="16" />
      </button>
      <button
        class="window-control window-control-maximize"
        type="button"
        :aria-label="
          platform === 'macos'
            ? isFullscreen
              ? 'Exit full screen'
              : 'Enter full screen'
            : isMaximized
              ? 'Restore window'
              : 'Maximize window'
        "
        :title="
          platform === 'macos'
            ? isFullscreen
              ? 'Exit Full Screen'
              : 'Enter Full Screen'
            : isMaximized
              ? 'Restore'
              : 'Maximize'
        "
        @click="toggleWindowControl"
      >
        <PhSquare :size="13" />
      </button>
      <button
        class="window-control window-control-close"
        type="button"
        aria-label="Close window"
        title="Close"
        @click="closeWindow"
      >
        <PhX :size="16" />
      </button>
    </div>
  </header>
</template>

<style scoped>
@import "./../../styles/components/app-header.css";
</style>
