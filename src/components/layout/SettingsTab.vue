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

<style scoped>
.settings-tab {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  background: var(--bg-card);
}

.settings-tab__header {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 52px;
  padding: 0 16px;
  border-bottom: 1px solid var(--border-color);
  color: var(--text-main);
}

.settings-tab__heading {
  min-width: 0;
}

.settings-tab__heading h1 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}

.settings-tab__heading span {
  display: block;
  overflow: hidden;
  margin-top: 2px;
  color: var(--text-muted);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.settings-tab__layout {
  display: grid;
  flex: 1;
  grid-template-columns:
    minmax(140px, var(--settings-navigation-width, 176px))
    6px
    minmax(0, 1fr);
  min-height: 0;
  min-width: 0;
  width: 100%;
  box-sizing: border-box;
}

.settings-navigation {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 4px;
  padding: 12px 8px;
  border-right: 1px solid var(--border-color);
  background: var(--bg-subtle);
}

.settings-navigation-shell {
  display: contents;
}

.settings-navigation__scroll-button {
  display: inline-flex;
  flex: 0 0 34px;
  align-items: center;
  justify-content: center;
  border: 0;
  background: var(--bg-subtle);
  color: var(--text-muted);
  cursor: pointer;
}

.settings-navigation__scroll-button:hover:not(:disabled) {
  color: var(--text-main);
  background: var(--bg-hover);
}

.settings-navigation__scroll-button:disabled {
  opacity: 0.35;
  cursor: default;
}

.settings-navigation__resize {
  position: relative;
  z-index: 1;
  cursor: col-resize;
  touch-action: none;
  user-select: none;
}

.settings-navigation__resize::after {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 2px;
  width: 2px;
  background: transparent;
  content: "";
}

.settings-navigation__resize:hover::after,
.settings-navigation__resize:focus-visible::after {
  background: var(--accent-color);
}

.settings-navigation__resize:focus-visible {
  outline: none;
}

.settings-navigation__item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 9px 10px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--text-muted);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}

.settings-navigation__item:hover {
  background: var(--bg-hover);
  color: var(--text-main);
}

.settings-navigation__item.active {
  background: color-mix(in srgb, var(--accent-color) 18%, transparent);
  color: var(--text-main);
  font-weight: 600;
}

.settings-navigation__item.active::before {
  width: 3px;
  height: 18px;
  margin-left: -10px;
  border-radius: 0 2px 2px 0;
  background: var(--accent-color);
  content: "";
}

.settings-tab__content {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
}

.settings-section {
  max-width: 1040px;
  min-height: 100%;
  padding: 24px;
  box-sizing: border-box;
  outline: none;
}

.settings-section__header {
  margin-bottom: 22px;
}

.settings-section__header h2,
.settings-empty-state h2 {
  margin: 0 0 5px;
  color: var(--text-main);
  font-size: 18px;
  font-weight: 600;
}

.settings-section__header p,
.settings-empty-state p {
  margin: 0;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 1.5;
}

.request-settings {
  max-width: 760px;
  overflow: hidden;
  border: 1px solid var(--border-color);
  border-radius: 7px;
  background: var(--bg-card);
}

.request-settings__header {
  padding: 14px 16px;
  border-bottom: 1px solid var(--border-color);
}

.request-settings__header h3 {
  margin: 0 0 4px;
  color: var(--text-main);
  font-size: 13px;
  font-weight: 600;
}

.request-settings__header p {
  margin: 0;
  color: var(--text-muted);
  font-size: 11px;
  line-height: 1.5;
}

.request-settings__list {
  display: flex;
  flex-direction: column;
}

.request-setting {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  min-height: 64px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--border-color);
}

.request-setting:last-child {
  border-bottom: 0;
}

.request-setting__copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  color: var(--text-main);
  font-size: 12px;
}

.request-setting__copy small {
  color: var(--text-muted);
  font-size: 10.5px;
  line-height: 1.4;
}

