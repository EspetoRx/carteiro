<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "../../i18n";
import { STANDARD_HTTP_METHODS, type HttpMethod } from "../../types/requests/http";

const method = defineModel<HttpMethod>({ required: true });
const props = defineProps<{ id?: string; fitWidth?: boolean }>();
const { t } = useI18n();
const customOptionValue = "";

const selectedMethod = computed({
  get: () =>
    STANDARD_HTTP_METHODS.includes(
      method.value as (typeof STANDARD_HTTP_METHODS)[number],
    )
      ? method.value
      : customOptionValue,
  set: (value: string) => {
    if (value === customOptionValue) {
      if (
        STANDARD_HTTP_METHODS.includes(
          method.value as (typeof STANDARD_HTTP_METHODS)[number],
        )
      ) {
        method.value = "CUSTOM";
      }
      return;
    }
    method.value = value as HttpMethod;
  },
});

const methodSelectContentWidth = computed(() =>
  selectedMethod.value === customOptionValue
    ? `${t("request.method.addCustom").length}ch`
    : `${method.value.length}ch`,
);

function updateCustomMethod(event: Event) {
  method.value = (event.target as HTMLInputElement).value.toUpperCase();
}
</script>

<template>
  <select
    :id="id"
    v-model="selectedMethod"
    class="method-select"
    :class="[method.toLowerCase(), { 'method-select--fit': props.fitWidth }]"
    :style="
      props.fitWidth
        ? { '--method-select-content-width': methodSelectContentWidth }
        : undefined
    "
    :aria-label="t('request.method.select')"
  >
    <option
      v-for="option in STANDARD_HTTP_METHODS"
      :key="option"
      :value="option"
    >
      {{ option }}
    </option>
    <option :value="customOptionValue">
      {{ t("request.method.addCustom") }}
    </option>
  </select>
  <input
    v-if="selectedMethod === customOptionValue"
    class="method-select method-select--custom"
    type="text"
    :value="method"
    :aria-label="t('request.method.custom')"
    :placeholder="t('request.method.customPlaceholder')"
    autocomplete="off"
    spellcheck="false"
    @input="updateCustomMethod"
  />
</template>

<style scoped src="../../styles/requests/http-method-select.css"></style>
