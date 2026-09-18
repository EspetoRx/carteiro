<!-- src/components/sidebar/workspaces/WorkspaceModals.vue -->
<script setup lang="ts">
import type { HttpMethod } from "../../../types/http";

defineProps<{
  folderToDelete: { id: string; name: string } | null;
  requestToDelete: { id: string; name: string } | null;
  showNewRequestInput: boolean;
  showNewFolderInput: boolean;
  newRequestMethod: HttpMethod;
  newRequestName: string;
  newFolderName: string;
}>();

const emit = defineEmits<{
  (e: "update:newRequestMethod", value: HttpMethod): void;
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
    <div
      v-if="folderToDelete"
      class="inline-create-box delete-confirm-box"
      @click.stop
    >
      <div class="conflict-msg delete-msg">
        Delete folder "{{ folderToDelete.name }}"?
      </div>
      <div class="create-actions">
        <button
          class="btn-delete-confirm"
          @click="emit('confirm-delete-folder')"
        >
          <span aria-hidden="true">&#128465;</span>
          Delete
        </button>
        <button class="btn-cancel" @click="emit('cancel-delete-folder')">
          <span aria-hidden="true">&#10005;</span>
          Cancel
        </button>
      </div>
    </div>

    <!-- Modal Confirmação Exclusão de Requisição -->
    <div
      v-if="requestToDelete"
      class="inline-create-box delete-confirm-box"
      @click.stop
    >
      <div class="conflict-msg delete-msg">
        Delete request "{{ requestToDelete.name }}"?
      </div>
      <div class="create-actions">
        <button
          class="btn-delete-confirm"
          @click="emit('confirm-delete-request')"
        >
          <span aria-hidden="true">&#128465;</span>
          Delete
        </button>
        <button class="btn-cancel" @click="emit('cancel-delete-request')">
          <span aria-hidden="true">&#10005;</span>
          Cancel
        </button>
      </div>
    </div>

    <!-- Input Inline Criar Requisição -->
    <div v-if="showNewRequestInput" class="inline-create-box">
      <div class="inline-create-row">
        <select
          :value="newRequestMethod"
          @change="
            emit(
              'update:newRequestMethod',
              ($event.target as HTMLSelectElement).value as HttpMethod,
            )
          "
          class="method-select"
        >
          <option value="GET">GET</option>
          <option value="POST">POST</option>
          <option value="PUT">PUT</option>
          <option value="DELETE">DELETE</option>
          <option value="PATCH">PATCH</option>
        </select>
        <input
          type="text"
          :value="newRequestName"
          @input="
            emit(
              'update:newRequestName',
              ($event.target as HTMLInputElement).value,
            )
          "
          placeholder="Nome da requisição"
          class="name-input"
          @keyup.enter="emit('confirm-create-request')"
          @keyup.esc="emit('cancel-create-request')"
          autofocus
        />
      </div>
      <div class="inline-create-actions">
        <button class="btn-confirm" @click="emit('confirm-create-request')">
          <span aria-hidden="true">&#10003;</span>
          Create
        </button>
        <button class="btn-cancel" @click="emit('cancel-create-request')">
          <span aria-hidden="true">&#10005;</span>
          Cancel
        </button>
      </div>
    </div>

    <!-- Input Inline Criar Pasta -->
    <div v-if="showNewFolderInput" class="inline-create-box">
      <div class="inline-create-row">
        <input
          type="text"
          :value="newFolderName"
          @input="
            emit(
              'update:newFolderName',
              ($event.target as HTMLInputElement).value,
            )
          "
          placeholder="Nome da pasta"
          class="name-input"
          @keyup.enter="emit('confirm-create-folder')"
          @keyup.esc="emit('cancel-create-folder')"
          autofocus
        />
      </div>
      <div class="inline-create-actions">
        <button class="btn-confirm" @click="emit('confirm-create-folder')">
          <span aria-hidden="true">&#10003;</span>
          Create
        </button>
        <button class="btn-cancel" @click="emit('cancel-create-folder')">
          <span aria-hidden="true">&#10005;</span>
          Cancel
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
@import "./../../../styles/sidebar/workspaces/workspaces-modals.css";
</style>
