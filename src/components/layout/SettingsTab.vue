<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { Icon } from "@iconify/vue";
import {
  PhArrowCounterClockwise,
  PhArrowsLeftRight,
  PhCaretLeft,
  PhCaretRight,
  PhCertificate,
  PhCheck,
  PhComputerTower,
  PhGear,
  PhGlobe,
  PhKeyboard,
  PhMoon,
  PhPencilSimple,
  PhSlidersHorizontal,
  PhSun,
} from "@phosphor-icons/vue";
import { useI18n } from "../../i18n";
import type { Locale } from "../../i18n";
import {
  systemThemeOption,
  themeGroups,
  themePalettes,
} from "../../utils/themes";
import type { ThemeId, ThemeMode } from "../../utils/themes";
import GeneralSettingsSection from "./settings/GeneralSettingsSection.vue";
import ProxySettingsSection from "./settings/ProxySettingsSection.vue";
import CertificatesSettingsSection from "./settings/CertificatesSettingsSection.vue";
import {
  bindingFromKeyboardEvent,
  formatShortcutParts,
  getShortcutBinding,
  isShortcutCustomized,
  resumeNativeShortcuts,
  shortcutDefinitions,
  suspendNativeShortcuts,
  useShortcuts,
  type ShortcutPlatform,
} from "../../utils/shortcuts";

type SettingsSection =
  | "general"
  | "proxy"
  | "certificates"
  | "appearance"
  | "language"
  | "shortcuts";

const { t, locale, locales, setLocale } = useI18n();
const activeSection = ref<SettingsSection>("general");
const { platform, updateShortcut, resetShortcut, resetShortcuts } = useShortcuts();
const shortcutPlatform = ref<ShortcutPlatform>(platform);
const SETTINGS_NAV_WIDTH_KEY = "carteiro-settings-navigation-width";
const minimumNavigationWidth = 140;
const maximumNavigationWidth = 360;

function readNavigationWidth() {
  try {
    const storedWidth = Number(localStorage.getItem(SETTINGS_NAV_WIDTH_KEY));
    if (!Number.isFinite(storedWidth) || storedWidth === 0) return 176;
    return Math.min(
      maximumNavigationWidth,
      Math.max(minimumNavigationWidth, storedWidth),
    );
  } catch (error) {
    console.error("Unable to read settings navigation width.", error);
    return 176;
  }
}

const settingsNavigationWidth = ref(readNavigationWidth());
const settingsLayout = ref<HTMLElement | null>(null);
const settingsNavigation = ref<HTMLElement | null>(null);
const isCompactNavigation = ref(false);
const canScrollNavigationBackward = ref(false);
const canScrollNavigationForward = ref(false);
let resizeStartX = 0;
let resizeStartWidth = settingsNavigationWidth.value;
let isResizingNavigation = false;
let navigationResizeObserver: ResizeObserver | null = null;
let navigationItemsResizeObserver: ResizeObserver | null = null;

defineProps<{
  themeMode: ThemeMode;
}>();

const emit = defineEmits<{
  (e: "set-theme", mode: ThemeMode): void;
}>();

const sections: ReadonlyArray<{
  id: SettingsSection;
  labelKey:
    | "settings.general.title"
    | "settings.proxy.title"
    | "settings.certificates.title"
    | "settings.appearance.title"
    | "settings.language.title"
    | "settings.shortcuts.title";
}> = [
  { id: "general", labelKey: "settings.general.title" },
  { id: "proxy", labelKey: "settings.proxy.title" },
  { id: "certificates", labelKey: "settings.certificates.title" },
  { id: "appearance", labelKey: "settings.appearance.title" },
  { id: "language", labelKey: "settings.language.title" },
  { id: "shortcuts", labelKey: "settings.shortcuts.title" },
];

