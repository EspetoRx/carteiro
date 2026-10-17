import assert from "node:assert/strict";
import { randomTopics } from "./scenario.mjs";
import { waitFor } from "../about-test/shared.mjs";

export const searchWords = [
  "Carteiro", "HTTP", "JSON", "OAuth", "script", "workspace", "cookie",
  "header", "download", "proxy", "GraphQL", "WebSocket",
  "carteiro-no-such-topic-9f27", "zzzxxyy-documentation-absent",
];

export function selectSearchWords(value = "5", draw) {
  if (/^\d+$/.test(value)) {
    const count = Number(value);
    if (!Number.isSafeInteger(count) || count < 1) throw new Error("--search-for-words must be positive.");
    return randomTopics(searchWords, count, "", draw);
  }
  const words = value.startsWith("[") ? JSON.parse(value) : value.split(",");
  if (!Array.isArray(words) || words.some(word => typeof word !== "string" || !word.trim())) {
    throw new Error("--search-for-words expects a count, comma-separated terms, or a JSON array of strings.");
  }
  if (!words.length) throw new Error("Provide at least one search term.");
  return [...new Set(words.map(word => word.trim()))];
}

export async function exerciseSearch(adapter, words, log = console.log, onDownloadables) {
  await adapter.search("");
  const baseline = await adapter.searchSnapshot();
  assert.ok(baseline.topics.length > 0, "Search requires documentation topics.");
  assert.equal(baseline.visible, baseline.total);
  assert.equal(baseline.visible, baseline.topics.length);
  let tabs = await adapter.snapshot();
  // Controls ensure that a broken/no-op filter cannot pass arbitrary user queries.
  const queries = [...new Set([baseline.topics[0], "carteiro-no-such-topic-9f27", ...words])];
  for (const query of queries) {
    await adapter.search(query);
    let state;
    await waitFor(async () => {
      state = await adapter.searchSnapshot();
      return state.query === query && state.visible === state.topics.length &&
        (state.visible ? state.topics.includes(state.title) : state.empty);
    }, `search results for ${JSON.stringify(query)}`);
    assert.equal(state.total, baseline.total, "Search must preserve the total topic count.");
    assert.ok(state.topics.every(title => baseline.topics.includes(title)), "Search must not invent topics.");
    const titleMatches = baseline.topics.filter(title => title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
    for (const title of titleMatches) assert.ok(state.topics.includes(title), `Search omitted matching title: ${title}`);
    if (query === "carteiro-no-such-topic-9f27" || query === "zzzxxyy-documentation-absent") {
      assert.equal(state.visible, 0, "An absent term must have no results.");
    }
    if (["carteiro", "http", "json"].includes(query.trim().toLocaleLowerCase())) {
      assert.ok(state.visible > 0, `Known documentation term must return results: ${query}`);
    }
    if (state.visible) {
      assert.equal(state.empty, false);
      const topic = state.topics.at(-1);
      await adapter.clickTopic(topic);
      await waitFor(async () => (await adapter.snapshot()).title === topic, `search result article ${topic}`);
      assert.ok((await adapter.snapshot()).body.trim(), "A search result must open article content.");
    } else {
      assert.equal(state.title, "", "An empty search must hide the old article.");
      assert.ok(state.empty, "An empty search must display its empty state.");
    }
    assert.equal((await adapter.snapshot()).tabs, tabs.tabs, "Searching must not create tabs.");
    log(`PASS search ${JSON.stringify(query)}: ${state.visible}/${state.total} topics`);
    if (state.topics.at(-1) === "Downloadables" && onDownloadables) {
      await onDownloadables();
      await adapter.open("header");
      tabs = await adapter.snapshot();
    }
    await adapter.search("");
    const restored = await adapter.searchSnapshot();
    assert.deepEqual(restored.topics, baseline.topics, "Clearing search must restore all topics.");
    assert.equal(restored.visible, baseline.total);
    assert.equal(restored.empty, false);
  }
}
