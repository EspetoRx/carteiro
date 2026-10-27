export interface EnvironmentVariable {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
  show?: boolean;
}

export interface Environment {
  id: string;
  name: string;
  variables: EnvironmentVariable[];
}
