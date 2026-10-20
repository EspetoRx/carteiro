import assert from "node:assert/strict";
import { test } from "node:test";
import { createWeb } from "../../../about-test/about.test.mjs";
import { waitFor } from "../../../about-test/shared.mjs";

test("app state preserves collection synchronization, request reuse, workspace persistence and tab filtering", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.evaluate(async () => {
      const { createApp, h, nextTick } = await import("/node_modules/.vite/deps/vue.js");
      const { useAppState } = await import("/src/composables/app/useAppState.ts");
      const { useFlowActions } = await import("/src/composables/flows/useFlowActions.ts");
      const workspace = (id, projectPath) => ({
        id, name: id, projectPath, folders: [], requests: [], environments: [], flows: [], activeEnvId: null,
      });
      localStorage.setItem("carteiro_workspaces_data", JSON.stringify([
        workspace("first", "/fixture/project"), workspace("second", "/fixture/project/"),
        workspace("generated", "/fixture/workspace-projects/generated"),
      ]));
      localStorage.setItem("carteiro_active_workspace_id", "second");
      const state = { nextTick };
      const host = document.createElement("div");
      document.body.append(host);
      state.app = createApp({ setup() {
        state.api = useAppState();
        state.flowActions = useFlowActions({
          workspaces: state.api.workspaces, activeWorkspaceId: state.api.activeWorkspaceId,
          tabs: state.api.tabs, openFlow() {}, closeTab: state.api.closeTab,
        });
        return () => h("div");
      } });
      state.app.mount(host);
      window.appStateTest = state;
    });
    const persisted = await page.evaluate(() => {
      const api = window.appStateTest.api;
      return { active: api.activeWorkspaceId.value, paths: api.workspaces.value.map(item => [item.projectPath, item.projectPathSelected]) };
    });
    assert.equal(persisted.active, "second");
    assert.equal(persisted.paths[1][0], undefined);
    assert.equal(persisted.paths[2][1], false);
    await page.evaluate(async () => {
      const state = window.appStateTest;
      const api = state.api;
      api.closeAllTabs();
      const tab = api.addNewTab({ name: "Fixture request", method: "POST", url: "https://example.test", reqBody: "{}" });
      api.handleSaveTabToCollection(tab.id);
      await state.nextTick();
      state.savedId = api.workspaces.value.find(item => item.id === "second").requests[0].id;
      api.activeTab.value.reqBody = '{"changed":true}';
      await state.nextTick();
    });
    assert.equal(await page.evaluate(() => window.appStateTest.api.canSaveToCollection.value), false);
    assert.equal(await page.evaluate(() => window.appStateTest.api.workspaces.value.find(item => item.id === "second").requests[0].reqBody), '{"changed":true}');
    const reuse = await page.evaluate(() => {
      const state = window.appStateTest;
      const api = state.api;
      const request = api.workspaces.value.find(item => item.id === "second").requests[0];
      const count = api.tabs.value.length;
      api.openRequestFromFile({ ...request });
      api.onSelectHistory({ ...request, title: request.name, timestamp: Date.now() });
      return { before: count, after: api.tabs.value.length };
    });
    assert.equal(reuse.after, reuse.before);
    await page.evaluate(async () => {
      const state = window.appStateTest;
      const api = state.api;
      api.addNewTab({ name: "Unsaved", url: "https://unsaved.test" });
      api.activeWorkspaceId.value = "first";
      await state.nextTick();
    });
    assert.equal(await page.evaluate(() => window.appStateTest.api.tabs.value.length), 1);
    assert.equal(await page.evaluate(() => window.appStateTest.api.activeTab.value.name), "Unsaved");
    assert.equal(await page.evaluate(() => localStorage.getItem("carteiro_active_workspace_id")), "first");
    const empty = await page.evaluate(async () => {
      const state = window.appStateTest;
      const api = state.api;
      const first = api.workspaces.value.find(item => item.id === "first");
      first.flows = [{ id: "flow-first", name: "First workspace flow", steps: [], createdAt: 1, updatedAt: 1, globalDelayMs: 0 }];
      const before = first.requests.length;
      api.activeWorkspaceId.value = "";
      await state.nextTick();
      api.handleSaveTabToCollection(api.activeTab.value.id);
      api.handleSaveMultipleTabsToCollection();
      state.flowActions.createFlow();
      return {
        canSave: api.canSaveToCollection.value, canSaveMultiple: api.canSaveMultipleToCollection.value,
        flows: state.flowActions.flows.value.length, firstFlows: first.flows.length,
        savedRequests: first.requests.length - before,
        persisted: localStorage.getItem("carteiro_active_workspace_id"),
      };
    });
    assert.deepEqual(empty, { canSave: false, canSaveMultiple: false, flows: 0, firstFlows: 1, savedRequests: 0, persisted: "" });
    await page.evaluate(() => window.appStateTest.app.unmount());
    assert.deepEqual(errors, []);
  } finally {
    await runtime.dispose();
  }
});

