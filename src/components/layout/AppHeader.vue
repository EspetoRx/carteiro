<!-- src/components/AppHeader.vue -->
<script setup lang="ts">
import { onMounted, onUnmounted, ref, computed } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";

const props = withDefaults(
  defineProps<{
    tabCount?: number;
    canSaveToCollection?: boolean;
    themeMode?: "dark" | "light" | "system";
    workspaces?: Array<{ id: string; name: string }>;
    activeWorkspaceId?: string;
  }>(),
  {
    tabCount: 1,
    canSaveToCollection: false,
    themeMode: "system",
    workspaces: () => [],
    activeWorkspaceId: "",
  },
);

const emit = defineEmits<{
  (e: "new-tab"): void;
  (e: "close-tab"): void;
  (e: "close-all-tabs"): void;
  (e: "open"): void;
  (e: "save"): void;
  (e: "save-multiple"): void;
  (e: "save-to-collection"): void;
  (e: "about"): void;
  (e: "set-theme", mode: "dark" | "light" | "system"): void;
  (e: "create-workspace"): void;
  (e: "delete-workspace"): void;
  (e: "import-workspace"): void;
  (e: "export-workspace"): void; // <-- Novo evento de exportação adicionado
  (e: "select-workspace", id: string): void;
}>();

const openMenu = ref<string | null>(null);
const isAppearanceOpen = ref(false);

const activeWorkspaceName = computed(() => {
  const current = props.workspaces.find(
    (w) => w.id === props.activeWorkspaceId,
  );
  return current ? current.name : "Select Workspace";
});

function toggleMenu(menu: string) {
  const nextMenu = openMenu.value === menu ? null : menu;
  openMenu.value = nextMenu;
  if (nextMenu !== "view") isAppearanceOpen.value = false;
}

function closeMenus() {
  openMenu.value = null;
  isAppearanceOpen.value = false;
}

function toggleAppearance() {
  isAppearanceOpen.value = !isAppearanceOpen.value;
}

async function run(action: () => void | Promise<void>) {
  await action();
  closeMenus();
}

function handleCloseTab() {
  if (props.tabCount > 1) emit("close-tab");
}

function handleCloseAllTabs() {
  if (props.tabCount > 1) emit("close-all-tabs");
}

function handleTheme(mode: "dark" | "light" | "system") {
  emit("set-theme", mode);
  closeMenus();
}

async function toggleFullScreen() {
  try {
    const appWindow = getCurrentWindow();
    await appWindow.setFullscreen(!(await appWindow.isFullscreen()));
  } catch {
    if (typeof document === "undefined") return;
    if (document.fullscreenElement) await document.exitFullscreen?.();
    else await document.documentElement.requestFullscreen?.();
  }
}

