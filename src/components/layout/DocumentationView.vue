<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n, type MessageKey } from "../../i18n";
import { save, writeTextFile } from "../../utils/fileSystem";
import { documentationPages } from "../../docs/content";
import type { DocumentationSection } from "../../docs/content/types";
import { documentationPageTranslations } from "../../docs/content/translations";
import { additionalDocumentationTranslations } from "../../docs/content/translations-extra";
import { localizedAdditionalPages } from "../../docs/content/translations-extra-locales";
import carteiroLogo from "../../assets/carteiro.png";
import {
  PhArrowLeft,
  PhArrowRight,
  PhDownloadSimple,
  PhFolderOpen,
  PhMagnifyingGlass,
} from "@phosphor-icons/vue";

const emit = defineEmits<{
  (event: "update:page-id", pageId: string): void;
  (
    event: "open-documentation-file",
    payload: {
      fileName: string;
      contents: string;
      dependencyWorkspaceContents?: string;
    },
  ): void;
}>();
const props = withDefaults(
  defineProps<{
    initialPageId?: string;
  }>(),
  { initialPageId: "overview" },
);
const { t, locale } = useI18n();
const searchQuery = ref("");
const activePageId = ref(
  props.initialPageId || documentationPages[0]?.id || "",
);
const documentationDownloads: Array<{
  label?: MessageKey;
  title?: string;
  href: string;
  fileName: string;
}> = [
  {
    label: "docs.testsDownloads.httpMethods",
    href: new URL(
      "../../../docs/http-methods-test-workspace.cwsk",
      import.meta.url,
    ).href,
    fileName: "http-methods-test-workspace.cwsk",
  },
  {
    label: "docs.testsDownloads.additionalMethods",
    href: new URL(
      "../../../docs/http-additional-methods-test-workspace.cwsk",
      import.meta.url,
    ).href,
    fileName: "http-additional-methods-test-workspace.cwsk",
  },
  {
    label: "docs.testsDownloads.environment",
    href: new URL(
      "../../../docs/http-methods-environment-tests.cwsk",
      import.meta.url,
    ).href,
    fileName: "http-methods-environment-tests.cwsk",
  },
  {
    label: "docs.testsDownloads.cookieManager",
    href: new URL("../../../docs/cookie-manager-tests.cwsk", import.meta.url)
      .href,
    fileName: "cookie-manager-tests.cwsk",
  },
  {
    label: "docs.testsDownloads.responseFiles",
    href: new URL("../../../docs/response-file-tests.cwsk", import.meta.url)
      .href,
    fileName: "response-file-tests.cwsk",
  },
  {
    label: "docs.testsDownloads.socketioWorkspace",
    href: new URL(
      "../../../docs/socketio-public-connections.cwsk",
      import.meta.url,
    ).href,
    fileName: "socketio-public-connections.cwsk",
  },
  {
    title: "Realtime protocols — complete public workspace",
    href: new URL(
      "../../../docs/realtime-protocols-test-workspace.cwsk",
      import.meta.url,
    ).href,
    fileName: "realtime-protocols-test-workspace.cwsk",
  },
  {
    label: "docs.testsDownloads.pastedRequests",
    href: new URL(
      "../../../docs/pasted-requests-test-workspace.cwsk",
      import.meta.url,
    ).href,
    fileName: "pasted-requests-test-workspace.cwsk",
  },
  {
    label: "docs.testsDownloads.flowHttpCustomMethods",
    href: new URL(
      "../../../docs/flow-http-custom-methods.cflow",
      import.meta.url,
    ).href,
    fileName: "flow-http-custom-methods.cflow",
  },
  {
    label: "docs.testsDownloads.flowRealtimeRpc",
    href: new URL("../../../docs/flow-realtime-rpc.cflow", import.meta.url)
      .href,
    fileName: "flow-realtime-rpc.cflow",
  },
  {
    label: "docs.testsDownloads.flowWorkspace",
    href: new URL(
      "../../../docs/flow-runner-protocol-tests.cwsk",
      import.meta.url,
    ).href,
    fileName: "flow-runner-protocol-tests.cwsk",
  },
  {
    label: "docs.downloads.jsonPlaceholder",
    href: new URL(
      "../../../docs/samples-jsonplaceholder-post.creq",
      import.meta.url,
    ).href,
    fileName: "samples-jsonplaceholder-post.creq",
  },
  {
    label: "docs.downloads.httpbin",
    href: new URL("../../../docs/samples-httpbin-get.creq", import.meta.url)
      .href,
    fileName: "samples-httpbin-get.creq",
  },
  {
    label: "docs.downloads.postmanEcho",
    href: new URL(
      "../../../docs/samples-postman-echo-post.creq",
      import.meta.url,
    ).href,
    fileName: "samples-postman-echo-post.creq",
  },
  {
    label: "docs.downloads.dummyJson",
    href: new URL(
      "../../../docs/samples-dummyjson-product.creq",
      import.meta.url,
    ).href,
    fileName: "samples-dummyjson-product.creq",
  },
  {
    label: "docs.downloads.github",
    href: new URL(
      "../../../docs/samples-github-repository.creq",
      import.meta.url,
    ).href,
    fileName: "samples-github-repository.creq",
  },
  {
    label: "docs.downloads.openMeteo",
    href: new URL(
      "../../../docs/samples-open-meteo-current.creq",
      import.meta.url,
    ).href,
    fileName: "samples-open-meteo-current.creq",
  },
  {
    label: "docs.downloads.dogCeo",
    href: new URL(
      "../../../docs/samples-dog-ceo-random-image.creq",
      import.meta.url,
    ).href,
    fileName: "samples-dog-ceo-random-image.creq",
  },
  {
    label: "docs.downloads.agify",
    href: new URL("../../../docs/samples-agify-name-age.creq", import.meta.url)
      .href,
    fileName: "samples-agify-name-age.creq",
  },
  {
    label: "docs.downloads.pokeApi",
    href: new URL("../../../docs/samples-pokeapi-pokemon.creq", import.meta.url)
      .href,
    fileName: "samples-pokeapi-pokemon.creq",
  },
  {
    label: "docs.downloads.catFact",
    href: new URL("../../../docs/samples-catfact-random.creq", import.meta.url)
      .href,
    fileName: "samples-catfact-random.creq",
  },
  {
    label: "docs.downloads.preRequestScript",
    href: new URL(
      "../../../docs/samples-script-pre-request.creq",
      import.meta.url,
    ).href,
    fileName: "samples-script-pre-request.creq",
  },
  {
    label: "docs.downloads.postResponseScript",
    href: new URL(
      "../../../docs/samples-script-post-response.creq",
      import.meta.url,
    ).href,
    fileName: "samples-script-post-response.creq",
  },
  {
    label: "docs.downloads.allScripts",
    href: new URL(
      "../../../docs/samples-script-all-phases.creq",
      import.meta.url,
    ).href,
    fileName: "samples-script-all-phases.creq",
  },
  {
    title: "WebSocket — public echo server",
    href: new URL("../../../docs/samples-websocket-echo.creq", import.meta.url)
      .href,
    fileName: "samples-websocket-echo.creq",
  },
  {
    title: "Socket.IO — group join (authentication required)",
    href: new URL("../../../docs/samples-socketio-chat.creq", import.meta.url)
      .href,
    fileName: "samples-socketio-chat.creq",
  },
  {
    title: "GraphQL — public Countries API",
    href: new URL(
      "../../../docs/samples-graphql-countries.creq",
      import.meta.url,
    ).href,
    fileName: "samples-graphql-countries.creq",
  },
  {
    title: "gRPC — public health check",
    href: new URL(
      "../../../docs/samples-grpc-health-check.creq",
      import.meta.url,
    ).href,
    fileName: "samples-grpc-health-check.creq",
  },
  {
    title: "MQTT — public EMQX broker",
    href: new URL("../../../docs/samples-mqtt-emqx.creq", import.meta.url).href,
    fileName: "samples-mqtt-emqx.creq",
  },
  {
    title: "EventStream (SSE) — public event stream",
    href: new URL("../../../docs/samples-eventstream-sse.creq", import.meta.url)
      .href,
    fileName: "samples-eventstream-sse.creq",
  },
  {
    label: "docs.downloads.environment",
    href: new URL("../../../docs/samples-public-apis.cenv", import.meta.url)
      .href,
    fileName: "samples-public-apis.cenv",
  },
  {
    label: "docs.downloads.socketioNow",
    href: new URL(
      "../../../docs/samples-socketio-now-chat.creq",
      import.meta.url,
    ).href,
    fileName: "samples-socketio-now-chat.creq",
  },
  {
    label: "docs.downloads.socketioGlitch",
    href: new URL(
      "../../../docs/samples-socketio-glitch-chat.creq",
      import.meta.url,
    ).href,
    fileName: "samples-socketio-glitch-chat.creq",
  },
  {
    label: "docs.downloads.socketioHeroku",
    href: new URL(
      "../../../docs/samples-socketio-heroku-chat.creq",
      import.meta.url,
    ).href,
    fileName: "samples-socketio-heroku-chat.creq",
  },
  {
    label: "docs.downloads.socketioRender",
    href: new URL(
      "../../../docs/samples-socketio-render-chat.creq",
      import.meta.url,
    ).href,
    fileName: "samples-socketio-render-chat.creq",
  },
  {
    label: "docs.downloads.socketioBasic",
    href: new URL(
      "../../../docs/samples-socketio-basic-chat.creq",
      import.meta.url,
    ).href,
    fileName: "samples-socketio-basic-chat.creq",
  },
  {
    title: "GraphQL — GraphQLZero / users and posts",
    href: new URL(
      "../../../docs/Alternativa 1- API de Livros - Biblioteca (Space-Books).creq",
      import.meta.url,
    ).href,
    fileName: "Alternativa 1- API de Livros - Biblioteca (Space-Books).creq",
  },
  {
    title: "WebSocket — Postman Echo",
    href: new URL("../../../docs/Web Socket Echo Postman.creq", import.meta.url)
      .href,
    fileName: "Web Socket Echo Postman.creq",
  },
  {
    title: "GraphQL — Countries / South America",
    href: new URL(
      "../../../docs/counties_graphql_api__geografia_global_.creq",
      import.meta.url,
    ).href,
    fileName: "counties_graphql_api__geografia_global_.creq",
  },
  {
    title: "GraphQL — Rick and Morty / characters",
    href: new URL(
      "../../../docs/new_request_rick_and_moty_api__desenhos_animados__.creq",
      import.meta.url,
    ).href,
    fileName: "new_request_rick_and_moty_api__desenhos_animados__.creq",
  },
  {
    title: "GraphQL — Pokémon / first ten Pokémon",
    href: new URL(
      "../../../docs/poke_api_grapql__pokemon_.creq",
      import.meta.url,
    ).href,
    fileName: "poke_api_grapql__pokemon_.creq",
  },
  {
    title: "WebSocket — Postman Echo (WSS)",
    href: new URL("../../../docs/postman_echo__wss_.creq", import.meta.url)
      .href,
    fileName: "postman_echo__wss_.creq",
  },
  {
    title: "GraphQL — SpaceX / Launch schema",
    href: new URL(
      "../../../docs/space_x_land__dados_especiais_.creq",
      import.meta.url,
    ).href,
    fileName: "space_x_land__dados_especiais_.creq",
  },
  {
    title: "GraphQL — SWAPI / Star Wars films",
    href: new URL(
      "../../../docs/swapi_graphql__star_wars_.creq",
      import.meta.url,
    ).href,
    fileName: "swapi_graphql__star_wars_.creq",
  },
  {
    title: "MQTT — Mosquitto public broker",
    href: new URL("../../../docs/test_mosquito_org.creq", import.meta.url).href,
    fileName: "test_mosquito_org.creq",
  },
  {
    title: "EventStream (SSE) — story events",
    href: new URL(
      "../../../docs/serverside_events_tester.creq",
      import.meta.url,
    ).href,
    fileName: "serverside_events_tester.creq",
  },
  {
    title: "Authentication testing guide",
    href: new URL("../../../docs/authentication-testing.md", import.meta.url)
      .href,
    fileName: "authentication-testing.md",
  },
  {
    title: "Cookie Manager testing guide",
    href: new URL("../../../docs/cookie-manager-tests.md", import.meta.url)
      .href,
    fileName: "cookie-manager-tests.md",
  },
  {
    title: "Response file testing guide",
    href: new URL("../../../docs/response-file-tests.md", import.meta.url).href,
    fileName: "response-file-tests.md",
  },
  {
    title: "Source tree guide",
    href: new URL("../../../docs/source-tree.md", import.meta.url).href,
    fileName: "source-tree.md",
  },
];

