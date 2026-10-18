<script setup lang="ts">
import type { Tab } from "../../../types/app/tab";
import { getCollectionColor } from "../../../utils/workspaces/collectionColors";
import TabBadge from "./TabBadge.vue";

defineProps<{ tabs: Tab[]; getTabLabel: (tab: Tab) => string }>();
const emit = defineEmits<{ (event: "select", id: string): void }>();
</script>

<template>
  <button
    v-for="tab in tabs"
    :key="tab.id"
    class="context-menu-item submenu-item"
    @click="emit('select', tab.id)"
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
      <TabBadge :tab="tab" compact />
      <span>{{ getTabLabel(tab) }}</span>
    </span>
  </button>
</template>
