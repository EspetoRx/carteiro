import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "workspaces",
  title: "Workspaces e coleção",
  category: "Dados e organização",
  summary: "Organize requests, pastas, ambientes e flows por projeto.",
  keywords: [
    "workspace",
    "collection",
    "coleção",
    "folder",
    "pasta",
    ".cwsk",
    "importar",
    "exportar",
    "autosave",
  ],
  sections: [
    {
      title: "Estrutura",
      paragraphs: [
        "Um workspace agrupa requests salvas, pastas, ambientes associados e flows. A coleção no painel esquerdo permite criar, abrir, mover e organizar requests e pastas.",
      ],
      bullets: [
        "Use o menu de contexto para ações de pasta e request.",
        "Arraste itens para reordenar ou mover entre pastas.",
        "Salvar uma aba na coleção cria uma request reutilizável no workspace ativo.",
        "Requests salvas mantêm vínculo com a aba aberta; alterações na aba atualizam o item salvo.",
      ],
    },
    {
      title: "Importar e exportar .cwsk",
      paragraphs: [
        "Importar cria uma cópia do workspace dentro do Carteiro. Ao importar um arquivo, escolha habilitar autosave no arquivo de origem ou manter as mudanças somente na memória local.",
      ],
      bullets: [
        "Com autosave habilitado, mudanças em requests, pastas, ambientes e flows pertencentes ao workspace gravam o .cwsk.",
        "A gravação usa uma pequena pausa após a última alteração e atualiza o arquivo completo.",
        "Exportar gera um snapshot .cwsk independente.",
        "Os cookies do Cookie Manager não fazem parte do workspace.",
      ],
      callout: {
        kind: "warning",
        title: "Autosave direto no arquivo",
        content:
          "Habilite autosave apenas quando quiser que o arquivo de origem seja atualizado. Uma cópia de backup é recomendada para arquivos importantes.",
      },
    },
    {
      title: "Persistência local",
      paragraphs: [
        "Workspaces da aplicação são persistidos localmente. Arquivos .cwsk importados não ficam sincronizados com o disco, a menos que autosave seja aceito durante a importação.",
      ],
    },
  ],
};

export default page;
