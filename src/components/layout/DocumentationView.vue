<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "../../i18n";
import { isTauri } from "@tauri-apps/api/core";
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
  (event: "close"): void;
  (
    event: "open-documentation-file",
    payload: { fileName: string; contents: string },
  ): void;
}>();
const { t, locale } = useI18n();
const searchQuery = ref("");
const activePageId = ref(documentationPages[0]?.id || "");
const documentationDownloads = [
  {
    label: "docs.testsDownloads.httpMethods",
    href: new URL("../../../docs/http-methods-test-workspace.cwsk", import.meta.url)
      .href,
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
    label: "docs.testsDownloads.flowHttpCustomMethods",
    href: new URL(
      "../../../docs/flow-http-custom-methods.cflow",
      import.meta.url,
    ).href,
    fileName: "flow-http-custom-methods.cflow",
  },
  {
    label: "docs.testsDownloads.flowRealtimeRpc",
    href: new URL(
      "../../../docs/flow-realtime-rpc.cflow",
      import.meta.url,
    ).href,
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
    href: new URL(
      "../../../docs/samples-httpbin-get.creq",
      import.meta.url,
    ).href,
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
    href: new URL(
      "../../../docs/samples-agify-name-age.creq",
      import.meta.url,
    ).href,
    fileName: "samples-agify-name-age.creq",
  },
  {
    label: "docs.downloads.pokeApi",
    href: new URL(
      "../../../docs/samples-pokeapi-pokemon.creq",
      import.meta.url,
    ).href,
    fileName: "samples-pokeapi-pokemon.creq",
  },
  {
    label: "docs.downloads.catFact",
    href: new URL(
      "../../../docs/samples-catfact-random.creq",
      import.meta.url,
    ).href,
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
    href: new URL(
      "../../../docs/samples-websocket-echo.creq",
      import.meta.url,
    ).href,
    fileName: "samples-websocket-echo.creq",
  },
  {
    title: "Socket.IO — public chat",
    href: new URL(
      "../../../docs/samples-socketio-chat.creq",
      import.meta.url,
    ).href,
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
    href: new URL(
      "../../../docs/samples-mqtt-emqx.creq",
      import.meta.url,
    ).href,
    fileName: "samples-mqtt-emqx.creq",
  },
  {
    title: "EventStream (SSE) — public event stream",
    href: new URL(
      "../../../docs/samples-eventstream-sse.creq",
      import.meta.url,
    ).href,
    fileName: "samples-eventstream-sse.creq",
  },
  {
    label: "docs.downloads.environment",
    href: new URL(
      "../../../docs/samples-public-apis.cenv",
      import.meta.url,
    ).href,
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
    title: "WebSocket — Postman Echo (HTTPS URL)",
    href: new URL(
      "../../../docs/Web Socket Echo Postman.creq",
      import.meta.url,
    ).href,
    fileName: "Web Socket Echo Postman.creq",
  },
  {
    title: "Countries — rascunho sem URL",
    href: new URL(
      "../../../docs/counties_graphql_api__geografia_global_.creq",
      import.meta.url,
    ).href,
    fileName: "counties_graphql_api__geografia_global_.creq",
  },
  {
    title: "Rick and Morty — rascunho sem URL",
    href: new URL(
      "../../../docs/new_request_rick_and_moty_api__desenhos_animados__.creq",
      import.meta.url,
    ).href,
    fileName: "new_request_rick_and_moty_api__desenhos_animados__.creq",
  },
  {
    title: "Pokémon — rascunho sem URL",
    href: new URL(
      "../../../docs/poke_api_grapql__pokemon_.creq",
      import.meta.url,
    ).href,
    fileName: "poke_api_grapql__pokemon_.creq",
  },
  {
    title: "WebSocket — Postman Echo (WSS)",
    href: new URL(
      "../../../docs/postman_echo__wss_.creq",
      import.meta.url,
    ).href,
    fileName: "postman_echo__wss_.creq",
  },
  {
    title: "SpaceX — rascunho sem URL",
    href: new URL(
      "../../../docs/space_x_land__dados_especiais_.creq",
      import.meta.url,
    ).href,
    fileName: "space_x_land__dados_especiais_.creq",
  },
  {
    title: "GraphQL — SWAPI / Star Wars (configure the query)",
    href: new URL(
      "../../../docs/swapi_graphql__star_wars_.creq",
      import.meta.url,
    ).href,
    fileName: "swapi_graphql__star_wars_.creq",
  },
  {
    title: "Authentication testing guide",
    href: new URL(
      "../../../docs/authentication-testing.md",
      import.meta.url,
    ).href,
    fileName: "authentication-testing.md",
  },
  {
    title: "Cookie Manager testing guide",
    href: new URL(
      "../../../docs/cookie-manager-tests.md",
      import.meta.url,
    ).href,
    fileName: "cookie-manager-tests.md",
  },
  {
    title: "Response file testing guide",
    href: new URL(
      "../../../docs/response-file-tests.md",
      import.meta.url,
    ).href,
    fileName: "response-file-tests.md",
  },
  {
    title: "Source tree guide",
    href: new URL("../../../docs/source-tree.md", import.meta.url).href,
    fileName: "source-tree.md",
  },
];

function downloadTitle(
  download: (typeof documentationDownloads)[number],
) {
  return "label" in download ? t(download.label) : download.title;
}

function downloadFormat(download: (typeof documentationDownloads)[number]) {
  return download.fileName.split(".").pop()?.toLowerCase() || "other";
}

