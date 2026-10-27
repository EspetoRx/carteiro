<script setup lang="ts">
import type { DocumentationSection } from "../../docs/content/types";

defineProps<{ section: DocumentationSection }>();

function sectionId(title: string) {
  return `doc-${title
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")}`;
}

function pageHasSectionContent(section: DocumentationSection) {
  return Boolean(
    section.paragraphs?.length ||
    section.bullets?.length ||
    section.steps?.length ||
    section.code?.length ||
    section.images?.length ||
    section.callout,
  );
}
</script>

<template>
  <section :id="sectionId(section.title)" class="docs-section">
    <h2>{{ section.title }}</h2>
    <p v-for="paragraph in section.paragraphs" :key="paragraph">
      {{ paragraph }}
    </p>
    <ul v-if="section.bullets?.length">
      <li v-for="bullet in section.bullets" :key="bullet">{{ bullet }}</li>
    </ul>
    <ol v-if="section.steps?.length">
      <li v-for="step in section.steps" :key="step">{{ step }}</li>
    </ol>
    <pre
      v-for="snippet in section.code"
      :key="snippet.content"
      class="docs-code"
    ><span>{{ snippet.language }}</span><code>{{ snippet.content }}</code></pre>
    <aside
      v-if="section.callout"
      class="docs-callout"
      :class="`docs-callout--${section.callout.kind}`"
    >
      <strong>{{ section.callout.title }}</strong>
      <p>{{ section.callout.content }}</p>
    </aside>
    <div v-if="section.images?.length" class="docs-section-figures">
      <figure v-for="image in section.images" :key="image.src" class="docs-figure">
        <img :src="image.src" :alt="image.alt" loading="lazy" />
        <figcaption v-if="image.caption">{{ image.caption }}</figcaption>
      </figure>
    </div>
    <hr v-if="pageHasSectionContent(section)" />
  </section>
</template>
