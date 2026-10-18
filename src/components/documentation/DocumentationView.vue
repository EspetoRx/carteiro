<script setup lang="ts">
import { PhMagnifyingGlass } from "@phosphor-icons/vue";
import { useI18n } from "../../i18n";
import DocumentationToolbar from "./DocumentationToolbar.vue";
import DocumentationSidebar from "./DocumentationSidebar.vue";
import DocumentationArticle from "./DocumentationArticle.vue";
import { useDocumentationNavigation } from "../../composables/documentation/useDocumentationNavigation";
import type { DocumentationViewProps, DocumentationViewEmits } from "../../types/documentation/view";

const props = withDefaults(defineProps<DocumentationViewProps>(), {
  initialPageId: "overview",
});
const emit = defineEmits<DocumentationViewEmits>();
const { t } = useI18n();
const {
  searchQuery,
  activePageId,
  localizedDocumentationPages,
  visiblePages,
  groupedPages,
  activePage,
  selectPage,
  navigatePage,
} = useDocumentationNavigation(props, id => emit("update:page-id", id));
</script>

<template>
  <section class="documentation-view" :aria-label="t('docs.aria')">
    <DocumentationToolbar
      v-model="searchQuery"
      :visible-count="visiblePages.length"
      :total-count="localizedDocumentationPages.length"
    />
    <div class="docs-layout">
      <DocumentationSidebar
        :visible-count="visiblePages.length"
        :active-page-id="activePageId"
        :grouped-pages="groupedPages"
        @select-page="selectPage"
      />
      <main class="docs-article-scroll">
        <DocumentationArticle
          v-if="activePage && visiblePages.some(page => page.id === activePage.id)"
          :active-page="activePage"
          :visible-pages="visiblePages"
          @navigate="navigatePage"
          @open-documentation-file="emit('open-documentation-file', $event)"
        />
        <div v-else class="docs-empty-main">
          <PhMagnifyingGlass :size="24" aria-hidden="true" />
          <h1>{{ t("docs.noResults") }}</h1>
          <p>{{ t("docs.clearSearch") }}</p>
        </div>
      </main>
    </div>
  </section>
</template>

<style src="../../styles/documentation/documentation-view.css"></style>
