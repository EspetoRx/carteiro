# Carteiro automated test guide

This index is the complete inventory of automated tests and their supported
commands. Test documentation is grouped by feature:

- [About, WebDriver, accessibility, and shared helpers](./about-and-automation.md)
- [Application state, tabs, and developer tools](./application.md)
- [Documentation, search, and Downloadables](./documentation.md)
- [Authentication testing guide](./authentication-testing.md)
- [Cookie Manager test guide](./cookie-manager-tests.md)
- [Response files test guide](./response-file-tests.md)
- [Regression scenarios and collections](./regression.md)
- [Settings and preferences](./settings.md)
- [View menu and AppHeader](./view-menu.md)
- [Workspace menus, files and lifecycle](./workspaces.md)
- [Environment menus, variables and .cenv lifecycle](./environments.md)
- [Requests, generated code, and pasted snippets](./requests.md)
- [Project structure and version synchronization](./project.md)
- [Flow editor](./flows.md)
- [Git panels](./git.md)
- [Responsive layout and window controls](./visual-and-window.md)

## Setup and execution

The test scripts and generated reports are independent sibling repositories,
not application submodules. From the Carteiro root, run this once per checkout
to clone the siblings when needed and create ignored local links:

```sh
pnpm test:repositories:setup
```

The setup refuses to replace existing sibling repositories that have local
changes. Test commands must still be launched from the Carteiro root and check
that both sibling repositories are valid Git repositories before starting.
They fail with a setup hint instead of running or creating report directories
when either repository is missing.

Install dependencies with `pnpm install`; install Playwright Chromium with
`pnpm exec playwright install chromium` when needed. UI tests use controlled
fixtures. Desktop workflows additionally need the Tauri/Rust toolchain, a
graphical session, and `tauri-driver`; macOS accessibility tests need automation
permissions. Do not run desktop GUI workflows concurrently.

Commands use two namespaces:

- **Private/focused tests:** `pnpm test:private:<scope>` run one area or one
  explicitly named unit/workflow scope.
- **Regression tests:** `pnpm test:regression:<scope>` run a registered
  regression scenario. `pnpm test:regression:all` runs the focused regression
  commands once each; `test:regression:master` remains available as a direct
  command for a full randomized run.

Arguments after a command are forwarded to its runner, for example:

```sh
pnpm test:private:about --target=web --open=menu --close=close --runs=2
pnpm test:private:settings --target=web --settings-actions=general-ssl,appearance-nord
pnpm test:private:flows:menu --target=web --create-how-many-flows=3 --import-how-many-flows=1
pnpm test:regression:requests-menu --target=web
pnpm test:regression:flows --target=web
pnpm test:regression:master --target=both --runs=2
```

### Aggregate execution and persistent reports

`test:private:all` runs only private commands sequentially.
`test:regression:all` runs the focused regression commands once each and does
not append the full master suite, avoiding duplicate scenarios and targets.
`test:regression:master` is a separate direct command that runs the complete
randomized regression plan in a single report; it is not a child of
`test:regression:all`.
Both continue after an individual command fails and report the final status.
Windows-only native file-dialog tests are skipped on other systems. To run each
aggregate once, use:

```sh
pnpm test:all
pnpm test:all --tag=complete --runs=2
pnpm test:private:all
pnpm test:regression:all
pnpm test:all --force
```

The private and regression command sets are disjoint: regression orchestration
launches only `test:regression:*` commands and does not invoke private command
aliases. This allows `test:all` to run private once and regression once without
command-level duplication. If a regression command is ever configured to
launch a private command, `test:all` omits the separate private aggregate to
avoid repeating it. Each sequence awaits a command before starting the next.
Failures do not stop later commands; the final summary and exit code retain all
failures. An interruption stops the sequence. The macOS-only About
desktop-menu command and Windows-only native dialog commands are skipped on
unsupported systems. Desktop prerequisites and permissions are required;
aggregate runs can take a long time.

