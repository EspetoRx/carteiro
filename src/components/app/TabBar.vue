<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { VueDraggableNext as Draggable } from "vue-draggable-next";
import { PhCaretLeft, PhCaretRight, PhPlus, PhCode } from "@phosphor-icons/vue";
import TabItem from "./tab-bar/TabItem.vue";
import TabContextMenu from "./tab-bar/TabContextMenu.vue";
import TabProgress from "./tab-bar/TabProgress.vue";
import { useTabDragging } from "../../composables/app/tab-bar/useTabDragging";
import { useTabScrolling } from "../../composables/app/tab-bar/useTabScrolling";
import { useTabContextMenu } from "../../composables/app/tab-bar/useTabContextMenu";
import type { TabBarProps, TabBarEmits } from "../../types/app/tabBar";

const props = defineProps<TabBarProps>();
const emit = defineEmits<TabBarEmits>();
const editingTabId = ref<string | null>(null);
const activeTab = computed(
  () => props.tabs.find(tab => tab.id === props.activeTabId) || props.tabs[0],
);
const { draggableTabs, isDragging, handleDragStart, handleDragEnd } =
  useTabDragging(props, emit);
const {
  scrollContainer,
  canScrollLeft,
  canScrollRight,
  scrollTabs,
  handleWheel,
  updateScrollButtons,
} = useTabScrolling(props);
const context = useTabContextMenu(props, emit, id => {
  editingTabId.value = id;
});

function renameActiveTab() {
  const tab = activeTab.value;
  if (tab && !tab.isSettings && !tab.documentation) editingTabId.value = tab.id;
}

onMounted(() => {
  window.addEventListener("tabbar:rename-active", renameActiveTab);
});

onUnmounted(() => {
  window.removeEventListener("tabbar:rename-active", renameActiveTab);
});
</script>

<template>
  <div class="tabs-shell" :class="{ 'tabs-shell--dragging': isDragging }">
    <div class="tabs-bar">
      <div class="tabs-scroll-controls">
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
            <TabItem
              v-for="tab in draggableTabs"
              :key="tab.id"
              v-model:editing-tab-id="editingTabId"
              :tab="tab"
              :active-tab-id="activeTabId"
              :get-tab-label="getTabLabel"
              @select="emit('select', $event)"
              @close="(id, event) => emit('close', id, event)"
              @rename="emit('rename', $event)"
              @context-menu="context.openContextMenu"
            />
          </Draggable>

          <button
            class="add-tab-btn"
            type="button"
            aria-label="New tab"
            title="New tab"
            @click="emit('add')"
          >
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
      </div>

      <TabContextMenu
        :controller="context"
        :tab-count="tabs.length"
        :get-tab-label="getTabLabel"
      />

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
          aria-label="Export Code / cURL"
          type="button"
          @click="emit('toggle-sidebar')"
          title="Export Code / cURL"
        >
          <PhCode :size="13" aria-hidden="true" />
          <span>&lt;/&gt; Code</span>
        </button>
      </div>
    </div>

    <TabProgress :active-tab="activeTab" />
  </div>
</template>

<style src="../../styles/app/tab-bar.css"></style>
