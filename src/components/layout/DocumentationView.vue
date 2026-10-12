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
import { PhArrowLeft, PhArrowRight, PhMagnifyingGlass } from "@phosphor-icons/vue";

const emit = defineEmits<{ (event: "close"): void }>();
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
    label: "docs.downloads.environment",
    href: new URL(
      "../../../docs/samples-public-apis.cenv",
      import.meta.url,
    ).href,
    fileName: "samples-public-apis.cenv",
  },
];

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
      ...(page.id === "workspaces"
        ? [
            t("docs.testsDownloadsTitle"),
            t("docs.testsDownloadsDescription"),
            ...documentationDownloads.map((download) => t(download.label)),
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
            v-if="activePage.id === 'workspaces'"
            class="docs-section docs-test-downloads"
          >
            <h2>{{ t("docs.testsDownloadsTitle") }}</h2>
            <p>{{ t("docs.testsDownloadsDescription") }}</p>
            <ul>
              <li
                v-for="download in documentationDownloads"
                :key="download.fileName"
              >
                <button
                  type="button"
                  class="docs-download-link"
                  @click="downloadDocumentationFile(download)"
                >
                  {{ t(download.label) }}
                </button>
                <code>docs/{{ download.fileName }}</code>
              </li>
            </ul>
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

.docs-test-downloads ul {
  display: grid;
  gap: 8px;
  padding-left: 20px;
}

.docs-test-downloads .docs-download-link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--accent-color, #67bbce);
  cursor: pointer;
  font: inherit;
  text-decoration: none;
}

.docs-test-downloads .docs-download-link:hover {
  text-decoration: underline;
}

.docs-test-downloads code {
  margin-left: 8px;
  color: var(--text-muted);
  font-size: 11px;
}
</style>
