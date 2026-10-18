import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { test } from "node:test";
import { createWeb } from "../about-test/about.test.mjs";
import { waitFor } from "../about-test/shared.mjs";

test("flow editor preserves steps, scripts, drag ordering, controls, results and file actions", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  const errors = [];
  const dialogs = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("dialog", async dialog => {
    dialogs.push(dialog.message());
    await dialog.dismiss();
  });
  try {
    // Keep Monaco's model/change contract without loading its remote worker assets.
    await page.route("**/node_modules/.vite/deps/@guolao_vue-monaco-editor.js*", route => route.fulfill({
      contentType: "text/javascript",
      body: `
        import { defineComponent, h } from "/node_modules/.vite/deps/vue.js";
        export const VueMonacoEditor = defineComponent({
          props: ["value"], emits: ["update:value", "change"],
          setup(props, { emit }) {
            return () => h("textarea", {
              class: "flow-test-script", value: props.value,
              onInput(event) {
                emit("update:value", event.target.value);
                emit("change", event.target.value);
              },
            });
          },
        });
      `,
    }));
    await page.reload();
    await page.evaluate(async () => {
      const { createApp, reactive, h } = await import("/node_modules/.vite/deps/vue.js");
      const { default: FlowEditor } = await import("/src/components/flows/FlowEditor.vue");
      const requests = [
        { id: "get", name: "Fetch", method: "GET", url: "https://example.test", folderId: "child", preRequestScript: "pre one", testScript: "test one", postRequestScript: "post one" },
        { id: "post", name: "Create", method: "POST", url: "https://example.test", preRequestScript: "pre two", testScript: "test two", postRequestScript: "post two" },
      ];
      const state = reactive({
        flow: {
          id: "flow", name: "Fixture", globalDelayMs: 0, createdAt: 1, updatedAt: 1,
          steps: [{ id: "step", requestId: "get", delayMs: -20, repeat: 2.8, preRequestScript: "", testScript: "", postRequestScript: "" }],
        },
        workspace: {
          id: "ws", name: "Fixture workspace", requests, environments: [],
          folders: [{ id: "parent", name: "Parent" }, { id: "child", name: "Child", parentId: "parent" }],
        },
        availableRequests: requests, currentRun: null, isRunning: false,
      });
      const events = [];
      const host = document.createElement("div");
      host.id = "flow-editor-test";
      host.style.cssText = "position:fixed;inset:0;z-index:2000000;background:var(--bg-main)";
      document.body.append(host);
      const app = createApp({
        render: () => h(FlowEditor, {
          ...state,
          "onUpdate:steps": steps => { events.push(["steps", structuredClone(steps.map(step => ({ ...step })))]); state.flow.steps = steps; },
          onExecute: () => events.push(["execute"]),
          "onPause-resume": () => events.push(["pause-resume"]),
          onStop: () => events.push(["stop"]),
          "onClear-results": () => { events.push(["clear-results"]); state.currentRun = null; },
        }),
      });
      app.mount(host);
      window.flowTest = { state, events, app };
      window.showSaveFilePicker = undefined;
    });
    const view = page.locator("#flow-editor-test");
    const cards = view.locator(".flow-step");
    const stepState = () => page.evaluate(() => window.flowTest.state.flow.steps);
    await cards.first().waitFor();
    assert.equal(await cards.first().locator(".step-delay input").inputValue(), "0");
    assert.equal(await cards.first().locator(".step-repeat input").inputValue(), "2");
    assert.match(await cards.first().locator("select").innerText(), /\/Parent\/Child\/Fetch/);
    await view.getByRole("textbox", { name: "Flow name" }).fill("Updated flow");
    await view.locator(".inline-delay input").fill("200");
    assert.equal(await page.evaluate(() => window.flowTest.state.flow.globalDelayMs), 200);
    await view.getByRole("button", { name: "Run flow", exact: true }).click();
    assert.deepEqual(await page.evaluate(() => window.flowTest.events.at(-1)), ["execute"]);
    await cards.first().locator("select").selectOption("post");
    await waitFor(async () => (await stepState())[0].preRequestScript === "pre two", "request script inheritance");
    assert.equal((await stepState())[0].postRequestScript, "post two");
    await cards.first().locator("summary").click();
    const scripts = cards.first().locator("textarea");
    assert.equal(await scripts.count(), 3);
    await scripts.nth(0).fill("custom pre");
    await scripts.nth(1).fill("custom post");
    await scripts.nth(2).fill("custom tests");
    await cards.first().locator("select").selectOption("get");
    assert.deepEqual(
      Object.values((await stepState())[0]).filter(value => typeof value === "string" && value.startsWith("custom")),
      ["custom pre", "custom tests", "custom post"],
    );
    await cards.first().locator(".step-delay input").fill("-5");
    await cards.first().locator(".step-delay input").press("Tab");
    await cards.first().locator(".step-repeat input").fill("3.7");
    await cards.first().locator(".step-repeat input").press("Tab");
    await waitFor(async () => (await stepState())[0].repeat === 3, "repeat normalization");
    assert.equal((await stepState())[0].delayMs, 0);
    await cards.first().getByRole("button", { name: "Duplicate step" }).click();
    await waitFor(async () => await cards.count() === 2, "duplicate step");
    const duplicated = await stepState();
    assert.notEqual(duplicated[0].id, duplicated[1].id);
    assert.equal(duplicated[1].preRequestScript, "custom pre");
    await cards.first().locator("summary").click();
    await view.getByRole("button", { name: "Add Step", exact: true }).click();
    await waitFor(async () => await cards.count() === 3, "add step");
    assert.equal((await stepState())[2].testScript, "test one");
    await cards.nth(1).getByRole("button", { name: "Remove step" }).click();
    await waitFor(async () => await cards.count() === 2, "remove step");
    const beforeDrag = (await stepState()).map(step => step.id);
    const handle = await cards.first().locator(".step-drag-handle").boundingBox();
    const target = await cards.last().boundingBox();
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(handle.x + handle.width / 2 + 20, handle.y + handle.height / 2 + 20, { steps: 10 });
    await view.locator(".flows-shell--dragging").waitFor();
    await page.mouse.move(target.x + 30, target.y + target.height - 5, { steps: 20 });
    await waitFor(async () => (await cards.first().locator(".step-repeat input").inputValue()) === "1", "drag sorting");
    await page.mouse.up();
    await waitFor(async () => (await stepState())[0].id === beforeDrag[1], "drag order emitted");
    assert.equal(await view.locator(".flows-shell--dragging").count(), 0);

    await page.evaluate(() => {
      const { state } = window.flowTest;
      state.isRunning = true;
      state.currentRun = {
        flowId: "flow", status: "running", currentStepId: state.flow.steps[0].id,
        results: [
          {
            stepId: state.flow.steps[0].id, requestId: "get", durationMs: 12.4,
            response: { status: 200, status_text: "OK", elapsed_ms: 12, headers: { "content-type": "text/plain" }, body: "response payload" },
            testResult: { assertions: [{ name: "ok", passed: true }], durationMs: 1 },
            postRequestResult: { assertions: [{ name: "post assertion", passed: false, message: "details" }], durationMs: 1, logs: ["post log"] },
          },
          { stepId: state.flow.steps[0].id, requestId: "missing", durationMs: 2, error: "Request failed" },
          {
            stepId: "binary", requestId: "post", durationMs: 3,
            response: { status: 200, status_text: "OK", elapsed_ms: 3, headers: { "content-type": "application/octet-stream" }, body: "", is_binary: true, body_base64: "AQID", body_size: 3 },
          },
        ],
      };
    });
    const results = view.locator(".flow-step-output-card");
    await waitFor(async () => await results.count() === 3, "execution results");
    assert.equal(await view.getByRole("button", { name: "Run flow", exact: true }).isDisabled(), true);
    await view.getByRole("button", { name: "Hold", exact: true }).click();
    assert.deepEqual(await page.evaluate(() => window.flowTest.events.at(-1)), ["pause-resume"]);
    await page.evaluate(() => { window.flowTest.state.currentRun.status = "paused"; });
    await view.getByRole("button", { name: "Resume", exact: true }).click();
    await view.getByRole("button", { name: "Stop", exact: true }).click();
    assert.deepEqual(await page.evaluate(() => window.flowTest.events.at(-1)), ["stop"]);
    assert.equal(await cards.first().evaluate(el => el.classList.contains("running")), true);
    assert.match(await results.first().innerText(), /response payload/);
    assert.match(await results.first().innerText(), /Tests passed: 1/);
    assert.match(await results.first().innerText(), /FAIL:\s*post assertion/);
    assert.match(await results.first().innerText(), /post log/);
    assert.match(await results.nth(1).innerText(), /#repeat 2/);
    assert.equal(await results.nth(1).evaluate(el => el.classList.contains("error-highlight")), true);
    assert.match(await results.last().innerText(), /3 B/);
    assert.match(await results.last().locator(".flow-binary-file-label").innerText(), /binary response/);
    await page.evaluate(() => {
      window.flowTest.state.currentRun.results[2].response.headers["content-type"] = "image/png";
    });
    await results.last().locator(".flow-binary-preview img").waitFor();
    assert.match(await results.last().locator("img").getAttribute("src"), /^data:image\/png;base64,/);
    await page.evaluate(() => {
      window.flowTest.state.currentRun.results[2].response.headers["content-type"] = "application/pdf";
    });
    await results.last().locator(".flow-binary-preview iframe").waitFor();
    assert.match(await results.last().locator("iframe").getAttribute("src"), /^data:application\/pdf;base64,/);

    async function downloaded(action) {
      const pending = page.waitForEvent("download");
      await action();
      const download = await pending;
      return { name: download.suggestedFilename(), text: await fs.readFile(await download.path(), "utf8") };
    }
    const saved = await downloaded(() => view.getByRole("button", { name: "Save flow results", exact: true }).click());
    assert.equal(saved.name, "Updated flow-results.json");
    assert.equal(JSON.parse(saved.text).results.length, 3);
    const exported = await downloaded(() => view.getByRole("button", { name: "Export flow", exact: true }).click());
    assert.equal(exported.name, "Updated flow.cflw");
    assert.deepEqual(JSON.parse(exported.text).steps, await stepState());
    const response = await downloaded(() => results.first().getByRole("button", { name: "Download response" }).click());
    assert.equal(response.text, "response payload");
    await page.evaluate(() => {
      window.flowTest.cancelled = 0;
      window.showSaveFilePicker = async () => {
        window.flowTest.cancelled++;
        throw new DOMException("Cancelled", "AbortError");
      };
    });
    await view.getByRole("button", { name: "Save flow results", exact: true }).click();
    await waitFor(() => page.evaluate(() => window.flowTest.cancelled === 1), "save cancellation");
    await view.getByRole("button", { name: "Export flow", exact: true }).click();
    await waitFor(() => page.evaluate(() => window.flowTest.cancelled === 2), "export cancellation");
    await page.evaluate(() => {
      window.showSaveFilePicker = async () => { throw new Error("fixture save failure"); };
    });
    await view.getByRole("button", { name: "Save flow results", exact: true }).click();
    await waitFor(() => dialogs.some(text => text.includes("Could not save flow results: fixture save failure")), "save error notification");
    await view.getByRole("button", { name: "Clear run results", exact: true }).click();
    await view.locator(".flows-empty").waitFor();
    assert.equal(await view.getByRole("button", { name: "Save flow results", exact: true }).count(), 0);
    await page.evaluate(() => {
      window.flowTest.state.flow = { id: "empty", name: "Empty", globalDelayMs: 0, steps: [], createdAt: 2, updatedAt: 2 };
      window.flowTest.state.availableRequests = [];
    });
    await view.locator(".flow-drop-hint").waitFor();
    await view.getByRole("button", { name: "Add Step", exact: true }).click();
    await waitFor(async () => (await stepState()).length === 1, "empty request catalog");
    assert.equal((await stepState())[0].requestId, "");
    await page.evaluate(() => window.flowTest.app.unmount());
    assert.equal(await page.evaluate(() => document.body.classList.contains("flows-dragging")), false);
    assert.deepEqual(errors, []);
  } finally {
    await runtime.dispose();
  }
});
