<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { useI18n } from "../../i18n";
import { PhFolderOpen, PhGitBranch, PhX } from "@phosphor-icons/vue";

const props = defineProps<{ isOpen: boolean }>();
const emit = defineEmits<{
  (event: "close"): void;
  (event: "cloned", payload: { path: string; name: string }): void;
}>();
const { t } = useI18n();
const remoteUrl = ref("");
const parentPath = ref("");
const folderName = ref("");
const loading = ref(false);
const error = ref("");

const destinationPath = computed(() => {
  const separator = parentPath.value.includes("\\") ? "\\" : "/";
  return `${parentPath.value.replace(/[\\/]+$/, "")}${separator}${folderName.value.trim()}`;
});

watch(
  () => props.isOpen,
  (isOpen) => {
    if (isOpen) {
      remoteUrl.value = "";
      parentPath.value = "";
      folderName.value = "";
      error.value = "";
    }
  },
);

function suggestedFolderName(url: string) {
  const segment = url.trim().replace(/[?#].*$/, "").split(/[/:]/).pop() || "";
  return segment.replace(/\.git$/i, "").replace(/[^a-zA-Z0-9._-]/g, "-");
}

function updateSuggestedName() {
  if (!folderName.value.trim()) folderName.value = suggestedFolderName(remoteUrl.value);
}

async function chooseParentFolder() {
  try {
    const selected = await open({ directory: true, multiple: false });
    if (typeof selected === "string") parentPath.value = selected;
  } catch (cause) {
    error.value = String(cause);
  }
}

async function clone() {
  if (!remoteUrl.value.trim() || !parentPath.value || !folderName.value.trim()) return;
  if (folderName.value.includes("/") || folderName.value.includes("\\")) {
    error.value = t("gitClone.invalidFolderName");
    return;
  }
  loading.value = true;
  error.value = "";
  try {
    await invoke("git_clone_repository", {
      remoteUrl: remoteUrl.value.trim(),
      destinationPath: destinationPath.value,
    });
    emit("cloned", { path: destinationPath.value, name: folderName.value.trim() });
    emit("close");
  } catch (cause) {
    error.value = String(cause);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div v-if="isOpen" class="git-clone-backdrop" @click.self="emit('close')">
    <section class="git-clone-modal" role="dialog" aria-modal="true" :aria-label="t('gitClone.title')">
      <header>
        <h2><PhGitBranch :size="19" /> {{ t("gitClone.title") }}</h2>
        <button type="button" :aria-label="t('common.close')" @click="emit('close')"><PhX :size="18" /></button>
      </header>
      <form @submit.prevent="clone">
        <label>
          {{ t("gitClone.url") }}
          <input v-model="remoteUrl" autofocus required :placeholder="t('gitClone.urlPlaceholder')" @blur="updateSuggestedName" />
        </label>
        <label>
          {{ t("gitClone.destination") }}
          <span class="git-clone-folder-picker">
            <input :value="parentPath" readonly required :placeholder="t('gitClone.chooseDestination')" />
            <button type="button" @click="chooseParentFolder"><PhFolderOpen :size="16" /></button>
          </span>
        </label>
        <label>
          {{ t("gitClone.folderName") }}
          <input v-model="folderName" required :placeholder="t('gitClone.folderPlaceholder')" />
        </label>
        <p v-if="error" class="git-clone-error">{{ error }}</p>
        <footer>
          <button type="button" class="git-clone-cancel" :disabled="loading" @click="emit('close')">{{ t("common.cancel") }}</button>
          <button type="submit" class="git-clone-submit" :disabled="loading || !remoteUrl.trim() || !parentPath || !folderName.trim()">
            {{ loading ? t("gitClone.cloning") : t("gitClone.clone") }}
          </button>
        </footer>
      </form>
    </section>
  </div>
</template>

<style scoped>
.git-clone-backdrop { position:fixed; inset:0; z-index:1000; display:grid; place-items:center; background:rgba(0,0,0,.55); }
.git-clone-modal { width:min(460px, calc(100vw - 32px)); border:1px solid var(--border-color); border-radius:10px; background:var(--bg-card, #252526); color:var(--text-main, #fff); box-shadow:0 16px 50px rgba(0,0,0,.35); }
.git-clone-modal header,.git-clone-modal footer { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:12px 16px; }
.git-clone-modal header { border-bottom:1px solid var(--border-color); }
.git-clone-modal h2 { display:flex; align-items:center; gap:8px; margin:0; font-size:15px; }
.git-clone-modal header button,.git-clone-folder-picker button { display:grid; place-items:center; width:30px; height:30px; border:1px solid var(--border-color); border-radius:5px; background:var(--bg-input, #2d2d2d); color:inherit; cursor:pointer; }
.git-clone-modal form { display:flex; flex-direction:column; gap:14px; padding:16px; }
.git-clone-modal label { display:flex; flex-direction:column; gap:6px; color:var(--text-muted, #aaa); font-size:12px; }
.git-clone-modal input { min-width:0; height:34px; box-sizing:border-box; border:1px solid var(--border-color); border-radius:5px; padding:0 9px; background:var(--bg-input, #2d2d2d); color:var(--text-main, #fff); font:inherit; }
.git-clone-folder-picker { display:flex; gap:6px; }
.git-clone-folder-picker input { flex:1; }
.git-clone-error { margin:0; color:var(--error-color,#e66); font-size:12px; overflow-wrap:anywhere; }
.git-clone-modal footer { justify-content:flex-end; padding:0; }
.git-clone-modal footer button { border:1px solid var(--border-color); border-radius:5px; padding:7px 12px; background:var(--bg-input, #2d2d2d); color:inherit; cursor:pointer; }
.git-clone-modal footer .git-clone-submit { border-color:var(--accent-color); background:var(--accent-color); color:var(--text-on-accent,#fff); }
.git-clone-modal footer button:disabled { opacity:.5; cursor:default; }
</style>
