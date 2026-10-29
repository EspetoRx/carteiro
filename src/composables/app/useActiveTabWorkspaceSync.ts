import { watch, type ComputedRef, type Ref } from "vue";
import type { Tab } from "../../types/app/tab";
import type { LeftSidebarTab } from "../../types/app/sidebar";

export function useActiveTabWorkspaceSync(options: {
  activeTab: ComputedRef<Tab | null | undefined>;
  activeWorkspaceId: Ref<string>;
  leftSidebarTab: Ref<LeftSidebarTab>;
  isLeftSidebarOpen: Ref<boolean>;
}) {
  watch(
    options.activeTab,
    (newTab) => {
      if (!newTab) return;

      if (newTab.gitFileEditor) {
        if (newTab.gitFileEditor.workspaceId !== options.activeWorkspaceId.value) {
          options.activeWorkspaceId.value = newTab.gitFileEditor.workspaceId;
        }
        options.leftSidebarTab.value = "git-files";
        options.isLeftSidebarOpen.value = true;
        return;
      }

      if (newTab.flowId) {
        options.leftSidebarTab.value = "flows";
        return;
      }

      if (newTab.savedRequestId && newTab.workspaceId) {
        options.leftSidebarTab.value = "workspaces";
        if (newTab.workspaceId !== options.activeWorkspaceId.value) {
          options.activeWorkspaceId.value = newTab.workspaceId;
        }
      }

      const tabWorkspaceId =
        newTab.gitFileHistory?.workspaceId ||
        newTab.gitHistory?.workspaceId ||
        newTab.gitDiff?.workspaceId ||
        newTab.markdownEditor?.workspaceId;
      if (tabWorkspaceId && tabWorkspaceId !== options.activeWorkspaceId.value) {
        options.activeWorkspaceId.value = tabWorkspaceId;
      }
      if (newTab.markdownEditor) options.leftSidebarTab.value = "git-files";
    },
    { immediate: true },
  );
}
