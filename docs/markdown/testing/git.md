# Git panels test

Git panel, file browser, and history behavior are exercised in Chromium with
mocked application state and IPC. The tests verify which commands and events
would be requested; they do not run Git against the Carteiro repository or
contact a remote.

## Run

```sh
pnpm test:private:git
```

## Three browser scenarios

### Git panel: staging, commits, menus, dialogs, commands, notifications

Checks changed-file counts and commit graph; commit-message focus; selecting and
staging one file; invoking a commit and push through the mocked command bridge;
opening history/diff tabs; discarding an untracked file without a full
synchronization; and context actions to create a branch, checkout, add remote,
create tag, and apply stash. It verifies dialog focus/layout, busy state,
Escape behavior, success/error notifications, quoted command argument parsing,
invalid quoting, log-level off behavior, and the empty-workspace state.

### Git files: tree state, editing, clipboard, events, errors

Checks directory/file presentation, folder expansion, creating and renaming
entries, focus/selection behavior, copy/paste and file-content events, and
visible error paths. Filesystem operations are represented by the fixture and
captured events.

### Git history: filters, statistics, diffs, file history

Checks history filters and grouped statistics; opens commit diffs and per-file
history; and handles rename, add, and delete changes without confusing the
original and destination paths.

The test listens for Playwright page errors and fails if any application error
occurs. Example:

```text
✔ Git panel preserves staging, commits, menus, dialogs, commands and notifications
✔ Git files preserve tree state, create/rename focus, clipboard, file events and errors
✔ Git history preserves filters, grouped statistics, diffs, file history and rename/add/delete handling
ℹ pass 3
ℹ fail 0
```

These tests prove UI-to-IPC wiring and command shape, not that a real Git host,
credential helper, or local repository is available.

## Git clone destination validation

`pnpm test:private:git` also exercises the clone modal with mocked IPC. It
checks duplicate workspace names, invalid folder names, unreachable parents,
occupied destinations, disabled submission, and the validation/clone command
arguments. This browser test verifies UI state and IPC wiring only; it does not
pretend a browser mock is a native filesystem check or perform a network clone.

The native command uses real filesystem operations. Run its focused tests with:

```sh
cargo test --manifest-path src-tauri/Cargo.toml git_clone_validation
```

Those Rust tests create and inspect actual local directories and files under
the Cargo target directory, including the writable-parent probe and existing
destination cases. They need no remote repository or network access. The IPC
contract is `git_validate_clone_destination({ parentPath, folderName })`;
successful validation resolves to `null`, while native validation failures use
the stable codes `invalid_folder_name`, `parent_not_reachable`, and
`target_exists`.
