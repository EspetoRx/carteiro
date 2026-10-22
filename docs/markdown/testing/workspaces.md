# Workspace menu tests

The Workspace suite exercises the AppHeader, keyboard shortcuts and, where
available, the Tauri menu. It runs with a fresh application profile and synthetic
data; it never imports a user's workspaces or clones a remote repository.

## Commands

```sh
pnpm test:private:workspaces --target=web
pnpm test:private:workspaces --target=desktop
pnpm test:private:workspaces:unit
pnpm test:private:workspaces:windows-dialogs
pnpm test:regression:workspaces --target=both
pnpm test:regression:master --target=web --scenario=workspaces --runs=2
```

On Linux/WSL, use a graphical X11 session or Xvfb:

```sh
xvfb-run -a pnpm test:private:workspaces --target=desktop
```

Desktop requires the Tauri toolchain, Git and a working automation driver.
macOS uses System Events accessibility/automation permissions. Windows uses
WebDriver and PowerShell UI Automation. Linux uses WebDriver and the
[shared GTK/AT-SPI file-dialog adapter](./about-and-automation.md#shared-linux-native-file-dialogs).
On Ubuntu, install the dialog automation tools with
`sudo apt install xdotool x11-utils python3-gi gir1.2-atspi-2.0` before running under X11/XWayland or WSL/Xvfb. The
runner checks for them before building or launching the desktop app. Do not run
desktop GUI tests concurrently.

On Windows, `pnpm test:private:workspaces:windows-dialogs` runs only the native
workspace file-dialog checks. It opens and cancels the system import/export
dialogs, imports a temporary `.cwsk` fixture, exports it through the native
save dialog, verifies the exported workspace data and removes the temporary
files. The full desktop workspace suite also exercises import/export through
these Windows dialogs; this focused command is intended for faster diagnosis.

## Counts

All seven options accept non-negative safe integers, both in the private runner
and in the regression runner:

| Option | Default | Operation |
| --- | --- | --- |
| `--create-how-many-workspaces` | 3 | Create and activate named workspaces |
| `--import-how-many-workspaces` | 1 | Import synthetic `.cwsk` files |
| `--check-over-how-many-workspaces` | 2 | Check adjacent next/previous pairs, up to available pairs |
| `--export-how-many-workspaces` | 1 | Export via the workspace submenu |
| `--export-how-many-actuals-workspaces` | 1 | Export the active workspace |
| `--delete-how-many-workspaces` | 1 | Delete via the workspace submenu |
| `--delete-how-many-actual-workspaces` | 1 | Delete the active workspace |

The spelling of `actuals` in the export flag is intentional. Before starting
the application the runner requires:

```text
create-how-many-workspaces + import-how-many-workspaces
  > delete-how-many-workspaces + delete-how-many-actual-workspaces
```

This protects the application's last-workspace rule. The initial workspace,
cancelled operations and the additional desktop Git clone are not counted in
this inequality. Export counts may exceed the number of workspaces: the
scenario cycles through the available entries.

```sh
pnpm test:private:workspaces --target=web \
  --create-how-many-workspaces=4 --import-how-many-workspaces=2 \
  --check-over-how-many-workspaces=3 --export-how-many-workspaces=2 \
  --export-how-many-actuals-workspaces=2 --delete-how-many-workspaces=2 \
  --delete-how-many-actual-workspaces=1
```

## Routes and platform boundaries

For actions with a shortcut, each invocation draws an independent uniform
route: AppHeader/native menu/shortcut each have probability **1/3** on macOS
and Windows; AppHeader/shortcut each have probability **1/2** on Web and Linux.
The application does not install a native Workspace menu on Linux. In the
Linux desktop WebDriver run, next/previous Workspace use AppHeader because the
GTK driver maps the bracket shortcut to a different physical key on some
keyboard layouts. Other supported shortcuts still use the randomized route.
A random run is not guaranteed to draw every route; the unit test verifies the
exact selection slots and the Web workflow alternates routes deterministically.

The “Export workspace...” and “Delete workspace...” submenus have no keyboard
binding. They use AppHeader/native menu with probability 1/2 each when a native
menu exists, otherwise AppHeader. Inventing a shortcut for these actions would
not test the application's actual behavior.

Desktop import/export uses real system file dialogs. On Windows the focused
`test:private:workspaces:windows-dialogs` command independently covers those
native open/save interactions. Browser import exercises
the real file input fallback. Browser export supplies a controlled save picker
backed by real origin-private filesystem handles, verifies cancellation and
the completed JSON write, and copies the result to the test fixture directory.
It does **not** claim to automate the browser's operating-system save dialog.

## Assertions

- All Workspace actions exist, with Git clone only on desktop. Availability
  is checked with one workspace, multiple workspaces and **No Workspace**.
- AppHeader and available native menus close on outside click and Escape.
- Creation checks cancel, close, case-insensitive/trimmed duplicate names,
  disabled Create, the error message and activation of the created workspace.
  Default names include short, long and Unicode examples.
- Git clone checks cancel/close, duplicate names, invalid folder names,
  unreachable parents, a nonempty destination, actual local clone and
  activation, including cancellation and confirmation of the parent-directory
  picker. A temporary Git repository with a committed README keeps this
  deterministic and offline; the native destination validation also runs
  immediately before cloning.
- Import checks cancellation, workspace count, activation and the memory-only
  autosave choice. Export checks cancellation, valid JSON, workspace identity,
  environments and preservation of the active selection.
- Next/previous checks the actual neighboring IDs and the list boundaries,
  including Next from No Workspace.
- Both deletion routes check cancel/close/confirm. Deleting another workspace
  preserves selection; deleting the active one selects No Workspace. Submenu
  deletions alternate other/active targets when the count is at least two;
  the deterministic browser test includes both cases.
- No Workspace is a real empty selection, persisted across reload in DOM
  targets, rather than an implicit fallback to the first workspace. Component
  and state tests also verify that the first workspace's collection and flows
  do not leak into this state, and collection saves are unavailable.
- Layout is checked at widths 1280, 900, 640, 375 and 320, then restored.

## Organization and regression isolation

`scripts-testes-carteiro/workspaces-test/scenario.mjs` owns the shared assertions;
`options.mjs` validates counts and route selection; `fixtures.mjs` owns temporary
files. Platform-specific automation lives under `platforms/`: `dom.mjs`
shares browser/WebDriver DOM controls, `macos.mjs` uses accessibility,
`native.mjs` owns native menus/dialogs, and `windows.ps1` scopes UI Automation
to the test application's PID. `options.test.mjs` tests the option contract;
`platforms/web.test.mjs` executes the complete browser workflow and the empty
collection/flow rendering case.

The regression scenario is registered as `workspaces`, with a mandatory fresh
runtime before and after it even on platforms that normally share a runtime.
This prevents other scenarios' imported workspaces from contaminating its
single-workspace precondition, and prevents its deletions from affecting later
scenarios. Temporary files and the local Git fixture are removed after each
run; runtime disposal closes the test application and removes its profile.

See [the full test inventory](./index.md), [regression runner](./regression.md)
and [Git destination validation](./git.md).
