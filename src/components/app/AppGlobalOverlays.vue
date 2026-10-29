<script setup lang="ts">
import AppLoadingScreen from "./AppLoadingScreen.vue";
import ExternalExportModal from "./ExternalExportModal.vue";
import ModalHost, { type ModalHostOptions } from "./ModalHost.vue";
import WindowResizeHandles from "./WindowResizeHandles.vue";
import type { ExternalExportSelection } from "../../composables/files/useExternalExport";
import type {
  ExternalExportTarget,
} from "../../utils/files/external-export";

defineProps<{
  modalOptions: ModalHostOptions;
  externalExportSelection: ExternalExportSelection | null;
  externalExportTargets: readonly {
    id: ExternalExportTarget;
    label: string;
  }[];
  externalExportTarget: ExternalExportTarget;
  isExternalExporting: boolean;
  externalExportError: string;
  isAppLoadingVisible: boolean;
  isAppReady: boolean;
  loadingProgress: number;
  loadingStatusText: string;
}>();

const emit = defineEmits<{
  (event: "update:externalExportTarget", target: ExternalExportTarget): void;
  (event: "close-external-export"): void;
  (event: "confirm-external-export"): void;
}>();
</script>

<template>
  <ModalHost :options="modalOptions" />
  <ExternalExportModal
    v-if="externalExportSelection"
    :targets="externalExportTargets"
    :context="externalExportSelection.context"
    :selected-target="externalExportTarget"
    :is-exporting="isExternalExporting"
    :error="externalExportError"
    @update:selected-target="emit('update:externalExportTarget', $event)"
    @close="emit('close-external-export')"
    @confirm="emit('confirm-external-export')"
  />
  <WindowResizeHandles />
  <AppLoadingScreen
    v-if="isAppLoadingVisible"
    :progress="loadingProgress"
    :status-text="loadingStatusText"
    :is-fading-out="isAppReady"
  />
</template>
