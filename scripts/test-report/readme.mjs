import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const reportsPath = path.join(root, "tests-carteiro");
const startMarker = "<!-- test-dashboard:start -->";
const endMarker = "<!-- test-dashboard:end -->";
const platforms = [
  ["darwin", "macOS / nativo", "macos"],
  ["linux", "Linux / nativo", "linux"],
  ["linux-wsl-ubuntu", "Linux / WSL Ubuntu", "linux-wsl-ubuntu"],
  ["linux-wsl-arch", "Linux / WSL Arch Linux", "linux-wsl-arch"],
  ["win32", "Windows / nativo", "windows"],
];
const legacyWslPlatform = ["linux-wsl", "Linux / WSL (distribuição não identificada)", "linux-wsl"];

const escapeCell = value => String(value ?? "—").replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll("|", "\\|").replace(/\r?\n/gu, "<br>");
const percentage = (value, total) => total ? `${(value / total * 100).toFixed(1)}%` : "—";

function latestReports(reports) {
  const latest = new Map();
  const ordered = [...reports].sort((a, b) =>
    String(a.startedAt ?? "").localeCompare(String(b.startedAt ?? ""))
    || (a.round ?? 1) - (b.round ?? 1)
    || String(a.reportFile ?? "").localeCompare(String(b.reportFile ?? "")));
  for (const report of ordered) {
    const key = JSON.stringify([reportPlatformId(report), report.suite, report.target ?? "both", report.scenario ?? "all"]);
    latest.set(key, report);
  }
  return [...latest.values()].sort((a, b) =>
    a.suite.localeCompare(b.suite)
    || String(a.target ?? "both").localeCompare(String(b.target ?? "both"))
    || String(a.scenario ?? "all").localeCompare(String(b.scenario ?? "all")));
}

function reportPlatformId(report) {
  if (report.platform !== "linux-wsl") return report.platform;
  const distribution = report.distribution?.id?.toLowerCase();
  if (distribution === "ubuntu") return "linux-wsl-ubuntu";
  if (distribution === "arch" || distribution === "archlinux") return "linux-wsl-arch";
  return "linux-wsl";
}

export async function collectReports(directory = reportsPath) {
  const reports = [];
  async function visit(current) {
    let entries;
    try {
      entries = await readdir(current, { withFileTypes: true });
    } catch (cause) {
      if (current === directory && cause.code === "ENOENT") return;
      throw cause;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const file = path.join(current, entry.name);
      if (entry.isDirectory()) {
        await visit(file);
      } else if (entry.isFile() && entry.name.endsWith(".json")) {
        let report;
        try {
          report = JSON.parse(await readFile(file, "utf8"));
        } catch (cause) {
          throw new Error(`Não foi possível ler o relatório JSON ${file}.`, { cause });
        }
        if (!report || typeof report !== "object" || !("suite" in report || "platform" in report)) continue;
        if (report.status === "running") {
          if (!Object.hasOwn(report, "passedSteps")) report.passedSteps = [];
          if (!Object.hasOwn(report, "failures")) report.failures = [];
        }
        if (typeof report.suite !== "string" || typeof report.platform !== "string"
          || !/^[A-Za-z0-9_-]+$/u.test(report.platform)
          || !["passed", "failed", "interrupted", "running"].includes(report.status)
          || !Array.isArray(report.passedSteps) || !Array.isArray(report.failures)) {
          throw new Error(`Relatório de teste inválido: ${file}`);
        }
        if (![...report.passedSteps, ...report.failures].every(step => typeof step === "string")) {
          throw new Error(`Etapa inválida no relatório de teste: ${file}`);
        }
        reports.push({
          ...report,
          reportFile: path.relative(root, file),
        });
      }
    }
  }
  await visit(directory);
  return reports.sort((a, b) => {
    const byDate = String(a.startedAt ?? "").localeCompare(String(b.startedAt ?? ""));
    return byDate || a.reportFile.localeCompare(b.reportFile);
  });
}

