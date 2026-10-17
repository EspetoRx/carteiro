<!-- src/components/sidebar/workspaces/WorkspaceModals.vue -->
<script setup lang="ts">
import type { HttpMethod } from "../../../types/http";
import type { ProtocolType } from "../../../types/protocol";
import { useI18n } from "../../../i18n";
import HttpMethodSelect from "../../requests/HttpMethodSelect.vue";
import BaseModal from "../../modals/BaseModal.vue";

const { t } = useI18n();

withDefaults(
  defineProps<{
    folderToDelete: { id: string; name: string } | null;
    requestToDelete: { id: string; name: string } | null;
    showNewRequestInput: boolean;
    showNewFolderInput: boolean;
    newRequestMethod: HttpMethod;
    newRequestProtocol?: ProtocolType;
    newRequestName: string;
    newFolderName: string;
  }>(),
  {
    newRequestProtocol: "http",
  },
);

const emit = defineEmits<{
  (e: "update:newRequestMethod", value: HttpMethod): void;
  (e: "update:newRequestProtocol", value: ProtocolType): void;
  (e: "update:newRequestName", value: string): void;
  (e: "update:newFolderName", value: string): void;
  (e: "confirm-delete-folder"): void;
  (e: "cancel-delete-folder"): void;
  (e: "confirm-delete-request"): void;
  (e: "cancel-delete-request"): void;
  (e: "confirm-create-request"): void;
  (e: "cancel-create-request"): void;
  (e: "confirm-create-folder"): void;
  (e: "cancel-create-folder"): void;
}>();
</script>

<template>
  <div>
    <!-- Modal Confirmação Exclusão de Pasta -->
    <BaseModal
      :open="Boolean(folderToDelete)"
      :title="t('common.delete')"
      :description="
        folderToDelete
          ? t('modal.deleteFolder', { name: folderToDelete.name })
          : undefined
      "
      actions-class="modal-actions-spaced"
      @close="emit('cancel-delete-folder')"
    >
      <template #actions>
        <button
          class="save-choice-secondary"
          @click="emit('cancel-delete-folder')"
        >
          {{ t("common.cancel") }}
        </button>
        <button
          class="save-choice-primary base-modal-confirm-danger"
          @click="emit('confirm-delete-folder')"
        >
          {{ t("common.delete") }}
        </button>
      </template>
    </BaseModal>

    <!-- Modal Confirmação Exclusão de Requisição -->
    <BaseModal
      :open="Boolean(requestToDelete)"
      :title="t('common.delete')"
      :description="
        requestToDelete
          ? t('modal.deleteRequest', { name: requestToDelete.name })
          : undefined
      "
      actions-class="modal-actions-spaced"
      @close="emit('cancel-delete-request')"
    >
      <template #actions>
        <button
          class="save-choice-secondary"
          @click="emit('cancel-delete-request')"
        >
          {{ t("common.cancel") }}
        </button>
        <button
          class="save-choice-primary base-modal-confirm-danger"
          @click="emit('confirm-delete-request')"
        >
          {{ t("common.delete") }}
        </button>
      </template>
    </BaseModal>

    <!-- Modal Criar Requisição -->
    <BaseModal
      :open="showNewRequestInput"
      :title="t('empty.newRequest')"
      :description="t('modal.requestNamePlaceholder')"
      dialog-class="create-request-dialog"
      @close="emit('cancel-create-request')"
    >
        <div class="modal-form-fields" style="margin: 16px 0; display: flex; flex-direction: column; gap: 14px;">
          <div class="field-row" style="display: flex; gap: 12px; align-items: flex-end;">
            <div style="flex: 1; display: flex; flex-direction: column; gap: 6px;">
              <label style="font-size: 13px; font-weight: 500; color: var(--text-muted);">Protocol</label>
              <select
                :value="newRequestProtocol"
                class="protocol-select modal-select large-select"
                :class="newRequestProtocol"
                @change="emit('update:newRequestProtocol', ($event.target as HTMLSelectElement).value as ProtocolType)"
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

            <div v-if="newRequestProtocol === 'http'" style="width: 140px; display: flex; flex-direction: column; gap: 6px;">
              <label style="font-size: 13px; font-weight: 500; color: var(--text-muted);">{{ t("request.method.select") }}</label>
              <div class="method-select-container">
                <HttpMethodSelect
                  :model-value="newRequestMethod"
                  @update:model-value="emit('update:newRequestMethod', $event)"
                />
              </div>
            </div>
          </div>

          <div class="field-group" style="display: flex; flex-direction: column; gap: 6px;">
            <label style="font-size: 13px; font-weight: 500; color: var(--text-muted);">{{ t("modal.requestNamePlaceholder") }}</label>
            <input
              type="text"
              :value="newRequestName"
              @input="emit('update:newRequestName', ($event.target as HTMLInputElement).value)"
              :placeholder="t('modal.requestNamePlaceholder')"
              class="name-input modal-input"
              @keyup.enter="emit('confirm-create-request')"
              @keyup.esc="emit('cancel-create-request')"
              autofocus
            />
          </div>
        </div>

    <template #actions>
          <button class="save-choice-secondary" @click="emit('cancel-create-request')">
            {{ t("common.cancel") }}
          </button>
          <button
            class="save-choice-primary"
            :disabled="!newRequestName.trim()"
            @click="emit('confirm-create-request')"
          >
            {{ t("common.create") }}
          </button>
    </template>
    </BaseModal>

    <!-- Modal Criar Pasta -->
    <BaseModal
      :open="showNewFolderInput"
      :title="t('collection.newFolder')"
      :description="t('modal.folderNamePlaceholder')"
      dialog-class="create-folder-dialog"
      @close="emit('cancel-create-folder')"
    >
        <div class="modal-form-fields" style="margin: 16px 0;">
          <input
            type="text"
            :value="newFolderName"
            @input="emit('update:newFolderName', ($event.target as HTMLInputElement).value)"
            :placeholder="t('modal.folderNamePlaceholder')"
            class="name-input modal-input"
            @keyup.enter="emit('confirm-create-folder')"
            @keyup.esc="emit('cancel-create-folder')"
            autofocus
          />
        </div>

    <template #actions>
          <button class="save-choice-secondary" @click="emit('cancel-create-folder')">
            {{ t("common.cancel") }}
          </button>
          <button
            class="save-choice-primary"
            :disabled="!newFolderName.trim()"
            @click="emit('confirm-create-folder')"
          >
            {{ t("common.create") }}
          </button>
    </template>
    </BaseModal>
  </div>
</template>

<style scoped>
@import "./../../../styles/sidebar/workspaces/workspaces-modals.css";

.create-request-dialog,
.create-folder-dialog {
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
