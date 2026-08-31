<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";

const props = withDefaults(
  defineProps<{
    tabCount?: number;
    canSaveToCollection?: boolean;
  }>(),
  {
    tabCount: 1,
    canSaveToCollection: false,
  },
);

const emit = defineEmits<{
  (e: "open"): void;
  (e: "save"): void;
  (e: "save-to-collection"): void;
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

function handleSaveToCollection() {
  isMenuOpen.value = false;
  emit("save-to-collection");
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
      <div class="title-with-logo">
        <img class="app-logo" src="../assets/carteiro.png" alt="Carteiro" />
        <span class="app-title">Carteiro</span>
      </div>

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

          <button
            v-if="canSaveToCollection"
            class="dropdown-item"
            @click="handleSaveToCollection"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path
                d="M16 3.5v6.75A1.75 1.75 0 0 1 14.25 12H8.75A1.75 1.75 0 0 1 7 10.25V3.5h9Zm-8.5 0h.5v7.75A3.25 3.25 0 0 0 10.25 14h3.5A3.25 3.25 0 0 0 17 10.75V3.5h.5A1.5 1.5 0 0 1 19 5v15A1.5 1.5 0 0 1 17.5 21h-11A1.5 1.5 0 0 1 5 19.5v-15A1.5 1.5 0 0 1 6.5 3.5Z"
              />
            </svg>
            Save to Collection
          </button>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
@import "./../styles/components/app-header.css";
</style>