Before each child command, an aggregate checks the report directory for the
same application version, OS/system version, suite, target, scenario, and tags.
It skips the command only when every recorded round has a complete
`passed` result. Missing, failed, interrupted, running, incomplete, malformed,
or mismatched reports are rerun. By default both private and regression
aggregates reuse matching passed reports. `--force` bypasses this cache and
executes every applicable child suite, including suites with passing reports.
This cache is report-based and does not detect source changes; run an individual
command directly when you need fresh execution without removing its report.
The aggregate commands themselves are never cached: they always inspect their
child commands. On a new version or platform with no matching reports, every
applicable test runs and creates its own report files and directories normally.

On Windows, macOS, and Linux, an aggregate builds the isolated desktop test
binary (unless `CARTEIRO_DESKTOP_BINARY` was provided) when the first desktop
suite is reached and reuses that binary for later suites in the same aggregate.
Each suite still starts and disposes its own WebDriver/accessibility session and
keeps its existing profile isolation; the aggregate does not attach to or reuse
a separate interactive application window. The direct `test:regression:master`
runner also shares its isolated binary across desktop scenarios in that process.

Each aggregate has its own outer report in addition to reports generated by
child commands. `--tag` and `--runs` on an aggregate apply to that aggregate
sequence; children use their default report identity. Suite-specific flags
such as `--target` are not accepted by aggregate commands.

All `test:private:*`, `test:regression:*`, and `test:all` commands,
including `all --scenario=...`, automatically create the root `tests-carteiro/`
directory.
Output stays visible in the terminal and is also saved per round:

```text
tests-carteiro/<version-id>/<OS>/<system-version-id>/<suite>/<target-id>/<scenario-id>/<tags-id>/
  rodada-001.log
  rodada-001.json
  rodada-001.txt
  rodada-002.log
  rodada-002.json
  rodada-002.txt
```

The aggregate report records the sequential command outcomes; each child
report contains its own test output. The `.txt` file is a readable summary
listing explicitly reported successful steps, failure messages and the overall
result (including "no failures" when the process passes). It is created before
execution, updated as steps are printed, and finalized on completion. The terminal prints the absolute paths
of the summary and full log again at the end, below any build output.
The JSON also contains `passedSteps`, `failures` and the summary filename.

The application version comes from `package.json`. OS is `darwin`, `linux`,
`linux-wsl` or `win32`. Every report path includes a system-version segment.
For Linux, this uses the distribution name and version (for example,
`Ubuntu-24.04-<digest>`) so WSL and native Linux reports are distinct. For
Windows and macOS, it uses the OS release reported by Node.js. The JSON and
text summary record the system version and, on Linux, distribution name and
version. Targets are `web`, `desktop`, `both` or `unit` for Node test scopes.
Readable path segments include a stable digest to distinguish tags safely,
including Unicode and characters that cannot be used in filenames. The full,
original values are always in the JSON file.

Each log records stdout/stderr lines with timestamps, existing scenario steps,
individual Node test results, diagnostics and a final result. The JSON summary
includes version, suite/scenario, tags, target, OS/release, architecture,
hostname, Node version, CI flag, command/arguments, round, start/end timestamps,
duration, status, exit code and interruption signal. It is written as `running`
before the test starts and finalized as `passed`, `failed` or `interrupted`.
New running reports include empty `passedSteps` and `failures` arrays from the
start; the final report fills them with the recorded results. The dashboard
also accepts older `running` reports without those fields, treating missing
arrays as empty without changing the stored report or marking it as passed.
Completed reports still require both arrays, and malformed fields remain errors.
Browser, Tauri and build output from subprocesses is captured too. These are
execution logs, not screenshots or recordings of every GUI gesture.

```sh
pnpm test:private:environments --target=web --tag=local --runs=2
pnpm test:private:about:unit --tag=ci
xvfb-run -a pnpm test:regression:settings --target=desktop --tag=wsl
pnpm test:regression:master --target=web --runs=3
pnpm test:regression:master --target=web --scenario=about,settings
pnpm test:private:reports
```

