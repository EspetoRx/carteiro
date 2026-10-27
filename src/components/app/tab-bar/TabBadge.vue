<script setup lang="ts">
import { computed } from "vue";
import type { Tab } from "../../../types/app/tab";
import { getTabBadge } from "../../../utils/app/tab-bar/tabPresentation";

const props = defineProps<{ tab: Tab; compact?: boolean }>();
const badge = computed(() => getTabBadge(props.tab, props.compact));
</script>

<template>
  <span class="tab-method-badge" :class="[badge.kind, { small: compact }]">
    {{ badge.label }}
  </span>
</template>
