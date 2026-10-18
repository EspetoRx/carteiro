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
  <div class="app-menu" @mouseenter="activateMenuOnHover('flows')">
    <button
      class="icon-menu-btn"
      :class="{ active: openMenu === 'flows' }"
      type="button"
      @click.stop="toggleMenu('flows')"
    >
      <PhPlay :size="18"></PhPlay>
      {{ t("menu.flows") }}
    </button>
    <div v-if="openMenu === 'flows'" class="dropdown-menu">
      <button
        class="dropdown-item"
        type="button"
        @click="run(() => emit('create-flow'))"
      >
        <span class="menu-icon"><PhPlus :size="18"></PhPlus></span>
        <span>{{ t("flow.new") }}</span>
        <span class="menu-shortcut">{{ shortcut("new-flow") }}</span>
      </button>
      <button
        class="dropdown-item"
        type="button"
        @click="run(() => emit('import-flow'))"
      >
        <span class="menu-icon"
          ><PhDownloadSimple :size="18"></PhDownloadSimple
        ></span>
        <span>{{ t("flow.import") }}</span>
        <span class="menu-shortcut">{{ shortcut("import-flow") }}</span>
      </button>
      <div class="dropdown-divider"></div>
      <div class="dropdown-submenu">
        <button
          class="dropdown-submenu-toggle"
          type="button"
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
          class="dropdown-submenu-toggle delete-workspace-item"
          type="button"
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
