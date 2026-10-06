<script setup lang="ts">
/* src/components/TabBar.vue */
import {
  ref,
  nextTick,
  onMounted,
  onBeforeUnmount,
  computed,
  watch,
} from "vue";
import type { Tab } from "../../types/tab";
import { getCollectionColor } from "../../utils/collectionColors";
import { VueDraggableNext as Draggable } from "vue-draggable-next";
import { useI18n } from "../../i18n";

const { t } = useI18n();

const props = defineProps<{
  tabs: Tab[];
  activeTabId: string;
  getTabLabel: (tab: Tab) => string;
  isSidebarOpen: boolean;
}>();

const emit = defineEmits<{
  (e: "select", id: string): void;
  (e: "close", id: string, event: Event): void;
  (e: "close-other-tabs", id: string): void;
  (e: "close-tabs-left", id: string): void;
  (e: "close-tabs-right", id: string): void;
  (e: "close-all-tabs"): void;
  (
    e: "move-tab",
    id: string,
    targetId: string,
    position: "before" | "after",
  ): void;
  (e: "reorder-tabs", ids: string[]): void;
  (e: "save-tab", id: string): void;
  (e: "save-to-collection", id: string): void;
  (e: "duplicate-tab", id: string): void;
  (e: "add"): void;
  (e: "toggle-sidebar"): void;
  (e: "rename", payload: { id: string; name: string }): void;
}>();

const scrollContainer = ref<HTMLDivElement | null>(null);
const canScrollLeft = ref(false);
const canScrollRight = ref(false);
const scrollStep = 220;
const contextMenu = ref<{ tabId: string | null; x: number; y: number }>({
  tabId: null,
  x: 0,
  y: 0,
});
const showMoveTabMenu = ref(false);
const showBeforeMenu = ref(false);
const showAfterMenu = ref(false);

const activeTab = computed(() => {
  return (
    props.tabs.find((tab) => tab.id === props.activeTabId) || props.tabs[0]
  );
});

const currentContextTab = computed(() => {
  return props.tabs.find((tab) => tab.id === contextMenu.value.tabId) || null;
});

const otherTabs = computed(() => {
  if (!contextMenu.value.tabId) return [];
  return props.tabs.filter((tab) => tab.id !== contextMenu.value.tabId);
});

const hasTabsToLeft = computed(() => {
  if (!currentContextTab.value) return false;
  const index = props.tabs.findIndex(
    (tab) => tab.id === currentContextTab.value?.id,
  );
  return index > 0;
});

const hasTabsToRight = computed(() => {
  if (!currentContextTab.value) return false;
  const index = props.tabs.findIndex(
    (tab) => tab.id === currentContextTab.value?.id,
  );
  return index >= 0 && index < props.tabs.length - 1;
});

const hasCloseableTabs = computed(() => props.tabs.length > 1);

const requestProgress = computed(() => {
  if (!activeTab.value) return 0;
  return activeTab.value.progress || 0;
});

const requestProgressState = computed(() => {
  if (!activeTab.value) return "idle";
  return activeTab.value.progressState || "idle";
});

const editingTabId = ref<string | null>(null);
const editingTitle = ref<string>("");
const titleInputRef = ref<HTMLInputElement | null>(null);
const draggableTabs = ref<Tab[]>([...props.tabs]);
const isDragging = ref(false);

watch(
  () => props.tabs.map((tab) => tab.id).join("\u0000"),
  () => {
    draggableTabs.value = [...props.tabs];
  },
);

function handleDragStart() {
  isDragging.value = true;
  document.body.classList.add("tabs-dragging");
}

function handleDragEnd() {
  isDragging.value = false;
  document.body.classList.remove("tabs-dragging");
  emit(
    "reorder-tabs",
    draggableTabs.value.map((tab) => tab.id),
  );
}

function updateScrollButtons() {
  const container = scrollContainer.value;
  if (!container) {
    canScrollLeft.value = false;
    canScrollRight.value = false;
    return;
  }

  const maxScroll = container.scrollWidth - container.clientWidth;
  canScrollLeft.value = container.scrollLeft > 2;
  canScrollRight.value = maxScroll > 2 && container.scrollLeft < maxScroll - 2;
}

function scrollTabs(direction: "left" | "right") {
  const container = scrollContainer.value;
  if (!container) return;

  const delta = direction === "left" ? -scrollStep : scrollStep;
  container.scrollBy({ left: delta, behavior: "smooth" });
  requestAnimationFrame(updateScrollButtons);
}

function handleWheel(e: WheelEvent) {
  if (scrollContainer.value) {
    scrollContainer.value.scrollLeft += e.deltaY;
    updateScrollButtons();
  }
}