function dashboardPlatformCounts(readme) {
  const counts = new Map();
  for (const line of readme.split(/\r?\n/u)) {
    const directory = /\[resumos\]\(docs\/markdown\/testing\/coverage\/([^/]+)\/summary\.md\)/u.exec(line)?.[1];
    if (!directory) continue;
    const cells = line.split("|").map(cell => cell.trim());
    const values = cells.slice(2, 9).map(Number);
    if (values.length !== 7 || values.some(value => !Number.isSafeInteger(value))) continue;
    const [reports, passed, failed, interrupted, running, passedSteps, failedSteps] = values;
    counts.set(directory, { reports, passed, failed, interrupted, running, passedSteps, failedSteps });
  }
  return counts;
}

function aggregate(reports, previousCounts = new Map()) {
  const byPlatform = new Map([...platforms, legacyWslPlatform]
    .map(([id, label, directory]) => [id, { id, label, directory, reports: [] }]));
  for (const report of latestReports(reports)) {
    const id = reportPlatformId(report);
    let platform = byPlatform.get(id);
    if (!platform) {
      platform = {
        id,
        label: id,
        directory: id.replace(/[^A-Za-z0-9_-]/gu, "-"),
        reports: [],
      };
      byPlatform.set(id, platform);
    }
    platform.reports.push(report);
  }
  const hasClassifiedWslReports = ["linux-wsl-ubuntu", "linux-wsl-arch"]
    .some(id => byPlatform.get(id).reports.length);
  const grouped = [...byPlatform.values()].filter(platform =>
    platform.directory !== "linux-wsl" || platform.reports.length
      || (!hasClassifiedWslReports && previousCounts.has(platform.directory)));
  const total = { reports: 0, passed: 0, failed: 0, interrupted: 0, running: 0, passedSteps: 0, failedSteps: 0 };
  for (const platform of grouped) {
    platform.counts = platform.reports.length
      ? platform.reports.reduce((counts, report) => {
        counts.reports++;
        counts[report.status]++;
        counts.passedSteps += report.passedSteps.length;
        counts.failedSteps += report.failures.length;
        return counts;
      }, { reports: 0, passed: 0, failed: 0, interrupted: 0, running: 0, passedSteps: 0, failedSteps: 0 })
      : previousCounts.get(platform.directory)
        ?? { reports: 0, passed: 0, failed: 0, interrupted: 0, running: 0, passedSteps: 0, failedSteps: 0 };
    for (const key of Object.keys(total)) total[key] += platform.counts[key];
  }
  return { total, platforms: grouped };
}

export function renderDashboard(reports, generatedAt = new Date().toISOString(), previousDashboard = "") {
  const previousCounts = dashboardPlatformCounts(previousDashboard);
  const { total, platforms: grouped } = aggregate(reports, previousCounts);
  const countedRuns = total.passed + total.failed;
  const countedSteps = total.passedSteps + total.failedSteps;
  const lines = [
    "## Painel de testes automatizados",
    "",
    `Atualizado em ${generatedAt}. Gerado a partir dos relatórios JSON em \`tests-carteiro/\` e dos dados publicados para sistemas/plataformas sem relatórios locais (**${total.reports} relatórios**).`,
    "",
    `**Etapas aprovadas: ${percentage(total.passedSteps, countedSteps)}** (${total.passedSteps}/${countedSteps}) · **Execuções aprovadas: ${percentage(total.passed, countedRuns)}** (${total.passed}/${countedRuns}) · ${total.failed} execuções com falha · ${total.interrupted} interrompidas · ${total.running} em andamento.`,
    "",
    "> A porcentagem de etapas mede somente os passos explicitamente registrados nos relatórios; não representa cobertura de código. A taxa de execuções considera apenas execuções concluídas (aprovadas ou com falha).",
    "> Cada suíte/alvo/cenário aparece uma vez por sistema/plataforma, com o resultado mais recente; novas rodadas, tags ou versões atualizam o teste existente.",
    "",
    "| Sistema / Plataforma | Relatórios | Aprovados | Com falha | Interrompidos | Em andamento | Etapas aprovadas | Etapas com falha | Detalhes |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |",
  ];
  for (const platform of grouped) {
    const counts = platform.counts;
    const directory = `docs/markdown/testing/coverage/${platform.directory}`;
    lines.push(`| ${escapeCell(platform.label)} | ${counts.reports} | ${counts.passed} | ${counts.failed} | ${counts.interrupted} | ${counts.running} | ${counts.passedSteps} | ${counts.failedSteps} | [resumos](${directory}/summary.md) · [passos](${directory}/steps.md) |`);
  }
  return lines.join("\n");
}

