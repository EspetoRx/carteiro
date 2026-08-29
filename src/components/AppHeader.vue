<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";

const props = withDefaults(
  defineProps<{
    tabCount?: number;
  }>(),
  {
    tabCount: 1,
  },
);

const emit = defineEmits<{
  (e: "open"): void;
  (e: "save"): void;
  (e: "new-tab"): void;
  (e: "close-tab"): void;
  (e: "close-all-tabs"): void;
}>();

const isMenuOpen = ref(false);

function toggleMenu() {
  isMenuOpen.value = !isMenuOpen.value;
}

function closeMenu(e: MouseEvent) {
  const target = e.target as HTMLElement;
  if (!target.closest(".menu-dropdown-container")) {
    isMenuOpen.value = false;
  }
}

function handleNewTab() {
  isMenuOpen.value = false;
  emit("new-tab");
}

function handleCloseTab() {
  if (props.tabCount <= 1) return;
  isMenuOpen.value = false;
  emit("close-tab");
}

function handleCloseAllTabs() {
  if (props.tabCount <= 1) return;
  isMenuOpen.value = false;
  emit("close-all-tabs");
}

function handleOpen() {
  isMenuOpen.value = false;
  emit("open");
}

function handleSave() {
  isMenuOpen.value = false;
  emit("save");
}

onMounted(() => {
  window.addEventListener("click", closeMenu);
});

onUnmounted(() => {
  window.removeEventListener("click", closeMenu);
});
</script>

<template>
  <header class="app-header">
    <div class="header-left">
      <span class="app-title">Carteiro ✉️</span>

      <div class="menu-dropdown-container">
        <button
          class="menu-btn"
          @click.stop="toggleMenu"
          :class="{ active: isMenuOpen }"
        >
          File
        </button>

        <div v-if="isMenuOpen" class="dropdown-menu">
          <button class="dropdown-item" @click="handleNewTab">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            New Request
          </button>

          <button
            class="dropdown-item"
            :disabled="tabCount <= 1"
            @click="handleCloseTab"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
            Close Request
          </button>

          <button
            class="dropdown-item"
            :disabled="tabCount <= 1"
            @click="handleCloseAllTabs"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M3 6h18"></path>
              <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
              <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
            </svg>
            Close All Other Requests
          </button>

          <div class="dropdown-divider"></div>

          <button class="dropdown-item" @click="handleOpen">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path
                d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"
              ></path>
            </svg>
            Open Request...
          </button>

          <button class="dropdown-item" @click="handleSave">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path
                d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"
              ></path>
              <polyline points="17 21 17 13 7 13 7 21"></polyline>
              <polyline points="7 3 7 8 15 8"></polyline>
            </svg>
            Save Request
          </button>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  padding: 8px 16px;
  background: var(--bg-card);
  border-bottom: 1px solid var(--border-color);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.app-title {
  font-weight: 600;
  font-size: 14px;
  color: var(--text-main);
}

.menu-dropdown-container {
  position: relative;
}

.menu-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 13px;
  padding: 4px 8px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
}

.menu-btn:hover,
.menu-btn.active {
  color: var(--text-main);
  background: rgba(255, 255, 255, 0.08);
}

.dropdown-menu {
  position: absolute;
  top: 100%;
  left: 0;
  margin-top: 4px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: 6px;
  padding: 4px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  z-index: 100;
  min-width: 160px;
}

.dropdown-item {
  background: transparent;
  border: none;
  color: var(--text-main);
  font-size: 13px;
  padding: 6px 10px;
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  text-align: left;
  width: 100%;
}

.dropdown-item:not(:disabled):hover {
  background: #0e639c;
}

.dropdown-item:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.dropdown-divider {
  height: 1px;
  background-color: var(--border-color);
  margin: 4px 0;
}
</style>