function themePreviewStyle(themeId: ThemeId) {
  const palette = themePalettes[themeId];
  return {
    "--preview-background": palette.background,
    "--preview-surface": palette.surface,
    "--preview-text": palette.text,
    "--preview-accent": palette.accent,
  };
}

function changeLocale(code: Locale) {
  setLocale(code);
}

function getMaximumNavigationWidth() {
  const layoutWidth = settingsLayout.value?.clientWidth ?? 720;
  return Math.max(
    minimumNavigationWidth,
    Math.min(maximumNavigationWidth, layoutWidth - 320),
  );
}

function updateNavigationWidth(width: number) {
  settingsNavigationWidth.value = Math.min(
    getMaximumNavigationWidth(),
    Math.max(minimumNavigationWidth, width),
  );
}

function resizeNavigation(event: PointerEvent) {
  updateNavigationWidth(resizeStartWidth + event.clientX - resizeStartX);
}

function persistNavigationWidth() {
  try {
    localStorage.setItem(
      SETTINGS_NAV_WIDTH_KEY,
      String(settingsNavigationWidth.value),
    );
  } catch (error) {
    console.error("Unable to save settings navigation width.", error);
  }
}

function stopResizingNavigation() {
  if (!isResizingNavigation) return;
  isResizingNavigation = false;
  window.removeEventListener("pointermove", resizeNavigation);
  window.removeEventListener("pointerup", stopResizingNavigation);
  window.removeEventListener("pointercancel", stopResizingNavigation);
  persistNavigationWidth();
}

function startResizingNavigation(event: PointerEvent) {
  if (event.button !== 0) return;
  event.preventDefault();
  isResizingNavigation = true;
  resizeStartX = event.clientX;
  resizeStartWidth = settingsNavigationWidth.value;
  window.addEventListener("pointermove", resizeNavigation);
  window.addEventListener("pointerup", stopResizingNavigation);
  window.addEventListener("pointercancel", stopResizingNavigation);
}

function handleNavigationResizeKeydown(event: KeyboardEvent) {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  updateNavigationWidth(
    settingsNavigationWidth.value + (event.key === "ArrowRight" ? 16 : -16),
  );
  persistNavigationWidth();
}

function updateNavigationScrollControls() {
  const navigation = settingsNavigation.value;
  if (!navigation) {
    canScrollNavigationBackward.value = false;
    canScrollNavigationForward.value = false;
    return;
  }
  canScrollNavigationBackward.value = navigation.scrollLeft > 1;
  canScrollNavigationForward.value =
    navigation.scrollLeft + navigation.clientWidth < navigation.scrollWidth - 1;
}

function scrollNavigation(direction: -1 | 1) {
  const navigation = settingsNavigation.value;
  if (!navigation) return;
  navigation.scrollBy({
    left: direction * Math.max(120, navigation.clientWidth * 0.7),
    behavior: "smooth",
  });
}

const shortcutPlatforms: ReadonlyArray<{
  id: ShortcutPlatform;
  label: string;
}> = [
  { id: "macos", label: "macOS" },
  { id: "windows", label: "Windows" },
  { id: "linux", label: "Linux" },
];

const selectedPlatformLabel = computed(
  () =>
    shortcutPlatforms.find((item) => item.id === shortcutPlatform.value)?.label ||
    shortcutPlatform.value,
);

function shortcutKeys(id: string) {  return formatShortcutParts(
    getShortcutBinding(id, shortcutPlatform.value),
    shortcutPlatform.value,
  );
}

function conflictWith(id: string) {
  const binding = getShortcutBinding(id, shortcutPlatform.value);
  if (!binding) return null;
  const other = shortcutDefinitions.find(
    (definition) =>
      definition.id !== id &&
      getShortcutBinding(definition.id, shortcutPlatform.value) === binding,
  );
  return other ? t(other.labelKey) : null;
}

function isCustomized(id: string) {
  return isShortcutCustomized(id, shortcutPlatform.value);
}

const recordingId = ref<string | null>(null);
const recordingKeys = ref<string[]>([]);

