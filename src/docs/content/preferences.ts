import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "preferences",
  title: "Interface e preferências",
  category: "Referência",
  summary:
    "Personalize aparência, idioma e menus sem alterar as requests abertas.",
  keywords: [
    "preferências",
    "tema",
    "dark",
    "light",
    "idioma",
    "fullscreen",
    "visualizar",
    "appearance",
    "language",
  ],
  sections: [
    {
      title: "Tema e idioma",
      paragraphs: [
        "Use Visualizar no header ou os controles do footer para escolher tema escuro, claro ou do sistema e trocar o idioma da interface. A preferência é mantida localmente.",
      ],
    },
    {
      title: "Menus e comandos",
      bullets: [
        "O menu Carteiro reúne Sobre e documentação.",
        "Os menus de domínio organizam comandos para requests, workspaces, ambientes, flows e histórico.",
        "No desktop, atalhos como Cmd/Ctrl+N e Cmd/Ctrl+O aparecem junto aos comandos compatíveis.",
        "O menu Janela contém comandos da janela nativa, como minimizar, fechar e abrir a documentação.",
      ],
    },
    {
      title: "Painéis",
      paragraphs: [
        "A barra lateral pode ser recolhida. O painel Code gera snippets para a request ativa. A barra de status mostra request/workspace/ambiente ativos, número de abas e métricas disponíveis.",
      ],
    },
  ],
};

export default page;
