import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "auth",
  title: "Autenticação",
  category: "Chamadas HTTP",
  summary: "Configure credenciais por request sem espalhá-las entre chamadas.",
  keywords: [
    "auth",
    "autenticação",
    "bearer",
    "basic",
    "api key",
    "oauth",
    "digest",
    "jwt",
    "token",
  ],
  sections: [
    {
      title: "Selecionar um esquema",
      paragraphs: [
        "Abra Auth no Request Panel e escolha o tipo de autenticação. Os campos pertencem à request e podem conter variáveis {{chave}} do ambiente ativo.",
      ],
      bullets: [
        "Bearer Token, JWT Bearer e OAuth 2.0 enviam Authorization: Bearer.",
        "Basic Auth codifica usuário e senha em Authorization: Basic.",
        "API Key pode ser adicionada como header ou query parameter.",
        "Digest Auth responde ao desafio WWW-Authenticate: Digest e repete a chamada com o cálculo de resposta.",
        "OAuth 1.0, Hawk, AWS Signature, NTLM e EdgeGrid têm campos de configuração; consulte o sandbox do provedor para validação completa.",
      ],
    },
    {
      title: "Precedência e visibilidade",
      paragraphs: [
        "Os campos de Auth geram Authorization ou a API key durante a preparação da chamada. Linhas Authorization/API Key criadas pelo painel de autenticação aparecem bloqueadas na tabela para evitar divergência entre o formulário e o header enviado.",
      ],
      callout: {
        kind: "warning",
        title: "Segredos",
        content:
          "Tokens e senhas ficam no estado local do aplicativo. Evite exportar requests com segredos, compartilhar arquivos .creq ou incluí-los em screenshots e histórico de commits.",
      },
    },
    {
      title: "Testar com segurança",
      steps: [
        "Use credenciais temporárias e uma API de sandbox.",
        "Confirme o header resultante no servidor de teste ou no response.",
        "Revogue tokens de teste depois da validação.",
        "Não use credenciais de produção em exemplos da documentação.",
      ],
    },
  ],
};

export default page;
