import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

export const fixtureVariables = [
  { key: "baseUrl", value: "https://example.invalid/environment-fixture", enabled: true, show: true },
  { key: "disabled", value: "synthetic-only", enabled: false, show: true },
  { key: "empty", value: "", enabled: true, show: true },
];

export async function createEnvironmentFixtures() {
  const directory = await mkdtemp(path.join(tmpdir(), "carteiro-environments-test-"));
  let sequence = 0;
  return {
    directory,
    async importFile(name) {
      const file = path.join(directory, `import-${sequence++}.cenv`);
      await writeFile(file, JSON.stringify({ name, variables: fixtureVariables }));
      return file;
    },
    output: () => path.join(directory, `export-${sequence++}.cenv`),
    dispose: () => rm(directory, { recursive: true, force: true }),
  };
}
