<script setup lang="ts">
import { PhCheck, PhTrash, PhX } from "@phosphor-icons/vue";
import { ref, useId } from "vue";
import { useModalFocus } from "../../composables/common/useModalFocus";
import { useI18n } from "../../i18n";

export interface ConfirmationModalSpec {
  kind: "confirmation";
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  dialogClass?: string;
  actionsClass?: string;
}

const props = withDefaults(
  defineProps<{
    open?: boolean;
    title?: string;
    description?: string;
    descriptionClass?: string;
    dialogClass?: string;
    overlayClass?: string;
    actionsClass?: string;
    closeOnOverlay?: boolean;
    showCloseButton?: boolean;
    spec?: ConfirmationModalSpec;
  }>(),
  {
    description: undefined,
    descriptionClass: "",
    dialogClass: "",
    overlayClass: "",
    actionsClass: "",
    closeOnOverlay: true,
    showCloseButton: true,
  },
);

const emit = defineEmits<{
  (event: "close"): void;
  (event: "keydown", keyboardEvent: KeyboardEvent): void;
  (event: "confirm"): void;
}>();

const { t } = useI18n();
const titleId = `modal-title-${useId()}`;
const descriptionId = `modal-description-${useId()}`;
const dialog = ref<HTMLElement | null>(null);
const isOpen = () => props.spec?.open ?? props.open;
const title = () => props.spec?.title ?? props.title ?? "";
const description = () =>
  props.spec?.description ?? props.description;
const dialogClass = () => props.spec?.dialogClass ?? props.dialogClass;
useModalFocus(dialog, () => !!isOpen(), () => emit("close"));

function closeFromOverlay() {
  if (props.closeOnOverlay) emit("close");
}
</script>

<template>
  <div
    v-if="isOpen()"
    class="save-choice-overlay"
    :class="overlayClass"
    @click.self="closeFromOverlay"
    @keydown="emit('keydown', $event)"
  >
    <section
      ref="dialog"
      class="save-choice-modal"
      :class="dialogClass()"
      role="dialog"
      aria-modal="true"
      tabindex="-1"
      :aria-labelledby="titleId"
      :aria-describedby="description() ? (spec?.dialogClass === 'flow-delete-dialog' ? 'flow-delete-message' : descriptionId) : undefined"
    >
      <slot name="header" :title-id="titleId">
        <header class="save-choice-header">
          <h3 :id="titleId">{{ title() }}</h3>
          <p
            v-if="description()"
            :id="spec?.dialogClass === 'flow-delete-dialog' ? 'flow-delete-message' : descriptionId"
            :role="spec?.dialogClass === 'flow-delete-dialog' ? 'note' : undefined"
            :aria-label="spec?.dialogClass === 'flow-delete-dialog' ? description() : undefined"
            :class="descriptionClass"
          >
            {{ description() }}
          </p>
        </header>
      </slot>
      <button
        v-if="showCloseButton"
        class="base-modal-close"
        :id="spec?.dialogClass === 'flow-delete-dialog' ? 'flow-delete-modal-close' : undefined"
        type="button"
        :aria-label="t('common.close')"
        :title="t('common.close')"
        @click="emit('close')"
      >
        <PhX :size="16" aria-hidden="true" />
      </button>

      <slot />

      <template v-if="spec?.kind === 'confirmation'">
        <footer
          class="save-choice-actions"
          :class="[actionsClass, spec.actionsClass]"
        >
          <button
            v-if="spec.cancelLabel"
            class="save-choice-secondary"
            :id="spec.dialogClass === 'flow-delete-dialog' ? 'flow-delete-modal-cancel' : spec.dialogClass === 'file-autosave-dialog' ? 'file-autosave-cancel' : undefined"
            type="button"
            @click="emit('close')"
          >
            <PhX :size="16" aria-hidden="true" />
            {{ spec.cancelLabel }}
          </button>
          <button
            class="save-choice-primary"
            :id="spec.dialogClass === 'flow-delete-dialog' ? 'flow-delete-modal-confirm' : spec.dialogClass === 'file-autosave-dialog' ? 'file-autosave-confirm' : undefined"
            :class="{ 'base-modal-confirm-danger': spec.danger }"
            type="button"
            @click="emit('confirm')"
          >
            <PhTrash v-if="spec.danger" :size="16" aria-hidden="true" />
            <PhCheck v-else :size="16" aria-hidden="true" />
            {{ spec.confirmLabel }}
          </button>
        </footer>
      </template>

      <footer
        v-else-if="$slots.actions"
        class="save-choice-actions"
        :class="actionsClass"
      >
        <slot name="actions" />
      </footer>
    </section>
  </div>
</template>

<style>
.save-choice-actions.modal-actions-spaced {
  margin-top: 20px;
}

.save-choice-header .alert-modal-description {
  margin-top: 8px;
}

.base-modal-confirm-danger {
  background: #c0392b;
}
</style>
