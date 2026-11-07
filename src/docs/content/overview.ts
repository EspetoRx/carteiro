import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "overview",
  title: "Carteiro de ponta a ponta",
  category: "Comece aqui",
  summary:
    "Uma visão geral do fluxo de trabalho, dos dados que ficam na aplicação e de como as áreas se conectam.",
  keywords: [
    "início",
    "interface",
    "request",
    "resposta",
    "workspace",
    "abas",
    "layout",
  ],
  artwork: {
    src: "/docs/request-lifecycle.svg",
    alt: "Diagrama do caminho de uma request no Carteiro",
    caption: "Da configuração da chamada à leitura da resposta e aos testes.",
  },
  sections: [
    {
      title: "O espaço de trabalho",
      paragraphs: [
        "O cabeçalho reúne os menus de Requisições, Workspaces, Ambientes, Flows, Histórico e Visualizar. A barra de abas mantém requests e flows abertos enquanto você alterna entre eles.",
        "A barra lateral esquerda alterna entre coleção do workspace, ambientes, flows e histórico. O painel de código à direita gera exemplos cURL, Fetch, Axios e Python para a request ativa.",
      ],
      bullets: [
        "Request Bar: método, URL e envio.",
        "Request Panel: Params, Headers, Body, Auth, Script (Pré-requisição ou Pós-resposta) e Tests.",
        "Response Panel: status, duração, headers, body, previews, Tests e Script Output.",
        "Dev Tools: Terminal, Performance e Console para logs dos scripts pós-resposta.",
      ],
    },
    {
      title: "Grupos de editores",
      paragraphs: [
        "Arraste uma aba para uma borda do conteúdo de outro editor para dividir a área principal. As divisões podem ser aninhadas na horizontal e na vertical; a prévia indica o destino. Soltar no centro ou na barra de outro grupo move a aba sem duplicar. Grupos vazios desaparecem.",
        "Os botões de dividir à direita/abaixo duplicam a aba ativa. Arraste os separadores para redimensionar; setas no separador ajustam a proporção e Home ou duplo clique restaura 50%. Abas, proporções e grupos ativos são restaurados localmente. As ações de fechamento do menu da aba ficam limitadas ao grupo.",
      ],
    },
    {
      title: "Ciclo de uma chamada",
      paragraphs: [
        "O Carteiro resolve variáveis e configura autenticação antes de enviar a request pelo backend Rust. A resposta volta ao painel, alimenta os testes e pode entrar no histórico.",
      ],
      steps: [
        "Configure URL, método, parâmetros, headers, body e autenticação.",
        "Variáveis {{chave}} são resolvidas pelo ambiente ativo.",
        "O script Pré-requisição pode preparar variáveis antes do envio; cookies compatíveis são anexados automaticamente.",
        "O backend envia HTTP e devolve status, headers e corpo textual ou bytes preservados.",
        "Scripts Pós-resposta e Tests recebem a resposta; logs pós-resposta também aparecem em Dev Tools > Console.",
      ],
    },
    {
      title: "Onde os dados ficam",
      bullets: [
        "Requests e abas abertas são guardadas localmente para restaurar o estado da aplicação.",
        "Workspaces, ambientes e histórico também têm persistência local.",
        "O cookie jar é local à instalação e não é incluído em exports de workspace.",
        "Arquivos importados só recebem alterações quando você habilita autosave para aquele arquivo.",
      ],
      callout: {
        kind: "note",
        title: "Organização",
        content:
          "Use workspaces para separar projetos e ambientes para variar URLs e credenciais sem duplicar requests.",
      },
    },
  ],
};

export default page;