`--tag=VALUE` can be repeated (or written `--tag VALUE`). Tags are sorted and
deduplicated; no tag means `default`. `--runs=N` is now supported by **every**
package test command. Each round launches a fresh Node process and runs the
selected workflow once, avoiding cross-round state and keeping logs separate.
Within a round the existing workflow lifecycle, random routes, target selection
and regression scenario isolation are unchanged. Failed rounds are recorded
and subsequent rounds still run; the command exits nonzero if any round fails.
SIGINT/SIGTERM is forwarded to the child, records an interruption, and stops
future rounds.

Repeating the **same version + OS + suite + target + scenario + tags**
replaces the previous log, JSON and text summary rather than appending.
Old round files for that combination are removed before execution, so reducing
`--runs` does not leave stale results. Count/action arguments are recorded but
do not change the destination: use a different tag to retain both configurations.
Other versions, tags, targets and suites remain intact. A lock rejects concurrent
writes to the same report set. After a forced kill or machine crash, inspect the
recorded PID in `.running` and remove that file only after confirming no test
is still using that report directory.

Reports are ignored by Git. VS Code can hide the directory when
`explorer.excludeGitIgnore` is enabled; use the absolute path printed at the
end of the command to open the summary directly. Review reports before sharing:
output and arguments
can contain local paths or data printed by the tests. Direct `node scripts-testes-carteiro/...`
calls bypass the package report wrapper; use the documented `pnpm` commands
for persistent reports.

`pnpm test:private:reports` validates the reporting scripts and refreshes the
test panel in the root `README.md` after all its rounds have been finalized,
including the results of that command itself. It regenerates the available
systems' `summary.md` and `steps.md` files, creates missing files and directories,
and replaces existing local results rather than appending stale information.
Each OS summary has one row per suite/target/scenario. The newest `startedAt`
wins, with the highest round breaking timestamp ties and the report path as a
deterministic final tie-breaker. A new status, tag, application version or OS
version updates that row instead of adding another execution. Rows are sorted
by suite/target/scenario so status changes do not move a test to the end.
The README totals and step tables use those same latest results; raw JSON,
text and log files retain their existing persistence and overwrite rules.
This refresh also runs when the reporting tests fail, without hiding their failure.
If the README or its dashboard section does not exist, it is created; malformed
dashboard markers or other generation errors make the command fail explicitly.
Reports available locally replace that system's published data; systems without local
reports retain their previously published totals and coverage files. To
regenerate the panel manually, run:

```sh
pnpm run test:reports:readme
```

The panel summarizes runs and explicitly reported steps for macOS, Linux, WSL
and Windows. The README contains only the overall panel; each operating
system has a folder under `docs/markdown/testing/coverage/` with separate
`summary.md` and `steps.md` files. Its percentages describe reported execution
outcomes, not source-code coverage. The manual `test:reports:readme` command
does not run tests. The sequential `pnpm test:all` includes
`test:private:reports`, which refreshes the dashboard when that suite finishes.
To include tests completed later in the sequence, run either reporting command
again after the sequence ends.
The source reports remain Git-ignored, so the generated tables show their
filenames but do not link to local-only files.

### Private/focused commands

