<script setup lang="ts">
import { toRef } from "vue";
import { PhArrowsLeftRight, PhCaretLeft, PhCaretRight, PhCertificate, PhGlobe, PhKeyboard, PhShieldCheck, PhSlidersHorizontal, PhSun } from "@phosphor-icons/vue";
import { useI18n } from "../../i18n";
import type { SettingsSection } from "../../types/settings/navigation";
import { settingsSections as sections } from "../../utils/settings/sections";
import type { useSettingsNavigation } from "../../composables/settings/useSettingsNavigation";
const props = defineProps<{ navigation: ReturnType<typeof useSettingsNavigation> }>();
const activeSection = defineModel<SettingsSection>({ required: true });
const settingsNavigation = toRef(props.navigation, "settingsNavigation");
const { t } = useI18n();
</script>

<template>
  <div class="settings-navigation-shell">
    <button
      v-if="navigation.isCompactNavigation"
      type="button"
      class="settings-navigation__scroll-button"
      :aria-label="t('settings.navigationPrevious')"
      :title="t('settings.navigationPrevious')"
      :disabled="!navigation.canScrollNavigationBackward"
      @click="navigation.scrollNavigation(-1)"
    >
      <PhCaretLeft :size="18" weight="bold" aria-hidden="true" />
    </button>

    <nav
      ref="settingsNavigation"
      class="settings-navigation"
      role="tablist"
      :aria-label="t('settings.sectionsAria')"
      @scroll="navigation.updateNavigationScrollControls"
    >
      <button
        v-for="section in sections"
        :id="`settings-tab-${section.id}`"
        :key="section.id"
        type="button"
        role="tab"
        class="settings-navigation__item"
        :class="{ active: activeSection === section.id }"
        :aria-selected="activeSection === section.id"
        :aria-controls="`settings-panel-${section.id}`"
        @click="activeSection = section.id"
      >
        <PhSlidersHorizontal
          v-if="section.id === 'general'"
          :size="17"
          aria-hidden="true"
        />
        <PhArrowsLeftRight
          v-else-if="section.id === 'proxy'"
          :size="17"
          aria-hidden="true"
        />
        <PhCertificate
          v-else-if="section.id === 'certificates'"
          :size="17"
          aria-hidden="true"
        />
        <PhSun v-else-if="section.id === 'appearance'" :size="17" aria-hidden="true" />
        <PhGlobe v-else-if="section.id === 'language'" :size="17" aria-hidden="true" />
        <PhShieldCheck v-else-if="section.id === 'security'" :size="17" aria-hidden="true" />
        <PhKeyboard v-else :size="17" aria-hidden="true" />
        <span>{{ t(section.labelKey) }}</span>
      </button>
    </nav>

    <button
      v-if="navigation.isCompactNavigation"
      type="button"
      class="settings-navigation__scroll-button"
      :aria-label="t('settings.navigationNext')"
      :title="t('settings.navigationNext')"
      :disabled="!navigation.canScrollNavigationForward"
      @click="navigation.scrollNavigation(1)"
    >
      <PhCaretRight :size="18" weight="bold" aria-hidden="true" />
    </button>
  </div>

  <div
    class="settings-navigation__resize"
    role="separator"
    aria-orientation="vertical"
    :aria-label="t('settings.navigationResize')"
    :aria-valuenow="navigation.settingsNavigationWidth"
    :aria-valuemin="navigation.minimumNavigationWidth"
    :aria-valuemax="navigation.getMaximumNavigationWidth()"
    tabindex="0"
    @pointerdown="navigation.startResizingNavigation"
    @keydown="navigation.handleNavigationResizeKeydown"
  ></div>
</template>
