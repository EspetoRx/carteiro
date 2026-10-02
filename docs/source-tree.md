# Source Structure

`src-tauri/target` is omitted because it contains generated build artifacts.

## `src`

```text
src
├── assets
│   ├── carteiro.png
│   └── vue.svg
├── components
│   ├── common
│   │   ├── EmptyStateView.vue
│   │   └── UrlInput.vue
│   ├── flows
│   │   └── FlowEditor.vue
│   ├── layout
│   │   ├── AppHeader.vue
│   │   ├── AppStatusBar.vue
│   │   ├── DocumentationView.vue
│   │   ├── ExportSidebar.vue
│   │   ├── LeftSidebar.vue
│   │   └── TabBar.vue
│   ├── left-sidebar
│   │   ├── environments
│   │   │   ├── EnvironmentHeader.vue
│   │   │   ├── EnvironmentSelector.vue
│   │   │   └── EnvironmentVariablesList.vue
│   │   ├── flows
│   │   │   └── FlowList.vue
│   │   ├── workspaces
│   │   │   ├── WorkspaceFolder.vue
│   │   │   ├── WorkspaceItem.vue
│   │   │   ├── WorkspaceModals.vue
│   │   │   └── WorkspaceSelector.vue
│   │   ├── EnvironmentsPanel.vue
│   │   ├── FlowsPanel.vue
│   │   ├── HistoryPanel.vue
│   │   └── WorkspacesPanel.vue
│   ├── modals
│   │   ├── AboutModal.vue
│   │   ├── AlertModal.vue
│   │   ├── CookieManagerModal.vue
│   │   ├── EnvironmentModals.vue
│   │   ├── FlowDeleteModal.vue
│   │   ├── WorkspaceCreateModal.vue
│   │   └── WorkspaceDeleteModal.vue
│   └── requests
│       ├── AuthPanel.vue
│       ├── ParamTable.vue
│       ├── RequestBar.vue
│       ├── RequestPanel.vue
│       └── ResponsePanel.vue
├── composables
│   ├── useAppState.ts
│   ├── useAppTheme.ts
│   ├── useCookieJar.ts
│   ├── useEnvironmentActions.ts
│   ├── useEnvironments.ts
│   ├── useFileOperations.ts
│   ├── useFileSessions.ts
│   ├── useFlowActions.ts
│   ├── useFlowFileHandler.ts
│   ├── useFlowRunner.ts
│   ├── useHistory.ts
│   ├── useHttpSender.ts
│   ├── useSystemMetrics.ts
│   ├── useTabs.ts
│   ├── useTestRunner.ts
│   ├── useUrlSync.ts
│   ├── useWorkspaceActions.ts
│   ├── useWorkspaceFileHandler.ts
│   ├── useWorkspaceFileSession.ts
│   └── useWorkspaces.ts
├── docs
│   └── content
│       ├── auth.ts
│       ├── code-snippets.ts
│       ├── environments.ts
│       ├── files.ts
│       ├── flows.ts
│       ├── headers-cookies.ts
│       ├── history.ts
│       ├── index.ts
│       ├── overview.ts
│       ├── preferences.ts
│       ├── requests.ts
│       ├── responses.ts
│       ├── security.ts
│       ├── translations-extra-locales.ts
│       ├── translations-extra.ts
│       ├── translations.ts
│       ├── troubleshooting.ts
│       ├── types.ts
│       └── workspaces.ts
├── i18n
│   ├── locales
│   │   ├── en.ts
│   │   ├── es.ts
│   │   ├── fr.ts
│   │   ├── ja.ts
│   │   ├── pt-BR.ts
│   │   └── zh-CN.ts
│   └── index.ts
├── styles
│   ├── common
│   │   ├── emptyStateView.css
│   │   └── urlInput.css
│   ├── components
│   │   ├── app-header.css
│   │   ├── auth-panel.css
│   │   ├── export-sidebar.css
│   │   ├── left-sidebar.css
│   │   ├── param-table.css
│   │   ├── request-bar.css
│   │   ├── request-panel.css
│   │   └── response-panel.css
│   ├── sidebar
│   │   ├── environments
│   │   │   ├── environment-header.css
│   │   │   ├── environment-selector.css
│   │   │   └── environment-variables.css
│   │   ├── history
│   │   │   └── history-panel.css
│   │   ├── workspaces
│   │   │   ├── workspaces-items.css
│   │   │   ├── workspaces-modals.css
│   │   │   ├── workspaces-panel.css
│   │   │   └── workspaces-selector.css
│   │   └── flows-panel.css
│   ├── tabbar
│   │   └── tab-bar.css
│   ├── app-shell.css
│   ├── app.css
│   └── documentation.css
├── types
│   ├── flow.ts
│   ├── http.ts
│   ├── sidebar.ts
│   ├── tab.ts
│   └── tests.ts
├── utils
│   ├── codeGenerators.ts
│   ├── collectionColors.ts
│   ├── filePicker.ts
│   ├── requestAuth.ts
│   └── responseFiles.ts
├── App.vue
└── main.js
```

## `src-tauri`

```text
src-tauri
├── capabilities
│   └── default.json
├── gen
│   └── schemas
│       ├── acl-manifests.json
│       ├── capabilities.json
│       ├── desktop-schema.json
│       └── macOS-schema.json
├── icons
│   ├── icon.iconset
│   │   ├── icon_1024x1024.png
│   │   ├── icon_128x128.png
│   │   ├── icon_128x128@2x.png
│   │   ├── icon_16x16.png
│   │   ├── icon_16x16@2x.png
│   │   ├── icon_256x256.png
│   │   ├── icon_256x256@2x.png
│   │   ├── icon_32x32.png
│   │   └── icon_32x32@2x.png
│   ├── 128x128.png
│   ├── 128x128@2x.png
│   ├── 32x32.png
│   ├── Square107x107Logo.png
│   ├── Square142x142Logo.png
│   ├── Square150x150Logo.png
│   ├── Square284x284Logo.png
│   ├── Square30x30Logo.png
│   ├── Square310x310Logo.png
│   ├── Square44x44Logo.png
│   ├── Square71x71Logo.png
│   ├── Square89x89Logo.png
│   ├── StoreLogo.png
│   ├── icon.icns
│   ├── icon.ico
│   └── icon.png
├── src
│   ├── lib.rs
│   └── main.rs
├── Cargo.lock
├── Cargo.toml
├── build.rs
└── tauri.conf.json
```
