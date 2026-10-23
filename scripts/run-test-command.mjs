import { execFileSync, spawn } from "node:child_process";
import { lstat, realpath } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const appRoot = fileURLToPath(new URL("../", import.meta.url));
const requiredRepositories = ["scripts-testes-carteiro", "tests-carteiro"];

async function assertRepository(name) {
  const repositoryPath = path.join(appRoot, name);
  let resolvedPath;

  try {
    resolvedPath = await realpath(repositoryPath);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    throw new Error(
      `Required test repository "${name}" is missing. Run "pnpm test:repositories:setup" first.`,
      { cause: error },
    );
  }

  let repositoryRoot;
  try {
    repositoryRoot = execFileSync(
      "git",
      ["-C", resolvedPath, "rev-parse", "--show-toplevel"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    ).trim();
  } catch (error) {
    throw new Error(`Required test repository "${name}" is not a valid Git repository.`, {
      cause: error,
    });
  }

  if (path.resolve(repositoryRoot) !== path.resolve(resolvedPath)) {
    throw new Error(`Required test repository "${name}" must be the root of its own Git repository.`);
  }
}

for (const repository of requiredRepositories) {
  await assertRepository(repository);
}

const [command, ...args] = process.argv.slice(2);
if (!command) {
  throw new Error("Specify the test command to run.");
}

const scriptPath = path.resolve(appRoot, command);
const repositoryPath = path.join(appRoot, command.split(path.sep)[0]);
if ((await lstat(repositoryPath)).isSymbolicLink()) {
  const child = spawn(process.execPath, [
    "--preserve-symlinks",
    "--preserve-symlinks-main",
    scriptPath,
    ...args,
  ], {
    cwd: appRoot,
    env: {
      ...process.env,
      NODE_OPTIONS: [
        process.env.NODE_OPTIONS,
        "--preserve-symlinks",
        "--preserve-symlinks-main",
      ].filter(Boolean).join(" "),
    },
    stdio: "inherit",
  });

  child.on("error", error => {
    console.error(error);
    process.exitCode = 1;
  });
  child.on("exit", code => {
    process.exitCode = code ?? 1;
  });
}
