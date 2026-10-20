# Project structure and version tests

These tests protect repository-wide conventions and release metadata. The
version synchronizer uses temporary fixtures for mutation tests, and the
application display check uses a local Vite/Chromium runtime.

## Run

```sh
node --test scripts/project-test
pnpm sync:version
```

`pnpm sync:version` writes derived version metadata if needed. Use the test
command for a non-destructive verification before invoking it on a release.

## `source-structure.test.mjs`

Three tests verify that:

1. `src/components` contains no standalone `.ts` modules.
2. TypeScript under `composables`, `utils`, and `types` belongs to a known
   application area, and composables use the `useX` naming convention.
3. Relative imports/exports, Vue imports, lazy `import()`, `import.meta.glob`,
   and component style sources resolve after file moves.
4. The scan actually covers the source tree (more than 500 references are
   checked), so a vacuous empty scan cannot pass.

The parser uses TypeScript and Vue SFC syntax trees instead of matching import
text with a brittle regular expression.

## `sync-version.test.mjs`

Eight tests cover the synchronizer:

- Changing only `package.json` updates Cargo metadata, Tauri configuration,
  current README badges/support rows, release-note heading, and the Carteiro
  package in `Cargo.lock`, while preserving dependencies and historical notes.
- SemVer prerelease/build metadata is preserved and badge hyphens are escaped.
- Missing, malformed, or non-SemVer package versions fail without writes.
- Missing/invalid README or Cargo targets fail before modifying other files.
- An optional missing `Cargo.lock` stays missing.
- Windows CRLF line endings and unrelated lockfile packages are preserved.
- Invalid release title, Tauri JSON/version, and Cargo.lock package entries
  leave all files unchanged.
- The About dialog and generated `User-Agent` both expose the package version
  injected by Vite.

Example:

```text
ℹ tests 8
ℹ pass 8
ℹ fail 0
```

Fixture changes are made under the operating-system temporary directory and
removed after each test. The display test reads the repository version but does
not synchronize or modify repository files.
