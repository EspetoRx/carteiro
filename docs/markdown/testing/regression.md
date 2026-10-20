# Regression suite and collection interaction tests

The regression suite runs independent workflows in a randomized order while
keeping a clear failure summary. Collection tests use a bundled workspace
fixture; they never alter a user's existing workspace or invoke Git. Desktop
regression requires a working Tauri build and automation driver.

## Main regression runner

```sh
pnpm test:regression --target=web --runs=2
pnpm test:regression --target=web --scenario=requestsMenu
pnpm test:regression --target=both --scenario=about,settings
pnpm test:regression --target=web --settings-actions=general-ssl,appearance-nord
pnpm test:regression --target=web --downloadables-action=open
```

Options:

- `--target=web|desktop|both`; `both` exercises each target in randomized
  order.
- `--runs=N` repeats the suite for a positive safe integer.
- `--scenario=name[,name...]` selects registered scenarios: `about`,
  `documentation`, `settings`, `collectionsDesktop`, `collectionsDragDrop`,
  `responsiveSelectors`, `tabBar`, and `requestsMenu`.
- `--search-for-words=N|term,term|JSON-array`,
  `--downloadables-action=random|download|open|both`, and
  `--settings-actions=random|all|N|id,id` control scenario data.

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
node --test scripts/regression-test/regression-plan.test.mjs
```

### `collections-drag-drop.test.mjs`

Imports `left-sidebar-collections-requests-visual-tests.cwsk`, opens the
Collections sidebar, drags the **04 - GraphQL & realtime** folder before
**03 - Authentication & scripts**, then moves **Root - POST JSON** before
**Root - GET echo with query params**. It checks the resulting order in the
tree, not just that a pointer gesture was sent.

```sh
pnpm test:collections:drag-drop --target=web
pnpm test:collections:drag-drop --target=both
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
The desktop runner is available as `pnpm test:desktop:collections`; the Web
scenario runs at the end of the full regression suite.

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
pnpm test:desktop:collections
pnpm test:desktop:collections:drag-drop
pnpm test:responsive:selectors --target=web
```

The Requests menu scenario checks all visible actions and shortcut labels,
enabled/disabled state with zero, one, and multiple request tabs, collection
eligibility, header actions, and native menu items on macOS/Windows. Windows
desktop validates shortcut labels but records `SKIP` for synthetic keyboard
activation because automation cannot trigger Tauri accelerators reliably.
Web/Linux have no native Tauri menu and record a corresponding `SKIP`.