| Command | Scope |
| --- | --- |
| `pnpm test:private:about` | About workflow on Web/desktop |
| `pnpm test:private:about:unit` | About automation/helper unit tests |
| `pnpm test:private:about:desktop-menu` | macOS native About menu; supports `--keep-open` |
| `pnpm test:private:application` | All application component/composable tests |
| `pnpm test:private:tab-bar` | Focused TabBar test |
| `pnpm test:private:tab-bar:desktop` | Standalone desktop TabBar regression |
| `pnpm test:private:documentation` | Documentation, search, and Downloadables workflow |
| `pnpm test:private:documentation:unit` | Documentation and Downloadables unit/UI tests |
| `pnpm test:private:downloadables` | Full Downloadables catalog workflow |
| `pnpm test:private:settings` | Settings workflow |
| `pnpm test:private:settings:unit` | Settings controls, effects, and scenario tests |
| `pnpm test:private:requests` | Request parsing, code generation, and panel tests |
| `pnpm test:private:project` | Project structure and version tests |
| `pnpm test:private:flows` | Flow editor tests |
| `pnpm test:private:git` | Git panel tests |
| `pnpm test:private:workspaces` | Workspace menu workflow on Web/desktop |
| `pnpm test:private:workspaces:unit` | Workspace options and complete browser workflow |
| `pnpm test:private:environments` | Environment menu and .cenv workflow on Web/desktop |
| `pnpm test:private:environments:unit` | Environment options and complete browser workflow |
| `pnpm test:private:regression-plan` | Master-runner planning and macOS adapter tests |
| `pnpm test:private:reports` | Report persistence, rounds, replacement, interruption, command coverage and dashboard regeneration |
| `pnpm test:private:collections` | Standalone desktop Collections workflow |
| `pnpm test:private:collections:drag-drop` | Collections drag-and-drop workflow |
| `pnpm test:private:responsive` | Responsive selectors/window visibility workflow |
| `pnpm test:private:window-controls` | Window-control scenario tests |

The unit scopes run through Node's `node:test`; normal Node test-runner options
can be passed to them. Interactive scopes launch Chromium and/or the application.
Standalone interactive entry points that do not follow the `*.test.mjs` naming
pattern are `scripts-testes-carteiro/about-test/about-menu.desktop.mjs` and
`scripts-testes-carteiro/regression-test/tab-bar.desktop.mjs`.

### Regression commands

| Command | Registered scenario |
| --- | --- |
| `pnpm test:regression:all` | Focused regression commands with per-suite reports and cache |
| `pnpm test:regression:master` | Full randomized regression plan as one suite |
| `pnpm test:regression:about` | `about` |
| `pnpm test:regression:documentation` | `documentation` |
| `pnpm test:regression:settings` | `settings` |
| `pnpm test:regression:collections:drag-drop` | `collectionsDragDrop` |
| `pnpm test:regression:responsive` | `responsiveSelectors` |
| `pnpm test:regression:tab-bar` | `tabBar` |
| `pnpm test:regression:requests-menu` | `requestsMenu` |
| `pnpm test:regression:workspaces` | `workspaces` (fresh runtime) |
| `pnpm test:regression:environments` | `environments` (fresh runtime) |

The focused aliases select the scenario and default to both targets. Add
`--target=web|desktop|both` to choose a target. They also accept the supported
master-runner flags shown below.

### Runner flags

These are project-specific flags; they are not all accepted by every command.
Unknown or invalid values fail before the workflow starts.

| Flag | Accepted values | Runner scope |
| --- | --- | --- |
| `--target` | `web`, `desktop`, `both` | About, documentation, Downloadables, settings, Workspaces, Environments, Collections drag-and-drop, responsive, regression |
| `--runs` | Positive safe integer | All private and regression package commands |
| `--tag` | Non-empty label; repeatable | All private and regression package commands |
| `--open` | `menu`, `shortcut` | About |
| `--close` | `x`, `close`, `backdrop` | About |
| `--topics` | Positive safe integer | Documentation |
| `--search-for-words` | Count, comma-separated terms, or JSON string array | Documentation and regression |
| `--downloadables-action` | `random`, `download`, `open`, `both` | Documentation and regression |
| `--settings-actions` | `random`, `all`, count, or comma-separated action IDs | Settings and regression |
| `--action` | `random`, `download`, `open`, `both` | Downloadables |
| `--scenario` | Comma-separated registered names | Full regression runner |
| `--keep-open` | No value | macOS native About menu |

