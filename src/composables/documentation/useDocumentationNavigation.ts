import { computed, ref, watch } from "vue";
import { useI18n } from "../../i18n";
import { documentationPages } from "../../docs/content";
import { documentationPageTranslations } from "../../docs/content/translations";
import { additionalDocumentationTranslations } from "../../docs/content/translations-extra";
import { localizedAdditionalPages } from "../../docs/content/translations-extra-locales";
import { documentationDownloads } from "../../docs/downloads";
import type { DocumentationViewProps } from "../../types/documentation/view";

export function useDocumentationNavigation(
  props: DocumentationViewProps,
  updatePage: (pageId: string) => void,
) {
  const { t, locale } = useI18n();
  const searchQuery = ref("");
  const activePageId = ref(props.initialPageId || documentationPages[0]?.id || "");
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
              download.label ? t(download.label) : download.title,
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
      if (
        pageId &&
        localizedDocumentationPages.value.some((page) => page.id === pageId)
      ) {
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

  function selectPage(id: string) {
    activePageId.value = id;
    document.querySelector(".docs-article-scroll")?.scrollTo({ top: 0 });
  }

  watch(activePageId, (pageId) => updatePage(pageId));

  function navigatePage(direction: -1 | 1) {
    const index = visiblePages.value.findIndex(
      (page) => page.id === activePageId.value,
    );
    const nextPage = visiblePages.value[index + direction];
    if (nextPage) selectPage(nextPage.id);
  }
  return {
    searchQuery,
    activePageId,
    localizedDocumentationPages,
    visiblePages,
    groupedPages,
    activePage,
    selectPage,
    navigatePage,
  };
}
