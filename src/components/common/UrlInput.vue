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

  if (props.variables) {
    if (Array.isArray(props.variables)) {
      return props.variables.some((item) => {
        const key = typeof item === "string" ? item : item.key;
        const enabled =
          typeof item === "string" ? true : item.enabled !== false;
        return key.trim() === varName && enabled;
      });
    }
    return Object.prototype.hasOwnProperty.call(props.variables, varName);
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
.url-input-container {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
  height: 100%;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 4px;
  overflow: hidden;
  box-sizing: border-box;
}

.url-input-container:focus-within {
  border-color: #0e639c;
  background: var(--bg-dark, #1e1e1e);
}

.url-input-container.is-readonly {
  opacity: 0.7;
  cursor: not-allowed;
}

.input-backdrop,
.real-input {
  font-family:
    ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono",
    "Courier New", monospace;
  font-size: 12px;
  line-height: 20px;
  padding: 4px 8px;
  margin: 0;
  border: none;
  box-sizing: border-box;
  white-space: pre;
  letter-spacing: 0px;
}

.input-backdrop {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
  overflow: hidden;
  color: var(--text-main, #e0e0e0);
  display: flex;
  align-items: center;
}

.real-input {
  position: relative;
  width: 100%;
  height: 100%;
  background: transparent;
  color: transparent;
  caret-color: #ffffff;
  outline: none;
  z-index: 1;
}

.real-input.is-password {
  color: var(--text-main, #ffffff);
}

.real-input::placeholder {
  color: #6e6e6e;
}

:deep(.env-var-valid) {
  color: #61afef;
  background-color: rgba(97, 175, 239, 0.15);
  font-weight: normal;
  padding: 0;
  margin: 0;
  border-radius: 2px;
  box-shadow: 0 0 0 1px rgba(97, 175, 239, 0.25);
}

:deep(.env-var-invalid) {
  color: #e06c75;
  background-color: rgba(224, 108, 117, 0.15);
  font-weight: normal;
  padding: 0;
  margin: 0;
  border-radius: 2px;
  box-shadow: 0 0 0 1px rgba(224, 108, 117, 0.25);
}
</style>
