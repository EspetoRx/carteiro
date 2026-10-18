<script setup lang="ts">
import { PhKeyboard, PhPencilSimple, PhArrowCounterClockwise } from "@phosphor-icons/vue";
import { useI18n } from "../../i18n";
import { shortcutDefinitions } from "../../utils/settings/shortcuts";
import type { SettingsShortcuts } from "../../composables/settings/useSettingsShortcuts";
defineProps<{ shortcuts: SettingsShortcuts }>();
const { t } = useI18n();
</script>

<template>
  <section
    id="settings-panel-shortcuts"
    class="settings-section"
    role="tabpanel"
    aria-labelledby="settings-tab-shortcuts"
    tabindex="0"
  >
    <header class="settings-section__header">
      <h2>{{ t("settings.shortcuts.title") }}</h2>
      <p>{{ t("settings.shortcuts.description") }}</p>
    </header>

    <p class="shortcut-hint">
      <PhKeyboard :size="16" weight="bold" aria-hidden="true" />
      <span>{{ t("settings.shortcuts.hint") }}</span>
    </p>

    <div class="shortcut-platforms" role="tablist">
      <button
        v-for="item in shortcuts.shortcutPlatforms"
        :key="item.id"
        :id="`settings-platform-${item.id}`"
        type="button"
        role="tab"
        class="shortcut-platform"
        :class="{ selected: shortcuts.shortcutPlatform === item.id }"
        :aria-selected="shortcuts.shortcutPlatform === item.id"
        @click="shortcuts.selectPlatform(item.id)"
      >
        {{ item.label }}
        <span v-if="item.id === shortcuts.platform" class="shortcut-platform__current">
          {{ t("settings.shortcuts.current") }}
        </span>
      </button>
    </div>

    <p v-if="shortcuts.shortcutPlatform !== shortcuts.platform" class="shortcut-notice">
      {{
        t("settings.shortcuts.otherPlatform", { platform: shortcuts.selectedPlatformLabel })
      }}
    </p>

    <div class="shortcut-list">
      <div
        v-for="definition in shortcutDefinitions"
        :key="definition.id"
        :id="`settings-shortcut-row-${definition.id}`"
        role="group"
        :aria-label="`${t(definition.labelKey)} ${shortcuts.conflictWith(definition.id) ? t('settings.shortcuts.conflictWith', { name: shortcuts.conflictWith(definition.id) || '' }) : ''}`"
        class="shortcut-row"
        :class="{
          conflict: shortcuts.conflictWith(definition.id),
          recording: shortcuts.recordingId === definition.id,
        }"
      >
        <div class="shortcut-row__label">
          <span>{{ t(definition.labelKey) }}</span>
          <small v-if="shortcuts.conflictWith(definition.id)" class="shortcut-row__conflict">
            {{
              t("settings.shortcuts.conflictWith", {
                name: shortcuts.conflictWith(definition.id) || "",
              })
            }}
          </small>
        </div>

        <div class="shortcut-row__actions">
          <button
            :id="`settings-shortcut-${definition.id}`"
            type="button"
            class="shortcut-keys"
            :class="{ recording: shortcuts.recordingId === definition.id }"
            :aria-label="
              `${t('settings.shortcuts.editAria', { name: t(definition.labelKey) })} (${shortcuts.shortcutKeys(definition.id).join(' ') || t('settings.shortcuts.empty')})`
            "
            @click="shortcuts.startRecording(definition.id)"
          >
            <template v-if="shortcuts.recordingId === definition.id">
              <kbd v-for="(key, index) in shortcuts.recordingKeys" :key="`live-${index}`">
                {{ key }}
              </kbd>
              <span class="shortcut-keys__recording">
                {{ t("settings.shortcuts.recording") }}
              </span>
            </template>
            <template v-else>
              <kbd
                v-for="(key, index) in shortcuts.shortcutKeys(definition.id)"
                :key="`key-${index}`"
              >
                {{ key }}
              </kbd>
              <span v-if="!shortcuts.shortcutKeys(definition.id).length" class="shortcut-keys__empty">
                {{ t("settings.shortcuts.empty") }}
              </span>
            </template>
          </button>

          <button
            id="settings-shortcut-cancel"
            v-if="shortcuts.recordingId === definition.id"
            type="button"
            class="shortcut-action"
            :title="t('settings.shortcuts.cancel')"
            @click="shortcuts.stopRecording"
          >
            {{ t("settings.shortcuts.cancel") }}
          </button>
          <template v-else>
            <button
              :id="`settings-shortcut-edit-${definition.id}`"
              type="button"
              class="shortcut-action icon"
              :title="t('settings.shortcuts.edit')"
              :aria-label="
                t('settings.shortcuts.editAria', { name: t(definition.labelKey) })
              "
              @click="shortcuts.startRecording(definition.id)"
            >
              <PhPencilSimple :size="15" weight="bold" aria-hidden="true" />
            </button>
            <button
              :id="`settings-shortcut-reset-${definition.id}`"
              type="button"
              class="shortcut-action icon"
              :disabled="!shortcuts.isCustomized(definition.id)"
              :title="t('settings.shortcuts.restoreOne')"
              :aria-label="
                t('settings.shortcuts.restoreOneAria', {
                  name: t(definition.labelKey),
                })
              "
              @click="shortcuts.resetShortcut(definition.id, shortcuts.shortcutPlatform)"
            >
              <PhArrowCounterClockwise :size="15" weight="bold" aria-hidden="true" />
            </button>
          </template>
        </div>
      </div>
    </div>

    <button id="settings-shortcuts-reset" type="button" class="shortcut-reset" @click="shortcuts.resetShortcuts">
      {{ t("settings.shortcuts.reset") }}
    </button>
  </section>
</template>