test("file sessions preserve singleton state, autosave concurrency, errors, persistence and cleanup", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  try {
    await page.route("**/src/utils/files/fileSystem.ts", route => route.fulfill({
      contentType: "text/javascript",
      body: `
        export * from "/src/utils/files/fileSystem.ts?original-fixture";
        export const canAutoSaveFile = () => true;
        export const canRecoverFile = path => path.startsWith("/fixture/");
        export const authorizeFileWrite = async () => window.sessionTest.authorized;
        export async function writeTextFile(path, content) {
          const state = window.sessionTest;
          state.writes.push({ path, content });
          if (state.failWrite) throw new Error("Fixture write failure");
          if (state.blockWrite) {
            state.blockWrite = false;
            await new Promise(resolve => { state.releaseWrite = resolve; });
          }
        }
      `,
    }));
    await page.reload();
    await page.evaluate(async () => {
      const { ref, nextTick, effectScope } = await import("/node_modules/.vite/deps/vue.js");
      const api = await import("/src/composables/files/useFileSessions.ts");
      const registry = await import("/src/composables/files/sessions/useFileSessionRegistry.ts");
      const data = ref("initial");
      const state = { api, registry, data, nextTick, scope: effectScope(), writes: [], authorized: true, removed: [] };
      window.sessionTest = state;
      state.scope.run(() => api.registerFileSession({
        id: "fixture", path: "/fixture/request.creq", kind: "request", autoSave: false,
        ownerId: "fixture-owner", source: () => data.value, serialize: () => data.value,
        removeFromMemory: () => { state.removed.push("fixture"); },
      }));
    });
    assert.equal(await page.evaluate(() => window.sessionTest.api.fileSessions === window.sessionTest.registry.fileSessions), true);
    assert.equal(await page.evaluate(() => window.sessionTest.api.totalOpenFileSizeBytes.value), 7);
    assert.equal(await page.evaluate(() => window.sessionTest.api.rejectIfFileAlreadyOpen("/fixture/request.creq")), true);
    assert.equal(await page.evaluate(() => window.sessionTest.api.fileAlreadyOpenNotice.value.name), "request.creq");
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("carteiro_file_sessions")).some(item => item.id === "fixture")), true);
    await page.evaluate(async () => {
      const state = window.sessionTest;
      state.data.value = "changed";
      await state.nextTick();
    });
    assert.equal(await page.evaluate(() => window.sessionTest.api.fileSessions.value.find(item => item.id === "fixture").dirty), true);
    assert.equal(await page.evaluate(() => window.sessionTest.writes.length), 0);
    assert.equal(await page.evaluate(() => window.sessionTest.api.saveFileSessionNow("fixture")), true);
    await page.evaluate(async () => {
      const state = window.sessionTest;
      await state.api.setFileSessionAutoSave("fixture", true);
      state.blockWrite = true;
      state.data.value = "second";
      await state.nextTick();
      state.pendingWrite = state.api.saveFileSessionNow("fixture");
    });
    await waitFor(() => page.evaluate(() => !!window.sessionTest.releaseWrite), "blocked autosave");
    await page.evaluate(async () => {
      const state = window.sessionTest;
      state.data.value = "third";
      await state.nextTick();
      await state.api.saveFileSessionNow("fixture");
      state.releaseWrite();
      await state.pendingWrite;
    });
    await waitFor(() => page.evaluate(() => {
      const state = window.sessionTest;
      return state.writes.at(-1).content === "third" && !state.api.fileSessions.value.find(item => item.id === "fixture").dirty;
    }), "queued autosave revision");
    await page.evaluate(async () => {
      const state = window.sessionTest;
      state.failWrite = true;
      state.data.value = "failure";
      await state.nextTick();
    });
    assert.equal(await page.evaluate(() => window.sessionTest.api.saveFileSessionNow("fixture")), false);
    assert.equal(await page.evaluate(() => window.sessionTest.api.fileSessions.value.find(item => item.id === "fixture").operation), "error");
    await page.evaluate(() => { window.sessionTest.failWrite = false; });
    assert.equal(await page.evaluate(() => window.sessionTest.api.saveFileSessionNow("fixture")), true);
    const operation = await page.evaluate(async () => {
      const api = window.sessionTest.api;
      try {
        await api.performFileOperation("/fixture/transient.cenv", "reading", async () => {
          throw new Error("Fixture read failure");
        });
      } catch (error) {
        return { error: error.message, leaked: api.fileSessions.value.some(item => item.path === "/fixture/transient.cenv") };
      }
    });
    assert.deepEqual(operation, { error: "Fixture read failure", leaked: false });
    await page.evaluate(() => {
      const state = window.sessionTest;
      state.authorized = false;
      state.answer = state.api.askFileAutoSave("/fixture/another.creq");
    });
    page.once("dialog", dialog => dialog.accept());
    assert.equal(await page.evaluate(async () => {
      const state = window.sessionTest;
      await state.api.answerAutoSavePrompt(true);
      return await state.answer;
    }), false);
    assert.equal(await page.evaluate(() => window.sessionTest.api.closeFileSession("fixture", true)), true);
    assert.deepEqual(await page.evaluate(() => window.sessionTest.removed), ["fixture"]);
    assert.equal(await page.evaluate(() => window.sessionTest.api.rejectIfFileAlreadyOpen("/fixture/request.creq")), false);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("carteiro_file_sessions")).some(item => item.id === "fixture")), false);
    await page.evaluate(() => window.sessionTest.scope.stop());
  } finally {
    await runtime.dispose();
  }
});

