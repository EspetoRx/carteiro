import assert from "node:assert/strict";
import { test } from "node:test";
import { exerciseSearch, selectSearchWords, searchWords } from "./search.mjs";
import { runRegression, shuffled } from "../regression-test/regression-plan.mjs";

test("numeric searches sample unique terms without replacement and validate bounds", () => {
  assert.deepEqual(selectSearchWords("3", () => 0), searchWords.slice(0, 3));
  assert.equal(new Set(selectSearchWords(String(searchWords.length))).size, searchWords.length);
  for (const input of ["0", "9007199254740992", String(searchWords.length + 1)]) {
    assert.throws(() => selectSearchWords(input));
  }
});

test("explicit queries preserve phrases, Unicode and JSON commas; reject empty terms", () => {
  assert.deepEqual(selectSearchWords(" HTTP,autenticação,release notes,HTTP "), ["HTTP", "autenticação", "release notes"]);
  assert.deepEqual(selectSearchWords('["a,b", "日本語"]'), ["a,b", "日本語"]);
  for (const input of ["", "HTTP,", "[]", "[1]", '[""]', "[invalid"]) {
    assert.throws(() => selectSearchWords(input));
  }
});

function adapter() {
  const articles = { Overview: "Carteiro HTTP", Authentication: "OAuth autenticação", Files: "JSON download" };
  let query = "";
  let title = "Overview";
  let results = Object.keys(articles);
  return {
    queries: [],
    async search(value) {
      this.queries.push(value);
      query = value;
      results = Object.keys(articles).filter(key => `${key} ${articles[key]}`.toLocaleLowerCase().includes(value.trim().toLocaleLowerCase()));
      title = results.includes(title) ? title : (results[0] ?? "");
    },
    async searchSnapshot() {
      return { query, topics: results, visible: results.length, total: 3, title, empty: !results.length };
    },
    async snapshot() { return { tabs: 2, docs: 1, title, body: articles[title] ?? "" }; },
    async clickTopic(value) { title = value; },
  };
}

test("search checks matching content, phrases, case, absent terms and clearing", async () => {
  const app = adapter();
  await exerciseSearch(app, ["HTTP", "autenticação", "not present", "  jSoN  "], () => {});
  assert.ok(app.queries.includes("carteiro-no-such-topic-9f27"));
  assert.deepEqual((await app.searchSnapshot()).topics, ["Overview", "Authentication", "Files"]);
});

test("an unfiltered search and fabricated result count cannot pass", async () => {
  const app = adapter();
  let query = "";
  app.search = async value => { query = value; };
  const state = app.searchSnapshot;
  app.searchSnapshot = async () => ({ ...await state(), query });
  await assert.rejects(exerciseSearch(app, ["HTTP"], () => {}), /An absent term must have no results/);
  app.searchSnapshot = async () => ({ ...await state(), visible: 4 });
  await assert.rejects(exerciseSearch(app, ["HTTP"], () => {}), /Expected values to be strictly equal/);
});

test("regression shuffles without mutating inputs and runs each registered scenario once", async () => {
  const original = ["about", "documentation", "future"];
  assert.deepEqual(shuffled(original, () => 0), ["documentation", "future", "about"]);
  assert.deepEqual(original, ["about", "documentation", "future"]);
  const visited = [];
  const runtime = { async dispose() {} };
  await runRegression(async () => runtime, Object.fromEntries(original.map(name => [name, async actual => {
    assert.equal(actual, runtime);
    visited.push(name);
  }])), () => {}, () => 0);
  assert.deepEqual(visited, ["documentation", "future", "about"]);
});

test("regression continues independently and does not report success after a scenario error", async () => {
  const messages = [];
  const error = new Error("Broken UI");
  let continued = false;
  const failures = await runRegression(async () => ({ async dispose() {} }), {
    broken: async () => { throw error; },
    independent: async () => { continued = true; },
  }, message => messages.push(message), limit => limit - 1);
  assert.deepEqual(failures, [{ name: "broken", phase: "scenario", error }]);
  assert.equal(continued, true);
  assert.ok(messages.some(message => message.includes("\u001b[31mNÃO PASSOU broken")));
  assert.ok(!messages.includes("PASS broken"));
  assert.ok(messages.includes("PASS independent"));
});