.request-setting__control {
  flex: 0 0 170px;
  min-width: 0;
  padding: 7px 9px;
  border: 1px solid var(--border-color);
  border-radius: 5px;
  outline: none;
  background: var(--bg-input);
  color: var(--text-main);
  font: inherit;
  font-size: 12px;
}

.request-setting select.request-setting__control {
  flex-basis: 12rem;
  width: 12rem;
  min-width: 12rem;
  height: 42px;
  min-height: 42px;
}

.request-setting__control:focus-visible {
  border-color: var(--accent-color);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent-color) 18%, transparent);
}

.request-setting__input-wrap {
  display: flex;
  flex: 0 0 170px;
  align-items: center;
  gap: 8px;
  color: var(--text-muted);
  font-size: 11px;
}

.request-setting__number {
  flex: 1 1 auto;
  width: 100%;
  text-align: right;
}

.request-setting__switch {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
  padding: 4px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--text-muted);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}

.request-setting__switch:hover {
  color: var(--text-main);
}

.request-setting__switch[aria-checked="true"] {
  color: var(--accent-color);
}

.request-setting__switch-track {
  display: inline-flex;
  align-items: center;
  width: 34px;
  height: 19px;
  padding: 2px;
  box-sizing: border-box;
  border: 1px solid var(--border-color);
  border-radius: 999px;
  background: var(--bg-input);
  transition: background-color 120ms ease, border-color 120ms ease;
}

.request-setting__switch[aria-checked="true"] .request-setting__switch-track {
  justify-content: flex-end;
  border-color: var(--accent-color);
  background: var(--accent-color);
}

.request-setting__switch-thumb {
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: var(--text-muted);
}

.request-setting__switch[aria-checked="true"] .request-setting__switch-thumb {
  background: #fff;
}

.settings-section--empty {
  display: grid;
  place-items: center;
}

.settings-empty-state {
  max-width: 380px;
  color: var(--text-muted);
  text-align: center;
}

.settings-empty-state > svg {
  margin-bottom: 12px;
  color: var(--accent-color);
}

.theme-group + .theme-group {
  margin-top: 24px;
}

.theme-group h3 {
  margin: 0 0 10px;
  color: var(--text-muted);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.theme-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 12px;
}

.theme-card,
.system-theme-card,
.language-card {
  border: 1px solid var(--border-color);
  background: transparent;
  color: var(--text-main);
  cursor: pointer;
}

.theme-card {
  overflow: hidden;
  padding: 0;
  border-radius: 8px;
  text-align: left;
}

.theme-card:hover,
.system-theme-card:hover,
.language-card:hover {
  border-color: color-mix(in srgb, var(--accent-color) 75%, var(--border-color));
}

.theme-card.selected,
.system-theme-card.selected,
.language-card.selected {
  border-color: var(--accent-color);
  box-shadow: 0 0 0 1px var(--accent-color);
}

.theme-preview {
  display: grid;
  grid-template-columns: 27% 1fr;
  height: 86px;
  border-bottom: 1px solid var(--border-color);
  background: var(--preview-background);
}

.theme-preview__sidebar {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 13px 9px;
  background: var(--preview-surface);
}

.theme-preview__sidebar i {
  width: 65%;
  height: 5px;
  border-radius: 2px;
  background: var(--preview-text);
  opacity: 0.45;
}

.theme-preview__sidebar i:first-child {
  width: 85%;
  background: var(--preview-accent);
  opacity: 1;
}

.theme-preview__main {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding: 18px 16px;
}

.theme-preview__line {
  width: 76%;
  height: 6px;
  border-radius: 3px;
  background: var(--preview-text);
  opacity: 0.65;
}

.theme-preview__line.short {
  width: 48%;
  opacity: 0.32;
}

.theme-preview__button {
  width: 42px;
  height: 15px;
  margin-top: 3px;
  border-radius: 3px;
  background: var(--preview-accent);
}

.theme-card__footer {
  display: grid;
  align-items: center;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: 8px;
  min-height: 38px;
  padding: 0 10px;
  background: var(--bg-card);
}

