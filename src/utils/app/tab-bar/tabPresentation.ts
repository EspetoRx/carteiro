import type { Tab } from "../../../types/app/tab";

export function isRenameProtected(tab: Tab): boolean {
  return Boolean(
    tab.documentation || tab.gitDiff || tab.gitHistory || tab.gitFileHistory,
  );
}

export function getTabBadge(tab: Tab, compact = false) {
  if (tab.documentation) return { kind: "settings", label: "DOC" };
  if (tab.isSettings) return { kind: "settings", label: "SET" };
  if (tab.environmentId) return { kind: "environment", label: "VARS" };
  if (!compact) {
    if (tab.gitDiff) return { kind: "git-diff", label: "DIFF" };
    if (tab.gitHistory || tab.gitFileHistory) {
      return { kind: "git-diff", label: "GIT" };
    }
    if (tab.markdownEditor) return { kind: "markdown", label: "MD" };
  }
  if (tab.protocol && tab.protocol !== "http") {
    const labels: Record<string, string> = {
      websocket: "WS",
      socketio: "SIO",
      graphql: "GQL",
      grpc: "GRPC",
      mqtt: "MQTT",
      eventstream: "SSE",
    };
    return {
      kind: tab.protocol.toLowerCase(),
      label: labels[tab.protocol] ?? tab.protocol.toUpperCase(),
    };
  }
  if (!compact && tab.flowId) return { kind: "flow", label: "FLOW" };
  return { kind: tab.method.toLowerCase(), label: tab.method };
}
