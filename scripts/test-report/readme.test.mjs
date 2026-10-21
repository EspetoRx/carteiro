import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  collectReports, renderDashboard, renderPlatformSteps, renderPlatformSummary, replaceDashboard, updateTestDashboard,
} from "./readme.mjs";

test("dashboard contains overall percentages and links only to per-OS reports", () => {
  const reports = [
    {
      platform: "win32", suite: "test:private:about", status: "passed",
      target: "web", scenario: "all", round: 1, startedAt: "2026-10-20T12:00:00.000Z",
      systemVersion: "10.0", passedSteps: ["[web] PASS: opened | closed"], failures: [],
      reportFile: "tests/windows/rodada-001.json", summaryFile: "tests/windows/rodada-001.txt",
      logFile: "tests/windows/rodada-001.log",
    },
    {
      platform: "darwin", suite: "test:regression:all", status: "failed",
      target: "both", scenario: "settings", round: 2, startedAt: "2026-10-19T12:00:00.000Z",
      systemVersion: "25.6", passedSteps: [], failures: ["Error: expected <x>"],
      reportFile: "tests/macos/rodada-002.json", summaryFile: null, logFile: null,
    },
  ];
  const output = renderDashboard(reports, "2026-10-20");
  assert.match(output, /Etapas aprovadas: 50\.0%\*\* \(1\/2\)/);
  assert.match(output, /Execuções aprovadas: 50\.0%\*\* \(1\/2\)/);
  assert.match(output, /\[resumos\]\(docs\/markdown\/testing\/coverage\/windows\/summary\.md\)/);
  assert.match(output, /\[passos\]\(docs\/markdown\/testing\/coverage\/windows\/steps\.md\)/);
  assert.match(output, /\[resumos\]\(docs\/markdown\/testing\/coverage\/linux-wsl\/summary\.md\)/);
  assert.doesNotMatch(output, /opened|expected|rodada-001\.json|Execução de passos/u);
  assert.equal((output.match(/^\| /gmu) ?? []).length, 6);
});

test("dashboard updates available systems while preserving previous rows for other systems", () => {
  const previous = renderDashboard([
    {
      platform: "win32", suite: "test:private:about", status: "passed",
      target: "web", scenario: "all", round: 1, startedAt: "2026-10-20T12:00:00.000Z",
      passedSteps: ["PASS"], failures: [],
    },
  ], "previous");
  const updated = renderDashboard([
    {
      platform: "linux-wsl", suite: "test:private:about", status: "failed",
      target: "web", scenario: "all", round: 1, startedAt: "2026-10-21T12:00:00.000Z",
      passedSteps: [], failures: ["FAIL"],
    },
  ], "current", previous);
  assert.match(updated, /\| Linux \(WSL\) \| 1 \| 0 \| 1 \| 0 \| 0 \| 0 \| 1 \|/);
  assert.match(updated, /\| Windows \| 1 \| 1 \| 0 \| 0 \| 0 \| 1 \| 0 \|/);
  assert.match(updated, /2 relatórios/);
});

