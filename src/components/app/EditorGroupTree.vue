<script setup lang="ts">
import { computed, ref } from "vue";
import TabBar from "./TabBar.vue";
import type { useAppState } from "../../composables/app/useAppState";
import { draggedEditorTab, editorDragTarget } from "../../composables/app/tab-bar/useTabDragging";
import { editorGroups, type DropEdge, type EditorNode } from "../../utils/app/editorGroups";
import { useI18n } from "../../i18n";
import type { Tab } from "../../types/app/tab";
import { resizeKeyboardValue } from "../../utils/app/resizeKeyboard";

const props = defineProps<{ node: EditorNode; app: ReturnType<typeof useAppState> }>();
const emit = defineEmits<{ (event: "new-request"): void }>();
defineSlots<{ default(props: { tab: Tab }): unknown }>();
const { t } = useI18n();
const container = ref<HTMLElement | null>(null);
const preview = computed(() => editorDragTarget.value?.groupId === props.node.id && !editorDragTarget.value.inBar ? editorDragTarget.value.edge : null);
const groupTabs = computed(() => props.node.kind === "group"
  ? props.node.tabIds.flatMap(id => props.app.tabs.value.filter(tab => tab.id === id)) : []);
const activeTab = computed(() => {
  const node = props.node;
  return node.kind === "group" ? groupTabs.value.find(tab => tab.id === node.activeTabId) : undefined;
});

function split(edge: DropEdge) {
  if (!activeTab.value) return;
  const copy = props.app.duplicateTab(activeTab.value.id);
  if (copy) props.app.moveToGroup(copy.id, props.node.id, edge);
}
function closeGroupTabs(ids: string[]) {
  ids.forEach(props.app.closeTab);
}
function moveTab(id: string, targetId: string, position: "before" | "after") {
  if (props.node.kind !== "group") return;
  const ids = props.node.tabIds.filter(tab => tab !== id);
  props.app.moveToGroup(id, props.node.id, "center", position === "before" ? targetId : ids[ids.indexOf(targetId) + 1]);
}
function reorderTabs(ids: string[]) {
  const node = props.node;
  if (node.kind !== "group") return;
  props.app.reorderEditorGroup(node.id, ids);
}
function moveGroupKeyboard(id: string, direction: -1 | 1) {
  const groups = editorGroups(props.app.editorLayout.value);
  const index = groups.findIndex(group => group.tabIds.includes(id));
  const target = groups[index + direction];
  if (target) props.app.moveToGroup(id, target.id);
}
function resize(event: PointerEvent) {
  if (event.button !== 0 || !container.value || props.node.kind !== "split") return;
  event.preventDefault();
  const target = event.currentTarget as HTMLElement;
  target.setPointerCapture(event.pointerId);
}
function pointerMove(event: PointerEvent) {
  const target = event.currentTarget as HTMLElement;
  if (!target.hasPointerCapture(event.pointerId) || !container.value || props.node.kind !== "split") return;
  const rect = container.value.getBoundingClientRect();
  const horizontal = props.node.axis === "horizontal";
  props.app.resizeEditorSplit(props.node.id, 100 * (horizontal ? event.clientX - rect.left : event.clientY - rect.top) / (horizontal ? rect.width : rect.height));
}
function resizeKey(event: KeyboardEvent) {
  if (props.node.kind !== "split") return;
  const keys = props.node.axis === "horizontal" ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
  const ratio = resizeKeyboardValue(event, props.node.ratio, 15, 85, 50, keys[1], keys[0], 2);
  if (ratio !== undefined) props.app.resizeEditorSplit(props.node.id, ratio);
}
</script>

<template>
  <div v-if="node.kind === 'split'" ref="container" class="editor-split" :class="`editor-split--${node.axis}`" :data-split-id="node.id">
    <div class="editor-branch" :style="{ flex: `${node.ratio} 1 0%` }">
      <EditorGroupTree :node="node.first" :app="app" @new-request="emit('new-request')">
        <template #default="scope"><slot v-bind="scope" /></template>
      </EditorGroupTree>
    </div>
    <div class="editor-group-resizer" role="separator" tabindex="0"
      :aria-label="t('execution.resizeGroup')" :aria-orientation="node.axis === 'horizontal' ? 'vertical' : 'horizontal'"
      :aria-valuenow="Math.round(node.ratio)" aria-valuemin="15" aria-valuemax="85"
      @pointerdown="resize" @pointermove="pointerMove" @keydown="resizeKey"
      @dblclick="app.resizeEditorSplit(node.id, 50)" />
    <div class="editor-branch" :style="{ flex: `${100 - node.ratio} 1 0%` }">
      <EditorGroupTree :node="node.second" :app="app" @new-request="emit('new-request')">
        <template #default="scope"><slot v-bind="scope" /></template>
      </EditorGroupTree>
    </div>
  </div>
  <section v-else class="editor-group" :id="`editor-${node.id}`" :data-editor-group="node.id" role="region" :aria-label="activeTab?.name"
    :class="{ 'editor-group--focused': app.focusedGroupId.value === node.id }"
    @pointerdown.capture="app.focusGroup(node.id)" @focusin="app.focusGroup(node.id)">
    <TabBar :tabs="groupTabs" :active-tab-id="node.activeTabId" :get-tab-label="app.getTabLabel"
      :group-id="node.id" :focused="app.focusedGroupId.value === node.id"
      @select="app.selectEditorTab" @close="app.closeTab"
      @close-other-tabs="id => closeGroupTabs(node.kind === 'group' ? node.tabIds.filter(tab => tab !== id) : [])"
      @close-tabs-left="id => closeGroupTabs(node.kind === 'group' ? node.tabIds.slice(0, node.tabIds.indexOf(id)) : [])"
      @close-tabs-right="id => closeGroupTabs(node.kind === 'group' ? node.tabIds.slice(node.tabIds.indexOf(id) + 1) : [])"
      @close-all-tabs="closeGroupTabs([...node.tabIds])"
      @move-tab="moveTab"
      @reorder-tabs="reorderTabs"
      @move-group-keyboard="moveGroupKeyboard"
      @drop-group-tab="app.moveToGroup"
      @save-tab="id => { const tab = app.tabs.value.find(item => item.id === id); if (tab) app.saveRequestToFile(tab); }"
      @save-to-collection="app.handleSaveTabToCollection" @duplicate-tab="app.duplicateTab"
      @rename="({ id, name }) => app.renameTab(id, name)" @add="app.focusGroup(node.id); emit('new-request')">
      <template #actions>
        <div class="editor-group-actions">
          <button :id="`editor-split-right-${node.id}`" type="button" data-testid="split-right" :disabled="!activeTab || !!activeTab.documentation" :title="t('execution.splitRight')" :aria-label="t('execution.splitRight')" @click="split('right')">↔</button>
          <button :id="`editor-split-down-${node.id}`" type="button" data-testid="split-down" :disabled="!activeTab || !!activeTab.documentation" :title="t('execution.splitDown')" :aria-label="t('execution.splitDown')" @click="split('bottom')">↕</button>
        </div>
      </template>
    </TabBar>
    <div ref="container" class="editor-group-content" :id="`editor-${node.id}-panel`"
      role="tabpanel" :aria-labelledby="activeTab ? (activeTab.flowId ? `flow-tab-${activeTab.flowId}` : `editor-tab-${activeTab.id}`) : undefined">
      <slot v-if="activeTab" :tab="activeTab" />
      <div v-if="preview && draggedEditorTab" class="editor-drop-preview" :class="`editor-drop-preview--${preview}`" />
    </div>
  </section>
</template>

<style src="../../styles/app/editor-groups.css"></style>
