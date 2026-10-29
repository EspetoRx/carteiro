/* src/composables/workspaces/useWorkspaceActions.ts */
import { ref } from "vue";
import type { Workspace } from "../../types/workspaces/workspace";
import type { HttpMethod } from "../../types/requests/http";
import type { ProtocolType } from "../../types/requests/protocol";

type WorkspaceActionsEmit = {
  (event: "delete-workspace", id: string): void;
  (
    event: "create-folder",
    payload: { workspaceId: string; parentId: string | null; name: string },
  ): void;
  (
    event: "create-request",
    payload: {
      workspaceId: string;
      folderId: string | null;
      name: string;
      method: HttpMethod;
      protocol: ProtocolType;
    },
  ): void;
  (
    event: "delete-folder",
    payload: { workspaceId: string; folderId: string },
  ): void;
  (
    event: "delete-request",
    payload: { workspaceId: string; requestId: string },
  ): void;
};

// Estado compartilhado globalmente para evitar isolamento entre instâncias
const isCreateWorkspaceModalOpen = ref(false);
const workspaceToDelete = ref<Workspace | null>(null);

export function useWorkspaceActions(
  emit?: WorkspaceActionsEmit,
  getActiveWorkspaceId?: () => string,
) {
  const showNewRequestInput = ref(false);
  const newRequestName = ref("New Request");
  const newRequestMethod = ref<HttpMethod>("GET");
  const newRequestProtocol = ref<ProtocolType>("http");
  const pendingFolderId = ref<string | null>(null);

  const showNewFolderInput = ref(false);
  const newFolderName = ref("New Folder");
  const pendingParentId = ref<string | null>(null);

  const folderToDelete = ref<{ id: string; name: string } | null>(null);
  const requestToDelete = ref<{ id: string; name: string } | null>(null);

  function promptDeleteWorkspace(workspace: Workspace) {
    closeAllInline();
    workspaceToDelete.value = workspace;
  }

  function confirmDeleteWorkspace() {
    if (workspaceToDelete.value) {
      if (emit) {
        emit("delete-workspace", workspaceToDelete.value.id);
      }
      workspaceToDelete.value = null;
    }
  }

  function cancelDeleteWorkspace() {
    workspaceToDelete.value = null;
  }

  function closeAllInline() {
    showNewRequestInput.value = false;
    showNewFolderInput.value = false;
    folderToDelete.value = null;
    requestToDelete.value = null;
  }

  function handleCreateRootFolder() {
    closeAllInline();
    showNewFolderInput.value = true;
    newFolderName.value = "New Folder";
    pendingParentId.value = null;
  }

  function handleCreateSubfolder(parentId: string | null) {
    if (!parentId) return;
    closeAllInline();
    showNewFolderInput.value = true;
    newFolderName.value = "New Subfolder";
    pendingParentId.value = parentId;
  }

  function confirmCreateFolder() {
    const nameTrimmed = newFolderName.value.trim();
    if (!nameTrimmed) return;

    if (emit && getActiveWorkspaceId) {
      emit("create-folder", {
        workspaceId: getActiveWorkspaceId(),
        parentId: pendingParentId.value,
        name: nameTrimmed,
      });
    }

    cancelCreateFolder();
  }

  function cancelCreateFolder() {
    showNewFolderInput.value = false;
    newFolderName.value = "";
    pendingParentId.value = null;
  }

  function handleCreateRootRequest(protocol: ProtocolType = "http") {
    closeAllInline();
    showNewRequestInput.value = true;
    newRequestName.value =
      protocol === "http"
        ? "New Request"
        : `New ${protocol.toUpperCase()} Request`;
    newRequestMethod.value = protocol === "graphql" ? "POST" : "GET";
    newRequestProtocol.value = protocol;
    pendingFolderId.value = null;
  }

  function handleCreateFolderRequest(
    folderId: string | null,
    protocol: ProtocolType = "http",
  ) {
    if (!folderId) return;
    closeAllInline();
    showNewRequestInput.value = true;
    newRequestName.value =
      protocol === "http"
        ? "New Request"
        : `New ${protocol.toUpperCase()} Request`;
    newRequestMethod.value = protocol === "graphql" ? "POST" : "GET";
    newRequestProtocol.value = protocol;
    pendingFolderId.value = folderId;
  }

  function confirmCreateRootRequest() {
    const nameTrimmed = newRequestName.value.trim();
    if (!nameTrimmed) return;

    if (emit && getActiveWorkspaceId) {
      emit("create-request", {
        workspaceId: getActiveWorkspaceId(),
        folderId: pendingFolderId.value,
        name: nameTrimmed,
        method: newRequestMethod.value,
        protocol: newRequestProtocol.value,
      });
    }

    cancelCreateRootRequest();
  }

  function cancelCreateRootRequest() {
    showNewRequestInput.value = false;
    newRequestName.value = "";
    pendingFolderId.value = null;
  }

  function promptDeleteFolder(folder: { id: string; name: string }) {
    closeAllInline();
    folderToDelete.value = folder;
  }

  function confirmDeleteFolder() {
    if (folderToDelete.value && emit && getActiveWorkspaceId) {
      emit("delete-folder", {
        workspaceId: getActiveWorkspaceId(),
        folderId: folderToDelete.value.id,
      });
      folderToDelete.value = null;
    }
  }

  function cancelDeleteFolder() {
    folderToDelete.value = null;
  }

  function promptDeleteRequest(req: { id: string; name: string }) {
    closeAllInline();
    requestToDelete.value = req;
  }

  function confirmDeleteRequest() {
    if (requestToDelete.value && emit && getActiveWorkspaceId) {
      emit("delete-request", {
        workspaceId: getActiveWorkspaceId(),
        requestId: requestToDelete.value.id,
      });
      requestToDelete.value = null;
    }
  }

  function cancelDeleteRequest() {
    requestToDelete.value = null;
  }

  return {
    isCreateWorkspaceModalOpen,
    showNewRequestInput,
    newRequestName,
    newRequestMethod,
    newRequestProtocol,
    pendingFolderId,
    showNewFolderInput,
    newFolderName,
    pendingParentId,
    folderToDelete,
    requestToDelete,
    workspaceToDelete,
    promptDeleteWorkspace,
    confirmDeleteWorkspace,
    cancelDeleteWorkspace,
    handleCreateRootFolder,
    handleCreateSubfolder,
    confirmCreateFolder,
    cancelCreateFolder,
    handleCreateRootRequest,
    handleCreateFolderRequest,
    confirmCreateRootRequest,
    cancelCreateRootRequest,
    promptDeleteFolder,
    confirmDeleteFolder,
    cancelDeleteFolder,
    promptDeleteRequest,
    confirmDeleteRequest,
    cancelDeleteRequest,
  };
}
