<!-- src/components/RequestPanel.vue -->
<script setup lang="ts">
import AuthPanel from "./AuthPanel.vue";
import {
  ref,
  watch,
  shallowRef,
  nextTick,
  computed,
  onMounted,
  onUnmounted,
} from "vue";
import type {
  HttpMethod,
  ParamItem,
  BodyType,
  AuthConfig,
} from "../../types/http";
import ParamTable from "./ParamTable.vue";
import { VueMonacoEditor } from "@guolao/vue-monaco-editor";
import { useEnvironments } from "../../composables/useEnvironments";
import { useCookieJar } from "../../composables/useCookieJar";
import { useI18n } from "../../i18n";
import type { TestRunResult } from "../../types/tests";

const props = defineProps<{
  method: HttpMethod;
  testResult: TestRunResult | null;
  /** Dicionário opcional de variáveis de ambiente passadas via prop */
  envVariables?: Record<string, string>;
}>();

const emit = defineEmits<{
  (event: "cookie-manager"): void;
}>();
const { t } = useI18n();
const { cookies } = useCookieJar();

const { activeEnvironment } = useEnvironments();

// Mapeia reativamente as variáveis ativas e habilitadas do ambiente selecionado
const currentEnvVariables = computed<Record<string, string>>(() => {
  const map: Record<string, string> = {};
  if (activeEnvironment.value?.variables) {
    for (const v of activeEnvironment.value.variables) {
      if (v.enabled && v.key && v.key.trim()) {
        map[v.key.trim()] = v.value ?? "";
      }
    }
  }
  if (props.envVariables) {
    Object.assign(map, props.envVariables);
  }
  return map;
});

const activeTab = ref<
  "params" | "headers" | "body" | "auth" | "pre-request" | "tests"
>("params");
const bodyType = ref<BodyType>("json");
const editorTheme = ref("vs-dark");
const isTestHelpOpen = ref(false);
const isPreScriptHelpOpen = ref(false);
let themeObserver: MutationObserver | undefined;

function updateEditorTheme() {
  editorTheme.value =
    document.documentElement.dataset.theme === "light" ? "vs" : "vs-dark";
}

onMounted(() => {
  updateEditorTheme();
  themeObserver = new MutationObserver(updateEditorTheme);
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
});

onUnmounted(() => {
  themeObserver?.disconnect();
});

// Referências para a instância do Monaco Editor
const editorRef = shallowRef<any>(null);
const monacoRef = shallowRef<any>(null);
const decorationsCollection = shallowRef<any>(null);
let isCompletionRegistered = false;

// Sincroniza os headers com o App.vue
const headerParams = defineModel<ParamItem[]>("headerParams", {
  default: () => [],
});

// Mantém o estado da autenticação
const auth = defineModel<AuthConfig>("auth", {
  required: false,
  default: () => ({
    type: "none",
    bearerToken: "",
    basicUsername: "",
    basicPassword: "",
    apiKeyKey: "",
    apiKeyValue: "",
    apiKeyAddTo: "header",
    oauth2Token: "",
  }),
});

const reqBody = defineModel<string>("body", { default: "" });
const queryParams = defineModel<ParamItem[]>("queryParams", {
  default: () => [],
});
const preRequestScript = defineModel<string>("preRequestScript", {
  default: "",
});
const testScript = defineModel<string>("testScript", { default: "" });

// Atualiza o Content-Type nos headers automaticamente ao mudar o tipo de body
watch(bodyType, (newType) => {
  const contentTypeMap: Record<BodyType, string> = {
    json: "application/json",
    text: "text/plain",
    urlencoded: "application/x-www-form-urlencoded",
  };

  const targetValue = contentTypeMap[newType];
  const list = [...headerParams.value];
  const existingHeader = list.find(
    (h) => h.key.toLowerCase() === "content-type",
  );

  if (existingHeader) {
    existingHeader.value = targetValue;
    existingHeader.enabled = true;
  } else {
    list.push({
      id: Date.now().toString(),
      key: "Content-Type",
      value: targetValue,
      enabled: true,
      show: true,
      isApiKey: false,
    });
  }
  headerParams.value = list;
});

// Se o método mudar para um que não suporta body, força a troca para 'params'
watch(
  () => props.method,
  (newMethod) => {
    if (
      !["POST", "PUT", "PATCH"].includes(newMethod) &&
      activeTab.value === "body"
    ) {
      activeTab.value = "params";
    }
  },
);

