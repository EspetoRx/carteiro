// src/composables/developer-tools/useSystemMetrics.ts
import { ref, onMounted, onUnmounted } from "vue";
import { invoke, isTauri } from "@tauri-apps/api/core";

export function useSystemMetrics() {
  const memoryUsage = ref<number | null>(null);
  const cpuUsage = ref<number | null>(null);
  const storageUsage = ref<number | null>(null);
  const processId = ref<number | null>(null);
  const runtimeSeconds = ref(0);
  const applicationStartedAt = performance.now();
  let memoryTimer: number | undefined;
  let runtimeTimer: number | undefined;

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
    const storageResult = await navigator.storage?.estimate?.().catch((error) => {
      console.warn("Unable to estimate site storage; measuring local storage instead.", error);
      return null;
    });
    storageUsage.value =
      storageResult?.usage ?? getLocalStorageUsage();

    if (!isTauri()) {
      memoryUsage.value = null;
      cpuUsage.value = null;
      processId.value = null;
      return;
    }

    const [memoryResult, cpuResult, processIdResult] =
      await Promise.allSettled([
        invoke<number>("get_memory_usage"),
        invoke<number>("get_cpu_usage"),
        invoke<number>("get_process_id"),
      ]);
    memoryUsage.value =
      memoryResult.status === "fulfilled" ? memoryResult.value : null;
    cpuUsage.value = cpuResult.status === "fulfilled" ? cpuResult.value : null;
    processId.value =
      processIdResult.status === "fulfilled" ? processIdResult.value : null;
  }

  function updateRuntime() {
    runtimeSeconds.value = Math.floor(
      (performance.now() - applicationStartedAt) / 1000,
    );
  }

  onMounted(async () => {
    updateRuntime();
    runtimeTimer = window.setInterval(updateRuntime, 1000);
    await updateResourceUsage();
    memoryTimer = window.setInterval(updateResourceUsage, 5000);
  });

  onUnmounted(() => {
    if (memoryTimer) window.clearInterval(memoryTimer);
    if (runtimeTimer) window.clearInterval(runtimeTimer);
  });

  return {
    memoryUsage,
    cpuUsage,
    storageUsage,
    processId,
    runtimeSeconds,
    formatBytes,
  };
}
