<!-- src/components/modals/FileAlreadyOpenModal.vue -->
<script setup lang="ts">
import { useI18n } from "../../i18n";
import { fileAlreadyOpenNotice } from "../../composables/useFileSessions";

const { t } = useI18n();

function close() {
  fileAlreadyOpenNotice.value = null;
}
</script>

<template>
  <div v-if="fileAlreadyOpenNotice" class="save-choice-overlay" @click="close">
    <div class="save-choice-modal" @click.stop>
      <div class="save-choice-header">
        <h3>{{ t("file.alreadyOpenTitle") }}</h3>
        <p>{{ t("file.alreadyOpen", { name: fileAlreadyOpenNotice.name }) }}</p>
      </div>

      <div class="save-choice-actions create-actions" style="margin-top: 20px">
        <button class="save-choice-primary" @click="close">
          {{ t("common.close") }}
        </button>
      </div>
    </div>
  </div>
</template>
