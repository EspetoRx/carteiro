<script setup lang="ts">
import { computed } from "vue";
import { PhPassword, PhDesk, PhCheck, PhCaretDown } from "@phosphor-icons/vue";
import { useI18n } from "../../../i18n";
import type { StatusBarProps, StatusBarMenu } from "../../../types/app/statusBar";

const props = defineProps<
  Pick<
    StatusBarProps,
    | "workspaces"
    | "activeWorkspaceId"
    | "activeEnvironmentName"
    | "environments"
    | "activeEnvId"
  > & { openMenu: StatusBarMenu }
>();
const emit = defineEmits<{
  (event: "select-workspace", id: string): void;
  (event: "select-env", id: string): void;
  (event: "toggle-menu", menu: "workspace" | "environment"): void;
  (event: "close-menu"): void;
}>();
const { t } = useI18n();
const activeWorkspaceName = computed(
  () =>
    props.workspaces.find(workspace => workspace.id === props.activeWorkspaceId)
      ?.name ?? t("ws.none"),
);
</script>

<template>
  <span
    class="status-item footer-workspace-selector footer-context-selector"
    data-testid="status-environment-selector"
    style="
      position: relative;
      display: inline-flex;
      align-items: center;
      overflow: visible;
    "
  >
    <span class="footer-selector-label">{{ t("status.environment") }}</span>
    <button
      type="button"
      class="footer-workspace-btn"
      data-testid="status-environment-selector-button"
      :title="`${t('status.environment')} ${activeEnvironmentName}`"
      :aria-label="`${t('status.environment')} ${activeEnvironmentName}`"
      @click.stop="emit('toggle-menu', 'environment')"
      style="
        background: transparent;
        border: none;
        color: inherit;
        cursor: pointer;
        font-weight: bold;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 6px;
        border-radius: 4px;
        font-size: 11px;
      "
    >
      <PhPassword
        class="footer-selector-icon"
        :size="14"
        aria-hidden="true"
      />
      <span class="footer-selector-value">{{
        activeEnvironmentName == "Default"
          ? "No Environment"
          : activeEnvironmentName
      }}</span>
      <PhCaretDown class="footer-selector-chevron" :size="12" aria-hidden="true" />
    </button>

    <div
      v-if="openMenu === 'environment'"
      class="footer-dropup"
    >
      <button
        type="button"
        class="footer-dropup-item"
        :class="{ selected: !environments.some((e) => e.id === activeEnvId) }"
        @click="
          emit('select-env', '');
          emit('close-menu');
        "
      >
        <span v-if="environments.some((e) => e.id === activeEnvId)">
          <PhPassword :size="18" weight="regular"></PhPassword>
        </span>
        <span v-else>
          <PhCheck :size="18" weight="regular"></PhCheck>
        </span>
        <span>{{
          t("env.none") != "Default" ? t("env.none") : "No Environment"
        }}</span>
      </button>
      <button
        v-for="env in environments"
        :key="env.id"
        type="button"
        class="footer-dropup-item"
        :class="{ selected: env.id === activeEnvId }"
        @click="
          emit('select-env', env.id);
          emit('close-menu');
        "
      >
        <span v-if="env.id === activeEnvId">
          <PhCheck :size="18" weight="regular"></PhCheck>
        </span>
        <span v-else
          ><PhPassword :size="18" weight="regular"></PhPassword
        ></span>
        <span v-if="env.name != 'Default'">{{ env.name }}</span>
        <span v-else>No environment</span>
      </button>
    </div>
  </span>

  <span
    class="status-item footer-workspace-selector footer-context-selector"
    data-testid="status-workspace-selector"
    style="
      position: relative;
      display: inline-flex;
      align-items: center;
      overflow: visible;
    "
  >
    <span class="footer-selector-label">{{ t("status.workspace") }}</span>
    <button
      type="button"
      class="footer-workspace-btn"
      data-testid="status-workspace-selector-button"
      :title="`${t('status.workspace')} ${activeWorkspaceName}`"
      :aria-label="`${t('status.workspace')} ${activeWorkspaceName}`"
      @click.stop="emit('toggle-menu', 'workspace')"
      style="
        background: transparent;
        border: none;
        color: inherit;
        cursor: pointer;
        font-weight: bold;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 6px;
        border-radius: 4px;
        font-size: 11px;
      "
    >
      <PhDesk class="footer-selector-icon" :size="14" aria-hidden="true" />
      <span class="footer-selector-value">{{ activeWorkspaceName }}</span>
      <PhCaretDown class="footer-selector-chevron" :size="12" aria-hidden="true" />
    </button>

      <div
      v-if="openMenu === 'workspace'"
      class="footer-dropup"
    >
      <button type="button" class="footer-dropup-item"
        :class="{ selected: !activeWorkspaceId }"
        @click="emit('select-workspace', ''); emit('close-menu');">
        <PhDesk :size="18" aria-hidden="true" />
        <span>{{ t("ws.none") }}</span>
      </button>
      <button
        v-for="ws in workspaces"
        :key="ws.id"
        type="button"
        class="footer-dropup-item"
        :class="{ selected: ws.id === activeWorkspaceId }"
        @click="
          emit('select-workspace', ws.id);
          emit('close-menu');
        "
      >
        <span v-if="ws.id === activeWorkspaceId">
          <PhCheck :size="18" weight="regular"></PhCheck>
        </span>
        <span v-else>
          <PhDesk :size="18" weight="regular"></PhDesk>
        </span>
        <span>{{ ws.name }}</span>
      </button>
    </div>
  </span>
</template>
