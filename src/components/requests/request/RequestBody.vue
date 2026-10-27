<script setup lang="ts">
import { VueMonacoEditor } from "@guolao/vue-monaco-editor";
import { supportsRequestBody, type HttpMethod } from "../../../types/requests/http";
import type { RequestPanelState } from "../../../composables/requests/request/useRequestPanel";
defineProps<{ panel: RequestPanelState; method: HttpMethod }>();
</script>

<template>
  <!-- Uso de v-show para não destruir o Monaco Editor ao trocar de abas -->
  <div
    v-show="panel.activeTab === 'body' && supportsRequestBody(method)"
    class="body-container"
  >
    <div class="body-types">
      <label>
        <input type="radio" value="json" v-model="panel.bodyType" /> JSON
      </label>
      <label>
        <input type="radio" value="text" v-model="panel.bodyType" /> Text
      </label>
      <label>
        <input type="radio" value="urlencoded" v-model="panel.bodyType" />
        URL-Encoded
      </label>
    </div>

    <div class="editor-wrapper">
      <VueMonacoEditor
        v-model:value="panel.reqBody"
        :language="panel.bodyType === 'json' ? 'json' : 'plaintext'"
        :theme="panel.editorTheme"
        @before-mount="panel.prepareEditorTheme"
        @mount="panel.handleEditorMount"
        :options="{
          automaticLayout: true,
          minimap: { enabled: false },
          fontSize: 13,
          scrollBeyondLastLine: false,
          lineNumbers: 'on',
          tabSize: 2,
          formatOnPaste: true,
          formatOnType: true,
        }"
      />
    </div>
  </div>
</template>
