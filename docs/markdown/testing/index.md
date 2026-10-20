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
- [Workspace menus, files and lifecycle](./workspaces.md)
- [Environment menus, variables and .cenv lifecycle](./environments.md)
- [Requests, generated code, and pasted snippets](./requests.md)
- [Project structure and version synchronization](./project.md)
- [Flow editor](./flows.md)
- [Git panels](./git.md)
- [Responsive layout and window controls](./visual-and-window.md)

## Setup and execution

Install dependencies with `pnpm install`; install Playwright Chromium with
`pnpm exec playwright install chromium` when needed. UI tests use controlled
fixtures. Desktop workflows additionally need the Tauri/Rust toolchain, a
graphical session, and `tauri-driver`; macOS accessibility tests need automation
permissions. Do not run desktop GUI workflows concurrently.

Commands use two namespaces:

- **Private/focused tests:** `pnpm test:private:<scope>` run one area or one
  explicitly named unit/workflow scope.
- **Regression tests:** `pnpm test:regression:<scope>` run a registered master
  regression scenario. `pnpm test:regression:all` runs the full suite.

Arguments after a command are forwarded to its runner, for example:

```sh
pnpm test:private:about --target=web --open=menu --close=close --runs=2
pnpm test:private:settings --target=web --settings-actions=general-ssl,appearance-nord
pnpm test:regression:requests-menu --target=web
pnpm test:regression:all --target=both --runs=2
```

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
| `pnpm test:private:collections` | Standalone desktop Collections workflow |
| `pnpm test:private:collections:drag-drop` | Collections drag-and-drop workflow |
| `pnpm test:private:responsive` | Responsive selectors/window visibility workflow |
| `pnpm test:private:window-controls` | Window-control scenario tests |

The unit scopes run through Node's `node:test`; normal Node test-runner options
can be passed to them. Interactive scopes launch Chromium and/or the application.
Standalone interactive entry points that do not follow the `*.test.mjs` naming
pattern are `scripts/about-test/about-menu.desktop.mjs` and
`scripts/regression-test/tab-bar.desktop.mjs`.

### Regression commands

| Command | Registered scenario |
| --- | --- |
| `pnpm test:regression:all` | Full randomized suite |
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
| `--runs` | Positive safe integer | About; regression runner and scoped aliases |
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
| About | `scripts/about-test/accessibility.test.mjs`, `macos.test.mjs`, `paths.test.mjs`, `platform.test.mjs`, `shared.test.mjs`, `webdriver-interactions.test.mjs`, `webdriver.test.mjs`, `windows-window.test.mjs`; interactive: `about.test.mjs`, `about-menu.desktop.mjs` |
| Application | `scripts/app-test/platforms/web/core-composables.test.mjs`, `tab-bar.test.mjs`, `terminal-panel.test.mjs` |
| Documentation | `scripts/documentation-test/documentation-examples.test.mjs`, `documentation-view.test.mjs`, `downloadables.test.mjs`, `scenario.test.mjs`, `search.test.mjs`; interactive: `documentation-menu.test.mjs`, `downloadables-menu.test.mjs` |
| Regression | `scripts/regression-test/regression-plan.test.mjs`, `platforms/macos/collections.test.mjs`; interactive: `regression.test.mjs`, `collections-drag-drop.test.mjs`, `collections-visual.test.mjs`, `tab-bar.desktop.mjs` |
| Settings | `scripts/settings-test/controls.test.mjs`, `dom.test.mjs`, `effects.test.mjs`, `scenario.test.mjs`; interactive: `settings-menu.test.mjs` |
| Workspaces | `scripts/workspaces-test/options.test.mjs`, `platforms/web.test.mjs`; interactive: `workspaces-menu.mjs`; platform adapters: `platforms/dom.mjs`, `macos.mjs`, `native.mjs`, `windows.ps1` |
| Environments | `scripts/environments-test/options.test.mjs`, `platforms/web.test.mjs`; interactive: `environments-menu.mjs`; adapters: `platforms/dom.mjs`, `macos.mjs`; native dialogs reuse Workspace platform helpers |
| Requests | `scripts/requests-test/code-generators.test.mjs`, `pasted-requests.test.mjs`, `request-settings-panels.test.mjs` |
| Project | `scripts/project-test/source-structure.test.mjs`, `sync-version.test.mjs` |
| Flows | `scripts/flows-test/flow-editor.test.mjs` |
| Git | `scripts/git-test/git-panels.test.mjs` |
| Responsive | `scripts/responsive-test/selectors-visual.test.mjs` (interactive runner) |
| Window controls | `scripts/window-control-test/scenario.test.mjs` |

## Results and prerequisites

Node test success reports `pass` and `fail` counts in TAP output. Interactive
scenarios report `START`, `PASS`, and sometimes `SKIP`; `SKIP` means the
interaction is not supported by that platform adapter. Failures return exit
code 1 and include their target, platform, scenario, phase, and error.

To add or change a test, update its source test and the corresponding area page
and inventory here. Use synthetic credentials and deterministic fixtures.
