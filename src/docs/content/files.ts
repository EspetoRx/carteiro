import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "files",
  title: "Arquivos, autosave e downloads",
  category: "Dados e organização",
  summary:
    "Entenda os formatos suportados, a decisão de autosave por arquivo e os downloads de resposta.",
  keywords: [
    "arquivo",
    "file",
    ".creq",
    ".cwsk",
    ".cenv",
    ".cflw",
    "autosave",
    "salvar",
    "download",
    "importar",
    "exportar",
  ],
  sections: [
    {
      title: "Formatos do Carteiro",
      bullets: [
        ".creq: uma ou várias requests HTTP.",
        ".cwsk: workspace, coleção, pastas, requests, ambientes e flows.",
        ".cenv: um ambiente com variáveis.",
        ".cflw e .cflow: um flow e seus steps; os dois formatos são aceitos na importação.",
      ],
    },
    {
      title: "Autosave de arquivo aberto",
      paragraphs: [
        "Ao abrir qualquer um desses arquivos, o Carteiro pergunta se deve habilitar autosave no arquivo de origem. Se aceitar, alterações persistem depois de uma pequena pausa; se recusar, ficam só na memória local.",
      ],
      bullets: [
        "O footer lista cada arquivo aberto e distingue memória, alteração pendente, gravação concluída ou falha.",
        "A linha mostra o último horário salvo.",
        "Para um .cwsk com autosave, alterar qualquer request, ambiente ou flow desse workspace grava o workspace inteiro.",
        "Salvar/exportar por diálogo cria um novo arquivo e não altera automaticamente um arquivo aberto diferente.",
      ],
    },
    {
      title: "Baixar respostas",
      paragraphs: [
        "Responses binárias são preservadas byte a byte. O botão Download response abre o seletor de destino na aplicação desktop; no preview web, o browser recebe um download.",
      ],
      bullets: [
        "Nomeia o arquivo com Content-Disposition quando o servidor fornece filename.",
        "Sem filename, escolhe extensão pelo MIME.",
        "Respostas textuais também podem ser baixadas.",
        "No resultado de flow, cada step mantém seu próprio botão de download.",
      ],
    },
  ],
};

export default page;
