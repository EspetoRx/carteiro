import { computed, onUnmounted, watch } from "vue";
import { useEnvironments } from "./useEnvironments";
import "../../styles/common/environment-variables.css";

export type HighlightVariables =
  | Record<string, string>
  | string[]
  | Array<{ key: string; value?: string; enabled?: boolean }>;

interface Disposable {
  dispose(): void;
}

interface HighlightEditor {
  getModel(): {
    getValue(): string;
    getPositionAt(offset: number): { lineNumber: number; column: number };
  } | null;
  createDecorationsCollection(): {
    set(decorations: Array<{
      range: { startLineNumber: number; startColumn: number; endLineNumber: number; endColumn: number };
      options: { inlineClassName: string; hoverMessage: { value: string } };
    }>): void;
    clear(): void;
  };
  onDidChangeModelContent(listener: () => void): Disposable;
  onDidChangeModel(listener: () => void): Disposable;
  onDidDispose(listener: () => void): Disposable;
}

export function useEnvironmentHighlighting(
  source: () => HighlightVariables | undefined = () => undefined,
) {
  const { activeEnvironment } = useEnvironments();
  const variables = computed(() => {
    const supplied = source();
    const values = new Map<string, string>();
    const entries = supplied === undefined ? activeEnvironment.value?.variables || [] : supplied;
    if (Array.isArray(entries)) {
      for (const item of entries) {
        if (typeof item === "string") values.set(item.trim(), item);
        else if (item.enabled !== false) values.set(item.key.trim(), item.value ?? "");
      }
    } else {
      for (const [key, value] of Object.entries(entries)) values.set(key.trim(), value);
    }
    return values;
  });

  function isVariableValid(name: string) {
    const key = name.replace(/\+|%20/gi, " ").trim();
    const value = variables.value.get(key);
    return Boolean(key && typeof value === "string" && value.trim());
  }

  const editors = new Map<HighlightEditor, { update: () => void; dispose: () => void }>();
  function highlightEditor(editor: HighlightEditor) {
    editors.get(editor)?.dispose();
    const collection = editor.createDecorationsCollection();
    const update = () => {
      const model = editor.getModel();
      const decorations = [];
      if (model) {
        for (const match of model.getValue().matchAll(/\{\{([^{}]*?)\}\}/g)) {
          const start = model.getPositionAt(match.index);
          const end = model.getPositionAt(match.index + match[0].length);
          const key = match[1].replace(/\+|%20/gi, " ").trim();
          const valid = isVariableValid(match[1]);
          decorations.push({
            range: {
              startLineNumber: start.lineNumber,
              startColumn: start.column,
              endLineNumber: end.lineNumber,
              endColumn: end.column,
            },
            options: {
              inlineClassName: valid ? "env-var-valid" : "env-var-invalid",
              hoverMessage: {
                value: valid
                  ? `**Variável de Ambiente:** \`${key}\`\n\n**Valor:** \`${variables.value.get(key)}\``
                  : `**Variável ausente, desabilitada ou vazia:** \`${key}\``,
              },
            },
          });
        }
      }
      collection.set(decorations);
    };
    const listeners = [
      editor.onDidChangeModelContent(update),
      editor.onDidChangeModel(update),
    ];
    const dispose = () => {
      listeners.forEach((listener) => listener.dispose());
      collection.clear();
      editors.delete(editor);
    };
    listeners.push(editor.onDidDispose(dispose));
    editors.set(editor, { update, dispose });
    update();
  }

  watch(variables, () => editors.forEach(({ update }) => update()));
  onUnmounted(() => [...editors.values()].forEach(({ dispose }) => dispose()));

  return { isVariableValid, highlightEditor };
}
