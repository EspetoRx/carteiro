export interface EnvironmentVariable {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
  show?: boolean;
  secretRef?: string;
}

export interface Environment {
  id: string;
  name: string;
  variables: EnvironmentVariable[];
}
