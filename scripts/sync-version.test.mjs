import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { syncVersion } from "./sync-version.mjs";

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
  syncVersion(root);
  assert.equal(readFileSync(path.join(root, "src-tauri", "Cargo.toml"), "utf8"), cargo);
  assert.equal(readFileSync(path.join(root, "README.md"), "utf8"), readme);
});

test("prerelease and build versions are preserved and badge hyphens are escaped", (t) => {
  const root = fixture(t, "2.0.0-beta.1+build.42");
  assert.equal(syncVersion(root), "2.0.0-beta.1+build.42");
  assert.match(
    readFileSync(path.join(root, "README.md"), "utf8"),
    /Version-2\.0\.0--beta\.1\+build\.42-blue/,
  );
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