function previewKeys(event: KeyboardEvent) {
  const parts: string[] = [];
  if (event.metaKey || event.ctrlKey) {
    parts.push(shortcutPlatform.value === "macos" ? "⌘" : "Ctrl");
  }
  if (event.altKey) parts.push(shortcutPlatform.value === "macos" ? "⌥" : "Alt");
  if (event.shiftKey) parts.push("⇧");
  return parts;
}

function onRecordingKeydown(event: KeyboardEvent) {
  event.preventDefault();
  event.stopPropagation();
  if (event.key === "Escape") {
    stopRecording();
    return;
  }
  recordingKeys.value = previewKeys(event);
  const id = recordingId.value;
  if (!id) return;
  const binding = bindingFromKeyboardEvent(event);
  if (!binding) return;
  updateShortcut(id, binding, shortcutPlatform.value);
  stopRecording();
}

function onRecordingKeyup(event: KeyboardEvent) {
  recordingKeys.value = previewKeys(event);
}

function startRecording(id: string) {
  if (recordingId.value === id) {
    stopRecording();
    return;
  }
  stopRecording();
  recordingId.value = id;
  recordingKeys.value = [];
  window.addEventListener("keydown", onRecordingKeydown, true);
  window.addEventListener("keyup", onRecordingKeyup, true);
  void suspendNativeShortcuts();
}

function stopRecording() {
  if (!recordingId.value) return;
  recordingId.value = null;
  recordingKeys.value = [];
  window.removeEventListener("keydown", onRecordingKeydown, true);
  window.removeEventListener("keyup", onRecordingKeyup, true);
  void resumeNativeShortcuts();
}

onMounted(() => {
  const layout = settingsLayout.value;
  if (!layout) return;

  navigationResizeObserver = new ResizeObserver(([entry]) => {
    isCompactNavigation.value = entry.contentRect.width <= 680;
    requestAnimationFrame(updateNavigationScrollControls);
  });
  navigationResizeObserver.observe(layout);

  const navigation = settingsNavigation.value;
  if (navigation) {
    navigationItemsResizeObserver = new ResizeObserver(updateNavigationScrollControls);
    navigationItemsResizeObserver.observe(navigation);
  }
  updateNavigationScrollControls();
});

onBeforeUnmount(() => {
  navigationResizeObserver?.disconnect();
  navigationItemsResizeObserver?.disconnect();
  stopRecording();
  stopResizingNavigation();
});

function selectPlatform(next: ShortcutPlatform) {
  stopRecording();
  shortcutPlatform.value = next;
}
</script>

