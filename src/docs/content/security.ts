import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "security",
  title: "Privacidade e segurança",
  category: "Referência",
  summary:
    "Saiba onde credenciais e dados ficam e como reduzir exposição durante testes.",
  keywords: [
    "privacidade",
    "segurança",
    "credenciais",
    "token",
    "cookie",
    "localStorage",
    "secrets",
    "TLS",
  ],
  sections: [
    {
      title: "Armazenamento local",
      bullets: [
        "A aplicação persiste localmente abas, workspaces, ambientes, histórico e cookie jar.",
        "O Cookie Manager não exporta automaticamente cookies para .cwsk.",
        "Arquivos com autosave habilitado são escritos diretamente no caminho escolhido.",
        "O modo web de desenvolvimento usa o storage do navegador; o app desktop usa o storage local da WebView.",
      ],
    },
    {
      title: "Boas práticas",
      steps: [
        "Use ambientes separados para dev, staging e produção.",
        "Prefira tokens de curta duração e escopo mínimo.",
        "Não compartilhe .creq/.cwsk com credenciais reais sem revisar o conteúdo.",
        "Use endpoints HTTPS e sandboxes públicos ou controlados para exemplos.",
        "Limpe cookies, histórico e tokens de teste ao terminar.",
      ],
    },
    {
      title: "Limites do cliente",
      paragraphs: [
        "O Carteiro é um cliente de API, não um cofre de segredos nem um navegador isolado. A segurança final depende de onde você salva arquivos, dos endpoints acessados e do perfil local do sistema.",
      ],
    },
  ],
};

export default page;