.theme-card__name {
  display: flex;
  align-items: center;
  gap: 6px;
  overflow: hidden;
  font-size: 11px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.theme-palette {
  display: flex;
}

.theme-palette i {
  width: 10px;
  height: 10px;
  margin-left: -2px;
  border: 1px solid color-mix(in srgb, var(--text-main) 20%, transparent);
  border-radius: 50%;
}

.theme-card__check,
.language-card__check {
  color: var(--accent-color);
}

.shortcut-platforms {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-color);
}

.shortcut-platform {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 10px;
  border: 1px solid var(--border-color);
  border-radius: 5px;
  background: transparent;
  color: var(--text-muted);
  font-size: 12px;
  cursor: pointer;
}

.shortcut-platform:hover,
.shortcut-platform.selected {
  border-color: var(--accent-color);
  color: var(--text-main);
}

.shortcut-platform.selected {
  background: color-mix(in srgb, var(--accent-color) 14%, transparent);
  font-weight: 600;
}

.shortcut-platform__current {
  color: var(--accent-color);
  font-size: 10px;
  font-weight: 400;
}

.shortcut-list {
  display: flex;
  flex-direction: column;
  max-width: 760px;
  border: 1px solid var(--border-color);
  border-radius: 7px;
  overflow: hidden;
}

.shortcut-row {
  display: grid;
  align-items: center;
  grid-template-columns: minmax(0, 1fr) minmax(200px, 260px);
  gap: 16px;
  min-height: 48px;
  padding: 6px 12px;
  border-bottom: 1px solid var(--border-color);
}

.shortcut-row:last-child {
  border-bottom: 0;
}

.shortcut-row.conflict {
  background: color-mix(in srgb, #e06c75 9%, transparent);
}

.shortcut-row__label {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  color: var(--text-main);
  font-size: 12px;
}

.shortcut-row__label small {
  color: #e06c75;
  font-size: 10px;
}

.shortcut-hint {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 760px;
  margin: 0 0 14px;
  padding: 9px 11px;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  background: color-mix(in srgb, var(--accent-color) 7%, transparent);
  color: var(--text-muted);
  font-size: 11px;
  line-height: 1.5;
}

.shortcut-hint svg {
  flex-shrink: 0;
  color: var(--accent-color);
}

.shortcut-notice {
  max-width: 760px;
  margin: -6px 0 14px;
  color: var(--text-muted);
  font-size: 11px;
}

.shortcut-row.recording {
  background: color-mix(in srgb, var(--accent-color) 10%, transparent);
}

.shortcut-row__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  min-width: 0;
}

.shortcut-keys {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-height: 30px;
  min-width: 0;
  padding: 4px 8px;
  border: 1px dashed var(--border-color);
  border-radius: 5px;
  background: var(--bg-input);
  color: var(--text-main);
  cursor: pointer;
}

.shortcut-keys:hover {
  border-color: var(--accent-color);
}

.shortcut-keys.recording {
  border-style: solid;
  border-color: var(--accent-color);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent-color) 22%, transparent);
}

.shortcut-keys kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  padding: 2px 5px;
  border: 1px solid var(--border-color);
  border-bottom-width: 2px;
  border-radius: 4px;
  background: var(--bg-main);
  color: var(--text-main);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  line-height: 1.3;
}

.shortcut-keys__recording,
.shortcut-keys__empty {
  color: var(--text-muted);
  font-size: 10.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.shortcut-keys__recording {
  color: var(--accent-color);
}

.shortcut-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 30px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 5px;
  background: transparent;
  color: var(--text-muted);
  font-size: 11px;
  cursor: pointer;
}

.shortcut-action.icon {
  width: 30px;
  padding: 0;
}

.shortcut-action:hover:not(:disabled) {
  border-color: var(--border-color);
  color: var(--text-main);
}

.shortcut-action:disabled {
  opacity: 0.3;
  cursor: default;
}

.shortcut-reset {
  margin-top: 16px;
  padding: 7px 11px;
  border: 1px solid var(--border-color);
  border-radius: 5px;
  background: transparent;
  color: var(--text-muted);
  font-size: 11px;
  cursor: pointer;
}

