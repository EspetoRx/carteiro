import { execFile } from "node:child_process";
import { lstat, realpath, rm, symlink } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const exec = promisify(execFile);
const appRoot = fileURLToPath(new URL("../", import.meta.url));
const parentDirectory = path.dirname(appRoot);
const repositories = [
  {
    name: "scripts-testes-carteiro",
    url: "https://github.com/EspetoRx/scripts-testes-carteiro.git",
  },
  {
    name: "tests-carteiro",
    url: "https://github.com/EspetoRx/tests-carteiro.git",
  },
];

async function git(directory, ...args) {
  const { stdout } = await exec("git", ["-C", directory, ...args]);
  return stdout.trim();
}

async function exists(filePath) {
  try {
    return await lstat(filePath);
  } catch (error) {
    if (error.code === "ENOENT") return undefined;
    throw error;
  }
}

async function prepareRepository({ name, url }) {
  const localPath = path.join(appRoot, name);
  const siblingPath = path.join(parentDirectory, name);
  const siblingStat = await exists(siblingPath);

  if (siblingStat && !siblingStat.isDirectory()) {
    throw new Error(`Expected an independent repository directory at ${siblingPath}.`);
  }

  if (!siblingStat) {
    const localStat = await exists(localPath);
    let sourcePath;
    if (localStat?.isDirectory() && !localStat.isSymbolicLink()) {
      const isGitRepository = await git(localPath, "rev-parse", "--is-inside-work-tree")
        .then(value => value === "true")
        .catch(() => false);
      if (isGitRepository) {
        const status = await git(localPath, "status", "--porcelain");
        if (status) {
          throw new Error(`${localPath} has uncommitted changes; commit or preserve them before migration.`);
        }
        const origin = await git(localPath, "remote", "get-url", "origin");
        if (origin !== url) {
          throw new Error(`${localPath} has unexpected origin ${origin}; expected ${url}.`);
        }
        sourcePath = localPath;
      }
    }

    const branch = sourcePath
      ? await git(sourcePath, "branch", "--show-current")
      : "develop";
    const cloneSource = sourcePath ?? url;
    const cloneArgs = ["clone", "--no-hardlinks", "--branch", branch, cloneSource, siblingPath];
    await exec("git", cloneArgs);
    await git(siblingPath, "remote", "set-url", "origin", url);
  }

  const repositoryRoot = await git(siblingPath, "rev-parse", "--show-toplevel");
  if (path.resolve(repositoryRoot) !== path.resolve(siblingPath)) {
    throw new Error(`${siblingPath} is not the root of its own Git repository.`);
  }
  const origin = await git(siblingPath, "remote", "get-url", "origin");
  if (origin !== url) {
    throw new Error(`${siblingPath} has unexpected origin ${origin}; expected ${url}.`);
  }

  const localStat = await exists(localPath);
  if (localStat?.isSymbolicLink()) {
    const linkedPath = await realpath(localPath);
    if (path.resolve(linkedPath) !== path.resolve(siblingPath)) {
      throw new Error(`${localPath} points to ${linkedPath}, not ${siblingPath}.`);
    }
    return;
  }
  if (localStat) {
    const isGitRepository = await git(localPath, "rev-parse", "--is-inside-work-tree")
      .then(value => value === "true")
      .catch(() => false);
    if (!isGitRepository || localStat.isSymbolicLink()) {
      throw new Error(`${localPath} is not a recognized submodule worktree; refusing to remove it.`);
    }
    const localStatus = await git(localPath, "status", "--porcelain");
    if (localStatus) {
      throw new Error(`${localPath} has uncommitted changes; refusing to remove it.`);
    }
    const siblingStatus = await git(siblingPath, "status", "--porcelain");
    if (siblingStatus) {
      throw new Error(`${siblingPath} has uncommitted changes; refusing to replace it with the submodule checkout.`);
    }
    await rm(localPath, { recursive: true });
  }

  await symlink(path.relative(appRoot, siblingPath), localPath, process.platform === "win32" ? "junction" : "dir");
  console.log(`Linked ${localPath} -> ${siblingPath}`);
}

for (const repository of repositories) {
  await prepareRepository(repository);
}
