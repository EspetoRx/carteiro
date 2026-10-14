import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "release-notes",
  title: "Release notes",
  category: "Reference",
  summary: "Accumulated release highlights through version 1.1.0.",
  keywords: ["release", "version", "updates", "changelog", "1.1.0"],
  sections: [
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
