// src/composables/useSystemMetrics.ts
import { ref, onMounted, onUnmounted } from "vue";
import { invoke } from "@tauri-apps/api/core";

export function useSystemMetrics() {
  const memoryUsage = ref<number | null>(null);
  const cpuUsage = ref<number | null>(null);
  const storageUsage = ref<number | null>(null);
  let memoryTimer: number | undefined;

  function getLocalStorageUsage(): number {
    let total = 0;
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index) || "";
      total += new Blob([key, localStorage.getItem(key) || ""]).size;
    }
    return total;
  }

  function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  }

  async function updateResourceUsage() {
    const [memoryResult, cpuResult, storageResult] = await Promise.allSettled([
      invoke<number>("get_memory_usage"),
      invoke<number>("get_cpu_usage"),
      navigator.storage?.estimate?.(),
    ]);

    memoryUsage.value =
      memoryResult.status === "fulfilled" ? memoryResult.value : null;
    cpuUsage.value = cpuResult.status === "fulfilled" ? cpuResult.value : null;
    storageUsage.value =
      storageResult.status === "fulfilled" &&
      storageResult.value?.usage !== undefined
        ? storageResult.value.usage
        : getLocalStorageUsage();
  }

  onMounted(async () => {
    await updateResourceUsage();
    memoryTimer = window.setInterval(updateResourceUsage, 5000);
  });

  onUnmounted(() => {
    if (memoryTimer) window.clearInterval(memoryTimer);
  });

  return {
    memoryUsage,
    cpuUsage,
    storageUsage,
    formatBytes,
  };
}
