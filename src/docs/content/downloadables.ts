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
        "Download usa o seletor nativo no desktop ou o seletor/download do navegador na web, preservando o nome e o formato do exemplo.",
        "Open copy carrega uma cópia independente na memória local do Carteiro, sem alterar o arquivo de exemplo original.",
        "Requests .creq abrem em novas abas, workspaces .cwsk são importados e environments .cenv são adicionados à lista de ambientes.",
        "Workspaces de exemplo são autocontidos: incluem requisições, ambientes e Flows, sem depender de arquivos externos. Open copy de um Flow importa seu Workspace de dependências caso ainda não esteja disponível; downloads .cflow devem ser usados com flow-runner-protocol-tests.cwsk.",
        "Os downloads são agrupados por formato (.cwsk, .cflow, .creq, .cenv e .md) e, dentro de cada formato, por tema. Guias Markdown (.md) estão disponíveis somente para download.",
      ],
    },
    {
      title: "Arquivos disponíveis",
      paragraphs: [
        "Todos os arquivos de exemplo distribuídos na pasta docs estão listados abaixo. Os exemplos de flow usam .cflow; o Carteiro também aceita .cflw para compatibilidade.",
        "Countries, Rick and Morty, Pokémon e SWAPI incluem URL, protocolo GraphQL e query. GraphQLZero consulta usuários/posts; o nome legado do arquivo Space-Books é mantido por compatibilidade. SpaceX consulta o schema Launch, pois o backend público de dados apresenta falhas. WebSocket usa wss://ws.postman-echo.com/raw com mensagem inicial.",
        "Exemplos HTTP individuais usam valores públicos concretos e não exigem importar um ambiente. Para praticar variáveis, use HTTP Methods - Environment Variables e selecione um dos ambientes incluídos. Exemplos de scripts geram suas próprias variáveis no ambiente ativo.",
        "Serviços públicos podem mudar, exigir autenticação ou bloquear CORS. TRACE e CONNECT são proibidos pelo Fetch e devem ser testados no desktop; CONNECT pode ser rejeitado pelo servidor. gRPC também é exclusivo do desktop. Esses limites não indicam erro de importação.",
      ],
    },
    {
      title: "Testes do flow runner",
      bullets: [
        "flow-http-custom-methods.cflow valida métodos HTTP fora da lista usual, como REPORT e PURGE, com variáveis e scripts de teste.",
        "flow-realtime-rpc.cflow valida gRPC, WebSocket, Socket.IO, MQTT e SSE em sequência.",
        "flow-runner-protocol-tests.cwsk contém as requests, o ambiente público e os dois Flows completos.",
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
