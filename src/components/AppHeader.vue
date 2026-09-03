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
  (e: "save-to-collection"): void;
  (e: "set-theme", mode: "dark" | "light" | "system"): void;
}>();

const openMenu = ref<string | null>(null);

function toggleMenu(menu: string) {
  openMenu.value = openMenu.value === menu ? null : menu;
}

function closeMenus() {
  openMenu.value = null;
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
            About Carteiro
          </button>
          <div class="dropdown-divider"></div>
          <button
            class="dropdown-item"
            type="button"
            @click="run(() => undefined)"
          >
            Services
          </button>
          <button
            class="dropdown-item"
            type="button"
            @click="run(() => undefined)"
          >
            Hide Carteiro
          </button>
          <button
            class="dropdown-item"
            type="button"
            @click="run(() => undefined)"
          >
            Hide Others
          </button>
          <button
            class="dropdown-item"
            type="button"
            @click="run(() => undefined)"
          >
            Show All
          </button>
          <div class="dropdown-divider"></div>
          <button
            class="dropdown-item"
            type="button"
            @click="run(() => window.close())"
          >
            Quit Carteiro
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
              New Request <span class="menu-shortcut">Cmd/Ctrl+N</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              :disabled="tabCount <= 1"
              @click="run(handleCloseTab)"
            >
              Close Request <span class="menu-shortcut">Cmd/Ctrl+W</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              :disabled="tabCount <= 1"
              @click="run(handleCloseAllTabs)"
            >
              Close All Other Requests
            </button>
            <div class="dropdown-divider"></div>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('open'))"
            >
              Open Request... <span class="menu-shortcut">Cmd/Ctrl+O</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => emit('save'))"
            >
              Save Request <span class="menu-shortcut">Cmd/Ctrl+S</span>
            </button>
            <button
              v-if="canSaveToCollection"
              class="dropdown-item"
              type="button"
              @click="run(() => emit('save-to-collection'))"
            >
              Save to Collection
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
              @click="run(() => document.execCommand('undo'))"
            >
              Undo <span class="menu-shortcut">Cmd/Ctrl+Z</span>
            </button>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => document.execCommand('redo'))"
            >
              Redo <span class="menu-shortcut">Cmd/Ctrl+Shift+Z</span>
            </button>
            <div class="dropdown-divider"></div>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => document.execCommand('cut'))"
            >
              Cut
            </button>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => document.execCommand('copy'))"
            >
              Copy
            </button>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => document.execCommand('paste'))"
            >
              Paste
            </button>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => document.execCommand('selectAll'))"
            >
              Select All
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
              @click="run(() => document.documentElement.requestFullscreen?.())"
            >
              Enter Full Screen
            </button>
            <div class="dropdown-submenu">
              <span class="dropdown-submenu-title">Appearance</span>
              <button
                class="dropdown-item"
                type="button"
                :class="{ selected: themeMode === 'dark' }"
                @click="handleTheme('dark')"
              >
                Dark Mode
              </button>
              <button
                class="dropdown-item"
                type="button"
                :class="{ selected: themeMode === 'light' }"
                @click="handleTheme('light')"
              >
                White Mode
              </button>
              <button
                class="dropdown-item"
                type="button"
                :class="{ selected: themeMode === 'system' }"
                @click="handleTheme('system')"
              >
                Automatic
              </button>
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
              Minimize
            </button>
            <button
              class="dropdown-item"
              type="button"
              @click="run(() => window.close())"
            >
              Close Window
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
