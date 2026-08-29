import { ref, watch } from "vue";
import type { ParamItem } from "../types/http";

export function useUrlSync(initialUrl: string = "") {
  const url = ref(initialUrl);
  const queryParams = ref<ParamItem[]>([]);

  // Travas de sincronização síncrona
  let isUpdatingUrl = false;
  let isUpdatingParams = false;

  // Extrai parâmetros da URL de forma segura (funciona com URLs relativas e sem protocolo)
  function parseUrlParams(urlString: string): { key: string; value: string }[] {
    const qIndex = urlString.indexOf("?");
    if (qIndex === -1) return [];

    let queryString = urlString.slice(qIndex + 1);
    const hashIndex = queryString.indexOf("#");
    if (hashIndex !== -1) {
      queryString = queryString.slice(0, hashIndex);
    }

    const searchParams = new URLSearchParams(queryString);
    const entries: { key: string; value: string }[] = [];
    searchParams.forEach((value, key) => {
      entries.push({ key, value });
    });
    return entries;
  }

  // 1. Sincroniza da URL -> Tabela de Params (quando o usuário digita na barra de URL)
  watch(
    url,
    (newUrl) => {
      if (isUpdatingUrl) return;

      isUpdatingParams = true;
      try {
        const entries = parseUrlParams(newUrl);
        const current = queryParams.value;
        const newLen = entries.length;

        // Atualização in-place para manter foco e referências do Vue
        for (let i = 0; i < newLen; i++) {
          const entry = entries[i];
          if (current[i]) {
            if (current[i].key !== entry.key) {
              current[i].key = entry.key;
            }
            if (current[i].value !== entry.value) {
              current[i].value = entry.value;
            }
          } else {
            current.push({
              id: crypto.randomUUID(),
              key: entry.key,
              value: entry.value,
              enabled: true,
              show: true,
              isApiKey: false,
            });
          }
        }

        // Remove parâmetros excedentes caso a URL tenha ficado com menos parâmetros
        if (current.length > newLen) {
          current.splice(newLen, current.length - newLen);
        }
      } finally {
        isUpdatingParams = false;
      }
    },
    { immediate: true, flush: "sync" },
  );

  // 2. Sincroniza da Tabela de Params -> URL (quando o usuário digita na tabela de Params)
  watch(
    queryParams,
    (newParams) => {
      if (isUpdatingParams) return;

      isUpdatingUrl = true;
      try {
        const qIndex = url.value.indexOf("?");
        const hashIndex = url.value.indexOf("#");

        const baseUrl =
          qIndex !== -1
            ? url.value.slice(0, qIndex)
            : hashIndex !== -1
              ? url.value.slice(0, hashIndex)
              : url.value;

        const hashPart = hashIndex !== -1 ? url.value.slice(hashIndex) : "";

        const searchParams = new URLSearchParams();

        newParams.forEach((p) => {
          if (p.enabled && p.key.trim() !== "") {
            searchParams.append(p.key, p.value);
          }
        });

        const queryString = searchParams.toString();
        const newUrlString = queryString
          ? `${baseUrl}?${queryString}${hashPart}`
          : `${baseUrl}${hashPart}`;

        if (url.value !== newUrlString) {
          url.value = newUrlString;
        }
      } finally {
        isUpdatingUrl = false;
      }
    },
    { deep: true, flush: "sync" },
  );

  return {
    url,
    queryParams,
  };
}
