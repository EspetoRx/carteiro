import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "environments",
  title: "Ambientes e variáveis",
  category: "Dados e organização",
  summary:
    "Mantenha base URLs e valores variáveis por ambiente, sem duplicar requests.",
  keywords: [
    "environment",
    "ambiente",
    "variables",
    "variáveis",
    "baseUrl",
    "placeholder",
    "{{}}",
    "pre-request",
  ],
  sections: [
    {
      title: "Menu Ambientes e seleção",
      paragraphs: [
        "Use o menu Ambientes no cabeçalho ou os atalhos para criar, adicionar variável, navegar, importar, exportar e excluir. macOS e Windows também oferecem o menu nativo. Escape ou um clique fora fecha o menu.",
        "Sem Ambiente é uma seleção vazia persistida. Próximo seleciona o primeiro ambiente a partir desse estado; Anterior não faz nada. A navegação para nos limites da lista, sem voltar ao início.",
      ],
      bullets: [
        "Criar exige um nome único, ignorando maiúsculas/minúsculas e espaços nas extremidades. Um erro vermelho bloqueia a criação duplicada.",
        "Adicionar Variável pré-seleciona o ambiente ativo e permite escolher outro. Chaves são sensíveis a maiúsculas/minúsculas; uma chave já existente no ambiente escolhido exibe erro vermelho e bloqueia a confirmação, sem sobrescrever seu valor.",
        "Importar um .cenv com nome existente pede um novo nome antes de adicioná-lo e ativá-lo. Cancelar ou fechar esse modal não importa o ambiente.",
        "Exportar Ambiente... salva o ambiente escolhido com suas variáveis sem mudar a seleção. Excluir pede confirmação irreversível; excluir o ativo seleciona Sem Ambiente e excluir outro preserva o ativo.",
        "A suíte privada/regressiva de Ambientes e suas sete opções de contagem estão documentadas em environments.md, disponível nos Downloads da documentação.",
      ],
    },
    {
      title: "Criar um ambiente",
      steps: [
        "Abra Ambientes no header ou na barra lateral.",
        "Crie um ambiente com nome significativo, como Development, Staging ou Production.",
        "Adicione variáveis com chave, valor e estado habilitado.",
        "Selecione o ambiente ativo no header ou no footer.",
      ],
    },
    {
      title: "Usar variáveis",
      paragraphs: [
        "Escreva {{chave}} em URL, query, headers, autenticação, body e scripts. Antes do envio, o Carteiro resolve o valor da variável habilitada no ambiente ativo.",
      ],
      code: [
        { language: "Request URL", content: "{{baseUrl}}/v1/users/{{userId}}" },
        {
          language: "Environment",
          content: "baseUrl = https://api.example.test\nuserId = 42",
        },
      ],
      callout: {
        kind: "warning",
        title: "Valores exportados",
        content:
          "Ao salvar uma request, escolha preservar {{variáveis}} ou substituir por valores atuais quando o diálogo de salvamento for apresentado.",
      },
    },
    {
      title: "Scripts",
      paragraphs: [
        "Scripts pre-request e test recebem uma API limitada para ler e atualizar variáveis do ambiente. Os valores alterados ficam no estado local e podem ser usados pelas próximas chamadas.",
      ],
      code: [
        {
          language: "JavaScript",
          content:
            "const token = env.get('token');\nenv.set('lastRun', new Date().toISOString());",
        },
      ],
    },
    {
      title: "Importar e exportar .cenv",
      paragraphs: [
        "Exporte um ambiente para reutilizar seu nome e variáveis. Ao importar um .cenv, o Carteiro pede uma decisão de autosave para o arquivo de origem; escolher não mantém alterações apenas na aplicação.",
      ],
    },
  ],
};

export default page;
