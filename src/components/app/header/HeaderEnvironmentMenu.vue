<script setup lang="ts">
import { toRefs } from "vue";
import type { HeaderContext } from "../../../composables/app/header/useHeaderController";
import {
  PhExport,
  PhPlus,
  PhDownloadSimple,
  PhTrashSimple,
  PhPassword,
  PhBracketsCurly,
  PhArrowDown,
  PhArrowUp,
  PhCaretDown,
  PhCaretRight,
} from "@phosphor-icons/vue";

const props = defineProps<{ context: HeaderContext }>();
const {
  t,
  shortcut,
  openMenu,
  openEnvSubmenu,
  toggleEnvSubmenu,
  hasActiveEnv,
  canGoToNextEnvironment,
  canGoToPreviousEnvironment,
  toggleMenu,
  activateMenuOnHover,
  run,
  environments,
  activeEnvId,
  emit,
} = toRefs(props.context);
</script>

<template>
  <div
    class="app-menu environment-actions-menu"
    @mouseenter="activateMenuOnHover('environments')"
  >
    <button
      class="icon-menu-btn"
      :class="{ active: openMenu === 'environments' }"
      type="button"
      data-testid="header-environments-menu"
      id="environment-menu-trigger"
      :aria-label="t('menu.environments')"
      :aria-expanded="openMenu === 'environments'"
      @click.stop="toggleMenu('environments')"
    >
      <PhPassword :size="20"></PhPassword>
      {{ t("menu.environments") }}
    </button>
    <div v-if="openMenu === 'environments'" class="dropdown-menu">
      <button
        class="dropdown-item"
        type="button"
        @click="run(() => emit('create-env'))"
        id="environment-action-new-environment"
      >
        <span class="menu-icon"><PhPlus :size="18"></PhPlus></span>
        <span>{{ t("env.new") }}</span>
        <span class="menu-shortcut">{{ shortcut("new-environment") }}</span>
      </button>
      <button
        class="dropdown-item"
        type="button"
        :disabled="environments.length === 0"
        @click="run(() => emit('add-variable'))"
        id="environment-action-add-variable"
      >
        <span class="menu-icon"
          ><PhBracketsCurly :size="18"></PhBracketsCurly
        ></span>
        <span>{{ t("env.addVariable") }}</span>
        <span class="menu-shortcut">{{ shortcut("add-variable") }}</span>
      </button>
      <div class="dropdown-divider"></div>
      <button
        class="dropdown-item"
        type="button"
        :disabled="!canGoToNextEnvironment"
        id="environment-action-next-environment"
        @click="run(() => emit('next-env'))"
      >
        <span class="menu-icon"
          ><PhArrowDown :size="18"></PhArrowDown
        ></span>
        <span>{{ t("env.next") }}</span>
        <span class="menu-shortcut">{{ shortcut("next-environment") }}</span>
      </button>
      <button
        class="dropdown-item"
        type="button"
        :disabled="!canGoToPreviousEnvironment"
        id="environment-action-previous-environment"
        @click="run(() => emit('previous-env'))"
      >
        <span class="menu-icon"><PhArrowUp :size="18"></PhArrowUp></span>
        <span>{{ t("env.previous") }}</span>
        <span class="menu-shortcut">{{ shortcut("previous-environment") }}</span>
      </button>
      <div class="dropdown-divider"></div>
      <button
        class="dropdown-item"
        type="button"
        @click="run(() => emit('import-env'))"
        id="environment-action-import-environment"
      >
        <span class="menu-icon"
          ><PhDownloadSimple :size="18"></PhDownloadSimple
        ></span>
        <span>{{ t("env.import") }}</span>
        <span class="menu-shortcut">{{ shortcut("import-environment") }}</span>
      </button>
      <button
        class="dropdown-item"
        type="button"
        @click="run(() => emit('import-external-env'))"
        data-environment-action="import-external-environment"
        id="environment-action-import-external-environment"
      >
        <span class="menu-icon"
          ><PhDownloadSimple :size="18"></PhDownloadSimple
        ></span>
        <span>{{ t("env.importExternal") }}</span>
      </button>
      <button
        class="dropdown-item"
        type="button"
        :disabled="!hasActiveEnv"
        @click="run(() => emit('export-active-env'))"
        id="environment-action-export-active-environment"
      >
        <span class="menu-icon"><PhExport :size="18"></PhExport></span>
        <span>{{ t("env.exportActive") }}</span>
        <span class="menu-shortcut">{{ shortcut("export-active-environment") }}</span>
      </button>
      <button
        class="dropdown-item"
        type="button"
        :disabled="!hasActiveEnv"
        @click="run(() => emit('export-external-active-env'))"
        data-environment-action="export-external-active-environment"
        id="environment-action-export-external-active-environment"
      >
        <span class="menu-icon"><PhExport :size="18"></PhExport></span>
        <span>{{ t("env.exportExternalActive") }}</span>
      </button>
      <div class="dropdown-submenu">
        <button
          class="dropdown-submenu-toggle"
          type="button"
          :disabled="environments.length === 0"
          :aria-expanded="openEnvSubmenu === 'export'"
          @click.stop="toggleEnvSubmenu('export')"
          id="environment-action-export-environment-any"
        >
          <span class="menu-icon"><PhExport :size="18"></PhExport></span>
          <span>{{ t("env.export") }}</span>
          <span class="submenu-chevron">
            <PhCaretDown v-if="openEnvSubmenu === 'export'" :size="14" aria-hidden="true" />
            <PhCaretRight v-else :size="14" aria-hidden="true" />
          </span>
        </button>
        <div
          v-if="openEnvSubmenu === 'export'"
          class="dropdown-submenu-options"
        >
          <button
            v-for="env in environments"
            :key="env.id"
            :id="`environment-export-${env.id}`"
            :title="env.name"
            class="dropdown-item"
            type="button"
            @click="run(() => emit('export-env', env.id))"
          >
            <span class="linha-alinhada"
              ><PhPassword :size="18"></PhPassword>{{ env.name }}</span
            >
          </button>
        </div>
      </div>
      <div class="dropdown-submenu">
        <button
          class="dropdown-submenu-toggle"
          type="button"
          :disabled="environments.length === 0"
          :aria-expanded="openEnvSubmenu === 'export-external'"
          @click.stop="toggleEnvSubmenu('export-external')"
          id="environment-action-export-external-environment-any"
        >
          <span class="menu-icon"><PhExport :size="18"></PhExport></span>
          <span>{{ t("env.exportExternalAny") }}</span>
          <span class="submenu-chevron">
            <PhCaretDown v-if="openEnvSubmenu === 'export-external'" :size="14" aria-hidden="true" />
            <PhCaretRight v-else :size="14" aria-hidden="true" />
          </span>
        </button>
        <div
          v-if="openEnvSubmenu === 'export-external'"
          class="dropdown-submenu-options"
        >
          <button
            v-for="env in environments"
            :key="env.id"
            :id="`environment-export-external-${env.id}`"
            :title="env.name"
            class="dropdown-item"
            type="button"
            @click="run(() => emit('export-external-env', env.id))"
          >
            <span class="linha-alinhada"
              ><PhPassword :size="18"></PhPassword>{{ env.name }}</span
            >
          </button>
        </div>
      </div>
      <div class="dropdown-divider"></div>
      <button
        class="dropdown-item delete-workspace-item"
        type="button"
        :disabled="!environments.some((env) => env.id === activeEnvId)"
        @click="run(() => emit('delete-active-env'))"
        id="environment-action-delete-active-environment"
      >
        <span class="menu-icon"
          ><PhTrashSimple :size="18"></PhTrashSimple
        ></span>
        <span>{{ t("env.deleteActive") }}</span>
        <span class="menu-shortcut">{{ shortcut("delete-active-environment") }}</span>
      </button>
      <div class="dropdown-submenu">
        <button
          class="dropdown-submenu-toggle delete-workspace-item"
          type="button"
          :disabled="environments.length === 0"
          :aria-expanded="openEnvSubmenu === 'delete'"
          @click.stop="toggleEnvSubmenu('delete')"
          id="environment-action-delete-environment-any"
        >
          <span class="menu-icon"
            ><PhTrashSimple :size="18"></PhTrashSimple
          ></span>
          <span>{{ t("env.delete") }}</span>
          <span class="submenu-chevron">
            <PhCaretDown v-if="openEnvSubmenu === 'delete'" :size="14" aria-hidden="true" />
            <PhCaretRight v-else :size="14" aria-hidden="true" />
          </span>
        </button>
        <div
          v-if="openEnvSubmenu === 'delete'"
          class="dropdown-submenu-options"
        >
          <button
            v-for="env in environments"
            :key="env.id"
            :id="`environment-delete-${env.id}`"
            :title="env.name"
            class="dropdown-item delete-workspace-item"
            type="button"
            @click="run(() => emit('delete-env', env.id))"
          >
            <span class="linha-alinhada"
              ><PhPassword :size="18"></PhPassword>{{ env.name }}</span
            >
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
