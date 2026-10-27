<!-- src/components/files/FileAlreadyOpenModal.vue -->
<script setup lang="ts">
import { useI18n } from "../../i18n";
import { fileAlreadyOpenNotice } from "../../composables/files/useFileSessions";
import BaseModal from "../common/BaseModal.vue";
import { PhX } from "@phosphor-icons/vue";

const { t } = useI18n();

function close() {
  fileAlreadyOpenNotice.value = null;
}
</script>

<template>
  <BaseModal
    :open="Boolean(fileAlreadyOpenNotice)"
    :title="t('file.alreadyOpenTitle')"
    :description="
      t('file.alreadyOpen', { name: fileAlreadyOpenNotice?.name ?? '' })
    "
    actions-class="create-actions modal-actions-spaced"
    @close="close"
  >
    <template #actions>
      <button class="save-choice-primary" @click="close">
        <PhX :size="16" aria-hidden="true" />
        {{ t("common.close") }}
      </button>
    </template>
  </BaseModal>
</template>
