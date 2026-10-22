# Flows and Flow menu tests

Flow testing has two focused suites: the Flow editor's browser-level component
test and an interactive menu workflow that exercises the AppHeader, native
Tauri menu when it is exposed by the platform, keyboard shortcuts, native file
dialogs, and deletion confirmation.

## Flow menu workflow

```sh
pnpm test:private:flows:menu --target=web
pnpm test:private:flows:menu --target=desktop
pnpm test:private:flows:menu --target=both
pnpm test:private:flows:menu --target=web --create-how-many-flows=3 --import-how-many-flows=1 --check-over-how-many-flows=2 --export-how-many-flows=1 --delete-how-many-flows=1
pnpm test:regression:flows --target=web
```

`test:private:flows:menu` accepts `--target=web|desktop|both` and these
non-negative count flags:

- `--create-how-many-flows=N`
- `--import-how-many-flows=N`
- `--check-over-how-many-flows=N`
- `--export-how-many-flows=N`
- `--delete-how-many-flows=N`

The number created plus imported must be greater than the deletion count.
Checked/exported counts cannot exceed the created/imported total. Routes are
selected uniformly: AppHeader, native Tauri menu, or shortcut for actions with
a shortcut when the native menu is available; otherwise AppHeader or shortcut.
Export and delete have no keyboard shortcuts, so their route is chosen between
the AppHeader and native menu where available.

The workflow does not create, delete, or switch workspaces. It checks the
AppHeader with the existing active workspace at 320, 440, 720 and 1300 CSS
pixels. It checks menu labels and
enabled state with no Flows and with a single Flow, dismisses the header and
native menus with Escape/outside click, creates and closes editor tabs, and
imports/exports synthetic `.cflw` files. Import and export dialogs are checked
for both cancellation and successful selection/save; deletion checks the
irreversibility warning, cancel and close actions, then confirms that the Flow
is removed and its open tab is closed.

On macOS, native menus and dialogs use the existing accessibility/System
Events adapters. Windows uses the existing PowerShell menu/dialog automation.
Linux automates the GTK dialogs through the shared desktop dialog adapter; its
native menu is not exposed by the current automation path, so AppHeader and
keyboard routes are used. Desktop runs require the usual Tauri/WebDriver or
accessibility prerequisites; Linux additionally requires the GTK/AT-SPI tools.
The Web target uses deterministic Tauri picker/IO mocks and never accesses
external files.

## Flow editor component test

The Flow editor UI is tested in Chromium with a small textarea-based Monaco
replacement. The test exercises the real FlowEditor component, but all
transport, file-picker, and result values are deterministic fixtures.

## Run

```sh
pnpm test:private:flows
```

## Coverage

The single comprehensive test verifies:

- initial Flow step values are normalized (negative delay becomes zero,
  fractional repeat becomes an integer) and nested request folders appear in
  the selector;
- Flow name/global delay updates and Run/Pause/Resume/Stop/Clear events;
- selecting another request inherits its pre/post/test scripts, while
  customized scripts remain attached to the step when the request changes;
- duplicate/add/remove step operations preserve distinct IDs and expected
  scripts;
- a real pointer drag changes step order and clears drag-state classes;
- response cards display HTTP body, test assertion counts, post-request
  failures/logs, repeat markers, request failures, and binary-file size/type;
- image/PDF binary responses get data-URI previews;
- result JSON, `.cflw` Flow export, and individual response downloads contain the
  expected filenames and data;
- picker cancellation is harmless, save errors become visible dialogs, and
  clearing results returns the empty state;
- an empty request catalogue still allows adding an unassigned step; unmount
  cleans up drag state and the browser reports no page errors.

Example success output:

```text
✔ flow editor preserves steps, scripts, drag ordering, controls, results and file actions
ℹ tests 1
ℹ pass 1
ℹ fail 0
```

The test does not send actual Flow requests to the network. Its `response
payload`, binary bytes, failed step, and assertion outcomes are fixtures used to
verify rendering and export.
