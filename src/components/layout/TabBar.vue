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
import {
  PhArrowBendDownRight,
  PhArrowBendUpLeft,
  PhCaretDoubleLeft,
  PhCaretDoubleRight,
  PhCaretLeft,
  PhCaretRight,
  PhCode,
  PhCopy,
  PhFloppyDisk,
  PhListBullets,
  PhPencilSimple,
  PhPlus,
  PhSquare,
  PhTrashSimple,
  PhX,
  PhBookmarkSimple,
} from "@phosphor-icons/vue";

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

function isRenameProtected(tab: Tab): boolean {
  return Boolean(
    tab.documentation || tab.gitDiff || tab.gitHistory || tab.gitFileHistory,
  );
}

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

  if (container.scrollTop !== 0) {
    container.scrollTop = 0;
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
  if (!tab || isRenameProtected(tab)) return;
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
  if (isRenameProtected(tab)) return;
  editingTabId.value = tab.id;
  editingTitle.value = props.getTabLabel(tab);
  nextTick(() => {
    titleInputRef.value?.focus();
    titleInputRef.value?.select();
  });
}

function saveTitle(id: string) {
  if (!editingTabId.value) return;
  const tab = props.tabs.find((item) => item.id === id);
  if (!tab || isRenameProtected(tab)) {
    editingTabId.value = null;
    return;
  }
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
        <PhCaretLeft :size="16" aria-hidden="true" />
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
          :animation="0"
          direction="horizontal"
          :invert-swap="true"
          :inverted-swap-threshold="0.8"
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
            role="group"
            :aria-label="tab.documentation ? `DOC ${getTabLabel(tab)}` : getTabLabel(tab)"
            :class="{ active: tab.id === activeTabId }"
            @click="handleTabClick(tab, $event)"
            @contextmenu.prevent="handleContextMenu(tab, $event)"
          >
            <span v-if="tab.documentation" class="tab-method-badge settings">
              DOC
            </span>
            <span v-else-if="tab.isSettings" class="tab-method-badge settings">
              SET
            </span>
            <span
              v-else-if="tab.environmentId"
              class="tab-method-badge environment"
            >
              VARS
            </span>
            <span v-else-if="tab.gitDiff" class="tab-method-badge git-diff">
              DIFF
            </span>
            <span
              v-else-if="tab.gitHistory || tab.gitFileHistory"
              class="tab-method-badge git-diff"
            >
              GIT
            </span>
            <span
              v-else-if="tab.markdownEditor"
              class="tab-method-badge markdown"
            >
              MD
            </span>
            <span
              v-else-if="tab.protocol && tab.protocol !== 'http'"
              class="tab-method-badge"
              :class="tab.protocol.toLowerCase()"
            >
              {{
                tab.protocol === "websocket"
                  ? "WS"
                  : tab.protocol === "socketio"
                    ? "SIO"
                    : tab.protocol === "graphql"
                      ? "GQL"
                      : tab.protocol === "grpc"
                        ? "GRPC"
                        : tab.protocol === "mqtt"
                          ? "MQTT"
                          : tab.protocol === "eventstream"
                            ? "SSE"
                            : (typeof tab.protocol === "string"
                                ? tab.protocol
                                : "OTHER"
                              ).toUpperCase()
              }}
            </span>
            <span
              v-else-if="!tab.flowId"
              class="tab-method-badge"
              :class="tab.method.toLowerCase()"
            >
              {{ tab.method }}
            </span>
            <span v-else class="tab-method-badge flow"> FLOW </span>

            <span
              v-if="tab.savedRequestId || tab.flowId"
              class="collection-indicator"
              :style="{
                backgroundColor: getCollectionColor(
                  tab.savedRequestId || tab.flowId,
                ),
                boxShadow: `0 0 6px ${getCollectionColor(tab.savedRequestId || tab.flowId)}`,
              }"
              :title="
                tab.flowId ? 'Flow aberto em aba' : 'Vinculado à Collection'
              "
            ></span>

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
              :class="{ 'tab-title--fixed': isRenameProtected(tab) }"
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
              <PhX :size="15" weight="bold" aria-hidden="true" />
            </button>
          </div>
        </Draggable>

        <button class="add-tab-btn" @click="emit('add')" title="New tab">
          <PhPlus :size="16" weight="bold" aria-hidden="true" />
        </button>
      </div>

      <button
        v-if="canScrollRight"
        class="tabs-scroll-btn tabs-scroll-btn--right"
        type="button"
        aria-label="Scroll tabs right"
        @click="scrollTabs('right')"
      >
        <PhCaretRight :size="16" aria-hidden="true" />
      </button>

      <div
        v-if="contextMenu.tabId"
        class="tab-context-menu"
        :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
        @click.stop
        @contextmenu.prevent="closeContextMenu"
      >
        <button
          v-if="currentContextTab && !isRenameProtected(currentContextTab)"
          class="context-menu-item"
          @click="handleRenameTab"
        >
          <PhPencilSimple
            class="context-menu-icon"
            :size="16"
            aria-hidden="true"
          />
          <span>Rename tab</span>
        </button>

        <button
          v-if="
            !currentContextTab?.environmentId &&
            !currentContextTab?.isSettings &&
            !currentContextTab?.documentation
          "
          class="context-menu-item"
          @click="handleSaveTab"
        >
          <PhFloppyDisk
            class="context-menu-icon"
            :size="16"
            aria-hidden="true"
          />
          <span>Save JSON</span>
        </button>

        <button
          v-if="
            currentContextTab &&
            !currentContextTab.environmentId &&
            !currentContextTab.isSettings &&
            !currentContextTab.documentation &&
            !currentContextTab.savedRequestId
          "
          class="context-menu-item"
          @click="handleSaveToCollection"
        >
          <PhBookmarkSimple
            class="context-menu-icon"
            :size="16"
            aria-hidden="true"
          />
          <span>Save to Collection</span>
        </button>

        <button
          v-if="
            !currentContextTab?.environmentId &&
            !currentContextTab?.isSettings &&
            !currentContextTab?.documentation
          "
          class="context-menu-item"
          @click="handleDuplicateTab"
        >
          <PhCopy class="context-menu-icon" :size="16" aria-hidden="true" />
          <span>Duplicate tab</span>
        </button>

        <button
          v-if="hasCloseableTabs && props.tabs.length > 1"
          class="context-menu-item"
          @click="handleCloseOtherTabs"
        >
          <PhSquare class="context-menu-icon" :size="16" aria-hidden="true" />
          <span>Close other tabs</span>
        </button>

        <button
          v-if="hasCloseableTabs && hasTabsToLeft"
          class="context-menu-item"
          @click="handleCloseTabsLeft"
        >
          <PhCaretDoubleLeft
            class="context-menu-icon"
            :size="16"
            aria-hidden="true"
          />
          <span>Close tabs to left</span>
        </button>

        <button
          v-if="hasCloseableTabs && hasTabsToRight"
          class="context-menu-item"
          @click="handleCloseTabsRight"
        >
          <PhCaretDoubleRight
            class="context-menu-icon"
            :size="16"
            aria-hidden="true"
          />
          <span>Close tabs to right</span>
        </button>

        <div v-if="otherTabs.length > 0" class="context-menu-subsection">
          <button class="context-menu-item" @click="toggleMoveTabMenu">
            <PhListBullets
              class="context-menu-icon"
              :size="16"
              aria-hidden="true"
            />
            <span>Move tab</span>
          </button>

          <div v-if="showMoveTabMenu" class="context-menu-submenu">
            <div class="context-menu-subsection">
              <button
                class="context-menu-item submenu-item"
                @click.stop="toggleBeforeMenu"
              >
                <span class="context-menu-label">
                  <PhArrowBendUpLeft
                    class="context-menu-icon"
                    :size="16"
                    aria-hidden="true"
                  />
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
                      v-if="tab.documentation"
                      class="tab-method-badge settings small"
                      >DOC</span
                    >
                    <span
                      v-else-if="tab.isSettings"
                      class="tab-method-badge settings small"
                      >SET</span
                    >
                    <span
                      v-else-if="tab.environmentId"
                      class="tab-method-badge environment small"
                      >VARS</span
                    >
                    <span
                      v-else-if="tab.protocol && tab.protocol !== 'http'"
                      class="tab-method-badge small"
                      :class="tab.protocol.toLowerCase()"
                    >
                      {{
                        tab.protocol === "websocket"
                          ? "WS"
                          : tab.protocol === "socketio"
                            ? "SIO"
                            : tab.protocol === "graphql"
                              ? "GQL"
                              : tab.protocol === "grpc"
                                ? "GRPC"
                                : tab.protocol === "mqtt"
                                  ? "MQTT"
                                  : tab.protocol === "eventstream"
                                    ? "SSE"
                                    : (typeof tab.protocol === "string"
                                        ? tab.protocol
                                        : ""
                                      ).toUpperCase()
                      }}
                    </span>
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
                  <PhArrowBendDownRight
                    class="context-menu-icon"
                    :size="16"
                    aria-hidden="true"
                  />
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
                      v-if="tab.documentation"
                      class="tab-method-badge settings small"
                      >DOC</span
                    >
                    <span
                      v-else-if="tab.isSettings"
                      class="tab-method-badge settings small"
                      >SET</span
                    >
                    <span
                      v-else-if="tab.environmentId"
                      class="tab-method-badge environment small"
                      >VARS</span
                    >
                    <span
                      v-else-if="tab.protocol && tab.protocol !== 'http'"
                      class="tab-method-badge small"
                      :class="tab.protocol.toLowerCase()"
                    >
                      {{
                        tab.protocol === "websocket"
                          ? "WS"
                          : tab.protocol === "socketio"
                            ? "SIO"
                            : tab.protocol === "graphql"
                              ? "GQL"
                              : tab.protocol === "grpc"
                                ? "GRPC"
                                : tab.protocol === "mqtt"
                                  ? "MQTT"
                                  : tab.protocol === "eventstream"
                                    ? "SSE"
                                    : (typeof tab.protocol === "string"
                                        ? tab.protocol
                                        : ""
                                      ).toUpperCase()
                      }}
                    </span>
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
          <PhX class="context-menu-icon" :size="16" aria-hidden="true" />
          <span>Close tab</span>
        </button>

        <button
          v-if="props.tabs.length"
          class="context-menu-item"
          @click="handleCloseAllTabs"
        >
          <PhTrashSimple
            class="context-menu-icon"
            :size="16"
            aria-hidden="true"
          />
          <span>{{ t("tabs.closeAll") }}</span>
        </button>
      </div>

      <div
        v-if="
          activeTab &&
          !activeTab.documentation &&
          !activeTab.environmentId &&
          !activeTab.isSettings &&
          (!activeTab.protocol || activeTab.protocol === 'http')
        "
        class="tabs-right-actions"
      >
        <button
          v-if="!activeTab?.environmentId && !activeTab?.isSettings"
          class="code-export-btn"
          :class="{ active: isSidebarOpen }"
          @click="emit('toggle-sidebar')"
          title="Export Code / cURL"
        >
          <PhCode :size="13" aria-hidden="true" />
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