`--scenario` accepts `about`, `documentation`, `settings`,
`collectionsDesktop`, `collectionsDragDrop`, `responsiveSelectors`, `tabBar`,
`requestsMenu`, `workspaces`, and `environments`. The seven Workspace count flags, their defaults
and the required creation/deletion inequality are documented in
[workspaces.md](./workspaces.md). `--search-for-words` accepts a positive count, a
comma-separated phrase list, or a JSON array when a phrase contains commas.
Settings action IDs are listed in [settings.md](./settings.md).
The seven Environment count flags, defaults and the creation/deletion invariant
are listed in [environments.md](./environments.md).

## Complete test-file inventory

`node:test` files are run by the private scope shown below. In addition to the
interactive files identified in each row, `selectors-visual.test.mjs` is an
interactive responsive runner, not an ordinary unit-test file.

| Scope | Available files |
| --- | --- |
| About | `scripts-testes-carteiro/about-test/accessibility.test.mjs`, `macos.test.mjs`, `paths.test.mjs`, `platform.test.mjs`, `shared.test.mjs`, `webdriver-interactions.test.mjs`, `webdriver.test.mjs`, `windows-window.test.mjs`; interactive: `about.test.mjs`, `about-menu.desktop.mjs` |
| Application | `scripts-testes-carteiro/app-test/platforms/web/core-composables.test.mjs`, `tab-bar.test.mjs`, `terminal-panel.test.mjs` |
| Documentation | `scripts-testes-carteiro/documentation-test/documentation-examples.test.mjs`, `documentation-view.test.mjs`, `downloadables.test.mjs`, `scenario.test.mjs`, `search.test.mjs`; interactive: `documentation-menu.test.mjs`, `downloadables-menu.test.mjs` |
| Regression | `scripts-testes-carteiro/regression-test/regression-plan.test.mjs`, `platforms/macos/collections.test.mjs`; interactive: `regression.test.mjs`, `collections-drag-drop.test.mjs`, `collections-visual.test.mjs`, `tab-bar.desktop.mjs` |
| Reports | `scripts-testes-carteiro/test-report/run.test.mjs`; shared package-command wrapper: `scripts-testes-carteiro/test-report/run.mjs` |
| Settings | `scripts-testes-carteiro/settings-test/controls.test.mjs`, `dom.test.mjs`, `effects.test.mjs`, `scenario.test.mjs`; interactive: `settings-menu.test.mjs` |
| Workspaces | `scripts-testes-carteiro/workspaces-test/options.test.mjs`, `platforms/web.test.mjs`; interactive: `workspaces-menu.mjs`; platform adapters: `platforms/dom.mjs`, `macos.mjs`, `native.mjs`, `windows.ps1` |
| Environments | `scripts-testes-carteiro/environments-test/options.test.mjs`, `platforms/web.test.mjs`; interactive: `environments-menu.mjs`; adapters: `platforms/dom.mjs`, `macos.mjs`; native dialogs reuse Workspace platform helpers |
| Requests | `scripts-testes-carteiro/requests-test/code-generators.test.mjs`, `pasted-requests.test.mjs`, `request-settings-panels.test.mjs` |
| Project | `scripts-testes-carteiro/project-test/source-structure.test.mjs`, `sync-version.test.mjs` |
| Flows | `scripts-testes-carteiro/flows-test/flow-editor.test.mjs` |
| Git | `scripts-testes-carteiro/git-test/git-panels.test.mjs` |
| Responsive | `scripts-testes-carteiro/responsive-test/selectors-visual.test.mjs` (interactive runner) |
| Window controls | `scripts-testes-carteiro/window-control-test/scenario.test.mjs` |

## Results and prerequisites

Node test success reports `pass` and `fail` counts in TAP output. Interactive
scenarios report `START`, `PASS`, and sometimes `SKIP`; `SKIP` means the
interaction is not supported by that platform adapter. Failures return exit
code 1 and include their target, platform, scenario, phase, and error.

To add or change a test, update its source test and the corresponding area page
and inventory here. Use synthetic credentials and deterministic fixtures.
