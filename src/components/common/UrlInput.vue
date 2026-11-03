<script setup lang="ts">
import { computed, ref } from "vue";
import { useEnvironmentHighlighting, type HighlightVariables } from "../../composables/environments/useEnvironmentHighlighting";

const props = withDefaults(
  defineProps<{
    modelValue: string;
    id?: string;
    placeholder?: string;
    type?: string;
    readonly?: boolean;
    variables?: HighlightVariables;
    ariaLabel?: string;
  }>(),
  {
    type: "text",
    readonly: false,
  },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
  (e: "enter"): void;
}>();

const inputRef = ref<HTMLInputElement | null>(null);
const backdropRef = ref<HTMLDivElement | null>(null);

const { isVariableValid } = useEnvironmentHighlighting(() => props.variables);

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

const highlightedHtml = computed(() => {
  if (!props.modelValue) return "";
  let html = "";
  let offset = 0;
  for (const match of props.modelValue.matchAll(/\{\{([^{}]*?)\}\}/g)) {
    html += escapeHtml(props.modelValue.slice(offset, match.index));
    const className = isVariableValid(match[1]) ? "env-var-valid" : "env-var-invalid";
    html += `<span class="${className}">${escapeHtml(match[0])}</span>`;
    offset = match.index + match[0].length;
  }
  return html + escapeHtml(props.modelValue.slice(offset));
});

function syncScroll() {
  if (inputRef.value && backdropRef.value) {
    backdropRef.value.scrollLeft = inputRef.value.scrollLeft;
  }
}
</script>

<template>
  <div class="url-input-container" :class="{ 'is-readonly': readonly }">
    <div
      v-if="type !== 'password'"
      ref="backdropRef"
      class="input-backdrop"
      aria-hidden="true"
    >
      <span v-html="highlightedHtml + '&nbsp;'"></span>
    </div>

    <input
      ref="inputRef"
      :id="id"
      :aria-label="ariaLabel"
      :type="type"
      :value="modelValue"
      :placeholder="placeholder"
      :readonly="readonly"
      class="real-input"
      :class="{ 'is-password': type === 'password' }"
      @input="
        emit('update:modelValue', ($event.target as HTMLInputElement).value)
      "
      @scroll="syncScroll"
      @keyup.enter="emit('enter')"
    />
  </div>
</template>

<style scoped>
@import "../../styles/common/url-input.css";
</style>
