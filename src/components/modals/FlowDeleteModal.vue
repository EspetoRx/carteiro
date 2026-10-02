<!-- src/components/modals/FlowDeleteModal.vue -->
<script setup lang="ts">
import { useI18n } from "../../i18n";

const { t } = useI18n();
defineProps<{ flowName: string | null }>();
defineEmits<{ (e: "close"): void; (e: "confirm"): void }>();
</script>

<template>
  <div
    v-if="flowName !== null"
    class="save-choice-overlay"
    @click="$emit('close')"
  >
    <div class="save-choice-modal" @click.stop>
      <div class="save-choice-header">
        <h3>{{ t("flow.delete") }}</h3>
        <p>{{ t("modal.deleteFlowMessage", { name: flowName ?? "" }) }}</p>
      </div>
      <div class="save-choice-actions">
        <button class="save-choice-secondary" @click="$emit('close')">
          {{ t("common.cancel") }}
        </button>
        <button
          class="save-choice-primary"
          style="background: #c0392b"
          @click="$emit('confirm')"
        >
          {{ t("common.delete") }}
        </button>
      </div>
    </div>
  </div>
</template>
