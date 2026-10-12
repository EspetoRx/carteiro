import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "release-notes",
  title: "Release notes",
  category: "Reference",
  summary: "Accumulated release highlights through version 1.0.5.",
  keywords: ["release", "version", "updates", "changelog", "1.0.5"],
  sections: [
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
