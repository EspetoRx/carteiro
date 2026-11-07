<script setup lang="ts">
import { toRefs } from "vue";
import type { HeaderContext } from "../../../composables/app/header/useHeaderController";
import {
  PhExport,
  PhPlus,
  PhDownloadSimple,
  PhTrashSimple,
  PhArrowDown,
  PhArrowUp,
  PhDesk,
  PhCaretDown,
  PhCaretRight,
  PhGitBranch,
} from "@phosphor-icons/vue";

const props = defineProps<{ context: HeaderContext }>();
const {
  t,
  isDesktop,
  shortcut,
  openMenu,
  openEnvSubmenu,
  toggleEnvSubmenu,
  canGoToNextWorkspace,
  canGoToPreviousWorkspace,
  toggleMenu,
  activateMenuOnHover,
  run,
  workspaces,
  activeWorkspaceId,
  emit,
} = toRefs(props.context);
</script>

<template>
  <div class="app-menu workspace-actions-menu" @mouseenter="activateMenuOnHover('workspaces')">
    <button
      class="icon-menu-btn"
      :class="{ active: openMenu === 'workspaces' }"
      type="button"
      data-testid="header-workspaces-menu"
      id="workspace-menu-trigger"
      :aria-label="t('menu.workspaces')"
      :aria-expanded="openMenu === 'workspaces'"
      @click.stop="toggleMenu('workspaces')"
    >
      <PhDesk :size="20"></PhDesk>
      {{ t("menu.workspaces") }}
    </button>
    <div v-if="openMenu === 'workspaces'" class="dropdown-menu">
      <button
        class="dropdown-item"
        data-workspace-action="new-workspace"
        id="workspace-action-new-workspace"
        type="button"
        @click="run(() => emit('create-workspace'))"
      >
        <span class="menu-icon"><PhPlus :size="18"></PhPlus></span>
        <span>{{ t("ws.new") }}</span>
        <span class="menu-shortcut">{{ shortcut("new-workspace") }}</span>
      </button>
      <button
        v-if="isDesktop"
        data-workspace-action="clone-workspace-from-git"
        id="workspace-action-clone-workspace-from-git"
        class="dropdown-item"
        type="button"
        @click="run(() => emit('clone-workspace-from-git'))"
      >
        <span class="menu-icon"><PhGitBranch :size="18" /></span>
        <span>{{ t("ws.cloneFromGit") }}</span>
        <span class="menu-shortcut">{{ shortcut("clone-workspace-from-git") }}</span>
      </button>
      <button
        class="dropdown-item"
        type="button"
        @click="run(() => emit('import-workspace'))"
        data-workspace-action="import-workspace"
        id="workspace-action-import-workspace"
      >
        <span class="menu-icon"
          ><PhDownloadSimple :size="18"></PhDownloadSimple
        ></span>
        <span>{{ t("ws.import") }}</span>
        <span class="menu-shortcut">{{ shortcut("import-workspace") }}</span>
      </button>
      <button
        class="dropdown-item"
        type="button"
        @click="run(() => emit('import-external-workspace'))"
        data-workspace-action="import-external-workspace"
        id="workspace-action-import-external-workspace"
      >
        <span class="menu-icon"
          ><PhDownloadSimple :size="18"></PhDownloadSimple
        ></span>
        <span>{{ t("ws.importExternal") }}</span>
      </button>
      <div class="dropdown-divider"></div>
      <button
        class="dropdown-item"
        type="button"
        :disabled="!canGoToNextWorkspace"
        data-workspace-action="next-workspace"
        id="workspace-action-next-workspace"
        @click="run(() => emit('next-workspace'))"
      >
        <span class="menu-icon"><PhArrowDown :size="18" /></span>
        <span>{{ t("ws.next") }}</span>
        <span class="menu-shortcut">{{ shortcut("next-workspace") }}</span>
      </button>
      <button
        class="dropdown-item"
        type="button"
        :disabled="!canGoToPreviousWorkspace"
        data-workspace-action="previous-workspace"
        id="workspace-action-previous-workspace"
        @click="run(() => emit('previous-workspace'))"
      >
        <span class="menu-icon"><PhArrowUp :size="18" /></span>
        <span>{{ t("ws.previous") }}</span>
        <span class="menu-shortcut">{{ shortcut("previous-workspace") }}</span>
      </button>
      <div class="dropdown-divider"></div>
      <button
        class="dropdown-item"
        type="button"
        @click="run(() => emit('export-workspace'))"
        :disabled="!activeWorkspaceId"
        data-workspace-action="export-workspace"
        id="workspace-action-export-workspace"
      >
        <span class="menu-icon"><PhExport :size="18" /></span>
        <span>{{ t("ws.export") }}</span>
        <span class="menu-shortcut">{{ shortcut("export-workspace") }}</span>
      </button>
      <button
        class="dropdown-item"
        type="button"
        :disabled="!activeWorkspaceId"
        data-workspace-action="export-external-workspace"
        id="workspace-action-export-external-workspace"
        @click="run(() => emit('export-external-workspace'))"
      >
        <span class="menu-icon"><PhExport :size="18" /></span>
        <span>{{ t("ws.exportExternal") }}</span>
      </button>
      <div class="dropdown-submenu">
        <button
          class="dropdown-submenu-toggle"
          type="button"
          :disabled="workspaces.length === 0"
          data-workspace-action="export-workspace-any"
          id="workspace-action-export-workspace-any"
          :aria-expanded="openEnvSubmenu === 'workspace-export-any'"
          @click.stop="toggleEnvSubmenu('workspace-export-any')"
        >
          <span class="menu-icon"><PhExport :size="18" /></span>
          <span>{{ t("ws.exportAny") }}</span>
          <span class="submenu-chevron">
            <PhCaretDown
              v-if="openEnvSubmenu === 'workspace-export-any'"
              :size="14"
              aria-hidden="true"
            />
            <PhCaretRight v-else :size="14" aria-hidden="true" />
          </span>
        </button>
        <div
          v-if="openEnvSubmenu === 'workspace-export-any'"
          class="dropdown-submenu-options"
        >
          <button
            v-for="workspace in workspaces"
            :key="workspace.id"
            :data-workspace-export="workspace.id"
            :id="`workspace-export-${workspace.id}`"
            class="dropdown-item"
            type="button"
            @click="run(() => emit('export-workspace-by-id', workspace.id))"
          >
            <span class="linha-alinhada">
              <PhDesk :size="18" aria-hidden="true" />
              {{ workspace.name }}
            </span>
          </button>
        </div>
      </div>
      <div class="dropdown-submenu">
        <button
          class="dropdown-submenu-toggle"
          type="button"
          :disabled="workspaces.length === 0"
          data-workspace-action="export-workspace-external-any"
          id="workspace-action-export-external-workspace-any"
          :aria-expanded="openEnvSubmenu === 'workspace-export-external-any'"
          @click.stop="toggleEnvSubmenu('workspace-export-external-any')"
        >
          <span class="menu-icon"><PhExport :size="18" /></span>
          <span>{{ t("ws.exportExternalAny") }}</span>
          <span class="submenu-chevron">
            <PhCaretDown
              v-if="openEnvSubmenu === 'workspace-export-external-any'"
              :size="14"
              aria-hidden="true"
            />
            <PhCaretRight v-else :size="14" aria-hidden="true" />
          </span>
        </button>
        <div
          v-if="openEnvSubmenu === 'workspace-export-external-any'"
          class="dropdown-submenu-options"
        >
          <button
            v-for="workspace in workspaces"
            :key="workspace.id"
            :data-workspace-export-external="workspace.id"
            :id="`workspace-export-external-${workspace.id}`"
            class="dropdown-item"
            type="button"
            @click="run(() => emit('export-external-workspace-by-id', workspace.id))"
          >
            <span class="linha-alinhada">
              <PhDesk :size="18" aria-hidden="true" />
              {{ workspace.name }}
            </span>
          </button>
        </div>
      </div>
      <div class="dropdown-divider"></div>
      <button
        class="dropdown-item delete-workspace-item"
        type="button"
        :disabled="workspaces.length <= 1 || !activeWorkspaceId"
        data-workspace-action="delete-workspace"
        id="workspace-action-delete-workspace"
        @click="run(() => emit('delete-workspace'))"
      >
        <span class="menu-icon"><PhTrashSimple :size="18" /></span>
        <span>{{ t("ws.delete") }}</span>
        <span class="menu-shortcut">{{ shortcut("delete-workspace") }}</span>
      </button>
      <div class="dropdown-submenu">
        <button
          class="dropdown-submenu-toggle delete-workspace-item"
          type="button"
          :disabled="workspaces.length <= 1"
          data-workspace-action="delete-workspace-any"
          id="workspace-action-delete-workspace-any"
          :aria-expanded="openEnvSubmenu === 'workspace-delete-any'"
          @click.stop="toggleEnvSubmenu('workspace-delete-any')"
        >
          <span class="menu-icon"><PhTrashSimple :size="18" /></span>
          <span>{{ t("ws.deleteAny") }}</span>
          <span class="submenu-chevron">
            <PhCaretDown
              v-if="openEnvSubmenu === 'workspace-delete-any'"
              :size="14"
              aria-hidden="true"
            />
            <PhCaretRight v-else :size="14" aria-hidden="true" />
          </span>
        </button>
        <div
          v-if="openEnvSubmenu === 'workspace-delete-any'"
          class="dropdown-submenu-options"
        >
          <button
            v-for="workspace in workspaces"
            :key="workspace.id"
            :data-workspace-delete="workspace.id"
            :id="`workspace-delete-${workspace.id}`"
            class="dropdown-item delete-workspace-item"
            type="button"
            @click="run(() => emit('delete-workspace-by-id', workspace.id))"
          >
            <span class="linha-alinhada">
              <PhDesk :size="18" aria-hidden="true" />
              {{ workspace.name }}
            </span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
