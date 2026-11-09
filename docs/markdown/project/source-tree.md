# Source Structure

`src-tauri/target` is omitted because it contains generated build artifacts.

## `src`

```text
src
├── assets
│   ├── fonts
│   │   ├── OFL-PACIFICO.txt
│   │   └── Pacifico-Regular.ttf
│   ├── carteiro-favicon.png
│   ├── carteiro-wordmark dark themes.png
│   ├── carteiro-wordmark.png
│   └── carteiro.png
├── components
│   ├── app
│   │   ├── header
│   │   │   ├── HeaderBrandMenu.vue
│   │   │   ├── HeaderEnvironmentMenu.vue
│   │   │   ├── HeaderFileMenu.vue
│   │   │   ├── HeaderFlowMenu.vue
│   │   │   ├── HeaderHistoryMenu.vue
│   │   │   ├── HeaderSelectors.vue
│   │   │   ├── HeaderViewMenu.vue
│   │   │   ├── HeaderWindowControls.vue
│   │   │   └── HeaderWorkspaceMenu.vue
│   │   ├── status-bar
│   │   │   ├── FileSessionCloseDialog.vue
│   │   │   ├── StatusContextSelectors.vue
│   │   │   ├── StatusFileSessions.vue
│   │   │   ├── StatusIndicators.vue
│   │   │   └── StatusPreferences.vue
│   │   ├── tab-bar
│   │   │   ├── TabBadge.vue
│   │   │   ├── TabContextMenu.vue
│   │   │   ├── TabItem.vue
│   │   │   ├── TabMoveTargets.vue
│   │   │   └── TabProgress.vue
│   │   ├── AboutModal.vue
│   │   ├── AppFooter.vue
│   │   ├── AppGlobalOverlays.vue
│   │   ├── AppHeader.vue
│   │   ├── AppLoadingScreen.vue
│   │   ├── AppNavigation.vue
│   │   ├── AppStatusBar.vue
│   │   ├── AppTabWorkspace.vue
│   │   ├── EmptyStateView.vue
│   │   ├── LeftSidebar.vue
│   │   ├── ModalHost.vue
│   │   ├── RightSidebar.vue
│   │   ├── TabBar.vue
│   │   └── WindowResizeHandles.vue
│   ├── common
│   │   ├── BaseModal.vue
│   │   ├── DuplicateNamesModal.vue
│   │   └── UrlInput.vue
│   ├── developer-tools
│   │   ├── terminal
│   │   │   ├── ConsoleView.vue
│   │   │   ├── DeveloperToolsToolbar.vue
│   │   │   ├── GitOutputView.vue
│   │   │   ├── PerformanceView.vue
│   │   │   └── TerminalSessionsView.vue
│   │   └── TerminalPanel.vue
│   ├── documentation
│   │   ├── DocumentationArticle.vue
│   │   ├── DocumentationDownloads.vue
│   │   ├── DocumentationPageNavigation.vue
│   │   ├── DocumentationSection.vue
│   │   ├── DocumentationSidebar.vue
│   │   ├── DocumentationToolbar.vue
│   │   └── DocumentationView.vue
│   ├── environments
│   │   ├── EnvironmentHeader.vue
│   │   ├── EnvironmentModals.vue
│   │   ├── EnvironmentsPanel.vue
│   │   ├── EnvironmentVariablesList.vue
│   │   └── EnvironmentVariablesTab.vue
│   ├── files
│   │   ├── AutoSavePromptModal.vue
│   │   ├── ExportSidebar.vue
│   │   ├── FileAlreadyOpenModal.vue
│   │   ├── FileSessionRecoveryModal.vue
│   │   └── MarkdownEditorTab.vue
│   ├── flows
│   │   ├── editor
│   │   │   ├── FlowResultCard.vue
│   │   │   ├── FlowResults.vue
│   │   │   ├── FlowStepCard.vue
│   │   │   ├── FlowStepScripts.vue
│   │   │   └── FlowToolbar.vue
│   │   ├── FlowEditor.vue
│   │   ├── FlowList.vue
│   │   └── FlowsPanel.vue
│   ├── git
│   │   ├── files
│   │   │   ├── GitFileContextMenu.vue
│   │   │   ├── GitFileDraftRow.vue
│   │   │   └── GitFileEntry.vue
│   │   ├── history
│   │   │   ├── GitCommitDetails.vue
│   │   │   ├── GitCommitFiles.vue
│   │   │   ├── GitCommitList.vue
│   │   │   └── GitHistoryToolbar.vue
│   │   ├── panel
│   │   │   ├── GitActionDialog.vue
│   │   │   ├── GitActionsMenu.vue
│   │   │   ├── GitChangesSection.vue
│   │   │   ├── GitCommitControls.vue
│   │   │   ├── GitRepositoryOutput.vue
│   │   │   ├── GitRepositorySection.vue
│   │   │   └── GitWorkingTree.vue
│   │   ├── GitCloneModal.vue
│   │   ├── GitDiffTab.vue
│   │   ├── GitFileEditorTab.vue
│   │   ├── GitFilesPanel.vue
│   │   ├── GitHistoryTab.vue
│   │   └── GitPanel.vue
│   ├── history
│   │   └── HistoryPanel.vue
│   ├── requests
│   │   ├── protocols
│   │   │   ├── EventStreamPanel.vue
│   │   │   ├── GraphQLPanel.vue
│   │   │   ├── GrpcPanel.vue
│   │   │   ├── MqttPanel.vue
│   │   │   ├── SocketIoPanel.vue
│   │   │   └── WebSocketPanel.vue
│   │   ├── request
│   │   │   ├── RequestBody.vue
│   │   │   ├── RequestScriptHelp.vue
│   │   │   ├── RequestScripts.vue
│   │   │   └── RequestTabs.vue
│   │   ├── response
│   │   │   ├── ResponsePreview.vue
│   │   │   ├── ResponseScriptResults.vue
│   │   │   └── ResponseToolbar.vue
│   │   ├── AuthPanel.vue
│   │   ├── AuthTypeSelector.vue
│   │   ├── CookieManagerModal.vue
│   │   ├── CreateRequestModal.vue
│   │   ├── HttpMethodSelect.vue
│   │   ├── ParamTable.vue
│   │   ├── PasteRequestModal.vue
│   │   ├── RequestBar.vue
│   │   ├── RequestPanel.vue
│   │   └── ResponsePanel.vue
│   ├── settings
│   │   ├── AppearanceSettingsSection.vue
│   │   ├── CertificatesSettingsSection.vue
│   │   ├── GeneralSettingsSection.vue
│   │   ├── LanguageSettingsSection.vue
│   │   ├── ProxySettingsSection.vue
│   │   ├── SettingsNavigation.vue
│   │   ├── SettingsTab.vue
│   │   └── ShortcutsSettingsSection.vue
│   └── workspaces
│       ├── WebWorkspaceTools.vue
│       ├── WorkspaceCreateModal.vue
│       ├── WorkspaceFolder.vue
│       ├── WorkspaceImportRenameModal.vue
│       ├── WorkspaceItem.vue
│       ├── WorkspaceModals.vue
│       └── WorkspacesPanel.vue
├── composables
│   ├── app
│   │   ├── header
│   │   │   ├── useHeaderController.ts
│   │   │   └── useHeaderWindow.ts
│   │   ├── state
│   │   │   ├── useCollectionTabs.ts
│   │   │   └── useRequestTabNavigation.ts
│   │   ├── status-bar
│   │   │   ├── useFileSessionClose.ts
│   │   │   └── useStatusBarMenus.ts
│   │   ├── tab-bar
│   │   │   ├── useTabContextMenu.ts
│   │   │   ├── useTabDragging.ts
│   │   │   ├── useTabRenaming.ts
│   │   │   ├── useTabs.ts
│   │   │   └── useTabScrolling.ts
│   │   ├── useAppStartup.ts
│   │   ├── useActiveTabWorkspaceSync.ts
│   │   ├── useAppExternalExport.ts
│   │   ├── useAppNativeMenuActions.ts
│   │   ├── useAppState.ts
│   │   ├── useAppTheme.ts
│   │   ├── useNativeMenuSync.ts
│   │   └── useResizablePanels.ts
│   ├── common
│   │   ├── useCodeEditorTheme.ts
│   │   └── useDuplicateNameHandling.ts
│   ├── developer-tools
│   │   ├── terminal
│   │   │   ├── useSessionNavigation.ts
│   │   │   ├── useTerminalResize.ts
│   │   │   └── useTerminalSessions.ts
│   │   ├── useDeveloperTools.ts
│   │   └── useSystemMetrics.ts
│   ├── documentation
│   │   ├── useDocumentationDownloads.ts
│   │   ├── useDocumentationExamples.ts
│   │   └── useDocumentationNavigation.ts
│   ├── environments
│   │   ├── useEnvironmentActions.ts
│   │   ├── useEnvironmentHighlighting.ts
│   │   └── useEnvironments.ts
│   ├── files
│   │   ├── requests
│   │   │   ├── useRequestFileExport.ts
│   │   │   └── useRequestFileImport.ts
│   │   ├── sessions
│   │   │   ├── useFileSessionAutoSavePrompt.ts
│   │   │   ├── useFileSessionRegistration.ts
│   │   │   ├── useFileSessionRegistry.ts
│   │   │   └── usePersistedFileSessions.ts
│   │   ├── useFileOperations.ts
│   │   ├── useFileSessionRecovery.ts
│   │   └── useFileSessions.ts
│   ├── flows
│   │   ├── editor
│   │   │   ├── useFlowFiles.ts
│   │   │   └── useFlowSteps.ts
│   │   ├── runner
│   │   │   ├── useFlowRequests.ts
│   │   │   └── useFlowStepRunner.ts
│   │   ├── useActiveFlowCode.ts
│   │   ├── useFlowActions.ts
│   │   ├── useFlowFileHandler.ts
│   │   └── useFlowRunner.ts
│   ├── git
│   │   ├── files
│   │   │   ├── useGitFileActions.ts
│   │   │   ├── useGitFiles.ts
│   │   │   └── useGitFileTree.ts
│   │   ├── history
│   │   │   ├── useGitHistory.ts
│   │   │   └── useGitHistoryFiles.ts
│   │   ├── panel
│   │   │   ├── useGitActionDialog.ts
│   │   │   ├── useGitActionOptions.ts
│   │   │   ├── useGitActions.ts
│   │   │   ├── useGitBranchActions.ts
│   │   │   ├── useGitChanges.ts
│   │   │   ├── useGitCommands.ts
│   │   │   ├── useGitRemoteActions.ts
│   │   │   ├── useGitRepository.ts
│   │   │   ├── useGitRepositoryState.ts
│   │   │   └── useGitStashTagActions.ts
│   │   ├── workspace
│   │   │   ├── useGitEditorTabs.ts
│   │   │   ├── useGitHistoryTabs.ts
│   │   │   ├── useGitWorkspaceClone.ts
│   │   │   └── useGitWorkspaceStatus.ts
│   │   └── useGitWorkspaceIntegration.ts
│   ├── history
│   │   └── useHistory.ts
│   ├── requests
│   │   ├── protocols
│   │   │   └── useSocketIoConnection.ts
│   │   ├── request
│   │   │   ├── useRequestBodyEditor.ts
│   │   │   ├── useRequestHeaders.ts
│   │   │   ├── useRequestPanel.ts
│   │   │   └── useRequestTabs.ts
│   │   ├── response
│   │   │   ├── useResponsePanel.ts
│   │   │   └── useResponseSearch.ts
│   │   ├── useCookieJar.ts
│   │   ├── useHttpSender.ts
│   │   ├── usePastedRequest.ts
│   │   └── useTestRunner.ts
│   ├── settings
│   │   ├── useSettingsNavigation.ts
│   │   └── useSettingsShortcuts.ts
│   └── workspaces
│       ├── useWorkspaceActions.ts
│       ├── useWorkspaceFileHandler.ts
│       ├── useWorkspaceFileSession.ts
│       ├── useWorkspaceFolderExpansion.ts
│       ├── useWorkspaceNavigation.ts
│       ├── useWorkspacePersistence.ts
│       ├── useWorkspaceProjectSync.ts
│       ├── useWorkspaceTreeOrdering.ts
│       └── useWorkspaces.ts
├── docs
│   ├── content
│   │   ├── appearance.ts
│   │   ├── auth.ts
│   │   ├── code-snippets.ts
│   │   ├── downloadables.ts
│   │   ├── environments.ts
│   │   ├── file-explorer.ts
│   │   ├── files.ts
│   │   ├── flows.ts
│   │   ├── git.ts
│   │   ├── headers-cookies.ts
│   │   ├── history.ts
│   │   ├── index.ts
│   │   ├── overview.ts
│   │   ├── preferences.ts
│   │   ├── release-notes.ts
│   │   ├── requests.ts
│   │   ├── responses.ts
│   │   ├── scripts.ts
│   │   ├── security.ts
│   │   ├── translations-extra-locales.ts
│   │   ├── translations-extra.ts
│   │   ├── translations.ts
│   │   ├── troubleshooting.ts
│   │   ├── types.ts
│   │   └── workspaces.ts
│   └── downloads.ts
├── i18n
│   ├── locales
│   │   ├── en.ts
│   │   ├── es.ts
│   │   ├── fr.ts
│   │   ├── ja.ts
│   │   ├── pt-BR.ts
│   │   └── zh-CN.ts
│   ├── index.ts
│   └── webWorkspace.ts
├── styles
│   ├── app
│   │   ├── app-header.css
│   │   ├── app-shell.css
│   │   ├── app-status-bar.css
│   │   ├── empty-state-view.css
│   │   ├── left-sidebar.css
│   │   ├── loading-screen.css
│   │   ├── right-sidebar.css
│   │   ├── tab-bar.css
│   │   └── window-resize-handles.css
│   ├── common
│   │   ├── duplicate-names-modal.css
│   │   ├── environment-variables.css
│   │   └── url-input.css
│   ├── developer-tools
│   │   └── terminal-panel.css
│   ├── documentation
│   │   ├── documentation-view.css
│   │   └── documentation.css
│   ├── environments
│   │   ├── environment-header.css
│   │   ├── environment-modals.css
│   │   ├── environment-variables-tab.css
│   │   ├── environment-variables.css
│   │   └── environments-panel.css
│   ├── files
│   │   ├── export-sidebar.css
│   │   └── file-session-recovery-modal.css
│   ├── flows
│   │   ├── flow-editor.css
│   │   └── flows-panel.css
│   ├── git
│   │   ├── git-clone-modal.css
│   │   ├── git-diff-tab.css
│   │   ├── git-file-editor-tab.css
│   │   ├── git-files-panel.css
│   │   ├── git-history-tab.css
│   │   └── git-panel.css
│   ├── history
│   │   └── history-panel.css
│   ├── requests
│   │   ├── protocols
│   │   │   ├── event-stream-panel.css
│   │   │   ├── graphql-panel.css
│   │   │   ├── grpc-panel.css
│   │   │   ├── mqtt-panel.css
│   │   │   ├── protocol-panel.css
│   │   │   └── socket-io-panel.css
│   │   ├── auth-panel.css
│   │   ├── cookie-manager-modal.css
│   │   ├── create-request-modal.css
│   │   ├── http-method-select.css
│   │   ├── param-table.css
│   │   ├── paste-request-modal.css
│   │   ├── request-bar.css
│   │   ├── request-panel.css
│   │   ├── response-panel.css
│   │   ├── response-preview-highlight.css
│   │   └── response-preview-text.css
│   ├── settings
│   │   ├── certificates-settings-section.css
│   │   ├── general-settings-section.css
│   │   ├── proxy-settings-section.css
│   │   └── settings-tab.css
│   └── workspaces
│       ├── workspace-create-modal.css
│       ├── workspace-import-rename-modal.css
│       ├── workspace-modals.css
│       ├── workspaces-folder.css
│       ├── workspaces-items.css
│       ├── workspaces-modals.css
│       └── workspaces-panel.css
├── types
│   ├── app
│   │   ├── header.ts
│   │   ├── sidebar.ts
│   │   ├── statusBar.ts
│   │   ├── tab.ts
│   │   └── tabBar.ts
│   ├── common
│   │   └── duplicateName.ts
│   ├── developer-tools
│   │   ├── developerTools.ts
│   │   └── terminal.ts
│   ├── documentation
│   │   └── view.ts
│   ├── environments
│   │   └── environment.ts
│   ├── files
│   │   └── session.ts
│   ├── flows
│   │   ├── flow.ts
│   │   └── transport.ts
│   ├── git
│   │   ├── files.ts
│   │   ├── history.ts
│   │   ├── panel.ts
│   │   └── workspaceIntegration.ts
│   ├── history
│   │   └── history.ts
│   ├── requests
│   │   ├── codeGeneration.ts
│   │   ├── http.ts
│   │   ├── protocol.ts
│   │   ├── request.ts
│   │   ├── requestCode.ts
│   │   ├── response.ts
│   │   └── tests.ts
│   ├── settings
│   │   └── navigation.ts
│   └── workspaces
│       └── workspace.ts
├── utils
│   ├── app
│   │   ├── tab-bar
│   │   │   └── tabPresentation.ts
│   │   └── lazyAppComponents.ts
│   ├── developer-tools
│   │   └── terminal
│   │       ├── logFilters.ts
│   │       └── presets.ts
│   ├── files
│   │   ├── filePicker.ts
│   │   ├── fileSessionMetadata.ts
│   │   ├── fileSystem.ts
│   │   └── requestFilePayload.ts
│   ├── flows
│   │   └── protocols
│   │       ├── eventStream.ts
│   │       ├── mqtt.ts
│   │       ├── response.ts
│   │       ├── socketIo.ts
│   │       └── websocket.ts
│   ├── git
│   │   └── history
│   │       └── gitHistoryDiff.ts
│   ├── requests
│   │   ├── code-generators
│   │   │   ├── context.ts
│   │   │   ├── flow.ts
│   │   │   ├── jvm.ts
│   │   │   ├── native.ts
│   │   │   ├── request.ts
│   │   │   ├── scripting.ts
│   │   │   ├── standard.ts
│   │   │   ├── target.ts
│   │   │   ├── targets.ts
│   │   │   └── web.ts
│   │   ├── code-parser
│   │   │   ├── body.ts
│   │   │   ├── expressions.ts
│   │   │   ├── headers.ts
│   │   │   └── metadata.ts
│   │   ├── codeGenerators.ts
│   │   ├── httpTransport.ts
│   │   ├── requestAuth.ts
│   │   ├── requestCodeParser.ts
│   │   ├── requestSettings.ts
│   │   └── responseFiles.ts
│   ├── settings
│   │   ├── sections.ts
│   │   ├── shortcuts.ts
│   │   └── themes.ts
│   └── workspaces
│       ├── browserWorkspaceBackup.ts
│       ├── collectionColors.ts
│       └── workspaceProject.ts
├── App.vue
├── main.js
└── vite-env.d.ts
```

## Component boundaries and shared contracts

`App.vue` remains the composition root. Status bar rendering and global
overlays live in `AppFooter.vue` and `AppGlobalOverlays.vue`; the developer
tools panel is rendered in the `AppNavigation.vue` `bottom-panel` slot, below
the main content and between the sidebars; menu commands,
active-tab workspace synchronization, external exports, and active-flow
request resolution are handled by domain composables. Workspace tree sorting
and drag/drop ordering live in `useWorkspaceTreeOrdering.ts`, while
`AuthTypeSelector.vue` owns the auth-mode navigation and
`useSocketIoConnection.ts` owns Socket.IO connection state and lifecycle.

Saved requests use `SavedRequestParam`; tabs use the normalized `ParamItem`
contract. Authentication and protocol configuration use `AuthConfig` and
`ProtocolRequestConfig` rather than untyped payloads. Flow history uses the
`FlowRun` and `FlowStepResult` contracts from `src/types/flows/flow.ts`.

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
