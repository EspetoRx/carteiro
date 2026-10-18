import { waitFor } from "../about-test/shared.mjs";
import { clickWebDriverElement, clickWebDriverSelector } from "../about-test/webdriver-interactions.mjs";

export const docsSelectors = {
  tabs: ".tab-item",
  docTabs: '.tab-item[aria-label^="DOC "]',
  menu: '.app-header button[aria-label="Carteiro application menu"]',
  documentation: '.app-header .app-brand-menu button[data-menu-action="open-documentation"]',
  release: '.app-header .app-brand-menu button[data-menu-action="release-notes"]',
  article: ".docs-article",
  title: ".docs-page-heading h1",
  body: ".docs-article .docs-section",
  topics: ".docs-sidebar nav button",
};

// Read rendered DOM only; never call application actions or change its state.
function readDOM(s) {
  return {
    tabs: document.querySelectorAll(s.tabs).length,
    docs: document.querySelectorAll(s.docTabs).length,
    title: document.querySelector(s.title)?.textContent.trim() ?? "",
    body: [...document.querySelectorAll(s.body)].map(el => el.textContent.trim()).join("\n"),
  };
}

export function createDOMAdapter(runtime) {
  const page = runtime.page;
  const command = runtime.command;
  const elementKey = "element-6066-11e4-a52e-4f735466cecf";
  async function elements(selector) {
    return command("POST", "/elements", { using: "css selector", value: selector });
  }
  async function click(selector) {
    if (page) await page.locator(selector).click();
    else await clickWebDriverSelector(command, selector);
  }
  async function execute(fn, arg) {
    if (page) return page.evaluate(fn, arg);
    return command("POST", "/execute/sync", { script: `return (${fn.toString()})(...arguments);`, args: [arg] });
  }
  async function key(fkey) {
    if (page) await page.keyboard.press(`${process.platform === "darwin" ? "Meta" : "Control"}+Shift+${fkey}`);
    else {
      const value = fkey === "F1" ? "\uE031" : "\uE034";
      await command("POST", "/actions", {
        actions: [{ type: "key", id: "keyboard", actions: [
          { type: "keyDown", value: "\uE009" }, { type: "keyDown", value: "\uE008" },
          { type: "keyDown", value }, { type: "keyUp", value },
          { type: "keyUp", value: "\uE008" }, { type: "keyUp", value: "\uE009" },
        ] }],
      });
      await command("DELETE", "/actions");
    }
  }
  const snapshot = () => page
    ? page.evaluate(readDOM, docsSelectors)
    : execute(readDOM, docsSelectors);
  const windowsDesktop = !page && process.platform === "win32";
  return {
    documentationMethods: windowsDesktop ? ["header"] : ["header", "shortcut"],
    releaseMethods: windowsDesktop ? ["header"] : ["header", "shortcut"],
    unsupportedMethods: windowsDesktop
      ? ["Windows WebDriver cannot trigger the native F1/F4 menu accelerators; shortcut routes are skipped."]
      : [],
    snapshot,
    async search(value) {
      const selector = '.docs-search input';
      if (page) await page.locator(selector).fill(value);
      else {
        const [field] = await elements(selector);
        if (!field) throw new Error("Documentation search field not found.");
        await clickWebDriverSelector(command, selector);
        const [activeField] = await elements(selector);
        const id = activeField[elementKey];
        await command("POST", "/actions", {
          actions: [{ type: "key", id: "search", actions: [
            { type: "keyDown", value: "\uE009" }, { type: "keyDown", value: "a" },
            { type: "keyUp", value: "a" }, { type: "keyUp", value: "\uE009" },
            { type: "keyDown", value: "\uE003" }, { type: "keyUp", value: "\uE003" },
          ] }],
        });
        await command("DELETE", "/actions");
        if (value) await command("POST", `/element/${id}/value`, { text: value });
      }
      await waitFor(async () => (await this.searchSnapshot()).query === value, "documentation search input");
    },
    async searchSnapshot() {
      return execute(s => {
        const [visible, total] = document.querySelector(".docs-search-count").textContent.trim().split("/").map(Number);
        return {
          query: document.querySelector(".docs-search input").value,
          visible, total,
          topics: [...document.querySelectorAll(s.topics)].map(el => el.textContent.trim()),
          title: document.querySelector(s.title)?.textContent.trim() ?? "",
          empty: !!document.querySelector(".docs-empty-main") && !!document.querySelector(".docs-no-results"),
        };
      }, docsSelectors);
    },
    async removeDocumentationTab() {
      const state = await snapshot();
      for (let i = 0; i < state.docs; i++) {
        await click(`${docsSelectors.docTabs} .tab-close-btn`);
      }
      await waitFor(async () => (await snapshot()).docs === 0, "existing documentation tabs to close");
    },
    async open(method) {
      if (method === "shortcut") return key("F1");
      await click(docsSelectors.menu);
      await click(docsSelectors.documentation);
    },
    async openRelease(method) {
      if (method === "shortcut") return key("F4");
      await click(docsSelectors.menu);
      await click(docsSelectors.release);
    },
    async waitForArticle() {
      await waitFor(async () => {
        const state = await snapshot();
        return state.title && state.body && state.docs === 1;
      }, "documentation article");
    },
    async waitForRelease() {
      await waitFor(async () => {
        if (page) return page.locator(`${docsSelectors.topics}[aria-current="page"]`).evaluate(el =>
          el.textContent.trim(),
        ).then(title => /release|versão|version|版本|リリース/i.test(title));
        return execute(s => [...document.querySelectorAll(s.topics)].some(el =>
          el.getAttribute("aria-current") === "page" && /release|versão|version|版本|リリース/i.test(el.textContent),
        ), docsSelectors);
      }, "Release Notes topic");
    },
    async topics() {
      if (page) return page.locator(docsSelectors.topics).allTextContents().then(values => values.map(v => v.trim()));
      return execute(s => [...document.querySelectorAll(s.topics)].map(el => el.textContent.trim()), docsSelectors);
    },
    async clickTopic(title) {
      if (page) return page.locator(docsSelectors.topics).filter({ hasText: title }).getByText(title, { exact: true }).click();
      const found = await elements(docsSelectors.topics);
      for (const el of found) {
        const id = el[elementKey];
        if ((await command("GET", `/element/${id}/text`)).trim() === title) {
          await execute(({ title: topicTitle, selector }) => {
            const topic = [...document.querySelectorAll(selector)]
              .find(element => element.textContent.trim() === topicTitle);
            if (!topic) throw new Error(`Documentation topic not found: ${topicTitle}`);
            topic.scrollIntoView({ block: "center" });
          }, { title, selector: docsSelectors.topics });
          const refreshed = [];
          for (const candidate of await elements(docsSelectors.topics)) {
            if ((await command("GET", `/element/${candidate[elementKey]}/text`)).trim() === title) {
              refreshed.push(candidate);
            }
          }
          if (refreshed.length !== 1) throw new Error(`Expected one current documentation topic named ${title}, found ${refreshed.length}.`);
          await clickWebDriverElement(command, refreshed[0][elementKey]);
          return;
        }
      }
      throw new Error(`Documentation topic not found: ${title}`);
    },
  };
}
