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
      title: "Temas e idioma",
      paragraphs: [
        "Use Visualizar no header ou os controles do footer para escolher um tema e trocar o idioma da interface. A preferência é mantida localmente.",
      ],
      bullets: [
        "Temas claros: Light Mode default, Light Monochrome, Light Pastel, Catppuccin Latte, VS Code Light, Windows 95/98, Windows XP, Windows 10, Windows 11, Mac OS X Aqua e macOS Big Sur.",
        "Temas escuros: Dark Mode default, Dark Monochrome, Dark Pastel, Catppuccin Frappe, Catppuccin Macchiato, Catppuccin Mocha, Nord, VS Code Dark, Windows Vista, Windows 7, macOS Mojave e macOS Sonoma.",
        "System acompanha a preferência de aparência do sistema operacional.",
        "Em Configurações > Aparência, escolha o pacote de ícones da interface no seletor e veja exemplos ao lado. A seleção é aplicada imediatamente e salva localmente; bandeiras e imagens da marca não são alteradas.",
        "Para uma aparência retrô, experimente Pixelarticons ou with icons Retro. Alguns símbolos usam o equivalente mais próximo disponível no pacote.",
        "Os pacotes Tango Icon Theme, Oxygen (KDE) e GNOME Icon Theme usam ícones originais dos respectivos projetos; onde não há equivalente, o Carteiro mantém o ícone Phosphor.",
        "Windows 95 Classic + Pixelarticons combina ícones inspirados no Windows 95 com alternativas pixeladas para as demais ações.",
      ],
    },
    {
      title: "Menus e comandos",
      bullets: [
        "O menu Carteiro reúne Sobre, notas de versão e documentação.",
        "Os menus de domínio organizam comandos para requests, workspaces, ambientes, flows e histórico.",
        "No desktop, atalhos como Cmd/Ctrl+N e Cmd/Ctrl+O aparecem junto aos comandos compatíveis.",
        "O menu Janela contém comandos da janela nativa, como minimizar, fechar e abrir a documentação.",
      ],
    },
    {
      title: "Painéis",
      paragraphs: [
        "A barra lateral pode ser recolhida. O painel Code gera snippets para a request ativa. A barra de status mostra request/workspace/ambiente ativos, número de abas e um botão Dev Tools que abre o painel de Terminal, Performance e Console.",
      ],
    },
    {
      title: "Terminal, Performance e Console",
      paragraphs: [
        "Abra Dev Tools pela barra de status. As abas do painel dão acesso às sessões interativas do Terminal, às métricas de Performance e ao Console dos scripts pós-resposta. O Console permite filtrar e limpar os logs da sessão.",
        "O Terminal permite iniciar várias sessões interativas de shell do sistema operacional, alternar entre elas e fechá-las; fechar uma sessão encerra seu processo. Os comandos são executados com as permissões da conta atual. O recurso está disponível no aplicativo desktop; sessões mantidas em memória não são restauradas quando o app é reiniciado.",
      ],
    },
  ],
};

export default page;
