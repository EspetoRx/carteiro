import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";

export async function createFlowFixtures() {
  const directory = await mkdtemp(path.join(tmpdir(), "carteiro-flows-test-"));
  return {
    directory,
    async importFile(index) {
      const flow = {
        id: `fixture-flow-${randomUUID()}`,
        name: `Imported Flow ${index}`,
        globalDelayMs: 0,
        steps: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      const file = path.join(directory, `import-flow-${index}.cflw`);
      await writeFile(file, JSON.stringify(flow, null, 2), "utf8");
      return { file, flow };
    },
    output(index) {
      return path.join(directory, `export-flow-${index}.cflw`);
    },
    async dispose() {
      await rm(directory, { recursive: true, force: true });
    },
  };
}
