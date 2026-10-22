# Application state, tabs, and developer tools tests

All tests in this area launch the Web application with Playwright and exercise
the production Vue components or composables. Native IPC, file operations, and
heavy editor dependencies are replaced with local fixtures; these tests do not
send real Git commands or write into the user's project.

## Run

```sh
pnpm test:private:application
```

### `platforms/web/tab-bar.test.mjs`

Four tests cover:

1. Protocol badges retain the expected labels for WebSocket, Socket.IO,
   GraphQL, gRPC, MQTT, and EventStream; specialized documentation, settings,
   environment, Git, Markdown, and Flow tabs use the intended precedence and
   compact labels.
2. Documentation and Git diff/history/file-history tabs cannot be renamed;
   regular request, environment, settings, and Flow tabs remain eligible.
3. Rename, duplicate, close, and close-all actions have configurable default
   keyboard shortcuts.
4. A real rendered TabBar creates a request, cancels a new tab, opens its
   context menu, requests a `.creq` save with the right suggested extension,
   duplicates and renames with keyboard shortcuts, closes all tabs, and keeps
   many tabs scrollable. Browser page errors are treated as failures.

Manual scrolling must not be undone when the left/right scroll buttons appear
or disappear. The scrolling composable brings the active tab into view when
the selection changes and recalculates for scroll-button layout changes only
while following that selection, never after manual wheel/button scrolling. The test
uses real mouse-wheel input in both directions, reaches the far end of the
100-tab strip while the first tab remains active and offscreen, and then
checks that selecting the last tab brings it fully into view. These assertions
are shared across platforms, including native Linux; no wheel checks are
skipped or replaced by synthetic scroll events.

Example:

```text
✔ tab badges preserve protocol labels and specialized tab precedence
✔ documentation and Git views retain rename protection
✔ tab actions have configurable default keyboard shortcuts
✔ tab bar preserves editing, menus, events, scrolling, dragging and progress
ℹ pass 4
ℹ fail 0
```

### `platforms/web/core-composables.test.mjs`

Five integration tests mount the real composables inside the application:

- **App state:** synchronizes collections and workspace selection, normalizes
  duplicate project paths, saves request changes back to a collection, reuses
  an already-open request from file/history, and filters tabs on workspace
  changes.
- **File sessions:** checks singleton registry state, duplicate-file notices,
  persistence, dirty tracking, explicit save, auto-save revision ordering when
  writes overlap, visible write errors, and cleanup. File-system calls are
  replaced with an in-memory fixture.
- **Flow execution:** verifies transport dispatch for supported protocols,
  inherited scripts, test history, repeated steps, pause/resume, and stop.
- **Request file operations:** checks variable modes, batch export names,
  imported request models, and serialization of file-backed sessions.
- **Git integration:** verifies Git editor/history tabs, clone and status race
  handling without accessing the real filesystem.

### `platforms/web/terminal-panel.test.mjs`

The first test covers Console, Git output, and Metrics views; independent
filters and clearing, log-level filtering, autoscroll pause/resume, performance
and storage metrics, keyboard/mouse resize, persisted height, reset-to-default,
and panel hide. The second exercises xterm terminal-session startup, output
channels, switching, native IPC arguments, injected start/close failures,
themes, and session cleanup. The desktop boundary is mocked with Tauri's
`mockIPC`; the test does not create an operating-system shell.

### `platforms/web/modals.test.mjs`

Run the focused modal and workspace checks with:

```sh
node --test scripts-testes-carteiro/app-test/platforms/web/modals.test.mjs
```

The checks mount production components and verify:

- Creating a workspace closes its creation modal without automatically opening
  Create Request; duplicate names keep the workspace modal open.
- Shared modal action buttons stay side by side when their labels fit, and wrap
  only when space runs out, including a 320px viewport. Independent Git, Flow,
  cookie editor, and recovery action rows also allow wrapping.
- Create Workspace from Git uses the shared heading and close button, without
  a header/body divider; closing the modal still works.
- Cookie Jar keeps its large 1080 by 720px desktop size and fits a narrow
  viewport. Its size rules target the inner BaseModal dialog explicitly so
  scoped styles survive the shared wrapper.

## Failure interpretation

A Playwright page error, stale state after a user action, or mismatch between a
component event and its model is a failure. These are browser tests, so they
should run on Windows, macOS, and Linux without a desktop binary. If a test
fails only under a particular locale or platform, report the browser/OS and
preserve the failing assertion rather than weakening the expected behavior.