test("per-OS files separate summary and step tables", () => {
  const platform = {
    id: "win32",
    label: "Windows",
    reports: [{
      platform: "win32", suite: "test:private:about", status: "passed",
      target: "web", scenario: "all", round: 1, startedAt: "2026-10-20T12:00:00.000Z",
      systemVersion: "10.0", passedSteps: ["[web] PASS: opened | closed"], failures: [],
      reportFile: "tests/windows/rodada-001.json",
    }],
  };
  const summary = renderPlatformSummary(platform, "2026-10-20");
  const steps = renderPlatformSteps(platform, "2026-10-20");
  assert.match(summary, /## Resumos das execuções/);
  assert.doesNotMatch(summary, /Execução dos passos|opened/);
  assert.match(steps, /## Execução dos passos/);
  assert.match(steps, /opened \\| closed/);
  assert.match(steps, /\[Voltar ao painel geral\]\(\.\.\/\.\.\/\.\.\/\.\.\/\.\.\/README\.md#painel-de-testes-automatizados\)/);
});

test("per-OS report handles an OS without recorded runs", () => {
  const platform = { id: "darwin", label: "macOS", reports: [] };
  assert.match(renderPlatformSummary(platform, "2026-10-20"), /Nenhum relatório encontrado/);
  assert.match(renderPlatformSteps(platform, "2026-10-20"), /Nenhuma etapa registrada/);
});

test("latest test state replaces its row, steps and counts across rounds, tags and versions", () => {
  const original = {
    platform: "darwin", suite: "test:private:about", target: "web", scenario: "all",
    version: "1.3.0", systemVersion: "24.0", tags: ["old"], round: 1,
    startedAt: "2026-10-20T12:00:00.000Z", status: "failed",
    passedSteps: [], failures: ["Error: obsolete"], reportFile: "tests/old/rodada-001.json",
  };
  const another = {
    ...original, suite: "test:private:workspaces", status: "passed",
    passedSteps: ["PASS workspaces"], failures: [],
  };
  for (const status of ["passed", "failed", "interrupted", "running"]) {
    const latest = {
      ...original, version: "1.4.0", systemVersion: "25.6", tags: ["new"], round: 2,
      startedAt: "2026-10-21T12:00:00.000Z", status,
      passedSteps: ["PASS current"], failures: [], reportFile: "tests/new/rodada-002.json",
    };
    const reports = [latest, another, original];
    const platform = { label: "macOS", reports };
    const summary = renderPlatformSummary(platform, "now");
    const rows = summary.split("\n").filter(line => line.startsWith("| 2026"));
    assert.equal(rows.length, 2);
    assert.match(rows[0], new RegExp(`25\\.6.*test:private:about.*\\| ${status} \\|`));
    assert.match(rows[0], /rodada-002\.json/);
    assert.match(rows[1], /test:private:workspaces/);
    assert.match(summary, /2 relatórios/);
    const steps = renderPlatformSteps(platform, "now");
    assert.match(steps, /PASS current/);
    assert.doesNotMatch(steps, /obsolete/);
    const dashboard = renderDashboard(reports, "now");
    const counts = { passed: "2 \\| 0 \\| 0 \\| 0", failed: "1 \\| 1 \\| 0 \\| 0",
      interrupted: "1 \\| 0 \\| 1 \\| 0", running: "1 \\| 0 \\| 0 \\| 1" };
    assert.match(dashboard, new RegExp(`\\| macOS \\| 2 \\| ${counts[status]} \\| 2 \\| 0 \\|`));
    assert.equal(renderPlatformSummary({ ...platform, reports: [...reports].reverse() }, "now"), summary);
  }
});

test("summary keeps different systems, targets and scenarios distinct and resolves timestamp ties", () => {
  const base = {
    platform: "darwin", suite: "test:private:about", target: "web", scenario: "all",
    round: 1, startedAt: "2026-10-20T12:00:00.000Z", status: "failed",
    passedSteps: [], failures: ["Error: old"], reportFile: "tests/rodada-001.json",
  };
  const winning = { ...base, status: "passed", failures: [], round: 2, reportFile: "tests/z/rodada-002.json" };
  const reports = [
    winning,
    { ...winning, status: "failed", reportFile: "tests/a/rodada-002.json" },
    base,
    { ...base, target: "desktop" },
    { ...base, scenario: "settings" },
    { ...base, platform: "linux" },
  ];
  const dashboard = renderDashboard(reports, "now");
  assert.match(dashboard, /\| macOS \| 3 \| 1 \| 2 \|/);
  assert.match(dashboard, /\| Linux \| 1 \| 0 \| 1 \|/);
  const summary = renderPlatformSummary({
    label: "macOS", reports: reports.filter(report => report.platform === "darwin"),
  }, "now");
  const rows = summary.split("\n").filter(line => line.startsWith("| 2026"));
  assert.equal(rows.length, 3);
  assert.match(rows[0], /\| desktop \| all \| failed \|/);
  assert.match(rows[1], /\| web \| all \| passed \|/);
  assert.match(rows[2], /\| web \| settings \| failed \|/);
});

test("collectReports reads nested JSON reports", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "carteiro-readme-test-"));
  try {
    const nested = path.join(directory, "win32", "suite");
    await mkdir(nested, { recursive: true });
    await writeFile(path.join(directory, "other.json"), '{"not":"a test report"}');
    await writeFile(path.join(nested, "rodada-001.json"), JSON.stringify({
      suite: "test:private:sample", platform: "win32", status: "passed",
      passedSteps: ["PASS"], failures: [], summary: "rodada-001.txt", log: "rodada-001.log",
    }));
    const reports = await collectReports(directory);
    assert.equal(reports.length, 1);
    assert.equal(reports[0].platform, "win32");
    assert.match(reports[0].reportFile, /rodada-001\.json/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("dashboard accepts legacy running reports without step arrays on every OS", async () => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), "carteiro-running-reports-"));
  try {
    const directory = path.join(workspace, "tests");
    await mkdir(directory);
    for (const platform of ["darwin", "linux", "linux-wsl", "win32"]) {
      await writeFile(path.join(directory, `${platform}.json`), JSON.stringify({
        suite: "test:private:all", platform, status: "running",
      }));
    }
    await writeFile(path.join(directory, "partial.json"), JSON.stringify({
      suite: "test:private:sample", platform: "win32", status: "running",
      passedSteps: ["PASS recorded"],
    }));
    const reports = await collectReports(directory);
    assert.equal(reports.length, 5);
    for (const report of reports) {
      assert.deepEqual(report.passedSteps, report.suite === "test:private:sample" ? ["PASS recorded"] : []);
      assert.deepEqual(report.failures, []);
    }
    await updateTestDashboard({ workspace, generatedAt: "now" });
    const dashboard = await readFile(path.join(workspace, "README.md"), "utf8");
    assert.match(dashboard, /5 relatórios/);
    assert.match(dashboard, /5 em andamento/);
    assert.match(dashboard, /\| Windows \| 2 \| 0 \| 0 \| 0 \| 2 \| 1 \| 0 \|/);
    assert.match(await readFile(path.join(workspace, "docs/markdown/testing/coverage/windows/summary.md"), "utf8"),
      /running/);
    const original = JSON.parse(await readFile(path.join(directory, "win32.json"), "utf8"));
    assert.equal(Object.hasOwn(original, "passedSteps"), false);
    assert.equal(Object.hasOwn(original, "failures"), false);
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
});

test("collectReports still rejects missing completed steps and malformed metadata or steps", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "carteiro-invalid-reports-"));
  try {
    const valid = { suite: "test:private:sample", platform: "win32", status: "passed", passedSteps: [], failures: [] };
    const file = path.join(directory, "rodada-001.json");
    for (const status of ["passed", "failed", "interrupted"]) {
      for (const field of ["passedSteps", "failures"]) {
        const report = { ...valid, status };
        delete report[field];
        await writeFile(file, JSON.stringify(report));
        await assert.rejects(collectReports(directory), /Relatório de teste inválido/);
      }
    }
    for (const status of ["running", "passed"]) {
      for (const field of ["passedSteps", "failures"]) {
        for (const value of [null, "invalid", {}]) {
          await writeFile(file, JSON.stringify({ ...valid, status, [field]: value }));
          await assert.rejects(collectReports(directory), /Relatório de teste inválido/);
        }
        await writeFile(file, JSON.stringify({ ...valid, status, [field]: [42] }));
        await assert.rejects(collectReports(directory), /Etapa inválida/);
      }
    }
    for (const invalid of [{ suite: 42 }, { platform: "../win32" }, { status: "unknown" }]) {
      await writeFile(file, JSON.stringify({ ...valid, ...invalid }));
      await assert.rejects(collectReports(directory), /Relatório de teste inválido/);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("collectReports treats a missing reports directory as an empty collection", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "carteiro-missing-reports-"));
  try {
    assert.deepEqual(await collectReports(path.join(directory, "reports")), []);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("replaceDashboard replaces only one well-formed README marker pair", () => {
  const readme = `Before\n<!-- test-dashboard:start -->\nold\n<!-- test-dashboard:end -->\nAfter`;
  assert.equal(replaceDashboard(readme, "new"),
    "Before\n<!-- test-dashboard:start -->\nnew\n<!-- test-dashboard:end -->\nAfter");
  assert.equal(replaceDashboard("Before\n", "panel"),
    "Before\n\n<!-- test-dashboard:start -->\npanel\n<!-- test-dashboard:end -->\n");
  assert.equal(replaceDashboard("", "panel"),
    "<!-- test-dashboard:start -->\npanel\n<!-- test-dashboard:end -->\n");
  assert.throws(() => replaceDashboard("<!-- test-dashboard:start -->", "panel"), /exatamente um par/);
  assert.throws(() => replaceDashboard(
    "<!-- test-dashboard:start --><!-- test-dashboard:end --><!-- test-dashboard:start -->",
    "panel",
  ), /exatamente um par/);
});

test("dashboard creates missing files, replaces local data and preserves published foreign data", async () => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), "carteiro-dashboard-test-"));
  const coverage = path.join(workspace, "docs/markdown/testing/coverage");
  try {
    await updateTestDashboard({ workspace, generatedAt: "initial" });
    assert.match(await readFile(path.join(workspace, "README.md"), "utf8"), /Atualizado em initial/);
    for (const system of ["macos", "linux", "linux-wsl", "windows"]) {
      assert.match(await readFile(path.join(coverage, system, "summary.md"), "utf8"), /Nenhum relatório encontrado/);
      assert.match(await readFile(path.join(coverage, system, "steps.md"), "utf8"), /Nenhuma etapa registrada/);
    }
    const reports = path.join(workspace, "tests");
    await mkdir(reports);
    const report = {
      platform: "darwin", suite: "test:private:environments", status: "failed",
      startedAt: "2026-10-20T12:00:00.000Z",
      passedSteps: ["PASS old"], failures: ["Error: old"],
    };
    const reportPath = path.join(reports, "rodada-001.json");
    await writeFile(reportPath, JSON.stringify(report));
    await updateTestDashboard({ workspace, generatedAt: "previous" });
    await writeFile(path.join(coverage, "windows", "summary.md"), "Published Windows summary\n");
    await writeFile(path.join(coverage, "windows", "steps.md"), "Published Windows steps\n");
    await writeFile(path.join(reports, "rodada-002.json"), JSON.stringify({
      ...report, startedAt: "2026-10-21T12:00:00.000Z",
      status: "passed", passedSteps: ["PASS latest"], failures: [],
    }));
    await rm(path.join(coverage, "macos", "steps.md"));
    await updateTestDashboard({ workspace, generatedAt: "current" });
    const readme = await readFile(path.join(workspace, "README.md"), "utf8");
    assert.match(readme, /Atualizado em current/);
    assert.match(readme, /\| macOS \| 1 \| 1 \| 0 \|/);
    assert.equal(JSON.parse(await readFile(reportPath, "utf8")).status, "failed");
    const summary = await readFile(path.join(coverage, "macos", "summary.md"), "utf8");
    assert.match(summary, /Atualizado em current/);
    assert.match(summary, /passed/);
    assert.doesNotMatch(summary, /failed|previous/);
    const steps = await readFile(path.join(coverage, "macos", "steps.md"), "utf8");
    assert.match(steps, /PASS latest/);
    assert.doesNotMatch(steps, /PASS old|Error: old/);
    assert.equal(await readFile(path.join(coverage, "windows", "summary.md"), "utf8"), "Published Windows summary\n");
    assert.equal(await readFile(path.join(coverage, "windows", "steps.md"), "utf8"), "Published Windows steps\n");
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
});
