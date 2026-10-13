import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "downloadables",
  title: "Downloadables",
  category: "Examples",
  summary:
    "Baixe os exemplos incluídos no Carteiro ou abra uma cópia diretamente na memória local do aplicativo.",
  keywords: [
    "download",
    "examples",
    ".creq",
    ".cwsk",
    ".cenv",
    "request",
    "workspace",
    "environment",
  ],
  sections: [
    {
      title: "Como usar",
      bullets: [
        "Download abre o seletor do sistema para escolher a pasta e o nome do arquivo.",
        "Open copy carrega uma cópia independente na memória local do Carteiro, sem alterar o arquivo de exemplo original.",
        "Requests .creq abrem em novas abas, workspaces .cwsk são importados e environments .cenv são adicionados à lista de ambientes.",
      ],
    },
    {
      title: "Arquivos disponíveis",
      paragraphs: [
        "Todos os arquivos de exemplo distribuídos na pasta docs estão listados abaixo. Os exemplos de flow usam .cflow; o Carteiro também aceita .cflw para compatibilidade.",
      ],
    },
    {
      title: "Testes do flow runner",
      bullets: [
        "flow-http-custom-methods.cflow valida métodos HTTP fora da lista usual, como REPORT e PURGE, com variáveis e scripts de teste.",
        "flow-realtime-rpc.cflow valida gRPC, WebSocket, Socket.IO, MQTT e SSE em sequência.",
        "flow-runner-protocol-tests.cwsk contém as requests e o ambiente público necessários para os dois flows.",
        "Selecione o ambiente Flow Runner public services antes de executar os exemplos; substitua URLs por endpoints internos quando necessário.",
      ],
    },
  ],
};

export default page;
