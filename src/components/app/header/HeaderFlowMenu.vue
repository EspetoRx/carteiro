<script setup lang="ts">
import { toRefs } from "vue";
import type { HeaderContext } from "../../../composables/app/header/useHeaderController";
import {
  PhExport,
  PhPlus,
  PhDownloadSimple,
  PhTrashSimple,
  PhPlay,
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
  toggleMenu,
  activateMenuOnHover,
  run,
  flows,
  emit,
} = toRefs(props.context);
</script>

<template>
  <div class="app-menu flow-actions-menu" @mouseenter="activateMenuOnHover('flows')">
    <button
      class="icon-menu-btn"
      :class="{ active: openMenu === 'flows' }"
      type="button"
      id="flows-menu-trigger"
      data-testid="header-flows-menu"
      :aria-label="t('menu.flows')"
      :aria-expanded="openMenu === 'flows'"
      @click.stop="toggleMenu('flows')"
    >
      <PhPlay :size="18"></PhPlay>
      {{ t("menu.flows") }}
    </button>
    <div v-if="openMenu === 'flows'" class="dropdown-menu">
      <button
        class="dropdown-item"
        type="button"
        data-flow-action="new-flow"
        id="flow-action-new-flow"
        @click="run(() => emit('create-flow'))"
      >
        <span class="menu-icon"><PhPlus :size="18"></PhPlus></span>
        <span>{{ t("flow.new") }}</span>
        <span class="menu-shortcut">{{ shortcut("new-flow") }}</span>
      </button>
      <button
        class="dropdown-item"
        type="button"
        data-flow-action="import-flow"
        id="flow-action-import-flow"
        @click="run(() => emit('import-flow'))"
      >
        <span class="menu-icon"
          ><PhDownloadSimple :size="18"></PhDownloadSimple
        ></span>
        <span>{{ t("flow.import") }}</span>
        <span class="menu-shortcut">{{ shortcut("import-flow") }}</span>
      </button>
      <button
        class="dropdown-item"
        type="button"
        data-flow-action="import-external-flow"
        id="flow-action-import-external-flow"
        @click="run(() => emit('import-external-flow'))"
      >
        <span class="menu-icon"
          ><PhDownloadSimple :size="18"></PhDownloadSimple
        ></span>
        <span>{{ t("flow.importExternal") }}</span>
      </button>
      <div class="dropdown-divider"></div>
      <div class="dropdown-submenu">
        <button
          class="dropdown-submenu-toggle"
          type="button"
          data-flow-action="export-flow"
          id="flow-action-export-flow"
          :disabled="flows.length === 0"
          :aria-expanded="openEnvSubmenu === 'flow-export'"
          @click.stop="toggleEnvSubmenu('flow-export')"
        >
          <span class="menu-icon"><PhExport :size="18"></PhExport></span>
          <span>{{ t("flow.export") }}</span>
          <span class="submenu-chevron">
            <PhCaretDown v-if="openEnvSubmenu === 'flow-export'" :size="14" aria-hidden="true" />
            <PhCaretRight v-else :size="14" aria-hidden="true" />
          </span>
        </button>
        <div
          v-if="openEnvSubmenu === 'flow-export'"
          class="dropdown-submenu-options"
        >
          <button
            v-for="flow in flows"
            :key="flow.id"
            class="dropdown-item"
            type="button"
            :data-flow-export="flow.id"
            :id="`flow-export-${flow.id}`"
            @click="run(() => emit('export-flow', flow.id))"
          >
            <span class="linha-alinhada"
              ><PhPlay :size="18"></PhPlay>{{ flow.name }}</span
            >
          </button>
        </div>
      </div>
      <div class="dropdown-submenu">
        <button
          class="dropdown-submenu-toggle"
          type="button"
          data-flow-action="export-flow-external"
          id="flow-action-export-flow-external"
          :disabled="flows.length === 0"
          :aria-expanded="openEnvSubmenu === 'flow-export-external'"
          @click.stop="toggleEnvSubmenu('flow-export-external')"
        >
          <span class="menu-icon"><PhExport :size="18"></PhExport></span>
          <span>{{ t("flow.exportExternal") }}</span>
          <span class="submenu-chevron">
            <PhCaretDown v-if="openEnvSubmenu === 'flow-export-external'" :size="14" aria-hidden="true" />
            <PhCaretRight v-else :size="14" aria-hidden="true" />
          </span>
        </button>
        <div
          v-if="openEnvSubmenu === 'flow-export-external'"
          class="dropdown-submenu-options"
        >
          <button
            v-for="flow in flows"
            :key="flow.id"
            class="dropdown-item"
            type="button"
            :data-flow-export-external="flow.id"
            :id="`flow-export-external-${flow.id}`"
            @click="run(() => emit('export-external-flow', flow.id))"
          >
            <span class="linha-alinhada"
              ><PhPlay :size="18"></PhPlay>{{ flow.name }}</span
            >
          </button>
        </div>
      </div>
      <div class="dropdown-submenu">
        <button
          class="dropdown-submenu-toggle delete-workspace-item"
          type="button"
          data-flow-action="delete-flow"
          id="flow-action-delete-flow"
          :disabled="flows.length === 0"
          :aria-expanded="openEnvSubmenu === 'flow-delete'"
          @click.stop="toggleEnvSubmenu('flow-delete')"
        >
          <span class="menu-icon"
            ><PhTrashSimple :size="18"></PhTrashSimple
          ></span>
          <span>{{ t("flow.delete") }}</span>
          <span class="submenu-chevron">
            <PhCaretDown v-if="openEnvSubmenu === 'flow-delete'" :size="14" aria-hidden="true" />
            <PhCaretRight v-else :size="14" aria-hidden="true" />
          </span>
        </button>
        <div
          v-if="openEnvSubmenu === 'flow-delete'"
          class="dropdown-submenu-options"
        >
          <button
            v-for="flow in flows"
            :key="flow.id"
            class="dropdown-item delete-workspace-item"
            type="button"
            :data-flow-delete="flow.id"
            :id="`flow-delete-${flow.id}`"
            @click="run(() => emit('delete-flow', flow.id))"
          >
            <span class="linha-alinhada"
              ><PhPlay :size="18"></PhPlay>{{ flow.name }}</span
            >
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
