# About and test automation

This page covers the About modal runner and the helpers used to control desktop
applications. The tests here primarily validate automation logic: a retry must
not hide an application failure, and an inaccessible native feature must not
be reported as a successful test.

## About modal workflow

**Runner:** `scripts-testes-carteiro/about-test/about.test.mjs`

```sh
pnpm test:private:about --target=web --open=menu --close=close --runs=2
pnpm test:private:about --target=desktop
```

Options: `--target=both|web|desktop`, `--runs=N` (positive integer),
`--open=menu|shortcut`, and `--close=x|close|backdrop`. With no options, the
runner exercises both Web and desktop, randomly choosing an opening and closing
path. It also always checks that the footer **Close** button works.

Each iteration establishes that the modal is initially absent, opens it using
the selected route, checks the dialog and heading, closes it, and confirms that
it disappears. The Web target uses Playwright; macOS desktop uses native
accessibility; Windows and Linux use WebDriver. Windows desktop cannot trigger
the native F2 accelerator through this WebDriver path, so the runner logs a
`SKIP` for the shortcut and uses the header menu instead.

Example output (the randomized paths and durations vary):

```text
[web] Starting About modal test on win32
[web] Run 1/1: open=menu, close=close
[web] PASS: About opened and closed (menu / close).
[web] Required footer Close check: open=menu, close=close
[web] PASS: About closed using the footer Close button.
```

## Unit tests by file

Run the helper unit tests without launching the end-to-end About runner:

```sh
pnpm test:private:about:unit
```

| File | Cases covered |
| --- | --- |
| `paths.test.mjs` | All six combinations of menu/shortcut opening and X/footer/backdrop closing; the random selector's two opening and three closing choices; explicit reproducible paths; an opening failure must not attempt a close or claim success. |
| `platform.test.mjs` | macOS chooses native accessibility while Windows/Linux choose WebDriver; F2 uses Meta on macOS and Control elsewhere; isolated Linux tests use a temporary profile rather than WebKitGTK incognito mode. |
| `linux-file-dialogs.test.mjs` | PID-scoped Linux picker actions, Unicode paths, cancellation, exact save destinations, invalid inputs, cleanup and error propagation without global keyboard/coordinate input. |
| `accessibility.test.mjs` | Accessibility scripts combine labels and roles in one traversal, press and presence queries avoid unnecessary work, identifiers/names are batched, and result parsing rejects malformed geometry/state. |
| `macos.test.mjs` | Collection activation handles native button/checkbox roles and active state; stale accessibility references are retried; persistent stale references time out with their cause; permission, syntax, process, and unrelated type errors are not swallowed. |
| `macos-file-dialogs.test.mjs` | Shared Open/Save/folder lifecycle, cancellation, exact filenames, safely quoted paths, bounded panel traversal, focus restoration, explicit timeouts, error cleanup, and native/certificate adapter delegation. |
| `shared.test.mjs` | `waitFor` does not add a polling interval after a slow check, and invalid polling intervals are rejected. |
| `webdriver.test.mjs` | Driver startup retries only timeouts, connection refusals, and the transient proxy socket close; unrelated network errors are not retried. |
| `webdriver-interactions.test.mjs` | App readiness requires both a visible header and a dismissed loading overlay; clicks use supported pointer input, scroll and reacquire fresh elements, and reject ambiguous selectors. |
| `windows-window.test.mjs` | Native coordinates convert between physical and logical pixels at DPI scales 1, 1.25, 1.5, and 2; resize targets the application PID, partial rectangles preserve unspecified values, and native errors propagate. |

These are adapter/helper tests, not a substitute for opening the actual About
dialog. The integration runner above is the end-to-end check.

## Shared Linux native file dialogs

All Linux desktop test runtimes created by `createDesktop` set
`GDK_BACKEND=x11` and `GTK_USE_PORTAL=0` in the child process only. This applies
to private commands and regression scenarios alike, including when the host
desktop uses Wayland. A working X11/XWayland display or Xvfb is required.
The application and the parent shell's environment are not changed.

On Ubuntu, install the automation prerequisites:

```sh
sudo apt install xdotool x11-utils python3-gi gir1.2-atspi-2.0
```

`scripts-testes-carteiro/about-test/linux-file-dialogs.mjs` is the shared Linux adapter;
its Python companion uses GTK AT-SPI accessibility. The adapter gets the
application PID through Tauri, identifies its native picker, and uses the
picker's `show_location`, editable-text and default-button actions. It reads
back the complete path before confirmation, including spaces and Unicode.
WSL routes through `scripts-testes-carteiro/about-test/wsl-file-dialogs.mjs`, which activates
the PID-owned picker, verifies it has keyboard focus, and sends Return because
WSL's GTK accessibility tree does not consistently expose the confirmation
button role, default state, or label. If X11 cannot report the focused window,
the adapter first checks whether the same picker is still open. If it is, the
adapter falls back to the PID-scoped AT-SPI default-button action rather than
sending an unverified global keystroke. If it has closed, the normal completion
checks still require the dialog to be gone and, for saves, the exact output file
to exist. It sends one additional Return only if the same dialog remains visible
after the location field is committed. After the dialog closes, control returns
to the WebDriver scenario. Cancellation presses the native Cancel action, not a
translated mnemonic or a guessed coordinate. Paths are set through AT-SPI, not
global typing or clipboard replacement; dialogs are never matched by title
alone, and no portal mocks or simulated successful saves are used.

