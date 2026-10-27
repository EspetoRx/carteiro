export interface DuplicateNameEntry {
  key: string;
  id: string;
  kind: "workspace" | "environment";
  name: string;
}