function downloadTitle(download: (typeof documentationDownloads)[number]) {
  return download.label ? t(download.label) : download.title;
}

function downloadFormat(download: (typeof documentationDownloads)[number]) {
  return download.fileName.split(".").pop()?.toLowerCase() || "other";
}

function downloadTheme(download: (typeof documentationDownloads)[number]) {
  const name = download.fileName.toLowerCase();
  if (name.includes("authentication")) return "Authentication";
  if (name.includes("response-file")) return "Response files";
  if (name === "source-tree.md") return "Project structure";
  if (name.includes("space-books")) return "GraphQL / users and posts";
  if (name.includes("swapi")) return "GraphQL / Star Wars";
  if (name.includes("socketio")) return "Socket.IO / realtime";
  if (
    name.includes("websocket") ||
    name.includes("web socket") ||
    name.includes("wss") ||
    name.includes("mqtt") ||
    name.includes("eventstream") ||
    name.includes("grpc") ||
    name.includes("graphql") ||
    name.includes("space_x") ||
    name.includes("rick_and") ||
    name.includes("mosquito") ||
    name.includes("serverside_events")
  ) {
    return "Realtime and RPC";
  }
  if (name.includes("script")) return "Scripts and automation";
  if (name.includes("http") || name.includes("method")) return "HTTP";
  if (name.includes("cookie")) return "Cookies";
  return "Public APIs and examples";
}

