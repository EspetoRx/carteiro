<script setup lang="ts">
import { toRefs } from "vue";
import type { HeaderContext } from "../../../composables/app/header/useHeaderController";
import {
  PhPassword,
  PhCheck,
  PhDesk,
  PhCaretDown,
} from "@phosphor-icons/vue";

const props = defineProps<{ context: HeaderContext }>();
const {
  t,
  openMenu,
  activeWorkspaceName,
  activeEnvName,
  hasActiveEnv,
  toggleMenu,
  run,
  workspaces,
  activeWorkspaceId,
  environments,
  activeEnvId,
  emit,
} = toRefs(props.context);
</script>

<template>
  <div class="header-right">
    <div
      class="app-menu workspace-selector-menu"
      style="margin-right: 8px"
    >
      <button
        class="real-action-button"
        :class="{ active: openMenu === 'env-selector' }"
        type="button"
        :aria-label="`${t('menu.environments')}: ${activeEnvName}`"
        :title="t('menu.environments')"
        data-testid="header-environment-selector"
        id="environment-selector-trigger"
        @click.stop="toggleMenu('env-selector')"
      >
        <span class="linha-alinhada-2">
          <span class="ws-icon"><PhPassword :size="18"></PhPassword></span>
          <span class="ws-name">{{ activeEnvName }}</span>
        </span>
        <PhCaretDown class="ws-chevron" :size="14" aria-hidden="true" />
      </button>
      <div
        v-if="openMenu === 'env-selector'"
        class="dropdown-menu dropdown-menu-right"
        style="right: 0; left: auto"
      >
        <button
          class="dropdown-item"
          type="button"
          :class="{ selected: !hasActiveEnv }"
          @click="run(() => emit('select-env', ''))"
          id="environment-choice-none"
          data-environment-select=""
          :aria-pressed="!hasActiveEnv"
        >
          <span class="menu-icon" v-if="hasActiveEnv"
            ><PhPassword :size="18"></PhPassword
          ></span>
          <span v-else><PhCheck :size="18"></PhCheck></span>
          <span>{{ t("env.none") }}</span>
        </button>
        <button
          v-for="env in environments"
          :key="env.id"
          :id="`environment-choice-${env.id}`"
          :data-environment-select="env.id"
          :aria-pressed="env.id === activeEnvId"
          :title="env.name"
          class="dropdown-item"
          type="button"
          :class="{ selected: env.id === activeEnvId }"
          @click="run(() => emit('select-env', env.id))"
        >
          <span class="menu-icon" v-if="env.id != activeEnvId"
            ><PhPassword :size="18"></PhPassword
          ></span>
          <span v-else class="menu-icon"><PhCheck :size="18"></PhCheck></span>
          <span>{{ env.name }}</span>
        </button>
      </div>
    </div>
  
    <div
      class="app-menu workspace-selector-menu"
    >
      <button
        class="real-action-button"
        :class="{ active: openMenu === 'workspace-selector' }"
        type="button"
        :aria-label="`${t('menu.workspaces')}: ${activeWorkspaceName}`"
        :title="t('menu.workspaces')"
        data-testid="header-workspace-selector"
        id="workspace-selector-trigger"
        @click.stop="toggleMenu('workspace-selector')"
      >
        <span class="ws-icon"><PhDesk :size="18"></PhDesk></span>
        <span class="ws-name">{{ activeWorkspaceName }}</span>
        <PhCaretDown class="ws-chevron" :size="14" aria-hidden="true" />
      </button>
      <div
        v-if="openMenu === 'workspace-selector'"
        class="dropdown-menu dropdown-menu-right"
        style="right: 0; left: auto"
      >
        <button class="dropdown-item" type="button" data-workspace-select="" id="workspace-choice-none"
          :aria-pressed="!activeWorkspaceId"
          :class="{ selected: !activeWorkspaceId }"
          @click="run(() => emit('select-workspace', ''))">
          <span class="menu-icon"><PhDesk :size="18" /></span>
          <span>{{ t("ws.none") }}</span>
        </button>
        <button
          v-for="ws in workspaces"
          :key="ws.id"
          :data-workspace-select="ws.id"
          :id="`workspace-choice-${ws.id}`"
          :aria-pressed="ws.id === activeWorkspaceId"
          :title="ws.name"
          class="dropdown-item"
          type="button"
          :class="{ selected: ws.id === activeWorkspaceId }"
          @click="run(() => emit('select-workspace', ws.id))"
        >
          <span class="menu-icon" v-if="ws.id === activeWorkspaceId"
            ><PhCheck :size="18"></PhCheck
          ></span>
          <span v-else class="menu-icon"><PhDesk :size="18"></PhDesk></span>
          <span>{{ ws.name }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
