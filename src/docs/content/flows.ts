import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "flows",
  title: "Flows e automação",
  category: "Automação",
  summary:
    "Encadeie requests da coleção, aplique pausas e repetições e inspecione cada resposta.",
  keywords: [
    "flow",
    "fluxo",
    "steps",
    "etapas",
    "repeat",
    "delay",
    "pre-request",
    "post-response",
    "tests",
    "execução",
    ".cflw",
  ],
  sections: [
    {
      title: "Montar e executar um flow",
      steps: [
        "Abra Flows e crie um flow no workspace ativo.",
        "Adicione steps e associe cada um a uma request da coleção.",
        "Configure delay por step, delay global e repetições quando necessário.",
        "Clique Run flow; use Hold/Resume ou Stop durante a execução.",
        "Leia respostas, status, duração, resultados de Post-response e testes, e arquivos de cada step no painel de resultados.",
      ],
    },
    {
      title: "Scripts por etapa",
      paragraphs: [
        "Cada step pode ter scripts Pre-request, Post-response e Tests. O Pre-request executa antes do envio; Post-response e Tests recebem a resposta daquele step. Os resultados de Post-response incluem assertions, duração, erros e logs.",
      ],
      code: [
        {
          language: "JavaScript",
          content:
            "// Pre-request\nconst runId = Date.now();\nenv.set('runId', runId);\n\n// Post-response\nassert(response.status === 200, 'request succeeded');\nconsole.log('Response status:', response.status);\n\n// Test\ntest('request succeeded', () => {\n  expect(response.status).toBe(200);\n});",
        },
      ],
    },
    {
      title: "Respostas e arquivos",
      paragraphs: [
        "A execução é sequencial e cada resposta fica no resultado do step, inclusive Base64 para respostas binárias. Imagens e PDFs podem aparecer inline; cada step oferece Download response.",
      ],
      callout: {
        kind: "note",
        title: "Cookies compartilhados",
        content:
          "O cookie jar é global ao aplicativo. Um step pode capturar Set-Cookie e o step seguinte enviará cookies compatíveis com seu domínio e path.",
      },
    },
    {
      title: "Importar, exportar e resultados",
      bullets: [
        "Flows podem ser importados/exportados em .cflow; .cflw continua aceito para compatibilidade.",
        "A exportação pode preservar placeholders de ambiente ou substituí-los por valores atuais.",
        "Salve os resultados de execução separadamente em JSON.",
        "Se um flow .cflw foi aberto com autosave, as alterações do editor atualizam o arquivo original.",
      ],
    },
    {
      title: "Arquivos de teste do flow runner",
      paragraphs: [
        "No tópico Downloadables do menu Carteiro, abra flow-runner-protocol-tests.cwsk e os flows .cflow associados. O workspace demonstra métodos HTTP personalizados e protocolos realtime/RPC sem duplicar URLs: as requests usam o ambiente Flow Runner public services.",
      ],
    },
  ],
};

export default page;
