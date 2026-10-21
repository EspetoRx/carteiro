import { test } from "node:test";
import assert from "node:assert/strict";
import { createWeb } from "../../about-test/about.test.mjs";
import { createEnvironmentAdapter, exerciseEnvironments } from "../scenario.mjs";

test("Environment AppHeader and shortcuts exercise variables, CRUD, conflicts, empty selection and layout", async () => {
  const runtime = await createWeb();
  let draw = 0;
  try {
    await exerciseEnvironments(createEnvironmentAdapter(runtime), { "delete-how-many-environments": 2 },
      console.log, size => draw++ % size);
  } finally {
    await runtime.dispose();
  }
});

test("Environment imports and name conflicts succeed when every eligible action uses its keyboard shortcut", async () => {
  const runtime = await createWeb();
  try {
    await exerciseEnvironments(createEnvironmentAdapter(runtime), {}, console.log, size => size - 1);
  } finally {
    await runtime.dispose();
  }
});

test("Environment state protects duplicate variables, preserves script updates and persists deleting the last environment", async () => {
  const runtime = await createWeb();
  try {
    const result = await runtime.page.evaluate(async () => {
      const { nextTick } = await import("/node_modules/.vite/deps/vue.js");
      const { useEnvironments } = await import("/src/composables/environments/useEnvironments.ts");
      const api = useEnvironments();
      const id = api.activeEnvId.value;
      const added = api.addVariableToEnvironment(id, " fixture ", "original");
      const duplicate = api.addVariableToEnvironment(id, "fixture ", "overwrite");
      const original = api.getEnvironmentVariable("fixture");
      const caseDistinct = api.addVariableToEnvironment(id, "Fixture", "case-sensitive");
      api.setEnvironmentVariable("fixture", "script update");
      const resolved = api.resolveVariables("{{fixture}} / {{Fixture}}");
      for (const environment of [...api.environments.value]) api.deleteEnvironment(environment.id);
      await nextTick();
      return {
        added, duplicate, original, caseDistinct, resolved,
        count: api.environments.value.length, activeId: api.activeEnvId.value,
        persisted: localStorage.getItem("carteiro_active_env_id"),
        remaining: JSON.parse(localStorage.getItem("carteiro_environments")),
      };
    });
    assert.deepEqual(result, {
      added: true, duplicate: false, original: "original", caseDistinct: true,
      resolved: "script update / case-sensitive", count: 0, activeId: "", persisted: "", remaining: [],
    });
    await runtime.page.reload();
    const adapter = createEnvironmentAdapter(runtime);
    const state = await adapter.snapshot();
    assert.deepEqual(state.environments, []);
    assert.equal(state.activeId, "");
    assert.deepEqual(await adapter.variables(), []);
    const menu = await adapter.menuStates();
    for (const action of ["add-variable", "next-environment", "previous-environment",
      "export-active-environment", "export-environment-any", "delete-active-environment", "delete-environment-any"]) {
      assert.equal(menu[action].disabled, true, `Empty environment list disables ${action}`);
    }
  } finally {
    await runtime.dispose();
  }
});
