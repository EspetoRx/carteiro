import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "release-notes",
  title: "Release notes",
  category: "Reference",
  summary: "Accumulated release highlights through version 1.0.8.",
  keywords: ["release", "version", "updates", "changelog", "1.0.8"],
  sections: [
    {
      title: "Version 1.0.8 — October 12, 2026",
      bullets: [
        "Unified Pre-request and Post-response scripts under a single Script tab with a phase selector in the Request Panel.",
        "Added Post-response script execution support, including a dedicated Script Output tab in the Response Panel and real-time log capturing.",
        "Unified Dev Tools panel in the Status Bar integrating Terminal, Performance metrics (CPU, RAM, PID, total open files size with theme-adaptive table styling), and Console with filter and clear capabilities.",
        "Enhanced terminal tab navigation with scroll arrows for compact widths, with close action aligned to the right.",
        "Added Post-response script support and log routing for Flow executions, and fixed pre-delay and repeat execution behavior.",
        "Theming refinements: active tabs in the TabBar now feature theme accent highlights in both light and dark themes; sidebar active indicators adapt to the selected theme; and all App Header and Status Bar dropdown/dropup menus strictly follow the theme palette.",
        "macOS window controls update: native green maximize button now toggles native Full Screen, while the View menu option maximizes the window within the visible work area.",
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
