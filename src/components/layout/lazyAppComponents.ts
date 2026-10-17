import { defineAsyncComponent, type Component } from "vue";

const components = import.meta.glob<{ default: Component }>([
  "../requests/RequestPanel.vue",
  "../requests/ResponsePanel.vue",
  "./AppHeader.vue",
  "./TabBar.vue",
  "./AppStatusBar.vue",
  "./EnvironmentVariablesTab.vue",
  "./SettingsTab.vue",
  "./ExportSidebar.vue",
  "./LeftSidebar.vue",
  "../left-sidebar/FlowsPanel.vue",
  "./TerminalPanel.vue",
  "./GitDiffTab.vue",
  "./GitHistoryTab.vue",
  "./GitFileEditorTab.vue",
  "./MarkdownEditorTab.vue",
  "../protocols/WebSocketPanel.vue",
  "../protocols/SocketIoPanel.vue",
  "../protocols/GraphQLPanel.vue",
  "../protocols/GrpcPanel.vue",
  "../protocols/MqttPanel.vue",
  "../protocols/EventStreamPanel.vue",
  "./DocumentationView.vue",
]);

export const RequestPanel = defineAsyncComponent(
  () => components["../requests/RequestPanel.vue"](),
);
export const ResponsePanel = defineAsyncComponent(
  () => components["../requests/ResponsePanel.vue"](),
);
export const AppHeader = defineAsyncComponent(
  () => components["./AppHeader.vue"](),
);
export const TabBar = defineAsyncComponent(() => components["./TabBar.vue"]());
export const AppStatusBar = defineAsyncComponent(
  () => components["./AppStatusBar.vue"](),
);
export const EnvironmentVariablesTab = defineAsyncComponent(
  () => components["./EnvironmentVariablesTab.vue"](),
);
export const SettingsTab = defineAsyncComponent(
  () => components["./SettingsTab.vue"](),
);
export const ExportSidebar = defineAsyncComponent(
  () => components["./ExportSidebar.vue"](),
);
export const LeftSidebar = defineAsyncComponent(
  () => components["./LeftSidebar.vue"](),
);
export const FlowsPanel = defineAsyncComponent(
  () => components["../left-sidebar/FlowsPanel.vue"](),
);
export const TerminalPanel = defineAsyncComponent(
  () => components["./TerminalPanel.vue"](),
);
export const GitDiffTab = defineAsyncComponent(
  () => components["./GitDiffTab.vue"](),
);
export const GitHistoryTab = defineAsyncComponent(
  () => components["./GitHistoryTab.vue"](),
);
export const GitFileEditorTab = defineAsyncComponent(
  () => components["./GitFileEditorTab.vue"](),
);
export const MarkdownEditorTab = defineAsyncComponent(
  () => components["./MarkdownEditorTab.vue"](),
);
export const WebSocketPanel = defineAsyncComponent(
  () => components["../protocols/WebSocketPanel.vue"](),
);
export const SocketIoPanel = defineAsyncComponent(
  () => components["../protocols/SocketIoPanel.vue"](),
);
export const GraphQLPanel = defineAsyncComponent(
  () => components["../protocols/GraphQLPanel.vue"](),
);
export const GrpcPanel = defineAsyncComponent(
  () => components["../protocols/GrpcPanel.vue"](),
);
export const MqttPanel = defineAsyncComponent(
  () => components["../protocols/MqttPanel.vue"](),
);
export const EventStreamPanel = defineAsyncComponent(
  () => components["../protocols/EventStreamPanel.vue"](),
);
export const DocumentationView = defineAsyncComponent(
  () => components["./DocumentationView.vue"](),
);
