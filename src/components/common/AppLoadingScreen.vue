<script setup lang="ts">
import { computed } from "vue";

const props = withDefaults(
  defineProps<{
    progress: number;
    statusText?: string;
    isFadingOut?: boolean;
  }>(),
  {
    progress: 0,
    statusText: "",
    isFadingOut: false,
  },
);

const boundedProgress = computed(() =>
  Math.min(100, Math.max(0, Math.round(props.progress))),
);
</script>

<template>
  <div
    class="app-loading-backdrop"
    :class="{ 'fade-out': isFadingOut }"
    role="dialog"
    aria-modal="true"
    aria-label="Carteiro loading dialog"
  >
    <div
      class="app-loading-dialog"
      role="progressbar"
      :aria-valuenow="boundedProgress"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-label="statusText || 'Loading Carteiro'"
    >
      <!-- Brand row: clean static carteiro on left, wordmark on right -->
      <div class="loading-brand-row">
        <div class="loading-wordmark-container">
          <img
            class="loading-wordmark loading-wordmark--light-theme"
            src="../../assets/carteiro-wordmark.png"
            alt="Carteiro Wordmark"
            draggable="false"
            width="300px"
          />
          <img
            class="loading-wordmark loading-wordmark--dark-theme"
            src="../../assets/carteiro-wordmark dark themes.png"
            alt="Carteiro Wordmark"
            draggable="false"
            width="300px"
          />
          <span class="loading-tagline">API Client</span>
        </div>
      </div>

      <!-- Progressive loading bar -->
      <div class="loading-progress-container">
        <div class="loading-progress-track">
          <div
            class="loading-progress-fill"
            :style="{ width: `${boundedProgress}%` }"
          ></div>
        </div>
        <div class="loading-status-row">
          <span class="loading-status-text">{{ statusText }}</span>
          <span class="loading-percent-text">{{ boundedProgress }}%</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style>
@import "../../styles/common/loading-screen.css";
</style>
