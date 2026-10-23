# View menu and AppHeader tests

The private View-menu suite covers the Tauri native **View** menu and the
**View** menu in `AppHeader`. On the web target it exercises the header and its
keyboard route; desktop additionally exercises Tauri's native menu. The suite
checks menu entries, Escape/outside-click dismissal, full-screen state changes,
the Developer Tools panel above the status bar, appearance and locale changes,
and responsive AppHeader layout with short, long, and multilingual workspace
names.

The action method is selected randomly for each case, except macOS desktop,
which uses the AppHeader because native-menu keyboard automation is unreliable.
Full Screen verifies the
native window's AXFullScreen state rather than a browser flag or titlebar hint.
After confirming entry, the native macOS Full Screen shortcut restores the test
window because the fullscreen Space exposes no AppHeader DOM elements to
Accessibility automation. macOS desktop full-screen checks run after the other
menu actions to keep that native Space transition from affecting later UI
checks. Other desktop cases that exist in both
menus choose uniformly among the native Tauri menu, the AppHeader, and keyboard
interaction (1/3 each). Web cases choose uniformly between the AppHeader and
keyboard interaction (1/2 each). Custom themes that are not present in Tauri's
native Appearance submenu also use the two AppHeader routes on desktop.
The macOS desktop adapter verifies that Dev Tools opens, but reports a
geometry-check skip because Accessibility does not expose bounds for the
Developer Tools panel. It exercises appearance and language changes but reports
state-verification skips because Accessibility does not expose their selected
DOM state.
Full-screen keyboard interaction activates the focused View-menu item on
macOS; Windows/Linux use `Ctrl+Enter`.

## Commands

```sh
pnpm test:private:view-menu
pnpm test:private:view-menu --target=web
pnpm test:private:view-menu --target=desktop
pnpm test:private:view-menu --target=both
pnpm test:private:view-menu:unit
pnpm test:regression:view-menu
pnpm test:regression:view-menu --target=desktop --enable-full-screen --disable-full-screen
```

`--target=web|desktop|both` selects the runtime. The private runner accepts
these behavior flags:

- `--enable-full-screen` and `--disable-full-screen` set the requested state.
  They can be used together to verify both transitions. With no flag, the
  suite toggles twice and verifies that the original state is restored.
- `--enable-dev-tools` and `--disable-dev-tools` set the requested panel state.
  They can be combined to test opening and closing. With no flag, the suite
  toggles twice and verifies restoration.
- `--change-aparencia=ID` selects an appearance. Supported IDs:
  `light-default`, `light-monochrome`, `light-pastel`, `catppuccin-latte`,
  `vs-code-light`, `dark-default`, `dark-monochrome`, `dark-pastel`,
  `catppuccin-frappe`, `catppuccin-macchiato`, `catppuccin-mocha`, `nord`,
  `vs-code-dark`, and `system`.
- `--change-idioma=CODE` selects a locale: `en`, `pt-BR`, `es`, `fr`, `zh-CN`,
  or `ja`.

Appearance and language flags may be repeated to test multiple submenu items.
If no behavior flag is supplied, a full-screen transition, a Dev Tools toggle,
and one randomly selected appearance and locale are exercised. All runs also
verify the four top-level View options, all available theme and locale entries,
menu dismissal, and responsive web layouts at 320, 480, 768, and 1280 pixels
with representative workspace names.

The isolated desktop runner requires the Tauri/Rust toolchain and
`tauri-driver`; macOS also requires Accessibility automation permissions. The
Windows and Linux adapters navigate the native Tauri menu with their platform
keyboard menu access. Web responsive checks run only against the web AppHeader,
while appearance, language, Dev Tools, and full-screen behavior run on either
target.

The unit tests validate option parsing and route probability selection without
launching a GUI. The regression alias registers the same behavior as the
`viewMenu` scenario; it runs with the selected regression target and keeps the
same action-specific flags.
