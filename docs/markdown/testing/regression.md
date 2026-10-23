# Regression suite and collection interaction tests

The regression suite runs independent workflows in a randomized order while
keeping a clear failure summary. Collection tests use a bundled workspace
fixture; they never alter a user's existing workspace or invoke Git. Desktop
regression requires a working Tauri build and automation driver.
On macOS, the documentation search dismisses WebKit's native search popup with
Tab after updating the field, preserving the query so opening the collection
fixture through Downloadables continues to query the main application window.
Topic selection also retries stale accessibility references. Folder context
actions skip stale entries during lookup and retry activation if the tree changes.
Permission errors still fail immediately; other platforms use their existing adapters.

## Main regression runner

```sh
pnpm test:regression:all
pnpm test:regression:master --target=web --runs=2
pnpm test:regression:requests-menu --target=web
pnpm test:regression:master --target=both --scenario=about,settings
pnpm test:regression:settings --target=web --settings-actions=general-ssl,appearance-nord
pnpm test:regression:view-menu --target=both
pnpm test:regression:documentation --target=web --downloadables-action=open
pnpm test:regression:workspaces --target=web
pnpm test:regression:environments --target=web
pnpm test:regression:requests-menu --target=desktop
pnpm test:regression:workspaces --target=desktop
pnpm test:regression:environments --target=desktop
pnpm test:regression:flows --target=both
```

Options:

- `--target=web|desktop|both`; `both` exercises each target in randomized
  order.
- `--runs=N` repeats the suite for a positive safe integer.
- `--tag=VALUE` labels reports; repeat the flag to attach multiple tags.
- `--scenario=name[,name...]` selects registered scenarios: `about`,
  `documentation`, `settings`, `viewMenu`, `collectionsDesktop`, `collectionsDragDrop`,
  `responsiveSelectors`, `tabBar`, `requestsMenu`, `workspaces`,
  `environments`, and `flows`.
- `flows` exercises the Flow menu, editor tabs, imports, exports, deletion and
  responsive AppHeader. It accepts the Flow count flags documented in
  [flows.md](./flows.md), including `--delete-how-many-flows=N`.
- `--search-for-words=N|term,term|JSON-array`,
  `--downloadables-action=random|download|open|both`, and
  `--settings-actions=random|all|N|id,id` control scenario data.
- Workspace scenarios accept the seven count flags described in
  [workspaces.md](./workspaces.md), including the creation/deletion invariant.
- Environment scenarios accept their seven independent count flags described in
  [environments.md](./environments.md), including the creation/deletion invariant.

`test:regression:all` is the sequential aggregate of focused commands, with a
separate report and cache entry for each command. `test:regression:master` is
the direct full randomized suite with one report; it is not run by the
aggregate. Use `--force` with `test:regression:all` to bypass cached passing
reports and execute every applicable focused command again.

The `workspaces` scenario always receives its own fresh runtime before and
after execution, including on platforms where other scenarios share a runtime.
It asserts the initial one-workspace condition and leaves no imported/deleted
workspace state for later scenarios.
The `environments` scenario has the same mandatory fresh-runtime boundary,
asserts an initial single environment and leaves no imported/deleted state for
later scenarios.
The `flows` scenario also receives a fresh runtime, so its generated
workspaces, Flows and tabs cannot affect other regression scenarios.

On Windows, the desktop `requestsMenu` regression additionally imports and
exports synthetic request files using the native Open, Save, and folder dialogs.
The `workspaces` and `environments` regression scenarios already exercise their
native file-dialog imports and exports through their shared platform adapters;
each scenario uses a fresh runtime and removes its temporary fixtures. The
Windows-specific request flow runs only on Windows desktop and closes imported
tabs after checking the saved `.creq` files. Other operating systems continue
to use their existing regression dialog paths.

