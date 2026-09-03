<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";

const props = withDefaults(
  defineProps<{
    tabCount?: number;
    canSaveToCollection?: boolean;
    themeMode?: "dark" | "light" | "system";
  }>(),
  {
    tabCount: 1,
    canSaveToCollection: false,
    themeMode: "system",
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
  (e: "set-theme", mode: "dark" | "light" | "system"): void;
}>();

const openMenu = ref<string | null>(null);
const isAppearanceOpen = ref(false);

function toggleMenu(menu: string) {
  openMenu.value = openMenu.value === menu ? null : menu;
  if (menu !== "view") isAppearanceOpen.value = false;
}

function closeMenus() {
  openMenu.value = null;
  isAppearanceOpen.value = false;
}

function toggleAppearance() {
  isAppearanceOpen.value = !isAppearanceOpen.value;
}

function run(action: () => void) {
  action();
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

function executeEditCommand(command: string) {
  document.execCommand(command);
}

function enterFullScreen() {
  document.documentElement.requestFullscreen?.();
}

function closeWindow() {
  window.close();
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
          <img class="app-logo" src="../assets/carteiro.png" alt="Carteiro" />
          <span class="app-title">Carteiro</span>
        </button>

        <div v-if="openMenu === 'app'" class="dropdown-menu">
          <button
            class="dropdown-item"
            type="button"
            @click="run(() => undefined)"
          >
            <span class="menu-icon">ⓘ</span>
            <span>About Carteiro</span>
          </button>
          <div class="dropdown-divider"></div>
          <button
            class="dropdown-item"
            type="button"
            @click="run(() => undefined)"
          >
            <span class="menu-icon">⚙</span>
            <span>Services</span>
          </button>
          <button
            class="dropdown-item"
            type="button"
            @click="run(() => undefined)"
          >
            <span class="menu-icon">◉</span>
            <span>Hide Carteiro</span>
            <span class="menu-shortcut">Cmd/Ctrl+H</span>
          </button>
          <button
            class="dropdown-item"
            type="button"
            @click="run(() => undefined)"
          >
            <span class="menu-icon">◎</span>
            <span>Hide Others</span>
            <span class="menu-shortcut">Cmd/Ctrl+Alt+H</span>
          </button>
          <button
            class="dropdown-item"
            type="button"
            @click="run(() => undefined)"
          >
            <span class="menu-icon">◉</span>
            <span>Show All</span>
          </button>
          <div class="dropdown-divider"></div>
          <button class="dropdown-item" type="button" @click="run(closeWindow)">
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

        <div class="app-menu">
          <button
            class="menu-btn"
            :class="{ active: openMenu === 'edit' }"
            type="button"
            @click.stop="toggleMenu('edit')"
          >
            Edit
          </button>
          <div v-if="openMenu === 'edit'" class="dropdown-menu">
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => executeEditCommand('undo'))"
            >
              <span class="menu-icon">↶</span>
              <span>Undo</span>
              <span class="menu-shortcut">Cmd/Ctrl+Z</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => executeEditCommand('redo'))"
            >
              <span class="menu-icon">↷</span>
              <span>Redo</span>
              <span class="menu-shortcut">Cmd/Ctrl+Shift+Z</span>
            </button>
            <div class="dropdown-divider"></div>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => executeEditCommand('cut'))"
            >
              <span class="menu-icon">✂</span>
              <span>Cut</span>
              <span class="menu-shortcut">Cmd/Ctrl+X</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => executeEditCommand('copy'))"
            >
              <span class="menu-icon">▣</span>
              <span>Copy</span>
              <span class="menu-shortcut">Cmd/Ctrl+C</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => executeEditCommand('paste'))"
            >
              <span class="menu-icon">▧</span>
              <span>Paste</span>
              <span class="menu-shortcut">Cmd/Ctrl+V</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => executeEditCommand('selectAll'))"
            >
              <span class="menu-icon">☷</span>
              <span>Select All</span>
              <span class="menu-shortcut">Cmd/Ctrl+A</span>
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
              @click="run(enterFullScreen)"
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

        <div class="app-menu">
          <button
            class="menu-btn"
            :class="{ active: openMenu === 'window' }"
            type="button"
            @click.stop="toggleMenu('window')"
          >
            Window
          </button>
          <div v-if="openMenu === 'window'" class="dropdown-menu">
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => undefined)"
            >
              <span class="menu-icon">−</span>
              <span>Minimize</span>
              <span class="menu-shortcut">Cmd/Ctrl+M</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              @click="run(closeWindow)"
            >
              <span class="menu-icon">×</span>
              <span>Close Window</span>
              <span class="menu-shortcut">Cmd/Ctrl+W</span>
            </button>
          </div>
        </div>
      </nav>
    </div>
  </header>
</template>

<style scoped>
@import "./../styles/components/app-header.css";
</style>
