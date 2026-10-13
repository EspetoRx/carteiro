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
    "socket.io",
    "realtime",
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
        "Os downloads são agrupados por formato (.cwsk, .cflow, .creq, .cenv e .md) e, dentro de cada formato, por tema. Guias Markdown (.md) estão disponíveis somente para download.",
      ],
    },
    {
      title: "Arquivos disponíveis",
      paragraphs: [
        "Todos os arquivos de exemplo distribuídos na pasta docs estão listados abaixo. Os exemplos de flow usam .cflow; o Carteiro também aceita .cflw para compatibilidade.",
        "Os arquivos Countries, Rick and Morty, Pokémon e SpaceX atualmente contêm rascunhos sem URL e são agrupados separadamente. Configure URL, protocolo e mensagem antes de enviar. O arquivo Web Socket Echo Postman usa uma URL HTTPS; para WebSocket, configure wss://ws.postman-echo.com/raw. O exemplo SWAPI requer uma query GraphQL.",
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
    {
      title: "Conexões Socket.IO públicas",
      paragraphs: [
        "O workspace socketio-public-connections.cwsk reúne cinco requests .creq independentes com URLs parametrizadas no ambiente Socket.IO public services.",
        "O endpoint socketio-realtime-chat-2523447915c9.herokuapp.com aceita o handshake Engine.IO 4 (clientes Socket.IO v3/v4), mas atualmente exige um token de autenticação para conectar o namespace; sem ele, o servidor rejeita a conexão antes de receber eventos. Também rejeita Engine.IO 3 (cliente Socket.IO v2).",
      ],
      bullets: [
        "Importe primeiro o workspace e selecione Socket.IO public services para reproduzir os handshakes e a resposta de autenticação.",
        "Altere SOCKETIO_PUBLIC_URL para outro servidor Socket.IO quando quiser testar uma conexão própria.",
      ],
    },
  ],
};

export default page;