.shortcut-reset:hover {
  border-color: var(--accent-color);
  color: var(--text-main);
}

.system-theme-card {
  display: grid;
  align-items: center;
  grid-template-columns: 52px auto auto minmax(0, 1fr) auto;
  gap: 10px;
  width: min(100%, 520px);
  margin-top: 24px;
  padding: 8px;
  border-radius: 8px;
  text-align: left;
}

.system-theme-card__preview {
  display: grid;
  grid-template-columns: 1fr 1fr;
  overflow: hidden;
  height: 34px;
  border: 1px solid var(--border-color);
  border-radius: 5px;
}

.system-theme-card__preview i:first-child {
  background: #ffffff;
}

.system-theme-card__preview i:last-child {
  background: #1e1e1e;
}

.system-theme-card > span:not(.system-theme-card__preview) {
  font-size: 12px;
  font-weight: 600;
}

.system-theme-card small {
  color: var(--text-muted);
  font-size: 11px;
}

.language-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 10px;
}

.language-card {
  display: grid;
  align-items: center;
  grid-template-columns: 26px minmax(0, 1fr) auto;
  gap: 10px;
  min-height: 52px;
  padding: 8px 12px;
  border-radius: 7px;
  font-size: 12px;
  text-align: left;
}

.language-card.selected {
  background: color-mix(in srgb, var(--accent-color) 10%, transparent);
  font-weight: 600;
}

.language-card__flag {
  width: 23px;
  font-size: 23px;
}

 .settings-tab__layout.is-compact {
   display: flex;
   flex-direction: column;
 }

 .settings-tab__layout.is-compact .settings-navigation-shell {
   display: flex;
   flex: 0 0 auto;
   align-items: stretch;
   width: 100%;
   min-width: 0;
   border-bottom: 1px solid var(--border-color);
   background: var(--bg-subtle);
 }

 .settings-tab__layout.is-compact .settings-navigation__resize {
   display: none;
 }

 .settings-tab__layout.is-compact .settings-navigation {
   flex: 1 1 0;
   flex-direction: row;
   overflow-x: auto;
   overflow-y: hidden;
   min-width: 0;
   padding: 8px;
   border-right: 0;
   border-bottom: 0;
   scrollbar-width: thin;
 }

 .settings-tab__layout.is-compact .settings-navigation__item {
   flex: 0 0 auto;
   width: auto;
   min-width: max-content;
   padding: 8px 11px;
   white-space: nowrap;
 }

 .settings-tab__layout.is-compact .settings-navigation__item.active::before {
   display: none;
 }

@media (max-width: 720px) {
  .settings-section {
    min-height: auto;
    padding: 18px 14px;
  }

  .settings-section--empty {
    min-height: 260px;
  }

  .theme-grid,
  .language-grid {
    grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  }

  .shortcut-row {
    grid-template-columns: minmax(0, 1fr) minmax(180px, 220px);
    gap: 8px;
  }
}

@media (max-width: 440px) {
  .settings-tab__heading span {
    display: none;
  }

  .settings-section {
    padding: 16px 10px;
  }

  .request-setting {
    align-items: stretch;
    flex-direction: column;
    gap: 10px;
    padding: 11px 12px;
  }

  .request-setting__control,
  .request-setting__input-wrap {
    flex-basis: auto;
    width: 100%;
    box-sizing: border-box;
  }

  .request-setting__switch {
    align-self: flex-start;
  }

  .theme-grid,
  .language-grid {
    grid-template-columns: 1fr;
  }

  .shortcut-row {
    grid-template-columns: 1fr;
    gap: 5px;
    padding: 9px 10px;
  }

  .shortcut-row__actions {
    justify-content: flex-start;
  }

  .system-theme-card {
    grid-template-columns: 44px auto minmax(0, 1fr) auto;
  }

  .system-theme-card > svg:first-of-type {
    display: none;
  }

  .system-theme-card small {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
