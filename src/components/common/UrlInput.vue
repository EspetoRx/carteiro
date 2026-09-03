<script setup lang="ts">
import { computed, ref } from "vue";
import { useEnvironments } from "../../composables/useEnvironments";

const props = withDefaults(
  defineProps<{
    modelValue: string;
    placeholder?: string;
    type?: string;
    readonly?: boolean;
    variables?:
      | Record<string, string>
      | string[]
      | Array<{ key: string; enabled?: boolean }>;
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

const { activeEnvironment } = useEnvironments();

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function checkVariableExists(rawVarName: string): boolean {
  // Normaliza '+' e '%20' para espaço simples
  const varName = rawVarName.replace(/\+|\%20/g, " ").trim();

  if (props.variables !== undefined) {
    if (Array.isArray(props.variables)) {
      if (
        props.variables.some((item) => {
          const key = typeof item === "string" ? item : item.key;
          const enabled =
            typeof item === "string" ? true : item.enabled !== false;
          return key.trim() === varName && enabled;
        })
      ) {
        return true;
      }
    } else if (Object.prototype.hasOwnProperty.call(props.variables, varName)) {
      return true;
    }
  }

  if (activeEnvironment?.value?.variables) {
    return activeEnvironment.value.variables.some(
      (v) => v.key.trim() === varName && v.enabled !== false,
    );
  }

  return false;
}

const highlightedHtml = computed(() => {
  if (!props.modelValue) return "";

  const safeText = escapeHtml(props.modelValue);

  return safeText.replace(/(\{\{[\s\S]*?\}\})/g, (match) => {
    const rawVarName = match.slice(2, -2).trim();
    const exists = checkVariableExists(rawVarName);
    const className = exists ? "env-var-valid" : "env-var-invalid";

    return `<span class="${className}">${match}</span>`;
  });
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
      v-html="highlightedHtml + '&nbsp;'"
    ></div>

    <input
      ref="inputRef"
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
@import "./../../styles/common/urlInput.css";
</style>
