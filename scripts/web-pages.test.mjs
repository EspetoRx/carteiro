import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { parse } from "yaml";

const workflow = parse(readFileSync(new URL("../.github/workflows/web-pages.yml", import.meta.url), "utf8"));
const publication = workflow.jobs.publish;
const script = publication.steps.find(step => step.name === "Publish static files to public gh-pages branch").run;
const bash = process.platform === "win32"
  ? join(process.env.ProgramFiles || "C:\\Program Files", "Git", "bin", "bash.exe")
  : "bash";

test("Web publication targets public releases and is gated by the validated build", () => {
  assert.equal(publication.needs, "build");
  const checkout = publication.steps.find(step => step.uses === "actions/checkout@v4").with;
  assert.equal(checkout.repository, "EspetoRx/carteiro_releases");
  assert.equal(checkout.token, "${{ secrets.PUBLIC_REPO_TOKEN }}");
  assert.equal(checkout.ref, "main");
  assert.ok(workflow.jobs.build.steps.some(step => step.run === "pnpm test:web-workspaces"));
  assert.ok(!JSON.stringify(workflow).includes("actions/deploy-pages"));
});

test("publication creates and updates gh-pages, removes stale assets and never changes main releases", () => {
  const root = mkdtempSync(join(tmpdir(), "carteiro-pages-test-"));
  const git = (cwd, ...args) => execFileSync("git", args, {
    cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
  }).trim();
  try {
    const remote = join(root, "remote.git");
    const seed = join(root, "seed");
    const build = join(root, "web-build");
    mkdirSync(seed);
    mkdirSync(join(build, "assets"), { recursive: true });
    git(root, "init", "--bare", remote);
    git(seed, "init", "--initial-branch=main");
    git(seed, "config", "user.name", "Test");
    git(seed, "config", "user.email", "test@example.invalid");
    writeFileSync(join(seed, "README.md"), "Release README");
    writeFileSync(join(seed, "installer.exe"), "Release fixture");
    git(seed, "add", ".");
    git(seed, "commit", "-m", "Release fixture");
    git(seed, "remote", "add", "origin", remote);
    git(seed, "push", "origin", "main");
    const originalMain = git(seed, "rev-parse", "main");
    const scriptFile = join(root, "publish.sh");
    writeFileSync(scriptFile, script);
    writeFileSync(join(build, "index.html"), "<html>First build</html>");
    writeFileSync(join(build, "assets", "old.js"), "old");
    const publish = (name) => {
      const site = join(root, name);
      git(root, "clone", "--branch", "main", remote, site);
      execFileSync(bash, [scriptFile], {
        cwd: site,
        env: { ...process.env, SOURCE_SHA: "fixture-sha", GITHUB_STEP_SUMMARY: join(root, "summary.txt") },
        stdio: ["ignore", "pipe", "pipe"],
      });
      assert.equal(git(site, "ls-remote", "origin", "refs/heads/main").split(/\s/)[0], originalMain);
      assert.equal(git(site, "show", "origin/main:installer.exe"), "Release fixture");
      assert.equal(git(site, "ls-files", "README.md", "installer.exe"), "");
      assert.equal(readFileSync(join(site, ".nojekyll"), "utf8"), "");
      return site;
    };
    const first = publish("first");
    assert.equal(git(first, "rev-list", "--count", "gh-pages"), "1");
    rmSync(join(build, "assets", "old.js"));
    writeFileSync(join(build, "assets", "new.js"), "new");
    writeFileSync(join(build, "index.html"), "<html>Second build</html>");
    const second = publish("second");
    assert.equal(git(second, "rev-list", "--count", "gh-pages"), "2");
    assert.equal(git(second, "ls-files", "assets/old.js"), "");
    assert.equal(git(second, "show", "HEAD:assets/new.js"), "new");
    const unchanged = publish("unchanged");
    assert.equal(git(unchanged, "rev-parse", "HEAD"), git(second, "rev-parse", "HEAD"));
    assert.equal(git(unchanged, "rev-list", "--count", "gh-pages"), "2");
    assert.match(readFileSync(join(root, "summary.txt"), "utf8"), /carteiro_releases/);
  } finally {
    rmSync(resolve(root), { recursive: true, force: true });
  }
});
