# Testes automatizados — Linux (WSL)

[Voltar ao painel geral](../../../../../README.md#painel-de-testes-automatizados)

Atualizado em 2026-10-21T00:51:46.264Z. Foram considerados **7 relatórios** deste sistema operacional.

**Etapas aprovadas: 95.0%** (170/179) · **Execuções aprovadas: 80.0%** (4/5) · 1 execuções com falha · 2 interrompidas · 0 em andamento.

> A porcentagem de etapas mede somente os passos explicitamente registrados nos relatórios; não representa cobertura de código.

## Execução dos passos

| Data (UTC) | Suíte / rodada | Resultado | Passo executado ou falha | Relatório |
| --- | --- | --- | --- | --- |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | [web] PASS: About opened and closed (shortcut / backdrop). | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | [web] PASS: About closed using the footer Close button. | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | [desktop] PASS: About opened and closed (shortcut / close). | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | [desktop] PASS: About closed using the footer Close button. | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | PASS test:private:about (exit=0, signal=-) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ accessibility lookups combine candidate labels and roles into one tree traversal (4.963018ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ accessibility actions locate and activate a control within one traversal (0.613401ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ accessibility presence checks avoid requesting element geometry (1.137988ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ accessibility element results validate and parse role, state and bounds (5.308275ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ DOM identifier lookups batch controls into one accessibility traversal (1.494746ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ name lookups return all matching labels from one accessibility traversal (0.797232ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ macOS accessibility waits use the short UI deadline and preserve explicit overrides (10.356507ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ Collections activation supports native pressed-button roles and guards against closing an active panel (1.105082ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ Collections activation retries an unavailable control instead of treating it as success (100.361241ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ Collections activation preserves unexpected automation errors (1.081578ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ a stale loading element is retried, not interpreted as a closed modal (200.65207ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ persistent stale references time out and preserve the original error (0.771227ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ permission, syntax and process errors are not retried (0.96826ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ a removed accessibility index is retried without being mistaken for a permission failure (100.747504ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ unresolved AX properties during navigation are retried, but other coercion errors fail (100.155507ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ random draws use two equally likely openings and three equally likely closings (7.15668ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ explicit paths are reproducible and do not invoke the random generator (4.650666ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ menu/x verifies absence, opening, then disappearance (1.475243ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ menu/close verifies absence, opening, then disappearance (0.679712ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ menu/backdrop verifies absence, opening, then disappearance (0.975261ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ shortcut/x verifies absence, opening, then disappearance (0.538889ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ shortcut/close verifies absence, opening, then disappearance (4.241399ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ shortcut/backdrop verifies absence, opening, then disappearance (0.460376ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ an opening failure never attempts a close or reports a false pass (1.386928ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ desktop About uses native accessibility on macOS and WebDriver on Windows and Linux (3.259437ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ Linux test profiles isolate all XDG storage without mutating the parent environment (3.723613ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ About shortcut uses the platform modifier on macOS, Windows and Linux (1.949421ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ isolated desktop tests disable developer tools and Linux uses a temporary non-incognito profile (3.074607ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ waitFor does not add an extra polling interval after a slow check (602.852858ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ waitFor rejects invalid polling intervals (1.101981ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ desktop readiness waits for both the header and the loading overlay without stale element references (202.191224ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ WebDriver element click uses platform-supported native pointer input (1.589662ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ WebDriver selector click scrolls first, then reacquires the element (0.864342ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ WebDriver selector click rejects ambiguous selectors (0.802533ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ WebDriver startup retries connection timeouts and refused connections (2.518816ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ WebDriver startup retries a proxy socket closing before the native driver is ready (0.54569ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ WebDriver startup does not retry unrelated errors (0.521686ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ Windows window bounds use native metrics converted to logical pixels (2.520116ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ Windows resizing targets only the application PID and waits for the WebView at each DPI scale (404.995148ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ partial Windows bounds preserve the native position and remaining dimensions (101.495228ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ native window read and resize failures propagate instead of falling back to WebView resizing (1.345121ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | PASS test:private:about:unit (exit=0, signal=-) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ app state preserves collection synchronization, request reuse, workspace persistence and tab filtering (8094.804914ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ file sessions preserve singleton state, autosave concurrency, errors, persistence and cleanup (6810.292441ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ flow execution preserves protocol dispatch, inherited scripts, history, repetitions, pause and stop (3549.799007ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ request file operations preserve variable modes, batch filenames, import models and file-session serialization (3418.934396ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ Git integration preserves editor/history tabs, clone and status races without filesystem access (3034.220248ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ modal actions wrap only when needed, Git uses the shared header, and Cookie Jar stays large (8361.783158ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ creating a workspace closes its modal without prompting for a request (5186.206883ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ tab badges preserve protocol labels and specialized tab precedence (4.921945ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ documentation and Git views retain rename protection (0.622889ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ tab actions have configurable default keyboard shortcuts (150.738313ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ tab bar preserves editing, menus, events, scrolling, dragging and progress (22917.591664ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ developer tools preserve filters, view state, performance and persisted resize (10037.808864ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ terminal sessions retain xterm, IPC, switching, errors, themes and cleanup (6802.302003ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | PASS test:private:application (exit=0, signal=-) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | [web][workspaces] PASS create workspace Default | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | [web][workspaces] PASS create workspace Workspace with a long readable name 81a508ea-1 | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | [web][workspaces] PASS create workspace Área de trabalho 日本語 81a508ea-2 | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | [web][workspaces] PASS import workspace Imported-81a508ea-0 | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | [web][workspaces] PASS Workspace menu: availability, dismissal, CRUD, navigation, No Workspace and responsive widths | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | [desktop][workspaces] PASS create workspace Default | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | [desktop][workspaces] PASS create workspace Workspace with a long readable name e4fe252a-1 | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | [desktop][workspaces] PASS create workspace Área de trabalho 日本語 e4fe252a-2 | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ each eligible Workspace route has exactly one equally likely draw slot (3.633431ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ the route selector can exclude keyboard shortcuts unsupported by a platform driver (0.678324ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ workspace counts reject unsafe, fractional, negative, unknown or non-surviving plans (2.429687ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | PASS create workspace Default | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | PASS create workspace Workspace with a long readable name 403fe9ec-1 | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | PASS create workspace Área de trabalho 日本語 403fe9ec-2 | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | PASS import workspace Imported-403fe9ec-0 | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | PASS Workspace menu: availability, dismissal, CRUD, navigation, No Workspace and responsive widths | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ Workspace AppHeader, shortcuts, CRUD, No Workspace and responsive labels (12380.078411ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | ✔ No Workspace hides the first workspace's collection and flows (2636.065727ms) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | PASS test:private:workspaces:unit (exit=0, signal=-) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | [round 1/1][desktop] PASS create workspace Default | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | [round 1/1][desktop] PASS create workspace Workspace with a long readable name a931184d-1 | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | [round 1/1][desktop] PASS create workspace Área de trabalho 日本語 a931184d-2 | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | [round 1/1][web] PASS create workspace Default | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | [round 1/1][web] PASS create workspace Workspace with a long readable name 6834b281-1 | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | [round 1/1][web] PASS create workspace Área de trabalho 日本語 6834b281-2 | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Aprovado | [round 1/1][web] PASS import workspace Imported-6834b281-0 | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Falha | Error: Timed out waiting for GTK directory dialog closed. | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Falha | FAILED test:private:workspaces (exit=1, signal=-) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Falha | [round 1/1][desktop] NÃO PASSOU workspaces (scenario) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Falha | Error: Timed out waiting for GTK directory dialog owned by test PID 290232. | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Falha | FAILED test:regression:workspaces (exit=null, signal=SIGINT) | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:all #1` | Falha | FAILED test:private:workspaces | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:about #1` | Aprovado | [web] PASS: About opened and closed (shortcut / backdrop). | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:about #1` | Aprovado | [web] PASS: About closed using the footer Close button. | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:about #1` | Aprovado | [desktop] PASS: About opened and closed (shortcut / close). | `rodada-001.json` |
| 2026-10-20 23:06:31Z | `test:private:about #1` | Aprovado | [desktop] PASS: About closed using the footer Close button. | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ accessibility lookups combine candidate labels and roles into one tree traversal (4.963018ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ accessibility actions locate and activate a control within one traversal (0.613401ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ accessibility presence checks avoid requesting element geometry (1.137988ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ accessibility element results validate and parse role, state and bounds (5.308275ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ DOM identifier lookups batch controls into one accessibility traversal (1.494746ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ name lookups return all matching labels from one accessibility traversal (0.797232ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ macOS accessibility waits use the short UI deadline and preserve explicit overrides (10.356507ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ Collections activation supports native pressed-button roles and guards against closing an active panel (1.105082ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ Collections activation retries an unavailable control instead of treating it as success (100.361241ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ Collections activation preserves unexpected automation errors (1.081578ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ a stale loading element is retried, not interpreted as a closed modal (200.65207ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ persistent stale references time out and preserve the original error (0.771227ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ permission, syntax and process errors are not retried (0.96826ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ a removed accessibility index is retried without being mistaken for a permission failure (100.747504ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ unresolved AX properties during navigation are retried, but other coercion errors fail (100.155507ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ random draws use two equally likely openings and three equally likely closings (7.15668ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ explicit paths are reproducible and do not invoke the random generator (4.650666ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ menu/x verifies absence, opening, then disappearance (1.475243ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ menu/close verifies absence, opening, then disappearance (0.679712ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ menu/backdrop verifies absence, opening, then disappearance (0.975261ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ shortcut/x verifies absence, opening, then disappearance (0.538889ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ shortcut/close verifies absence, opening, then disappearance (4.241399ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ shortcut/backdrop verifies absence, opening, then disappearance (0.460376ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ an opening failure never attempts a close or reports a false pass (1.386928ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ desktop About uses native accessibility on macOS and WebDriver on Windows and Linux (3.259437ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ Linux test profiles isolate all XDG storage without mutating the parent environment (3.723613ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ About shortcut uses the platform modifier on macOS, Windows and Linux (1.949421ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ isolated desktop tests disable developer tools and Linux uses a temporary non-incognito profile (3.074607ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ waitFor does not add an extra polling interval after a slow check (602.852858ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ waitFor rejects invalid polling intervals (1.101981ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ desktop readiness waits for both the header and the loading overlay without stale element references (202.191224ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ WebDriver element click uses platform-supported native pointer input (1.589662ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ WebDriver selector click scrolls first, then reacquires the element (0.864342ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ WebDriver selector click rejects ambiguous selectors (0.802533ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ WebDriver startup retries connection timeouts and refused connections (2.518816ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ WebDriver startup retries a proxy socket closing before the native driver is ready (0.54569ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ WebDriver startup does not retry unrelated errors (0.521686ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ Windows window bounds use native metrics converted to logical pixels (2.520116ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ Windows resizing targets only the application PID and waits for the WebView at each DPI scale (404.995148ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ partial Windows bounds preserve the native position and remaining dimensions (101.495228ms) | `rodada-001.json` |
| 2026-10-20 23:07:37Z | `test:private:about:unit #1` | Aprovado | ✔ native window read and resize failures propagate instead of falling back to WebView resizing (1.345121ms) | `rodada-001.json` |
| 2026-10-20 23:07:38Z | `test:private:application #1` | Aprovado | ✔ app state preserves collection synchronization, request reuse, workspace persistence and tab filtering (8094.804914ms) | `rodada-001.json` |
| 2026-10-20 23:07:38Z | `test:private:application #1` | Aprovado | ✔ file sessions preserve singleton state, autosave concurrency, errors, persistence and cleanup (6810.292441ms) | `rodada-001.json` |
| 2026-10-20 23:07:38Z | `test:private:application #1` | Aprovado | ✔ flow execution preserves protocol dispatch, inherited scripts, history, repetitions, pause and stop (3549.799007ms) | `rodada-001.json` |
| 2026-10-20 23:07:38Z | `test:private:application #1` | Aprovado | ✔ request file operations preserve variable modes, batch filenames, import models and file-session serialization (3418.934396ms) | `rodada-001.json` |
| 2026-10-20 23:07:38Z | `test:private:application #1` | Aprovado | ✔ Git integration preserves editor/history tabs, clone and status races without filesystem access (3034.220248ms) | `rodada-001.json` |
| 2026-10-20 23:07:38Z | `test:private:application #1` | Aprovado | ✔ modal actions wrap only when needed, Git uses the shared header, and Cookie Jar stays large (8361.783158ms) | `rodada-001.json` |
| 2026-10-20 23:07:38Z | `test:private:application #1` | Aprovado | ✔ creating a workspace closes its modal without prompting for a request (5186.206883ms) | `rodada-001.json` |
| 2026-10-20 23:07:38Z | `test:private:application #1` | Aprovado | ✔ tab badges preserve protocol labels and specialized tab precedence (4.921945ms) | `rodada-001.json` |
| 2026-10-20 23:07:38Z | `test:private:application #1` | Aprovado | ✔ documentation and Git views retain rename protection (0.622889ms) | `rodada-001.json` |
| 2026-10-20 23:07:38Z | `test:private:application #1` | Aprovado | ✔ tab actions have configurable default keyboard shortcuts (150.738313ms) | `rodada-001.json` |
| 2026-10-20 23:07:38Z | `test:private:application #1` | Aprovado | ✔ tab bar preserves editing, menus, events, scrolling, dragging and progress (22917.591664ms) | `rodada-001.json` |
| 2026-10-20 23:07:38Z | `test:private:application #1` | Aprovado | ✔ developer tools preserve filters, view state, performance and persisted resize (10037.808864ms) | `rodada-001.json` |
| 2026-10-20 23:07:38Z | `test:private:application #1` | Aprovado | ✔ terminal sessions retain xterm, IPC, switching, errors, themes and cleanup (6802.302003ms) | `rodada-001.json` |
| 2026-10-20 23:08:03Z | `test:private:workspaces #1` | Aprovado | [web][workspaces] PASS create workspace Default | `rodada-001.json` |
| 2026-10-20 23:08:03Z | `test:private:workspaces #1` | Aprovado | [web][workspaces] PASS create workspace Workspace with a long readable name 81a508ea-1 | `rodada-001.json` |
| 2026-10-20 23:08:03Z | `test:private:workspaces #1` | Aprovado | [web][workspaces] PASS create workspace Área de trabalho 日本語 81a508ea-2 | `rodada-001.json` |
| 2026-10-20 23:08:03Z | `test:private:workspaces #1` | Aprovado | [web][workspaces] PASS import workspace Imported-81a508ea-0 | `rodada-001.json` |
| 2026-10-20 23:08:03Z | `test:private:workspaces #1` | Aprovado | [web][workspaces] PASS Workspace menu: availability, dismissal, CRUD, navigation, No Workspace and responsive widths | `rodada-001.json` |
| 2026-10-20 23:08:03Z | `test:private:workspaces #1` | Aprovado | [desktop][workspaces] PASS create workspace Default | `rodada-001.json` |
| 2026-10-20 23:08:03Z | `test:private:workspaces #1` | Aprovado | [desktop][workspaces] PASS create workspace Workspace with a long readable name e4fe252a-1 | `rodada-001.json` |
| 2026-10-20 23:08:03Z | `test:private:workspaces #1` | Aprovado | [desktop][workspaces] PASS create workspace Área de trabalho 日本語 e4fe252a-2 | `rodada-001.json` |
| 2026-10-20 23:08:03Z | `test:private:workspaces #1` | Falha | Error: Timed out waiting for GTK directory dialog closed. | `rodada-001.json` |
| 2026-10-20 23:09:42Z | `test:private:workspaces:unit #1` | Aprovado | ✔ each eligible Workspace route has exactly one equally likely draw slot (3.633431ms) | `rodada-001.json` |
| 2026-10-20 23:09:42Z | `test:private:workspaces:unit #1` | Aprovado | ✔ the route selector can exclude keyboard shortcuts unsupported by a platform driver (0.678324ms) | `rodada-001.json` |
| 2026-10-20 23:09:42Z | `test:private:workspaces:unit #1` | Aprovado | ✔ workspace counts reject unsafe, fractional, negative, unknown or non-surviving plans (2.429687ms) | `rodada-001.json` |
| 2026-10-20 23:09:42Z | `test:private:workspaces:unit #1` | Aprovado | PASS create workspace Default | `rodada-001.json` |
| 2026-10-20 23:09:42Z | `test:private:workspaces:unit #1` | Aprovado | PASS create workspace Workspace with a long readable name 403fe9ec-1 | `rodada-001.json` |
| 2026-10-20 23:09:42Z | `test:private:workspaces:unit #1` | Aprovado | PASS create workspace Área de trabalho 日本語 403fe9ec-2 | `rodada-001.json` |
| 2026-10-20 23:09:42Z | `test:private:workspaces:unit #1` | Aprovado | PASS import workspace Imported-403fe9ec-0 | `rodada-001.json` |
| 2026-10-20 23:09:42Z | `test:private:workspaces:unit #1` | Aprovado | PASS Workspace menu: availability, dismissal, CRUD, navigation, No Workspace and responsive widths | `rodada-001.json` |
| 2026-10-20 23:09:42Z | `test:private:workspaces:unit #1` | Aprovado | ✔ Workspace AppHeader, shortcuts, CRUD, No Workspace and responsive labels (12380.078411ms) | `rodada-001.json` |
| 2026-10-20 23:09:42Z | `test:private:workspaces:unit #1` | Aprovado | ✔ No Workspace hides the first workspace's collection and flows (2636.065727ms) | `rodada-001.json` |
| 2026-10-20 23:09:58Z | `test:regression:workspaces #1` | Aprovado | [round 1/1][desktop] PASS create workspace Default | `rodada-001.json` |
| 2026-10-20 23:09:58Z | `test:regression:workspaces #1` | Aprovado | [round 1/1][desktop] PASS create workspace Workspace with a long readable name a931184d-1 | `rodada-001.json` |
| 2026-10-20 23:09:58Z | `test:regression:workspaces #1` | Aprovado | [round 1/1][desktop] PASS create workspace Área de trabalho 日本語 a931184d-2 | `rodada-001.json` |
| 2026-10-20 23:09:58Z | `test:regression:workspaces #1` | Aprovado | [round 1/1][web] PASS create workspace Default | `rodada-001.json` |
| 2026-10-20 23:09:58Z | `test:regression:workspaces #1` | Aprovado | [round 1/1][web] PASS create workspace Workspace with a long readable name 6834b281-1 | `rodada-001.json` |
| 2026-10-20 23:09:58Z | `test:regression:workspaces #1` | Aprovado | [round 1/1][web] PASS create workspace Área de trabalho 日本語 6834b281-2 | `rodada-001.json` |
| 2026-10-20 23:09:58Z | `test:regression:workspaces #1` | Aprovado | [round 1/1][web] PASS import workspace Imported-6834b281-0 | `rodada-001.json` |
| 2026-10-20 23:09:58Z | `test:regression:workspaces #1` | Falha | [round 1/1][desktop] NÃO PASSOU workspaces (scenario) | `rodada-001.json` |
| 2026-10-20 23:09:58Z | `test:regression:workspaces #1` | Falha | Error: Timed out waiting for GTK directory dialog owned by test PID 290232. | `rodada-001.json` |