Package commands persist logs and environment/result metadata under `tests-carteiro/`,
with a log, JSON metadata and readable `.txt` summary per round and application version. This applies to
focused aliases, `all`, and `all --scenario=...`. Repeating the same report
identity replaces the previous files. Each reported round starts a fresh Node
process; random ordering and runtime sharing/isolation inside the round remain
unchanged. See [persistent report options and overwrite rules](./index.md#persistent-reports-for-every-test-command).

Without `--scenario`, the runner also performs final collection checks and Quit
on desktop; desktop window controls run afterward. A selected scenario omits
these additional final workflows.

Example success output:

```text
[round 1/1][web] START requestsMenu
[round 1/1][web] PASS requestsMenu

Resumo da regressão
Nenhum teste falhou.
```

Failures print `NÃO PASSOU` with `setup`, `scenario`, or `cleanup` phase,
dispose the affected runtime, and continue to independent scenarios, targets,
and rounds. The final exit code is 1 if any failure was recorded. A scenario
that logs `SKIP` is intentionally unsupported for that target and is not
counted as a pass for the skipped operation.

## Test files and individual cases

### `regression-plan.test.mjs`

Tests the runner lifecycle: successful steps share a runtime and final steps
run last; isolated runs dispose between scenarios; a timeout stops dependent
steps and restarts cleanly; setup failure is reported and retried for the next
independent workflow; scenario and cleanup failures are both retained; final
cleanup errors are reported; failures in collections/Quit/window controls do
not prevent later targets or rounds on Linux, macOS, and Windows; empty scenario
lists do not create a runtime; persistent setup failures produce a complete
summary.

```sh
pnpm test:private:regression-plan
```

### `collections-drag-drop.test.mjs`

Imports `left-sidebar-collections-requests-visual-tests.cwsk`, opens the
Collections sidebar, drags the **04 - GraphQL & realtime** folder before
**03 - Authentication & scripts**, then moves **Root - POST JSON** before
**Root - GET echo with query params**. It checks the resulting order in the
tree, not just that a pointer gesture was sent.

```sh
pnpm test:private:collections:drag-drop --target=web
pnpm test:private:collections:drag-drop --target=both
```

On Web, Playwright generates the drag gesture. Desktop uses WebDriver pointer
actions or native macOS accessibility support. The fixture is imported as a
copy and disposed after the run.

### `collections-visual.test.mjs` and the `collectionsVisual` final scenario

`collections-visual.test.mjs` is an interactive desktop runner that calls
`exerciseDesktopCollectionTests`. It imports the workspace fixture, checks
sidebar icons and panel switching, creates root/nested folders and requests
through buttons and localized context menus, and verifies creation/deletion
dialogs and tree state.

The separate `collectionsVisual` final scenario in `collections-visual.mjs`
runs in the Web target. It covers collection creation, nesting and context
actions, and verifies that request, folder, and tab context menus close on
Escape and outside left/right clicks. It also collects browser page errors.
The desktop runner is available as `pnpm test:private:collections`; the Web
scenario runs at the end of the full regression suite.

#### Collection menus and the status bar (Linux/WebDriver)

Request and folder context menus are teleported to `document.body` so they
are not trapped in the sidebar's stacking context below the status bar.
On native Ubuntu/WebKitGTK, the implicit WebDriver scroll could place the
last nested folder destination behind the status bar, causing
`element click intercepted`. Collection text clicks now explicitly scroll
the exact target into view and wait until its center is unobstructed before
sending a native WebDriver click; they do not bypass hit testing with a
JavaScript click or skip folder movement.

`collections-desktop.test.mjs`, included in `pnpm test:private:regression-plan`,
checks exact text selection, scrolling and waiting before native input, and
missing-target errors. A browser regression places both request and folder
menu actions directly over the real status bar, verifies hit testing, and
checks the emitted move/paste payloads. The stacking fix is shared across
platforms; the separate macOS accessibility adapter remains unchanged.

#### macOS collection context-menu matching

The macOS adapter compares button names/descriptions exactly. In AppleScript,
`repeat with candidate in ...` produces a reference to a list item, not its
text value. Comparing a button label directly with that reference caused
`Timed out waiting for desktop buttons request context-menu actions` even
when **Delete request**, **Copy request**, **Move to...**, and **Move to folder**
were present. The adapter now converts each candidate to text before comparing,
both in batched presence checks and in the coordinate fallback's exact-match
ranking. This fixes matching rather than increasing the timeout or accepting
partial action names such as **Paste request here** for **Paste request**.

The **Before** and **After** destination buttons explicitly use the sibling
request's name as their accessible label; the visible HTTP method badge no
longer changes that label to `GET <request name>`. Tab context-menu
opening/dismissal is checked through the `tab-context-close` DOM identifier,
not a window-wide **Close tab** label that can also belong to persistent
tab-strip buttons.

```sh
pnpm test:private:regression-plan
pnpm test:private:collections
```

The focused tests execute the adapter's generated AppleScript against fixture
records on macOS. They cover exact names, localized descriptions, all four
request actions in one query, rejection of partial labels/non-button roles,
and exact-match priority in the pointer fallback. The tab-menu test verifies
identifier-scoped presence and dismissal. AppleScript cases are explicitly
skipped on Windows/Linux; their WebDriver path is unchanged. The desktop
command remains the end-to-end validation of the real accessibility tree,
copy/paste, reordering, folder movement, menu dismissal, and deletion.

### `regression.test.mjs`

This is the executable master runner rather than a standalone assertion file.
Its scenario registry combines About, Documentation and Downloadables,
Settings, request-menu actions, TabBar, collection creation/reordering, and
responsive selectors. On desktop it also tests Quit and window controls.
Platform limitations are explicit: Windows About shortcuts and Windows
Requests accelerators may be `SKIP` while their menu routes and shortcut labels
remain tested.

### Focused menu and visual commands

```sh
pnpm test:regression:requests-menu
pnpm test:regression:tab-bar
pnpm test:private:collections
pnpm test:private:collections:drag-drop --target=desktop
pnpm test:private:responsive --target=web
```

The Requests menu scenario checks all visible actions and shortcut labels,
enabled/disabled state with zero, one, and multiple request tabs, collection
eligibility, header actions, and native menu items on macOS/Windows. Windows
desktop validates shortcut labels but records `SKIP` for synthetic keyboard
activation because automation cannot trigger Tauri accelerators reliably.
Web/Linux have no native Tauri menu and record a corresponding `SKIP`.
Linux still exercises native file dialogs: open/save/batch-folder cancellation
and successful request imports/exports, including spaces and Unicode paths,
use the [shared GTK/AT-SPI helper](./about-and-automation.md#shared-linux-native-file-dialogs).
The tests verify exported request fields and files in the exact selected
directory; they do not replace dialogs with IPC mocks.