test("flow execution preserves protocol dispatch, inherited scripts, history, repetitions, pause and stop", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  const requests = [];
  try {
    await page.route("https://flow.fixture.test/**", route => {
      requests.push({ url: route.request().url(), method: route.request().method(), body: route.request().postData(), headers: route.request().headers() });
      return route.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' });
    });
    await page.evaluate(async () => {
      const { useFlowRunner } = await import("/src/composables/flows/useFlowRunner.ts");
      const { useEnvironments } = await import("/src/composables/environments/useEnvironments.ts");
      const { useHistory } = await import("/src/composables/history/useHistory.ts");
      const { nextTick } = await import("/node_modules/.vite/deps/vue.js");
      const environment = useEnvironments();
      const history = useHistory();
      history.clearHistory();
      const packets = [];
      window.WebSocket = class {
        constructor(url, protocols) {
          this.url = url;
          this.protocols = protocols;
          queueMicrotask(() => this.onopen?.());
        }
        send(data) {
          packets.push({ url: this.url, data: typeof data === "string" ? data : Array.from(data) });
          if (this.protocols?.includes("mqtt")) {
            if (data[0] === 0x10) queueMicrotask(() => this.onmessage?.({ data: new Uint8Array([0x20, 2, 0, 0]).buffer }));
          } else if (this.url.includes("/socket.io/")) {
            queueMicrotask(() => this.onmessage?.({ data: data === "40" ? "40" : '42["echo","socket fixture"]' }));
          } else {
            queueMicrotask(() => this.onmessage?.({ data: "websocket fixture" }));
          }
        }
        close() { queueMicrotask(() => this.onclose?.()); }
      };
      window.EventSource = class {
        constructor() { queueMicrotask(() => this.onmessage?.({ data: "event fixture" })); }
        close() {}
      };
      const protocols = ["http", "graphql", "websocket", "socketio", "mqtt", "eventstream"];
      const workspace = {
        id: "flow-fixture", name: "Flow fixture", folders: [], environments: [],
        requests: protocols.map((protocol, index) => ({
          id: `request-${index}`, name: protocol, method: "POST", protocol,
          url: protocol === "http" || protocol === "graphql" ? "https://flow.fixture.test/{{token}}" : "wss://socket.fixture.test",
          reqBody: '{"ok":true}',
          queryParams: [{ key: "fixture", value: "yes", enabled: true }],
          headerParams: [{ key: "X-Fixture", value: "{{token}}", enabled: true }],
          testScript: 'test("inherited", () => expect(response.status).toBeGreaterThan(99));',
          postRequestScript: 'console.log("post fixture"); assert(response.status >= 100, "status");',
          protocolConfig: { message: '"hello"', topic: "fixture", payload: "{{token}}", query: "{ fixture }", variables: "{}", headers: "{}" },
        })),
      };
      const flow = {
        id: "fixture-flow", name: "fixture", globalDelayMs: 1,
        steps: protocols.map((_, index) => ({
          id: `step-${index}`, requestId: `request-${index}`, delayMs: 1, repeat: index === 0 ? 2 : 1,
          preRequestScript: 'ct.env.set("token", "resolved");', testScript: "",
        })),
      };
      const runner = useFlowRunner();
      window.flowTest = { runner, workspace, flow, history, environment, packets, nextTick };
      window.flowTest.pending = runner.runFlow(flow, workspace);
      runner.pauseOrResume();
    });
    assert.equal(await page.evaluate(() => window.flowTest.runner.activeRun.value.status), "paused");
    assert.equal(await page.evaluate(() => window.flowTest.runner.activeRun.value.results.length), 0);
    await page.evaluate(async () => {
      window.flowTest.runner.pauseOrResume();
      await window.flowTest.pending;
    });
    const result = await page.evaluate(() => {
      const state = window.flowTest;
      return { run: state.runner.activeRun.value, history: state.history.history.value, packets: state.packets };
    });
    assert.equal(result.run.status, "completed");
    assert.equal(result.run.results.length, 7);
    assert.deepEqual(result.run.results.map(item => item.response?.status), [200, 200, 200, 101, 101, 200, 200]);
    assert.ok(result.run.results.every(item => item.testResult?.assertions[0].passed));
    assert.ok(result.run.results.every(item => item.postRequestResult?.logs.includes("post fixture")));
    assert.equal(result.history.length, 7);
    assert.equal(requests.length, 3);
    assert.match(requests[0].url, /resolved\?fixture=yes/);
    assert.equal(requests[0].headers["x-fixture"], "resolved");
    assert.equal(JSON.parse(requests[2].body).query, "{ fixture }");
    assert.ok(result.packets.some(packet => Array.isArray(packet.data) && packet.data[0] === 0x30));
    await page.evaluate(async () => {
      const state = window.flowTest;
      const delayed = { ...state.flow, steps: [{ ...state.flow.steps[0], repeat: 1, delayMs: 500 }] };
      const pending = state.runner.runFlow(delayed, state.workspace);
      state.runner.stop();
      await pending;
    });
    assert.equal(await page.evaluate(() => window.flowTest.runner.activeRun.value.status), "stopped");
    assert.equal(await page.evaluate(() => window.flowTest.runner.activeRun.value.results.length), 0);
    await page.evaluate(async () => {
      const state = window.flowTest;
      await state.runner.runFlow({
        ...state.flow, steps: [
          { id: "missing", requestId: "absent", delayMs: 0, preRequestScript: "", testScript: "" },
          { ...state.flow.steps[0], repeat: 1, preRequestScript: 'throw new Error("fixture pre failure")' },
        ],
      }, state.workspace);
    });
    const errors = await page.evaluate(() => window.flowTest.runner.activeRun.value.results.map(result => result.error));
    assert.match(errors[0], /no longer exists/);
    assert.match(errors[1], /fixture pre failure/);
  } finally {
    await runtime.dispose();
  }
});