const downloadGroups = computed(() => {
  const byFormat = new Map<
    string,
    Map<string, (typeof documentationDownloads)[number][]>
  >();
  for (const download of documentationDownloads) {
    const format = downloadFormat(download);
    const theme = downloadTheme(download);
    const themes = byFormat.get(format) || new Map();
    const items = themes.get(theme) || [];
    items.push(download);
    themes.set(theme, items);
    byFormat.set(format, themes);
  }

  const formatOrder = ["cwsk", "cflow", "creq", "cenv", "md"];
  return [...byFormat.entries()]
    .sort(
      ([formatA], [formatB]) =>
        (formatOrder.indexOf(formatA) === -1
          ? 99
          : formatOrder.indexOf(formatA)) -
        (formatOrder.indexOf(formatB) === -1
          ? 99
          : formatOrder.indexOf(formatB)),
    )
    .map(([format, themes]) => ({
      format,
      themes: [...themes.entries()],
    }));
});

async function loadDocumentationFile(
  download: (typeof documentationDownloads)[number],
) {
  const response = await fetch(download.href);
  if (!response.ok) {
    throw new Error(
      `Unable to load ${download.fileName} (${response.status}).`,
    );
  }
  const contents = await response.text();
  if (downloadFormat(download) !== "md") {
    JSON.parse(contents);
  }
  return contents;
}

