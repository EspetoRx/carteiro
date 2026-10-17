import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));

export function syncVersion(root = projectRoot) {
  const { version } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
  const numeric = "(0|[1-9]\\d*)";
  const prerelease = "(?:0|[1-9]\\d*|\\d*[a-zA-Z-][0-9a-zA-Z-]*)";
  const semver = new RegExp(
    `^${numeric}\\.${numeric}\\.${numeric}(?:-${prerelease}(?:\\.${prerelease})*)?(?:\\+[0-9a-zA-Z-]+(?:\\.[0-9a-zA-Z-]+)*)?$`,
  );
  if (typeof version !== "string" || !semver.test(version)) {
    throw new Error("package.json must contain a valid SemVer version.");
  }

  const cargoPath = path.join(root, "src-tauri", "Cargo.toml");
  const cargo = readFileSync(cargoPath, "utf8");
  const packageSection = /(\[package\](?:(?!^\[)[\s\S])*?^version\s*=\s*")[^"]+(")/m;
  if (!packageSection.test(cargo)) {
    throw new Error("Cannot find the package version in src-tauri/Cargo.toml.");
  }
  const readmePath = path.join(root, "README.md");
  const readme = readFileSync(readmePath, "utf8");
  const badge = /Version-[^"]+-blue\?logo=semver&logoColor=white" alt="Versão [^"]+"/;
  const table = /\| Recurso \| Desktop \| Web [^|]+\|/;
  if (!badge.test(readme) || !table.test(readme)) {
    throw new Error("Cannot find the current version badge or support table in README.md.");
  }

  const updatedCargo = cargo.replace(packageSection, (_, prefix, suffix) => `${prefix}${version}${suffix}`);
  const updatedReadme = readme
    .replace(badge, `Version-${version.replaceAll("-", "--")}-blue?logo=semver&logoColor=white" alt="Versão ${version}"`)
    .replace(table, `| Recurso | Desktop | Web ${version} |`);
  if (cargo !== updatedCargo) writeFileSync(cargoPath, updatedCargo);
  if (readme !== updatedReadme) writeFileSync(readmePath, updatedReadme);
  return version;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(`Project version synchronized: ${syncVersion()}`);
}
