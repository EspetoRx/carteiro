<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId } from "vue";
import { isTauri } from "@tauri-apps/api/core";
import { VueMonacoEditor } from "@guolao/vue-monaco-editor";
import { PhFileArrowUp, PhPlus, PhTrash } from "@phosphor-icons/vue";
import {
  supportsRequestBody,
  type BodyType,
  type HttpMethod,
} from "../../../types/requests/http";
import {
  createMultipartBody,
  isMultipartBody,
  parseMultipartBody,
  type MultipartPart,
} from "../../../utils/requests/requestBody";
import { open, readFileData } from "../../../utils/files/fileSystem";
import type { RequestPanelState } from "../../../composables/requests/request/useRequestPanel";
import { useI18n } from "../../../i18n";
const props = defineProps<{ panel: RequestPanelState; method: HttpMethod }>();
const { t } = useI18n();
const bodyId = `body-${useId()}`;
const bodyTypes: BodyType[] = ["json", "text", "urlencoded", "multipart"];
const editorLoaded = ref(false);
const editorLoadTimedOut = ref(false);
let editorLoadTimer: ReturnType<typeof setTimeout> | undefined;

function handleEditorMount(
  ...args: Parameters<RequestPanelState["handleEditorMount"]>
) {
  editorLoaded.value = true;
  editorLoadTimedOut.value = false;
  clearTimeout(editorLoadTimer);
  props.panel.handleEditorMount(...args);
}

onMounted(() => {
  editorLoadTimer = setTimeout(() => {
    if (!editorLoaded.value) editorLoadTimedOut.value = true;
  }, 10_000);
});

onBeforeUnmount(() => clearTimeout(editorLoadTimer));

const multipartParts = computed(() => {
  if (!isMultipartBody(props.panel.reqBody)) return [];
  try {
    return parseMultipartBody(props.panel.reqBody);
  } catch {
    return [];
  }
});

const jsonError = computed(() => {
  if (props.panel.bodyType !== "json" || !props.panel.reqBody.trim()) return "";
  if (/\{\{\s*[^{}]+\s*\}\}/.test(props.panel.reqBody)) return "";
  try {
    JSON.parse(props.panel.reqBody);
    return "";
  } catch (error) {
    return error instanceof Error ? error.message : "Invalid JSON.";
  }
});

function selectBodyType(type: BodyType) {
  if (props.panel.bodyType === type) return;
  props.panel.bodyDrafts[props.panel.bodyType] = props.panel.reqBody;
  const savedBody = props.panel.bodyDrafts[type];
  const nextBody =
    savedBody ?? (type === "multipart" ? createMultipartBody([]) : "");
  props.panel.bodyType = type;
  props.panel.bodyDrafts[type] = nextBody;
  props.panel.reqBody = nextBody;
}

function handleBodyTypeKeydown(event: KeyboardEvent, currentType: BodyType) {
  const currentIndex = bodyTypes.indexOf(currentType);
  let nextIndex: number | undefined;

  if (event.key === "ArrowRight" || event.key === "ArrowDown") {
    nextIndex = (currentIndex + 1) % bodyTypes.length;
  } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
    nextIndex = (currentIndex - 1 + bodyTypes.length) % bodyTypes.length;
  } else if (event.key === "Home") {
    nextIndex = 0;
  } else if (event.key === "End") {
    nextIndex = bodyTypes.length - 1;
  }

  if (nextIndex === undefined) return;
  event.preventDefault();
  selectBodyType(bodyTypes[nextIndex]);
  (event.currentTarget as HTMLElement)
    .parentElement
    ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[nextIndex]
    ?.focus();
}

function updatePart(index: number, patch: Partial<MultipartPart>) {
  const parts = [...multipartParts.value];
  parts[index] = { ...parts[index], ...patch } as MultipartPart;
  props.panel.reqBody = createMultipartBody(parts);
}

function addField() {
  props.panel.reqBody = createMultipartBody([
    ...multipartParts.value,
    { kind: "field", name: "", value: "", enabled: true },
  ]);
}

function addFile() {
  props.panel.reqBody = createMultipartBody([
    ...multipartParts.value,
    {
      kind: "file",
      name: "",
      filename: "",
      contentType: "application/octet-stream",
      dataBase64: "",
      enabled: true,
    },
  ]);
}

function removePart(index: number) {
  props.panel.reqBody = createMultipartBody(
    multipartParts.value.filter((_, itemIndex) => itemIndex !== index),
  );
}

function encodeBase64(bytes: Uint8Array) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

async function selectFile(index: number) {
  const selected = await open({ multiple: false });
  if (!selected) return;
  const path = Array.isArray(selected) ? selected[0] : selected;
  if (!path) return;
  const file = await readFileData(path);
  const pathSegments = path.split(/[/\\]/);
  const filename = pathSegments[pathSegments.length - 1];
  if (!filename) throw new Error(`Unable to determine the selected filename: ${path}`);
  updatePart(index, {
    filename,
    contentType: file.contentType,
    dataBase64: encodeBase64(file.bytes),
  });
}

async function selectBrowserFile(index: number, event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  updatePart(index, {
    filename: file.name,
    contentType: file.type || "application/octet-stream",
    dataBase64: encodeBase64(new Uint8Array(await file.arrayBuffer())),
  });
}
</script>

