import { shallowRef, watch, nextTick, type Ref } from "vue";
import { useEnvironmentHighlighting } from "../../environments/useEnvironmentHighlighting";

interface MonacoPosition {
  lineNumber: number;
  column: number;
}

interface MonacoRange {
  startLineNumber: number;
  startColumn: number;
  endLineNumber: number;
  endColumn: number;
}

interface MonacoCompletionItem {
  label: string;
  kind: number;
  documentation: string;
  insertText: string;
  range: MonacoRange;
}

interface MonacoCompletionModel {
  getValueInRange(range: MonacoRange): string;
  getWordUntilPosition(position: MonacoPosition): {
    startColumn: number;
    endColumn: number;
  };
}

interface MonacoApi {
  languages: {
    json?: {
      jsonDefaults?: {
        setDiagnosticsOptions(options: {
          validate: boolean;
          allowComments: boolean;
        }): void;
      };
    };
    CompletionItemKind: { Variable: number };
    registerCompletionItemProvider(
      language: string,
      provider: {
        triggerCharacters: string[];
        provideCompletionItems(
          model: MonacoCompletionModel,
          position: MonacoPosition,
        ): { suggestions: MonacoCompletionItem[] };
      },
    ): void;
  };
}

export function useRequestBodyEditor(
  activeTab: Ref<string>,
  currentEnvVariables: Ref<Record<string, string>>,
) {
  const { highlightEditor } = useEnvironmentHighlighting(() => currentEnvVariables.value);
  type MonacoEditor = Parameters<typeof highlightEditor>[0] & {
    layout(): void;
  };
  const editorRef = shallowRef<MonacoEditor | null>(null);
  let isCompletionRegistered = false;
  // Recalcula o layout ao revelar o editor mantido por v-show.
  watch(activeTab, (newTab) => {
    if (newTab === "body") {
      nextTick(() => {
        if (editorRef.value) {
          editorRef.value.layout();
        }
      });
    }
  });

  // Autocomplete e Realce no Monaco Editor
  const handleEditorMount = (editor: MonacoEditor, monaco: MonacoApi) => {
    editorRef.value = editor;
    highlightEditor(editor);

    // Desativa a validação estrita de sintaxe JSON para aceitar {{variaveis}} sem aspas
    if (monaco.languages.json && monaco.languages.json.jsonDefaults) {
      monaco.languages.json.jsonDefaults.setDiagnosticsOptions({
        validate: false,
        allowComments: true,
      });
    }

    // Evita registrar múltiplos providers no Monaco em remontagens
    if (!isCompletionRegistered) {
      const registerCompletions = (language: string) => {
        monaco.languages.registerCompletionItemProvider(language, {
          triggerCharacters: ["{"],
          provideCompletionItems: (
            model: MonacoCompletionModel,
            position: MonacoPosition,
          ) => {
            const textUntilPosition = model.getValueInRange({
              startLineNumber: position.lineNumber,
              startColumn: 1,
              endLineNumber: position.lineNumber,
              endColumn: position.column,
            });

            if (!textUntilPosition.endsWith("{{")) {
              return { suggestions: [] };
            }

            const word = model.getWordUntilPosition(position);
            const range = {
              startLineNumber: position.lineNumber,
              startColumn: word.startColumn,
              endLineNumber: position.lineNumber,
              endColumn: word.endColumn,
            };

            const vars = currentEnvVariables.value;
            const suggestions = Object.entries(vars).map(([key, value]) => ({
              label: `{{${key}}}`,
              kind: monaco.languages.CompletionItemKind.Variable,
              documentation: `Valor atual: ${value}`,
              insertText: `${key}}}`,
              range,
            }));

            return { suggestions };
          },
        });
      };

      registerCompletions("json");
      registerCompletions("plaintext");
      isCompletionRegistered = true;
    }
  };

  return { handleEditorMount };
}
