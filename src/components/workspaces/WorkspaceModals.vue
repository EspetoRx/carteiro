<!-- src/components/sidebar/workspaces/WorkspaceModals.vue -->
<script setup lang="ts">
import type { HttpMethod } from "../../types/requests/http";
import type { ProtocolType } from "../../types/requests/protocol";
import { useI18n } from "../../i18n";
import { PhFolderPlus, PhPlus, PhTrash, PhX } from "@phosphor-icons/vue";
import HttpMethodSelect from "../requests/HttpMethodSelect.vue";
import BaseModal from "../common/BaseModal.vue";

const { t } = useI18n();

withDefaults(
  defineProps<{
    folderToDelete: { id: string; name: string } | null;
    requestToDelete: { id: string; name: string } | null;
    showNewRequestInput: boolean;
    showNewFolderInput: boolean;
    newRequestFolderName?: string | null;
    newFolderParentName?: string | null;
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
          <PhX :size="16" aria-hidden="true" />
          {{ t("common.cancel") }}
        </button>
        <button
          class="save-choice-primary base-modal-confirm-danger"
          @click="emit('confirm-delete-folder')"
        >
          <PhTrash :size="16" aria-hidden="true" />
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
          <PhX :size="16" aria-hidden="true" />
          {{ t("common.cancel") }}
        </button>
        <button
          class="save-choice-primary base-modal-confirm-danger"
          @click="emit('confirm-delete-request')"
        >
          <PhTrash :size="16" aria-hidden="true" />
          {{ t("common.delete") }}
        </button>
      </template>
    </BaseModal>

    <!-- Modal Criar Requisição -->
    <BaseModal
      :open="showNewRequestInput"
      :title="
        newRequestFolderName
          ? t('collection.createRequestInFolder', { name: newRequestFolderName })
          : t('collection.createRequestInRoot')
      "
      :description="t('modal.requestNamePlaceholder')"
      dialog-class="create-request-dialog"
      @close="emit('cancel-create-request')"
    >
        <div class="modal-form-fields request-form-fields">
          <div class="field-row request-field-row">
            <div class="request-protocol-field">
              <label class="request-field-label" for="collection-request-protocol">Protocol</label>
              <select
                id="collection-request-protocol"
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

            <div class="request-method-field" v-if="newRequestProtocol === 'http'">
              <label class="request-field-label" for="collection-request-method">{{ t("request.method.select") }}</label>
              <div class="method-select-container">
                <HttpMethodSelect
                  id="collection-request-method"
                  :model-value="newRequestMethod"
                  @update:model-value="emit('update:newRequestMethod', $event)"
                />
              </div>
            </div>
          </div>

          <div class="field-group request-name-field">
            <label class="request-field-label" for="collection-request-name">{{ t("modal.requestNamePlaceholder") }}</label>
            <input
              id="collection-request-name"
              type="text"
              :value="newRequestName"
              @input="emit('update:newRequestName', ($event.target as HTMLInputElement).value)"
              :placeholder="t('modal.requestNamePlaceholder')"
              :aria-label="t('modal.requestNamePlaceholder')"
              class="name-input modal-input"
              @keydown.enter.prevent="emit('confirm-create-request')"
              @keyup.esc="emit('cancel-create-request')"
              autofocus
            />
          </div>
        </div>

    <template #actions>
          <button class="save-choice-secondary" @click="emit('cancel-create-request')">
            <PhX :size="16" aria-hidden="true" />
            {{ t("common.cancel") }}
          </button>
          <button
            class="save-choice-primary"
            :disabled="!newRequestName.trim()"
            @click="emit('confirm-create-request')"
          >
            <PhPlus :size="16" aria-hidden="true" />
            {{ t("common.create") }}
          </button>
    </template>
    </BaseModal>

    <!-- Modal Criar Pasta -->
    <BaseModal
      :open="showNewFolderInput"
      :title="
        newFolderParentName
          ? t('collection.createSubfolderInFolder', { name: newFolderParentName })
          : t('collection.newFolder')
      "
      :description="t('modal.folderNamePlaceholder')"
      dialog-class="create-folder-dialog"
      @close="emit('cancel-create-folder')"
    >
        <div class="modal-form-fields folder-form-fields">
          <label class="request-field-label" for="create-folder-name">{{ t("modal.folderNamePlaceholder") }}</label>
          <input
            type="text"
            id="create-folder-name"
            :value="newFolderName"
            @input="emit('update:newFolderName', ($event.target as HTMLInputElement).value)"
            :placeholder="t('modal.folderNamePlaceholder')"
            :aria-label="t('modal.folderNamePlaceholder')"
            class="name-input modal-input"
            @keydown.enter.prevent="emit('confirm-create-folder')"
            @keyup.esc="emit('cancel-create-folder')"
            autofocus
          />
        </div>

    <template #actions>
          <button class="save-choice-secondary" @click="emit('cancel-create-folder')">
            <PhX :size="16" aria-hidden="true" />
            {{ t("common.cancel") }}
          </button>
          <button
            class="save-choice-primary"
            :disabled="!newFolderName.trim()"
            @click="emit('confirm-create-folder')"
          >
            <PhFolderPlus :size="16" aria-hidden="true" />
            {{ t("common.create") }}
          </button>
    </template>
    </BaseModal>
  </div>
</template>

<style scoped src="../../styles/workspaces/workspace-modals.css"></style>