function platformCounts(reports) {
  const counts = reports.reduce((result, report) => {
    result[report.status]++;
    result.passedSteps += report.passedSteps.length;
    result.failedSteps += report.failures.length;
    return result;
  }, { passed: 0, failed: 0, interrupted: 0, running: 0, passedSteps: 0, failedSteps: 0 });
  return {
    ...counts,
    countedRuns: counts.passed + counts.failed,
    countedSteps: counts.passedSteps + counts.failedSteps,
  };
}

function platformHeader(platform, generatedAt) {
  const { label, reports } = platform;
  const counts = platformCounts(reports);
  return [
    `# Testes automatizados — ${escapeCell(label)}`,
    "",
    `[Voltar ao painel geral](../../../../../README.md#painel-de-testes-automatizados)`,
    "",
    `Atualizado em ${generatedAt}. Foram considerados **${reports.length} relatórios** deste sistema/plataforma.`,
    "",
    `**Etapas aprovadas: ${percentage(counts.passedSteps, counts.countedSteps)}** (${counts.passedSteps}/${counts.countedSteps}) · **Execuções aprovadas: ${percentage(counts.passed, counts.countedRuns)}** (${counts.passed}/${counts.countedRuns}) · ${counts.failed} execuções com falha · ${counts.interrupted} interrompidas · ${counts.running} em andamento.`,
    "",
    "> A porcentagem de etapas mede somente os passos explicitamente registrados nos relatórios; não representa cobertura de código.",
  ];
}

export function renderPlatformSummary(platform, generatedAt = new Date().toISOString()) {
  const reports = latestReports(platform.reports);
  const lines = [
    ...platformHeader({ ...platform, reports }, generatedAt),
    "",
    "> Uma linha por suíte/alvo/cenário, com o resultado mais recente. Novas rodadas, tags ou versões substituem o resultado anterior.",
    "",
    "## Resumos das execuções",
    "",
    "| Data (UTC) | Versão do SO | Suíte | Alvo | Cenário | Resultado | Etapas + | Etapas − | Relatório |",
    "| --- | --- | --- | --- | --- | --- | ---: | ---: | --- |",
  ];
  if (!reports.length) {
    lines.push("| — | — | — | — | — | — | 0 | 0 | Nenhum relatório encontrado |");
  }
  for (const report of reports) {
    const date = report.startedAt ? report.startedAt.replace("T", " ").replace(/\.\d+Z$/u, "Z") : "—";
    const systemVersion = report.distribution
      ? `${report.distribution.name} ${report.distribution.version}`
      : report.systemVersion ?? report.osRelease ?? "—";
    lines.push(`| ${escapeCell(date)} | ${escapeCell(systemVersion)} | \`${escapeCell(report.suite).replaceAll("`", "\\`")}\` | ${escapeCell(report.target)} | ${escapeCell(report.scenario)} | ${escapeCell(report.status)} | ${report.passedSteps.length} | ${report.failures.length} | \`${escapeCell(path.basename(report.reportFile))}\` |`);
  }
  return lines.join("\n");
}

