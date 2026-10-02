import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "headers-cookies",
  title: "Headers automáticos e cookies",
  category: "Chamadas HTTP",
  summary:
    "Inspecione headers criados para cada chamada e gerencie o cookie jar local.",
  keywords: [
    "headers",
    "Host",
    "User-Agent",
    "Accept",
    "Accept-Encoding",
    "Connection",
    "cookies",
    "Set-Cookie",
    "cookie jar",
    "SameSite",
  ],
  artwork: {
    src: "/docs/cookie-lifecycle.svg",
    alt: "Ciclo de captura e envio de cookies",
    caption:
      "Set-Cookie cria/atualiza o jar; domínio, path, secure e expiração controlam o envio posterior.",
  },
  sections: [
    {
      title: "Headers gerados",
      paragraphs: [
        "Na aba Headers, use Show generated headers para inspecionar os defaults ocultos. Os valores editáveis ficam associados à request e são guardados junto dela.",
      ],
      bullets: [
        "Host é calculado pela URL e pode ser editado como override; enquanto continuar no valor gerado, acompanha mudanças na URL.",
        "User-Agent, Accept e Accept-Encoding podem ser ativados, editados ou desativados.",
        "Content-Type e Content-Length aparecem quando a chamada tem body.",
        "Connection, Content-Length e Transfer-Encoding são controlados pelo transporte HTTP e não são enviados como overrides manuais, evitando conflitos com HTTP/2 e com o tamanho real do body.",
        "Gzip, deflate e Brotli são aceitos e descomprimidos pelo cliente quando negociados.",
      ],
    },
    {
      title: "Captura e envio de cookies",
      paragraphs: [
        "O Cookie Manager registra cada Set-Cookie recebido. Os cookies são persistidos localmente e anexados a chamadas posteriores quando origem, domínio, path e segurança combinam.",
      ],
      steps: [
        "Envie uma request que retorne Set-Cookie.",
        "Abra o ícone de cookie ao lado das abas Params/Headers/Auth ou use Requisições > Cookie Manager.",
        "Confira o cookie, os flags e o domínio no gerenciador.",
        "Envie outra request compatível e confira Cookie no servidor ou na resposta de inspeção.",
      ],
    },
    {
      title: "Atributos e limites",
      bullets: [
        "Domain, Path, Expires e Max-Age controlam escopo e expiração.",
        "Secure só é enviado em HTTPS; HttpOnly e SameSite são preservados para inspeção.",
        "Cookies com Max-Age=0 ou data expirada são removidos.",
        "Cookie é enviado pelo jar apenas quando habilitado e compatível com o host/path da URL.",
        "O jar fica neste perfil local e não é exportado em .cwsk, .creq ou .cenv.",
      ],
      callout: {
        kind: "note",
        title: "Headers de transporte",
        content:
          "Host, Connection e Content-Length aparecem para diagnóstico; os valores da camada HTTP prevalecem quando necessário para formar uma request válida.",
      },
    },
  ],
};

export default page;
