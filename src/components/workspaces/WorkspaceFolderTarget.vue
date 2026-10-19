<script setup lang="ts">
import { computed } from "vue";
import type { Folder } from "../../types/workspaces/workspace";
import { PhFolder } from "@phosphor-icons/vue";

defineOptions({ name: "WorkspaceFolderTarget" });

const props = defineProps<{
  folders: Folder[];
  parentId: string | null;
  excludedFolderId: string | null;
}>();

const emit = defineEmits<{
  (event: "select", folderId: string): void;
}>();

const childFolders = computed(() =>
  props.folders.filter((folder) =>
    (folder.parentId === props.parentId ||
      (props.parentId === null && folder.parentId === undefined)) &&
    folder.id !== props.excludedFolderId
  ),
);
</script>

<template>
  <div
    v-for="folder in childFolders"
    :key="folder.id"
    class="folder-target-node"
    role="treeitem"
    :aria-label="folder.name"
    :data-folder-id="folder.id"
  >
    <button
      class="context-menu-item submenu-item folder-target-option"
      :title="folder.name"
      @click="emit('select', folder.id)"
    >
      <span class="context-menu-label">
        <span class="context-menu-icon" aria-hidden="true">
          <PhFolder :size="14" />
        </span>
        <span class="folder-target-name">{{ folder.name }}</span>
      </span>
    </button>
    <div
      v-if="folders.some((child) => child.parentId === folder.id && child.id !== excludedFolderId)"
      class="folder-target-children"
      role="group"
    >
      <WorkspaceFolderTarget
        :folders="folders"
        :parent-id="folder.id"
        :excluded-folder-id="excludedFolderId"
        @select="emit('select', $event)"
      />
    </div>
  </div>
</template>