function openContextMenu(tab: Tab, event: MouseEvent) {
  event.preventDefault();
  event.stopPropagation();

  emit("select", tab.id);
  contextMenu.value = {
    tabId: tab.id,
    x: event.clientX,
    y: event.clientY,
  };
  showMoveTabMenu.value = false;
  showBeforeMenu.value = false;
  showAfterMenu.value = false;
}

function closeContextMenu() {
  contextMenu.value.tabId = null;
  showMoveTabMenu.value = false;
  showBeforeMenu.value = false;
  showAfterMenu.value = false;
}

function toggleMoveTabMenu() {
  if (!contextMenu.value.tabId) return;
  showMoveTabMenu.value = !showMoveTabMenu.value;
  if (!showMoveTabMenu.value) {
    showBeforeMenu.value = false;
    showAfterMenu.value = false;
  }
}

function toggleBeforeMenu() {
  showBeforeMenu.value = !showBeforeMenu.value;
  if (showBeforeMenu.value) showAfterMenu.value = false;
}

function toggleAfterMenu() {
  showAfterMenu.value = !showAfterMenu.value;
  if (showAfterMenu.value) showBeforeMenu.value = false;
}

function handleSaveTab() {
  if (!contextMenu.value.tabId) return;
  emit("save-tab", contextMenu.value.tabId);
  closeContextMenu();
}

function handleSaveToCollection() {
  if (!contextMenu.value.tabId) return;
  emit("save-to-collection", contextMenu.value.tabId);
  closeContextMenu();
}

function handleDuplicateTab() {
  if (!contextMenu.value.tabId) return;
  emit("duplicate-tab", contextMenu.value.tabId);
  closeContextMenu();
}

function handleRenameTab() {
  const tab = currentContextTab.value;
  if (!tab) return;
  closeContextMenu();
  startEditing(tab);
}

function handleCloseOtherTabs() {
  if (!contextMenu.value.tabId) return;
  emit("close-other-tabs", contextMenu.value.tabId);
  closeContextMenu();
}

function handleCloseTabsLeft() {
  if (!contextMenu.value.tabId) return;
  emit("close-tabs-left", contextMenu.value.tabId);
  closeContextMenu();
}

function handleCloseTabsRight() {
  if (!contextMenu.value.tabId) return;
  emit("close-tabs-right", contextMenu.value.tabId);
  closeContextMenu();
}

function handleCloseTab() {
  if (!contextMenu.value.tabId) return;
  emit("close", contextMenu.value.tabId, new Event("context-menu-close"));
  closeContextMenu();
}

function handleCloseAllTabs() {
  emit("close-all-tabs");
  closeContextMenu();
}

function handleMoveTab(targetId: string, position: "before" | "after") {
  if (!contextMenu.value.tabId) return;
  emit("move-tab", contextMenu.value.tabId, targetId, position);
  closeContextMenu();
}

function handleTabClick(tab: Tab, event: MouseEvent) {
  if (event.button !== 0) return;
  emit("select", tab.id);
}

function handleContextMenu(tab: Tab, event: MouseEvent) {
  openContextMenu(tab, event);
}

function startEditing(tab: Tab) {
  editingTabId.value = tab.id;
  editingTitle.value = props.getTabLabel(tab);
  nextTick(() => {
    titleInputRef.value?.focus();
    titleInputRef.value?.select();
  });
}

function saveTitle(id: string) {
  if (!editingTabId.value) return;
  const trimmed = editingTitle.value.trim();
  if (trimmed) {
    emit("rename", { id, name: trimmed });
  }
  editingTabId.value = null;
}

function cancelEditing() {
  editingTabId.value = null;
}

onMounted(() => {
  document.addEventListener("click", closeContextMenu);
  document.addEventListener("contextmenu", closeContextMenu, true);
  window.addEventListener("resize", updateScrollButtons);
  updateScrollButtons();
});

onBeforeUnmount(() => {
  document.removeEventListener("click", closeContextMenu);
  document.removeEventListener("contextmenu", closeContextMenu, true);
  window.removeEventListener("resize", updateScrollButtons);
  document.body.classList.remove("tabs-dragging");
});

watch(
  () => props.tabs.length,
  () => {
    nextTick(updateScrollButtons);
  },
);