test("request file operations preserve variable modes, batch filenames, import models and file-session serialization", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  try {
    await page.route("**/src/utils/files/fileSystem.ts", route => route.fulfill({
      contentType: "text/javascript",
      body: `
        export * from "/src/utils/files/fileSystem.ts?original-fixture";
        export const save = async () => window.fileOpsTest.savePath;
        export const open = async () => window.fileOpsTest.openPath;
        export const join = async (...parts) => parts.join("/");
        export const canAutoSaveFile = () => true;
        export const canRecoverFile = () => false;
        export const authorizeFileWrite = async () => true;
        export const supportsDirectoryWriting = () => window.fileOpsTest.directoryWriting;
        export const readTextFile = async () => window.fileOpsTest.contents;
        export const writeTextFile = async (path, content) => { window.fileOpsTest.writes.push({ path, content }); };
      `,
    }));
    await page.reload();
    const exports = await page.evaluate(async () => {
      const { useFileOperations } = await import("/src/composables/files/useFileOperations.ts");
      const sessions = await import("/src/composables/files/useFileSessions.ts");
      const { createEmptyTab } = await import("/src/composables/app/tab-bar/useTabs.ts");
      const { useEnvironments } = await import("/src/composables/environments/useEnvironments.ts");
      const { nextTick, reactive } = await import("/node_modules/.vite/deps/vue.js");
      useEnvironments().setEnvironmentVariable("fixtureHost", "https://resolved.fixture");
      const tab = { ...createEmptyTab(), name: "Same name", method: "POST", url: "{{fixtureHost}}/items", reqBody: '{"fixture":true}' };
      const state = {
        writes: [], savePath: "/fixture/export.creq", openPath: "/fixture/export",
        directoryWriting: false, opened: [], nextTick, sessions,
      };
      window.fileOpsTest = state;
      state.api = useFileOperations();
      await state.api.saveRequestToFile(tab);
      await state.api.saveRequestToFile(tab, "values");
      await state.api.saveMultipleRequestsToFile([tab, { ...tab, id: "second" }]);
      state.directoryWriting = true;
      await state.api.saveMultipleRequestsToFile([tab, { ...tab, id: "second" }]);
      state.contents = state.writes[2].content;
      state.openPath = "/fixture/import.creq";
      state.pending = state.api.openRequestFile(data => {
        const opened = reactive({ ...createEmptyTab(), ...data });
        state.opened.push(opened);
        return opened;
      });
      return state.writes;
    });
    assert.equal(JSON.parse(exports[0].content).request.url, "{{fixtureHost}}/items");
    assert.equal(JSON.parse(exports[1].content).request.url, "https://resolved.fixture/items");
    assert.equal(JSON.parse(exports[2].content).requests.length, 2);
    assert.deepEqual(exports.slice(3).map(write => write.path), ["/fixture/export/Same_name.creq", "/fixture/export/Same_name_2.creq"]);
    await waitFor(() => page.evaluate(() => !!window.fileOpsTest.sessions.autoSavePrompt.value), "import autosave prompt");
    await page.evaluate(async () => {
      const state = window.fileOpsTest;
      await state.sessions.answerAutoSavePrompt(false);
      await state.pending;
    });
    assert.equal(await page.evaluate(() => window.fileOpsTest.opened.length), 2);
    assert.equal(await page.evaluate(() => window.fileOpsTest.opened[0].reqBody), '{"fixture":true}');
    await page.evaluate(async () => {
      const state = window.fileOpsTest;
      state.opened[0].reqBody = '{"updated":true}';
      await state.nextTick();
      await state.sessions.saveFileSessionNow("request:/fixture/import.creq");
    });
    assert.equal(await page.evaluate(() => JSON.parse(window.fileOpsTest.writes.at(-1).content).requests[0].body), '{"updated":true}');
    await page.evaluate(() => window.fileOpsTest.sessions.unregisterFileSession("request:/fixture/import.creq"));
  } finally {
    await runtime.dispose();
  }
});

