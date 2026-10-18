<script setup lang="ts">
import { PhDownloadSimple, PhFolderOpen } from "@phosphor-icons/vue";
import { useDocumentationDownloads } from "../../composables/documentation/useDocumentationDownloads";
import type { DocumentationFilePayload } from "../../types/documentation/view";

const emit = defineEmits<{
  (event: "open-documentation-file", payload: DocumentationFilePayload): void;
}>();
const {
  downloadGroups,
  downloadTitle,
  downloadFormat,
  downloadDocumentationFile,
  openDocumentationFile,
} = useDocumentationDownloads(payload => emit("open-documentation-file", payload));
</script>

<template>
  <section class="docs-section docs-downloadables">
    <div
      v-for="formatGroup in downloadGroups"
      :key="formatGroup.format"
      class="docs-download-format"
    >
      <h3>Formato .{{ formatGroup.format }}</h3>
      <div
        v-for="[theme, downloads] in formatGroup.themes"
        :key="theme"
        class="docs-download-theme"
      >
        <h4>{{ theme }}</h4>
        <div class="docs-download-grid">
          <article
            v-for="download in downloads"
            :key="download.fileName"
            class="docs-download-card"
            role="group"
            :aria-label="download.fileName"
            :data-download-file="download.fileName"
          >
            <div class="docs-download-card__content">
              <strong>{{ downloadTitle(download) }}</strong>
              <code>docs/{{ download.fileName }}</code>
            </div>
            <div class="docs-download-card__actions">
              <button
                type="button"
                @click="downloadDocumentationFile(download)"
              >
                <PhDownloadSimple :size="16" aria-hidden="true" />
                Download
              </button>
              <button
                v-if="downloadFormat(download) !== 'md'"
                type="button"
                class="docs-open-copy-button"
                @click="openDocumentationFile(download)"
              >
                <PhFolderOpen :size="16" aria-hidden="true" />
                Open copy
              </button>
            </div>
          </article>
        </div>
      </div>
    </div>
  </section>
</template>
