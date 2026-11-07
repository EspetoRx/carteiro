import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const dashboardStart = "<!-- test-dashboard:start -->";
const dashboardEnd = "<!-- test-dashboard:end -->";

function findDashboard(content, filename) {
  const start = content.indexOf(dashboardStart);
  const end = content.indexOf(dashboardEnd);
  if (
    start < 0 ||
    end < start ||
    content.indexOf(dashboardStart, start + dashboardStart.length) >= 0 ||
    content.indexOf(dashboardEnd, end + dashboardEnd.length) >= 0
  ) {
    throw new Error(
      `Cannot find a single complete test dashboard in ${filename}.`,
    );
  }
  return {
    start,
    end: end + dashboardEnd.length,
    content: content.slice(start, end + dashboardEnd.length),
  };
}

function omitDashboardDetails(dashboard) {
  const lines = dashboard.split(/\r?\n/u);
  const headerIndex = lines.findIndex((line) =>
    line.startsWith("| Sistema / Plataforma |"),
  );
  if (headerIndex < 0) return dashboard;

  const headerCells = lines[headerIndex]
    .split("|")
    .slice(1, -1)
    .map((cell) => cell.trim());
  if (
    headerCells.at(-2) !== "Etapas ignoradas" ||
    headerCells.at(-1) !== "Detalhes"
  )
    return dashboard;

  for (
    let index = headerIndex;
    index < lines.length && lines[index].startsWith("|");
    index++
  ) {
    lines[index] = `${lines[index].split("|").slice(0, -3).join("|")}|`;
  }
  return lines.join("\n");
}

function placeDashboard(readme, dashboard) {
  const existing =
    readme.includes(dashboardStart) || readme.includes(dashboardEnd)
      ? findDashboard(readme, "README.md")
      : null;
  const cleanReadme = existing
    ? readme.slice(0, existing.start) + readme.slice(existing.end)
    : readme;
  const technologyHeading = /^## Tecnologias[ \t]*\r?$/m.exec(cleanReadme);
  if (!technologyHeading) {
    throw new Error("Cannot find the technologies section in README.md.");
  }

  const sectionBodyStart =
    technologyHeading.index + technologyHeading[0].length;
  const nextHeadingPattern = /^#{1,6}[ \t]+.+$/gm;
  nextHeadingPattern.lastIndex = sectionBodyStart;
  const nextHeading = nextHeadingPattern.exec(cleanReadme);
  const insertionPoint = nextHeading ? nextHeading.index : cleanReadme.length;
  const before = cleanReadme.slice(0, insertionPoint).replace(/\s*$/, "");
  const after = cleanReadme.slice(insertionPoint).replace(/^\s*/, "");
  return `${before}\n\n${dashboard}\n\n${after}`;
}

export function syncTestDashboard(root = projectRoot) {
  const testReadme = path.join(root, "scripts-testes-carteiro", "README.md");
  if (!existsSync(testReadme)) {
    throw new Error(
      "Cannot find scripts-testes-carteiro/README.md. Run `pnpm test:repositories:setup` first.",
    );
  }

  const dashboard = findDashboard(
    readFileSync(testReadme, "utf8"),
    "scripts-testes-carteiro/README.md",
  ).content;
  const readmePath = path.join(root, "README.md");
  const readme = readFileSync(readmePath, "utf8");
  const updatedReadme = placeDashboard(readme, omitDashboardDetails(dashboard));
  if (readme !== updatedReadme) writeFileSync(readmePath, updatedReadme);
}

export function syncVersion(root = projectRoot) {
  const { version } = JSON.parse(
    readFileSync(path.join(root, "package.json"), "utf8"),
  );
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

  const packageSection =
    /(\[package\](?:(?!^\[)[\s\S])*?^version\s*=\s*")[^"]+(")/m;
  update("src-tauri/Cargo.toml", (cargo) => {
    if (!packageSection.test(cargo)) {
      throw new Error(
        "Cannot find the package version in src-tauri/Cargo.toml.",
      );
    }
    return cargo.replace(
      packageSection,
      (_, prefix, suffix) => `${prefix}${version}${suffix}`,
    );
  });
  update("src-tauri/tauri.conf.json", (content) => {
    const config = JSON.parse(content);
    if (typeof config.version !== "string") {
      throw new Error(
        "Cannot find the application version in src-tauri/tauri.conf.json.",
      );
    }
    if (config.version === "../package.json") return content;
    config.version = "../package.json";
    return `${JSON.stringify(config, null, 2)}\n`;
  });
  if (existsSync(path.join(root, "src-tauri/Cargo.lock"))) {
    update("src-tauri/Cargo.lock", (content) => {
      const application =
        /(^\[\[package\]\]\r?\nname = "carteiro"\r?\nversion = ")[^"]+(")/m;
      if (!application.test(content)) {
        throw new Error(
          "Cannot find the carteiro package version in src-tauri/Cargo.lock.",
        );
      }
      return content.replace(
        application,
        (_, prefix, suffix) => `${prefix}${version}${suffix}`,
      );
    });
  }
  update("README.md", (readme) => {
    const badge =
      /Version-[^"]+-blue\?logo=semver&logoColor=white" alt="Versão [^"]+"/;
    const table = /(\| Recurso\s+\| Desktop\s+\| Web )([^|\r\n]+?)(\s*\|)/;
    if (!badge.test(readme)) {
      throw new Error(
        "Cannot find the current version badge or support table in README.md.",
      );
    }
    const updatedReadme = readme
      .replace(
        badge,
        `Version-${version.replaceAll("-", "--")}-blue?logo=semver&logoColor=white" alt="Versão ${version}"`,
      )
      .replace(
        table,
        (_, prefix, _currentVersion, suffix) => `${prefix}${version}${suffix}`,
      );
    return updatedReadme;
  });
  update("RELEASE_NOTES.md", (notes) => {
    const title = /^# Carteiro [^\r\n]+(?=\r?$)/m;
    if (!title.test(notes)) {
      throw new Error(
        "Cannot find the current release title in RELEASE_NOTES.md.",
      );
    }
    return notes.replace(title, () => `# Carteiro ${version}`);
  });

  for (const { filename, content } of updates) writeFileSync(filename, content);
  return version;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  if (process.argv[2] === "--dashboard") {
    syncTestDashboard();
    console.log("Test dashboard synchronized.");
  } else {
    const version = syncVersion();
    console.log(`Project version synchronized: ${version}`);
  }
}
