<!-- src/components/sidebar/FlowEditor.vue -->
<script setup lang="ts">
import { ref, watch, computed } from "vue";
import type { Flow, FlowStep } from "../../types/flow";
import type { Workspace, SavedRequest, Folder } from "../../types/sidebar";
import { VueDraggableNext as Draggable } from "vue-draggable-next";
import { useFlowRunner } from "../../composables/useFlowRunner";
import { save, ask, message, writeTextFile, isBrowserPath } from "../../utils/fileSystem";
import { VueMonacoEditor } from "@guolao/vue-monaco-editor";
import { useEnvironmentHighlighting } from "../../composables/useEnvironmentHighlighting";
import { useCodeEditorTheme } from "../../composables/useCodeEditorTheme";
import {
  PhArrowDown,
  PhCopy,
  PhDotsSixVertical,
  PhExport,
  PhFloppyDisk,
  PhPlus,
  PhTrash,
  PhX,
} from "@phosphor-icons/vue";
import type { HttpResponsePayload } from "../../types/http";
import {
  downloadResponseFile,
  isBinaryResponse,
  responseBytes,
  responseFileName,
  responseMimeType,
} from "../../utils/responseFiles";

const props = defineProps<{
  flow: Flow;
  workspace: Workspace;
  isRunning: boolean;
  currentRun: any;
  availableRequests: (SavedRequest & { folderPath?: string })[];
}>();

const emit = defineEmits<{
  (e: "execute"): void;
  (e: "pause-resume"): void;
  (e: "stop"): void;
  (e: "export"): void;
  (e: "save-results"): void;
  (e: "clear-results"): void;
  (e: "delete"): void;
  (e: "update:steps", steps: FlowStep[]): void;
}>();

const { setRun } = useFlowRunner();
const { highlightEditor } = useEnvironmentHighlighting();
const draggableSteps = ref<FlowStep[]>([]);
const isDragging = ref(false);

const { editorTheme, prepareEditorTheme } = useCodeEditorTheme();

watch(
  () => props.flow,
  (newFlow) => {
    if (newFlow) {
      draggableSteps.value = newFlow.steps
        ? newFlow.steps.map((step) => ({
            ...step,
            delayMs: Number.isFinite(Number(step.delayMs))
              ? Math.max(0, Number(step.delayMs))
              : 0,
            repeat: Number.isFinite(Number(step.repeat))
              ? Math.max(1, Math.floor(Number(step.repeat)))
              : 1,
            postRequestScript: step.postRequestScript || "",
          }))
        : [];
      setRun(newFlow.lastRun || null);
    }
  },
  { immediate: true, deep: true },
);

function handleDragStart(event: any) {
  isDragging.value = true;
}

function handleDragEnd(event: any) {
  isDragging.value = false;
  document.body.classList.remove("flows-dragging");
  emit("update:steps", [...draggableSteps.value]);
}

function handleSelectMouseDown(event: MouseEvent, _stepId: string) {
  event.stopPropagation();
}

function handleSelectClick(event: MouseEvent, _stepId: string) {
  event.stopPropagation();
}

function handleSelectChange(event: Event, _stepId: string) {
  const target = event.target as HTMLSelectElement;
  console.log("[FlowSelect DEBUG] New value:", target?.value);
}

const enhancedAvailableRequests = computed(() => {
  const ws = props.workspace;
  if (!ws || !ws.folders || !ws.requests) return props.availableRequests;

  const folderMap = new Map<string, Folder>();
  ws.folders.forEach((f) => folderMap.set(f.id, f));

  function getFolderPath(folderId: string | null | undefined): string {
    if (!folderId) return "";
    const folder = folderMap.get(folderId);
    if (!folder) return "";

    const parentPath = getFolderPath(folder.parentId);
    return parentPath ? `${parentPath}/${folder.name}` : folder.name;
  }

  return props.availableRequests.map((req) => {
    const rawPath = getFolderPath(req.folderId);
    const formattedPath = rawPath ? `/${rawPath}/${req.name}` : `/${req.name}`;

    return {
      ...req,
      folderPath: formattedPath,
    };
  });
});

function handleRequestChange(step: FlowStep) {
  const selectedReq = props.availableRequests.find(
    (r) => r.id === step.requestId,
  ) as any;

  if (selectedReq) {
    // Se o pre-request do passo estiver vazio, herda da request da collection
    if (
      selectedReq.preRequestScript &&
      (!step.preRequestScript || step.preRequestScript.trim() === "")
    ) {
      step.preRequestScript = selectedReq.preRequestScript;
    }
    // Se o testScript do passo estiver vazio, herda da request da collection
    if (
      selectedReq.testScript &&
      (!step.testScript || step.testScript.trim() === "")
    ) {
      step.testScript = selectedReq.testScript;
    }
    if (
      selectedReq.postRequestScript &&
      (!step.postRequestScript || step.postRequestScript.trim() === "")
    ) {
      step.postRequestScript = selectedReq.postRequestScript;
    }
  }
  emit("update:steps", [...draggableSteps.value]);
}

