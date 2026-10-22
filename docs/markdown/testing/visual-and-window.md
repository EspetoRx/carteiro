# Responsive layout and desktop window tests

These workflows check visual geometry, responsive breakpoints, and native
window behavior. Responsive selectors can run on Web and desktop; window
controls require a desktop target. Platform-specific gestures that cannot be
driven reliably are logged as `SKIP`, while the remaining measurable
assertions still run.

## Responsive selectors

```sh
pnpm test:private:responsive --target=web
pnpm test:private:responsive --target=desktop
```

The test creates fixture workspace/environment names, visits minimum and
responsive widths (including a sweep around 761-781 px), and checks that the
four workspace/environment selectors stay within the viewport, do not overlap,
and truncate long labels. Header buttons must share a row without overflow or
unexpected height; menu text/icon mode must match the breakpoint. Desktop
Windows/Linux also check three visible, unobstructed window-control buttons,
including at the minimum 320x480 size. Selector widths are checked in both the
header and status bar.

Fixture setup waits for workspace creation to close its own dialog and select
the new workspace; it asserts that no Create Request dialog is opened. It also
waits for environment creation and selection before measuring layout. Web and
Windows/Linux WebDriver share this lifecycle, while macOS waits for its native
accessibility dialog to close without attempting to dismiss a request prompt.
The same setup is used by the focused command and the regression scenario.

Example:

```text
[web] Starting responsive selectors and window-control visibility test
[web] [selectors] ...
[web] PASS responsive workspace/environment selectors
```

## Window controls

```sh
pnpm test:private:window-controls
pnpm test:regression:master --target=desktop
```

The regression exercises screen-edge and titlebar drag behavior where
supported; double-click maximize/restore; minimize/restore where automation
supports it; maximize/restore buttons; close; and the labels/cursor/handlers of
both draggable titlebar areas.

The five `scenario.test.mjs` cases verify:

1. supported dragging, double-click, controls, and close while expected
   platform-limited checks are explicitly skipped;
2. Windows skips native drag/minimize operations through WebDriver but still
   checks the remaining controls;
3. a dropped synthetic double-click is retried and does not omit maximize/
   restore assertions;
4. macOS maximize enters and exits fullscreen;
5. both titlebar drag areas expose a move cursor and double-click maximize
   handlers in the source.

## Windows native resize helper tests

The native bounds/resize helper lives in
`scripts-testes-carteiro/about-test/windows-window.test.mjs`; see
[About and test automation](./about-and-automation.md). It verifies DPI
conversion, PID-scoped resizing, partial rectangles, and explicit propagation
of native errors. The visual scenario is deliberately kept separate from this
unit-level adapter check.

## Reading skips

A message such as `SKIP screen-edge drag checks` means that the interaction is
not supported by that platform's test adapter. It does not disable assertions
for geometry, labels, remaining controls, or source-level handlers. A
regression must still exit nonzero for any supported assertion that fails.
