import type { DocumentationPage } from "./types";

const pages: DocumentationPage[] = [
  {
    id: "scripts-overview",
    title: "Scripts de requests",
    category: "Chamadas HTTP",
    summary:
      "Entenda a aba Script, os momentos de execução e a diferença entre scripts e Tests.",
    keywords: [
      "scripts",
      "script",
      "pre-request",
      "post-response",
      "post-request",
      "tests",
      "asserções",
    ],
    sections: [
      {
        title: "Uma aba, dois momentos",
        paragraphs: [
          "A aba Script do Request Panel reúne dois scripts independentes. Use o seletor para alternar entre Pré-requisição e Pós-resposta; cada opção mantém seu próprio código.",
        ],
        bullets: [
          "Pré-requisição roda antes de montar e enviar a chamada HTTP.",
          "Pós-resposta roda quando o servidor devolve uma resposta HTTP, inclusive para status de erro como 404 ou 500.",
          "Tests continua em uma aba separada e registra testes nomeados usando test() e expect().",
        ],
      },
      {
        title: "Escolha pelo momento e objetivo",
        steps: [
          "Use Pré-requisição para preparar valores ou atualizar variáveis de ambiente antes da chamada.",
          "Use Pós-resposta para inspecionar a resposta, fazer asserts diretos, atualizar variáveis e escrever logs.",
          "Use Tests para agrupar verificações nomeadas e visualizar cada teste como aprovado ou reprovado.",
        ],
      },
      {
        title: "Persistência",
        paragraphs: [
          "Os três códigos são salvos com a request em arquivos .creq, abas e itens da coleção. Os resultados de execução não são persistidos.",
        ],
      },
    ],
  },
  {
    id: "pre-request-scripts",
    title: "Scripts de pré-requisição",
    category: "Chamadas HTTP",
    summary:
      "Prepare uma chamada e atualize variáveis antes do envio usando ct.env.",
    keywords: [
      "pre-request",
      "pré-requisição",
      "ct.env",
      "variáveis",
      "preparação",
    ],
    sections: [
      {
        title: "Executar antes do envio",
        paragraphs: [
          "Abra Request Panel > Script e selecione Pré-requisição. O script roda antes da resolução das variáveis em URL, parâmetros, headers, autenticação e body.",
          "O objeto ct.env oferece get(chave) e set(chave, valor) para acessar o ambiente ativo. Valores definidos ficam disponíveis para a chamada atual e para as próximas requests.",
        ],
        code: [
          {
            language: "JavaScript",
            content:
              'ct.env.set("postId", "1");\nct.env.set("requestSource", "carteiro-docs");',
          },
          {
            language: "Request URL",
            content:
              "https://jsonplaceholder.typicode.com/posts/{{postId}}?source={{requestSource}}",
          },
        ],
      },
      {
        title: "Falhas e escopo",
        bullets: [
          "Se o script lançar uma exceção, a chamada não é enviada e o erro é mostrado no estado da request.",
          "O script é síncrono e não recebe response, pois a resposta ainda não existe.",
          "Use apenas valores confiáveis: scripts executam JavaScript dentro do aplicativo.",
        ],
      },
    ],
  },
  {
    id: "post-response-and-tests",
    title: "Pós-resposta, Tests e logs",
    category: "Chamadas HTTP",
    summary:
      "Valide respostas com scripts pós-resposta ou Tests e consulte console.log no Dev Tools.",
    keywords: [
      "post-response",
      "post-request",
      "tests",
      "response.json",
      "assert",
      "expect",
      "console",
      "dev tools",
      "logs",
    ],
    sections: [
      {
        title: "Script Pós-resposta",
        paragraphs: [
          "Em Request Panel > Script, selecione Pós-resposta. O contexto inclui response, ct.env, assert(), expect() e console. response.json() interpreta o body como JSON.",
        ],
        code: [
          {
            language: "JavaScript",
            content:
              'const post = response.json();\nassert(response.status === 200, "HTTP status is 200");\nassert(post.id === 1, "Post ID is 1");\nct.env.set("lastPostTitle", post.title);\nconsole.log("Post title:", post.title);',
          },
        ],
        bullets: [
          "O script executa após a resposta HTTP, sem depender de o status ser 2xx.",
          "O botão Executar script repete o script contra a resposta atual.",
          "As asserções, o tempo, erros e logs ficam na aba Script Output do Response Panel.",
        ],
      },
      {
        title: "Tests é separado",
        paragraphs: [
          "A aba Tests usa test(nome, callback) para organizar verificações independentes. expect(valor) fornece comparadores; uma falha em um teste é mostrada sem impedir a execução dos demais.",
        ],
        code: [
          {
            language: "JavaScript",
            content:
              'test("returns the requested post", () => {\n  const post = response.json();\n  expect(response.status).toBe(200);\n  expect(post.id).toBe(1);\n  expect(post.title).toBeTruthy();\n});',
          },
        ],
      },
      {
        title: "Consultar e limpar logs",
        steps: [
          "Abra Dev Tools na barra de status.",
          "Selecione Console para ver as mensagens emitidas pelos scripts Pós-resposta.",
          "Use o botão de filtro para buscar por texto da mensagem ou nome da request.",
          "Use Limpar console para apagar o histórico de logs da sessão.",
        ],
        callout: {
          kind: "note",
          title: "Saídas separadas",
          content:
            "Script Output mostra asserts, erros e duração da execução selecionada. Dev Tools > Console agrega as mensagens de log de várias execuções.",
        },
      },
    ],
  },
];

export default pages;
