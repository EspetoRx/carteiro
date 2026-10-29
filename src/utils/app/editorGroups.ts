export type DropEdge = "center" | "left" | "right" | "top" | "bottom";
export interface EditorGroup {
  kind: "group";
  id: string;
  tabIds: string[];
  activeTabId: string;
}
export interface EditorSplit {
  kind: "split";
  id: string;
  axis: "horizontal" | "vertical";
  ratio: number;
  first: EditorNode;
  second: EditorNode;
}
export type EditorNode = EditorGroup | EditorSplit;

const id = () => `group-${crypto.randomUUID()}`;
export const createGroup = (tabIds: string[] = []): EditorGroup => ({
  kind: "group", id: id(), tabIds, activeTabId: tabIds[0] || "",
});

export function editorGroups(node: EditorNode): EditorGroup[] {
  return node.kind === "group" ? [node] : [...editorGroups(node.first), ...editorGroups(node.second)];
}

export function isEditorNode(value: unknown, depth = 0): value is EditorNode {
  if (!value || typeof value !== "object" || depth > 30) return false;
  const node = value as Record<string, unknown>;
  if (typeof node.id !== "string") return false;
  if (node.kind === "group") return Array.isArray(node.tabIds)
    && node.tabIds.every(tab => typeof tab === "string") && typeof node.activeTabId === "string";
  return node.kind === "split" && ["horizontal", "vertical"].includes(String(node.axis))
    && typeof node.ratio === "number" && Number.isFinite(node.ratio) && node.ratio >= 15 && node.ratio <= 85
    && isEditorNode(node.first, depth + 1) && isEditorNode(node.second, depth + 1);
}

export function pruneGroups(node: EditorNode): EditorNode | null {
  if (node.kind === "group") return node.tabIds.length ? node : null;
  const first = pruneGroups(node.first);
  const second = pruneGroups(node.second);
  return first && second ? { ...node, first, second } : first || second;
}

export function reconcileGroups(root: EditorNode, tabIds: string[], activeTabId: string, focusedId: string): EditorNode {
  const known = new Set(tabIds);
  const assigned = new Set<string>();
  const visit = (node: EditorNode): EditorNode => {
    if (node.kind === "split") return { ...node, first: visit(node.first), second: visit(node.second) };
    const ids = node.tabIds.filter(tab => {
      if (!known.has(tab) || assigned.has(tab)) return false;
      assigned.add(tab);
      return true;
    });
    return { ...node, tabIds: ids, activeTabId: ids.includes(node.activeTabId) ? node.activeTabId : ids[0] || "" };
  };
  const next = visit(root);
  const groups = editorGroups(next);
  const target = groups.find(group => group.id === focusedId) || groups[0];
  target.tabIds.push(...tabIds.filter(tab => !assigned.has(tab)));
  const active = groups.find(group => group.tabIds.includes(activeTabId));
  if (active) active.activeTabId = activeTabId;
  return pruneGroups(next) || createGroup();
}

export function moveEditorTab(root: EditorNode, tabId: string, targetId: string, edge: DropEdge, beforeId?: string): EditorNode {
  const target = editorGroups(root).find(group => group.id === targetId);
  const source = editorGroups(root).find(group => group.tabIds.includes(tabId));
  if (!target || !source || (source === target && (edge !== "center" && source.tabIds.length === 1))) return root;
  if (beforeId === tabId && source === target) return root;
  const visit = (node: EditorNode): EditorNode => {
    if (node.kind === "split") return { ...node, first: visit(node.first), second: visit(node.second) };
    const ids = node.tabIds.filter(tab => tab !== tabId);
    const group = { ...node, tabIds: ids, activeTabId: ids.includes(node.activeTabId) ? node.activeTabId : ids[0] || "" };
    if (node.id !== targetId) return group;
    if (edge === "center") {
      const index = beforeId ? ids.indexOf(beforeId) : -1;
      ids.splice(index < 0 ? ids.length : index, 0, tabId);
      return { ...group, activeTabId: tabId };
    }
    const added = createGroup([tabId]);
    return {
      kind: "split", id: id(), axis: edge === "left" || edge === "right" ? "horizontal" : "vertical", ratio: 50,
      first: edge === "left" || edge === "top" ? added : group,
      second: edge === "left" || edge === "top" ? group : added,
    };
  };
  return pruneGroups(visit(root)) || createGroup();
}

export function dropEdge(x: number, y: number, width: number, height: number): DropEdge {
  const distances = [x / width, (width - x) / width, y / height, (height - y) / height];
  const nearest = Math.min(...distances);
  return nearest < 0.25 ? (["left", "right", "top", "bottom"] as const)[distances.indexOf(nearest)] : "center";
}