async function downloadDocumentationFile(
  download: (typeof documentationDownloads)[number],
) {
  const extension = download.fileName.split(".").pop() || "json";
  const description =
    extension === "cwsk"
      ? "Carteiro Workspace"
      : extension === "creq"
        ? "Carteiro Request"
        : extension === "cflow" || extension === "cflw"
          ? "Carteiro Flow"
          : extension === "md"
            ? "Markdown"
            : "Carteiro Environment";

  try {
    const filePath = await save({
      defaultPath: download.fileName,
      filters: [{ name: description, extensions: [extension] }],
    });
    if (!filePath) return;
    await writeTextFile(filePath, await loadDocumentationFile(download));
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return;
    console.error("Unable to download documentation file.", error);
    window.alert(t("docs.downloadError"));
  }
}

async function openDocumentationFile(
  download: (typeof documentationDownloads)[number],
) {
  try {
    const contents = await loadDocumentationFile(download);
    const dependencyWorkspace = ["cflow", "cflw"].includes(
      downloadFormat(download),
    )
      ? documentationDownloads.find(
          (item) => item.fileName === "flow-runner-protocol-tests.cwsk",
        )
      : undefined;
    emit("open-documentation-file", {
      fileName: download.fileName,
      contents,
      dependencyWorkspaceContents: dependencyWorkspace
        ? await loadDocumentationFile(dependencyWorkspace)
        : undefined,
    });
  } catch (error) {
    console.error("Unable to open documentation file.", error);
    window.alert(t("docs.downloadError"));
  }
}

