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
    {
      title: "Importar e documentar APIs com OpenAPI",
      paragraphs: [
        "Use Arquivo > Importar contrato OpenAPI para importar arquivos JSON ou YAML no formato OpenAPI 3.0 ou 3.1. As operações são organizadas por tags em um novo workspace.",
        "A aba Documentação do painel da request exibe a descrição, parâmetros, corpo e respostas da operação OpenAPI. Nessa aba, Validar contrato confere parâmetros obrigatórios e schemas de parâmetros e corpo. Requests sem contrato também têm a aba Documentação, com um resumo da configuração atual, sem valores de parâmetros ou autenticação. Ao importar novamente um contrato com o mesmo título, você pode atualizar as operações existentes; valores e scripts locais são preservados.",
      ],
      bullets: [
        "Parâmetros de caminho aparecem na aba Params e são substituídos na URL antes do envio.",
        "Use Arquivo > Exportar documentação OpenAPI para salvar o contrato do workspace ativo. O formato segue a extensão do nome escolhido: .json para JSON, .yaml ou .yml para YAML. No desktop, incluindo macOS, importação e exportação usam os seletores nativos de arquivos; cancelar não altera o workspace nem grava arquivos.",
        "Se exemplos parecerem conter credenciais, o Carteiro pede autorização antes de importá-los ou exportá-los; sem autorização, os valores sensíveis detectados são removidos.",
      ],
    },
  ],
};

export default page;
