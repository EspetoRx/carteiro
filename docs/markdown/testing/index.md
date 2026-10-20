# Carteiro automated test guide

This guide documents the automated tests under `scripts/`: what each test file
checks, how to run it, what output to expect, and which parts need a browser or a
desktop installation. The individual pages are organized by area:

- [About, WebDriver, accessibility, and shared test helpers](./about-and-automation.md)
- [Application state, tabs, and developer tools](./application.md)
- [Documentation, search, and Downloadables](./documentation.md)
- [Regression scenarios and collections](./regression.md)
- [Settings and preferences](./settings.md)
- [Requests, generated code, and pasted snippets](./requests.md)
- [Project structure and version synchronization](./project.md)
- [Flow editor](./flows.md)
- [Git panels](./git.md)
- [Responsive layout and window controls](./visual-and-window.md)

## Test types and prerequisites

The repository has two complementary kinds of automated test:

1. **Node.js tests** use `node:test` and report individual assertions in TAP
   format. Many are fast and deterministic; UI tests launch Chromium with
   Playwright and substitute network, native IPC, filesystem, or Monaco editor
   dependencies with controlled fixtures.
2. **Interactive test runners** launch the application to exercise a complete
   workflow in the Web or desktop target. These runners are invoked through
   package scripts or directly with Node. Desktop tests use the platform's
   accessibility automation or WebDriver as documented on each page.

Install the repository dependencies first (`pnpm install`). UI tests require the
Playwright Chromium browser to be available. Desktop tests additionally require
the Rust/Tauri build toolchain and `tauri-driver`; the macOS native-accessibility
tests also require macOS automation permissions. Some test runners build an
isolated desktop application automatically. Do not run desktop GUI scenarios
concurrently against the same machine or display.

## Running tests

Run every `node:test` file serially:

```sh
node --test --test-concurrency=1 scripts
```

This broad command also starts files named `*.test.mjs` that are interactive
application runners; it can open Chromium and desktop windows, takes longer,
and requires every platform-specific prerequisite below. For a focused run,
prefer the explicit file commands on the area pages. Do not run multiple
desktop GUI tests at once.

Run a single test file, or a related group, by passing its path:

```sh
node --test scripts/requests-test/pasted-requests.test.mjs
node --test scripts/settings-test/controls.test.mjs scripts/settings-test/effects.test.mjs
```

Run interactive workflows with the package scripts or the runner itself:

```sh
pnpm test:about --target=web --open=menu --close=close --runs=2
pnpm test:documentation --target=web --topics=3 --search-for-words="HTTP,JSON"
pnpm test:regression --target=web --scenario=requestsMenu
```

Option names and supported values are specific to each runner. Invalid values
are expected to fail before the test application is started. For example,
`--topics=0` is invalid; use `--topics=3`.

## Reading the results

A successful Node test run ends with a summary similar to:

```text
ℹ tests 2
ℹ pass 2
ℹ fail 0
ℹ duration_ms 18.4
```

The exact duration and individual test names depend on the machine and Node
version. A nonzero `fail` count produces a nonzero process exit code; use the
first assertion failure and its stack to locate the failing case.

Interactive regression scenarios print `START`, `PASS`, and sometimes `SKIP`
messages. `SKIP` means that a platform does not expose that particular native
interaction through the automation interface; it is not a passing assertion
for the skipped interaction. A successful regression summary is:

```text
Resumo da regressão
Nenhum teste falhou.
```

If any step fails, the runner reports `NÃO PASSOU`, includes the target,
platform, scenario, phase, and error, and returns exit code 1. Some workflows
use public network services; those dependencies and platform limitations are
called out on their respective pages.

## Test inventory

| Area | Documented test files | Main coverage |
| --- | --- | --- |
| [About and automation](./about-and-automation.md) | `about-test/*.test.mjs` and `about.test.mjs` | About modal paths, accessibility, platform adapters, retry logic, and Windows window metrics |
| [Application](./application.md) | `app-test/platforms/web/*.test.mjs` | TabBar, core composables, file sessions, Flow execution, and terminal panel |
| [Documentation](./documentation.md) | `documentation-test/*.test.mjs` and menu runners | Documentation pages, search, downloads, and distributed examples |
| [Regression](./regression.md) | `regression-test/*.test.mjs` and regression runners | Scenario lifecycle, collections, menus, random regression, and drag-and-drop |
| [Settings](./settings.md) | `settings-test/*.test.mjs` and `settings-menu.test.mjs` | Settings controls, effects, persistence, profiles, shortcuts, and desktop coverage |
| [Requests](./requests.md) | `requests-test/*.test.mjs` | Code generation, pasted request parsing, and request/response panels |
| [Project](./project.md) | `project-test/*.test.mjs` | Source organization and version synchronization |
| [Flows](./flows.md) | `flows-test/*.test.mjs` | Flow editing, drag ordering, execution results, and file actions |
| [Git](./git.md) | `git-test/*.test.mjs` | Git panel, file tree, commands, and history |
| [Visual and window](./visual-and-window.md) | responsive and window-control tests | Responsive selectors, window buttons, dragging, and resize behavior |

To add or change a test, update the relevant source test and its corresponding
page together. Keep examples deterministic, use synthetic credentials and
fixtures, and preserve platform-specific `SKIP` messages where a native action
cannot be automated.
