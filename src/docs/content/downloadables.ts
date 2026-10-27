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
        "Os downloads são agrupados por formato (.cwsk, .cflow, .creq e .cenv) e, dentro de cada formato, por tema. O guia da árvore-fonte (.md) está disponível somente para download.",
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
      title: "Workspace de testes de APIs públicas e protocolos",
      paragraphs: [
        "Baixe public-api-protocol-test-workspace.cwsk na seção de downloads e importe-o. A pasta HTTP - Direct values exercita URLs e payloads sem variáveis; HTTP - Environment, scripts & assertions usa o ambiente Public API tests em URL, query, headers, autenticação Basic e body. As requests HTTP incluem scripts de teste para conferir status e valores da resposta, e exemplos pré e pós-request que atualizam variáveis.",
        "Envie cada request HTTP pelo botão Send. Abra Scripts → Tests para ver as assertivas aprovadas ou reprovadas; o status, o tempo e o body da resposta ficam no painel Response. Execute primeiro as requests de GET e depois as demais. JSONPlaceholder simula POST e não persiste as alterações.",
        "A request httpbin 10 second delay aguarda uma resposta deliberadamente lenta. Pressione Cancel enquanto ela está em andamento: a request deve parar, sair do estado de carregamento e informar que foi cancelada. Sem cancelar, a resposta deve chegar em aproximadamente dez segundos. O timeout geral continua configurável em Settings.",
        "As requests GraphQL, WebSocket, Socket.IO, gRPC, MQTT e SSE usam serviços públicos distintos. Envie-as individualmente e confirme a resposta, os eventos recebidos ou o estado da conexão na interface do protocolo. MQTT publica em tópico público; use somente dados não confidenciais. gRPC requer o aplicativo desktop.",
      ],
      bullets: [
        "Para validar variáveis, selecione Public API tests no seletor de ambientes e envie as requests na pasta HTTP - Environment. O script de pré-request gera TEST_RUN_ID e o script pós-request salva valores da resposta no ambiente.",
        "Para testar sem variáveis, envie as requests da pasta HTTP - Direct values; elas usam URLs, headers e payloads fixos.",
        "A autenticação Basic usa as credenciais de demonstração do httpbin, não credenciais pessoais. Troque as variáveis BASIC_USER e BASIC_PASSWORD para experimentar outros valores.",
        "Serviços públicos podem ficar indisponíveis, alterar schemas, limitar tráfego ou bloquear CORS no navegador. Se uma chamada falhar, verifique primeiro a conexão e tente novamente; isso não demonstra por si só um defeito no Carteiro.",
      ],
    },
    {
      title: "Testes visuais de coleções e requisições",
      paragraphs: [
        "Importe left-sidebar-collections-requests-visual-tests.cwsk pela seção de downloads para obter um workspace de demonstração com mais de 30 requests, pastas raiz e aninhadas, payloads, parâmetros, autenticações, scripts e protocolos realtime. Os tokens e credenciais são placeholders; substitua-os apenas se quiser testar autenticação real.",
      ],
      bullets: [
        "Crie requests e pastas pela raiz e dentro das pastas; mova requests entre raiz, pastas raiz e pastas aninhadas. Arraste requests e pastas entre esses destinos e reordene itens irmãos na raiz e dentro das pastas.",
        "Use as ações rápidas da pasta e da request para criar itens e excluir requests. Exclua também a pasta vazia e a pasta aninhada de demonstração; confirme as caixas de diálogo quando forem exibidas.",
        "No menu de contexto de uma request, teste Delete request, Copy request e Paste request. Em Move to..., percorra Before e After e escolha diferentes requests; em Move to folder, teste Root, pastas raiz e aninhadas.",
        "No menu de contexto de uma pasta, teste Delete folder e Paste request here. Para habilitar as ações de colagem, copie primeiro uma request pelo menu de contexto.",
        "A coleção inclui HTTP GET/POST/PUT/PATCH/DELETE/HEAD/OPTIONS, formulários, testes de resposta e scripts pré/pós-request, exemplos de autenticação com valores fictícios, GraphQL, WebSocket, Socket.IO, gRPC, MQTT e SSE. As requests de protocolos públicos podem depender da disponibilidade dos serviços externos.",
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
