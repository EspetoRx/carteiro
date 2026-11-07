<script setup lang="ts">
import { toRefs } from "vue";
import type { HeaderContext } from "../../../composables/app/header/useHeaderController";
import {
  PhCookie,
  PhExport,
  PhFile,
  PhPlus,
  PhX,
  PhXCircle,
  PhFiles,
  PhBracketsCurly,
  PhBookmarkSimple,
} from "@phosphor-icons/vue";

const props = defineProps<{ context: HeaderContext }>();
const {
  t,
  shortcut,
  openMenu,
  toggleMenu,
  activateMenuOnHover,
  run,
  handleCloseTab,
  handleCloseAllTabs,
  tabCount,
  activeWorkspaceId,
  canSaveToCollection,
  canSaveMultipleToCollection,
  emit,
} = toRefs(props.context);
</script>

<template>
  <div class="app-menu" @mouseenter="activateMenuOnHover('file')">
    <button
      id="requests-menu-trigger"
      data-testid="requests-menu-trigger"
      class="icon-menu-btn"
      :class="{ active: openMenu === 'file' }"
      type="button"
      @click.stop="toggleMenu('file')"
    >
      <PhFile :size="18"></PhFile>
      {{ t("menu.file") }}
    </button>
    <div v-if="openMenu === 'file'" class="dropdown-menu">
      <button
        id="requests-menu-new-request"
        data-menu-action="new-request"
        class="dropdown-item"
        type="button"
        @click="run(() => emit('new-tab'))"
      >
        <span class="menu-icon"><PhPlus :size="18"></PhPlus></span>
        <span>{{ t("file.newRequest") }}</span>
        <span class="menu-shortcut">{{ shortcut("new-request") }}</span>
      </button>
      <button
        id="requests-menu-paste-request"
        data-menu-action="paste-request"
        class="dropdown-item"
        type="button"
        @click="run(() => emit('paste-request'))"
      >
        <span class="menu-icon"><PhBracketsCurly :size="18"></PhBracketsCurly></span>
        <span>{{ t("file.pasteRequest") }}</span>
        <span class="menu-shortcut">{{ shortcut("paste-request") }}</span>
      </button>
      <button
        id="requests-menu-close-request"
        data-menu-action="close-request"
        class="dropdown-item"
        type="button"
        :disabled="tabCount == 0"
        @click="run(handleCloseTab)"
      >
        <span class="menu-icon"><PhX :size="18"></PhX></span>
        <span>{{ t("file.closeRequest") }}</span>
        <span class="menu-shortcut">{{ shortcut("close-request") }}</span>
      </button>
      <button
        id="requests-menu-close-all-requests"
        data-menu-action="close-all-requests"
        class="dropdown-item"
        type="button"
        :disabled="tabCount == 0"
        @click="run(handleCloseAllTabs)"
      >
        <span class="menu-icon"><PhXCircle :size="18"></PhXCircle></span>
        <span>{{ t("file.closeAll") }}</span>
        <span class="menu-shortcut">{{ shortcut("close-all-requests") }}</span>
      </button>
      <div class="dropdown-divider"></div>
      <button
        id="requests-menu-open-request"
        data-menu-action="open-request"
        class="dropdown-item"
        type="button"
        @click="run(() => emit('open'))"
      >
        <span class="menu-icon"><PhFile :size="18"></PhFile></span>
        <span>{{ t("file.open") }}</span>
        <span class="menu-shortcut">{{ shortcut("open-request") }}</span>
      </button>
      <button
        id="requests-menu-import-requests"
        data-menu-action="import-requests"
        class="dropdown-item"
        type="button"
        @click="run(() => emit('import-requests'))"
      >
        <span class="menu-icon"><PhFile :size="18"></PhFile></span>
        <span>{{ t("file.importRequests") }}</span>
      </button>
      <button
        id="requests-menu-import-openapi"
        data-menu-action="import-openapi"
        class="dropdown-item"
        type="button"
        @click="run(() => emit('import-openapi'))"
      >
        <span class="menu-icon"><PhFile :size="18"></PhFile></span>
        <span>{{ t("openapi.import") }}</span>
      </button>
      <button
        id="requests-menu-export-openapi"
        data-menu-action="export-openapi-documentation"
        class="dropdown-item"
        type="button"
        :disabled="!activeWorkspaceId"
        @click="run(() => emit('export-openapi-documentation'))"
      >
        <span class="menu-icon"><PhExport :size="18"></PhExport></span>
        <span>{{ t("openapi.export") }}</span>
      </button>
      <button
        id="requests-menu-save-request"
        data-menu-action="save-request"
        class="dropdown-item"
        type="button"
        :disabled="tabCount === 0"
        @click="run(() => emit('save'))"
      >
        <span class="menu-icon"><PhExport :size="18"></PhExport></span>
        <span>{{ t("file.save") }}</span>
        <span class="menu-shortcut">{{ shortcut("save-request") }}</span>
      </button>
      <button
        id="requests-menu-export-external"
        data-menu-action="export-external-requests"
        class="dropdown-item"
        type="button"
        :disabled="tabCount === 0"
        @click="run(() => emit('export-external-requests'))"
      >
        <span class="menu-icon"><PhExport :size="18"></PhExport></span>
        <span>{{ t("file.exportExternal") }}</span>
      </button>
      <button
        id="requests-menu-save-multiple-requests"
        data-menu-action="save-multiple-requests"
        class="dropdown-item"
        type="button"
        :disabled="tabCount === 0"
        @click="run(() => emit('save-multiple'))"
      >
        <span class="menu-icon"><PhFiles :size="18"></PhFiles></span>
        <span>{{ t("file.saveMultiple") }}</span>
        <span class="menu-shortcut">{{ shortcut("save-multiple-requests") }}</span>
      </button>
      <button
        id="requests-menu-save-to-collection"
        data-menu-action="save-to-collection"
        v-if="canSaveToCollection"
        class="dropdown-item"
        type="button"
        @click="run(() => emit('save-to-collection'))"
      >
        <span class="menu-icon"><PhBookmarkSimple :size="18" /></span>
        <span>{{ t("file.saveToCollection") }}</span>
        <span class="menu-shortcut">{{ shortcut("save-to-collection") }}</span>
      </button>
      <button
        id="requests-menu-save-multiple-to-collection"
        data-menu-action="save-multiple-to-collection"
        class="dropdown-item"
        type="button"
        :disabled="!canSaveMultipleToCollection"
        @click="run(() => emit('save-multiple-to-collection'))"
      >
        <span class="menu-icon"><PhFiles :size="18" /></span>
        <span>{{ t("file.saveMultipleToCollection") }}</span>
      </button>
      <div class="dropdown-divider"></div>
      <button
        id="requests-menu-cookie-manager"
        data-menu-action="cookie-manager"
        class="dropdown-item"
        type="button"
        @click="run(() => emit('cookie-manager'))"
      >
        <span class="menu-icon"><PhCookie :size="18"></PhCookie></span>
        <span>{{ t("cookies.open") }}</span>
        <span class="menu-shortcut">{{ shortcut("cookie-manager") }}</span>
      </button>
    </div>
  </div>
</template>
