<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from "vue";
import { keyboardListIndex } from "../../utils/app/keyboardNavigation";
import { useI18n } from "../../i18n";
import { VueDraggableNext as Draggable } from "vue-draggable-next";
import { PhCaretLeft, PhCaretRight, PhPlus } from "@phosphor-icons/vue";
import TabItem from "./tab-bar/TabItem.vue";
import TabContextMenu from "./tab-bar/TabContextMenu.vue";
import TabProgress from "./tab-bar/TabProgress.vue";
import { useTabDragging } from "../../composables/app/tab-bar/useTabDragging";
import { useTabScrolling } from "../../composables/app/tab-bar/useTabScrolling";
import { useTabContextMenu } from "../../composables/app/tab-bar/useTabContextMenu";
import type { TabBarProps, TabBarEmits } from "../../types/app/tabBar";

const props = defineProps<TabBarProps>();
const { t } = useI18n();
const emit = defineEmits<TabBarEmits>();
const editingTabId = ref<string | null>(null);
const activeTab = computed(
  () => props.tabs.find(tab => tab.id === props.activeTabId) || props.tabs[0],
);
const { draggableTabs, isDragging, handleDragStart, handleDragEnd } = useTabDragging(props, emit);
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
async function openContext(tab: Parameters<typeof context.openContextMenu>[0], event: MouseEvent) {
  context.openContextMenu(tab, event);
  await nextTick();
  if (event.detail === 0) document.querySelector<HTMLElement>(".tab-context-menu button")?.focus();
}

function renameActiveTab() {
  const tab = activeTab.value;
  if (props.focused !== false && tab && !tab.isSettings && !tab.documentation) editingTabId.value = tab.id;
}

async function navigateTabs(event: KeyboardEvent) {
  if (!(event.target instanceof HTMLElement) || !event.target.matches('.tab-item[role="tab"]')) return;
  const id = event.target.dataset.tabId;
  if (id && event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey &&
      ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
    event.preventDefault();
    event.stopPropagation();
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      emit("move-group-keyboard", id, event.key === "ArrowUp" ? -1 : 1);
    } else {
      const ids = props.tabs.map(tab => tab.id);
      const from = ids.indexOf(id);
      const to = from + (event.key === "ArrowLeft" ? -1 : 1);
      if (to >= 0 && to < ids.length) {
        [ids[from], ids[to]] = [ids[to], ids[from]];
        emit("reorder-tabs", ids);
      }
    }
    await nextTick();
    document.querySelectorAll<HTMLElement>('.tab-item').forEach(tab => {
      if (tab.dataset.tabId === id) {
        tab.focus();
        tab.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    });
    return;
  }
  const index = keyboardListIndex(event, props.tabs.findIndex(tab => tab.id === id), props.tabs.length);
  if (index === undefined) return;
  event.preventDefault();
  emit("select", props.tabs[index].id);
  await nextTick();
  scrollContainer.value?.querySelector<HTMLElement>('.tab-item[aria-selected="true"]')?.focus();
}

async function closeTab(id: string, event: Event) {
  emit("close", id, event);
  if (!(event instanceof KeyboardEvent)) return;
  await nextTick();
  scrollContainer.value?.querySelector<HTMLElement>('.tab-item[aria-selected="true"]')?.focus();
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
          :aria-label="t('tabs.scrollLeft')"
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
          <Draggable v-model="draggableTabs" class="tabs-list" item-key="id" :animation="0"
            role="tablist" :aria-label="t('tabs.navigation')" :aria-description="t('navigation.tabKeys')" @keydown="navigateTabs"
            direction="horizontal" :invert-swap="true" :inverted-swap-threshold="0.8"
            ghost-class="tab-item--ghost" chosen-class="tab-item--chosen" drag-class="tab-item--dragging"
            :fallback-on-body="true" :force-fallback="true" :fallback-tolerance="3"
            @start="handleDragStart" @end="handleDragEnd">
            <TabItem
              v-for="tab in draggableTabs"
              :key="tab.id"
              v-model:editing-tab-id="editingTabId"
              :tab="tab"
              :active-tab-id="activeTabId"
              :get-tab-label="getTabLabel"
              :panel-id="groupId ? `editor-${groupId}-panel` : undefined"
              @select="emit('select', $event)"
              @close="closeTab"
              @rename="emit('rename', $event)"
              @context-menu="openContext"
            />
          </Draggable>

          <button
            class="add-tab-btn"
            type="button"
            :aria-label="t('empty.newRequest')"
            :title="t('empty.newRequest')"
            @click="emit('add')"
          >
            <PhPlus :size="16" weight="bold" aria-hidden="true" />
          </button>
        </div>

        <button
          v-if="canScrollRight"
          class="tabs-scroll-btn tabs-scroll-btn--right"
          type="button"
          :aria-label="t('tabs.scrollRight')"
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
      <slot name="actions" />
    </div>

    <TabProgress :active-tab="activeTab" />
  </div>
</template>

<style src="../../styles/app/tab-bar.css"></style>