// Observa mudanças na autenticação e atualiza headers e query params
watch(
  auth,
  (newAuth) => {
    if (!newAuth) return;

    const hList = headerParams.value.filter((h) => {
      const keyLower = h.key.toLowerCase();
      if (keyLower === "authorization") return false;
      if (newAuth.apiKeyKey && keyLower === newAuth.apiKeyKey.toLowerCase()) {
        return false;
      }
      if (h.isApiKey) return false;
      return true;
    });

    const qList = queryParams.value.filter((q) => {
      if (
        newAuth.apiKeyKey &&
        q.key.toLowerCase() === newAuth.apiKeyKey.toLowerCase()
      ) {
        return false;
      }
      if (q.isApiKey) return false;
      return true;
    });

    if (newAuth.type === "bearer" && newAuth.bearerToken?.trim()) {
      hList.push({
        id: Date.now().toString(),
        key: "Authorization",
        value: `Bearer ${newAuth.bearerToken.trim()}`,
        enabled: true,
        show: true,
        isApiKey: false,
      });
    } else if (newAuth.type === "jwtBearer" && newAuth.jwtToken?.trim()) {
      hList.push({
        id: Date.now().toString(),
        key: "Authorization",
        value: `Bearer ${newAuth.jwtToken.trim()}`,
        enabled: true,
        show: true,
        isApiKey: false,
      });
    } else if (newAuth.type === "basic" && newAuth.basicUsername) {
      const encoded = btoa(
        `${newAuth.basicUsername}:${newAuth.basicPassword || ""}`,
      );
      hList.push({
        id: Date.now().toString(),
        key: "Authorization",
        value: `Basic ${encoded}`,
        enabled: true,
        show: true,
        isApiKey: false,
      });
    } else if (newAuth.type === "apiKey" && newAuth.apiKeyKey?.trim()) {
      const key = newAuth.apiKeyKey.trim();
      const val = newAuth.apiKeyValue || "";

      if (newAuth.apiKeyAddTo === "header") {
        hList.push({
          id: Date.now().toString(),
          key,
          value: val,
          enabled: true,
          show: true,
          isApiKey: true,
        });
      } else if (newAuth.apiKeyAddTo === "query") {
        qList.push({
          id: Date.now().toString(),
          key,
          value: val,
          enabled: true,
          show: true,
          isApiKey: true,
        });
      }
    } else if (newAuth.type === "oauth2" && newAuth.oauth2Token?.trim()) {
      hList.push({
        id: Date.now().toString(),
        key: "Authorization",
        value: `Bearer ${newAuth.oauth2Token.trim()}`,
        enabled: true,
        show: true,
        isApiKey: false,
      });
    }

    headerParams.value = hList;
    queryParams.value = qList;
  },
  { deep: true, immediate: true },
);

// Realça as variáveis de ambiente {{variavel}} no texto do editor
const updateDecorations = () => {
  if (!editorRef.value || !monacoRef.value) return;

  const model = editorRef.value.getModel();
  if (!model) return;

  const text = model.getValue();
  const regex = /\{\{\s*(.*?)\s*\}\}/g;
  const newDecorations: any[] = [];
  let match: RegExpExecArray | null;

  const envVarsMap = currentEnvVariables.value;

  while ((match = regex.exec(text)) !== null) {
    const startPos = model.getPositionAt(match.index);
    const endPos = model.getPositionAt(match.index + match[0].length);
    const varName = match[1].trim();

    const exists = Boolean(
      envVarsMap && Object.prototype.hasOwnProperty.call(envVarsMap, varName),
    );

    const envVal = exists ? envVarsMap[varName] : "";

    newDecorations.push({
      range: new monacoRef.value.Range(
        startPos.lineNumber,
        startPos.column,
        endPos.lineNumber,
        endPos.column,
      ),
      options: {
        inlineClassName: exists ? "env-var-valid" : "env-var-invalid",
        hoverMessage: {
          value: exists
            ? `**Variável de Ambiente:** \`${varName}\`\n\n**Valor:** \`${envVal}\``
            : `**Variável não encontrada:** \`${varName}\``,
        },
      },
    });
  }

  // Atualiza ou cria coleção de decorações
  if (
    decorationsCollection.value &&
    typeof decorationsCollection.value.set === "function"
  ) {
    decorationsCollection.value.set(newDecorations);
  } else if (
    typeof editorRef.value.createDecorationsCollection === "function"
  ) {
    decorationsCollection.value =
      editorRef.value.createDecorationsCollection(newDecorations);
  }
};

// Observa mudanças nas variáveis do ambiente ativo e atualiza o destaque
watch(
  currentEnvVariables,
  () => {
    nextTick(() => updateDecorations());
  },
  { deep: true, immediate: true },
);

// Observa mudanças externas no reqBody e atualiza o destaque
watch(reqBody, () => {
  nextTick(() => updateDecorations());
});

// Observa troca de abas para recalcular layout e realce ao voltar para 'body'
watch(activeTab, (newTab) => {
  if (newTab === "body") {
    nextTick(() => {
      if (editorRef.value) {
        editorRef.value.layout();
        updateDecorations();
      }
    });
  }
});

