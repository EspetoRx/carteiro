import { computed, type Ref } from "vue";
import type { Entry, TreeNode, TreeRow } from "../../../types/git/files";

export function useGitFileTree(entries: Ref<Entry[]>, expandedPaths: Ref<Set<string>>, creation: Ref<{ kind: "file" | "directory"; parentPath: string } | null>) {
  const tree = computed(() => {
    const root: TreeNode[] = [];
    const nodes = new Map<string, TreeNode>();
    const sorted = [...entries.value].sort(
      (left, right) =>
        left.path.split("/").length - right.path.split("/").length ||
        left.path.localeCompare(right.path),
    );

    for (const entry of sorted) {
      const name = entry.path.split("/").pop() || entry.path;
      const node: TreeNode = { ...entry, name, children: [] };
      nodes.set(entry.path, node);
      const parentPath = entry.path.split("/").slice(0, -1).join("/");
      const parent = nodes.get(parentPath);
      if (parent?.isDirectory) parent.children.push(node);
      else root.push(node);
    }

    const sortNodes = (nodesToSort: TreeNode[]) => {
      nodesToSort.sort(
        (left, right) =>
          Number(right.isDirectory) - Number(left.isDirectory) ||
          left.name.localeCompare(right.name),
      );
      for (const node of nodesToSort) sortNodes(node.children);
    };
    sortNodes(root);
    return root;
  });

  const treeRows = computed<TreeRow[]>(() => {
    const rows: TreeRow[] = [];
    const createRowPath = (parent: string) => `create:${parent}`;
    const appendCreation = (parent: string, depth: number) => {
      if (creation.value?.parentPath === parent) {
        rows.push({
          kind: "create",
          path: createRowPath(parent),
          depth,
          createKind: creation.value.kind,
        });
      }
    };

    const visit = (nodes: TreeNode[], depth: number) => {
      for (const node of nodes) {
        const hasChildren = node.children.length > 0;
        rows.push({
          ...node,
          kind: "entry",
          label: node.name,
          depth,
          hasChildren,
        });
        if (node.isDirectory && expandedPaths.value.has(node.path)) {
          visit(node.children, depth + 1);
          appendCreation(node.path, depth + 1);
        }
      }
    };

    appendCreation("", 0);
    visit(tree.value, 0);
    return rows;
  });

  return { treeRows };
}
