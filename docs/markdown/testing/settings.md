# Settings tests

Settings coverage combines one test per configurable action, cross-control
transport behavior, persistence, and navigation workflows. UI tests launch
isolated Web/desktop runtimes and use synthetic values. Proxy secrets and
certificate fixtures do not use real credentials or the machine's keyring.

## Commands

```sh
pnpm test:private:settings:unit
pnpm test:private:settings --target=web --settings-actions=all
pnpm test:private:settings --target=web --settings-actions=general-ssl,appearance-nord,language-fr
pnpm test:regression:settings --target=web --settings-actions=6
```

The unit command omits `settings-menu.test.mjs`, which is an interactive
runner. The controls file generates 41 browser action tests and may take longer
than the smaller helper tests.

The action selector accepts `all`, `random`, a number from 1 to 41, or unique
comma-separated action IDs. The standalone settings runner defaults to all 41
actions; the regression runner defaults to a random subset. Windows
desktop excludes three actions that require native certificate-file pickers
and logs them as skipped; run them on Web, Linux or macOS. Linux uses the
[shared GTK/AT-SPI adapter](./about-and-automation.md#shared-linux-native-file-dialogs)
for CA, client certificate and private-key selection and cancellation.

Example:

```text
[web] Settings actions (3): general-ssl,appearance-nord,language-fr
[web] PASS settings: header opening and all six sections
[web] PASS settings action: general-ssl
```

## `controls.test.mjs`: 41 generated UI action tests

The file first verifies that the CA fixture is the public ISRG Root X1 and that
all six locale choices use the intended country flag. It then generates one
separate test for each action ID below:

| Section | Action IDs | What each action validates |
| --- | --- | --- |
| General | `general-http-version`, `general-timeout`, `general-response-size`, `general-ssl` | Selecting HTTP/1.1 or HTTP/2; setting timeout and size limits while rejecting invalid values; toggling certificate verification; persistence and survival across section changes. |
| Proxy | `proxy-profile`, `proxy-http`, `proxy-https`, `proxy-socks5`, `proxy-socks5h`, `proxy-validation`, `proxy-authentication` | Create, activate, edit, cancel, and remove a profile; normalize supported URL schemes; reject missing name/URL, unsupported schemes, malformed credentials, missing username/password, and browser-only secret storage. |
| Certificates | `certificates-profile`, `certificates-validation`, `certificates-ca`, `certificates-client-pair`, `certificates-cancel-picker` | Manage the system trust profile; validate names; add/deduplicate/remove public CAs; require and edit paired client certificate/key fixtures; cancel native file selection without leaving partial state. |
| Appearance | `appearance-light-default`, `appearance-light-monochrome`, `appearance-light-pastel`, `appearance-catppuccin-latte`, `appearance-vs-code-light`, `appearance-dark-default`, `appearance-dark-monochrome`, `appearance-dark-pastel`, `appearance-catppuccin-frappe`, `appearance-catppuccin-macchiato`, `appearance-catppuccin-mocha`, `appearance-nord`, `appearance-vs-code-dark`, `appearance-system` | Apply each theme, verify selected state and stored preference, navigate away/back, and restore the original selection. |
| Language | `language-en`, `language-pt-BR`, `language-es`, `language-fr`, `language-zh-CN`, `language-ja` | Apply each locale, wait for persisted and rendered language, verify translated navigation, and restore the starting locale. |
| Shortcuts | `shortcuts-macos`, `shortcuts-windows`, `shortcuts-linux`, `shortcuts-cancel`, `shortcuts-conflict-reset` | Record a binding per target platform; preserve it after navigation; cancel recording; show duplicate conflicts; reset custom bindings and verify defaults return. |

Each action runs independently so an unsaved form or selected theme from one
test cannot contaminate the next. The action runner restores temporary profiles,
themes, languages, shortcuts, and certificate fixtures.

### Linux active-profile selection

The `certificates-profile` action could time out waiting for
`settings-certificate-active.value = "Test system trust"` after the profile
had already been saved. The expanded Linux/WSL diagnostic showed that
`Edited trust` was selected and that several profiles from earlier executions
were still present. This is persisted-profile contamination, not evidence of
a stale select read: saving a new profile intentionally preserves an existing
active profile, while the test expects a fresh runtime.

Isolated Linux runtimes now allocate a fresh temporary root on every launch
and pass private `XDG_DATA_HOME`, `XDG_CACHE_HOME`, and `XDG_CONFIG_HOME` paths
to `tauri-driver`. Its native driver and application inherit these paths.
This isolates WebKitGTK storage at process startup instead of relying only on
the compiled window `dataDirectory` setting, including when a prepared test
binary is reused. Disposal and startup failures remove only the allocated
temporary root; normal user data and the parent process environment remain
untouched. Old profiles are not deleted or silently cleared to make a test pass.

Both certificate and proxy selects now use Vue's `v-model` select directive,
which synchronizes selection after the options are patched. Writable computed
setters retain settings validation, persistence, and visible error reporting;
they do not mutate the settings store directly. No timeout was increased and
the selected-label assertion remains in place.

The DOM adapter reads the selected label from `options[selectedIndex]`
rather than the live `selectedOptions` collection. It still checks
the actual DOM selection, never substitutes the stored profile name, and
reports no selected label when `selectedIndex` is `-1`. Select reads also expose
the index and raw value; failed expectations include the last observed state
and retain their original error as the cause, so a genuine selection failure
can be distinguished from an adapter or WebDriver failure.

`dom.test.mjs` exercises both adapter execution paths with a deliberately stale
`selectedOptions` collection, including selection, rename, disabled and absent
selection states. These fixtures protect the read strategy but do not reproduce
the Linux browser engine itself; the desktop command below remains the
end-to-end validation.

A dedicated browser regression case in `controls.test.mjs` covers option
creation, disabling/re-enabling a profile, renaming the selected option, and
deletion, checking both the native select value and persisted active ID.

Validate on Linux/WSL with a display server:

```sh
xvfb-run -a pnpm test:private:settings --target=desktop --settings-actions=all
```

## Other test files

### `effects.test.mjs`

Six tests verify actual settings behavior rather than just field values:

1. Request timeout and response-size controls change browser transport results.
2. Browser HTTP/1.1 forcing, disabled TLS verification, proxy profiles, and
   certificate profiles are rejected before a network request is sent.
3. Settings survive page reload; Automatic theme follows light/dark OS color
   preference; language is persisted.
4. Native proxy credentials use mocked keyring IPC, are absent from local
   storage, and selected request settings reach the native transport.
5. Keyring errors remain visible and cannot create/delete a success-shaped
   profile.
6. Recording an About shortcut changes its executable Web action; reset
   restores the default.

### `scenario.test.mjs`

Validates locale persistence even when a locale is already selected; random
selection is bounded, unique, reproducible, and does not mutate the catalogue;
Windows desktop filters only native certificate picker actions, Linux retains them; macOS
detects selected accessibility controls; Settings opens through supported
routes and visits all six sections; actions execute once and dispose fixtures
on failure; broken tabs cannot falsely pass; and the master regression includes
Settings exactly once.

### `settings-menu.test.mjs`

Interactive runner for the whole Settings workflow. It accepts
`--target=web|desktop|both` and `--settings-actions=all|random|N|id,id`.
Navigation checks General, Proxy, Certificates, Appearance, Language, and
Shortcuts through each supported menu route before running actions.

```sh
pnpm test:private:settings --target=web --settings-actions=proxy-validation
```
