<script setup lang="ts">
import { ref } from "vue";
import type { Workspace, Folder, SavedRequest } from "../../types/sidebar";
import type { HttpMethod } from "../../types/http"; // <-- IMPORT
import WorkspaceItem from "./WorkspaceItem.vue";

const props = defineProps<{
  folder: Folder;
  workspace: Workspace;
}>();

const emit = defineEmits<{
  (e: "create-folder", parentId: string | null): void;
  (e: "delete-folder", payload: { folderId: string; name: string }): void;
  (e: "create-request", folderId: string | null): void;
  (e: "open-request", req: SavedRequest): void;
  (e: "delete-request", payload: { requestId: string; name: string }): void;
}>();

const isExpanded = ref(false);

function toggle() {
  isExpanded.value = !isExpanded.value;
}

function getSubFolders(parentId: string) {
  return props.workspace.folders.filter((f) => f.parentId === parentId);
}

function getRequests(folderId: string) {
  return props.workspace.requests.filter((r) => r.folderId === folderId);
}
</script>
