import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createMacDocumentationAdapter } from "./macos.mjs";
import { macTimeouts, waitForAccessibility } from "../about-test/macos.mjs";
import { waitFor } from "../about-test/shared.mjs";
import { createMacEnvironmentAdapter } from "../environments-test/platforms/macos.mjs";

const quote = JSON.stringify;
const region = `
  set webRoot to UI element 1 of scroll area 1 of group 1 of group 1 of front window
  set mainArea to first group of webRoot whose subrole is "AXLandmarkMain"
  set docsRegion to first group of mainArea whose subrole is "AXLandmarkRegion"
  set articleArea to first group of docsRegion whose subrole is "AXLandmarkMain"
  set articleElement to first group of articleArea whose subrole is "AXDocumentArticle"
`;
const renameTitles = ["Rename before importing", "Renomear antes de importar", "Renommer avant l'importation", "Renombrar antes de importar", "インポート前に名前を変更", "导入前重命名"];
const importLabels = ["Import", "Importar", "Importer", "インポート", "导入"];
const renameDialog = `
  set webRoot to UI element 1 of scroll area 1 of group 1 of group 1 of front window
  set importDialog to missing value
  set importDialogs to groups of webRoot whose subrole is "AXApplicationDialog"
  repeat with dialogElement in importDialogs
    if name of dialogElement is in {${renameTitles.map(quote).join(", ")}} then
      set importDialog to contents of dialogElement
      exit repeat
    end if
  end repeat
`;

