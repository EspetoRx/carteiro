import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const exec = promisify(execFile);
export function workspaceFixture(name) {
  return {
    id: `fixture-${name}`, name, folders: [], requests: [], flows: [],
    environments: [{ id: `env-${name}`, name: `Environment ${name}`, variables: [
      { id: "variable", key: "fixture", value: name, enabled: true },
    ] }], activeEnvId: `env-${name}`,
  };
}

export async function createWorkspaceFixtures() {
  const directory = await mkdtemp(path.join(tmpdir(), "carteiro-workspaces-test-"));
  try {
    const repository = path.join(directory, "source");
    await mkdir(repository);
    await exec("git", ["init", repository]);
    await writeFile(path.join(repository, "README.md"), "# Synthetic workspace test repository\n");
    await exec("git", ["-C", repository, "add", "."]);
    await exec("git", ["-C", repository, "-c", "user.name=Carteiro Test", "-c", "user.email=test@example.invalid",
      "-c", "commit.gpgsign=false", "commit", "-m", "Local test fixture"]);
    const occupied = path.join(directory, "occupied");
    await mkdir(occupied);
    await writeFile(path.join(occupied, "keep.txt"), "nonempty");
    return {
      directory, repository, occupied,
      async importFile(name) {
        const file = path.join(directory, `${name}.cwsk`);
        await writeFile(file, JSON.stringify(workspaceFixture(name)));
        return file;
      },
      output(name) { return path.join(directory, `${name}.cwsk`); },
      dispose: () => rm(directory, { recursive: true, force: true }),
    };
  } catch (error) {
    await rm(directory, { recursive: true, force: true });
    throw error;
  }
}