async function quitCarteiro() {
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

onMounted(() => document.addEventListener("click", handleDocumentClick));
onUnmounted(() => document.removeEventListener("click", handleDocumentClick));
</script>

<template>
  <header class="app-header">
    <div class="header-left">
      <div class="app-menu app-brand-menu">
        <button
          class="brand-menu-trigger"
          :class="{ active: openMenu === 'app' }"
          type="button"
          aria-label="Carteiro application menu"
          @click.stop="toggleMenu('app')"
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
            class="dropdown-item"
            type="button"
            @click="run(() => emit('about'))"
          >
            <span class="menu-icon">ⓘ</span>
            <span>About Carteiro</span>
          </button>
          <div class="dropdown-divider"></div>
          <button
            class="dropdown-item"
            type="button"
            @click="run(quitCarteiro)"
          >
            <span class="menu-icon">⏻</span>
            <span>Quit Carteiro</span>
            <span class="menu-shortcut">Cmd/Ctrl+Q</span>
          </button>
        </div>
      </div>

      <nav class="app-menu-bar" aria-label="Application menu">
        <div class="app-menu">
          <button
            class="menu-btn"
            :class="{ active: openMenu === 'file' }"
            type="button"
            @click.stop="toggleMenu('file')"
          >
            File
          </button>
          <div v-if="openMenu === 'file'" class="dropdown-menu">
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('new-tab'))"
            >
              <span class="menu-icon">＋</span>
              <span>New Request</span>
              <span class="menu-shortcut">Cmd/Ctrl+N</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              :disabled="tabCount <= 1"
              @click="run(handleCloseTab)"
            >
              <span class="menu-icon">×</span>
              <span>Close Request</span>
              <span class="menu-shortcut">Cmd/Ctrl+W</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              :disabled="tabCount <= 1"
              @click="run(handleCloseAllTabs)"
            >
              <span class="menu-icon">▣</span>
              <span>Close All Other Requests</span>
              <span class="menu-shortcut">Cmd/Ctrl+Alt+W</span>
            </button>
            <div class="dropdown-divider"></div>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('open'))"
            >
              <span class="menu-icon">▱</span>
              <span>Open Request(s)...</span>
              <span class="menu-shortcut">Cmd/Ctrl+O</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('save'))"
            >
              <span class="menu-icon">▣</span>
              <span>Save Request</span>
              <span class="menu-shortcut">Cmd/Ctrl+S</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              :disabled="tabCount === 0"
              @click="run(() => emit('save-multiple'))"
            >
              <span class="menu-icon">▣+</span>
              <span>Save Multiple Requests to Folder...</span>
              <span class="menu-shortcut">Cmd/Ctrl+Shift+S</span>
            </button>
            <button
              v-if="canSaveToCollection"
              class="dropdown-item"
              type="button"
              @click="run(() => emit('save-to-collection'))"
            >
              <span class="menu-icon">▤</span>
              <span>Save to Collection</span>
              <span class="menu-shortcut">Cmd/Ctrl+Alt+S</span>
            </button>
          </div>
        </div>

        <!-- Menu Workspaces (Gerenciamento: Novo, Importar, Exportar e Deletar) -->
        <div class="app-menu">
          <button
            class="menu-btn"
            :class="{ active: openMenu === 'workspaces' }"
            type="button"
            @click.stop="toggleMenu('workspaces')"
          >
            Workspaces
          </button>
          <div v-if="openMenu === 'workspaces'" class="dropdown-menu">
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('create-workspace'))"
            >
              <span class="menu-icon">＋</span>
              <span>New Workspace...</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('import-workspace'))"
            >
              <span class="menu-icon">📥</span>
              <span>Import Workspace (.cwsk)</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('export-workspace'))"
            >
              <span class="menu-icon">📤</span>
              <span>Export Active Workspace (.cwsk)</span>
            </button>
            <div class="dropdown-divider"></div>
            <button
              class="dropdown-item delete-workspace-item"
              type="button"
              :disabled="workspaces.length <= 1"
              @click="run(() => emit('delete-workspace'))"
            >
              <span class="menu-icon">🗑️</span>
              <span>Delete Active Workspace</span>
            </button>
          </div>
        </div>

        <div class="app-menu">
          <button
            class="menu-btn"
            :class="{ active: openMenu === 'view' }"
            type="button"
            @click.stop="toggleMenu('view')"
          >
            View
          </button>
          <div v-if="openMenu === 'view'" class="dropdown-menu">
            <button
              class="dropdown-item"
              type="button"
              @click="run(toggleFullScreen)"
            >
              <span class="menu-icon">⛶</span>
              <span>Enter Full Screen</span>
              <span class="menu-shortcut">Ctrl/Cmd+Enter</span>
            </button>
            <div class="dropdown-submenu">
              <button
                class="dropdown-submenu-toggle"
                type="button"
                :aria-expanded="isAppearanceOpen"
                @click.stop="toggleAppearance"
              >
                <span class="menu-icon">◐</span>
                <span>Appearance</span>
                <span class="submenu-chevron">{{
                  isAppearanceOpen ? "▾" : "▸"
                }}</span>
              </button>
              <div v-if="isAppearanceOpen" class="dropdown-submenu-options">
                <button
                  class="dropdown-item"
                  type="button"
                  :class="{ selected: themeMode === 'dark' }"
                  @click="handleTheme('dark')"
                >
                  <span class="menu-icon">☾</span>
                  <span>Dark Mode</span>
                </button>
                <button
                  class="dropdown-item"
                  type="button"
                  :class="{ selected: themeMode === 'light' }"
                  @click="handleTheme('light')"
                >
                  <span class="menu-icon">☼</span>
                  <span>White Mode</span>
                </button>
                <button
                  class="dropdown-item"
                  type="button"
                  :class="{ selected: themeMode === 'system' }"
                  @click="handleTheme('system')"
                >
                  <span class="menu-icon">◑</span>
                  <span>Automatic</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </nav>
    </div>

    <!-- Botão de Seleção de Workspace robusto e alinhado à direita -->
    <div
      class="header-right"
      style="
        margin-left: auto;
        display: flex;
        align-items: center;
        padding-right: 12px;
      "
    >
      <div class="app-menu workspace-selector-menu">
        <button
          class="real-action-button"
          :class="{ active: openMenu === 'workspace-selector' }"
          type="button"
          @click.stop="toggleMenu('workspace-selector')"
        >
          <span class="ws-icon">📂</span>
          <span class="ws-name">{{ activeWorkspaceName }}</span>
          <span class="ws-chevron">▾</span>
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
            <span class="menu-icon">{{
              ws.id === activeWorkspaceId ? "✓" : "📂"
            }}</span>
            <span>{{ ws.name }}</span>
          </button>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
@import "./../../styles/components/app-header.css";
</style>
