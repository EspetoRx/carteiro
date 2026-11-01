<!-- src/components/sidebar/HistoryPanel.vue -->
<script setup lang="ts">
import { ref, computed } from "vue";
import type { HistoryItem } from "../../types/history/history";
import { useI18n } from "../../i18n";
import { PhTrashSimple, PhClock, PhX } from "@phosphor-icons/vue";
import { findCredentialValues } from "../../utils/security/credentialProtection";

const { t } = useI18n();

const props = defineProps<{
  history: HistoryItem[];
}>();

const emit = defineEmits<{
  (e: "select", item: HistoryItem): void;
  (e: "clear"): void;
  (e: "delete", id: string): void;
  (e: "redact-credentials"): void;
}>();

const searchQuery = ref("");

const filteredHistory = computed(() => {
  if (!searchQuery.value.trim()) return props.history;
  const q = searchQuery.value.toLowerCase();
  return props.history.filter(
    (item) =>
      (item.title || "").toLowerCase().includes(q) ||
      (item.flowName || "").toLowerCase().includes(q) ||
      item.url.toLowerCase().includes(q) ||
      item.method.toLowerCase().includes(q),
  );
});

const credentialEntryCount = computed(
  () =>
    props.history.filter((item) => findCredentialValues(item).length > 0)
      .length,
);
const credentialPathsById = computed(() =>
  Object.fromEntries(
    props.history.map((item) => [
      item.id,
      [...new Set(findCredentialValues(item).map((finding) => finding.path))],
    ]),
  ),
);

function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
</script>

<template>
  <div
    id="history-left-panel"
    class="panel-container"
    role="region"
    :aria-label="t('sidebar.history')"
  >
    <div class="panel-header">
      <span class="panel-title"
        ><span class="linha-alinhada text-title"
          ><PhClock :size="20" weight="bold"></PhClock
          >{{ t("sidebar.history") }}</span
        ></span
      >
      <div class="flows-header-actions">
        <button
          v-if="credentialEntryCount > 0"
          class="action-btn"
          :title="t('history.redactCredentials')"
          @click="emit('redact-credentials')"
        >
          <PhTrashSimple :size="18" weight="regular" />
        </button>
        <button
          v-if="history.length > 0"
          class="action-btn"
          :title="t('history.clear')"
          @click="emit('clear')"
        >
          <PhTrashSimple :size="18" weight="regular"></PhTrashSimple>
        </button>
      </div>
    </div>

    <p
      v-if="credentialEntryCount > 0"
      class="history-credential-warning"
      role="status"
    >
      {{ t("history.credentialsDetected", { count: credentialEntryCount }) }}
      <button type="button" @click="emit('redact-credentials')">
        {{ t("history.redactCredentials") }}
      </button>
    </p>

    <!-- Busca no Histórico -->
    <div class="search-box">
      <input
        v-model="searchQuery"
        type="text"
        :placeholder="t('history.filter')"
        class="search-input"
      />
    </div>

    <!-- Lista de Requisições Passadas -->
    <div class="panel-list">
      <div v-if="filteredHistory.length === 0" class="empty-state">
        {{ searchQuery ? t("history.noResults") : t("history.emptyPanel") }}
      </div>

      <div
        v-for="item in filteredHistory"
        :key="item.id"
        class="history-item"
        @click="emit('select', item)"
      >
        <div class="item-main">
          <span class="method-badge" :class="item.method.toLowerCase()">
            {{ item.method }}
          </span>
          <span class="url-text" :title="item.url">{{
            item.url || t("history.noUrl")
          }}</span>
        </div>
        <div class="item-meta">
          <div class="meta-left">
            <span
              v-if="item.status"
              class="status-badge"
              :class="item.status < 400 ? 'success' : 'error'"
            >
              {{ item.status }}
            </span>
            <span class="history-title" :title="item.title || item.url">
              {{ item.title || item.url || t("history.untitled") }}
            </span>
            <span v-if="item.flowName" class="history-flow">
              {{ t("history.fromFlow", { name: item.flowName }) }}
            </span>
          </div>
          <span class="time-text">{{ formatTime(item.timestamp) }}</span>
          <button
            class="history-delete-btn"
            :title="t('history.remove')"
            @click.stop="emit('delete', item.id)"
          >
            <PhX :size="12" weight="bold" aria-hidden="true" />
          </button>
        </div>
        <small
          v-if="credentialPathsById[item.id]?.length"
          class="history-credential-locations"
          :title="credentialPathsById[item.id].join(', ')"
        >
          {{ credentialPathsById[item.id].join(", ") }}
        </small>
      </div>
    </div>
  </div>
</template>

<style scoped src="../../styles/history/history-panel.css"></style>
<style scoped>
.history-credential-warning {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 0;
  padding: 8px 12px;
  color: var(--color-warning, #9a6700);
  background: color-mix(in srgb, var(--color-warning, #9a6700) 12%, transparent);
  font-size: 0.85rem;
}

.history-credential-warning button {
  color: inherit;
  text-decoration: underline;
  background: none;
  border: 0;
  cursor: pointer;
  text-align: left;
}

.history-credential-locations {
  display: block;
  padding: 2px 12px 6px;
  color: var(--color-warning, #9a6700);
  overflow-wrap: anywhere;
  font-family: var(--font-monospace, monospace);
}
</style>