function downloadTheme(download: (typeof documentationDownloads)[number]) {
  const name = download.fileName.toLowerCase();
  if (
    [
      "counties_graphql_api__geografia_global_.creq",
      "new_request_rick_and_moty_api__desenhos_animados__.creq",
      "poke_api_grapql__pokemon_.creq",
      "space_x_land__dados_especiais_.creq",
    ].includes(download.fileName)
  ) return "Drafts / configure before sending";
  if (name.includes("authentication")) return "Authentication";
  if (name.includes("response-file")) return "Response files";
  if (name === "source-tree.md") return "Project structure";
  if (name.includes("space:books")) return "GraphQL / users and posts";
  if (name.includes("swapi")) return "GraphQL / Star Wars";
  if (name.includes("socketio")) return "Socket.IO / realtime";
  if (
    name.includes("websocket") ||
    name.includes("web socket") ||
    name.includes("wss") ||
    name.includes("mqtt") ||
    name.includes("eventstream") ||
    name.includes("grpc") ||
    name.includes("graphql")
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
        (formatOrder.indexOf(formatA) === -1 ? 99 : formatOrder.indexOf(formatA)) -
        (formatOrder.indexOf(formatB) === -1 ? 99 : formatOrder.indexOf(formatB)),
    )
    .map(([format, themes]) => ({
      format,
      themes: [...themes.entries()],
    }));
});

type BrowserSaveFileHandle = {
  createWritable(): Promise<{
    write(data: string): Promise<void>;
    close(): Promise<void>;
  }>;
};

type WindowWithSavePicker = Window & {
  showSaveFilePicker?: (options: {
    suggestedName: string;
    types: {
      description: string;
      accept: Record<string, string[]>;
    }[];
  }) => Promise<BrowserSaveFileHandle>;
};

async function downloadDocumentationFile(
  download: (typeof documentationDownloads)[number],
) {
  const extension = download.fileName.split(".").pop() || "json";
  const description =
    extension === "cwsk"
      ? "Carteiro Workspace"
      : extension === "creq"
        ? "Carteiro Request"
        : "Carteiro Environment";

  try {
    if (isTauri()) {
      const { save } = await import("@tauri-apps/plugin-dialog");
      const filePath = await save({
        defaultPath: download.fileName,
        filters: [{ name: description, extensions: [extension] }],
      });
      if (!filePath) return;

      const response = await fetch(download.href);
      if (!response.ok) {
        throw new Error(
          `Unable to load documentation file (${response.status}).`,
        );
      }
      const contents = await response.text();
      const { writeTextFile } = await import("@tauri-apps/plugin-fs");
      await writeTextFile(filePath, contents);
      return;
    }

    const browserWindow = window as WindowWithSavePicker;
    if (browserWindow.showSaveFilePicker) {
      const fileHandle = await browserWindow.showSaveFilePicker({
        suggestedName: download.fileName,
        types: [
          {
            description,
            accept: { "application/json": [`.${extension}`] },
          },
        ],
      });
      const response = await fetch(download.href);
      if (!response.ok) {
        throw new Error(
          `Unable to load documentation file (${response.status}).`,
        );
      }
      const writable = await fileHandle.createWritable();
      await writable.write(await response.text());
      await writable.close();
      return;
    }

    throw new Error("A save dialog is not available in this browser.");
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
    const response = await fetch(download.href);
    if (!response.ok) {
      throw new Error(
        `Unable to load documentation file (${response.status}).`,
      );
    }
    emit("open-documentation-file", {
      fileName: download.fileName,
      contents: await response.text(),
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
  const artworkText =
    activePage.value.id === "overview"
      ? {
          alt: t("docs.artwork.requestAlt"),
          caption: t("docs.artwork.requestCaption"),
        }
      : activePage.value.id === "responses"
        ? {
            alt: t("docs.artwork.responseAlt"),
            caption: t("docs.artwork.responseCaption"),
          }
        : {
            alt: t("docs.artwork.cookieAlt"),
            caption: t("docs.artwork.cookieCaption"),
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

      <button class="docs-back-button" type="button" @click="emit('close')">
        <PhArrowLeft :size="16" aria-hidden="true" />
        {{ t("docs.back") }}
      </button>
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
        >
          <header class="docs-page-heading">
            <span class="docs-category-pill">{{ activePage.category }}</span>
            <h1>{{ activePage.title }}</h1>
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
              <span><PhArrowLeft :size="14" aria-hidden="true" /> {{ t("docs.previous") }}</span>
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
              <span>{{ t("docs.next") }} <PhArrowRight :size="14" aria-hidden="true" /></span>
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

<style scoped>
@import "../../styles/documentation.css";

.docs-download-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 12px;
}

.docs-download-format {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 18px;
}

.docs-download-format > h3 {
  margin: 0;
  color: var(--text-main);
  font-size: 15px;
}

.docs-download-theme {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.docs-download-theme > h4 {
  margin: 0;
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 600;
}

.docs-download-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 14px;
  min-width: 0;
  padding: 14px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background: var(--bg-input);
}

.docs-download-card__content {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.docs-download-card__content strong {
  color: var(--text-main);
  font-size: 13px;
}

.docs-download-card__content code {
  overflow: hidden;
  color: var(--text-muted);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.docs-download-card__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.docs-download-card__actions button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 32px;
  padding: 6px 10px;
  border: 1px solid var(--accent-color);
  border-radius: 5px;
  background: var(--accent-color);
  color: var(--text-on-accent);
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
}

.docs-download-card__actions .docs-open-copy-button {
  border-color: var(--border-color);
  background: var(--bg-card);
  color: var(--text-main);
}

.docs-download-card__actions button:hover {
  filter: brightness(1.08);
}

@media (max-width: 640px) {
  .docs-download-grid {
    grid-template-columns: 1fr;
  }
}
</style>