export function createMacDownloadablesAdapter(runtime) {
  const docs = createMacDocumentationAdapter(runtime);
  const environments = createMacEnvironmentAdapter(runtime);
  const { appleScript } = runtime;
  async function read(body, description) {
    let result;
    await waitForAccessibility(async () => {
      result = await appleScript(body);
      return true;
    }, description);
    return result;
  }
  async function press(name, action) {
    await appleScript(`${region}
      set cardElement to first group of articleElement whose name is ${quote(name)}
      perform action "AXPress" of (first button of cardElement whose name is ${quote(action)})
    `);
  }
  async function dialogVisible() {
    return (await appleScript(`
      if exists sheet 1 of front window then return "visible"
      return "hidden"
    `)) === "visible";
  }
  async function download(name, cancel) {
    const directory = await mkdtemp(path.join(tmpdir(), "carteiro-download-test-"));
    try {
      await press(name, "Download");
      await waitForAccessibility(async () => (await appleScript(`
        if not (exists sheet 1 of front window) then return "waiting"
        set panelElements to entire contents of sheet 1 of front window
        repeat with panelElement in panelElements
          if role of panelElement is "AXTextField" then
            if (value of panelElement as text) is ${quote(name)} then return "matched"
          end if
        end repeat
        return "waiting"
      `)) === "matched", `native Save dialog suggesting ${name}`);
      await appleScript(`
        set frontmost to true
        keystroke "g" using {command down, shift down}
      `);
      await waitForAccessibility(async () => (await appleScript(`
        if exists sheet 1 of sheet 1 of front window then return "ready"
        return "waiting"
      `)) === "ready", "Go to Folder dialog");
      await appleScript(`
        set focused of first text field of sheet 1 of sheet 1 of front window to true
        set value of first text field of sheet 1 of sheet 1 of front window to ${quote(directory)}
        if (value of first text field of sheet 1 of sheet 1 of front window as text) is not ${quote(directory)} then error "Save destination path entry differs."
        key code 36
      `);
      await waitForAccessibility(async () => (await appleScript(`
        if exists sheet 1 of sheet 1 of front window then return "waiting"
        set panelElements to entire contents of sheet 1 of front window
        repeat with panelElement in panelElements
          if role of panelElement is "AXPopUpButton" then
            if (value of panelElement as text) is ${quote(path.basename(directory))} then return "ready"
          end if
        end repeat
        return "waiting"
      `)) === "ready", "verified temporary Save destination");
      if (cancel) {
        await appleScript("key code 53");
        await waitForAccessibility(async () => !await dialogVisible(), "Save dialog cancellation");
        assert.deepEqual(await readdir(directory), [], "Cancel must not write a file in the selected destination.");
        return;
      }
      await appleScript("key code 36");
      await waitForAccessibility(async () => !await dialogVisible(), "Save dialog confirmation");
      let contents;
      await waitFor(async () => {
        try {
          contents = await readFile(path.join(directory, name), "utf8");
          return contents.length > 0;
        } catch (error) {
          if (error.code === "ENOENT") return false;
          throw error;
        }
      }, `saved file ${name}`);
      return contents;
    } finally {
      // Dismiss only this test process's panel before removing its temporary directory.
      try {
        if (await dialogVisible()) await appleScript("key code 53");
      } finally {
        await rm(directory, { recursive: true, force: true });
      }
    }
  }
  async function state() {
    const output = await read(`
      set webRoot to UI element 1 of scroll area 1 of group 1 of group 1 of front window
      set tabText to ""
      repeat with tabGroup in groups of webRoot
        if exists (first button of tabGroup whose description is "Close tab") then
          set tabText to tabText & (name of tabGroup as text) & (character id 30)
        end if
      end repeat
      set headerText to ""
      set headerArea to first group of webRoot whose subrole is "AXLandmarkBanner"
      set headerElements to entire contents of headerArea
      repeat with headerElement in headerElements
        if role of headerElement is "AXStaticText" then set headerText to headerText & (value of headerElement as text) & (character id 30)
        if role of headerElement is "AXButton" then set headerText to headerText & (name of headerElement as text) & (character id 30)
      end repeat
      set fieldText to ""
      set mainArea to first group of webRoot whose subrole is "AXLandmarkMain"
      if not (exists (first group of mainArea whose subrole is "AXLandmarkRegion")) then
        set mainElements to entire contents of mainArea
        repeat with mainElement in mainElements
          if role of mainElement is in {"AXTextField", "AXTextArea", "AXStaticText"} then set fieldText to fieldText & (value of mainElement as text) & (character id 30)
        end repeat
      end if
      return tabText & (character id 31) & headerText & (character id 31) & fieldText
    `, "imported example UI");
    const [tabs, header, fields] = output.split("\u001f");
    return { tabs: tabs.split("\u001e").filter(Boolean), header: header.split("\u001e").filter(Boolean), fields: fields.split("\u001e").filter(Boolean) };
  }
  function imported(name, parsed, before, after) {
    const extension = name.split(".").at(-1);
    if (extension === "cwsk") return after.header.some(value => value.includes(parsed.name) && !before.header.includes(value));
    if (extension === "cenv") return after.tabs.length > before.tabs.length && after.fields.some(value => value.startsWith(`${parsed.name} Copy`));
    if (extension === "creq") return after.tabs.length >= before.tabs.length + (parsed.requests?.length ?? 1);
    return after.fields.includes(`${parsed.name} (Example)`) || after.fields.includes(parsed.name);
  }
  return {
    importTimeout: macTimeouts.ui,
    async visit() {
      await docs.open("shortcut");
      const active = await read(`
        ${region}
        return name of articleElement as text
      `, "existing Downloadables tab");
      if (active === "Downloadables") return;
      await docs.search("");
      await docs.clickTopic("Downloadables");
    },
    async files() {
      const output = await read(`${region}
        set cardElements to groups of articleElement
        set output to ""
        repeat with cardElement in cardElements
          if exists (first button of cardElement whose name is "Download") then
            set openFlag to "false"
            if exists (first button of cardElement whose name is "Open copy") then set openFlag to "true"
            set output to output & (name of cardElement as text) & (character id 30) & openFlag & (character id 31)
          end if
        end repeat
        return output
      `, "downloadable files");
      return output.split("\u001f").filter(Boolean).map(entry => {
        const [name, open] = entry.split("\u001e");
        return { name, open: open === "true" };
      });
    },
    state,
    closeDocumentation: () => docs.removeDocumentationTab(),
    cancelDownload: name => download(name, true),
    saveDownload: name => download(name, false),
    openCopy: name => press(name, "Open copy"),
    async resolveImportConflict() {
      const result = await read(`${renameDialog}
        if importDialog is missing value then return "none"
        set frontmost to true
        set dialogElements to entire contents of importDialog
        repeat with dialogElement in dialogElements
          if role of dialogElement is "AXTextField" then
            set newName to (value of dialogElement as text) & ${quote(` Test-${randomUUID().slice(0, 8)}`)}
            set focused of dialogElement to true
            set value of dialogElement to newName
            key code 124 using {command down}
            keystroke " "
            key code 51
          end if
        end repeat
        return "edited"
      `, "import rename dialog");
      if (result === "none") return;
      await waitForAccessibility(async () => (await appleScript(`${renameDialog}
        if importDialog is missing value then return "closed"
        -- Materialize AX lists before iterating to avoid lazy specifier coercion.
        set dialogElements to entire contents of importDialog
        repeat with dialogElement in dialogElements
          if role of dialogElement is "AXButton" then
            if name of dialogElement is in {${importLabels.map(quote).join(", ")}} then
              if not enabled of dialogElement then return "waiting"
              click dialogElement
              return "confirmed"
            end if
          end if
        end repeat
        error "Import confirmation button not found in rename dialog."
      `)) !== "waiting", "enabled import confirmation button");
      await waitForAccessibility(async () => (await appleScript(`${renameDialog}
        if importDialog is missing value then return "closed"
        return "open"
      `)) === "closed", "import rename dialog dismissal");
    },
    imported,
    async assertImported(name, parsed, before, after) {
      assert.ok(imported(name, parsed, before, after));
      if (name.endsWith(".creq")) {
        const requests = parsed.requests ?? [parsed.request];
        for (const request of requests) assert.ok(after.tabs.includes(request.name || parsed.name || "Example Request"));
        assert.ok(after.fields.includes(requests.at(-1).url), "The imported request URL must be visible.");
      } else if (name.endsWith(".cenv")) {
        const beforeSelection = await environments.snapshot();
        const importedEnvironment = beforeSelection.environments.find(environment =>
          environment.name.startsWith(`${parsed.name} Copy`) && after.fields.includes(environment.name));
        assert.ok(importedEnvironment, `Imported environment missing: ${parsed.name}`);
        try {
          await environments.select(importedEnvironment.id);
          const actual = await environments.variables();
          assert.deepEqual(actual.map(({ key, value, enabled }) => ({ key, value, enabled })),
            parsed.variables.map(({ key, value, enabled }) => ({ key, value, enabled: enabled !== false })),
            `Imported environment variables differ: ${name}`);
        } finally {
          await environments.select(beforeSelection.activeId);
        }
      }
    },
  };
}
