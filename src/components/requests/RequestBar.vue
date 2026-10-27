<script setup lang="ts">
import type { HttpMethod } from "../../types/requests/http";
import HttpMethodSelect from "./HttpMethodSelect.vue";
import UrlInput from "../../components/common/UrlInput.vue";
import { PhPaperPlaneTilt, PhStop } from "@phosphor-icons/vue";
import { useI18n } from "../../i18n";

const { t } = useI18n();
defineProps<{
  loading: boolean;
  variables?: Record<string, string>;
}>();

const method = defineModel<HttpMethod>("method", { default: "GET" });
const url = defineModel<string>("url", { default: "" });

defineEmits<{
  send: [];
  cancel: [];
}>();
</script>

<template>
  <div class="request-bar">
    <HttpMethodSelect v-model="method" />

    <UrlInput
      v-model="url"
      :variables="variables"
      placeholder="https://api.exemplo.com/v1/recurso"
      class="url-input-wrapper"
      @enter="$emit('send')"
    />

    <button
      :class="['send-btn', { 'is-sending': loading }]"
      @click="$emit('send')"
      v-if="!loading"
    >
      <span class="send-btn__content">
        <span class="send-btn__label">Send</span>
        <PhPaperPlaneTilt :size="16" class="send-btn__icon"></PhPaperPlaneTilt>
      </span>
    </button>
    <button
      v-else
      class="send-btn cancel-btn"
      type="button"
      :title="t('common.cancel')"
      :aria-label="t('common.cancel')"
      @click="$emit('cancel')"
    >
      <span class="send-btn__content">
        <span class="send-btn__label">{{ t("common.cancel") }}</span>
        <PhStop :size="16" class="send-btn__icon" />
      </span>
    </button>
  </div>
</template>

<style scoped src="../../styles/requests/request-bar.css"></style>
