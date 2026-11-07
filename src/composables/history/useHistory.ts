import { ref, watch } from "vue";
import type { HistoryItem } from "../../types/history/history";
import {
  findCredentialValues,
  redactCredentialValues,
} from "../../utils/security/credentialProtection";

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

function hydratePersistedHistory() {
  return loadHistoryFromStorage();
}

// Estado reativo global (Singleton) para sincronia entre componentes
const history = ref<HistoryItem[]>(hydratePersistedHistory());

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
  history.value = hydratePersistedHistory();

  function addHistoryItem(item: HistoryItem) {
    history.value.unshift(redactCredentialValues(item));
    if (history.value.length > MAX_HISTORY_ITEMS) {
      history.value = history.value.slice(0, MAX_HISTORY_ITEMS);
    }
  }

  function clearHistory() {
    history.value = [];
  }

  function removeHistoryItem(id: string) {
    history.value = history.value.filter((item) => item.id !== id);
  }

  function redactHistoryCredentials() {
    let updatedItems = 0;
    history.value = history.value.map((item) => {
      if (!findCredentialValues(item).length) return item;
      updatedItems += 1;
      return redactCredentialValues(item);
    });
    return updatedItems;
  }

  return {
    history,
    addHistoryItem,
    clearHistory,
    removeHistoryItem,
    redactHistoryCredentials,
  };
}
