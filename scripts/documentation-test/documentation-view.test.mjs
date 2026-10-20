import assert from "node:assert/strict";
import { test } from "node:test";
import { createWeb } from "../about-test/about.test.mjs";
import { waitFor } from "../about-test/shared.mjs";

test("documentation components preserve all page sections, locales and navigation", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    const pages = await page.evaluate(async () => {
      const { createApp, reactive, h } = await import("/node_modules/.vite/deps/vue.js");
      const { default: View } = await import("/src/components/documentation/DocumentationView.vue");
      const { documentationPages } = await import("/src/docs/content/index.ts");
      const { documentationPageTranslations } = await import("/src/docs/content/translations.ts");
      const { additionalDocumentationTranslations } = await import("/src/docs/content/translations-extra.ts");
      const { localizedAdditionalPages } = await import("/src/docs/content/translations-extra-locales.ts");
      const { useI18n } = await import("/src/i18n/index.ts");
      await useI18n().setLocale("en");
      const state = reactive({ initialPageId: "overview" });
      const events = [];
      const host = document.createElement("div");
      host.id = "documentation-view-test";
      host.style.cssText = "position:fixed;inset:60px 0 40px;display:flex;z-index:2000000";
      document.body.append(host);
      const app = createApp({
        render: () => h(View, { ...state, "onUpdate:pageId": id => events.push(id) }),
      });
      app.mount(host);
      window.documentationTest = { state, events, app };
      return documentationPages.map(source => ({
        ...source,
        ...(documentationPageTranslations[source.id]?.en
          || additionalDocumentationTranslations.en?.[source.id]
          || localizedAdditionalPages.en?.[source.id]),
      }));
    });
    const view = page.locator("#documentation-view-test");
    const heading = view.locator(".docs-page-heading h1");
    const article = view.locator(".docs-article");
    const search = view.locator('.docs-search input');
    const navigation = view.locator(".docs-page-navigation button");
    await heading.waitFor();
    assert.equal(await navigation.first().isDisabled(), true);
    await navigation.last().click();
    await waitFor(async () => await heading.innerText() === pages[1].title, "next page");
    assert.equal(await page.evaluate(() => window.documentationTest.events.at(-1)), pages[1].id);
    await navigation.first().click();
    await waitFor(async () => await heading.innerText() === pages[0].title, "previous page");
    for (const source of pages) {
      await page.evaluate(id => { window.documentationTest.state.initialPageId = id; }, source.id);
      await waitFor(async () => await heading.innerText() === source.title, `${source.id} heading`);
      const sections = article.locator(":scope > .docs-section:not(.docs-downloadables)");
      assert.equal(await sections.count(), source.sections.length, source.id);
      for (let index = 0; index < source.sections.length; index++) {
        const expected = source.sections[index];
        const section = sections.nth(index);
        assert.equal(await section.locator(":scope > h2").innerText(), expected.title);
        assert.deepEqual(await section.locator(":scope > p").allTextContents(), expected.paragraphs || []);
        assert.deepEqual(await section.locator(":scope > ul > li").allTextContents(), expected.bullets || []);
        assert.deepEqual(await section.locator(":scope > ol > li").allTextContents(), expected.steps || []);
        assert.deepEqual(await section.locator(".docs-code code").allTextContents(), (expected.code || []).map(code => code.content));
        assert.equal(await section.locator(".docs-callout").count(), expected.callout ? 1 : 0);
        if (expected.callout) {
          assert.equal(await section.locator(".docs-callout strong").innerText(), expected.callout.title);
          assert.equal(await section.locator(".docs-callout p").innerText(), expected.callout.content);
        }
        assert.deepEqual(
          await section.locator(".docs-section-figures img").evaluateAll(images => images.map(image => image.alt)),
          (expected.images || []).map(image => image.alt),
        );
        assert.ok((await section.getAttribute("id")).startsWith("doc-"));
        assert.equal(await section.evaluate(el => getComputedStyle(el).marginTop), "30px");
      }
      if (source.id === "downloadables") {
        assert.equal(await view.locator(".docs-download-card").count(), 64);
        assert.equal(await view.getByText("Environment menus — automated testing guide", { exact: true }).count(), 1);
        assert.equal(await view.getByText("Workspace menus — automated testing guide", { exact: true }).count(), 1);
        assert.equal(await view.locator(".docs-open-copy-button").count(), 47);
      }
    }
    assert.equal(await navigation.last().isDisabled(), true);
    for (const locale of ["pt-BR", "es", "fr", "zh-CN", "ja", "en"]) {
      await search.fill("carteiro-impossible-term-9797");
      await view.locator(".docs-empty-main").waitFor();
      const expected = await page.evaluate(async locale => {
        const { useI18n } = await import("/src/i18n/index.ts");
        const { documentationPages } = await import("/src/docs/content/index.ts");
        const { documentationPageTranslations } = await import("/src/docs/content/translations.ts");
        const { additionalDocumentationTranslations } = await import("/src/docs/content/translations-extra.ts");
        const { localizedAdditionalPages } = await import("/src/docs/content/translations-extra-locales.ts");
        await useI18n().setLocale(locale);
        window.documentationTest.state.initialPageId = "overview";
        const source = documentationPages[0];
        return (documentationPageTranslations[source.id]?.[locale]
          || additionalDocumentationTranslations[locale]?.[source.id]
          || localizedAdditionalPages[locale]?.[source.id]
          || source).title;
      }, locale);
      await waitFor(async () => await heading.innerText() === expected, `${locale} localization`);
      assert.equal(await search.inputValue(), "");
      assert.equal(await view.locator(".docs-sidebar nav button").count(), pages.length);
    }
    await search.fill("samples-graphql-countries.creq");
    await waitFor(async () => await view.locator(".docs-sidebar nav button").count() === 1, "catalog filename search");
    await view.locator(".docs-downloadables").waitFor();
    assert.equal(await navigation.first().isDisabled(), true);
    assert.equal(await navigation.last().isDisabled(), true);
    await search.fill("");
    for (const width of [1280, 800, 600]) {
      await page.setViewportSize({ width, height: 850 });
      const toolbar = view.locator(".docs-toolbar");
      assert.equal(await toolbar.evaluate(el => getComputedStyle(el).display), "grid");
      assert.ok((await toolbar.boundingBox()).width <= width);
    }
    await page.evaluate(() => window.documentationTest.app.unmount());
    assert.deepEqual(errors, []);
  } finally {
    await runtime.dispose();
  }
});
