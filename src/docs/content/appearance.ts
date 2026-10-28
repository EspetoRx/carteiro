import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "appearance",
  title: "Temas e aparência",
  category: "Comece aqui",
  summary:
    "As 23 paletas do Carteiro, incluindo temas inspirados nas eras do Windows e macOS, o modo Automático e o que muda na interface ao trocar de tema.",
  keywords: [
    "tema",
    "aparência",
    "light",
    "dark",
    "catppuccin",
    "nord",
    "macos",
    "windows",
    "visualizar",
    "automático",
    "sistema",
    "paleta",
    "wordmark",
  ],
  artwork: {
    src: "/docs/appearance-themes-map.svg",
    alt: "Mapa das paletas de tema do Carteiro",
    caption: "Onze temas claros, doze temas escuros e o modo Automático.",
  },
  sections: [
    {
      title: "Trocando de tema",
      paragraphs: [
        "O tema controla o fundo da janela, as superfícies de painéis e menus, as cores de texto, os acentos, os botões e até os editores Monaco de scripts, Flows e protocolos.",
        "A troca é imediata e vale para toda a aplicação, sem reiniciar e sem afetar o conteúdo das requests abertas.",
      ],
      steps: [
        "Abra o menu Visualizar no cabeçalho.",
        "Passe pelo item Aparência para abrir o submenu de paletas.",
        "Escolha uma opção do grupo Light ou Dark; a paleta ativa recebe um marcador de seleção.",
        "Use Automático para acompanhar a preferência de aparência do sistema operacional.",
      ],
      callout: {
        kind: "note",
        title: "Preferência local",
        content:
          "A escolha do tema é salva no navegador ou na instalação do desktop e restaurada na próxima abertura.",
      },
      images: [
        {
          src: "/docs/appearance-menu.svg",
          alt: "Menu Visualizar com o submenu Aparência aberto",
          caption:
            "Visualizar → Aparência: grupos Light e Dark com as 23 paletas e a opção Automático.",
        },
      ],
    },
    {
      title: "Temas claros",
      paragraphs: [
        "Os onze temas claros trocam fundo, superfícies, texto e acento sem perder o contraste dos painéis e do painel de resposta.",
      ],
      bullets: [
        "Light Mode default: cinza-azulado claro com acento azul.",
        "Light Monochrome: cinza neutro com acento grafite.",
        "Light Pastel: tons rosados suaves com acento lilás.",
        "Catppuccin Latte: azul-acinzentado com acento roxo.",
        "VS Code Light: aparência do VS Code em tema claro com acento azul-claro.",
        "Windows 95/98: área de trabalho verde-azulada, superfícies cinza e acento azul-marinho.",
        "Windows XP: tons de azul inspirados no tema Luna.",
        "Windows 10: superfícies claras com acento azul.",
        "Windows 11: tons claros e azul suave inspirados no Fluent Design.",
        "Mac OS X Aqua: tons azulados e acento azul inspirados na interface Aqua.",
        "macOS Big Sur: superfícies claras e suaves inspiradas no visual renovado do sistema.",
      ],
      images: [
        {
          src: "/docs/appearance-theme-light-default.svg",
          alt: "Carteiro com o tema Light Mode default",
          caption: "Light Mode default.",
        },
        {
          src: "/docs/appearance-theme-catppuccin-latte.svg",
          alt: "Carteiro com o tema Catppuccin Latte",
          caption: "Catppuccin Latte.",
        },
        {
          src: "/docs/appearance-theme-vs-code-light.svg",
          alt: "Carteiro com o tema VS Code Light",
          caption: "VS Code Light.",
        },
      ],
    },
    {
      title: "Temas escuros",
      paragraphs: [
        "Os doze temas escuros são ideais para sessões longas; a cor de sucesso do painel de resposta também acompanha a paleta.",
      ],
      bullets: [
        "Dark Mode default: o visual original do Carteiro, com acento azul.",
        "Dark Monochrome: preto e cinza com acento grafite.",
        "Dark Pastel: roxo profundo com acento lilás claro.",
        "Catppuccin Frappe, Macchiato e Mocha: a família Catppuccin em tons progressivamente mais escuros.",
        "Nord: azul-gelo com acento ciano.",
        "VS Code Dark: aparência do VS Code em tema escuro com acento azul-claro.",
        "Windows Vista: tons de azul profundo com acento inspirado no Aero.",
        "Windows 7: superfícies azul-escuras com acento azul-celeste.",
        "macOS Mojave: cinzas profundos com acento quente inspirado no modo escuro.",
        "macOS Sonoma: grafite azulado com acento azul suave.",
      ],
      images: [
        {
          src: "/docs/appearance-theme-dark-default.svg",
          alt: "Carteiro com o tema Dark Mode default",
          caption: "Dark Mode default.",
        },
        {
          src: "/docs/appearance-theme-catppuccin-mocha.svg",
          alt: "Carteiro com o tema Catppuccin Mocha",
          caption: "Catppuccin Mocha.",
        },
        {
          src: "/docs/appearance-theme-nord.svg",
          alt: "Carteiro com o tema Nord",
          caption: "Nord.",
        },
      ],
    },
    {
      title: "O que acompanha o tema",
      bullets: [
        "Editores Monaco de requests, Flows, protocolos, Markdown e diffs herdam fundo, texto, seleção e diferenças da paleta.",
        "Menus, dropdowns e hover/foco mantêm legibilidade em todos os temas claros e escuros.",
        "O loading screen usa o fundo do tema ativo e alterna o wordmark: escuro em temas claros e claro em temas escuros.",
        "A cor de fundo da janela nativa do desktop acompanha o esquema claro/escuro para evitar flash branco na abertura.",
      ],
      images: [
        {
          src: "/docs/appearance-loading-screens.svg",
          alt: "Loading screen do Carteiro nos temas claro e escuro",
          caption:
            "Mesmo diálogo de carregamento com o wordmark adequado a cada esquema de cor.",
        },
      ],
      callout: {
        kind: "note",
        title: "Conteúdo preservado",
        content:
          "Trocar de tema não recarrega requests, abas, ambientes nem histórico — apenas a aparência da interface.",
      },
    },
  ],
};

export default page;
