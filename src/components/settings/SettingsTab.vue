<script setup lang="ts">
import { ref, toRef } from "vue";
import { PhGear } from "@phosphor-icons/vue";
import { useI18n } from "../../i18n";
import type { ThemeMode } from "../../utils/settings/themes";
import type { SettingsSection } from "../../types/settings/navigation";
import { useSettingsNavigation } from "../../composables/settings/useSettingsNavigation";
import { useSettingsShortcuts } from "../../composables/settings/useSettingsShortcuts";
import SettingsNavigation from "./SettingsNavigation.vue";
import GeneralSettingsSection from "./GeneralSettingsSection.vue";
import ProxySettingsSection from "./ProxySettingsSection.vue";
import CertificatesSettingsSection from "./CertificatesSettingsSection.vue";
import AppearanceSettingsSection from "./AppearanceSettingsSection.vue";
import LanguageSettingsSection from "./LanguageSettingsSection.vue";
import ShortcutsSettingsSection from "./ShortcutsSettingsSection.vue";
import SecuritySettingsSection from "./SecuritySettingsSection.vue";

defineProps<{ themeMode: ThemeMode }>();
const emit = defineEmits<{ (event: "set-theme", mode: ThemeMode): void }>();
const { t } = useI18n();
const activeSection = ref<SettingsSection>("general");
const navigation = useSettingsNavigation();
const settingsLayout = toRef(navigation, "settingsLayout");
const shortcuts = useSettingsShortcuts();
</script>

<template>
  <section id="settings-view" class="settings-tab">
    <header class="settings-tab__header">
      <PhGear :size="20" weight="bold" aria-hidden="true" />
      <div class="settings-tab__heading">
        <h1>{{ t("settings.title") }}</h1>
        <span>{{ t("settings.subtitle") }}</span>
      </div>
    </header>

    <div
      ref="settingsLayout"
      class="settings-tab__layout"
      :class="{ 'is-compact': navigation.isCompactNavigation }"
      :style="{
        '--settings-navigation-width': `${navigation.settingsNavigationWidth}px`,
      }"
    >
      <SettingsNavigation :navigation="navigation" v-model="activeSection" />

      <div class="settings-tab__content">
        <section
          v-if="activeSection === 'general'"
          id="settings-panel-general"
          role="tabpanel"
          aria-labelledby="settings-tab-general"
          tabindex="0"
        >
          <GeneralSettingsSection />
        </section>

        <ProxySettingsSection
          v-else-if="activeSection === 'proxy'"
          id="settings-panel-proxy"
          role="tabpanel"
          aria-labelledby="settings-tab-proxy"
          tabindex="0"
        />

        <CertificatesSettingsSection
          v-else-if="activeSection === 'certificates'"
          id="settings-panel-certificates"
          role="tabpanel"
          aria-labelledby="settings-tab-certificates"
          tabindex="0"
        />

        <AppearanceSettingsSection
          v-else-if="activeSection === 'appearance'"
          :theme-mode="themeMode"
          @set-theme="emit('set-theme', $event)"
        />
        <LanguageSettingsSection v-else-if="activeSection === 'language'" />
        <SecuritySettingsSection v-else-if="activeSection === 'security'"
          id="settings-panel-security" role="tabpanel" aria-labelledby="settings-tab-security" tabindex="0" />
        <ShortcutsSettingsSection v-else :shortcuts="shortcuts" />
      </div>
    </div>
  </section>
</template>

<style src="../../styles/settings/settings-tab.css"></style>