<template>
  <!-- Uso de v-show para não destruir o Monaco Editor ao trocar de abas -->
  <div
    v-show="panel.activeTab === 'body' && supportsRequestBody(method)"
    class="body-container"
  >
    <div
      class="body-types"
      role="tablist"
      :aria-label="t('request.body.type')"
    >
      <button
        v-for="type in bodyTypes"
        :key="type"
        type="button"
        role="tab"
        :data-body-type="type"
        :id="`${bodyId}-tab-${type}`"
        :aria-controls="`${bodyId}-panel`"
        :aria-selected="panel.bodyType === type"
        :tabindex="panel.bodyType === type ? 0 : -1"
        :class="{ active: panel.bodyType === type }"
        @click="selectBodyType(type)"
        @keydown="handleBodyTypeKeydown($event, type)"
      >
        {{ type === "urlencoded" ? "URL-Encoded" : type === "multipart" ? "Multipart" : type === "json" ? "JSON" : "Text" }}
      </button>
    </div>

    <div class="body-content-panel" :id="`${bodyId}-panel`" role="tabpanel" tabindex="0" :aria-labelledby="`${bodyId}-tab-${panel.bodyType}`">
      <div v-if="panel.bodyType === 'multipart'" class="multipart-form">
        <p class="body-help">
          {{ t("request.body.multipart.description") }}
        </p>
        <div
          v-for="(part, index) in multipartParts"
          :key="index"
          class="multipart-part"
        >
        <button
          type="button"
          class="multipart-enabled"
          role="switch"
          :aria-checked="part.enabled"
          :aria-label="
            t('request.body.multipart.send', {
              item:
                part.name ||
                t(
                  part.kind === 'file'
                    ? 'request.body.multipart.file'
                    : 'request.body.multipart.field',
                ),
            })
          "
          @click="updatePart(index, { enabled: !part.enabled })"
        >
          <span class="multipart-switch-track" aria-hidden="true">
            <span class="multipart-switch-thumb"></span>
          </span>
        </button>
        <input
          :id="`multipart-field-name-${index}`"
          class="multipart-name"
          :aria-label="t('request.body.multipart.nameLabel')"
          :value="part.name"
          :placeholder="t('request.body.multipart.namePlaceholder')"
          @input="updatePart(index, { name: ($event.target as HTMLInputElement).value })"
        />
        <template v-if="part.kind === 'field'">
          <input
            :id="`multipart-field-value-${index}`"
            class="multipart-value"
            :aria-label="t('request.body.multipart.valueLabel')"
            :value="part.value"
            :placeholder="t('request.body.multipart.valuePlaceholder')"
            @input="updatePart(index, { value: ($event.target as HTMLInputElement).value })"
          />
        </template>
        <template v-else>
          <div
            :id="`multipart-file-container-${index}`"
            class="multipart-file-input"
          >
            <button
              v-if="isTauri()"
              type="button"
              :id="`multipart-file-input-${index}`"
              :aria-label="
                t('request.body.multipart.selectFile', {
                  name:
                    part.name || t('request.body.multipart.genericField'),
                })
              "
              class="multipart-file-select"
              @click="selectFile(index)"
            >
              {{ t("request.body.multipart.browse") }}
            </button>
            <span
              v-if="isTauri()"
              class="multipart-file-name"
              :title="
                part.filename || t('request.body.multipart.noFile')
              "
            >
              {{ part.filename || t("request.body.multipart.noFile") }}
              <span v-if="part.filename" class="multipart-file-type">· {{ part.contentType }}</span>
            </span>
            <input
              v-else
              :id="`multipart-file-input-${index}`"
              type="file"
              :aria-label="
                t('request.body.multipart.selectFile', {
                  name:
                    part.name || t('request.body.multipart.genericField'),
                })
              "
              @change="selectBrowserFile(index, $event)"
            />
          </div>
        </template>
        <button
          type="button"
          class="multipart-remove"
          :aria-label="
            t('request.body.multipart.remove', {
              item:
                part.name ||
                t(
                  part.kind === 'file'
                    ? 'request.body.multipart.file'
                    : 'request.body.multipart.field',
                ),
            })
          "
          :title="t('request.body.multipart.removeTitle')"
          @click="removePart(index)"
        >
          <PhTrash :size="16" aria-hidden="true" />
        </button>
        </div>
        <div class="multipart-actions">
          <button type="button" @click="addField">
            <PhPlus :size="15" aria-hidden="true" />
            {{ t("request.body.multipart.addField") }}
          </button>
          <button type="button" @click="addFile">
            <PhFileArrowUp :size="22" aria-hidden="true" />
            {{ t("request.body.multipart.addFile") }}
          </button>
        </div>
      </div>

      <div v-else class="editor-wrapper">
        <VueMonacoEditor
          v-model:value="panel.reqBody"
          :language="panel.bodyType === 'json' ? 'json' : 'plaintext'"
          :theme="panel.editorTheme"
          @before-mount="panel.prepareEditorTheme"
          @mount="handleEditorMount"
          :options="{
            automaticLayout: true,
            minimap: { enabled: false },
            fontSize: 13,
            ariaLabel: t('editor.body'),
            tabFocusMode: true,
            accessibilitySupport: 'auto',
            scrollBeyondLastLine: false,
            lineNumbers: 'on',
            tabSize: 2,
            formatOnPaste: true,
            formatOnType: true,
          }"
        />
        <div
          v-if="editorLoadTimedOut"
          class="request-body-editor-fallback"
          role="group"
          :aria-label="t('request.body.type')"
        >
          <p role="status">{{ t("request.body.editorLoadFailed") }}</p>
          <textarea
            v-model="panel.reqBody"
            class="request-body-editor-fallback-input"
            :aria-label="t('editor.body')"
            spellcheck="false"
          />
        </div>
      </div>
    </div>
    <p v-if="jsonError" class="body-validation-error" role="alert">
      Invalid JSON: {{ jsonError }}
    </p>
  </div>
</template>