function updateStepControls() {
  emit("update:steps", [...draggableSteps.value]);
}

function normalizeStepControls(step: FlowStep) {
  const delay = Number(step.delayMs);
  step.delayMs = Number.isFinite(delay) ? Math.max(0, delay) : 0;
  const repeat = Number(step.repeat);
  step.repeat = Number.isFinite(repeat) ? Math.max(1, Math.floor(repeat)) : 1;
  updateStepControls();
}

function addStep() {
  const firstReq = props.availableRequests[0] as any;
  const newStep: FlowStep & { repeat?: number } = {
    id: `flow-step-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
    requestId: firstReq?.id || "",
    delayMs: 0,
    // Herda os scripts da collection caso existam na primeira requisição
    preRequestScript: firstReq?.preRequestScript || "",
    testScript: firstReq?.testScript || "",
    postRequestScript: firstReq?.postRequestScript || "",
    repeat: 1,
  };
  draggableSteps.value.push(newStep);
  emit("update:steps", [...draggableSteps.value]);
}

function removeStep(index: number) {
  draggableSteps.value.splice(index, 1);
  emit("update:steps", [...draggableSteps.value]);
}

function duplicateStep(index: number) {
  const original = draggableSteps.value[index];
  if (!original) return;

  const duplicated: FlowStep = {
    ...original,
    id: `flow-step-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
  };

  draggableSteps.value.splice(index + 1, 0, duplicated);
  emit("update:steps", [...draggableSteps.value]);
}

const enrichedResults = computed(() => {
  if (!props.currentRun?.results) return [];
  const counts: Record<string, number> = {};
  return props.currentRun.results.map((result: any) => {
    counts[result.stepId] = (counts[result.stepId] || 0) + 1;
    return {
      ...result,
      repeatIndex: counts[result.stepId],
    };
  });
});

function flowResponseName(result: any) {
  const request = flowResponseRequest(result);
  return request?.name || `flow-response-${result.repeatIndex || 1}`;
}

function flowResponseRequest(result: any) {
  return props.workspace.requests.find(
    (item) => item.id === result.requestId,
  );
}

function requestForStep(step: FlowStep) {
  return enhancedAvailableRequests.value.find(
    (request) => request.id === step.requestId,
  );
}

function flowResponsePreviewUrl(response: HttpResponsePayload) {
  if (!response.body_base64) return "";
  return `data:${responseMimeType(response) || "application/octet-stream"};base64,${response.body_base64}`;
}

