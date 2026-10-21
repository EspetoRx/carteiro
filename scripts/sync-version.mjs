import { existsSync, readFileSync, writeFileSync } from "node:fs";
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

  const updates = [];
  function update(file, transform) {
    const filename = path.join(root, file);
    const original = readFileSync(filename, "utf8");
    const content = transform(original);
    if (original !== content) updates.push({ filename, content });
  }

  const packageSection = /(\[package\](?:(?!^\[)[\s\S])*?^version\s*=\s*")[^"]+(")/m;
  update("src-tauri/Cargo.toml", cargo => {
    if (!packageSection.test(cargo)) {
      throw new Error("Cannot find the package version in src-tauri/Cargo.toml.");
    }
    return cargo.replace(packageSection, (_, prefix, suffix) => `${prefix}${version}${suffix}`);
  });
  update("src-tauri/tauri.conf.json", content => {
    const config = JSON.parse(content);
    if (typeof config.version !== "string") {
      throw new Error("Cannot find the application version in src-tauri/tauri.conf.json.");
    }
    if (config.version === "../package.json") return content;
    config.version = "../package.json";
    return `${JSON.stringify(config, null, 2)}\n`;
  });
  if (existsSync(path.join(root, "src-tauri/Cargo.lock"))) {
    update("src-tauri/Cargo.lock", content => {
      const application = /(^\[\[package\]\]\r?\nname = "carteiro"\r?\nversion = ")[^"]+(")/m;
      if (!application.test(content)) {
        throw new Error("Cannot find the carteiro package version in src-tauri/Cargo.lock.");
      }
      return content.replace(application, (_, prefix, suffix) => `${prefix}${version}${suffix}`);
    });
  }
  update("README.md", readme => {
    const badge = /Version-[^"]+-blue\?logo=semver&logoColor=white" alt="Versão [^"]+"/;
    const table = /(\| Recurso\s+\| Desktop\s+\| Web )([^|\r\n]+?)(\s*\|)/;
    if (!badge.test(readme) || !table.test(readme)) {
      throw new Error("Cannot find the current version badge or support table in README.md.");
    }
    return readme
      .replace(badge, `Version-${version.replaceAll("-", "--")}-blue?logo=semver&logoColor=white" alt="Versão ${version}"`)
      .replace(table, (_, prefix, _currentVersion, suffix) => `${prefix}${version}${suffix}`);
  });
  update("RELEASE_NOTES.md", notes => {
    const title = /^# Carteiro [^\r\n]+(?=\r?$)/m;
    if (!title.test(notes)) {
      throw new Error("Cannot find the current release title in RELEASE_NOTES.md.");
    }
    return notes.replace(title, () => `# Carteiro ${version}`);
  });

  for (const { filename, content } of updates) writeFileSync(filename, content);
  return version;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(`Project version synchronized: ${syncVersion()}`);
}