// Autocomplete e Realce no Monaco Editor
const handleEditorMount = (editor: any, monaco: any) => {
  editorRef.value = editor;
  monacoRef.value = monaco;
  decorationsCollection.value = null;

  // Desativa a validação estrita de sintaxe JSON para aceitar {{variaveis}} sem aspas
  if (monaco.languages.json && monaco.languages.json.jsonDefaults) {
    monaco.languages.json.jsonDefaults.setDiagnosticsOptions({
      validate: false,
      allowComments: true,
    });
  }

  // Atualiza as decorações quando o conteúdo muda no editor
  editor.onDidChangeModelContent(() => {
    updateDecorations();
  });

  // Aplica o realce inicial
  updateDecorations();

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
</script>

<template>
  <div class="request-panel">
    <div class="tabs">
      <button
        :class="{ active: activeTab === 'params' }"
        @click="activeTab = 'params'"
      >
        Params
        <span v-if="queryParams.filter((p) => p.enabled).length" class="badge">
          {{ queryParams.filter((p) => p.enabled).length }}
        </span>
      </button>

      <button
        :class="{ active: activeTab === 'headers' }"
        @click="activeTab = 'headers'"
      >
        Headers
        <span v-if="headerParams.filter((h) => h.enabled).length" class="badge">
          {{ headerParams.filter((h) => h.enabled).length }}
        </span>
      </button>

      <button
        v-if="['POST', 'PUT', 'PATCH'].includes(method)"
        :class="{ active: activeTab === 'body' }"
        @click="activeTab = 'body'"
      >
        Body
      </button>

      <button
        :class="{ active: activeTab === 'auth' }"
        @click="activeTab = 'auth'"
      >
        Auth
        <span
          v-if="auth && auth.type && auth.type !== 'none'"
          class="auth-indicator"
          title="Active Authentication"
        ></span>
      </button>

      <button
        :class="{ active: activeTab === 'pre-request' }"
        @click="activeTab = 'pre-request'"
      >
        Pre-request
      </button>

      <button
        :class="{
          active: activeTab === 'tests',
          'tests-passed':
            testResult?.assertions.length &&
            testResult.assertions.every((item) => item.passed),
          'tests-failed':
            testResult &&
            (!testResult.assertions.every((item) => item.passed) ||
              testResult.error),
        }"
        @click="activeTab = 'tests'"
      >
        Tests
        <span
          v-if="testScript.trim()"
          class="badge"
          :class="{
            'test-badge-success':
              testResult?.assertions.length &&
              testResult.assertions.every((item) => item.passed),
            'test-badge-error':
              testResult &&
              (!testResult.assertions.every((item) => item.passed) ||
                testResult.error),
          }"
        >
          {{
            testResult
              ? `${testResult.assertions.filter((item) => item.passed).length}/${testResult.assertions.length}`
              : ""
          }}
        </span>
      </button>

      <button
        class="cookie-manager-shortcut"
        type="button"
        :title="t('cookies.open')"
        :aria-label="t('cookies.open')"
        @click="emit('cookie-manager')"
      >
        <span aria-hidden="true">🍪</span>
        <span v-if="cookies.length" class="cookie-manager-shortcut__count">
          {{ cookies.length }}
        </span>
      </button>
    </div>

    <div class="tab-content">
      <ParamTable
        v-if="activeTab === 'params'"
        v-model="queryParams"
        :variables="currentEnvVariables"
      />
      <ParamTable
        v-if="activeTab === 'headers'"
        v-model="headerParams"
        :variables="currentEnvVariables"
      />

      <AuthPanel v-if="activeTab === 'auth'" v-model="auth" />

      <div v-if="activeTab === 'pre-request'" class="tests-container">
        <div class="tests-toolbar">
          <span>Pre-request script</span>
          <button
            class="test-help-button"
            title="Pre-request script reference"
            aria-label="Open pre-request script reference"
            @click="isPreScriptHelpOpen = true"
          >
            ?
          </button>
        </div>
        <div class="test-editor-wrapper">
          <VueMonacoEditor
            v-model:value="preRequestScript"
            language="javascript"
            :theme="editorTheme"
            :options="{
              automaticLayout: true,
              minimap: { enabled: false },
              fontSize: 13,
              lineNumbers: 'on',
              scrollBeyondLastLine: false,
              tabSize: 2,
              insertSpaces: true,
              wordWrap: 'on',
              bracketPairColorization: { enabled: true },
              suggest: { showWords: true },
            }"
          />
        </div>
      </div>

      <div v-if="activeTab === 'tests'" class="tests-container">
        <div class="tests-toolbar">
          <span>Test script</span>
          <button
            class="test-help-button"
            title="Test script reference"
            aria-label="Open test script reference"
            @click="isTestHelpOpen = true"
          >
            ?
          </button>
        </div>
        <div class="test-editor-wrapper">
          <VueMonacoEditor
            v-model:value="testScript"
            language="javascript"
            :theme="editorTheme"
            :options="{
              automaticLayout: true,
              minimap: { enabled: false },
              fontSize: 13,
              lineNumbers: 'on',
              scrollBeyondLastLine: false,
              tabSize: 2,
              insertSpaces: true,
              wordWrap: 'on',
              bracketPairColorization: { enabled: true },
              suggest: { showWords: true },
            }"
          />
        </div>
      </div>

      <!-- Uso de v-show para não destruir o Monaco Editor ao trocar de abas -->
      <div
        v-show="
          activeTab === 'body' && ['POST', 'PUT', 'PATCH'].includes(method)
        "
        class="body-container"
      >
        <div class="body-types">
          <label>
            <input type="radio" value="json" v-model="bodyType" /> JSON
          </label>
          <label>
            <input type="radio" value="text" v-model="bodyType" /> Text
          </label>
          <label>
            <input type="radio" value="urlencoded" v-model="bodyType" />
            URL-Encoded
          </label>
        </div>

        <div class="editor-wrapper">
          <VueMonacoEditor
            v-model:value="reqBody"
            :language="bodyType === 'json' ? 'json' : 'plaintext'"
            :theme="editorTheme"
            @mount="handleEditorMount"
            :options="{
              automaticLayout: true,
              minimap: { enabled: false },
              fontSize: 13,
              scrollBeyondLastLine: false,
              lineNumbers: 'on',
              tabSize: 2,
              formatOnPaste: true,
              formatOnType: true,
            }"
          />
        </div>
      </div>
    </div>

    <div
      v-if="isTestHelpOpen"
      class="test-help-overlay"
      @click.self="isTestHelpOpen = false"
    >
      <section class="test-help-dialog" role="dialog" aria-modal="true">
        <div class="test-help-header">
          <h2>Tests Script Reference</h2>
          <button
            class="test-help-close"
            title="Close reference"
            aria-label="Close test script reference"
            @click="isTestHelpOpen = false"
          >
            x
          </button>
        </div>
        <div class="test-help-content">
          <h3>Registering tests</h3>
          <pre>
