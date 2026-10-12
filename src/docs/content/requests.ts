import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "requests",
  title: "Requests e parâmetros",
  category: "Chamadas HTTP",
  summary: "Crie, configure, duplique, envie e organize requests de API.",
  keywords: [
    "request",
    "requisição",
    "GET",
    "POST",
    "URL",
    "query",
    "params",
    "body",
    "abas",
    "collection",
  ],
  sections: [
    {
      title: "Criar e enviar",
      steps: [
        "Use Requisições > Nova Requisição ou o botão de request vazio.",
        "Selecione GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD, TRACE, CONNECT ou informe um método personalizado e a URL.",
        "Preencha Params e Headers quando necessário; os checkboxes controlam o envio de cada linha.",
        "Clique em Send. A barra de progresso e o painel Response exibem o resultado.",
      ],
      callout: {
        kind: "note",
        title: "Métodos com body",
        content:
          "POST, PUT, PATCH, DELETE, OPTIONS e métodos personalizados podem enviar body. GET, HEAD, TRACE e CONNECT não enviam body pelo fluxo normal do Carteiro.",
      },
    },
    {
      title: "Query Params",
      paragraphs: [
        "Cada linha habilitada é serializada como parâmetro da URL. Chaves e valores são URL-encoded individualmente. Desabilite uma linha para preservá-la sem enviá-la.",
      ],
      code: [
        {
          language: "URL",
          content: "https://api.example.com/items?limit=20&state=open",
        },
      ],
    },
    {
      title: "Body",
      paragraphs: [
        "O editor Monaco aceita JSON, texto e URL-encoded. A troca do tipo atualiza o Content-Type correspondente nos headers. Variáveis de ambiente podem ser usadas dentro do body.",
      ],
      code: [
        {
          language: "JSON",
          content: '{\n  "name": "{{customerName}}",\n  "active": true\n}',
        },
      ],
    },
    {
      title: "Abas, duplicação e coleção",
      bullets: [
        "Crie várias abas independentes e alterne sem perder a configuração de cada chamada.",
        "Use o menu contextual da aba para duplicar, renomear, mover ou fechar abas.",
        "Salvar na Coleção vincula a request ao workspace ativo para reutilização em flows.",
        "Uma request salva na coleção sincroniza mudanças feitas na aba com seu item de coleção.",
      ],
    },
  ],
};

export default page;
