import { computed, ref, reactive, onBeforeUnmount } from "vue";
import { useI18n } from "../../i18n";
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
} from "../../utils/settings/shortcuts";

export function useSettingsShortcuts() {
  const { t } = useI18n();
  const { platform, updateShortcut, resetShortcut, resetShortcuts } = useShortcuts();
  const shortcutPlatform = ref<ShortcutPlatform>(platform);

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

  function shortcutKeys(id: string) {
    return formatShortcutParts(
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

  function selectPlatform(next: ShortcutPlatform) {
    stopRecording();
    shortcutPlatform.value = next;
  }
  onBeforeUnmount(stopRecording);

  return reactive({
    shortcutPlatform,
    shortcutPlatforms,
    selectedPlatformLabel,
    shortcutKeys,
    conflictWith,
    isCustomized,
    recordingId,
    recordingKeys,
    startRecording,
    stopRecording,
    selectPlatform,
    platform,
    resetShortcut,
    resetShortcuts,
  });
}

export type SettingsShortcuts = ReturnType<typeof useSettingsShortcuts>;