watch(
  () => props.activeTabId,
  () => {
    nextTick(() => {
      const container = scrollContainer.value;
      if (!container) return;

      const activeTabElement = container.querySelector(
        `[data-tab-id="${props.activeTabId}"]`,
      ) as HTMLElement | null;

      if (activeTabElement) {
        const left = activeTabElement.offsetLeft;
        const width = activeTabElement.offsetWidth;
        const containerWidth = container.clientWidth;

        if (left < container.scrollLeft) {
          container.scrollTo({ left: left - 12, behavior: "smooth" });
        } else if (left + width > container.scrollLeft + containerWidth) {
          container.scrollTo({
            left: left + width - containerWidth + 12,
            behavior: "smooth",
          });
        }
      }

      updateScrollButtons();
    });
  },
);
</script>

<template>
  <div class="tabs-shell" :class="{ 'tabs-shell--dragging': isDragging }">
    <div class="tabs-bar">
      <button
        v-if="canScrollLeft"
        class="tabs-scroll-btn tabs-scroll-btn--left"
        type="button"
        aria-label="Scroll tabs left"
        @click="scrollTabs('left')"
      >
        ‹
      </button>

      <div
        ref="scrollContainer"
        class="tabs-scroll-area"
        @scroll="updateScrollButtons"
        @wheel.prevent="handleWheel"
      >
        <Draggable
          v-model="draggableTabs"
          class="tabs-list"
          item-key="id"
          :animation="150"
          ghost-class="tab-item--ghost"
          chosen-class="tab-item--chosen"
          drag-class="tab-item--dragging"
          :fallback-on-body="true"
          :force-fallback="true"
          :fallback-tolerance="3"
          @start="handleDragStart"
          @end="handleDragEnd"
        >
          <div
            v-for="tab in draggableTabs"
            :key="tab.id"
            :data-tab-id="tab.id"
            class="tab-item"
            :class="{ active: tab.id === activeTabId }"
            @click="handleTabClick(tab, $event)"
            @contextmenu.prevent="handleContextMenu(tab, $event)"
          >
            <span
              class="tab-color-indicator"
              :style="{
                backgroundColor: tab.tabColor || getCollectionColor(tab.id),
                boxShadow: `0 0 6px ${tab.tabColor || getCollectionColor(tab.id)}`,
              }"
              aria-hidden="true"
            ></span>

            <span
              v-if="tab.savedRequestId"
              class="collection-indicator"
              :style="{
                backgroundColor: getCollectionColor(tab.savedRequestId),
                boxShadow: `0 0 6px ${getCollectionColor(tab.savedRequestId)}`,
              }"
              title="Vinculado à Collection"
            ></span>

            <span
              v-if="tab.environmentId"
              class="tab-method-badge environment"
            >
              VARS
            </span>
            <span
              v-else-if="!tab.flowId"
              class="tab-method-badge"
              :class="tab.method.toLowerCase()"
            >
              {{ tab.method }}
            </span>
            <span
              v-else
              class="tab-method-badge flow"
              :style="{
                backgroundColor: getCollectionColor(tab.flowId),
                boxShadow: `0 0 6px ${getCollectionColor(tab.flowId)}`,
              }"
            >
              FLOW
            </span>

            <input
              v-if="editingTabId === tab.id"
              ref="titleInputRef"
              v-model="editingTitle"
              class="tab-title-input"
              @keyup.enter="saveTitle(tab.id)"
              @keyup.esc="cancelEditing"
              @blur="saveTitle(tab.id)"
              @click.stop
            />

            <span
              v-else
              class="tab-title"
              :title="getTabLabel(tab)"
              @dblclick.stop="startEditing(tab)"
            >
              {{ getTabLabel(tab) }}
            </span>

            <button
              class="tab-close-btn"
              draggable="false"
              @click.stop="emit('close', tab.id, $event)"
              title="Close tab"
            >
              ✕
            </button>
          </div>
        </Draggable>

        <button class="add-tab-btn" @click="emit('add')" title="New tab">
          +
        </button>
      </div>

      <button
        v-if="canScrollRight"
        class="tabs-scroll-btn tabs-scroll-btn--right"
        type="button"
        aria-label="Scroll tabs right"
        @click="scrollTabs('right')"
      >
        ›
      </button>

      <div
        v-if="contextMenu.tabId"
        class="tab-context-menu"
        :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
        @click.stop
        @contextmenu.prevent="closeContextMenu"
      >
        <button class="context-menu-item" @click="handleRenameTab">
          <svg class="context-menu-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="m4 16.5-.75 3.25L6.5 19 17.75 7.75a1.77 1.77 0 0 0 0-2.5l-1-1a1.77 1.77 0 0 0-2.5 0L3 14.5v2Zm10.75-11 2.75 2.75M13 19h7"
              fill="none"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
          <span>Rename tab</span>
        </button>

        <button
          v-if="!currentContextTab?.environmentId"
          class="context-menu-item"
          @click="handleSaveTab"
        >
          <svg class="context-menu-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M15 3h3.5A1.5 1.5 0 0 1 20 4.5v15A1.5 1.5 0 0 1 18.5 21h-13A1.5 1.5 0 0 1 4 19.5v-15A1.5 1.5 0 0 1 5.5 3H9v6h6V3Zm-1 0v6H10V3h4ZM8 13h8v7H8v-7Zm1 1.5v4h6v-4H9Z"
              fill="none"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
          <span>Save JSON</span>
        </button>

        <button
          v-if="
            currentContextTab &&
            !currentContextTab.environmentId &&
            !currentContextTab.savedRequestId
          "
          class="context-menu-item"
          @click="handleSaveToCollection"
        >
          <svg class="context-menu-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M16 3.5v6.75A1.75 1.75 0 0 1 14.25 12H8.75A1.75 1.75 0 0 1 7 10.25V3.5h9Zm-8.5 0h.5v7.75A3.25 3.25 0 0 0 10.25 14h3.5A3.25 3.25 0 0 0 17 10.75V3.5h.5A1.5 1.5 0 0 1 19 5v15A1.5 1.5 0 0 1 17.5 21h-11A1.5 1.5 0 0 1 5 19.5v-15A1.5 1.5 0 0 1 6.5 3.5Z"
              fill="currentColor"
            />
          </svg>
          <span>Save to Collection</span>
        </button>

        <button
          v-if="!currentContextTab?.environmentId"
          class="context-menu-item"
          @click="handleDuplicateTab"
        >
          <svg class="context-menu-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M7 7.5A2.5 2.5 0 0 1 9.5 5h7A2.5 2.5 0 0 1 19 7.5v7A2.5 2.5 0 0 1 16.5 17h-7A2.5 2.5 0 0 1 7 14.5v-7Zm2 0v7h7v-7h-7Zm-3 8.5A2.5 2.5 0 0 1 4 13.5v-7A2.5 2.5 0 0 1 6.5 4h7A2.5 2.5 0 0 1 16 6.5H9.5A3.5 3.5 0 0 0 6 10v6.5A2.5 2.5 0 0 1 3.5 19H2v-3h1v.5Z"
              fill="currentColor"
            />
          </svg>
          <span>Duplicate tab</span>
        </button>

        <button
          v-if="hasCloseableTabs && props.tabs.length > 1"
          class="context-menu-item"
          @click="handleCloseOtherTabs"
        >
          <svg class="context-menu-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M5 7.5A2.5 2.5 0 0 1 7.5 5h9A2.5 2.5 0 0 1 19 7.5v9A2.5 2.5 0 0 1 16.5 19h-9A2.5 2.5 0 0 1 5 16.5v-9Zm2.5-.5a.5.5 0 0 0-.5.5v9c0 .28.22.5.5.5h9a.5.5 0 0 0 .5-.5v-9a.5.5 0 0 0-.5-.5h-9Zm1.5 6.5h6v-1.5h-6v1.5Z"
              fill="currentColor"
            />
          </svg>
          <span>Close other tabs</span>
        </button>

        <button
          v-if="hasCloseableTabs && hasTabsToLeft"
          class="context-menu-item"
          @click="handleCloseTabsLeft"
        >
          <svg class="context-menu-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M14.5 7.5 9.5 12l5 4.5-1.05 1.05L7.4 12l6.05-6.55L14.5 7.5Zm-4 0L5.5 12l5 4.5-1.05 1.05L3.4 12l6.05-6.55L10.5 7.5Z"
              fill="currentColor"
            />
          </svg>
          <span>Close tabs to left</span>
        </button>

        <button
          v-if="hasCloseableTabs && hasTabsToRight"
          class="context-menu-item"
          @click="handleCloseTabsRight"
        >
          <svg class="context-menu-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M9.5 7.5 14.5 12l-5 4.5 1.05 1.05L16.6 12l-6.05-6.55L9.5 7.5Zm4 0L18.5 12l-5 4.5 1.05 1.05L20.6 12l-6.05-6.55L13.5 7.5Z"
              fill="currentColor"
            />
          </svg>
          <span>Close tabs to right</span>
        </button>

        <div v-if="otherTabs.length > 0" class="context-menu-subsection">
          <button class="context-menu-item" @click="toggleMoveTabMenu">
            <svg
              class="context-menu-icon"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                d="M8 7h8M8 12h8M8 17h5M4 7h.01M4 12h.01M4 17h.01"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
              />
            </svg>
            <span>Move tab</span>
          </button>

          <div v-if="showMoveTabMenu" class="context-menu-submenu">
            <div class="context-menu-subsection">
              <button
                class="context-menu-item submenu-item"
                @click.stop="toggleBeforeMenu"
              >
                <span class="context-menu-label">
                  <span class="context-menu-icon">⤴️</span>
                  <span>Before</span>
                </span>
              </button>

              <div
                v-if="showBeforeMenu"
                class="context-menu-submenu context-menu-submenu--nested"
              >
                <button
                  v-for="tab in otherTabs"
                  :key="tab.id"
                  class="context-menu-item submenu-item"
                  @click="handleMoveTab(tab.id, 'before')"
                >
                  <span class="context-menu-label">
                    <span
                      v-if="tab.savedRequestId"
                      class="collection-indicator submenu-dot"
                      :style="{
                        backgroundColor: getCollectionColor(tab.savedRequestId),
                        boxShadow: `0 0 6px ${getCollectionColor(tab.savedRequestId)}`,
                      }"
                      aria-hidden="true"
                    ></span>
                    <span
                      v-if="tab.environmentId"
                      class="tab-method-badge environment small"
                      >VARS</span
                    >
                    <span
                      v-else
                      class="tab-method-badge small"
                      :class="tab.method.toLowerCase()"
                    >
                      {{ tab.method }}
                    </span>
                    <span>{{ getTabLabel(tab) }}</span>
                  </span>
                </button>
              </div>
            </div>

            <div class="context-menu-subsection">
              <button
                class="context-menu-item submenu-item"
                @click.stop="toggleAfterMenu"
              >
                <span class="context-menu-label">
                  <span class="context-menu-icon">⤵️</span>
                  <span>After</span>
                </span>
              </button>

              <div
                v-if="showAfterMenu"
                class="context-menu-submenu context-menu-submenu--nested"
              >
                <button
                  v-for="tab in otherTabs"
                  :key="tab.id"
                  class="context-menu-item submenu-item"
                  @click="handleMoveTab(tab.id, 'after')"
                >
                  <span class="context-menu-label">
                    <span
                      v-if="tab.savedRequestId"
                      class="collection-indicator submenu-dot"
                      :style="{
                        backgroundColor: getCollectionColor(tab.savedRequestId),
                        boxShadow: `0 0 6px ${getCollectionColor(tab.savedRequestId)}`,
                      }"
                      aria-hidden="true"
                    ></span>
                    <span
                      v-if="tab.environmentId"
                      class="tab-method-badge environment small"
                      >VARS</span
                    >
                    <span
                      v-else
                      class="tab-method-badge small"
                      :class="tab.method.toLowerCase()"
                    >
                      {{ tab.method }}
                    </span>
                    <span>{{ getTabLabel(tab) }}</span>
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <button
          v-if="hasCloseableTabs"
          class="context-menu-item"
          @click="handleCloseTab"
        >
          <svg class="context-menu-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M18.3 5.71 13.41 10.6l4.89 4.89a1 1 0 1 1-1.41 1.41L12 12l-4.89 4.89a1 1 0 1 1-1.41-1.41L10.59 10.6 5.7 5.71A1 1 0 0 1 7.11 4.3L12 9.19l4.89-4.89a1 1 0 0 1 1.41 1.41Z"
              fill="currentColor"
            />
          </svg>
          <span>Close tab</span>
        </button>

        <button
          v-if="props.tabs.length"
          class="context-menu-item"
          @click="handleCloseAllTabs"
        >
          <svg class="context-menu-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M4 5h16v2H4zm2 4h12v10H6zm3 2v6h2v-6zm4 0v6h2v-6z"
              fill="currentColor"
            />
          </svg>
          <span>{{ t("tabs.closeAll") }}</span>
        </button>
      </div>

      <div v-if="activeTab && !activeTab.environmentId" class="tabs-right-actions">
        <button
          v-if="!activeTab?.environmentId"
          class="code-export-btn"
          :class="{ active: isSidebarOpen }"
          @click="emit('toggle-sidebar')"
          title="Export Code / cURL"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <polyline points="16 18 22 12 16 6"></polyline>
            <polyline points="8 6 2 12 8 18"></polyline>
          </svg>
          <span>&lt;/&gt; Code</span>
        </button>
      </div>
    </div>

    <div
      class="tabs-progress"
      :class="requestProgressState"
      :style="{
        visibility:
          requestProgress > 0 || requestProgressState !== 'idle'
            ? 'visible'
            : 'hidden',
      }"
    >
      <div
        class="tabs-progress__bar"
        :style="{ width: `${requestProgress}%` }"
      ></div>
    </div>
  </div>
</template>

<style scoped>
@import "./../../styles/tabbar/tab-bar.css";
</style>
