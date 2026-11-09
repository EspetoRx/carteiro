import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import test from "node:test";
import { getIconData } from "@iconify/utils";
import { iconCollections, iconMappings } from "./icon-pack-mapping.mjs";
import { extraIconCollections, extraIconMappings } from "./extra-icon-mappings.mjs";
import { retroIconCollections, retroIconMappings } from "./retro-icon-mappings.mjs";
import { tangoIconMappings } from "./tango-icon-mappings.mjs";
import { oxygenIconMappings } from "./oxygen-icon-mappings.mjs";
import { gnomeIconMappings } from "./gnome-icon-mappings.mjs";
import { win95IconMappings } from "./win95-icon-mappings.mjs";

const require = createRequire(import.meta.url);

async function sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(entries.map(async (entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(vue|ts|js)$/.test(entry.name) ? [path] : [];
  }));
  return files.flat();
}

test("Windows 95 inspired icons are present and map to application icons", async () => {
  for (const [component, path] of Object.entries(win95IconMappings)) {
    assert.ok(component in iconMappings, component);
    const data = await readFile(`src/assets/icons/win95/${path}.svg`, "utf8");
    assert.match(data, /<svg\b/);
    assert.match(data, /viewBox="0 0 16 16"/);
  }
});

test("all Phosphor icons used by the app have mappings", async () => {
  const used = new Set();
  for (const file of await sourceFiles("src")) {
    const source = await readFile(file, "utf8");
    for (const match of source.matchAll(/import\s*\{([^}]+)\}\s*from\s*["']@phosphor-icons\/vue["']/gs)) {
      for (const item of match[1].split(",")) {
        const name = item.trim().split(/\s+as\s+/)[0];
        if (name) used.add(name);
      }
    }
  }
  assert.ok(used.size > 0);
  assert.deepEqual([...used].filter((name) => !(name in iconMappings)), []);
});

test("every mapping resolves locally in every icon package", () => {
  const collections = Object.values({ ...iconCollections, ...extraIconCollections, ...retroIconCollections });
  const sets = collections.map((name) =>
    require(`@iconify-json/${name}/icons.json`),
  );
  for (const [component, variants] of Object.entries(iconMappings)) {
    const allVariants = [...variants, ...(extraIconMappings[component] ?? []), ...(retroIconMappings[component] ?? [])];
    assert.equal(allVariants.length, collections.length, component);
    allVariants.forEach((name, index) => {
      assert.ok(getIconData(sets[index], name), `${component}: ${collections[index]}:${name}`);
    });

  }
});

for (const [pack, mappings] of Object.entries({ tango: tangoIconMappings, oxygen: oxygenIconMappings, gnome: gnomeIconMappings })) {
  test(`${pack} mappings refer to existing application icons and valid local PNGs`, async () => {
    for (const [component, path] of Object.entries(mappings)) {
      assert.ok(component in iconMappings, component);
      const data = await readFile(`src/assets/icons/${pack}/${path}.png`);
      assert.deepEqual([...data.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], path);
      assert.equal(data.readUInt32BE(16), 32, path);
      assert.equal(data.readUInt32BE(20), 32, path);
    }
  });
}
