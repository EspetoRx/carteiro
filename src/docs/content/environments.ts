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