test("Git integration preserves editor/history tabs, clone and status races without filesystem access", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  try {
    await page.route("**/src/utils/workspaces/workspaceProject.ts", route => route.fulfill({
      contentType: "text/javascript",
      body: `
        export * from "/src/utils/workspaces/workspaceProject.ts?original-fixture";
        export async function syncWorkspaceProject(workspace) { window.integrationTest.syncs.push(workspace.id); }
        export async function loadWorkspaceProject() { return structuredClone(window.integrationTest.loaded); }
      `,
    }));
    await page.reload();
    await page.evaluate(async () => {
      const { createApp, h, ref } = await import("/node_modules/.vite/deps/vue.js");
      const { mockIPC } = await import("/node_modules/@tauri-apps/api/mocks.js");
      const { useGitWorkspaceIntegration } = await import("/src/composables/git/useGitWorkspaceIntegration.ts");
      const fixtureWorkspace = id => ({
        id, name: id, projectPath: `/fixture/${id}`, projectPathSelected: true,
        folders: [], requests: [{ id: "request", method: "GET", name: "request", url: "https://example.test" }],
        environments: [{ id: "env", name: "env", variables: [] }], flows: [{ id: "flow", name: "flow", steps: [] }],
      });
      const state = {
        workspaces: ref([fixtureWorkspace("ws"), fixtureWorkspace("other")]), activeWorkspaceId: ref("ws"),
        tabs: ref([]), activeTabId: ref(""), environments: ref([]), calls: [], syncs: [], opened: [],
        loaded: fixtureWorkspace("ws"), statusResolvers: {}, blockStatus: false,
      };
      window.integrationTest = state;
      window.isTauri = true;
      mockIPC(async (command, args) => {
        state.calls.push({ command, args });
        if (command === "git_workspace_status") {
          if (state.blockStatus && args.rootPath === "/fixture/ws") {
            await new Promise(resolve => { state.statusResolvers.ws = resolve; });
          }
          return { isRepository: true, branch: args.rootPath.endsWith("/other") ? "other" : "main" };
        }
        if (command === "git_workspace_list_files") return [];
        throw new Error(`Unexpected fixture IPC: ${command}`);
      });
      const options = {
        ...state,
        addNewTab(data) {
          const tab = { id: `tab-${state.tabs.value.length}`, ...data };
          state.tabs.value.push(tab);
          state.activeTabId.value = tab.id;
        },
        handleImportWorkspace(workspace) { state.workspaces.value.push(workspace); state.activeWorkspaceId.value = workspace.id; },
        handleCreateWorkspace(name) {
          const workspace = fixtureWorkspace(`clone-${state.workspaces.value.length}`);
          workspace.name = name;
          state.workspaces.value.push(workspace);
          state.activeWorkspaceId.value = workspace.id;
          return true;
        },
        onOpenSavedRequest: request => state.opened.push(["request", request.id]),
        openFlow: id => state.opened.push(["flow", id]),
        openEnvironmentVariables: id => state.opened.push(["environment", id]),
      };
      const host = document.createElement("div");
      document.body.append(host);
      state.app = createApp({ setup() { state.api = useGitWorkspaceIntegration(options); return () => h("div"); } });
      state.app.mount(host);
    });
    await waitFor(() => page.evaluate(() => window.integrationTest.api.hasActiveGitRepository.value), "initial repository status");
    await page.evaluate(() => {
      const { api } = window.integrationTest;
      api.openGitHistory({ workspaceId: "ws", rootPath: "/fixture/ws" });
      api.openGitHistory({ workspaceId: "ws", rootPath: "/fixture/updated" });
      api.openGitFileHistory({ workspaceId: "ws", rootPath: "/fixture/ws", path: "file.txt" });
      api.openGitFileHistory({ workspaceId: "ws", rootPath: "/fixture/updated", path: "file.txt" });
      api.openGitFile({ workspaceId: "ws", rootPath: "/fixture/ws", path: "readme.md", content: "original" });
      api.openGitFile({ workspaceId: "ws", rootPath: "/fixture/updated", path: "readme.md", content: "do not overwrite" });
      for (const path of ["requests/request.creq", "flows/flow.cflow", "environments/env.cenv"]) {
        api.openGitFile({ workspaceId: "ws", rootPath: "/fixture/ws", path, content: "" });
      }
      api.openGitFile({ workspaceId: "ws", rootPath: "/fixture/ws", path: "src/file.txt", content: "text" });
      api.renameGitFile({ workspaceId: "ws", oldPath: "src", newPath: "renamed" });
      api.openGitDiff({ workspaceId: "ws", path: "file.txt", original: "before", modified: "after" });
      const diff = window.integrationTest.tabs.value.at(-1);
      diff.gitDiff.sideBySide = false;
      api.openGitDiff({ workspaceId: "ws", path: "file.txt", original: "before", modified: "new" });
    });
    const tabs = await page.evaluate(() => JSON.parse(JSON.stringify(window.integrationTest.tabs.value)));
    assert.equal(tabs.length, 5);
    assert.equal(tabs[2].markdownEditor.contents, "original");
    assert.equal(tabs[3].gitFileEditor.path, "renamed/file.txt");
    assert.equal(tabs[4].gitDiff.modified, "new");
    assert.equal(tabs[4].gitDiff.sideBySide, false);
    assert.equal(await page.evaluate(() => window.integrationTest.api.gitHistoryRefreshKey.value), 2);
    assert.deepEqual(await page.evaluate(() => window.integrationTest.opened), [["request", "request"], ["flow", "flow"], ["environment", "env"]]);
    await page.evaluate(() => {
      const state = window.integrationTest;
      state.blockStatus = true;
      state.pending = state.api.refreshActiveWorkspaceGitStatus();
    });
    await waitFor(() => page.evaluate(() => !!window.integrationTest.statusResolvers.ws), "stale status request");
    await page.evaluate(() => { window.integrationTest.activeWorkspaceId.value = "other"; });
    await waitFor(() => page.evaluate(() => window.integrationTest.api.activeWorkspaceGitStatus.value?.branch === "other"), "new workspace status");
    await page.evaluate(async () => {
      const state = window.integrationTest;
      state.statusResolvers.ws();
      await state.pending;
      state.blockStatus = false;
    });
    assert.equal(await page.evaluate(() => window.integrationTest.api.activeWorkspaceGitStatus.value.branch), "other");
    await page.evaluate(async () => {
      const state = window.integrationTest;
      await state.api.handleGitRepositoryCloned({ path: "/fixture/cloned", name: "cloned" });
    });
    assert.equal(await page.evaluate(() => window.integrationTest.workspaces.value.at(-1).projectInitialized), true);
    assert.ok((await page.evaluate(() => window.integrationTest.syncs)).length > 0);
    await page.evaluate(() => window.integrationTest.app.unmount());
    assert.deepEqual(pageErrors, []);
  } finally {
    await runtime.dispose();
  }
});
