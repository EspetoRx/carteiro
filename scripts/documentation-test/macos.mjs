import { waitForAccessibility } from "../about-test/macos.mjs";

const quote = value => JSON.stringify(value);
const titles = {
  documentation: ["Documentation", "Documentação", "Documentación", "ドキュメント", "文档"],
  release: ["Release Notes", "Notas da versão", "Notes de version", "Notas de la versión", "リリースノート", "发行说明"],
};

export function createMacDocumentationAdapter(runtime) {
  const { appleScript, clickButton } = runtime;
  async function read(body, description) {
    let output;
    await waitForAccessibility(async () => {
      output = await appleScript(body);
      return true;
    }, description);
    return output;
  }
  async function menuItem(kind, native) {
    if (!native) {
      await clickButton('name of uiElement is "Carteiro application menu"');
      return clickButton(titles[kind].map(title => `(name of uiElement as text) starts with ${quote(title)}`).join(" or "));
    }
    await appleScript(`
      set frontmost to true
      set appMenu to menu bar item 2 of menu bar 1
      click appMenu
      set menuEntries to menu items of menu 1 of appMenu
      repeat with entry in menuEntries
        if name of entry is in {${titles[kind].map(quote).join(", ")}} then
          click entry
          return "clicked"
        end if
      end repeat
      error "Native Carteiro menu item was not found."
    `);
  }
  async function shortcut(keyCode) {
    await appleScript(`set frontmost to true
      key code ${keyCode} using {command down, shift down}`);
  }
  const snapshot = async () => {
    const output = await read(`
      set webRoot to UI element 1 of scroll area 1 of group 1 of group 1 of front window
      set tabCount to count (buttons of webRoot whose description is "Close tab")
      set docTabs to groups of webRoot whose name starts with "DOC "
      set docCount to count docTabs
      repeat with tabGroup in groups of webRoot
        set tabCount to tabCount + (count (buttons of tabGroup whose description is "Close tab"))
      end repeat
      set articleTitle to ""
      set articleBody to ""
      if docCount > 0 then
        set mainArea to first group of webRoot whose subrole is "AXLandmarkMain"
        if exists (first group of mainArea whose subrole is "AXLandmarkRegion") then
          set docsRegion to first group of mainArea whose subrole is "AXLandmarkRegion"
          if exists (first group of docsRegion whose subrole is "AXLandmarkMain") then
            set articleArea to first group of docsRegion whose subrole is "AXLandmarkMain"
            if exists (first group of articleArea whose subrole is "AXDocumentArticle") then
              set articleElement to first group of articleArea whose subrole is "AXDocumentArticle"
              set articleTitle to name of articleElement as text
              set summaryElements to entire contents of group 1 of articleElement
              repeat with summaryElement in summaryElements
                if role of summaryElement is "AXStaticText" then set articleBody to articleBody & (value of summaryElement as text) & linefeed
              end repeat
            end if
          end if
        end if
      end if
      return (tabCount as text) & (character id 31) & (docCount as text) & (character id 31) & articleTitle & (character id 31) & articleBody
    `, "documentation snapshot");
    const [tabs, docs, title, body] = output.split("\u001f");
    return { tabs: Number(tabs), docs: Number(docs), title, body };
  };
  const searchRegion = `
    set webRoot to UI element 1 of scroll area 1 of group 1 of group 1 of front window
    set mainArea to first group of webRoot whose subrole is "AXLandmarkMain"
    set docsRegion to first group of mainArea whose subrole is "AXLandmarkRegion"
    set searchToolbar to group 1 of docsRegion
    set toolbarElements to entire contents of searchToolbar
    set searchField to missing value
    set countText to ""
    repeat with toolbarElement in toolbarElements
      if role of toolbarElement is "AXTextField" then set searchField to contents of toolbarElement
      if role of toolbarElement is "AXStaticText" then set countText to value of toolbarElement as text
    end repeat
    if searchField is missing value then error "Documentation search field not found."
  `;
  return {
    documentationMethods: ["header", "native", "shortcut"],
    releaseMethods: ["header", "native", "shortcut"],
    snapshot,
    async search(value) {
      await appleScript(`${searchRegion}
        set frontmost to true
        set focused of searchField to true
        set value of searchField to ${quote(value)}
        key code 124 using {command down}
        keystroke " "
        key code 51
      `);
      // Blur in a separate event turn; Escape would clear the search query.
      await appleScript("key code 48");
      await waitForAccessibility(async () => (await appleScript(`
        return subrole of front window is "AXStandardWindow"
      `)) === "true", "documentation search popup dismissal");
    },
    async searchSnapshot() {
      const output = await read(`${searchRegion}
        set queryText to value of searchField as text
        set topicText to ""
        if exists (first group of docsRegion whose subrole is "AXLandmarkNavigation") then
          set topicsNav to first group of docsRegion whose subrole is "AXLandmarkNavigation"
          repeat with topic in (buttons of topicsNav)
            set topicText to topicText & (name of topic as text) & (character id 30)
          end repeat
        end if
        set articleArea to first group of docsRegion whose subrole is "AXLandmarkMain"
        set articleTitle to ""
        set emptyState to "false"
        if exists (first group of articleArea whose subrole is "AXDocumentArticle") then
          set articleTitle to name of first group of articleArea whose subrole is "AXDocumentArticle" as text
        else
          if (count of groups of articleArea) > 0 then set emptyState to "true"
        end if
        return queryText & (character id 31) & countText & (character id 31) & topicText & (character id 31) & articleTitle & (character id 31) & emptyState
      `, "documentation search results");
      const [query, counts, topics, title, empty] = output.split("\u001f");
      const [visible, total] = counts.split("/").map(Number);
      return { query, visible, total, topics: topics.split("\u001e").filter(Boolean), title, empty: empty === "true" };
    },
    async removeDocumentationTab() {
      let state = await snapshot();
      while (state.docs > 0) {
        await appleScript(`
          set webRoot to UI element 1 of scroll area 1 of group 1 of group 1 of front window
          set docTab to first group of webRoot whose name starts with "DOC "
          click (first button of docTab whose description is "Close tab")
        `);
        const previous = state.docs;
        await waitForAccessibility(async () => {
          state = await snapshot();
          return state.docs < previous;
        }, "existing documentation tab removal");
      }
    },
    async open(method) {
      if (method === "shortcut") return shortcut(122);
      await menuItem("documentation", method === "native");
    },
    async openRelease(method) {
      if (method === "shortcut") return shortcut(118);
      await menuItem("release", method === "native");
    },
    async waitForArticle() {
      await waitForAccessibility(async () => {
        const state = await snapshot();
        return state.docs === 1 && state.title && state.body;
      }, "documentation article");
    },
    async waitForRelease() {
      await waitForAccessibility(async () => {
        const state = await snapshot();
        return /release|versão|version|版本|リリース/i.test(state.title);
      }, "Release Notes article");
    },
    async topics() {
      const output = await read(`
        set webRoot to UI element 1 of scroll area 1 of group 1 of group 1 of front window
        set mainArea to first group of webRoot whose subrole is "AXLandmarkMain"
        set docsRegion to first group of mainArea whose subrole is "AXLandmarkRegion"
        set topicsNav to first group of docsRegion whose subrole is "AXLandmarkNavigation"
        set output to ""
        repeat with topic in (buttons of topicsNav)
          set output to output & (name of topic as text) & (character id 31)
        end repeat
        return output
      `, "documentation topics");
      return output.split("\u001f").filter(Boolean);
    },
    async clickTopic(title) {
      await read(`
        set webRoot to UI element 1 of scroll area 1 of group 1 of group 1 of front window
        set mainArea to first group of webRoot whose subrole is "AXLandmarkMain"
        set docsRegion to first group of mainArea whose subrole is "AXLandmarkRegion"
        set topicsNav to first group of docsRegion whose subrole is "AXLandmarkNavigation"
        perform action "AXPress" of (first button of topicsNav whose name is ${quote(title)})
      `, `documentation topic ${title}`);
    },
  };
}
