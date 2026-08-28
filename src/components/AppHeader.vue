<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";

const emit = defineEmits<{
  (e: "open"): void;
  (e: "save"): void;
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
  min-width: 150px;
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

.dropdown-item:hover {
  background: #0e639c;
}
</style>
