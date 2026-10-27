import { onMounted, onUnmounted, ref, computed, reactive, toRefs } from "vue";
import type { HistoryItem } from "../../../types/history/history";
import { useI18n, type Locale } from "../../../i18n";
import {
  systemThemeOption,
  themeGroups,
  type ThemeMode,
} from "../../../utils/settings/themes";
import { formatShortcut, getShortcutBinding } from "../../../utils/settings/shortcuts";
import type { HeaderProps, HeaderEmits } from "../../../types/app/header";
import { useHeaderWindow } from "./useHeaderWindow";

export function useHeaderController(
  props: Required<Omit<HeaderProps, "currentUrl">> & Pick<HeaderProps, "currentUrl">,
  emit: HeaderEmits,
) {
  const { t, locale, locales, setLocale } = useI18n();
  const isLanguageOpen = ref(false);
  const windowControls = useHeaderWindow(() => toggleMenu("app"));
  const { platform } = windowControls;
  function shortcut(id: string) {
    return formatShortcut(getShortcutBinding(id, platform), platform);
  }

  const openMenu = ref<string | null>(null);
  const isAppearanceOpen = ref(false);
  const openEnvSubmenu = ref<string | null>(null);
  function toggleEnvSubmenu(name: string) {
    openEnvSubmenu.value = openEnvSubmenu.value === name ? null : name;
  }

  const activeWorkspaceName = computed(() => {
    const current = props.workspaces.find(
      (w) => w.id === props.activeWorkspaceId,
    );
    return current ? current.name : t("ws.none");
  });

  const activeWorkspaceIndex = computed(() =>
    props.workspaces.findIndex(
      (workspace) => workspace.id === props.activeWorkspaceId,
    ),
  );
  const canGoToNextWorkspace = computed(
    () =>
      props.workspaces.length > 0 &&
      activeWorkspaceIndex.value < props.workspaces.length - 1,
  );
  const canGoToPreviousWorkspace = computed(
    () => props.workspaces.length > 1 && activeWorkspaceIndex.value > 0,
  );

  const activeEnvName = computed(() => {
    const current = props.environments.find((e) => e.id === props.activeEnvId);
    return current ? current.name : t("env.none");
  });

  const hasActiveEnv = computed(() =>
    props.environments.some((e) => e.id === props.activeEnvId),
  );
  const activeEnvironmentIndex = computed(() =>
    props.environments.findIndex(environment => environment.id === props.activeEnvId),
  );
  const canGoToNextEnvironment = computed(() =>
    props.environments.length > 0 && activeEnvironmentIndex.value < props.environments.length - 1,
  );
  const canGoToPreviousEnvironment = computed(() => activeEnvironmentIndex.value > 0);

  function toggleMenu(menu: string) {
    const nextMenu = openMenu.value === menu ? null : menu;
    openMenu.value = nextMenu;
    if (nextMenu !== "view") {
      isAppearanceOpen.value = false;
      isLanguageOpen.value = false;
    }
    openEnvSubmenu.value = null;
  }

  function activateMenuOnHover(menu: string) {
    if (openMenu.value === null || openMenu.value === menu) return;
    openMenu.value = menu;
    isAppearanceOpen.value = false;
    isLanguageOpen.value = false;
    openEnvSubmenu.value = null;
  }

  function closeMenus() {
    openMenu.value = null;
    isAppearanceOpen.value = false;
    isLanguageOpen.value = false;
    openEnvSubmenu.value = null;
  }

  function toggleAppearance() {
    isAppearanceOpen.value = !isAppearanceOpen.value;
  }

  async function run(action: () => void | Promise<void>) {
    await action();
    closeMenus();
  }

  function handleCloseTab() {
    if (props.tabCount > 0) emit("close-tab");
  }

  function handleCloseAllTabs() {
    if (props.tabCount > 0) emit("close-all-tabs");
  }

  function handleLocale(code: Locale) {
    setLocale(code);
    closeMenus();
  }

  function handleTheme(mode: ThemeMode) {
    emit("set-theme", mode);
    closeMenus();
  }

  function historyEntryTitle(item: HistoryItem) {
    const title = item.title || item.url || t("history.untitled");
    const methodPrefix = new RegExp(
      `^\\s*\\[?${item.method}\\]?\\s*(?::|[-–])?\\s+`,
      "i",
    );
    const strippedTitle = title.replace(methodPrefix, "").trim();
    return strippedTitle || item.url || t("history.untitled");
  }

  function handleDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (!target.closest(".app-menu")) closeMenus();
  }
  function handleEscape(event: KeyboardEvent) {
    if (event.key === "Escape") closeMenus();
  }
  function handleFullScreenShortcut(event: KeyboardEvent) {
    if (windowControls.isDesktop && platform !== "linux") return;
    if (!["Enter", "Return"].includes(event.key) || (!event.ctrlKey && !event.metaKey)) return;
    if ((event.target as HTMLElement)?.closest?.("input, textarea, [contenteditable='true']")) return;
    event.preventDefault();
    closeMenus();
    void windowControls.toggleFullScreen();
  }

  onMounted(() => {
    document.addEventListener("click", handleDocumentClick, true);
    document.addEventListener("keydown", handleEscape);
    window.addEventListener("keydown", handleFullScreenShortcut, true);
  });
  onUnmounted(() => {
    document.removeEventListener("click", handleDocumentClick, true);
    document.removeEventListener("keydown", handleEscape);
    window.removeEventListener("keydown", handleFullScreenShortcut, true);
  });

  return reactive({
    ...toRefs(props),
    ...windowControls,
    emit,
    systemThemeOption,
    themeGroups,
    t,
    locale,
    locales,
    isLanguageOpen,
    shortcut,
    openMenu,
    isAppearanceOpen,
    openEnvSubmenu,
    toggleEnvSubmenu,
    activeWorkspaceName,
    canGoToNextWorkspace,
    canGoToPreviousWorkspace,
    activeEnvName,
    hasActiveEnv,
    canGoToNextEnvironment,
    canGoToPreviousEnvironment,
    toggleMenu,
    activateMenuOnHover,
    closeMenus,
    toggleAppearance,
    run,
    handleCloseTab,
    handleCloseAllTabs,
    handleLocale,
    handleTheme,
    historyEntryTitle,
  });
}

export type HeaderContext = ReturnType<typeof useHeaderController>;
