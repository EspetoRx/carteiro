# About and test automation

This page covers the About modal runner and the helpers used to control desktop
applications. The tests here primarily validate automation logic: a retry must
not hide an application failure, and an inaccessible native feature must not
be reported as a successful test.

## About modal workflow

**Runner:** `scripts/about-test/about.test.mjs`

```sh
pnpm test:about --target=web --open=menu --close=close --runs=2
pnpm test:about --target=desktop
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
node --test scripts/about-test/accessibility.test.mjs scripts/about-test/macos.test.mjs scripts/about-test/paths.test.mjs scripts/about-test/platform.test.mjs scripts/about-test/shared.test.mjs scripts/about-test/webdriver-interactions.test.mjs scripts/about-test/webdriver.test.mjs scripts/about-test/windows-window.test.mjs
```

| File | Cases covered |
| --- | --- |
| `paths.test.mjs` | All six combinations of menu/shortcut opening and X/footer/backdrop closing; the random selector's two opening and three closing choices; explicit reproducible paths; an opening failure must not attempt a close or claim success. |
| `platform.test.mjs` | macOS chooses native accessibility while Windows/Linux choose WebDriver; F2 uses Meta on macOS and Control elsewhere; isolated Linux tests use a temporary profile rather than WebKitGTK incognito mode. |
| `accessibility.test.mjs` | Accessibility scripts combine labels and roles in one traversal, press and presence queries avoid unnecessary work, identifiers/names are batched, and result parsing rejects malformed geometry/state. |
| `macos.test.mjs` | Collection activation handles native button/checkbox roles and active state; stale accessibility references are retried; persistent stale references time out with their cause; permission, syntax, process, and unrelated type errors are not swallowed. |
| `shared.test.mjs` | `waitFor` does not add a polling interval after a slow check, and invalid polling intervals are rejected. |
| `webdriver.test.mjs` | Driver startup retries only timeouts, connection refusals, and the transient proxy socket close; unrelated network errors are not retried. |
| `webdriver-interactions.test.mjs` | App readiness requires both a visible header and a dismissed loading overlay; clicks use supported pointer input, scroll and reacquire fresh elements, and reject ambiguous selectors. |
| `windows-window.test.mjs` | Native coordinates convert between physical and logical pixels at DPI scales 1, 1.25, 1.5, and 2; resize targets the application PID, partial rectangles preserve unspecified values, and native errors propagate. |

These are adapter/helper tests, not a substitute for opening the actual About
dialog. The integration runner above is the end-to-end check.

### macOS collection matching regression

Collection-specific adapter tests live in
`scripts/regression-test/platforms/macos/collections.test.mjs`:

```sh
node --test scripts/regression-test/platforms/macos/collections.test.mjs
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
provided. On Linux, tests allocate a temporary data directory; on Windows and
macOS, isolated windows use an incognito test profile. Desktop setup failures
are reported rather than silently switching to a different target.

The About workflow relies on a local Vite server and Playwright Chromium for
Web; it does not need public HTTP endpoints. Close other desktop test runs
before starting another one so that focus, keyboard input, window handles, and
native automation permissions remain deterministic.
