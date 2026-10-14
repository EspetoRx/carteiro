<!-- src/components/modals/FlowDeleteModal.vue -->
<script setup lang="ts">
import { useI18n } from "../../i18n";
import BaseModal from "./BaseModal.vue";

const { t } = useI18n();
defineProps<{ flowName: string | null }>();
defineEmits<{ (e: "close"): void; (e: "confirm"): void }>();
</script>

<template>
  <BaseModal
    :open="flowName !== null"
    :title="t('flow.delete')"
    :description="t('modal.deleteFlowMessage', { name: flowName ?? '' })"
    @close="$emit('close')"
  >
    <template #actions>
      <button class="save-choice-secondary" @click="$emit('close')">
        {{ t("common.cancel") }}
      </button>
      <button
        class="save-choice-primary flow-delete-confirm"
        @click="$emit('confirm')"
      >
        {{ t("common.delete") }}
      </button>
    </template>
  </BaseModal>
</template>

<style scoped>
.flow-delete-confirm {
  background: #c0392b;
}
</style>
