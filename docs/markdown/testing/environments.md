# Environment menu tests

The Environment suite exercises the real AppHeader, keyboard shortcuts and
available Tauri menus. It uses a fresh profile with one Development environment,
synthetic `.cenv` fixtures and no network requests or credentials.

## Commands

```sh
pnpm test:private:environments --target=web
pnpm test:private:environments --target=desktop
pnpm test:private:environments:unit
pnpm test:regression:environments --target=both
pnpm test:regression:all --target=web --scenario=environments,workspaces --runs=2
```

Linux/WSL needs an X11 graphical session or Xvfb:

```sh
xvfb-run -a pnpm test:private:environments --target=desktop
```

Desktop requires the Tauri/Rust toolchain. Windows/Linux use `tauri-driver`;
Windows also uses PowerShell UI Automation, scoped to the test process.
macOS uses System Events with Accessibility and Automation permissions.
Isolated test builds disable developer tools, matching release behavior and
preventing Web Inspector from consuming macOS `Cmd+Option+I` (Import Environment).
If reusing a binary with `CARTEIRO_DESKTOP_BINARY`, it must also have developer
tools disabled; otherwise omit the override to rebuild the isolated test binary.
Linux native file dialogs require `xdotool` and `xprop` in the same X11 session.
Do not run desktop GUI workflows concurrently.

## Private and regression count options

All seven flags accept non-negative safe integers. Unknown names, fractions,
negative values and unsafe integers fail before any application is launched.

| Flag | Default | Scope |
| --- | --- | --- |
| `--create-how-many-environments` | 3 | Successfully created environments |
| `--import-how-many-environments` | 2 | Successfully imported environments |
| `--check-over-how-many-environments` | 2 | Adjacent next/previous pairs, capped by available pairs |
| `--export-how-many-environments` | 1 | Exports through the environment submenu |
| `--export-how-many-actuals-environments` | 1 | Active-environment exports |
| `--delete-how-many-environments` | 1 | Confirmed submenu deletions |
| `--delete-how-many-actual-environments` | 1 | Confirmed active-environment deletions |

The `actuals` spelling in the export flag is intentional. Counts refer to
**environments**, not workspaces. The runner requires the exact inequality:

```text
create-how-many-environments + import-how-many-environments
  > delete-how-many-environments + delete-how-many-actual-environments
```

The initial environment and cancelled/conflicting operations do not count.
This is a scenario precondition, not an application restriction: users may
delete the last environment. Export counts cycle through available targets.
Submenu deletions alternate other/active targets when at least two are
requested. The deterministic browser test covers both.

```sh
pnpm test:private:environments --target=web \
  --create-how-many-environments=3 --import-how-many-environments=2 \
  --check-over-how-many-environments=3 --export-how-many-environments=2 \
  --export-how-many-actuals-environments=2 --delete-how-many-environments=2 \
  --delete-how-many-actual-environments=1
```

## Routes and file dialogs

For every enabled action with a shortcut, each invocation independently chooses
AppHeader/native menu/shortcut with probability **1/3** each on macOS/Windows.
On Web/Linux it chooses AppHeader/shortcut with probability **1/2** each.
Linux does not install a native application menu. Random draws need not cover
every route in one run; the option test verifies exact route slots and the
browser test alternates eligible routes deterministically.

“Export environment...” and “Delete environment...” have no keyboard binding:
they choose AppHeader/native menu equally when available, otherwise AppHeader.
Boundary checks deliberately send the disabled navigation shortcut and verify
that it does not wrap; they do not try to activate a disabled native item.

Desktop import/export uses actual system dialogs. Browser import uses the real
file input fallback. This fallback does not grant write access, so no autosave
prompt is expected there. Desktop imports explicitly choose memory-only
autosave before handling an optional name-conflict modal.
Browser export uses a controlled picker with actual origin-private filesystem
handles; tests verify cancellation, completed writes and JSON contents. This
is not presented as automation of the browser's OS save dialog.

On macOS, WebKit accessibility can repeat the first variable's fields for
new rows even when the underlying data is correct. The adapter therefore
verifies variable values through additional real temporary `.cenv` exports,
not injected application state or invented success. These verification-only
exports are additional to the configurable export action counts, and their
directories are removed immediately after reading.
Unicode form input uses accessibility values followed by native input events;
it neither reads nor changes the user's clipboard.

## Assertions and application behavior

- All nine menu actions exist. Enabled states are checked with one environment,
  many environments, list boundaries and **No Environment**. Both AppHeader and
  available native menus must close on outside click and Escape.
- Create checks Cancel, Close, case-insensitive duplicate names with surrounding
  whitespace, the red error and disabled confirmation, creation and activation.
  Default names cover `Default` as a literal name, long text and Unicode.
- Add Variable checks key/value/target fields, the active target preselection,
  Cancel, Close, actual stored values and duplicate rejection without
  overwriting the existing value. Keys are trimmed and **case-sensitive**, as
  variable lookup is case-sensitive. Duplicate checks are scoped to the chosen
  environment; the same key is valid in a different environment. Script
  `env.set` continues to update an existing variable intentionally.
- Next/Previous select adjacent IDs without wrapping. From No Environment,
  Next selects the first entry and Previous does nothing.
- Import checks the system/file-input cancellation, exact variable keys/values,
  activation and count. Every other successful import uses an existing name,
  checks the conflict modal, supplies a unique name and confirms. Default
  import count 2 covers normal and renamed imports. Conflict Cancel/Close are
  always checked without adding environments.
- Both export routes check Cancel and Save, `.cenv` JSON, the chosen name,
  variables, enabled/show flags for imported data and unchanged selection.
- Both delete routes check target name, the irreversible warning, Cancel,
  Close and confirmation. Deleting another environment preserves selection;
  deleting the active one selects No Environment.
- No Environment is a genuine empty selection, persisted across DOM reload.
  It must not substitute the first environment's variables.
- Menu and full selector names are checked at widths 1280, 900, 640, 375 and
  320, then restored. These are environment names; existing workspace label
  layout is separately covered by the Workspace suite.

## Organization and isolation

`scripts/environments-test/scenario.mjs` owns the shared scenario,
`options.mjs` the count/probability contract, and `fixtures.mjs` the temporary
`.cenv` files. `platforms/dom.mjs` implements browser/WebDriver controls;
`platforms/macos.mjs` implements accessibility and native value verification.
Shared modal/file-dialog helpers and Windows UI Automation are reused from
`scripts/workspaces-test/platforms/`; no duplicate OS dialog implementation is
introduced.

`options.test.mjs` checks all counts and equal route slots.
`platforms/web.test.mjs` runs the complete browser workflow with deterministic
routes and both active/inactive submenu deletions. A focused state test also
checks case-sensitive keys, intentional script updates, deleting the last
environment, persistence after reload and disabled actions with an empty list.

The regression scenario is registered as `environments` with `freshRuntime`:
it disposes any preceding shared runtime, starts with one environment, and
disposes its own runtime afterward on every platform. Profiles and temporary
files are cleaned without modifying the user's normal application profile.

See [the complete inventory](./index.md),
[regression lifecycle](./regression.md) and
[Workspace tests](./workspaces.md).
