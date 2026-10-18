<script setup lang="ts">
import { computed } from "vue";
import { PhArrowLeft, PhArrowRight } from "@phosphor-icons/vue";
import { useI18n } from "../../i18n";
import type { DocumentationPage } from "../../docs/content/types";

const props = defineProps<{
  visiblePages: DocumentationPage[];
  activePageId: string;
}>();
const emit = defineEmits<{ (event: "navigate", direction: -1 | 1): void }>();
const { t } = useI18n();
const activeIndex = computed(() =>
  props.visiblePages.findIndex(page => page.id === props.activePageId),
);
</script>

<template>
  <footer class="docs-page-navigation">
    <button
      type="button"
      :disabled="activeIndex <= 0"
      @click="emit('navigate', -1)"
    >
      <span
        ><PhArrowLeft :size="14" aria-hidden="true" />
        {{ t("docs.previous") }}</span
      >
      <strong>{{
        visiblePages[activeIndex - 1]?.title || ""
      }}</strong>
    </button>
    <button
      type="button"
      :disabled="activeIndex >= visiblePages.length - 1"
      @click="emit('navigate', 1)"
    >
      <span
        >{{ t("docs.next") }}
        <PhArrowRight :size="14" aria-hidden="true"
      /></span>
      <strong>{{
        visiblePages[activeIndex + 1]?.title || ""
      }}</strong>
    </button>
  </footer>
</template>
