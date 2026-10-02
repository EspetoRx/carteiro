import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "code-snippets",
  title: "Code Snippets",
  category: "Ferramentas",
  summary: "Gere exemplos de integração a partir da request ativa.",
  keywords: [
    "code",
    "snippet",
    "cURL",
    "fetch",
    "axios",
    "python",
    "exportar",
    "variáveis",
  ],
  sections: [
    {
      title: "Gerar um snippet",
      steps: [
        "Abra uma request.",
        "Abra o painel Code à direita.",
        "Selecione cURL, JavaScript Fetch, JavaScript Axios ou Python Requests.",
        "Copie o código para seu cliente ou documentação.",
      ],
    },
    {
      title: "Placeholders e valores",
      paragraphs: [
        "O toggle Replace Variables with its values decide se o snippet preserva {{placeholders}} ou usa os valores resolvidos pelo ambiente atual.",
      ],
      callout: {
        kind: "warning",
        title: "Revise segredos antes de compartilhar",
        content:
          "Snippets podem conter tokens, API keys ou dados do ambiente. Verifique o conteúdo antes de colar em tickets, documentação pública ou repositórios.",
      },
    },
    {
      title: "Limitações",
      bullets: [
        "O snippet representa headers, autenticação suportada, URL, método e body da request.",
        "Não exporta o estado do cookie jar como credenciais de navegador.",
        "Revise serialização de bodies especiais e opções específicas do cliente HTTP antes de usar em produção.",
      ],
    },
  ],
};

export default page;
