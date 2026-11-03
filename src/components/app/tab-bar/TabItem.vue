<script setup lang="ts">
import { PhX } from "@phosphor-icons/vue";
import type { Tab } from "../../../types/app/tab";
import { getCollectionColor } from "../../../utils/workspaces/collectionColors";
import { isRenameProtected } from "../../../utils/app/tab-bar/tabPresentation";
import { useTabRenaming } from "../../../composables/app/tab-bar/useTabRenaming";
import TabBadge from "./TabBadge.vue";
import { useI18n } from "../../../i18n";
const { t } = useI18n();

const props = defineProps<{
  tab: Tab;
  activeTabId: string;
  getTabLabel: (tab: Tab) => string;
  showStatusIndicator?: boolean;
  panelId?: string;
}>();
const emit = defineEmits<{
  (event: "select", id: string): void;
  (event: "close", id: string, sourceEvent: Event): void;
  (event: "context-menu", tab: Tab, sourceEvent: MouseEvent): void;
  (event: "rename", payload: { id: string; name: string }): void;
}>();
const editingTabId = defineModel<string | null>("editingTabId", { required: true });
const { editingTitle, titleInputRef, startEditing, saveTitle, cancelEditing } =
  useTabRenaming(props, editingTabId, payload => emit("rename", payload));

function handleTabClick(event: MouseEvent) {
  if (event.button === 0) emit("select", props.tab.id);
}
function keyboardContext(event: KeyboardEvent) {
  const target = event.currentTarget as HTMLElement;
  const rect = target.getBoundingClientRect();
  target.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: rect.left, clientY: rect.bottom }));
}
</script>

<template>
  <div
    :data-tab-id="tab.id"
    :data-flow-id="tab.flowId || undefined"
    :id="tab.flowId ? `flow-tab-${tab.flowId}` : `editor-tab-${tab.id}`"
    class="tab-item"
    role="tab"
    :aria-selected="tab.id === activeTabId"
    :aria-controls="panelId"
    :tabindex="tab.id === activeTabId ? 0 : -1"
    :aria-label="tab.documentation ? `DOC ${getTabLabel(tab)}` : getTabLabel(tab)"
    :class="{ active: tab.id === activeTabId }"
    @click="handleTabClick"
    @contextmenu.prevent="emit('context-menu', tab, $event)"
    @keydown.enter.self.prevent="emit('select', tab.id)"
    @keydown.space.self.prevent="emit('select', tab.id)"
    @keydown.delete.self.prevent="emit('close', tab.id, $event)"
    @keydown.f2.self.prevent="startEditing"
    @keydown.shift.f10.self.prevent="keyboardContext"
    @keydown.context-menu.self.prevent="keyboardContext"
  >
    <TabBadge :tab="tab" />

    <span
      v-if="props.showStatusIndicator && (tab.savedRequestId || tab.flowId)"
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
      :aria-label="getTabLabel(tab)"
      @keyup.enter="saveTitle"
      @keyup.esc="cancelEditing"
      @blur="saveTitle"
      @click.stop
    />

    <span
      v-else
      class="tab-title"
      :title="getTabLabel(tab)"
      :class="{ 'tab-title--fixed': isRenameProtected(tab) }"
      @dblclick.stop="startEditing"
    >
      {{ getTabLabel(tab) }}
    </span>

    <button
      class="tab-close-btn"
      type="button"
      :tabindex="tab.id === activeTabId ? 0 : -1"
      :id="tab.flowId ? `flow-tab-close-${tab.flowId}` : undefined"
      draggable="false"
      @click.stop="emit('close', tab.id, $event)"
      :title="t('file.closeRequest')"
      :aria-label="`${t('file.closeRequest')}: ${getTabLabel(tab)}`"
    >
      <PhX :size="15" weight="bold" aria-hidden="true" />
    </button>
  </div>
</template>
