<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "../../i18n";

const props = defineProps<{
  isOpen: boolean;
  workspaceName: string;
  workspaceNameConflict: boolean;
  existingWorkspaceNames: string[];
  environmentNames: string[];
  conflictingEnvironments: { index: number; name: string }[];
  existingEnvironmentNames: string[];
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (
    e: "confirm",
    value: { workspaceName: string; environmentNames: Record<number, string> },
  ): void;
}>();

const { t } = useI18n();
const renamedWorkspaceName = ref("");
const renamedEnvironmentNames = ref<Record<number, string>>({});

watch(
  () => props.isOpen,
  (isOpen) => {
    if (!isOpen) return;
    renamedWorkspaceName.value = props.workspaceName;
    renamedEnvironmentNames.value = Object.fromEntries(
      props.conflictingEnvironments.map(({ index, name }) => [index, name]),
    );
  },
);

const isWorkspaceNameDuplicate = computed(() => {
  if (!props.workspaceNameConflict) return false;
  const name = renamedWorkspaceName.value.trim().toLowerCase();
  return props.existingWorkspaceNames.some(
    (existing) => existing.trim().toLowerCase() === name,
  );
});

function isEnvironmentNameDuplicate(index: number) {
  const name = (
    renamedEnvironmentNames.value[index] ?? props.environmentNames[index]
  )
    .trim()
    .toLowerCase();
  return (
    props.existingEnvironmentNames.some(
      (existing) => existing.trim().toLowerCase() === name,
    ) ||
    props.environmentNames.some((otherName, otherIndex) => {
      if (index === otherIndex) return false;
      const other = (
        renamedEnvironmentNames.value[otherIndex] ?? otherName
      )
        .trim()
        .toLowerCase();
      return other === name;
    })
  );
}

const canConfirm = computed(
  () =>
    (!props.workspaceNameConflict ||
      (Boolean(renamedWorkspaceName.value.trim()) &&
        !isWorkspaceNameDuplicate.value)) &&
    props.conflictingEnvironments.every(
      ({ index }) =>
        Boolean(renamedEnvironmentNames.value[index]?.trim()) &&
        !isEnvironmentNameDuplicate(index),
    ),
);

function confirm() {
  if (!canConfirm.value) return;
  emit("confirm", {
    workspaceName: renamedWorkspaceName.value.trim(),
    environmentNames: { ...renamedEnvironmentNames.value },
  });
}
</script>

<template>
  <div v-if="isOpen" class="save-choice-overlay" @click="emit('close')">
    <div class="save-choice-modal" @click.stop>
      <div class="save-choice-header">
        <h3>{{ t("modal.renameBeforeImport") }}</h3>
        <p>{{ t("modal.workspaceImportConflict") }}</p>
      </div>

      <div class="import-rename-body">
        <label v-if="workspaceNameConflict" class="import-rename-field">
          <span>{{ t("modal.workspaceNameLabel") }}</span>
          <input
            v-model="renamedWorkspaceName"
            class="import-rename-input"
            type="text"
            autofocus
            @keyup.enter="confirm"
            @keyup.esc="emit('close')"
          />
          <span v-if="isWorkspaceNameDuplicate" class="import-rename-error">
            {{ t("modal.workspaceDuplicate") }}
          </span>
        </label>

        <label
          v-for="{ index } in conflictingEnvironments"
          :key="index"
          class="import-rename-field"
        >
          <span>
            {{
              t("modal.environmentNameLabel", {
                name: environmentNames[index],
              })
            }}
          </span>
          <input
            v-model="renamedEnvironmentNames[index]"
            class="import-rename-input"
            type="text"
            @keyup.enter="confirm"
            @keyup.esc="emit('close')"
          />
          <span
            v-if="isEnvironmentNameDuplicate(index)"
            class="import-rename-error"
          >
            {{ t("modal.envDuplicate") }}
          </span>
        </label>
      </div>

      <div class="save-choice-actions">
        <button class="save-choice-secondary" @click="emit('close')">
          {{ t("common.cancel") }}
        </button>
        <button
          class="save-choice-primary"
          :disabled="!canConfirm"
          @click="confirm"
        >
          {{ t("common.import") }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.import-rename-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 16px 0;
}

.import-rename-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  color: var(--text-muted);
  font-size: 12px;
}

.import-rename-input {
  width: 100%;
  box-sizing: border-box;
  padding: 8px 12px;
  border-radius: 4px;
  border: 1px solid var(--border-color, #ccc);
  background: var(--bg-input, transparent);
  color: var(--text-main, inherit);
}

.import-rename-error {
  color: #e5484d;
}

.save-choice-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  pointer-events: none;
}
</style>