function flowResponseSize(response: HttpResponsePayload) {
  const size = response.body_size ?? responseBytes(response).byteLength;
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(2)} MB`;
}

async function downloadFlowResponse(
  response: HttpResponsePayload,
  name: string,
) {
  try {
    await downloadResponseFile(response, name);
  } catch (error) {
    console.error("Unable to download flow response:", error);
    alert("Could not download the flow response file.");
  }
}

async function handleSaveResultsCustom() {
  try {
    if (!props.currentRun || !props.currentRun.results) return;

    const filePath = await save({
      title: "Save Flow Results",
      defaultPath: `${props.flow.name || "flow-results"}-results.json`,
      filters: [
        {
          name: "JSON Files",
          extensions: ["json"],
        },
      ],
    });

    if (!filePath) return;
    const dataToSave = JSON.stringify(props.currentRun, null, 2);
    await writeTextFile(filePath, dataToSave);
  } catch (error) {
    console.error("Error saving results file:", error);
    await message(`Could not save flow results: ${error instanceof Error ? error.message : String(error)}`, { kind: "error" });
  }
}

async function handleExportFlowCustom() {
  try {
    if (!props.flow) return;

    const replaceEnv = await ask(
      "Do you want to export replacing environment variables with their current values?",
      {
        title: "Export Flow (.cflw)",
        kind: "info",
      },
    );

    let flowToExport = JSON.parse(JSON.stringify(props.flow));
    const envVariables = (props.workspace as any)?.environments || {};

    const replaceVariablesText = (text: string) => {
      if (!text) return text;
      let modified = text;
      for (const [key, val] of Object.entries(envVariables)) {
        const regex = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, "g");
        if (replaceEnv) {
          modified = modified.replace(regex, String(val));
        } else {
          modified = modified.replace(regex, `{{${key}}}`);
        }
      }
      return modified;
    };

    if (flowToExport.steps) {
      flowToExport.steps = flowToExport.steps.map((step: any) => ({
        ...step,
        preRequestScript: replaceVariablesText(step.preRequestScript),
        testScript: replaceVariablesText(step.testScript),
        postRequestScript: replaceVariablesText(step.postRequestScript || ""),
      }));
    }

    const filePath = await save({
      title: "Export Flow",
      defaultPath: `${props.flow.name || "my-flow"}.cflw`,
      filters: [
        {
          name: "Carteiro Flow",
          extensions: ["cflw"],
        },
      ],
    });

    if (!filePath) return;

    const finalPath = !isBrowserPath(filePath) && !filePath.toLowerCase().endsWith(".cflw")
      ? `${filePath}.cflw`
      : filePath;
    const dataToSave = JSON.stringify(flowToExport, null, 2);
    await writeTextFile(finalPath, dataToSave);
  } catch (error) {
    console.error("Error exporting flow:", error);
    await message(`Could not export flow: ${error instanceof Error ? error.message : String(error)}`, { kind: "error" });
  }
}

</script>

<template>
  <section class="flow-editor" :class="{ 'flows-shell--dragging': isDragging }">
    <div class="flow-title-row">
      <input v-model="flow.name" aria-label="Flow name" />

      <label class="flow-delay-control inline-delay">
        <span>Global delay</span>
        <input
          v-model.number="flow.globalDelayMs"
          type="number"
          min="0"
          step="100"
        />
        <span>ms</span>
      </label>

      <div class="flow-run-actions-inline">
        <button
          class="flow-run-button"
          :disabled="isRunning"
          @click="$emit('execute')"
        >
          Run flow
        </button>
        <button
          v-if="isRunning"
          class="flow-secondary-button"
          @click="$emit('pause-resume')"
        >
          {{ currentRun?.status === "paused" ? "Resume" : "Hold" }}
        </button>
        <button
          v-if="isRunning"
          class="flow-secondary-button"
          @click="$emit('stop')"
        >
          Stop
        </button>
      </div>
      <button
        class="flow-icon-button"
        aria-label="Export flow"
        title="Export Flow as .clow"
        @click="handleExportFlowCustom"
      >
        <PhExport :size="16" weight="regular" />
      </button>

      <button
        v-if="currentRun && currentRun.results && currentRun.results.length > 0"
        class="flow-icon-button"
        aria-label="Save flow results"
        title="Save results as JSON"
        @click="handleSaveResultsCustom"
      >
        <PhFloppyDisk :size="16" weight="regular" />
      </button>

      <button
        v-if="currentRun && currentRun.results && currentRun.results.length > 0"
        class="flow-icon-button danger"
        aria-label="Clear run results"
        title="Clear run results"
        @click="$emit('clear-results')"
      >
        <PhX :size="16" weight="regular" />
      </button>
    </div>

    <div class="flow-builder-container">
      <div class="flow-builder-column">
        <div class="flow-builder-header-row">
          <div class="flow-builder-title">
            Flow Steps ({{ draggableSteps.length || 0 }})
          </div>
          <button class="flow-action-button" title="Add Step" @click="addStep">
            <PhPlus :size="14" weight="regular" />
            Add Step
          </button>
        </div>

        <Draggable
          v-model="draggableSteps"
          class="force-visible-list"
          item-key="id"
          :animation="150"
          ghost-class="flow-step--ghost"
          chosen-class="flow-step--chosen"
          drag-class="flow-step--dragging"
          :fallback-on-body="true"
          :force-fallback="true"
          :fallback-tolerance="3"
          :handle="'.step-drag-handle'"
          @start="handleDragStart"
          @end="handleDragEnd"
        >
          <div
            v-for="(step, index) in draggableSteps"
            :key="step.id"
            class="flow-step"
            :class="{
              running: currentRun?.currentStepId === step.id,
              failed: currentRun?.results?.find(
                (result: any) => result.stepId === step.id,
              )?.error,
              'step-success-highlight': currentRun?.results?.some(
                (result: any) =>
                  result.stepId === step.id &&
                  result.response &&
                  result.response.status >= 200 &&
                  result.response.status < 300 &&
                  !result.error,
              ),
              'step-error-highlight': currentRun?.results?.some(
                (result: any) =>
                  result.stepId === step.id &&
                  (result.error ||
                    (result.response && result.response.status >= 400)),
              ),
            }"
          >
            <div class="flow-step-header">
              <span class="step-drag-handle" title="Drag to reorder">
                <PhDotsSixVertical :size="16" weight="regular" />
              </span>
              <span class="step-index">#{{ index + 1 }}</span>
              <span
                v-if="requestForStep(step)"
                class="flow-method-badge"
                :class="(requestForStep(step)?.method || 'GET').toLowerCase()"
              >
                {{ requestForStep(step)?.method || "GET" }}
              </span>
              <select
                v-model="step.requestId"
                class="flow-request-select"
                @mousedown.stop="handleSelectMouseDown($event, step.id)"
                @click.stop="handleSelectClick($event, step.id)"
                @change="
                  handleSelectChange($event, step.id);
                  handleRequestChange(step);
                "
              >
                <option
                  v-for="req in enhancedAvailableRequests"
                  :key="req.id"
                  :value="req.id"
                >
                  [{{ req.method || "GET" }}]
                  {{ req.folderPath || `/${req.name}` }}
                </option>
              </select>
              <button
                class="flow-step-action"
                aria-label="Duplicate step"
                title="Duplicate step"
                @click="duplicateStep(index)"
              >
                <PhCopy :size="14" weight="regular" />
              </button>
              <button
                class="flow-step-action danger"
                aria-label="Remove step"
                title="Remove step"
                @click="removeStep(index)"
              >
                <PhTrash :size="14" weight="regular" />
              </button>
            </div>

            <div class="step-controls-row">
              <label class="flow-delay-control step-delay">
                <span>Pre delay</span>
                <input
                  v-model.number="step.delayMs"
                  type="number"
                  min="0"
                  step="100"
                  @input="updateStepControls"
                  @change="normalizeStepControls(step)"
                />
                <span>ms</span>
              </label>

              <label class="flow-delay-control step-repeat">
                <span>Repeat</span>
                <input
                  v-model.number="step.repeat"
                  type="number"
                  min="1"
                  step="1"
                  placeholder="1"
                  @input="updateStepControls"
                  @change="normalizeStepControls(step)"
                />
              </label>
            </div>

            <details class="flow-step-scripts">
              <summary>Scripts</summary>
              <div class="script-editor-group">
                <label>Pre-request</label>
                <div
                  class="editor-wrapper"
                  style="height: 120px; margin-top: 4px"
                >
                  <VueMonacoEditor
                    v-model:value="step.preRequestScript"
                    @mount="highlightEditor"
                    language="javascript"
                    :theme="editorTheme"
                    @before-mount="prepareEditorTheme"
                    :options="{
                      automaticLayout: true,
                      minimap: { enabled: false },
                      fontSize: 12,
                      lineNumbers: 'on',
                      scrollBeyondLastLine: false,
                      tabSize: 2,
                      insertSpaces: true,
                      wordWrap: 'on',
                    }"
                    @change="emit('update:steps', [...draggableSteps])"
                  />
                </div>
              </div>
              <div class="script-editor-group" style="margin-top: 8px">
                <label>Post-response</label>
                <div
                  class="editor-wrapper"
                  style="height: 120px; margin-top: 4px"
                >
                  <VueMonacoEditor
                    v-model:value="step.postRequestScript"
                    @mount="highlightEditor"
                    language="javascript"
                    :theme="editorTheme"
                    @before-mount="prepareEditorTheme"
                    :options="{
                      automaticLayout: true,
                      minimap: { enabled: false },
                      fontSize: 12,
                      lineNumbers: 'on',
                      scrollBeyondLastLine: false,
                      tabSize: 2,
                      insertSpaces: true,
                      wordWrap: 'on',
                    }"
                    @change="emit('update:steps', [...draggableSteps])"
                  />
                </div>
              </div>
              <div class="script-editor-group" style="margin-top: 8px">
                <label>Tests</label>
                <div
                  class="editor-wrapper"
                  style="height: 120px; margin-top: 4px"
                >
                  <VueMonacoEditor
                    v-model:value="step.testScript"
                    @mount="highlightEditor"
                    language="javascript"
                    :theme="editorTheme"
                    @before-mount="prepareEditorTheme"
                    :options="{
                      automaticLayout: true,
                      minimap: { enabled: false },
                      fontSize: 12,
                      lineNumbers: 'on',
                      scrollBeyondLastLine: false,
                      tabSize: 2,
                      insertSpaces: true,
                      wordWrap: 'on',
                    }"
                    @change="emit('update:steps', [...draggableSteps])"
                  />
                </div>
              </div>
            </details>
          </div>

          <div
            v-if="!draggableSteps || draggableSteps.length === 0"
            class="flow-drop-hint"
          >
            No steps added yet. Click "+ Add Step" to build your flow.
          </div>
        </Draggable>
      </div>

      <div class="flow-builder-column responses-column">
        <div class="flow-builder-header-row">
          <div class="flow-builder-title">Execution Responses &amp; Logs</div>
        </div>
        <div class="force-visible-list response-output-container">
          <div
            v-if="
              !currentRun ||
              !currentRun.results ||
              currentRun.results.length === 0
            "
            class="flows-empty"
          >
            Run the flow to inspect execution responses here.
          </div>

          <div
            v-for="result in enrichedResults"
            :key="
              result.stepId +
              '-' +
              result.repeatIndex +
              '-' +
              (result.durationMs || 0)
            "
            class="flow-step-output-card"
            :class="{
              'success-highlight':
                result.response &&
                result.response.status >= 200 &&
                result.response.status < 300 &&
                !result.error,
              'error-highlight':
                result.error ||
                (result.response && result.response.status >= 400),
            }"
          >
            <div class="output-card-header">
              <span class="output-step-name">
                <span
                  v-if="flowResponseRequest(result)"
                  class="flow-method-badge"
                  :class="
                    (flowResponseRequest(result)?.method || 'GET').toLowerCase()
                  "
                >
                  {{ flowResponseRequest(result)?.method || "GET" }}
                </span>
                {{ flowResponseRequest(result)?.name || `Step ${result.stepId}` }}
                Step ID: {{ result.stepId }}
                <span v-if="result.repeatIndex" class="repeat-tag"
                  >#repeat {{ result.repeatIndex }}</span
                >
              </span>
              <span v-if="result.error" class="status-badge error">
                Error
              </span>
              <span v-else-if="result.response" class="status-badge success">
                {{ result.response.status }} {{ result.response.status_text }}
              </span>
            </div>
            <div v-if="result.error" class="flow-output-error">
              {{ result.error }}
            </div>
            <div v-if="result.response">
              <div class="output-meta-info">
                Duration:
                {{
                  result.durationMs.DurationMs ||
                  result.durationMs.toFixed(0) ||
                  0
                }}
                ms
              </div>
              <div class="flow-response-file-toolbar">
                <span>
                  {{ responseMimeType(result.response) || "text/plain" }}
                  · {{ flowResponseSize(result.response) }}
                </span>
                <button
                  type="button"
                  @click="
                    downloadFlowResponse(
                      result.response,
                      flowResponseName(result),
                    )
                  "
                >
                  <PhArrowDown :size="14" weight="regular" />
                  Download response
                </button>
              </div>
              <div
                v-if="isBinaryResponse(result.response)"
                class="flow-binary-preview"
              >
                <img
                  v-if="responseMimeType(result.response).startsWith('image/')"
                  :src="flowResponsePreviewUrl(result.response)"
                  :alt="
                    responseFileName(result.response, flowResponseName(result))
                  "
                />
                <iframe
                  v-else-if="
                    responseMimeType(result.response) === 'application/pdf'
                  "
                  :src="flowResponsePreviewUrl(result.response)"
                  :title="
                    responseFileName(result.response, flowResponseName(result))
                  "
                />
                <div v-else class="flow-binary-file-label">
                  {{
                    responseFileName(result.response, flowResponseName(result))
                  }}
                  · binary response
                </div>
              </div>
              <div v-if="result.testResult" class="output-tests">
                Tests passed:
                {{
                  result.testResult.assertions?.filter((a: any) => a.passed)
                    .length || 0
                }}
              </div>
              <div
                v-if="result.postRequestResult"
                class="output-post-request"
              >
                <strong>Post-response script</strong>
                <span>
                  {{ result.postRequestResult.durationMs.toFixed(1) }} ms
                </span>
                <div
                  v-if="result.postRequestResult.error"
                  class="output-post-request-error"
                >
                  {{ result.postRequestResult.error }}
                </div>
                <div
                  v-for="(assertion, index) in result.postRequestResult.assertions"
                  :key="`${index}-${assertion.name}`"
                  class="output-post-request-assertion"
                  :class="{ failed: !assertion.passed }"
                >
                  {{ assertion.passed ? "PASS" : "FAIL" }}:
                  {{ assertion.name }}
                  <span v-if="assertion.message">
                    — {{ assertion.message }}
                  </span>
                </div>
                <pre v-if="result.postRequestResult.logs.length">{{
                  result.postRequestResult.logs.join("\n")
                }}</pre>
              </div>
              <pre
                v-if="!isBinaryResponse(result.response)"
                class="response-body-pre"
                >{{ result.response.body }}</pre
              >
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style>
@import "./../../styles/sidebar/flows-panel.css";
</style>