<template>
  <section class="settings-tab">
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
      :class="{ 'is-compact': isCompactNavigation }"
      :style="{ '--settings-navigation-width': `${settingsNavigationWidth}px` }"
    >
      <div class="settings-navigation-shell">
        <button
          v-if="isCompactNavigation"
          type="button"
          class="settings-navigation__scroll-button"
          :aria-label="t('settings.navigationPrevious')"
          :title="t('settings.navigationPrevious')"
          :disabled="!canScrollNavigationBackward"
          @click="scrollNavigation(-1)"
        >
          <PhCaretLeft :size="18" weight="bold" aria-hidden="true" />
        </button>

        <nav
          ref="settingsNavigation"
          class="settings-navigation"
          role="tablist"
          :aria-label="t('settings.sectionsAria')"
          @scroll="updateNavigationScrollControls"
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
            <PhKeyboard v-else :size="17" aria-hidden="true" />
            <span>{{ t(section.labelKey) }}</span>
          </button>
        </nav>

        <button
          v-if="isCompactNavigation"
          type="button"
          class="settings-navigation__scroll-button"
          :aria-label="t('settings.navigationNext')"
          :title="t('settings.navigationNext')"
          :disabled="!canScrollNavigationForward"
          @click="scrollNavigation(1)"
        >
          <PhCaretRight :size="18" weight="bold" aria-hidden="true" />
        </button>
      </div>

      <div
        class="settings-navigation__resize"
        role="separator"
        aria-orientation="vertical"
        :aria-label="t('settings.navigationResize')"
        :aria-valuenow="settingsNavigationWidth"
        :aria-valuemin="minimumNavigationWidth"
        :aria-valuemax="getMaximumNavigationWidth()"
        tabindex="0"
        @pointerdown="startResizingNavigation"
        @keydown="handleNavigationResizeKeydown"
      ></div>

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

        <section
          v-else-if="activeSection === 'appearance'"
          id="settings-panel-appearance"
          class="settings-section"
          role="tabpanel"
          aria-labelledby="settings-tab-appearance"
          tabindex="0"
        >
          <header class="settings-section__header">
            <h2>{{ t("settings.appearance.title") }}</h2>
            <p>{{ t("settings.appearance.description") }}</p>
          </header>

          <div
            v-for="group in themeGroups"
            :key="group.scheme"
            class="theme-group"
          >
            <h3>{{ group.label }}</h3>
            <div class="theme-grid">
              <button
                v-for="option in group.options"
                :key="option.id"
                type="button"
                class="theme-card"
                :class="{ selected: themeMode === option.id }"
                :aria-pressed="themeMode === option.id"
                @click="emit('set-theme', option.id)"
              >
                <span
                  class="theme-preview"
                  :style="themePreviewStyle(option.id)"
                  aria-hidden="true"
                >
                  <span class="theme-preview__sidebar">
                    <i></i>
                    <i></i>
                    <i></i>
                  </span>
                  <span class="theme-preview__main">
                    <i class="theme-preview__line"></i>
                    <i class="theme-preview__line short"></i>
                    <i class="theme-preview__button"></i>
                  </span>
                </span>
                <span class="theme-card__footer">
                  <span class="theme-card__name">
                    <PhSun v-if="group.scheme === 'light'" :size="15" />
                    <PhMoon v-else :size="15" />
                    {{ option.label }}
                  </span>
                  <span class="theme-palette" aria-hidden="true">
                    <i
                      v-for="color in themePalettes[option.id]"
                      :key="color"
                      :style="{ backgroundColor: color }"
                    ></i>
                  </span>
                  <PhCheck
                    v-if="themeMode === option.id"
                    :size="16"
                    weight="bold"
                    class="theme-card__check"
                  />
                </span>
              </button>
            </div>
          </div>

          <button
            type="button"
            class="system-theme-card"
            :class="{ selected: themeMode === systemThemeOption.id }"
            :aria-pressed="themeMode === systemThemeOption.id"
            @click="emit('set-theme', systemThemeOption.id)"
          >
            <span class="system-theme-card__preview" aria-hidden="true">
              <i></i><i></i>
            </span>
            <PhComputerTower :size="18" />
            <span>{{ t(systemThemeOption.labelKey) }}</span>
            <small>{{ t("settings.appearance.systemDescription") }}</small>
            <PhCheck
              v-if="themeMode === systemThemeOption.id"
              :size="16"
              weight="bold"
              class="theme-card__check"
            />
          </button>
        </section>

        <section
          v-else-if="activeSection === 'language'"
          id="settings-panel-language"
          class="settings-section"
          role="tabpanel"
          aria-labelledby="settings-tab-language"
          tabindex="0"
        >
          <header class="settings-section__header">
            <h2>{{ t("settings.language.title") }}</h2>
            <p>{{ t("settings.language.description") }}</p>
          </header>

          <div class="language-grid">
            <button
              v-for="option in locales"
              :key="option.code"
              type="button"
              class="language-card"
              :class="{ selected: locale === option.code }"
              :aria-pressed="locale === option.code"
              @click="changeLocale(option.code)"
            >
              <Icon :icon="option.flag" class="language-card__flag" />
              <span>{{ option.label }}</span>
              <PhCheck
                v-if="locale === option.code"
                :size="16"
                weight="bold"
                class="language-card__check"
              />
            </button>
          </div>
        </section>

        <section
          v-else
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
              v-for="item in shortcutPlatforms"
              :key="item.id"
              type="button"
              role="tab"
              class="shortcut-platform"
              :class="{ selected: shortcutPlatform === item.id }"
              :aria-selected="shortcutPlatform === item.id"
              @click="selectPlatform(item.id)"
            >
              {{ item.label }}
              <span v-if="item.id === platform" class="shortcut-platform__current">
                {{ t("settings.shortcuts.current") }}
              </span>
            </button>
          </div>

          <p v-if="shortcutPlatform !== platform" class="shortcut-notice">
            {{
              t("settings.shortcuts.otherPlatform", { platform: selectedPlatformLabel })
            }}
          </p>

          <div class="shortcut-list">
            <div
              v-for="definition in shortcutDefinitions"
              :key="definition.id"
              class="shortcut-row"
              :class="{
                conflict: conflictWith(definition.id),
                recording: recordingId === definition.id,
              }"
            >
              <div class="shortcut-row__label">
                <span>{{ t(definition.labelKey) }}</span>
                <small v-if="conflictWith(definition.id)" class="shortcut-row__conflict">
                  {{
                    t("settings.shortcuts.conflictWith", {
                      name: conflictWith(definition.id) || "",
                    })
                  }}
                </small>
              </div>

              <div class="shortcut-row__actions">
                <button
                  type="button"
                  class="shortcut-keys"
                  :class="{ recording: recordingId === definition.id }"
                  :aria-label="
                    t('settings.shortcuts.editAria', { name: t(definition.labelKey) })
                  "
                  @click="startRecording(definition.id)"
                >
                  <template v-if="recordingId === definition.id">
                    <kbd v-for="(key, index) in recordingKeys" :key="`live-${index}`">
                      {{ key }}
                    </kbd>
                    <span class="shortcut-keys__recording">
                      {{ t("settings.shortcuts.recording") }}
                    </span>
                  </template>
                  <template v-else>
                    <kbd
                      v-for="(key, index) in shortcutKeys(definition.id)"
                      :key="`key-${index}`"
                    >
                      {{ key }}
                    </kbd>
                    <span v-if="!shortcutKeys(definition.id).length" class="shortcut-keys__empty">
                      {{ t("settings.shortcuts.empty") }}
                    </span>
                  </template>
                </button>

                <button
                  v-if="recordingId === definition.id"
                  type="button"
                  class="shortcut-action"
                  :title="t('settings.shortcuts.cancel')"
                  @click="stopRecording"
                >
                  {{ t("settings.shortcuts.cancel") }}
                </button>
                <template v-else>
                  <button
                    type="button"
                    class="shortcut-action icon"
                    :title="t('settings.shortcuts.edit')"
                    :aria-label="
                      t('settings.shortcuts.editAria', { name: t(definition.labelKey) })
                    "
                    @click="startRecording(definition.id)"
                  >
                    <PhPencilSimple :size="15" weight="bold" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    class="shortcut-action icon"
                    :disabled="!isCustomized(definition.id)"
                    :title="t('settings.shortcuts.restoreOne')"
                    :aria-label="
                      t('settings.shortcuts.restoreOneAria', {
                        name: t(definition.labelKey),
                      })
                    "
                    @click="resetShortcut(definition.id, shortcutPlatform)"
                  >
                    <PhArrowCounterClockwise :size="15" weight="bold" aria-hidden="true" />
                  </button>
                </template>
              </div>
            </div>
          </div>

          <button type="button" class="shortcut-reset" @click="resetShortcuts">
            {{ t("settings.shortcuts.reset") }}
          </button>
        </section>
      </div>
    </div>
  </section>
</template>

<style scoped src="../../styles/layout/settings-tab.css"></style>