const localizedDocumentationPages = computed(() =>
  documentationPages.map((sourcePage) => {
    const translation =
      documentationPageTranslations[sourcePage.id]?.[locale.value] ||
      additionalDocumentationTranslations[locale.value]?.[sourcePage.id] ||
      localizedAdditionalPages[locale.value]?.[sourcePage.id];
    return translation ? { ...sourcePage, ...translation } : sourcePage;
  }),
);

function searchableText(
  page: (typeof localizedDocumentationPages.value)[number],
) {
  return [
    page.title,
    page.category,
    page.summary,
    ...page.keywords,
    ...page.sections.flatMap((section) => [
      section.title,
      ...(section.paragraphs || []),
      ...(section.bullets || []),
      ...(section.steps || []),
      ...(section.code || []).flatMap((snippet) => [
        snippet.language,
        snippet.content,
      ]),
      ...(section.images || []).flatMap((image) => [
        image.alt,
        image.caption || "",
      ]),
      section.callout?.title || "",
      section.callout?.content || "",
      ...(page.id === "downloadables"
        ? [
            t("docs.testsDownloadsTitle"),
            t("docs.testsDownloadsDescription"),
            ...documentationDownloads.flatMap((download) => [
              downloadTitle(download),
              download.fileName,
            ]),
          ]
        : []),
    ]),
  ]
    .join(" ")
    .toLocaleLowerCase();
}

const visiblePages = computed(() => {
  const query = searchQuery.value.trim().toLocaleLowerCase();
  if (!query) return localizedDocumentationPages.value;
  return localizedDocumentationPages.value.filter((page) =>
    searchableText(page).includes(query),
  );
});

const groupedPages = computed(() => {
  const groups = new Map<string, typeof localizedDocumentationPages.value>();
  for (const page of visiblePages.value) {
    const group = groups.get(page.category) || [];
    group.push(page);
    groups.set(page.category, group);
  }
  return [...groups.entries()];
});

const activePage = computed(
  () =>
    localizedDocumentationPages.value.find(
      (page) => page.id === activePageId.value,
    ) || localizedDocumentationPages.value[0],
);

const activeArtwork = computed(() => {
  if (!activePage.value?.artwork) return null;
  const artworkTextByPage: Record<string, { alt: string; caption: string }> = {
    overview: {
      alt: t("docs.artwork.requestAlt"),
      caption: t("docs.artwork.requestCaption"),
    },
    responses: {
      alt: t("docs.artwork.responseAlt"),
      caption: t("docs.artwork.responseCaption"),
    },
  };
  const artworkText = artworkTextByPage[activePage.value.id] ?? {
    alt: activePage.value.artwork.alt,
    caption: activePage.value.artwork.caption,
  };
  return { ...activePage.value.artwork, ...artworkText };
});

watch(searchQuery, () => {
  if (
    visiblePages.value.length &&
    !visiblePages.value.some((page) => page.id === activePageId.value)
  ) {
    activePageId.value = visiblePages.value[0].id;
  }
});

