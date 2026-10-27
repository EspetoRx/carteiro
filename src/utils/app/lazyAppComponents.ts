import { defineAsyncComponent, type Component } from "vue";

const components = import.meta.glob<{ default: Component }>([
  "../../components/requests/RequestPanel.vue",
  "../../components/requests/ResponsePanel.vue",
  "../../components/app/AppHeader.vue",
  "../../components/app/TabBar.vue",
  "../../components/app/AppStatusBar.vue",
  "../../components/environments/EnvironmentVariablesTab.vue",
  "../../components/settings/SettingsTab.vue",
  "../../components/files/ExportSidebar.vue",
  "../../components/app/LeftSidebar.vue",
  "../../components/flows/FlowsPanel.vue",
  "../../components/developer-tools/TerminalPanel.vue",
  "../../components/git/GitDiffTab.vue",
  "../../components/git/GitHistoryTab.vue",
  "../../components/git/GitFileEditorTab.vue",
  "../../components/files/MarkdownEditorTab.vue",
  "../../components/requests/protocols/WebSocketPanel.vue",
  "../../components/requests/protocols/SocketIoPanel.vue",
  "../../components/requests/protocols/GraphQLPanel.vue",
  "../../components/requests/protocols/GrpcPanel.vue",
  "../../components/requests/protocols/MqttPanel.vue",
  "../../components/requests/protocols/EventStreamPanel.vue",
  "../../components/documentation/DocumentationView.vue",
]);

export const RequestPanel = defineAsyncComponent(() =>
  components["../../components/requests/RequestPanel.vue"](),
);
export const ResponsePanel = defineAsyncComponent(() =>
  components["../../components/requests/ResponsePanel.vue"](),
);
export const AppHeader = defineAsyncComponent(() =>
  components["../../components/app/AppHeader.vue"](),
);
export const TabBar = defineAsyncComponent(() => components["../../components/app/TabBar.vue"]());
export const AppStatusBar = defineAsyncComponent(() =>
  components["../../components/app/AppStatusBar.vue"](),
);
export const EnvironmentVariablesTab = defineAsyncComponent(() =>
  components["../../components/environments/EnvironmentVariablesTab.vue"](),
);
export const SettingsTab = defineAsyncComponent(() =>
  components["../../components/settings/SettingsTab.vue"](),
);
export const ExportSidebar = defineAsyncComponent(() =>
  components["../../components/files/ExportSidebar.vue"](),
);
export const LeftSidebar = defineAsyncComponent(() =>
  components["../../components/app/LeftSidebar.vue"](),
);
export const FlowsPanel = defineAsyncComponent(() =>
  components["../../components/flows/FlowsPanel.vue"](),
);
export const TerminalPanel = defineAsyncComponent(() =>
  components["../../components/developer-tools/TerminalPanel.vue"](),
);
export const GitDiffTab = defineAsyncComponent(() =>
  components["../../components/git/GitDiffTab.vue"](),
);
export const GitHistoryTab = defineAsyncComponent(() =>
  components["../../components/git/GitHistoryTab.vue"](),
);
export const GitFileEditorTab = defineAsyncComponent(() =>
  components["../../components/git/GitFileEditorTab.vue"](),
);
export const MarkdownEditorTab = defineAsyncComponent(() =>
  components["../../components/files/MarkdownEditorTab.vue"](),
);
export const WebSocketPanel = defineAsyncComponent(() =>
  components["../../components/requests/protocols/WebSocketPanel.vue"](),
);
export const SocketIoPanel = defineAsyncComponent(() =>
  components["../../components/requests/protocols/SocketIoPanel.vue"](),
);
export const GraphQLPanel = defineAsyncComponent(() =>
  components["../../components/requests/protocols/GraphQLPanel.vue"](),
);
export const GrpcPanel = defineAsyncComponent(() =>
  components["../../components/requests/protocols/GrpcPanel.vue"](),
);
export const MqttPanel = defineAsyncComponent(() =>
  components["../../components/requests/protocols/MqttPanel.vue"](),
);
export const EventStreamPanel = defineAsyncComponent(() =>
  components["../../components/requests/protocols/EventStreamPanel.vue"](),
);
export const DocumentationView = defineAsyncComponent(() =>
  components["../../components/documentation/DocumentationView.vue"](),
);
