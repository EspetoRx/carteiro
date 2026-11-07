import { computed, ref, watch, onMounted, onUnmounted, reactive } from "vue";
import type { HttpResponsePayload } from "../../../types/requests/http";
import type { ResponsePanelProps, ResponseTab } from "../../../types/requests/response";
import {
  downloadResponseFile,
  isHtmlResponse,
  isBinaryResponse,
  isPreviewableBinary,
  responseBytes,
  responseMimeType,
} from "../../../utils/requests/responseFiles";
import { useResponseSearch } from "./useResponseSearch";
import { useI18n } from "../../../i18n";
import { showAppAlert } from "../../app/useAppAlerts";

export function useResponsePanel(props: ResponsePanelProps) {
  const { t } = useI18n();
  const activeTab = ref<ResponseTab>("body");

  const isCopied = ref(false);

  const responseHeaders = computed(() =>
    Object.entries(props.response?.headers ?? {}),
  );

  const binaryPreviewUrl = ref("");

  const themeRevision = ref(0);

  const binaryMimeType = computed(() =>
    props.response ? responseMimeType(props.response) : "",
  );

  const responseIsBinary = computed(() =>
    props.response ? isBinaryResponse(props.response) : false,
  );

  const binaryCanPreview = computed(() =>
    props.response ? isPreviewableBinary(props.response) : false,
  );

  const htmlCanPreview = computed(() =>
    props.response ? isHtmlResponse(props.response) : false,
  );

  function responseSizeLabel(response: HttpResponsePayload) {
    const size =
      response.body_size ?? response.body_base64?.length ?? response.body.length;
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / 1024 / 1024).toFixed(2)} MB`;
  }

  async function downloadCurrentResponse() {
    if (!props.response) return;
    try {
      await downloadResponseFile(props.response, "response");
    } catch (error) {
      console.error("Unable to download response:", error);
      showAppAlert(t("response.alert.download"));
    }
  }

  const copyToClipboard = async () => {
    if (!formattedBody.value) return;
    try {
      await navigator.clipboard.writeText(formattedBody.value);
      isCopied.value = true;
      setTimeout(() => {
        isCopied.value = false;
      }, 2000);
    } catch (err) {
      console.error("Falha ao copiar texto: ", err);
    }
  };

  let themeObserver: MutationObserver | undefined;
  watch(
    () => props.response,
    (response) => {
      if (binaryPreviewUrl.value) URL.revokeObjectURL(binaryPreviewUrl.value);
      binaryPreviewUrl.value = "";
      activeTab.value = "body";
      if (!response || !isPreviewableBinary(response)) return;

      binaryPreviewUrl.value = URL.createObjectURL(
        new Blob([responseBytes(response)], {
          type: responseMimeType(response),
        }),
      );
    },
    { immediate: true },
  );

  onMounted(() => {
    themeObserver = new MutationObserver(() => {
      themeRevision.value++;
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme-name"],
    });
  });

  onUnmounted(() => {
    themeObserver?.disconnect();
    if (binaryPreviewUrl.value) URL.revokeObjectURL(binaryPreviewUrl.value);
  });
  const search = useResponseSearch(
    props,
    activeTab,
    responseIsBinary,
    htmlCanPreview,
    themeRevision,
  );
  const { formattedBody } = search;

  return reactive({
    activeTab,
    isCopied,
    responseHeaders,
    binaryPreviewUrl,
    binaryMimeType,
    responseIsBinary,
    binaryCanPreview,
    htmlCanPreview,
    responseSizeLabel,
    downloadCurrentResponse,
    copyToClipboard,
    ...search,
  });
}

export type ResponsePanelState = ReturnType<typeof useResponsePanel>;
