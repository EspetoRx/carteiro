import { ref, watch, nextTick } from "vue";
import type { ParamItem } from "../types/http";

export function useUrlSync(initialUrl: string = "") {
  const url = ref(initialUrl);
  const queryParams = ref<ParamItem[]>([]);

  // Travas independentes para evitar o loop infinito
  let isUpdatingUrl = false;
  let isUpdatingParams = false;

  watch(
    url,
    (newUrl) => {
      // Se a mudança veio da tabela, ignoramos este watcher
      if (isUpdatingUrl) return;
      isUpdatingParams = true;

      try {
        const urlObj = new URL(newUrl);
        const params: ParamItem[] = [];

        urlObj.searchParams.forEach((value, key) => {
          params.push({
            id: crypto.randomUUID(),
            key,
            value,
            enabled: true,
          });
        });

        queryParams.value = params;
      } catch {
        // Ignora erros enquanto o usuário digita uma URL incompleta
      } finally {
        // O nextTick garante que a trava só seja liberada após o Vue
        // processar o watcher do queryParams, ignorando-o.
        nextTick(() => {
          isUpdatingParams = false;
        });
      }
    },
    { immediate: true },
  );

  watch(
    queryParams,
    (newParams) => {
      // Se a mudança veio da digitação na URL, ignoramos este watcher
      if (isUpdatingParams) return;
      isUpdatingUrl = true;

      try {
        const baseUrl = url.value.split("?")[0] || "";
        const searchParams = new URLSearchParams();

        newParams.forEach((p) => {
          if (p.enabled && p.key.trim() !== "") {
            searchParams.append(p.key, p.value);
          }
        });

        const queryString = searchParams.toString();
        const newUrlString = queryString
          ? `${baseUrl}?${queryString}`
          : baseUrl;

        // Só atualiza a URL se houver uma mudança real,
        // protegendo a posição do cursor do usuário
        if (url.value !== newUrlString) {
          url.value = newUrlString;
        }
      } catch {
        // Ignora erros de montagem
      } finally {
        nextTick(() => {
          isUpdatingUrl = false;
        });
      }
    },
    { deep: true },
  );

  return {
    url,
    queryParams,
  };
}
