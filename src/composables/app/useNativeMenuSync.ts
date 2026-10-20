import { watch } from "vue";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { useI18n } from "../../i18n";
import { useAppState } from "./useAppState";
import { useFlowActions } from "../flows/useFlowActions";
import { useEnvironments } from "../environments/useEnvironments";

export function useNativeMenuSync(options: {
  workspaces: ReturnType<typeof useAppState>["workspaces"];
  activeWorkspaceId: ReturnType<typeof useAppState>["activeWorkspaceId"];
  flows: ReturnType<typeof useFlowActions>["flows"];
  history: ReturnType<typeof useAppState>["history"];
  environments: ReturnType<typeof useEnvironments>["environments"];
  activeEnvironment: ReturnType<typeof useEnvironments>["activeEnvironment"];
  activeEnvId: ReturnType<typeof useEnvironments>["activeEnvId"];
}) {
  const { locale, nativeMenuLabels } = useI18n();

  watch(
    () => [options.workspaces.value.map(({ id, name }) => ({ id, name })), options.activeWorkspaceId.value],
    async () => {
      if (!isTauri()) return;
      try {
        await invoke("update_workspace_menus", {
          workspaces: options.workspaces.value.map(({ id, name }) => ({ id, name })),
          activeId: options.activeWorkspaceId.value,
        });
      } catch (error) {
        console.error("Unable to synchronize native workspace menus.", error);
      }
    },
    { immediate: true, deep: true },
  );

  watch(
    locale,
    async () => {
      try {
        await invoke("set_native_menu_labels", { labels: nativeMenuLabels() });
      } catch {
        // Web preview fallback
      }
    },
    { immediate: true },
  );

  watch(
    () => [
      options.flows.value.map((flow) => ({ id: flow.id, name: flow.name })),
      options.history.value.slice(0, 20).map((item) => item.id),
    ],
    async () => {
      try {
        await invoke("update_flow_menus", {
          flows: options.flows.value.map((flow) => ({
            id: flow.id,
            name: flow.name,
          })),
        });
        await invoke("update_history_menu", {
          items: options.history.value.slice(0, 20).map((item) => ({
            id: item.id,
            name: `${item.method} ${item.title || item.url || "Untitled request"}`,
          })),
          total: options.history.value.length,
        });
      } catch {
        // Web preview fallback
      }
    },
    { immediate: true, deep: true },
  );

  watch(
    () => [
      options.environments.value.map((environment) => ({
        id: environment.id,
        name: environment.name,
      })),
      options.activeEnvId.value,
    ],
    async () => {
      try {
        await invoke("update_environment_menus", {
          environments: options.environments.value.map((environment) => ({
            id: environment.id,
            name: environment.name,
          })),
          hasActive: Boolean(options.activeEnvironment.value),
          activeId: options.activeEnvId.value,
        });
      } catch (error) {
        if (isTauri()) console.error("Unable to synchronize native environment menus.", error);
      }
    },
    { immediate: true, deep: true },
  );
}
