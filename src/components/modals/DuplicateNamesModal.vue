<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "../../i18n";

export interface DuplicateNameEntry {
  key: string;
  id: string;
  kind: "workspace" | "environment";
  name: string;
}

const props = defineProps<{
  duplicates: DuplicateNameEntry[];
  allEntries: DuplicateNameEntry[];
}>();

const emit = defineEmits<{
  (e: "confirm", names: Record<string, string>): void;
}>();

const { t } = useI18n();
const names = ref<Record<string, string>>({});

watch(
  () => props.duplicates.map((entry) => entry.key).join("|"),
  () => {
    names.value = Object.fromEntries(
      props.duplicates.map((entry) => [entry.key, entry.name]),
    );
  },
  { immediate: true },
);

const duplicateKeys = computed(() => {
  const finalNames = props.allEntries.map((entry) => ({
    ...entry,
    name: names.value[entry.key] ?? entry.name,
  }));
  const counts = new Map<string, number>();
  for (const entry of finalNames) {
    const normalized = `${entry.kind}:${entry.name.trim().toLowerCase()}`;
    counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
  }
  return new Set(
    finalNames
      .filter(
        (entry) =>
          counts.get(`${entry.kind}:${entry.name.trim().toLowerCase()}`)! > 1,
      )
      .map((entry) => entry.key),
  );
});

const canConfirm = computed(
  () =>
    props.duplicates.every((entry) => Boolean(names.value[entry.key]?.trim())) &&
    props.duplicates.every((entry) => !duplicateKeys.value.has(entry.key)),
);

function confirm() {
  if (canConfirm.value) {
    emit(
      "confirm",
      Object.fromEntries(
        props.duplicates.map((entry) => [
          entry.key,
          names.value[entry.key].trim(),
        ]),
      ),
    );
  }
}
</script>

<template>
  <div class="save-choice-overlay">
    <div class="save-choice-modal" role="dialog" aria-modal="true">
      <div class="save-choice-header">
        <h3>{{ t("modal.duplicateNamesTitle") }}</h3>
        <p>{{ t("modal.duplicateNamesMessage") }}</p>
      </div>

      <div class="duplicate-names-body">
        <label
          v-for="entry in duplicates"
          :key="entry.key"
          class="duplicate-name-field"
        >
          <span>
            {{
              entry.kind === "workspace"
                ? t("modal.duplicateWorkspaceLabel", { name: entry.name })
                : t("modal.duplicateEnvironmentLabel", { name: entry.name })
            }}
          </span>
          <input
            v-model="names[entry.key]"
            class="duplicate-name-input"
            type="text"
            autofocus
            @keyup.enter="confirm"
          />
          <span
            v-if="duplicateKeys.has(entry.key)"
            class="duplicate-name-error"
          >
            {{ t("modal.duplicateNameRequired") }}
          </span>
        </label>
      </div>

      <div class="save-choice-actions">
        <button
          class="save-choice-primary"
          :disabled="!canConfirm"
          @click="confirm"
        >
          {{ t("common.save") }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.duplicate-names-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 16px 0;
  max-height: 55vh;
  overflow-y: auto;
}

.duplicate-name-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  color: var(--text-muted);
  font-size: 12px;
}

.duplicate-name-input {
  width: 100%;
  box-sizing: border-box;
  padding: 8px 12px;
  border-radius: 4px;
  border: 1px solid var(--border-color, #ccc);
  background: var(--bg-input, transparent);
  color: var(--text-main, inherit);
}

.duplicate-name-error {
  color: #e5484d;
}

.save-choice-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  pointer-events: none;
}
</style>