watch(
  () => props.initialPageId,
  (pageId) => {
    if (localizedDocumentationPages.value.some((page) => page.id === pageId)) {
      selectPage(pageId);
    }
  },
  { immediate: true },
);

watch(locale, () => {
  searchQuery.value = "";
  if (
    !localizedDocumentationPages.value.some(
      (page) => page.id === activePageId.value,
    )
  ) {
    activePageId.value = localizedDocumentationPages.value[0]?.id || "overview";
  }
});

function sectionId(title: string) {
  return `doc-${title
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")}`;
}

function selectPage(id: string) {
  activePageId.value = id;
  document.querySelector(".docs-article-scroll")?.scrollTo({ top: 0 });
}

watch(activePageId, (pageId) => emit("update:page-id", pageId));

function navigatePage(direction: -1 | 1) {
  const index = visiblePages.value.findIndex(
    (page) => page.id === activePageId.value,
  );
  const nextPage = visiblePages.value[index + direction];
  if (nextPage) selectPage(nextPage.id);
}

function pageHasSectionContent(section: DocumentationSection) {
  return Boolean(
    section.paragraphs?.length ||
    section.bullets?.length ||
    section.steps?.length ||
    section.code?.length ||
    section.images?.length ||
    section.callout,
  );
}
</script>

