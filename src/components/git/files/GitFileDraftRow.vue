<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { PhCheck, PhFile, PhFolderSimple, PhX } from "@phosphor-icons/vue";
import { useI18n } from "../../../i18n";
import type { TreeRow } from "../../../types/git/files";
import type { GitFiles } from "../../../composables/git/files/useGitFiles";

const props = defineProps<{ files: GitFiles; row: TreeRow }>();
const { t } = useI18n();
const input = ref<HTMLInputElement | null>(null);
const renaming = computed(() => props.row.kind === "entry");
const isDirectory = computed(() => props.row.kind === "create" ? props.row.createKind === "directory" : props.row.isDirectory);
const label = computed(() => t(renaming.value ? "gitFiles.rename" : isDirectory.value ? "gitFiles.newFolderName" : "gitFiles.newFileName"));
const name = computed({
  get: () => renaming.value ? props.files.renameName : props.files.newEntryName,
  set: value => { if (renaming.value) props.files.renameName = value; else props.files.newEntryName = value; },
});
function confirm() { return renaming.value ? props.files.confirmRename() : props.files.createEntry(); }
function cancel() { if (renaming.value) props.files.cancelRename(); else props.files.cancelCreating(); }
onMounted(() => {
  input.value?.focus();
  if (renaming.value) input.value?.select();
});
</script>

<template>
  <div
    class="git-files-entry git-files-create-row"
    :style="{ paddingLeft: `${8 + row.depth * 14}px` }"
    @click="renaming && $event.stopPropagation()"
  >
    <PhFolderSimple v-if="isDirectory" :size="15" />
    <PhFile v-else :size="15" />
    <input
      ref="input"
      v-model="name"
      :aria-label="label"
      :placeholder="renaming ? undefined : label"
      @keydown.enter.prevent="confirm"
      @keydown.esc.prevent="cancel"
    />
    <button type="button" :title="t(renaming ? 'gitFiles.rename' : 'gitFiles.create')" @click="confirm"><PhCheck :size="14" /></button>
    <button type="button" :title="t('common.cancel')" @click="cancel"><PhX :size="14" /></button>
  </div>
</template>
