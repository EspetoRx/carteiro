import { ref, watch, onMounted } from "vue";
import type { HistoryItem } from "../types/sidebar";

const STORAGE_KEY = "carteiro_http_history";
const MAX_HISTORY_ITEMS = 100;

function loadHistoryFromStorage(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    console.error("Erro ao carregar histórico do localStorage:", err);
    return [];
  }
}

// Estado reativo global (Singleton) para sincronia entre componentes
const history = ref<HistoryItem[]>([]);

function hydratePersistedHistory() {
  history.value = loadHistoryFromStorage();
}

onMounted(() => {
  hydratePersistedHistory();
});

// Persistência automática
watch(
  history,
  (newHistory) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newHistory));
    } catch (err) {
      console.error("Erro ao salvar histórico no localStorage:", err);
    }
  },
  { deep: true },
);

export function useHistory() {
  function addHistoryItem(item: HistoryItem) {
    history.value.unshift(item);
    if (history.value.length > MAX_HISTORY_ITEMS) {
      history.value = history.value.slice(0, MAX_HISTORY_ITEMS);
    }
  }

  function clearHistory() {
    history.value = [];
  }

  return {
    history,
    addHistoryItem,
    clearHistory,
  };
}
