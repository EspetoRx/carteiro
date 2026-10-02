<!-- src/components/AppHeader.vue -->
<script setup lang="ts">
import { onMounted, onUnmounted, ref, computed } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { HistoryItem } from "../../types/sidebar";

const props = withDefaults(
  defineProps<{
    tabCount?: number;
    canSaveToCollection?: boolean;
    themeMode?: "dark" | "light" | "system";
    workspaces?: Array<{ id: string; name: string }>;
    activeWorkspaceId?: string;
    environments?: Array<{ id: string; name: string }>;
    activeEnvId?: string;
    flows?: Array<{ id: string; name: string }>;
    history?: HistoryItem[];
  }>(),
  {
    tabCount: 1,
    canSaveToCollection: false,
    themeMode: "system",
    workspaces: () => [],
    activeWorkspaceId: "",
    environments: () => [],
    activeEnvId: "",
    flows: () => [],
    history: () => [],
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

function toggleEnvSubmenu(name: string) {
  openEnvSubmenu.value = openEnvSubmenu.value === name ? null : name;
}

const activeWorkspaceName = computed(() => {
  const current = props.workspaces.find(
    (w) => w.id === props.activeWorkspaceId,
  );
  return current ? current.name : "Select Workspace";
});

const activeEnvName = computed(() => {
  const current = props.environments.find((e) => e.id === props.activeEnvId);
  return current ? current.name : "No Environment";
});

const hasActiveEnv = computed(() =>
  props.environments.some((e) => e.id === props.activeEnvId),
);

function toggleMenu(menu: string) {
  const nextMenu = openMenu.value === menu ? null : menu;
  openMenu.value = nextMenu;
  if (nextMenu !== "view") isAppearanceOpen.value = false;
  openEnvSubmenu.value = null;
}

function closeMenus() {
  openMenu.value = null;
  isAppearanceOpen.value = false;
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
            :class="{ active: openMenu === 'environments' }"
            type="button"
            @click.stop="toggleMenu('environments')"
          >
            Environments
          </button>
          <div v-if="openMenu === 'environments'" class="dropdown-menu">
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('create-env'))"
            >
              <span class="menu-icon">＋</span>
              <span>New Environment...</span>
              <span class="menu-shortcut">Cmd/Ctrl+Alt+N</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              :disabled="environments.length === 0"
              @click="run(() => emit('add-variable'))"
            >
              <span class="menu-icon">{ }</span>
              <span>Add Variable...</span>
              <span class="menu-shortcut">Cmd/Ctrl+Alt+V</span>
            </button>
            <div class="dropdown-divider"></div>
            <button
              class="dropdown-item"
              type="button"
              :disabled="environments.length === 0"
              @click="run(() => emit('next-env'))"
            >
              <span class="menu-icon">↓</span>
              <span>Next Environment</span>
              <span class="menu-shortcut">Cmd/Ctrl+Alt+]</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              :disabled="environments.length === 0"
              @click="run(() => emit('previous-env'))"
            >
              <span class="menu-icon">↑</span>
              <span>Previous Environment</span>
              <span class="menu-shortcut">Cmd/Ctrl+Alt+[</span>
            </button>
            <div class="dropdown-divider"></div>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('import-env'))"
            >
              <span class="menu-icon">📥</span>
              <span>Import Environment...</span>
              <span class="menu-shortcut">Cmd/Ctrl+Alt+I</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              :disabled="!hasActiveEnv"
              @click="run(() => emit('export-active-env'))"
            >
              <span class="menu-icon">📤</span>
              <span>Export Active Environment</span>
              <span class="menu-shortcut">Cmd/Ctrl+Alt+E</span>
            </button>
            <div class="dropdown-submenu">
              <button
                class="dropdown-submenu-toggle"
                type="button"
                :disabled="environments.length === 0"
                :aria-expanded="openEnvSubmenu === 'export'"
                @click.stop="toggleEnvSubmenu('export')"
              >
                <span class="menu-icon">📤</span>
                <span>Export Environment</span>
                <span class="submenu-chevron">{{
                  openEnvSubmenu === "export" ? "▾" : "▸"
                }}</span>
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
                  <span>{{ env.name }}</span>
                </button>
              </div>
            </div>
            <div class="dropdown-divider"></div>
            <button
              class="dropdown-item delete-workspace-item"
              type="button"
              :disabled="!hasActiveEnv"
              @click="run(() => emit('delete-active-env'))"
            >
              <span class="menu-icon">🗑️</span>
              <span>Delete Active Environment</span>
              <span class="menu-shortcut">Cmd/Ctrl+Alt+⌫</span>
            </button>
            <div class="dropdown-submenu">
              <button
                class="dropdown-submenu-toggle delete-workspace-item"
                type="button"
                :disabled="environments.length === 0"
                :aria-expanded="openEnvSubmenu === 'delete'"
                @click.stop="toggleEnvSubmenu('delete')"
              >
                <span class="menu-icon">🗑️</span>
                <span>Delete Environment</span>
                <span class="submenu-chevron">{{
                  openEnvSubmenu === "delete" ? "▾" : "▸"
                }}</span>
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
                  <span>{{ env.name }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div class="app-menu">
          <button
            class="menu-btn"
            :class="{ active: openMenu === 'flows' }"
            type="button"
            @click.stop="toggleMenu('flows')"
          >
            Flows
          </button>
          <div v-if="openMenu === 'flows'" class="dropdown-menu">
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('create-flow'))"
            >
              <span class="menu-icon">＋</span>
              <span>New Flow</span>
              <span class="menu-shortcut">Cmd/Ctrl+Alt+F</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('import-flow'))"
            >
              <span class="menu-icon">📥</span>
              <span>Import Flow...</span>
              <span class="menu-shortcut">Cmd/Ctrl+Alt+Shift+I</span>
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
                <span class="menu-icon">📤</span>
                <span>Export Flow</span>
                <span class="submenu-chevron">{{
                  openEnvSubmenu === "flow-export" ? "▾" : "▸"
                }}</span>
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
                  <span>{{ flow.name }}</span>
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
                <span class="menu-icon">🗑️</span>
                <span>Delete Flow</span>
                <span class="submenu-chevron">{{
                  openEnvSubmenu === "flow-delete" ? "▾" : "▸"
                }}</span>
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
                  <span>{{ flow.name }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div class="app-menu">
          <button
            class="menu-btn"
            :class="{ active: openMenu === 'history' }"
            type="button"
            @click.stop="toggleMenu('history')"
          >
            History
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
              <span class="menu-icon">🗑️</span>
              <span>Clear History</span>
              <span class="menu-shortcut">Cmd/Ctrl+Alt+Shift+H</span>
            </button>
            <div class="dropdown-divider"></div>
            <div
              v-if="history.length === 0"
              class="dropdown-item"
              aria-disabled="true"
            >
              <span>No recent history.</span>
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
                <span class="menu-icon">{{ item.method }}</span>
                <span
                  style="
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                  "
                  >{{ item.title || item.url || "Untitled request" }}</span
                >
              </button>
              <button
                class="dropdown-item delete-workspace-item"
                type="button"
                style="width: auto; flex-shrink: 0"
                title="Remove from history"
                @click.stop="emit('delete-history', item.id)"
              >
                ✕
              </button>
            </div>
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
      <div class="app-menu workspace-selector-menu" style="margin-right: 8px">
        <button
          class="real-action-button"
          :class="{ active: openMenu === 'env-selector' }"
          type="button"
          @click.stop="toggleMenu('env-selector')"
        >
          <span class="ws-icon">🌐</span>
          <span class="ws-name">{{ activeEnvName }}</span>
          <span class="ws-chevron">▾</span>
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
            <span class="menu-icon">{{ hasActiveEnv ? "🌐" : "✓" }}</span>
            <span>No Environment</span>
          </button>
          <button
            v-for="env in environments"
            :key="env.id"
            class="dropdown-item"
            type="button"
            :class="{ selected: env.id === activeEnvId }"
            @click="run(() => emit('select-env', env.id))"
          >
            <span class="menu-icon">{{
              env.id === activeEnvId ? "✓" : "🌐"
            }}</span>
            <span>{{ env.name }}</span>
          </button>
        </div>
      </div>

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
