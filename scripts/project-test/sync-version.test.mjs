import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { syncVersion } from "../sync-version.mjs";
import { createWeb } from "../about-test/about.test.mjs";

function fixture(t, version) {
  const root = mkdtempSync(path.join(tmpdir(), "carteiro-version-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(path.join(root, "src-tauri"));
  writeFileSync(path.join(root, "package.json"), JSON.stringify({ version }));
  writeFileSync(
    path.join(root, "src-tauri", "Cargo.toml"),
    '[package]\nname = "carteiro"\nversion = "1.3.0"\n\n[dependencies]\nserde = { version = "1" }\n',
  );
  writeFileSync(
    path.join(root, "src-tauri", "tauri.conf.json"),
    JSON.stringify({ version: "1.3.0", productName: "Carteiro", bundle: { active: true } }),
  );
  writeFileSync(
    path.join(root, "src-tauri", "Cargo.lock"),
    'version = 4\n\n[[package]]\nname = "carteiro"\nversion = "1.3.0"\ndependencies = ["serde"]\n\n[[package]]\nname = "serde"\nversion = "1.0.0"\n',
  );
  writeFileSync(
    path.join(root, "RELEASE_NOTES.md"),
    "# Carteiro 1.3.0\n\n## Versão 1.3.0 — 14 de outubro de 2026\n\nHistórico 1.3.0.\n",
  );
  writeFileSync(
    path.join(root, "README.md"),
    '<img src="https://img.shields.io/badge/Version-1.3.0-blue?logo=semver&logoColor=white" alt="Versão 1.3.0" />\n| Recurso | Desktop | Web 1.3.0 |\n## Novidades da versão 1.3.0\n',
  );
  return root;
}

test("changing only package.json synchronizes current versions, preserving history and dependencies", (t) => {
  const root = fixture(t, "2.4.6");
  assert.equal(syncVersion(root), "2.4.6");
  const cargo = readFileSync(path.join(root, "src-tauri", "Cargo.toml"), "utf8");
  const readme = readFileSync(path.join(root, "README.md"), "utf8");
  assert.match(cargo, /version = "2\.4\.6"/);
  assert.match(cargo, /serde = \{ version = "1" \}/);
  assert.match(readme, /Version-2\.4\.6-blue/);
  assert.match(readme, /alt="Versão 2\.4\.6"/);
  assert.match(readme, /\| Web 2\.4\.6 \|/);
  assert.match(readme, /## Novidades da versão 1\.3\.0/);
  assert.deepEqual(JSON.parse(readFileSync(path.join(root, "src-tauri/tauri.conf.json"), "utf8")), {
    version: "../package.json", productName: "Carteiro", bundle: { active: true },
  });
  const lock = readFileSync(path.join(root, "src-tauri/Cargo.lock"), "utf8");
  assert.match(lock, /name = "carteiro"\nversion = "2\.4\.6"/);
  assert.match(lock, /name = "serde"\nversion = "1\.0\.0"/);
  const notes = readFileSync(path.join(root, "RELEASE_NOTES.md"), "utf8");
  assert.match(notes, /^# Carteiro 2\.4\.6\n/);
  assert.match(notes, /## Versão 1\.3\.0 — 14 de outubro de 2026\n\nHistórico 1\.3\.0/);
  const files = ["src-tauri/Cargo.toml", "src-tauri/Cargo.lock", "src-tauri/tauri.conf.json", "README.md", "RELEASE_NOTES.md"];
  const before = files.map(file => readFileSync(path.join(root, file), "utf8"));
  syncVersion(root);
  assert.deepEqual(files.map(file => readFileSync(path.join(root, file), "utf8")), before);
});

test("version synchronization preserves the aligned README support table", (t) => {
  const root = fixture(t, "2.4.6");
  const readmePath = path.join(root, "README.md");
  const alignedTable = [
    "| Recurso                                                | Desktop                         | Web 1.3.0                                              |",
    "| ------------------------------------------------------ | ------------------------------- | ------------------------------------------------------ |",
  ].join("\n");
  writeFileSync(readmePath, readFileSync(readmePath, "utf8").replace(
    "| Recurso | Desktop | Web 1.3.0 |",
    alignedTable,
  ));

  syncVersion(root);

  const readme = readFileSync(readmePath, "utf8");
  assert.match(readme, /\| Recurso\s+\| Desktop\s+\| Web 2\.4\.6\s+\|/);
  assert.match(readme, /^\| ------------------------------------------------------ \| ------------------------------- \| ------------------------------------------------------ \|$/m);
});

test("prerelease and build versions are preserved and badge hyphens are escaped", (t) => {
  const root = fixture(t, "2.0.0-beta.1+build.42");
  assert.equal(syncVersion(root), "2.0.0-beta.1+build.42");
  assert.match(
    readFileSync(path.join(root, "README.md"), "utf8"),
    /Version-2\.0\.0--beta\.1\+build\.42-blue/,
  );
  assert.match(readFileSync(path.join(root, "RELEASE_NOTES.md"), "utf8"), /^# Carteiro 2\.0\.0-beta\.1\+build\.42\n/);
  assert.match(readFileSync(path.join(root, "src-tauri/Cargo.lock"), "utf8"), /name = "carteiro"\nversion = "2\.0\.0-beta\.1\+build\.42"/);
});

test("invalid versions fail without modifying derived files", (t) => {
  for (const version of [undefined, 2, "invalid", "01.2.3", "1.2.3-01", "1.2", ""]) {
    const root = fixture(t, version);
    assert.throws(() => syncVersion(root), /valid SemVer/);
    assert.match(readFileSync(path.join(root, "src-tauri", "Cargo.toml"), "utf8"), /version = "1\.3\.0"/);
  }
});

test("missing synchronization targets fail explicitly before writing files", (t) => {
  const root = fixture(t, "2.0.0");
  writeFileSync(path.join(root, "README.md"), "No current version indicators");
  assert.throws(() => syncVersion(root), /current version badge or support table/);
  assert.match(readFileSync(path.join(root, "src-tauri", "Cargo.toml"), "utf8"), /version = "1\.3\.0"/);
  writeFileSync(
    path.join(root, "src-tauri", "Cargo.toml"),
    '[package]\nname = "carteiro"\n[dependencies.example]\nversion = "1.0.0"\n',
  );
  assert.throws(() => syncVersion(root), /package version/);
});

test("missing optional Cargo.lock is not created", (t) => {
  const root = fixture(t, "2.0.0");
  rmSync(path.join(root, "src-tauri/Cargo.lock"));
  assert.equal(syncVersion(root), "2.0.0");
  assert.throws(() => readFileSync(path.join(root, "src-tauri/Cargo.lock")), { code: "ENOENT" });
});

test("Windows line endings and unrelated lockfile packages are preserved", (t) => {
  const root = fixture(t, "2.0.0");
  const files = ["src-tauri/Cargo.lock", "RELEASE_NOTES.md"];
  for (const file of files) {
    const filename = path.join(root, file);
    writeFileSync(filename, readFileSync(filename, "utf8").replaceAll("\n", "\r\n"));
  }
  syncVersion(root);
  assert.match(readFileSync(path.join(root, "RELEASE_NOTES.md"), "utf8"), /^# Carteiro 2\.0\.0\r\n/);
  const lock = readFileSync(path.join(root, "src-tauri/Cargo.lock"), "utf8");
  assert.match(lock, /name = "carteiro"\r\nversion = "2\.0\.0"/);
  assert.match(lock, /name = "serde"\r\nversion = "1\.0\.0"/);
});

test("invalid release, Tauri and lockfile targets fail before any file is changed", (t) => {
  for (const [file, content, message] of [
    ["RELEASE_NOTES.md", "Missing title", /current release title/],
    ["src-tauri/tauri.conf.json", "{}", /application version/],
    ["src-tauri/tauri.conf.json", "{invalid", /JSON/],
    ["src-tauri/Cargo.lock", '[[package]]\nname = "other"\nversion = "1.0.0"\n', /carteiro package version/],
  ]) {
    const root = fixture(t, "2.0.0");
    writeFileSync(path.join(root, file), content);
    const files = ["src-tauri/Cargo.toml", "src-tauri/Cargo.lock", "src-tauri/tauri.conf.json", "README.md", "RELEASE_NOTES.md"];
    const before = files.map(file => readFileSync(path.join(root, file), "utf8"));
    assert.throws(() => syncVersion(root), message);
    assert.deepEqual(files.map(file => readFileSync(path.join(root, file), "utf8")), before);
  }
});

test("About and generated User-Agent display the package version through Vite", async () => {
  const version = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")).version;
  const runtime = await createWeb();
  try {
    await runtime.click("menu");
    await runtime.click("about");
    await runtime.assertOpen();
    assert.equal(await runtime.page.locator(".about-version").innerText(), `Version ${version}`);
    const userAgent = await runtime.page.evaluate(async () => {
      const { ref, effectScope } = await import("/node_modules/.vite/deps/vue.js");
      const { useRequestHeaders } = await import("/src/composables/requests/request/useRequestHeaders.ts");
      const scope = effectScope();
      try {
        const headerParams = ref([]);
        scope.run(() => useRequestHeaders(
          { method: "GET", url: "https://example.test" },
          { headerParams, auth: ref({ type: "none" }), reqBody: ref(""), queryParams: ref([]) },
          ref("json"),
          ref({}),
        ));
        return headerParams.value.find(header => header.key === "User-Agent")?.value;
      } finally {
        scope.stop();
      }
    });
    assert.equal(userAgent, `Carteiro/${version}`);
  } finally {
    await runtime.dispose();
  }
});
