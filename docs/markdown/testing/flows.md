# Flow editor test

The Flow editor UI is tested in Chromium with a small textarea-based Monaco
replacement. The test exercises the real FlowEditor component, but all
transport, file-picker, and result values are deterministic fixtures.

## Run

```sh
node --test scripts/flows-test/flow-editor.test.mjs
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
