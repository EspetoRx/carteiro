import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import { waitFor } from "../about-test/shared.mjs";

export function randomTopics(topics, count, currentTitle, draw = randomInt) {
  const available = [...new Set(topics)].filter(title => title !== currentTitle);
  if (available.length < count) {
    throw new Error(`Requested ${count} different topics, but only ${available.length} are available.`);
  }
  const selected = [];
  while (selected.length < count) selected.push(available.splice(draw(available.length), 1)[0]);
  return selected;
}

export async function exerciseDocumentation(adapter, count, log = console.log, onDownloadables) {
  for (const reason of adapter.unsupportedMethods ?? []) log(`SKIP ${reason}`);
  await adapter.removeDocumentationTab();
  const before = await adapter.snapshot();
  await adapter.open("header");
  await adapter.waitForArticle();
  const opened = await adapter.snapshot();
  assert.equal(opened.tabs, before.tabs + 1, "Documentation must open in a new tab.");
  assert.equal(opened.docs, 1, "Exactly one DOC tab must exist.");
  assert.ok(opened.title && opened.body, "The documentation article must contain a title and content.");
  let expectedTabs = opened.tabs;

  const selected = randomTopics(await adapter.topics(), count, opened.title);
  let previous = opened;
  for (const topic of selected) {
    await adapter.clickTopic(topic);
    let current;
    await waitFor(async () => {
      current = await adapter.snapshot();
      return current.title === topic && current.body !== previous.body;
    }, `documentation content for ${topic}`);
    assert.equal(current.tabs, expectedTabs, "Navigating topics must not create extra tabs.");
    assert.equal(current.docs, 1);
    assert.ok(current.body.trim().length > 0);
    log(`PASS topic: ${previous.title} -> ${current.title} (article content changed)`);
    if (topic === "Downloadables" && onDownloadables) {
      await onDownloadables();
      await adapter.open("header");
      await adapter.clickTopic(topic);
      await adapter.waitForArticle();
      expectedTabs = (await adapter.snapshot()).tabs;
    }
    previous = current;
  }

  for (const method of adapter.documentationMethods) {
    await adapter.removeDocumentationTab();
    const closed = await adapter.snapshot();
    await adapter.open(method);
    await adapter.waitForArticle();
    const fresh = await adapter.snapshot();
    assert.equal(fresh.tabs, closed.tabs + 1, `${method} must open documentation in a new tab.`);
    assert.equal(fresh.docs, 1);
    await adapter.open(method);
    await adapter.waitForArticle();
    const current = await adapter.snapshot();
    assert.equal(current.tabs, fresh.tabs, "Reopening documentation must reuse its DOC tab.");
    assert.equal(current.docs, 1);
    log(`PASS Documentation: ${method}, new DOC tab created and then reused.`);
  }
  for (const method of adapter.releaseMethods) {
    await adapter.removeDocumentationTab();
    await adapter.open("header");
    await adapter.waitForArticle();
    const beforeRelease = await adapter.snapshot();
    await adapter.openRelease(method);
    await adapter.waitForRelease();
    const current = await adapter.snapshot();
    assert.equal(current.tabs, beforeRelease.tabs, "Release Notes must reuse the documentation tab.");
    assert.equal(current.docs, 1);
    assert.notEqual(current.title, beforeRelease.title, "Release Notes must change the article title.");
    assert.notEqual(current.body, beforeRelease.body, "Release Notes must change the article content.");
    log(`PASS Release Notes: ${method}, DOC tab reused.`);
  }
}
