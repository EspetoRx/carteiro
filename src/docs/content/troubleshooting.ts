import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "troubleshooting",
  title: "Solução de problemas",
  category: "Referência",
  summary:
    "Diagnostique erros de transporte, variáveis, arquivos e visualização.",
  keywords: [
    "erro",
    "troubleshooting",
    "CORS",
    "TLS",
    "timeout",
    "variável",
    "cookie",
    "PDF",
    "preview",
    "autosave",
  ],
  sections: [
    {
      title: "A request falha antes de receber status",
      bullets: [
        "Confirme esquema, hostname e URL final após substituição das variáveis.",
        "Confira que a rede permite acesso ao endpoint e que o certificado TLS é válido.",
        "Revise headers manuais como Host, Accept-Encoding e Content-Length; defaults de transporte conflitantes são filtrados pelo Carteiro.",
        "Confira o texto de erro na área Response e o método/URL usados.",
      ],
    },
    {
      title: "Variável não foi substituída",
      bullets: [
        "Confirme que o ambiente correto está ativo.",
        "Confira chave exata, checkbox enabled e sintaxe {{nomeDaVariavel}}.",
        "Variáveis em headers, URL e body são resolvidas antes do envio.",
        "Inspecione scripts pre-request se eles alteram variáveis antes da chamada.",
      ],
    },
    {
      title: "Cookie não apareceu ou não foi enviado",
      steps: [
        "Confira se a resposta realmente contém Set-Cookie.",
        "Abra Cookie Manager e valide domain, path, expires, Secure e enabled.",
        "Cookies Secure só são anexados em HTTPS.",
        "Cookies expirados e Max-Age=0 são removidos.",
        "Confirme que a próxima URL pertence ao domínio e caminho compatíveis.",
      ],
    },
    {
      title: "Download ou preview",
      bullets: [
        "Confira status, Content-Type e tamanho no Response.",
        "Se o servidor usar MIME incorreto, o conteúdo pode ser classificado de forma inesperada.",
        "PDF inline depende do WebView; use Download se o viewer não renderizar.",
        "Para imagens, confira se o MIME é image/* e se a resposta tem bytes válidos.",
        "Se filename estiver ausente, o Carteiro deriva um nome e uma extensão do MIME.",
      ],
    },
    {
      title: "Autosave",
      bullets: [
        "Confira no footer se o arquivo mostra Auto-save ou somente memória.",
        "Espere a indicação de gravação terminar e observe o horário de último save.",
        "Confirme permissão de escrita no diretório e se o arquivo não ficou somente leitura.",
        "Para workspace, qualquer alteração pertencente a ele marca o .cwsk como pendente.",
      ],
    },
  ],
};

export default page;
