<script setup lang="ts">
import { PhQuestionMark } from "@phosphor-icons/vue";
import { VueMonacoEditor } from "@guolao/vue-monaco-editor";

import { useI18n } from "../../../i18n";
import type { RequestPanelState } from "../../../composables/requests/request/useRequestPanel";
import type { RequestPanelProps, RequestPanelEmit } from "../../../types/requests/request";
const { t } = useI18n();

defineProps<{ panel: RequestPanelState; response: RequestPanelProps["response"]; loading: boolean }>();
const emit = defineEmits<RequestPanelEmit>();
</script>

<template>
  <div v-if="panel.activeTab === 'script'" class="tests-container script-container">
    <div class="tests-toolbar">
      <label class="script-type-selector">
        <span>{{ t("request.scriptType") }}</span>
        <select v-model="panel.scriptType">
          <option value="pre-request">
            {{ t("request.preRequestScript") }}
          </option>
          <option value="post-response">
            {{ t("request.postResponseScript") }}
          </option>
        </select>
      </label>
      <div class="post-request-actions">
        <button
          v-if="panel.scriptType === 'post-response'"
          class="post-request-run-button"
          type="button"
          :disabled="!response || loading"
          @click="emit('run-post-request-script')"
        >
          {{ t("request.runScript") }}
        </button>
        <button
          class="test-help-button"
          :title="
            panel.scriptType === 'pre-request'
              ? t('request.preRequestHelpTitle')
              : t('request.postRequestHelpTitle')
          "
          :aria-label="
            panel.scriptType === 'pre-request'
              ? t('request.preRequestHelpTitle')
              : t('request.postRequestHelpTitle')
          "
          @click="
            panel.scriptType === 'pre-request'
              ? (panel.isPreScriptHelpOpen = true)
              : (panel.isPostScriptHelpOpen = true)
          "
        >
          <PhQuestionMark :size="12" weight="bold"></PhQuestionMark>
        </button>
      </div>
    </div>
    <div
      v-if="panel.scriptType === 'pre-request'"
      class="test-editor-wrapper"
    >
      <VueMonacoEditor
        v-model:value="panel.preRequestScript"
        @mount="panel.highlightEditor"
        language="javascript"
        :theme="panel.editorTheme"
        @before-mount="panel.prepareEditorTheme"
        :options="{
          automaticLayout: true,
          minimap: { enabled: false },
          fontSize: 13,
          lineNumbers: 'on',
          scrollBeyondLastLine: false,
          tabSize: 2,
          insertSpaces: true,
          wordWrap: 'on',
          bracketPairColorization: { enabled: true },
          suggest: { showWords: true },
        }"
      />
    </div>
    <template v-else>
      <div class="test-editor-wrapper post-request-editor-wrapper">
        <VueMonacoEditor
          v-model:value="panel.postRequestScript"
          @mount="panel.highlightEditor"
          language="javascript"
          :theme="panel.editorTheme"
          @before-mount="panel.prepareEditorTheme"
          :options="{
            automaticLayout: true,
            minimap: { enabled: false },
            fontSize: 13,
            lineNumbers: 'on',
            scrollBeyondLastLine: false,
            tabSize: 2,
            insertSpaces: true,
            wordWrap: 'on',
            bracketPairColorization: { enabled: true },
            suggest: { showWords: true },
          }"
        />
      </div>
    </template>
  </div>

  <div v-if="panel.activeTab === 'tests'" class="tests-container">
    <div class="tests-toolbar">
      <span>Test script</span>
      <button
        class="test-help-button"
        title="Test script reference"
        aria-label="Open test script reference"
        @click="panel.isTestHelpOpen = true"
      >
        <PhQuestionMark :size="12" weight="bold"></PhQuestionMark>
      </button>
    </div>
    <div class="test-editor-wrapper">
      <VueMonacoEditor
        v-model:value="panel.testScript"
        @mount="panel.highlightEditor"
        language="javascript"
        :theme="panel.editorTheme"
        @before-mount="panel.prepareEditorTheme"
        :options="{
          automaticLayout: true,
          minimap: { enabled: false },
          fontSize: 13,
          lineNumbers: 'on',
          scrollBeyondLastLine: false,
          tabSize: 2,
          insertSpaces: true,
          wordWrap: 'on',
          bracketPairColorization: { enabled: true },
          suggest: { showWords: true },
        }"
      />
    </div>
  </div>
</template>
