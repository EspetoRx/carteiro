<!-- src/components/modals/CreateRequestModal.vue -->
<script setup lang="ts">
import { ref, watch, nextTick } from "vue";
import type { HttpMethod } from "../../types/http";
import type { ProtocolType } from "../../types/protocol";
import { useI18n } from "../../i18n";
import HttpMethodSelect from "../requests/HttpMethodSelect.vue";

const props = withDefaults(
  defineProps<{
    isOpen: boolean;
    initialName?: string;
    initialMethod?: HttpMethod;
    initialProtocol?: ProtocolType;
  }>(),
  {
    initialName: "New Request",
    initialMethod: "GET",
    initialProtocol: "http",
  },
);

const emit = defineEmits<{
  (e: "close"): void;
  (
    e: "confirm",
    payload: {
      name: string;
      method: HttpMethod;
      protocol: ProtocolType;
    },
  ): void;
}>();

const { t } = useI18n();

const name = ref(props.initialName);
const method = ref<HttpMethod>(props.initialMethod);
const protocol = ref<ProtocolType>(props.initialProtocol);
const nameInput = ref<HTMLInputElement | null>(null);

watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      name.value = props.initialName || "New Request";
      method.value = props.initialMethod || "GET";
      protocol.value = props.initialProtocol || "http";
      nextTick(() => {
        nameInput.value?.focus();
        nameInput.value?.select();
      });
    }
  },
  { immediate: true },
);

function onProtocolChange(newProtocol: ProtocolType) {
  protocol.value = newProtocol;
  if (newProtocol === "graphql") {
    method.value = "POST";
  } else if (newProtocol !== "http") {
    method.value = "GET";
  }
}

function handleConfirm() {
  const trimmed = name.value.trim();
  if (!trimmed) return;
  emit("confirm", {
    name: trimmed,
    method: method.value,
    protocol: protocol.value,
  });
  emit("close");
}

function handleClose() {
  emit("close");
}
</script>

<template>
  <div v-if="isOpen" class="save-choice-overlay" @click="handleClose">
    <div class="save-choice-modal create-request-dialog" @click.stop>
      <div class="save-choice-header">
        <h3>{{ t("empty.newRequest") }}</h3>
        <p>{{ t("modal.requestNamePlaceholder") }}</p>
      </div>

      <div class="modal-form-fields" style="margin: 16px 0; display: flex; flex-direction: column; gap: 14px;">
        <div class="field-row" style="display: flex; gap: 12px; align-items: flex-end;">
          <div style="flex: 1; display: flex; flex-direction: column; gap: 6px;">
            <label style="font-size: 13px; font-weight: 500; color: var(--text-muted);">Protocol</label>
            <select
              :value="protocol"
              class="protocol-select modal-select large-select"
              :class="protocol"
              @change="onProtocolChange(($event.target as HTMLSelectElement).value as ProtocolType)"
            >
              <option value="http">HTTP</option>
              <option value="websocket">WebSocket</option>
              <option value="socketio">Socket.IO</option>
              <option value="graphql">GraphQL</option>
              <option value="grpc">gRPC</option>
              <option value="mqtt">MQTT</option>
              <option value="eventstream">SSE (Server-Sent Events)</option>
            </select>
          </div>

          <div v-if="protocol === 'http'" style="width: 140px; display: flex; flex-direction: column; gap: 6px;">
            <label style="font-size: 13px; font-weight: 500; color: var(--text-muted);">{{ t("request.method.select") }}</label>
            <div class="method-select-container">
              <HttpMethodSelect v-model="method" />
            </div>
          </div>
        </div>

        <div class="field-group" style="display: flex; flex-direction: column; gap: 6px;">
          <label style="font-size: 13px; font-weight: 500; color: var(--text-muted);">{{ t("modal.requestNamePlaceholder") }}</label>
          <input
            ref="nameInput"
            type="text"
            v-model="name"
            :placeholder="t('modal.requestNamePlaceholder')"
            class="name-input modal-input"
            @keyup.enter="handleConfirm"
            @keyup.esc="handleClose"
          />
        </div>
      </div>

      <div class="save-choice-actions">
        <button class="save-choice-secondary" @click="handleClose">
          {{ t("common.cancel") }}
        </button>
        <button
          class="save-choice-primary"
          :disabled="!name.trim()"
          @click="handleConfirm"
        >
          {{ t("common.create") }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
@import "../../styles/sidebar/workspaces/workspaces-modals.css";

.create-request-dialog {
  width: min(520px, calc(100vw - 32px));
}

.large-select {
  height: 38px;
  min-height: 38px;
  font-size: 13px;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: 5px;
  border: 1px solid var(--border-color);
  background-color: var(--bg-input);
  color: var(--text-main);
  box-sizing: border-box;
  width: 100%;
}

.method-select-container :deep(.method-select) {
  height: 38px !important;
  min-height: 38px !important;
  font-size: 13px !important;
  font-weight: 700 !important;
  padding: 6px 12px !important;
  border-radius: 5px !important;
  border: 1px solid var(--border-color) !important;
  background-color: var(--bg-input) !important;
  box-sizing: border-box;
  width: 100%;
}

.modal-input {
  height: 38px;
  min-height: 38px;
  font-size: 13px;
  padding: 6px 12px;
  border-radius: 5px;
  border: 1px solid var(--border-color);
  background-color: var(--bg-input);
  color: var(--text-main);
  box-sizing: border-box;
  width: 100%;
}

.modal-input:focus,
.large-select:focus,
.method-select-container :deep(.method-select:focus) {
  border-color: var(--accent-color) !important;
  outline: none;
}

.save-choice-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  pointer-events: none;
}
</style>
