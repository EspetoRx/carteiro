<!-- src/components/sidebar/HistoryPanel.vue -->
<script setup lang="ts">
import { ref, computed } from "vue";
import type { HistoryItem } from "../../types/history/history";
import { useI18n } from "../../i18n";
import { PhTrashSimple, PhClock, PhX } from "@phosphor-icons/vue";

const { t } = useI18n();

const props = defineProps<{
  history: HistoryItem[];
}>();

const emit = defineEmits<{
  (e: "select", item: HistoryItem): void;
  (e: "clear"): void;
  (e: "delete", id: string): void;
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
          v-if="history.length > 0"
          class="action-btn"
          :title="t('history.clear')"
          @click="emit('clear')"
        >
          <PhTrashSimple :size="18" weight="regular"></PhTrashSimple>
        </button>
      </div>
    </div>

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
      </div>
    </div>
  </div>
</template>

<style scoped src="../../styles/history/history-panel.css"></style>
