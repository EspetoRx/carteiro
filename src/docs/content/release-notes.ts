import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "release-notes",
  title: "Release notes",
  category: "Reference",
  summary: "Accumulated release highlights through version 1.4.0: corrected examples and snippet imports, startup loading, modular architecture and automated regressions.",
  keywords: ["release", "version", "updates", "changelog", "1.4.0", "web", "files", "themes", "refactoring", "tests"],
  sections: [
    {
      title: "Version 1.4.0 — October 17, 2026",
      paragraphs: [
        "Changes after commit 59926ef through this release preparation: 11 commits covering examples, documentation, snippet parsing, tabs, startup loading, refactoring and tests. Previous release history is preserved.",
      ],
      bullets: [
        "Revised Downloadables with self-contained Workspaces, configured GraphQL queries/URLs, realtime endpoints/messages and protocol settings. HTTP examples use concrete values without obsolete generated headers. Flow Runner includes both Flows; opening a Flow copy resolves dependencies, and downloads/opening validate JSON and preserve scripts and bodies.",
        "Expanded pasted-request parsing for cURL, Fetch, Axios, Python requests, PHP cURL and Go, including variables, header/body objects, JSON, forms and HTTP methods. Added a Workspace with 20 snippets and assertions for the parsed request models.",
        "Fixed tab bar sizing/overflow and defensive protocol badge rendering. Split presentation, scrolling, dragging, renaming, menus and progress while preserving Collection indicators and auxiliary-tab protections.",
        "Added desktop startup loading with progress, localized status, theme-specific wordmarks and transition to the application. Startup coordinates shortcuts, listeners, resizing and session recovery; web does not require the native loading screen.",
        "Grouped About, Documentation and Release Notes in the Carteiro native menu across desktop platforms. Release Notes uses Ctrl/Cmd+Shift+F4; corresponding About/Documentation/Release Notes shortcuts also work on web. Added localized labels and loading text.",
        "Decoupled App state, actions, navigation, panels and startup; split header and status bar into specialized controls. Compatible dialogs reuse BaseModal with centralized host specifications while retaining their specialized content and workflows.",
        "Split terminal, documentation, Flow editor, Git panels, request/response and settings into focused components/composables. Fixed IDE errors in terminal, Git, MQTT, export and Workspace items, along with extracted bindings and DOM references.",
        "Extracted component CSS and duplicate-name styling into area-specific styles while preserving scope and themes. Moved standalone TypeScript out of components into domain-organized composables, utilities and types; updated imports, lazy loading and the source tree.",
        "Split ten large modules: code generation/parsing, Flow scheduling/steps/transports, file session registry/persistence/authorization/autosave, request file import/export, app tab navigation/collection synchronization, Workspace persistence and Git workspace/repository/file operations. Public APIs and singleton state remain intact; none of the three TypeScript folders contains a module above 310 lines in this release.",
        "Added Git/Explorer articles and an appearance guide covering 13 palettes and Automatic mode with illustrations. Expanded README architecture and test instructions and documented pasted-request examples.",
        "Added web/desktop About, Documentation and Downloadables runners with macOS/WebDriver support and combined, randomized regression scenarios. Chromium tests cover tabs, panels, themes, shortcuts, files, Flows and Git with simulated IO. Release validation passed 123 tests, web regression, TypeScript/build and IDE diagnostics; 1,464 code-generation outputs remain byte-for-byte identical. Simulated integration tests do not imply native validation on every platform.",
        "Centralized version 1.4.0 in package.json. The existing sync:version script synchronizes Cargo and current README indicators; Tauri references package.json, Vite injects the UI version, and the README publishing workflow runs synchronization. Added TypeScript development tooling and version-script tests. English/Portuguese release notes are updated; no commit, tag, deployment or GitHub release is implied. Existing web/CORS and desktop-only integration limits remain.",
      ],
    },
    {
      title: "Version 1.3.0 — October 14, 2026",
      paragraphs: [
        "Commits and local changes after 99add34. Desktop integrations are preserved; web operations stay local to the browser and hosting still serves static files only.",
      ],
      bullets: [
        "Repaired all Downloadables: complete catalog, self-contained Workspaces instead of empty manifests, configured GraphQL URLs/queries and WSS examples with persisted messages. Standalone HTTP examples use concrete public values and omit stale generated headers. The Flow Runner workspace includes both Flows; opening a Flow copy resolves/imports its dependencies. Downloads and opening validate JSON and preserve protocol settings, scripts and bodies.",
        "Shared file adapter for opening/importing and saving/exporting .creq requests, .cwsk Workspaces, .cenv environments, .cflw/.cflow Flows, Flow results and documentation examples. Desktop delegates to Tauri; web no longer needs Rust for these operations.",
        "File System Access supports source autosave after explicit write authorization and stores handles in IndexedDB for recovery. Expired or denied access prompts reopening. Conventional file imports and downloads remain available without source autosave or file-link recovery.",
        "Batch export writes individual requests with unique names to a selected folder when supported, or downloads one multi-request .creq otherwise. DOC tabs are excluded. Workspace projectVersion: 1 manifests load requests, environments and Flows after selecting the complete folder; web imports a copy without synchronizing, modifying or deleting source files.",
        "Browser operations reject native desktop paths and invalid request files, and report missing project references instead of empty content. Flow save/export errors now notify the user. Git, clone and repository Explorer explain their desktop-only status without invoking Rust on web; automatic folder synchronization and browser Git remain pending.",
        "Reactive variable highlighting is shared by URL, params, headers, auth, body, scripts, Flows and protocol editors: blue for enabled, non-empty variables; red for missing, disabled, empty or whitespace-only values. The selected header environment is now authoritative, encoded spaces are recognized, input HTML is escaped and passwords stay masked.",
        "Fixed theme styles covering the input highlighting layer and aligned its text. Monaco decorations update on environment/content/model changes and clean up listeners when editors are disposed.",
        "All request, Flow, protocol, Markdown, Git file and diff Monaco editors follow the 13 app palettes, including text, background, selection, suggestions, tooltips and diffs. Switching themes preserves code and variable decorations.",
        "Fixed light-menu hover/focus text, icon and shortcut contrast, including Light Pastel. All five light themes were checked; Light Pastel hover contrast measured 9.53:1.",
        "Added a 32x32 logo PNG favicon with a single declaration and a content-hashed production URL, a root .ico and an Apple touch logo. Safari may retain its previous favicon cache; visual refresh was not confirmed there.",
        "Corrected VS Code launch format to 0.2.0 and recommended CodeLLDB. Windows and Linux/WSL have separate Cargo target directories and debugger binary paths. Web/desktop ports are 5173/1420 on Windows/macOS and 5174/1430 on Linux/WSL; Vite supports TAURI_DEV_PORT and Linux has its own Tauri dev URL configuration.",
        "VS Code tasks run Vite in the foreground, wait for readiness, and stop only their own instance through a Unix socket or Windows pipe. Interactive Linux/WSL shells load Node/NVM. Occupied ports still produce explicit errors. Cargo.lock was removed from version control and added to ignore.",
        "Updated npm, Cargo, Tauri, About and generated desktop User-Agent to 1.3.0. README and English/Portuguese notes are updated; Carteiro → Release Notes reuses the DOC tab. No deployment, tag or GitHub release is implied.",
      ],
    },
    {
      title: "Version 1.2.0 — October 14, 2026",
      paragraphs: [
        "Changes after commit 3272edf. The web edition is an initial release, not full desktop feature parity. Hosting serves static files only: requests and credentials go directly from the user's browser to the target, without a Carteiro API proxy.",
      ],
      bullets: [
        "Added a shared HTTP adapter: native Rust on desktop and Fetch in the browser, used by HTTP requests and HTTP/GraphQL Flow steps, with timeout, response-size limits, binary detection and base64 responses.",
        "Browser cookies use credentials: include and remain subject to CORS, SameSite and third-party-cookie policies. The web Cookie Manager displays a notice without editing; Set-Cookie cannot be inspected. Native cookie handling is preserved.",
        "Explicitly reject browser-incompatible headers, Digest authentication, proxy/certificate profiles, disabled SSL verification and forced HTTP/1.1. Browser-managed generated headers are not set manually; browser access errors explain CORS restrictions.",
        "Added Carteiro page title and favicon, Documentation and Release Notes in the web menu, and hid native window controls, Quit and its divider in the browser.",
        "Documentation now opens in a single DOC tab with a localized, non-renamable title. Reopening focuses the existing tab; Release Notes selects its topic in that same tab. Documentation cannot be duplicated, exported as a request or added to Collection.",
        "View → Dev Tools now toggles the integrated panel in both the app header and native Tauri menu, keeping the selected tab. Web shows logs instead of a shell and Performance displays site storage/cache and page runtime, hiding desktop-only RAM, CPU, PID and native file sizes.",
        "Added Save All Unsaved Requests to Collection in desktop and web menus: saves unlinked request tabs to the active Workspace root without duplicates, skips Flows and auxiliary tabs, and preserves protocol settings with unique IDs. Desktop folder export remains separate; corrected its Portuguese label and root request creation click.",
        "Expanded desktop Git with repository/file history tabs, branch/author/text filters, commit details, grouped changed files, statistics and historical diffs; multi-select stage/unstage and menus for commit/amend/sync, branches, remotes, stash and tags.",
        "Added Git Output in Dev Tools with log levels, filtering, clearing and automatic scrolling; branch status in the status bar and improved navigation between Git files, history and diffs.",
        "Improved Linux responsive headers and macOS hold-to-drag behavior on the logo, fixed Vue optional-property/key issues and platform-specific Rust warnings, and synchronized environment deletion with Workspaces.",
        "Extracted panel resizing into a composable, lazy-loaded heavy components and locales, reduced the initial bundle below Vite's chunk warning threshold, removed unused code/styles/assets and the unused opener dependency/permission, and updated the source tree.",
        "Added VS Code launches for web, desktop and both together on separate ports (5173 and 1420). Automatic project-folder synchronization and GitHub/GitLab browser Git remain pending; Git and its Explorer explain the desktop restriction without calling Rust on web. gRPC is desktop-only; web Flows report that restriction. Realtime panels depend on browser and target transport support.",
        "Fixed a Flow HTTP transport name collision that caused recursive dispatch. Updated npm, Tauri and Cargo version metadata, About, documentation and desktop generated User-Agent to 1.2.0; the browser controls its own User-Agent.",
      ],
    },
    {
      title: "Version 1.1.0 — October 14, 2026",
      bullets: [
        "Added Git integration configured independently for each Workspace, including repository initialization, branches, commits, commit graph, ahead/behind status, stage/unstage, fetch, pull, push, and Git commands.",
        "Added a Git Explorer sidebar tab with an expandable file tree, inline file and folder creation, selection and open-file indicators, and copy, cut, paste, rename, and delete actions.",
        "Added a Monaco editor with automatic saving for repository files. Changes to Carteiro files such as workspace.cwsk, .creq, .cenv, and .cflow are synchronized back into the active Workspace.",
        "Added Git diffs in side-by-side and inline layouts, reuse of an existing diff tab, and confirmed discard actions for individual files or all changes, including repositories without an initial commit.",
        "Added a Git clone workflow from the Workspaces and Carteiro menus. Clones without workspace.cwsk receive a new manifest while preserving the other cloned files.",
        "Added Markdown editing with preview for CARTEIRO-README.md in the Collection and corrected the transparent background of the Git clone modal.",
        "Updated application version metadata, About modal, README, release notes, and HTTP User-Agent to 1.1.0.",
      ],
    },
    {
      title: "Version 1.0.11 — October 13, 2026",
      bullets: [
        "Added Socket.IO client version selection for v2, v3, and v4, mapped to the matching Engine.IO generation. Connection status now distinguishes the WebSocket transport, Engine.IO handshake, and Socket.IO namespace; ping/pong and namespace/version errors are handled explicitly. WebSocket Echo remains in its dedicated WebSocket tab.",
        "Added five public Socket.IO .creq examples and a .cwsk workspace to Documentation downloads, grouped by file format and topic. The docs clarify that the current public endpoint requires a token to connect the namespace and does not support Engine.IO 3.",
        "Documented Flow Runner support and downloadable test files for custom HTTP methods and realtime/RPC protocols.",
        "Consolidated shared modal structure and close-button behavior while preserving specialized modal content.",
        "Moved scoped CSS out of selected large Vue components into dedicated style files.",
        "Corrected General Inputs, HTTP version, proxy, and certificate control sizing, including select height on macOS.",
        "Prevented repeated or concurrent save shortcuts from opening multiple file dialogs; cancellation and failures release the guard, and repeated local Linux shortcut events are ignored.",
        "Added direct access to release notes from the Carteiro application menu.",
        "Updated application version metadata, About modal, README, release notes, and HTTP User-Agent to 1.0.11.",
      ],
    },
    {
      title: "Version 1.0.10 — October 12, 2026",
      bullets: [
        "Fixed unexpected vertical overflow (overflow-y) and vertical scrollbar in the TabBar on Windows by setting tab items height to 100%, adding box-sizing: border-box, disabling vertical scrollbars, and locking overflow-y: hidden on the scroll container.",
        "Added Flow Runner support for real-time protocols and RPC: WebSocket, Socket.IO, GraphQL, gRPC, MQTT, and EventStream (SSE), including a native Rust gRPC client in Tauri.",
        "Added test workspaces and flow files for custom HTTP methods and streaming/RPC protocol test coverage.",
        "Updated application version metadata, About modal, README, release notes, and HTTP User-Agent to 1.0.10.",
      ],
    },
    {
      title: "Version 1.0.9 — October 12, 2026",
      bullets: [
        "Unified new-call creation: the File menu, keyboard shortcut, TabBar plus button, empty state, and Collection actions now use a modal that asks for the request name, protocol, and HTTP method.",
        "Enlarged the protocol and HTTP method selectors for improved readability, spacing, focus feedback, and theme consistency.",
        "Standardized creation, deletion, import, environment, cookie, and auxiliary dialogs around semantic theme colors.",
        "Added individual public .creq examples for WebSocket, Socket.IO, GraphQL, gRPC, MQTT, and EventStream (SSE), alongside the consolidated public test workspace.",
        "Preserved protocol and protocolConfig when opening, saving, recovering, and re-saving multi-protocol .creq files.",
        "Updated application version metadata, About modal, README, release notes, and HTTP User-Agent to 1.0.9.",
      ],
    },
    {
      title: "Version 1.0.8 — October 12, 2026",
      bullets: [
        "Added multi-protocol support in Collections and Tabs: WebSocket, Socket.IO, GraphQL, gRPC, MQTT, and EventStream (SSE).",
        "Dedicated protocol panels for real-time messaging, events streaming, GraphQL queries and mutations, MQTT pub/sub, and gRPC RPC invocations.",
        "Unified Pre-request and Post-response scripts under a single Script tab with a phase selector in the Request Panel.",
        "Added Post-response script execution support, including a dedicated Script Output tab in the Response Panel and real-time log capturing.",
        "Unified Dev Tools panel in the Status Bar integrating Terminal, Performance metrics (CPU, RAM, PID, total open files size with theme-adaptive table styling), and Console with filter and clear capabilities.",
        "Enhanced terminal tab navigation with scroll arrows for compact widths, with close action aligned to the right.",
        "Added Post-response script support and log routing for Flow executions, and fixed pre-delay and repeat execution behavior.",
        "Theming refinements: active tabs in the TabBar now feature theme accent highlights in both light and dark themes; sidebar active indicators adapt to the selected theme; and all App Header and Status Bar dropdown/dropup menus strictly follow the theme palette.",
        "macOS window controls update: native green maximize button now toggles native Full Screen, while the View menu option maximizes the window within the visible work area.",
        "Added public testing workspace with examples for WebSocket, Socket.IO, GraphQL, gRPC, MQTT, and SSE (.cwsk).",
        "Added .creq sample files and new documentation topics detailing script phases, execution, and assertions.",
        "Updated application version metadata, About modal, README, and HTTP User-Agent to 1.0.8.",
      ],
    },
    {
      title: "Version 1.0.6 — October 12, 2026",
      bullets: [
        "Added General Settings with Appearance, Language, editable keyboard shortcuts, HTTP request options, proxy profiles, and certificate profiles. Settings navigation supports resizing and compact horizontal scrolling.",
        "Added persistent HTTP version, timeout, response-size limit, and SSL certificate verification settings.",
        "Added HTTP, HTTPS, SOCKS5, and SOCKS5h proxy profiles for requests and flows. Proxy passwords are stored in the operating system credential store.",
        "Added CA certificate profiles using PEM/DER files and optional mutual TLS client certificates with PEM private keys.",
        "Refined tabs: removed the unique colored tab marker while preserving request, flow, and variable indicators; improved active-tab visibility, close-button styling, and drag behavior; aligned request and flow color indicators.",
        "Updated application version metadata, About display, README, and HTTP User-Agent to 1.0.6.",
      ],
    },
    {
      title: "Version 1.0.5 — October 12, 2026",
      bullets: [
        "Resizable Request and Response panels in vertical and horizontal layouts, with keyboard adjustment, double-click reset, and saved proportions.",
        "Resizable integrated Terminal panel with shell-session resizing, double-click reset, and saved height.",
        "Fixes to resize interactions with editors and embedded content, plus a visual adjustment to the Terminal panel.",
      ],
    },
    {
      title: "Version 1.0.4",
      bullets: [
        "Added the HTTP methods OPTIONS, HEAD, TRACE, and CONNECT, plus custom methods.",
        "Added Light Monochrome, Light Pastel, Catppuccin Latte, VS Code Light, Dark Monochrome, Dark Pastel, Catppuccin Frappe, Catppuccin Macchiato, Catppuccin Mocha, Nord, and VS Code Dark themes.",
        "Added an integrated desktop Terminal with interactive shell sessions, accessible from the View menu and status bar.",
      ],
    },
    {
      title: "Version 1.0.3",
      bullets: [
        "Added an integrated title bar with minimize, maximize/restore, and close controls adapted to macOS, Windows, and Linux.",
        "Added window dragging from the header and double-click maximize/restore.",
        "Refined window and theme behavior, including background synchronization and Linux-specific adjustments.",
      ],
    },
    {
      title: "Version 1.0.2",
      bullets: [
        "Improved workspace and environment selection, variable editing and resolution, and request-panel responsiveness.",
        "Added request creation by pasting content; improved file operations and examples.",
        "Refined keyboard shortcuts, modal visibility, request closing actions, and interface details.",
      ],
    },
    {
      title: "Version 1.0.1",
      bullets: [
        "Introduced the integrated title bar and operating-system-specific window controls, with header dragging and double-click maximize/restore.",
        "Synchronized the window background with the selected theme and adjusted frameless-window behavior, including Linux refinements.",
      ],
    },
    {
      title: "Version 1.0.0",
      paragraphs: [
        "First stable 1.x release, bringing together the desktop HTTP client and its workspaces, environments, request history, and flows.",
      ],
    },
  ],
};

export default page;
