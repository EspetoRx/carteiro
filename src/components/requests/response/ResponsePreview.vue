<script setup lang="ts">
import { toRef } from "vue";
import { responseFileName } from "../../../utils/requests/responseFiles";
import type { HttpResponsePayload } from "../../../types/requests/http";
import type { ResponsePanelState } from "../../../composables/requests/response/useResponsePanel";
const props = defineProps<{ panel: ResponsePanelState; response: HttpResponsePayload }>();
const previewFrame = toRef(props.panel, "previewFrame");
</script>

<template>
  <div class="preview-container">
    <template v-if="panel.responseIsBinary && !panel.htmlCanPreview">
      <img
        v-if="panel.binaryMimeType.startsWith('image/')"
        :src="panel.binaryPreviewUrl"
        class="binary-image-preview"
        :alt="responseFileName(response, 'response')"
      />
      <iframe
        v-else-if="panel.binaryMimeType === 'application/pdf'"
        :src="panel.binaryPreviewUrl"
        class="binary-pdf-preview"
        :title="responseFileName(response, 'response')"
      />
    </template>
    <template v-else>
      <div class="preview-warning">
        💡 <strong>Nota:</strong> O modo Preview renderiza o HTML retornado.
        Sites externos complexos bloqueiam iframes ou falham ao carregar
        assets externos.
      </div>
      <iframe
        ref="previewFrame"
        :src="panel.previewSrcDoc"
        class="preview-iframe"
        sandbox="allow-scripts allow-same-origin"
      />
    </template>
  </div>
</template>