Save operations wait for the exact chosen file to exist. Feature scenarios
also validate file contents, imported UI/state and the selected directory.
Failures propagate; if cleanup also fails, both errors are retained.
Temporary fixtures and test profiles are removed after execution.
The test report runner also removes a stale `.running` lock when its recorded
Linux process no longer exists; a lock owned by an active run remains protected
so concurrent runs cannot overwrite each other's reports.

Workspaces and environments use this adapter for import/export and Git parent
selection. Linux Downloadables now supports `download`, `open`, `both` and
`random`, including cancellation and byte-for-byte verification for every
catalog entry. Settings retains all certificate picker actions on Linux.
The Requests regression exercises native open/save/batch-directory dialogs,
cancelled keyboard shortcuts, request fields and filenames containing spaces
and Japanese characters. Windows UI Automation and macOS AppleScript paths
retain their existing behavior and limitations.

### macOS collection matching regression

Collection-specific adapter tests live in
`scripts-testes-carteiro/regression-test/platforms/macos/collections.test.mjs`:

```sh
pnpm test:private:regression-plan
```

On macOS these tests execute the generated AppleScript with fixture records,
without opening the application or reading the system accessibility tree.
They protect the conversion of `repeat with` item references to text before
exact comparisons, including batched menu lookups and pointer-fallback
ranking. A separate case ensures tab-menu dismissal uses its action's DOM
identifier instead of matching permanent tab-strip buttons. See
[collection context-menu matching](./regression.md#macos-collection-context-menu-matching)
for the original timeout, accessible-label changes, and end-to-end command.

## Desktop setup and isolation

The runner builds a debug Tauri binary when `CARTEIRO_DESKTOP_BINARY` is not
provided. Set that variable only to a binary prepared for the test; isolated
scenarios require `CARTEIRO_DESKTOP_ISOLATED=1` when an external binary is
provided. On Linux, each isolated runtime allocates a fresh temporary root and
passes private `XDG_DATA_HOME`, `XDG_CACHE_HOME`, and `XDG_CONFIG_HOME` directories
to the driver and its application process. This also isolates prepared test
binaries without relying solely on compiled window configuration. The temporary
root is removed on disposal or startup failure; the user's profile is not
cleared. On Windows and
macOS, isolated windows use an incognito test profile. Desktop setup failures
are reported rather than silently switching to a different target.

The About workflow relies on a local Vite server and Playwright Chromium for
Web; it does not need public HTTP endpoints. Close other desktop test runs
before starting another one so that focus, keyboard input, window handles, and
native automation permissions remain deterministic.

For the Linux Settings active-certificate timeout, persisted-profile
contamination, and select diagnostics, see
[Linux active-profile selection](./settings.md#linux-active-profile-selection).

### macOS wait budgets

Native regression waits use `macTimeouts` in `scripts-testes-carteiro/about-test/macos.mjs`:

| Operation | Previous limit | Current limit |
| --- | --- | --- |
| Accessibility state, dialogs, menu actions, close and quit | 15 s | 5 s |
| Collection root-folder and folder-context controls | 30 s | 5 s |
| AppleScript/JXA subprocess | 20 s | 8 s |
| Process registration and initial app readiness | 30 s | 15 s |
| Window geometry changes | 10 s | 5 s |

These are deadlines, not mandatory delays: successful checks return immediately.
A running AX query can complete after its polling deadline; its subprocess
still has the separate 8-second watchdog. Startup retains a larger budget than
ordinary controls. Shared Web/WebDriver polling defaults remain unchanged.

Pointer move/click settling remains at 100 ms, and the collection Escape action
retains its 200 ms focus-settling pause. Trials at 20 ms and 50 ms with repeated
collection scenarios produced intermittent failures; shortening these pauses
is not a reliable substitute for reducing failure deadlines. State assertions
still wait for the resulting UI change. Drag holds, drag motion and double-click
spacing are retained because they form the gesture itself, rather than an idle wait.
The existing 2.5-second double-click geometry check remains shorter than the
general window budget and still permits one recovery attempt.

Validate the deadlines and the actual desktop flows with:

```sh
pnpm test:private:about:unit
pnpm test:private:regression-plan
pnpm test:private:window-controls
pnpm test:regression:master --target=desktop
```

### Shared macOS native file dialogs

`scripts-testes-carteiro/about-test/macos-file-dialogs.mjs` provides the common native panel
lifecycle for workspace/environment imports and exports, certificate/key
selection, Downloadables saves, and the Git clone parent-folder picker.
Only macOS adapters use it; Web, Windows and Linux keep their existing drivers.

- `fileDialog(trigger, "open" | "save" | "directory", absolutePath)` opens the
  real panel, navigates through Command-Shift-G and waits for confirmation.
- Pass `null` to cancel without changing the selected file or folder.
- Save panels navigate to the parent directory, verify its displayed name, set
  and verify the exact filename, and commit the field before confirming.
- Downloadables additionally checks the suggested filename and can cancel
  after navigating to its temporary destination; existing no-write and exact
  saved-content assertions remain in the feature adapter.
- Panel queries target the test process's standard application window, not
  whichever autocomplete window happens to be frontmost. Control traversal
  handles compact/expanded panels without descending into file-browser rows.
- Every completion restores application focus. Failures dismiss nested
  navigation and the file panel; cleanup failures preserve both diagnostics
  in an `AggregateError`. Unexpected automation/permission errors are not hidden.

`macos-file-dialogs.test.mjs`, included in `pnpm test:private:about:unit`,
covers all three panel modes, cancellation, stale references, path validation,
quoted/Unicode paths, error cleanup, and shared adapter delegation. Feature
scenarios still verify the imported data, saved contents and selected folder.