<template>
  <section class="documentation-view" :aria-label="t('docs.aria')">
    <header class="docs-toolbar">
      <div class="docs-brand">
        <img class="docs-brand-mark" :src="carteiroLogo" alt="Carteiro" />
        <div>
          <span class="docs-eyebrow">{{ t("docs.eyebrow") }}</span>
          <strong>{{ t("docs.title") }}</strong>
        </div>
      </div>

      <label class="docs-search">
        <PhMagnifyingGlass :size="16" aria-hidden="true" />
        <input
          v-model="searchQuery"
          type="search"
          :placeholder="t('docs.searchPlaceholder')"
          :aria-label="t('docs.searchAria')"
        />
        <span class="docs-search-count">
          {{ visiblePages.length }} / {{ localizedDocumentationPages.length }}
        </span>
      </label>
    </header>

    <div class="docs-layout">
      <aside class="docs-sidebar">
        <div class="docs-sidebar-label">{{ t("docs.contents") }}</div>
        <nav v-if="visiblePages.length" :aria-label="t('docs.topicsAria')">
          <section
            v-for="[category, pages] in groupedPages"
            :key="category"
            class="docs-nav-group"
          >
            <h2>{{ category }}</h2>
            <button
              v-for="page in pages"
              :key="page.id"
              type="button"
              :class="{ active: page.id === activePageId }"
              :aria-current="page.id === activePageId ? 'page' : undefined"
              @click="selectPage(page.id)"
            >
              <span class="docs-nav-dot" aria-hidden="true"></span>
              <span>{{ page.title }}</span>
            </button>
          </section>
        </nav>
        <div v-else class="docs-no-results">
          <PhMagnifyingGlass :size="24" aria-hidden="true" />
          <p>{{ t("docs.noResults") }}</p>
        </div>
        <div class="docs-sidebar-footer">
          {{ t("docs.topicCount", { count: visiblePages.length }) }}
        </div>
      </aside>

      <main class="docs-article-scroll">
        <article
          v-if="
            activePage && visiblePages.some((page) => page.id === activePage.id)
          "
          class="docs-article"
          aria-labelledby="docs-page-title"
        >
          <header class="docs-page-heading">
            <span class="docs-category-pill">{{ activePage.category }}</span>
            <h1 id="docs-page-title">{{ activePage.title }}</h1>
            <p>{{ activePage.summary }}</p>
          </header>

          <figure v-if="activeArtwork" class="docs-figure">
            <img :src="activeArtwork.src" :alt="activeArtwork.alt" />
            <figcaption>{{ activeArtwork.caption }}</figcaption>
          </figure>

          <section
            v-for="section in activePage.sections"
            :id="sectionId(section.title)"
            :key="section.title"
            class="docs-section"
          >
            <h2>{{ section.title }}</h2>
            <p v-for="paragraph in section.paragraphs" :key="paragraph">
              {{ paragraph }}
            </p>
            <ul v-if="section.bullets?.length">
              <li v-for="bullet in section.bullets" :key="bullet">
                {{ bullet }}
              </li>
            </ul>
            <ol v-if="section.steps?.length">
              <li v-for="step in section.steps" :key="step">{{ step }}</li>
            </ol>
            <pre
              v-for="snippet in section.code"
              :key="snippet.content"
              class="docs-code"
            ><span>{{ snippet.language }}</span><code>{{ snippet.content }}</code></pre>
            <aside
              v-if="section.callout"
              class="docs-callout"
              :class="`docs-callout--${section.callout.kind}`"
            >
              <strong>{{ section.callout.title }}</strong>
              <p>{{ section.callout.content }}</p>
            </aside>
            <div v-if="section.images?.length" class="docs-section-figures">
              <figure
                v-for="image in section.images"
                :key="image.src"
                class="docs-figure"
              >
                <img :src="image.src" :alt="image.alt" loading="lazy" />
                <figcaption v-if="image.caption">
                  {{ image.caption }}
                </figcaption>
              </figure>
            </div>
            <hr v-if="pageHasSectionContent(section)" />
          </section>

          <section
            v-if="activePage.id === 'downloadables'"
            class="docs-section docs-downloadables"
          >
            <div
              v-for="formatGroup in downloadGroups"
              :key="formatGroup.format"
              class="docs-download-format"
            >
              <h3>Formato .{{ formatGroup.format }}</h3>
              <div
                v-for="[theme, downloads] in formatGroup.themes"
                :key="theme"
                class="docs-download-theme"
              >
                <h4>{{ theme }}</h4>
                <div class="docs-download-grid">
                  <article
                    v-for="download in downloads"
                    :key="download.fileName"
                    class="docs-download-card"
                    role="group"
                    :aria-label="download.fileName"
                    :data-download-file="download.fileName"
                  >
                    <div class="docs-download-card__content">
                      <strong>{{ downloadTitle(download) }}</strong>
                      <code>docs/{{ download.fileName }}</code>
                    </div>
                    <div class="docs-download-card__actions">
                      <button
                        type="button"
                        @click="downloadDocumentationFile(download)"
                      >
                        <PhDownloadSimple :size="16" aria-hidden="true" />
                        Download
                      </button>
                      <button
                        v-if="downloadFormat(download) !== 'md'"
                        type="button"
                        class="docs-open-copy-button"
                        @click="openDocumentationFile(download)"
                      >
                        <PhFolderOpen :size="16" aria-hidden="true" />
                        Open copy
                      </button>
                    </div>
                  </article>
                </div>
              </div>
            </div>
          </section>

          <footer class="docs-page-navigation">
            <button
              type="button"
              :disabled="
                visiblePages.findIndex((page) => page.id === activePage.id) <= 0
              "
              @click="navigatePage(-1)"
            >
              <span
                ><PhArrowLeft :size="14" aria-hidden="true" />
                {{ t("docs.previous") }}</span
              >
              <strong>{{
                visiblePages[
                  visiblePages.findIndex((page) => page.id === activePage.id) -
                    1
                ]?.title || ""
              }}</strong>
            </button>
            <button
              type="button"
              :disabled="
                visiblePages.findIndex((page) => page.id === activePage.id) >=
                visiblePages.length - 1
              "
              @click="navigatePage(1)"
            >
              <span
                >{{ t("docs.next") }}
                <PhArrowRight :size="14" aria-hidden="true"
              /></span>
              <strong>{{
                visiblePages[
                  visiblePages.findIndex((page) => page.id === activePage.id) +
                    1
                ]?.title || ""
              }}</strong>
            </button>
          </footer>
        </article>
        <div v-else class="docs-empty-main">
          <PhMagnifyingGlass :size="24" aria-hidden="true" />
          <h1>{{ t("docs.noResults") }}</h1>
          <p>{{ t("docs.clearSearch") }}</p>
        </div>
      </main>
    </div>
  </section>
</template>

<style scoped src="../../styles/layout/documentation-view.css"></style>
