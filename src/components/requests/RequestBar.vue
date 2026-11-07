<script setup lang="ts">
import type { HttpMethod } from "../../types/requests/http";
import HttpMethodSelect from "./HttpMethodSelect.vue";
import UrlInput from "../../components/common/UrlInput.vue";
import { onBeforeUnmount, ref, watch } from "vue";
import { PhPaperPlaneTilt, PhX } from "@phosphor-icons/vue";
import { useI18n } from "../../i18n";

const { t } = useI18n();
const props = defineProps<{
  loading: boolean;
  variables?: Record<string, string>;
}>();
const emit = defineEmits<{
  send: [];
  cancel: [];
}>();

const method = defineModel<HttpMethod>("method", { default: "GET" });
const url = defineModel<string>("url", { default: "" });
const sendAnimationComplete = ref(false);
const sendAnimationDuration = 800;
let sendAnimationTimeout: ReturnType<typeof setTimeout> | undefined;

function completeSendAnimation() {
  clearTimeout(sendAnimationTimeout);
  sendAnimationComplete.value = true;
}

watch(
  () => props.loading,
  loading => {
    clearTimeout(sendAnimationTimeout);
    sendAnimationComplete.value = false;
    if (loading) {
      sendAnimationTimeout = setTimeout(() => {
        completeSendAnimation();
      }, sendAnimationDuration + 400);
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => clearTimeout(sendAnimationTimeout));
</script>

<template>
  <div class="request-bar">
    <HttpMethodSelect v-model="method" fit-width />

    <UrlInput
      id="request-url"
      :aria-label="t('a11y.requestUrl')"
      v-model="url"
      :variables="variables"
      placeholder="https://api.exemplo.com/v1/recurso"
      class="url-input-wrapper"
      @enter="$emit('send')"
    />

    <button
      id="request-send"
      type="button"
      class="send-btn"
      :class="{
        'is-sending': loading && !sendAnimationComplete,
        'cancel-btn': loading && sendAnimationComplete,
      }"
      :disabled="loading && !sendAnimationComplete"
      :title="loading && sendAnimationComplete ? t('common.cancel') : undefined"
      :aria-label="
        loading
          ? sendAnimationComplete
            ? t('common.cancel')
            : t('status.sending')
          : t('request.send')
      "
      @click="loading ? emit('cancel') : emit('send')"
    >
      <span class="send-btn__content">
        <span v-if="!loading" class="send-btn__label">{{ t("request.send") }}</span>
        <span v-else-if="sendAnimationComplete" class="send-btn__label">{{ t("common.cancel") }}</span>
        <PhPaperPlaneTilt
          v-if="!loading || !sendAnimationComplete"
          :size="16"
          class="send-btn__icon"
          aria-hidden="true"
          @animationend="completeSendAnimation"
        />
        <PhX
          v-else
          :size="16"
          class="send-btn__icon"
          aria-hidden="true"
        />
      </span>
    </button>
  </div>
</template>

<style scoped src="../../styles/requests/request-bar.css"></style>