export function renderPlatformSteps(platform, generatedAt = new Date().toISOString()) {
  const reports = latestReports(platform.reports);
  const displayStep = step => step.replaceAll("/carteiro/tests/", "/carteiro/tests-carteiro/");
  const lines = [
    ...platformHeader({ ...platform, reports }, generatedAt),
    "",
    "> Passos do resultado mais recente de cada suíte/alvo/cenário. O histórico original permanece nos arquivos em `tests-carteiro/`.",
    "",
    "## Execução dos passos",
    "",
    "| Data (UTC) | Suíte / rodada | Resultado | Passo executado ou falha | Relatório |",
    "| --- | --- | --- | --- | --- |",
  ];
  for (const report of reports) {
    const date = report.startedAt ? report.startedAt.replace("T", " ").replace(/\.\d+Z$/u, "Z") : "—";
    const execution = `\`${escapeCell(report.suite).replaceAll("`", "\\`")} #${report.round ?? 1}\``;
    const reportName = `\`${escapeCell(path.basename(report.reportFile))}\``;
    const steps = [
      ...report.passedSteps.map(step => ["Aprovado", displayStep(step)]),
      ...report.failures.map(step => ["Falha", displayStep(step)]),
    ];
    if (!steps.length) steps.push([report.status, "Nenhuma etapa foi registrada nesta execução."]);
    for (const [status, step] of steps) {
      lines.push(`| ${escapeCell(date)} | ${execution} | ${escapeCell(status)} | ${escapeCell(step)} | ${reportName} |`);
    }
  }
  if (!reports.length) lines.push("| — | — | — | Nenhuma etapa registrada. | — |");
  return lines.join("\n");
}

export function replaceDashboard(readme, dashboard) {
  const starts = readme.split(startMarker).length - 1;
  const ends = readme.split(endMarker).length - 1;
  if (starts === 0 && ends === 0) {
    return `${readme.trimEnd()}${readme.trim() ? "\n\n" : ""}${startMarker}\n${dashboard}\n${endMarker}\n`;
  }
  if (starts !== 1 || ends !== 1 || readme.indexOf(startMarker) > readme.indexOf(endMarker)) {
    throw new Error("README.md deve conter exatamente um par de marcadores test-dashboard.");
  }
  return readme.replace(
    new RegExp(`${startMarker}[\\s\\S]*?${endMarker}`, "u"),
    `${startMarker}\n${dashboard}\n${endMarker}`,
  );
}

export async function updateTestDashboard({
  workspace = root,
  reportsDirectory = path.join(workspace, "tests-carteiro"),
  generatedAt = new Date().toISOString(),
} = {}) {
  const readmePath = path.join(workspace, "README.md");
  const coveragePath = path.join(workspace, "docs", "markdown", "testing", "coverage");
  const reports = await collectReports(reportsDirectory);
  let readme;
  try {
    readme = await readFile(readmePath, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    readme = "";
  }
  const updated = replaceDashboard(readme, renderDashboard(reports, generatedAt, readme));
  const { platforms: grouped } = aggregate(reports);
  await mkdir(coveragePath, { recursive: true });
  for (const platform of grouped) {
    const directory = path.join(coveragePath, platform.directory);
    await mkdir(directory, { recursive: true });
    await Promise.all([
      ["summary.md", renderPlatformSummary],
      ["steps.md", renderPlatformSteps],
    ].map(async ([filename, render]) => {
      try {
        await writeFile(path.join(directory, filename), `${render(platform, generatedAt)}\n`,
          { flag: platform.reports.length ? "w" : "wx" });
      } catch (error) {
        if (platform.reports.length || error.code !== "EEXIST") throw error;
      }
    }));
  }
  await writeFile(readmePath, updated);
  return `Painel do README e resumos/passos atualizados com ${reports.length} execuções; arquivos ausentes criados e dados de outros sistemas preservados.`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  updateTestDashboard().then(message => console.log(message)).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
