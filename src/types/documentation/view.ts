export interface DocumentationViewProps {
  initialPageId?: string;
}

export interface DocumentationFilePayload {
  fileName: string;
  contents: string;
  dependencyWorkspaceContents?: string;
}

export interface DocumentationViewEmits {
  (event: "update:page-id", pageId: string): void;
  (event: "open-documentation-file", payload: DocumentationFilePayload): void;
}
