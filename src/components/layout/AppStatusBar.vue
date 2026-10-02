<!-- src/components/AppStatusBar.vue -->
<script setup lang="ts">
import { useI18n } from "../../i18n";

const { t } = useI18n();
import { ref, onMounted, onUnmounted } from "vue";

defineProps<{
  requestStatus: { label: string; state: string };
  workspaces: any[];
  activeWorkspaceId: string;
  activeEnvironmentName: string;
  environments: Array<{ id: string; name: string }>;
  activeEnvId: string;
  tabCount: number;
  memoryUsage: number | null;
  cpuUsage: number | null;
  storageUsage: number | null;
  formatBytes: (bytes: number) => string;
}>();

const emit = defineEmits<{
  (e: "select-workspace", workspaceId: string): void;
  (e: "select-env", envId: string): void;
}>();

const isFooterWorkspaceMenuOpen = ref(false);
const isFooterEnvMenuOpen = ref(false);

function toggleFooterMenu(event: MouseEvent) {
  event.stopPropagation();
  isFooterEnvMenuOpen.value = false;
  isFooterWorkspaceMenuOpen.value = !isFooterWorkspaceMenuOpen.value;
}

function toggleEnvMenu(event: MouseEvent) {
  event.stopPropagation();
  isFooterWorkspaceMenuOpen.value = false;
  isFooterEnvMenuOpen.value = !isFooterEnvMenuOpen.value;
}

function handleDocumentClick(event: MouseEvent) {
  const target = event.target as HTMLElement;
  if (
    !target.closest(".app-menu") &&
    !target.closest(".footer-workspace-selector")
  ) {
    isFooterWorkspaceMenuOpen.value = false;
    isFooterEnvMenuOpen.value = false;
  }
}

onMounted(() => {
  document.addEventListener("click", handleDocumentClick);
});

onUnmounted(() => {
  document.removeEventListener("click", handleDocumentClick);
});
</script>

<template>
  <footer
    class="app-status-bar"
    aria-label="Application status"
    style="overflow: visible !important; position: relative; z-index: 50"
  >
    <span class="status-item" :class="`status-item--${requestStatus.state}`">
      <span class="status-indicator" aria-hidden="true"></span>
      {{ requestStatus.label }}
    </span>

    <!-- Workspace Interativo no Rodapé com Dropup corrigido -->
    <span
      class="status-item footer-workspace-selector"
      style="
        position: relative;
        display: inline-flex;
        align-items: center;
        overflow: visible;
      "
    >
      {{ t("status.workspace") }}
      <button
        type="button"
        class="footer-workspace-btn"
        @click="toggleFooterMenu"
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
        "
      >
        <span>{{
          workspaces.find((w: any) => w.id === activeWorkspaceId)?.name ||
          t("status.default")
        }}</span>
        <span style="font-size: 10px">▾</span>
      </button>

      <!-- Menu Dropdown/Dropup Forçado -->
      <div
        v-if="isFooterWorkspaceMenuOpen"
        style="
          position: absolute;
          bottom: calc(100% + 8px);
          left: 0;
          min-width: 180px;
          z-index: 999999;
          background: #252525;
          border: 1px solid #3a3a3a;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
          border-radius: 6px;
          padding: 4px 0;
          display: block !important;
        "
      >
        <button
          v-for="ws in workspaces"
          :key="ws.id"
          type="button"
          @click="
            emit('select-workspace', ws.id);
            isFooterWorkspaceMenuOpen = false;
          "
          :style="{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            width: '100%',
            padding: '8px 12px',
            background:
              ws.id === activeWorkspaceId
                ? 'rgba(255, 255, 255, 0.1)'
                : 'transparent',
            border: 'none',
            color: '#ffffff',
            textAlign: 'left',
            cursor: 'pointer',
            fontSize: '13px',
          }"
        >
          <span>{{ ws.id === activeWorkspaceId ? "✓" : "📂" }}</span>
          <span>{{ ws.name }}</span>
        </button>
      </div>
    </span>

    <span
      class="status-item footer-workspace-selector"
      style="
        position: relative;
        display: inline-flex;
        align-items: center;
        overflow: visible;
      "
    >
      {{ t("status.environment") }}
      <button
        type="button"
        class="footer-workspace-btn"
        @click="toggleEnvMenu"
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
        "
      >
        <span>{{ activeEnvironmentName }}</span>
        <span style="font-size: 10px">▾</span>
      </button>

      <div
        v-if="isFooterEnvMenuOpen"
        style="
          position: absolute;
          bottom: calc(100% + 8px);
          left: 0;
          min-width: 180px;
          z-index: 999999;
          background: #252525;
          border: 1px solid #3a3a3a;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
          border-radius: 6px;
          padding: 4px 0;
          display: block !important;
        "
      >
        <button
          type="button"
          @click="
            emit('select-env', '');
            isFooterEnvMenuOpen = false;
          "
          :style="{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            width: '100%',
            padding: '8px 12px',
            background: !environments.some((e) => e.id === activeEnvId)
              ? 'rgba(255, 255, 255, 0.1)'
              : 'transparent',
            border: 'none',
            color: '#ffffff',
            textAlign: 'left',
            cursor: 'pointer',
            fontSize: '13px',
          }"
        >
          <span>{{
            environments.some((e) => e.id === activeEnvId) ? "🌐" : "✓"
          }}</span>
          <span>{{ t("env.none") }}</span>
        </button>
        <button
          v-for="env in environments"
          :key="env.id"
          type="button"
          @click="
            emit('select-env', env.id);
            isFooterEnvMenuOpen = false;
          "
          :style="{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            width: '100%',
            padding: '8px 12px',
            background:
              env.id === activeEnvId
                ? 'rgba(255, 255, 255, 0.1)'
                : 'transparent',
            border: 'none',
            color: '#ffffff',
            textAlign: 'left',
            cursor: 'pointer',
            fontSize: '13px',
          }"
        >
          <span>{{ env.id === activeEnvId ? "✓" : "🌐" }}</span>
          <span>{{ env.name }}</span>
        </button>
      </div>
    </span>
    <span class="status-item status-item--right">
      {{ tabCount }} {{ tabCount === 1 ? t("status.tab") : t("status.tabs") }}
    </span>
    <span v-if="memoryUsage !== null" class="status-item">
      RAM: {{ (memoryUsage / 1024 / 1024).toFixed(1) }} MB
    </span>
    <span v-if="cpuUsage !== null" class="status-item">
      CPU: {{ cpuUsage.toFixed(1) }}%
    </span>
    <span v-if="storageUsage !== null" class="status-item">
      Storage / Cache: {{ formatBytes(storageUsage) }}
    </span>
  </footer>
</template>
