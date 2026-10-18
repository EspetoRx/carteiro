import type { Tab } from "./tab";

export interface TabBarProps {
  tabs: Tab[];
  activeTabId: string;
  getTabLabel: (tab: Tab) => string;
  isSidebarOpen: boolean;
}

export interface TabBarEmits {
  (event: "select", id: string): void;
  (event: "close", id: string, sourceEvent: Event): void;
  (event: "close-other-tabs", id: string): void;
  (event: "close-tabs-left", id: string): void;
  (event: "close-tabs-right", id: string): void;
  (event: "close-all-tabs"): void;
  (
    event: "move-tab",
    id: string,
    targetId: string,
    position: "before" | "after",
  ): void;
  (event: "reorder-tabs", ids: string[]): void;
  (event: "save-tab", id: string): void;
  (event: "save-to-collection", id: string): void;
  (event: "duplicate-tab", id: string): void;
  (event: "add"): void;
  (event: "toggle-sidebar"): void;
  (event: "rename", payload: { id: string; name: string }): void;
}
