import { shallowRef, watch, nextTick, type Ref } from "vue";
import { useEnvironmentHighlighting } from "../../environments/useEnvironmentHighlighting";

export function useRequestBodyEditor(
  activeTab: Ref<string>,
  currentEnvVariables: Ref<Record<string, string>>,
) {
  const editorRef = shallowRef<{ layout(): void } | null>(null);
  const { highlightEditor } = useEnvironmentHighlighting(() => currentEnvVariables.value);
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
  const handleEditorMount = (editor: any, monaco: any) => {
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
          provideCompletionItems: (model: any, position: any) => {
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
