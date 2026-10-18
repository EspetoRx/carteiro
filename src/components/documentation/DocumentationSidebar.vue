<script setup lang="ts">
import { PhMagnifyingGlass } from "@phosphor-icons/vue";
import { useI18n } from "../../i18n";
import type { DocumentationPage } from "../../docs/content/types";

defineProps<{
  visibleCount: number;
  activePageId: string;
  groupedPages: Array<[string, DocumentationPage[]]>;
}>();
const emit = defineEmits<{ (event: "select-page", id: string): void }>();
const { t } = useI18n();
</script>

<template>
  <aside class="docs-sidebar">
    <div class="docs-sidebar-label">{{ t("docs.contents") }}</div>
    <nav v-if="visibleCount" :aria-label="t('docs.topicsAria')">
      <section
        v-for="[category, pages] in groupedPages"
        :key="category"
        class="docs-nav-group"
      >
        <h2>{{ category }}</h2>
        <button
          v-for="page in pages"
          :key="page.id"
          type="button"
          :class="{ active: page.id === activePageId }"
          :aria-current="page.id === activePageId ? 'page' : undefined"
          @click="emit('select-page', page.id)"
        >
          <span class="docs-nav-dot" aria-hidden="true"></span>
          <span>{{ page.title }}</span>
        </button>
      </section>
    </nav>
    <div v-else class="docs-no-results">
      <PhMagnifyingGlass :size="24" aria-hidden="true" />
      <p>{{ t("docs.noResults") }}</p>
    </div>
    <div class="docs-sidebar-footer">
      {{ t("docs.topicCount", { count: visibleCount }) }}
    </div>
  </aside>
</template>