test("describes the assertion", () =&gt; {
  expect(response.status).toBe(200);
});</pre
          >
          <h3>Response</h3>
          <pre>
response.status
response.status_text
response.elapsed_ms
response.headers["content-type"]
response.body
response.json()</pre
          >
          <h3>Environment</h3>
          <pre>
ct.env.get("baseUrl")
ct.env.set("accessToken", response.json().token)</pre
          >
          <h3>Assertions</h3>
          <pre>
expect(value).toBe(expected)
expect(value).toBeCloseTo(expected, precision)
expect(value).toBeDefined()
expect(value).toBeFalsy()
expect(value).toBeGreaterThan(number)
expect(value).toBeGreaterThanOrEqual(number)
expect(value).toBeInstanceOf(Constructor)
expect(value).toBeLessThan(number)
expect(value).toBeLessThanOrEqual(number)
expect(value).toBeNaN()
expect(value).toBeNull()
expect(value).toBeTruthy()
expect(value).toBeUndefined()
expect(value).toExist()
expect(value).toEqual(expected)
expect(value).toContain(expected)</pre
          >
          <h3>JSON response example</h3>
          <pre>
test("Returns the created user", () =&gt; {
  const body = response.json();
  expect(body.id).toBeTruthy();
  expect(body.role).toBe("admin");
});</pre
          >
        </div>
      </section>
    </div>

    <div
      v-if="isPreScriptHelpOpen"
      class="test-help-overlay"
      @click.self="isPreScriptHelpOpen = false"
    >
      <section class="test-help-dialog" role="dialog" aria-modal="true">
        <div class="test-help-header">
          <h2>Pre-request Script Reference</h2>
          <button
            class="test-help-close"
            title="Close reference"
            aria-label="Close pre-request script reference"
            @click="isPreScriptHelpOpen = false"
          >
            x
          </button>
        </div>
        <div class="test-help-content">
          <h3>Environment</h3>
          <pre>
ct.env.get("baseUrl")
ct.env.set("accessToken", response.json().token)</pre
          >
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
@import "./../../styles/components/request-panel.css";

.tabs .cookie-manager-shortcut {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  width: 36px;
  min-width: 36px;
  margin-left: auto;
  padding: 4px !important;
  border: 1px solid var(--border-color) !important;
  border-radius: 4px;
  color: var(--text-muted);
}

.tabs .cookie-manager-shortcut:hover {
  border-color: #0e639c !important;
  color: var(--text-main);
}

.cookie-manager-shortcut__count {
  font-size: 10px;
}
</style>
