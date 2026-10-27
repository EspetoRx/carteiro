<script setup lang="ts">
import { toRefs } from "vue";
import type { HeaderContext } from "../../../composables/app/header/useHeaderController";
import {
  PhX,
  PhTrashSimple,
  PhClock,
} from "@phosphor-icons/vue";

const props = defineProps<{ context: HeaderContext }>();
const {
  t,
  shortcut,
  openMenu,
  toggleMenu,
  activateMenuOnHover,
  run,
  historyEntryTitle,
  history,
  emit,
} = toRefs(props.context);
</script>

<template>
  <div class="app-menu" @mouseenter="activateMenuOnHover('history')">
    <button
      class="icon-menu-btn"
      :class="{ active: openMenu === 'history' }"
      type="button"
      @click.stop="toggleMenu('history')"
    >
      <PhClock :size="20"></PhClock>
      {{ t("menu.history") }}
    </button>
    <div
      v-if="openMenu === 'history'"
      class="dropdown-menu"
      style="min-width: 340px; max-height: 360px; overflow-y: auto"
    >
      <button
        class="dropdown-item delete-workspace-item"
        type="button"
        :disabled="history.length === 0"
        @click="run(() => emit('clear-history'))"
      >
        <span class="menu-icon"
          ><PhTrashSimple :size="18"></PhTrashSimple
        ></span>
        <span>{{ t("history.clear") }}</span>
        <span class="menu-shortcut">{{ shortcut("clear-history") }}</span>
      </button>
      <div class="dropdown-divider"></div>
      <div
        v-if="history.length === 0"
        class="dropdown-item"
        aria-disabled="true"
      >
        <span>{{ t("history.empty") }}</span>
      </div>
      <div
        v-for="item in history"
        :key="item.id"
        style="display: flex; align-items: center"
      >
        <button
          class="dropdown-item"
          type="button"
          style="flex: 1; min-width: 0"
          :title="item.url"
          @click="run(() => emit('select-history', item))"
        >
          <span class="history-method">{{ item.method }}</span>
          <span
            class="history-entry-title"
            >{{ historyEntryTitle(item) }}</span
          >
        </button>
        <button
          class="dropdown-item delete-workspace-item"
          type="button"
          style="width: auto; flex-shrink: 0"
          :title="t('history.remove')"
          @click.stop="emit('delete-history', item.id)"
        >
          <PhX :size="18"></PhX>
        </button>
      </div>
    </div>
  </div>
</template>
