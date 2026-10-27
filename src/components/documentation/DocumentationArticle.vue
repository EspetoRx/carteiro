<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "../../i18n";
import type { DocumentationPage } from "../../docs/content/types";
import DocumentationSection from "./DocumentationSection.vue";
import DocumentationDownloads from "./DocumentationDownloads.vue";
import DocumentationPageNavigation from "./DocumentationPageNavigation.vue";
import type { DocumentationFilePayload } from "../../types/documentation/view";

const props = defineProps<{
  activePage: DocumentationPage;
  visiblePages: DocumentationPage[];
}>();
const emit = defineEmits<{
  (event: "navigate", direction: -1 | 1): void;
  (event: "open-documentation-file", payload: DocumentationFilePayload): void;
}>();
const { t } = useI18n();
const activeArtwork = computed(() => {
  if (!props.activePage?.artwork) return null;
  const artworkTextByPage: Record<string, { alt: string; caption: string }> = {
    overview: {
      alt: t("docs.artwork.requestAlt"),
      caption: t("docs.artwork.requestCaption"),
    },
    responses: {
      alt: t("docs.artwork.responseAlt"),
      caption: t("docs.artwork.responseCaption"),
    },
  };
  const artworkText = artworkTextByPage[props.activePage.id] ?? {
    alt: props.activePage.artwork.alt,
    caption: props.activePage.artwork.caption,
  };
  return { ...props.activePage.artwork, ...artworkText };
});
</script>

<template>
  <article class="docs-article" aria-labelledby="docs-page-title">
    <header class="docs-page-heading">
      <span class="docs-category-pill">{{ activePage.category }}</span>
      <h1 id="docs-page-title">{{ activePage.title }}</h1>
      <p>{{ activePage.summary }}</p>
    </header>

    <figure v-if="activeArtwork" class="docs-figure">
      <img :src="activeArtwork.src" :alt="activeArtwork.alt" />
      <figcaption>{{ activeArtwork.caption }}</figcaption>
    </figure>

    <DocumentationSection
      v-for="section in activePage.sections"
      :key="section.title"
      :section="section"
    />

    <DocumentationDownloads
      v-if="activePage.id === 'downloadables'"
      @open-documentation-file="emit('open-documentation-file', $event)"
    />

    <DocumentationPageNavigation
      :visible-pages="visiblePages"
      :active-page-id="activePage.id"
      @navigate="emit('navigate', $event)"
    />
  </article>
</template>
