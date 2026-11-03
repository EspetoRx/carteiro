<script setup lang="ts">
import { resizeKeyboardValue } from "../../utils/app/resizeKeyboard";
import { computed, onUnmounted, ref } from "vue";
import { PhCode } from "@phosphor-icons/vue";
import type { Tab } from "../../types/app/tab";
import type { Flow } from "../../types/flows/flow";
import type { FlowCodeRequest } from "../../utils/requests/codeGenerators";
import { ExportSidebar } from "../../utils/app/lazyAppComponents";

const props = defineProps<{
  tab?: Tab | null;
  flow?: Flow | null;
  flowRequests?: FlowCodeRequest[];
  missingFlowRequestIds?: string[];
  envVariables?: Record<string, string>;
}>();

const isOpen = defineModel<boolean>("isOpen", { required: true });

const canExportCode = computed(() => {
  const tab = props.tab;
  if (!tab) return false;
  const isOtherView =
    tab.flowId ||
    tab.isSettings ||
    tab.documentation ||
    tab.environmentId ||
    tab.gitDiff ||
    tab.gitHistory ||
    tab.gitFileHistory ||
    tab.gitFileEditor ||
    tab.markdownEditor;
  return !isOtherView && (!tab.protocol || tab.protocol === "http");
});

const sidebarContentWidth = ref(340);
const minimumSidebarContentWidth = 260;
const maximumSidebarContentWidth = 640;
const isResizing = ref(false);
let resizeStartX = 0;
let resizeStartWidth = sidebarContentWidth.value;

function getMaximumSidebarContentWidth() {
  return Math.min(
    maximumSidebarContentWidth,
    Math.max(minimumSidebarContentWidth, window.innerWidth - 60),
  );
}

function clampSidebarWidth(width: number) {
  return Math.min(
    getMaximumSidebarContentWidth(),
    Math.max(minimumSidebarContentWidth, width),
  );
}

// The panel grows leftwards, so dragging left (negative delta) widens it.
function resizeSidebar(event: PointerEvent) {
  sidebarContentWidth.value = clampSidebarWidth(
    resizeStartWidth - (event.clientX - resizeStartX),
  );
}

function stopResizing() {
  isResizing.value = false;
  window.removeEventListener("pointermove", resizeSidebar);
  window.removeEventListener("pointerup", stopResizing);
  window.removeEventListener("pointercancel", stopResizing);
}

function startResizing(event: PointerEvent) {
  if (event.button !== 0) return;
  event.preventDefault();
  isResizing.value = true;
  resizeStartX = event.clientX;
  resizeStartWidth = sidebarContentWidth.value;
  window.addEventListener("pointermove", resizeSidebar);
  window.addEventListener("pointerup", stopResizing);
  window.addEventListener("pointercancel", stopResizing);
}

function handleResizeKeydown(event: KeyboardEvent) {
  const value = resizeKeyboardValue(event, sidebarContentWidth.value, minimumSidebarContentWidth,
    getMaximumSidebarContentWidth(), 340, "ArrowLeft", "ArrowRight", 16);
  if (value !== undefined) sidebarContentWidth.value = value;
}

function handleViewportResize() {
  sidebarContentWidth.value = clampSidebarWidth(sidebarContentWidth.value);
}

window.addEventListener("resize", handleViewportResize);

onUnmounted(() => {
  stopResizing();
  window.removeEventListener("resize", handleViewportResize);
});
</script>

<template>
  <aside
    class="right-sidebar-container"
    :class="{ 'is-resizing': isResizing }"
    :style="{ '--right-sidebar-content-width': `${sidebarContentWidth}px` }"
  >
    <div
      v-if="isOpen && canExportCode"
      class="right-sidebar-resize-handle"
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize right sidebar"
      :aria-valuenow="sidebarContentWidth"
      :aria-valuemin="minimumSidebarContentWidth"
      :aria-valuemax="getMaximumSidebarContentWidth()"
      tabindex="0"
      @pointerdown="startResizing"
      @keydown="handleResizeKeydown"
    ></div>
    <ExportSidebar
      v-if="tab && canExportCode"
      :tab="tab"
      :flow="flow"
      :flow-requests="flowRequests"
      :missing-flow-request-ids="missingFlowRequestIds"
      :is-open="isOpen"
      :env-variables="envVariables"
      @close="isOpen = false"
    />

    <div class="right-sidebar-icon-bar">
      <button
        id="right-sidebar-code-toggle"
        class="right-sidebar-icon-btn code-export-btn"
        :class="{ active: isOpen && canExportCode }"
        type="button"
        :disabled="!canExportCode"
        :aria-pressed="isOpen && canExportCode"
        aria-label="Export Code / cURL"
        title="Export Code / cURL"
        @click="isOpen = !isOpen"
      >
        <PhCode :size="22" weight="bold" aria-hidden="true" />
      </button>
    </div>
  </aside>
</template>

<style scoped src="../../styles/app/right-sidebar.css"></style>
