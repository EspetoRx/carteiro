<!-- src/components/environments/EnvironmentHeader.vue -->
<script setup lang="ts">
import { ref } from "vue";
import { useEnvironmentActions } from "../../../composables/useEnvironmentActions";
import { useI18n } from "../../../i18n";
import { PhBracketsCurly, PhPassword, PhPlus } from "@phosphor-icons/vue";

const { t } = useI18n();
const { openModal, importEnvironmentFromFile } = useEnvironmentActions();

const isMenuOpen = ref(false);

function openCreateForm() {
  isMenuOpen.value = false;
  openModal("create");
}

function triggerFileInput() {
  isMenuOpen.value = false;
  importEnvironmentFromFile();
}

const emit = defineEmits<{
  (e: "add-variable"): void;
}>();
</script>

<template>
  <div class="panel-header">
    <span class="panel-title">
      <span class="linha-alinhada text-title"
        ><PhBracketsCurly :size="20" weight="bold"></PhBracketsCurly
        >{{ t("envPanel.title") }}</span
      >
    </span>

    <div class="action-buttons">
      <button
        class="action-btn"
        :title="t('env.addVariable')"
        @click="$emit('add-variable')"
      >
        <span class="linha-alinhada">
          <PhBracketsCurly :size="18" weight="regular"></PhBracketsCurly>
          <PhPlus :size="14" weight="regular"></PhPlus>
        </span>
      </button>
    </div>
    <!-- <div class="plus-dropdown-wrapper">
      <button
        class="icon-btn"
        title="Opções de Ambiente"
        @click="isMenuOpen = !isMenuOpen"
      >
        <span class="linha-alinhada">
          <PhPassword :size="18" weight="bold"></PhPassword>
          <PhPlus :size="14" weight="bold"></PhPlus>
        </span>
      </button>

      <div
        v-if="isMenuOpen"
        class="dropdown-menu"
        @mouseleave="isMenuOpen = false"
      >
        <button class="dropdown-item" @click="openCreateForm">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <line x1="12" y1="5" x2="12" y2="19"></line>
            <line x1="5" y1="12" x2="19" y2="12"></line>
          </svg>
          <span>{{ t("env.new") }}</span>
        </button>

        <button class="dropdown-item" @click="triggerFileInput">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="7 10 12 15 17 10"></polyline>
            <line x1="12" y1="15" x2="12" y2="3"></line>
          </svg>
          <span>{{ t("env.import") }}</span>
        </button>
      </div>
    </div> -->
  </div>
</template>

<style scoped>
@import "./../../../styles/sidebar/environments/environment-header.css";
</style>
