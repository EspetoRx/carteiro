import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "history",
  title: "Histórico de requests",
  category: "Automação",
  summary:
    "Reabra e compare chamadas anteriores e limpe registros que não são mais úteis.",
  keywords: ["history", "histórico", "reabrir", "status", "duração", "limpar"],
  sections: [
    {
      title: "O que é registrado",
      paragraphs: [
        "Depois de cada envio, o histórico registra método, URL, título, data/hora, status e duração quando disponíveis, além de body, parâmetros, headers e autenticação necessários para reabrir a chamada.",
      ],
    },
    {
      title: "Reabrir e organizar",
      bullets: [
        "Selecione um item no painel Histórico para reabrir sua request.",
        "Use ações por item para remover uma entrada.",
        "Limpe o histórico inteiro pelo menu Histórico quando necessário.",
        "A lista também pode alimentar o menu de histórico dinâmico do aplicativo.",
      ],
      callout: {
        kind: "warning",
        title: "Dados sensíveis",
        content:
          "O histórico é armazenamento local e pode conter URLs, headers e valores da request. Não inclua segredos reais se pretende compartilhar o perfil ou logs.",
      },
    },
  ],
};

export default page;
