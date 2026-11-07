<!-- src/components/requests/CreateRequestModal.vue -->
<script setup lang="ts">
import { ref, watch, nextTick } from "vue";
import type { HttpMethod } from "../../types/requests/http";
import type { ProtocolType } from "../../types/requests/protocol";
import { useI18n } from "../../i18n";
import HttpMethodSelect from "./HttpMethodSelect.vue";
import BaseModal from "../common/BaseModal.vue";
import { PhPlus, PhX } from "@phosphor-icons/vue";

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
  <BaseModal
    :open="isOpen"
    :title="t('empty.newRequest')"
    :description="t('modal.requestNamePlaceholder')"
    dialog-class="create-request-dialog"
    @close="handleClose"
  >
    <div class="modal-form-fields request-form-fields">
      <div class="field-row request-field-row">
        <div class="request-protocol-field">
          <label class="request-field-label" for="create-request-protocol">Protocol</label>
          <select
            id="create-request-protocol"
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

        <div class="request-method-field" v-if="protocol === 'http'">
          <label class="request-field-label" for="create-request-method">{{ t("request.method.select") }}</label>
          <div class="method-select-container">
            <HttpMethodSelect id="create-request-method" v-model="method" />
          </div>
        </div>
      </div>

      <div class="field-group request-name-field">
        <label class="request-field-label" for="create-request-name">{{ t("modal.requestNamePlaceholder") }}</label>
        <input
          id="create-request-name"
          ref="nameInput"
          type="text"
          v-model="name"
          :placeholder="t('modal.requestNamePlaceholder')"
          class="name-input modal-input"
          @keydown.enter.prevent="handleConfirm"
          @keyup.esc="handleClose"
        />
      </div>
    </div>

    <template #actions>
      <button class="save-choice-secondary" @click="handleClose">
        <PhX :size="16" aria-hidden="true" />
        {{ t("common.cancel") }}
      </button>
      <button
        class="save-choice-primary"
        :disabled="!name.trim()"
        @click="handleConfirm"
      >
        <PhPlus :size="16" aria-hidden="true" />
        {{ t("common.create") }}
      </button>
    </template>
  </BaseModal>
</template>

<style scoped src="../../styles/requests/create-request-modal.css"></style>
