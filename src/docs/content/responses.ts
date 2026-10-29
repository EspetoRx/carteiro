import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "responses",
  title: "Respostas, previews e arquivos",
  category: "Chamadas HTTP",
  summary:
    "Leia status, duração, headers e corpo; visualize imagens/PDFs e baixe respostas sem corromper bytes.",
  keywords: [
    "response",
    "resposta",
    "status",
    "headers",
    "body",
    "preview",
    "imagem",
    "png",
    "pdf",
    "binário",
    "download",
    "content-type",
  ],
  artwork: {
    src: "/docs/response-types.svg",
    alt: "Tipos de resposta e modos de visualização",
    caption:
      "Texto fica no editor de resposta; arquivos binários preservam os bytes originais.",
  },
  sections: [
    {
      title: "Status e metadados",
      paragraphs: [
        "O cabeçalho do Response mostra o status HTTP e o tempo decorrido. Os headers de resposta permitem conferir Content-Type, Content-Disposition, cache e demais metadados.",
      ],
      bullets: [
        "2xx indica resposta bem-sucedida; 4xx normalmente indica erro de request; 5xx indica erro no servidor.",
        "O body textual pode ser formatado como JSON e copiado.",
        "A busca no response permite localizar texto no Body ou no Preview HTML.",
      ],
    },
    {
      title: "Comparar execuções",
      paragraphs: [
        "Comparar execuções permite escolher duas respostas HTTP concluídas das abas abertas, sem reenviar requests. Cada aba retém as duas últimas respostas concluídas, inclusive 4xx/5xx; cancelamentos e falhas de transporte não substituem os snapshots.",
        "Status, headers incluídos/removidos/alterados e body têm destaque. Nomes de headers ignoram diferenças de caixa; valores são exatos. O diff textual pode ser lado a lado ou inline. JSON válido é indentado, sem normalizar a ordem das chaves. Binários são comparados pelos bytes completos, sem diff textual.",
      ],
      callout: {
        kind: "warning",
        title: "Retenção e privacidade",
        content: "Os snapshots acompanham a persistência local das abas e podem conter credenciais nos headers ou body. Fechar a aba remove seus snapshots da comparação; não se trata de um histórico ilimitado.",
      },
    },
    {
      title: "Texto versus binário",
      paragraphs: [
        "O backend classifica o conteúdo pelo MIME e pela validade UTF-8. Para respostas binárias, guarda os bytes em Base64 no transporte interno e mantém MIME/tamanho separados; não tenta convertê-los em texto.",
      ],
      bullets: [
        "Texto, JSON e HTML continuam disponíveis como body textual.",
        "Respostas JSON válidas são identadas; XML válido é identado no Body. Conteúdos malformados permanecem sem alterações.",
        "Imagens recebem preview inline no separador Preview.",
        "application/pdf abre um viewer inline quando suportado pelo WebView.",
        "Outros binários mostram nome, MIME e tamanho com ação Download.",
        "Downloads usam filename de Content-Disposition quando fornecido; caso contrário, escolhem extensão a partir do MIME.",
      ],
      callout: {
        kind: "warning",
        title: "Preview PDF",
        content:
          "O viewer incorporado depende do suporte a PDF do WebView do sistema. Mesmo quando o preview não estiver disponível, o download permanece acessível.",
      },
    },
    {
      title: "Arquivos em flows",
      paragraphs: [
        "Cada resultado de step exibe status, duração, MIME, tamanho, preview compatível e um botão de download. Os mesmos bytes de resposta são usados no painel manual e nos flows.",
      ],
    },
    {
      title: "Headers úteis para downloads",
      code: [
        {
          language: "HTTP",
          content:
            "Content-Type: application/pdf\nContent-Disposition: attachment; filename=report.pdf",
        },
      ],
    },
  ],
};

export default page;
