<script setup lang="ts">
import { PhQuestionMark } from "@phosphor-icons/vue";
import { VueMonacoEditor } from "@guolao/vue-monaco-editor";
import { useId } from "vue";

import { useI18n } from "../../../i18n";
import type { RequestPanelState } from "../../../composables/requests/request/useRequestPanel";
import type { RequestPanelProps, RequestPanelEmit } from "../../../types/requests/request";
const { t } = useI18n();
const scriptId = `script-${useId()}`;

defineProps<{ panel: RequestPanelState; response: RequestPanelProps["response"]; loading: boolean }>();
const emit = defineEmits<RequestPanelEmit>();

const scriptTypes = ["pre-request", "post-response"] as const;

function handleScriptTypeKeydown(
  event: KeyboardEvent,
  panel: RequestPanelState,
  currentType: (typeof scriptTypes)[number],
) {
  const currentIndex = scriptTypes.indexOf(currentType);
  let nextIndex: number | undefined;

  if (event.key === "ArrowRight" || event.key === "ArrowDown") {
    nextIndex = (currentIndex + 1) % scriptTypes.length;
  } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
    nextIndex = (currentIndex - 1 + scriptTypes.length) % scriptTypes.length;
  } else if (event.key === "Home") {
    nextIndex = 0;
  } else if (event.key === "End") {
    nextIndex = scriptTypes.length - 1;
  }

  if (nextIndex === undefined) return;
  event.preventDefault();
  panel.scriptType = scriptTypes[nextIndex];
  const target = event.currentTarget as HTMLButtonElement;
  const tablist = target.closest('[role="tablist"]');
  tablist?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[nextIndex]?.focus();
}
</script>

<template>
  <div v-if="panel.activeTab === 'script'" class="tests-container script-container">
    <div class="tests-toolbar">
      <div
        class="script-type-tabs"
        role="tablist"
        :aria-label="t('request.scriptType')"
      >
        <button
          v-for="type in scriptTypes"
          :key="type"
          type="button"
          role="tab"
          :id="`${scriptId}-tab-${type}`"
          :aria-controls="`${scriptId}-panel`"
          :aria-selected="panel.scriptType === type"
          :tabindex="panel.scriptType === type ? 0 : -1"
          :class="{ active: panel.scriptType === type }"
          @click="panel.scriptType = type"
          @keydown="handleScriptTypeKeydown($event, panel, type)"
        >
          {{
            type === "pre-request"
              ? t("request.preRequestScript")
              : t("request.postResponseScript")
          }}
        </button>
      </div>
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
      :id="`${scriptId}-panel`" role="tabpanel" :aria-labelledby="`${scriptId}-tab-pre-request`"
    >
      <VueMonacoEditor
        v-model:value="panel.preRequestScript"
        @mount="panel.highlightEditor"
        language="javascript"
        :theme="panel.editorTheme"
        @before-mount="panel.prepareEditorTheme"
        :options="{
          ariaLabel: t('request.preRequestScript'),
          tabFocusMode: true,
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
      <div class="test-editor-wrapper post-request-editor-wrapper" :id="`${scriptId}-panel`" role="tabpanel" :aria-labelledby="`${scriptId}-tab-post-response`">
        <VueMonacoEditor
          v-model:value="panel.postRequestScript"
          @mount="panel.highlightEditor"
          language="javascript"
          :theme="panel.editorTheme"
          @before-mount="panel.prepareEditorTheme"
          :options="{
            ariaLabel: t('request.postResponseScript'),
            tabFocusMode: true,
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
      <span>{{ t("request.scriptType") }}</span>
      <button
        class="test-help-button"
        :title="t('request.testHelpTitle')"
        :aria-label="t('request.testHelpTitle')"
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
          ariaLabel: t('request.scriptType'),
          tabFocusMode: true,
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
