<script setup lang="ts">
import type { Tab } from "../../../types/app/tab";
import { computed } from "vue";

const props = defineProps<{ activeTab?: Tab }>();
const requestProgress = computed(() => props.activeTab?.progress || 0);
const requestProgressState = computed(() => props.activeTab?.progressState || "idle");
</script>

<template>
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
</template>
