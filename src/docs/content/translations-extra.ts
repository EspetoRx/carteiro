import type { Locale } from "../../i18n";
import type { DocumentationPage, DocumentationSection } from "./types";

type LocalizedDocPage = Pick<
  DocumentationPage,
  "title" | "category" | "summary" | "keywords" | "sections"
>;
const section = (
  title: string,
  paragraphs: string[] = [],
  bullets: string[] = [],
  steps: string[] = [],
  callout?: DocumentationSection["callout"],
): DocumentationSection => ({ title, paragraphs, bullets, steps, callout });
const page = (
  title: string,
  category: string,
  summary: string,
  keywords: string[],
  sections: DocumentationSection[],
): LocalizedDocPage => ({ title, category, summary, keywords, sections });

export const additionalDocumentationTranslations: Partial<
  Record<Locale, Record<string, LocalizedDocPage>>
> = {
  "pt-BR": {
    "release-notes": page(
      "Notas de versão",
      "Referência",
      "Resumo acumulado até a versão 1.4.0: exemplos e importação de snippets corrigidos, carregamento inicial, arquitetura modular e regressões automatizadas.",
      ["versão", "atualizações", "release", "1.4.0", "web", "arquivos", "temas", "refatoração", "testes"],
      [
        section("Versão 1.4.0 — 17 de outubro de 2026", [
          "Alterações após o commit 59926ef até a preparação desta versão: 11 commits de exemplos, documentação, parser de snippets, abas, carregamento, refatoração e testes. Histórico das versões anteriores preservado.",
        ], [
          "Downloadables revisados com Workspaces autocontidos, URLs/queries GraphQL, endpoints/mensagens realtime e configurações de protocolos. HTTP usa valores concretos sem headers gerados obsoletos. Flow Runner inclui os dois Flows; abrir cópia resolve dependências, e download/abertura validam JSON e preservam scripts e bodies.",
          "Parser de colagem ampliado para cURL, Fetch, Axios, Python requests, PHP cURL e Go, com variáveis, objetos de headers/body, JSON, formulários e métodos HTTP. Novo Workspace com 20 snippets e testes dos modelos de requisição interpretados.",
          "Correções do dimensionamento/overflow da barra de abas e da apresentação defensiva de badges por protocolo. Apresentação, rolagem, arraste, renomeação, menus e progresso separados, preservando indicadores da Collection e proteção de abas auxiliares.",
          "Carregamento desktop com progresso, status localizado, wordmarks por tema e transição para a aplicação. Inicialização coordena atalhos, listeners, resize e recuperação de sessões; a web não exige a tela nativa.",
          "Sobre, Documentação e Notas da versão agrupados no menu Carteiro das plataformas desktop. Notas da versão usa Ctrl/Cmd+Shift+F4; atalhos de Sobre/Documentação/Notas também funcionam na web. Traduções de menus e carregamento complementadas.",
          "App desacoplado em estado, ações, navegação, painéis e inicialização; cabeçalho e status bar divididos em controles especializados. Modais compatíveis reutilizam BaseModal com especificações no host central, preservando conteúdos e fluxos próprios.",
          "Terminal, documentação, editor de Flows, painéis Git, requisição/resposta e configurações divididos em componentes/composables menores. Corrigidos erros de IDE em terminal, Git, MQTT, exportação e itens de Workspace, além de bindings e referências DOM extraídos.",
          "CSS dos componentes e dos nomes duplicados extraído por área, preservando escopo e temas. TypeScript avulso saiu de components para composables, utils e types organizados por domínio; imports, lazy loading e mapa de fontes atualizados.",
          "Dez módulos extensos divididos: geração/parser de código, agendamento/passos/transportes dos Flows, registro/persistência/autorização/autosave de sessões, importação/exportação de requests, navegação/sincronização das abas, persistência de Workspaces e operações Git de workspace/repositório/arquivos. APIs públicas e estado singleton preservados; nenhum módulo nas três pastas supera 310 linhas nesta entrega.",
          "Artigos de Git/Explorer e guia de aparência com as 13 paletas, modo Automático e ilustrações. README ampliado com arquitetura e comandos de testes; exemplos de colagem documentados.",
          "Executores de Sobre, Documentação e Downloadables em web/desktop, com macOS/WebDriver e regressão combinada com cenários sorteados. Testes Chromium cobrem abas, painéis, temas, atalhos, arquivos, Flows e Git com IO simulado. Validação da entrega: 123 testes, regressão web, TypeScript/build e diagnósticos IDE aprovados; 1.464 saídas de geração idênticas. Testes simulados não equivalem a validação nativa em todas as plataformas.",
          "Versão 1.4.0 centralizada em package.json. Script sync:version existente sincroniza Cargo e indicadores atuais do README; Tauri referencia package.json, Vite injeta a versão da interface e o workflow do README executa a sincronização. TypeScript incluído nas ferramentas de desenvolvimento e script de versão coberto por testes. Notas em português/inglês atualizadas; sem commit, tag, deploy ou release GitHub implícitos. Limites da web/CORS e integrações exclusivas do desktop preservados.",
        ]),
        section("Versão 1.3.0 — 14 de outubro de 2026", [
          "Commits e alterações locais após 99add34. As integrações desktop foram preservadas; operações web permanecem locais ao navegador e a hospedagem continua servindo apenas arquivos estáticos.",
        ], [
          "Downloadables corrigidos: catálogo completo, Workspaces autocontidos em vez de manifestos vazios, GraphQL com URLs/queries configuradas e exemplos WSS com mensagem persistida. HTTP individual usa valores públicos concretos e remove headers gerados obsoletos. Workspace de Flow Runner inclui os dois Flows; abrir cópia de Flow resolve/importa suas dependências. Download e abertura validam JSON e preservam configurações, scripts e bodies.",
          "Adaptador compartilhado para abrir/importar e salvar/exportar requisições .creq, Workspaces .cwsk, ambientes .cenv, Flows .cflw/.cflow, resultados e exemplos da documentação. Desktop usa Tauri; essas operações web não dependem mais de Rust.",
          "File System Access permite autosave na origem após autorização explícita de escrita e persiste handles no IndexedDB para recuperar o vínculo. Acesso expirado ou negado pede reabertura. Importação convencional e downloads continuam disponíveis sem autosave ou recuperação do vínculo na origem.",
          "Exportação em lote para pasta com nomes exclusivos quando suportada ou um único .creq com várias requisições nos demais navegadores; abas DOC ficam de fora. Manifestos de Workspace projectVersion: 1 carregam requests, ambientes e Flows ao selecionar a pasta completa; a web importa uma cópia, sem sincronizar, modificar ou excluir arquivos originais.",
          "Operações web rejeitam caminhos desktop e arquivos de requisição inválidos e informam referências ausentes de projetos em vez de conteúdo vazio. Falhas de salvamento/exportação de Flow são notificadas. Git, clone e Explorer informam a exclusividade desktop sem chamar Rust na web; sincronização de pastas e Git web continuam pendentes.",
          "Destaque reativo compartilhado em URL, params, headers, auth, body, scripts, Flows e editores de protocolos: azul para variáveis habilitadas e preenchidas; vermelho para ausentes, desabilitadas, vazias ou apenas com espaços. O ambiente selecionado no cabeçalho passa a ser a referência correta; espaços codificados são reconhecidos, texto HTML é escapado e senhas continuam mascaradas.",
          "Corrigidos estilos de tema que cobriam a camada colorida e o alinhamento do texto. Decorações Monaco acompanham alterações do ambiente, conteúdo e modelo, com limpeza dos listeners ao desmontar os editores.",
          "Editores Monaco de requisições, Flows, protocolos, Markdown, arquivos Git e diffs acompanham as 13 paletas do app, incluindo fundo, texto, seleção, sugestões, tooltips e diferenças. Trocar o tema preserva código e destaque das variáveis.",
          "Hover/foco dos menus claros mantém texto, ícones e atalhos legíveis, incluindo Light Pastel. Contraste verificado nos cinco temas claros; Light Pastel apresentou 9,53:1.",
          "Favicon PNG 32×32 da logo com declaração única e URL com hash no build; .ico na raiz e logo para dispositivos Apple. O Safari pode manter seu cache anterior; a atualização visual ainda não foi confirmada nele.",
          "Formato de launch do VS Code corrigido para 0.2.0 e CodeLLDB recomendado. Windows e Linux/WSL possuem diretórios Cargo e caminhos de binários separados. Portas web/desktop 5173/1420 em Windows/macOS e 5174/1430 no Linux/WSL; Vite aceita TAURI_DEV_PORT e há configuração Tauri Linux específica.",
          "Tarefas executam o Vite em primeiro plano, aguardam prontidão e encerram apenas a própria instância por socket Unix ou pipe Windows. Shell interativo Linux/WSL carrega Node/NVM. Porta ocupada continua gerando erro explícito. Cargo.lock removido do versionamento e adicionado ao ignore.",
          "Versão 1.3.0 em npm, Cargo, Tauri, Sobre e User-Agent gerado no desktop. README e notas em inglês/português atualizados; Carteiro → Notas da versão reutiliza a aba DOC. Isso não implica deploy, tag ou release GitHub.",
        ]),
        section("Versão 1.2.0 — 14 de outubro de 2026", [
          "Alterações após o commit 3272edf. A versão web é inicial, sem paridade completa com o desktop. A hospedagem serve apenas arquivos estáticos: requisições e credenciais partem do navegador do usuário para o destino, sem proxy de API do Carteiro.",
        ], [
          "Adaptador HTTP compartilhado: Rust no desktop e Fetch no navegador, usado em requisições HTTP e passos HTTP/GraphQL dos Flows, com timeout, limite de resposta, detecção de binários e base64.",
          "Cookies do navegador usam credentials: include e respeitam CORS, SameSite e bloqueios de terceiros. O gerenciador web exibe aviso sem edição; Set-Cookie não pode ser inspecionado. O cookie jar nativo foi preservado.",
          "Erros explícitos para headers proibidos, Digest, perfis de proxy/certificado, SSL desativado e HTTP/1.1 forçado. Headers automáticos gerenciados pelo navegador não são definidos manualmente; falhas de acesso explicam a restrição de CORS.",
          "Título e favicon Carteiro, Documentação e Notas de versão no menu web; controles de janela, Sair e sua divisória ocultos no navegador.",
          "Documentação em aba única DOC, com título localizado e sem renomeação. Abrir novamente seleciona a aba existente; Notas da versão abre seu tópico na mesma aba. A documentação não pode ser duplicada, exportada como requisição ou adicionada à Collection.",
          "Visualizar → Dev Tools alterna o painel integrado no cabeçalho e no menu Tauri, preservando a aba selecionada. Na web, logs substituem o shell e Performance exibe armazenamento/cache e tempo da página, sem RAM, CPU, PID ou tamanhos de arquivos nativos.",
          "Novo comando de salvar todas as requisições não vinculadas na Collection, nos menus desktop e web: adiciona abas de requisição à raiz do workspace ativo sem duplicação, ignora Flows e abas auxiliares e mantém protocolos com IDs únicos. Exportação desktop para pasta preservada, tradução corrigida e clique de criação na raiz ajustado.",
          "Git desktop ampliado com abas de histórico geral e por arquivo, filtros por branch/autor/texto, detalhes de commits, arquivos alterados agrupados, estatísticas e diffs históricos; seleção múltipla para stage/unstage e menus de commit/amend/sincronização, branches, remotes, stash e tags.",
          "Saída do Git em Dev Tools com níveis, busca, limpeza e rolagem automática; branch na barra de status e melhorias de navegação entre arquivos, histórico e diffs.",
          "Cabeçalho responsivo no Linux, arraste pelo logo ao manter pressionado no macOS, correções de propriedades opcionais/chaves Vue e avisos Rust por plataforma; exclusão de ambientes sincronizada com Workspaces.",
          "Redimensionamento extraído para composable, componentes pesados e idiomas sob demanda e bundle inicial abaixo do limite de aviso do Vite. Removidos código, estilos, assets e dependência/permissão opener sem uso; árvore de fontes atualizada.",
          "Configurações VS Code para web, desktop e ambos juntos nas portas 5173 e 1420. Sincronização automática de pastas e Git web GitHub/GitLab continuam pendentes; Git e seu Explorer explicam a exclusividade desktop sem chamar Rust na web. gRPC é exclusivo do desktop; Flows web informam a limitação. Painéis realtime dependem dos transportes aceitos pelo navegador e pelo destino.",
          "Corrigido conflito de nomes do transporte HTTP no Flow Runner que causava execução recursiva. Versão 1.2.0 nos manifestos npm/Tauri/Cargo, Sobre, documentação e User-Agent gerado do desktop; no navegador o User-Agent é controlado pelo browser.",
        ]),
        section("Versão 1.1.0 — 14 de outubro de 2026", [], [
          "Adicionada integração Git configurada por Workspace, com inicialização de repositório, branches, commits, grafo, estado ahead/behind, stage/unstage, fetch, pull, push e comandos Git.",
          "Adicionada aba Explorer Git com árvore expansível, criação inline de arquivos e pastas, seleção e indicação de arquivos abertos, além de copiar, recortar, colar, renomear e excluir pelo menu de ações.",
          "Adicionado editor Monaco com salvamento automático para arquivos do repositório. Alterações em workspace.cwsk, .creq, .cenv e .cflow são sincronizadas de volta ao Workspace ativo.",
          "Adicionado diff Git lado a lado ou em linha, reutilização de abas de diff abertas e descarte confirmado de arquivos individuais ou de todas as alterações, inclusive em repositórios sem commit inicial.",
          "Adicionado fluxo para criar Workspace clonando pelo menu Workspaces e pelo menu Carteiro. Se workspace.cwsk não existir, um manifesto é criado sem remover os demais arquivos clonados.",
          "Adicionada edição Markdown com pré-visualização para CARTEIRO-README.md na Collection e corrigido o fundo transparente do modal de clone.",
          "Versão atualizada para 1.1.0 nos metadados, na janela Sobre, no README, nas notas de versão e no User-Agent HTTP.",
        ]),
        section("Versão 1.0.11 — 13 de outubro de 2026", [], [
          "Adicionada seleção da versão Socket.IO v2, v3 ou v4, mapeada para a geração Engine.IO correspondente. O status diferencia transporte WebSocket, handshake Engine.IO e conexão do namespace; ping/pong e erros de versão e namespace são tratados explicitamente. WebSocket Echo continua na aba dedicada de WebSocket.",
          "Adicionados cinco exemplos públicos .creq de Socket.IO e um workspace .cwsk aos downloads da Documentação, agrupados por formato e tema. A documentação esclarece que o endpoint público atual exige token para conectar o namespace e não suporta Engine.IO 3.",
          "Documentados o suporte do Flow Runner e os arquivos de teste para métodos HTTP personalizados e protocolos realtime/RPC.",
          "Consolidada a estrutura compartilhada dos modais e o comportamento do botão de fechar, preservando conteúdos especializados.",
          "Movidos estilos CSS scoped de componentes Vue selecionados para arquivos de estilo dedicados.",
          "Corrigidos os tamanhos dos controles de General Inputs, versão HTTP, proxy e certificados, incluindo a altura dos selects no macOS.",
          "Impedidas aberturas concorrentes ou repetidas de diálogos de salvamento; cancelar ou falhar libera a trava, e eventos repetidos do atalho local no Linux são ignorados.",
          "Adicionado acesso direto às notas de versão no menu do aplicativo Carteiro.",
          "Versão atualizada para 1.0.11 nos metadados, na janela Sobre, no README, nas notas integradas e no User-Agent HTTP.",
        ]),
        section("Versão 1.0.10 — 12 de outubro de 2026", [], [
          "Correção de overflow vertical nas abas (Windows): corrigida a ativação indevida de overflow-y e o aparecimento de barra de rolagem vertical na TabBar no Windows. A altura das abas foi fixada em 100% com box-sizing: border-box, travando overflow-y: hidden na área de rolagem e ocultando scrollbars verticais.",
          "Suporte completo a protocolos em tempo real e RPC no Flow Runner: execução de chamadas WebSocket, Socket.IO, GraphQL, gRPC, MQTT e EventStream (SSE) em Flows, com cliente gRPC nativo em Rust no Tauri.",
          "Workspaces e arquivos de teste de Flows: novos fluxos de teste e arquivos de workspace para validação de protocolos e métodos HTTP adicionais.",
          "Versão da aplicação atualizada para 1.0.10 nos metadados, na janela Sobre, no README, nas notas de versão e no User-Agent HTTP.",
        ]),
        section("Versão 1.0.9 — 12 de outubro de 2026", [], [
          "Criação unificada de chamadas: menu Arquivo, atalho de teclado, botão de adição da TabBar, tela inicial e Collections agora usam um modal que solicita nome, protocolo e método HTTP.",
          "Seletores de protocolo e método HTTP ampliados para melhorar legibilidade, espaçamento, indicação de foco e consistência entre temas.",
          "Padronização dos modais de criação, exclusão, importação, ambientes, cookies e diálogos auxiliares com as cores semânticas do tema ativo.",
          "Novos exemplos públicos .creq individuais para WebSocket, Socket.IO, GraphQL, gRPC, MQTT e EventStream (SSE), além do workspace público consolidado.",
          "Persistência de protocol e protocolConfig ao abrir, salvar, recuperar e salvar novamente arquivos .creq multi-protocolo.",
          "Versão da aplicação atualizada para 1.0.9 nos metadados, na janela Sobre, no README, nas notas de versão e no User-Agent HTTP.",
        ]),
        section("Versão 1.0.8 — 12 de outubro de 2026", [], [
          "Unificação das abas de script no painel de requisições sob uma única aba Script com alternador de fase (Pre-request ou Post-response) e editor dedicado.",
          "Suporte completo a Post-response Scripts e inclusão da aba Script Output no painel de respostas com saída de logs em tempo real.",
          "Novo painel Dev Tools integrado na barra de status, reunindo Terminal, Performance (CPU, memória RAM, PID e tamanho total de arquivos abertos com tabela adaptada ao tema) e Console com filtros e limpeza de logs.",
          "Navegação com setas laterais para rolagem de abas de terminal em larguras menores e botão de fechar alinhado à direita.",
          "Suporte a scripts de pós-resposta nos Flows, envio automático dos logs para o Console e correção na execução de pre-delay e repetições.",
          "Aprimoramento de temas: abas ativas com destaque colorido da cor do tema em temas claros e escuros; indicadores de arquivos/flows ativos adaptados ao tema; e menus do cabeçalho e da barra de status alinhados à paleta ativa.",
          "Ajuste nos controles do macOS: o menu Visualizar e o botão verde nativo agora ativam o mesmo modo de tela cheia.",
          "Novos exemplos .creq e inclusão de 3 tópicos dedicados a scripts na documentação integrada.",
          "Versão da aplicação atualizada para 1.0.8 nos metadados, na janela Sobre, no README e no User-Agent HTTP.",
        ]),
        section("Versão 1.0.6 — 12 de outubro de 2026", [], [
          "Adicionada a aba Configurações gerais, com Aparência, Idioma, atalhos editáveis, opções HTTP e perfis de proxy e certificados. A navegação pode ser redimensionada e, em telas estreitas, usa rolagem horizontal com controles.",
          "Adicionadas configurações persistentes de versão HTTP, timeout, limite de tamanho da resposta e verificação de certificados SSL.",
          "Adicionados perfis de proxy HTTP, HTTPS, SOCKS5 e SOCKS5h para requests e Flows. As senhas são armazenadas no cofre de credenciais do sistema operacional.",
          "Adicionados perfis de certificados CA PEM/DER e certificados de cliente opcionais para TLS mútuo (mTLS), com chaves privadas PEM não criptografadas.",
          "Refinadas as abas: removido o indicador colorido único, preservando os indicadores de requests, Flows e variáveis; aprimorados o destaque da aba ativa, o botão de fechar e o arraste; uniformizada a apresentação dos indicadores de cor em requests e Flows.",
          "Versão atualizada para 1.0.6 nos metadados, na janela Sobre, no README e no User-Agent HTTP.",
        ]),
        section("Versão 1.0.5 — 12 de outubro de 2026", [], [
          "Redimensionamento dos painéis de Requisição e Resposta nos modos vertical e horizontal, com ajuste pelo teclado, restauração por duplo clique e persistência das proporções.",
          "Redimensionamento do painel Terminal integrado, com ajuste das sessões de shell, restauração por duplo clique e persistência da altura.",
          "Correções nas interações de redimensionamento com editores e conteúdo incorporado, além de ajuste visual do painel Terminal.",
        ]),
        section("Versão 1.0.4", [], [
          "Adicionados os métodos HTTP OPTIONS, HEAD, TRACE e CONNECT, além de métodos personalizados.",
          "Adicionados os temas Light Monochrome, Light Pastel, Catppuccin Latte, VS Code Light, Dark Monochrome, Dark Pastel, Catppuccin Frappe, Catppuccin Macchiato, Catppuccin Mocha, Nord e VS Code Dark.",
          "Adicionado Terminal integrado ao aplicativo desktop, com sessões interativas de shell acessíveis pelo menu View e pela barra de status.",
        ]),
        section("Versão 1.0.3", [], [
          "Adicionada barra de título integrada com controles de minimizar, maximizar/restaurar e fechar, adaptados a macOS, Windows e Linux.",
          "Adicionados arraste da janela pelo cabeçalho e maximização/restauração por duplo clique.",
          "Refinados o comportamento da janela e dos temas, incluindo sincronização do fundo e ajustes específicos para Linux.",
        ]),
        section("Versão 1.0.2", [], [
          "Melhorias na seleção de workspaces e ambientes, edição e resolução de variáveis e responsividade do painel de requisição.",
          "Adicionada criação de requests ao colar conteúdo; aprimoradas operações com arquivos e exemplos.",
          "Refinados atalhos de teclado, visibilidade de modais, ações para fechar requests e detalhes da interface.",
        ]),
        section("Versão 1.0.1", [], [
          "Introduzida barra de título integrada com controles de janela específicos por sistema operacional, arraste pelo cabeçalho e maximização/restauração por duplo clique.",
          "Sincronizado o fundo da janela com o tema selecionado e ajustado o comportamento da janela sem moldura, incluindo refinamentos para Linux.",
        ]),
        section("Versão 1.0.0", [
          "Primeira versão estável da série 1.x, reunindo o cliente HTTP desktop e seus recursos de workspaces, ambientes, histórico de requests e flows.",
        ]),
      ],
    ),
  },
  en: {
    responses: page(
      "Responses, previews, and files",
      "HTTP calls",
      "Read status, timing, headers, and body; preview images/PDFs and download files without changing their bytes.",
      ["response", "status", "preview", "image", "PDF", "binary", "download"],
      [
        section(
          "Status and metadata",
          [
            "The Response header shows HTTP status and elapsed time. Inspect Content-Type and Content-Disposition for MIME and suggested filenames.",
          ],
          [
            "JSON is formatted in Body and can be copied.",
            "Search works in Body and HTML Preview.",
          ],
        ),
        section(
          "Text and binary content",
          [
            "The backend classifies content using MIME and UTF-8 validity. Binary bytes travel as Base64 and are never converted into lossy text.",
          ],
          [
            "Text, JSON, and HTML remain readable.",
            "Images preview inline; PDFs use the system WebView viewer when supported.",
            "Other binary files show MIME and size with a Download action.",
            "Downloads prefer the server filename and otherwise derive an extension from MIME.",
          ],
          [],
          {
            kind: "warning",
            title: "PDF preview",
            content:
              "Inline PDF viewing depends on platform WebView support. Download remains available if its viewer is unavailable.",
          },
        ),
        section("Files in Flows", [
          "Each flow step displays status, duration, MIME type, size, preview where supported, and its own Download response button.",
        ]),
      ],
    ),
    auth: page(
      "Authentication",
      "HTTP calls",
      "Configure credentials per request instead of repeating authentication headers.",
      ["auth", "bearer", "basic", "api key", "oauth", "digest", "jwt", "token"],
      [
        section(
          "Choose a scheme",
          [
            "Open Auth in the Request Panel and select a scheme. Credentials belong to the request and may use {{environment variables}}.",
          ],
          [
            "Bearer, JWT Bearer, and OAuth 2.0 send Authorization: Bearer.",
            "Basic Auth encodes username and password in Authorization: Basic.",
            "API Key can be added to a header or query parameter.",
            "Digest Auth answers a WWW-Authenticate: Digest challenge and retries the request.",
            "OAuth 1.0, Hawk, AWS Signature, NTLM, and EdgeGrid expose configuration fields; validate them against the provider sandbox.",
          ],
        ),
        section("Precedence and visibility", [
          "Auth generates Authorization or API-key values during request preparation. Generated auth rows are locked in Headers to keep the form and outgoing request consistent.",
        ]),
        section("Credential safety", [], [], [], {
          kind: "warning",
          title: "Treat credentials as secrets",
          content:
            "Credentials are kept in local application state and may appear in saved requests or history. Do not share files containing real secrets.",
        }),
      ],
    ),
    "headers-cookies": page(
      "Generated headers and cookies",
      "HTTP calls",
      "Inspect per-request defaults and manage the local cookie jar.",
      [
        "headers",
        "Host",
        "User-Agent",
        "Accept",
        "Accept-Encoding",
        "cookies",
        "Set-Cookie",
      ],
      [
        section(
          "Generated headers",
          [
            "In Headers, choose Show generated headers to inspect hidden defaults. Editable values are stored with the request.",
          ],
          [
            "Host is derived from the URL and can be overridden; the generated value tracks URL changes until edited.",
            "User-Agent, Accept, and Accept-Encoding can be enabled, edited, or disabled.",
            "Content-Type and Content-Length appear when a request has a body.",
            "Connection, Content-Length, and Transfer-Encoding are transport-managed and are not sent as manual overrides.",
            "The HTTP client negotiates gzip, deflate, and Brotli decompression.",
          ],
          [],
          {
            kind: "note",
            title: "Transport ownership",
            content:
              "Host, Connection, and Content-Length are shown for inspection, but the HTTP transport takes precedence when constructing a valid request.",
          },
        ),
        section(
          "Capture and send cookies",
          [
            "Cookie Manager stores each Set-Cookie value. Compatible cookies are attached to later requests according to URL origin, domain, path, and security.",
          ],
          [],
          [
            "Send a request that returns Set-Cookie.",
            "Open Cookie Manager from the cookie icon or Requests menu.",
            "Inspect the domain and attributes.",
            "Send another matching request and verify its Cookie header at the server.",
          ],
        ),
        section(
          "Cookie attributes",
          [],
          [
            "Domain, Path, Expires, and Max-Age control scope and lifetime.",
            "Secure cookies are sent only over HTTPS; HttpOnly and SameSite are retained for inspection.",
            "Max-Age=0 and expired cookies are removed.",
            "The local cookie jar is not included in workspace, request, or environment exports.",
          ],
        ),
      ],
    ),
    environments: page(
      "Environments and variables",
      "Data and organization",
      "Keep base URLs and values per environment without duplicating requests.",
      ["environment", "variables", "baseUrl", "placeholder", "pre-request"],
      [
        section("Environment menu and selection", [
          "Use the header menu or shortcuts to create, add variables, navigate, import, export and delete. macOS and Windows also provide native menus. Escape or an outside click closes the menu.",
          "No Environment is a persisted empty selection. Next selects the first environment from this state; Previous does nothing. Navigation stops at list boundaries without wrapping.",
          "Environment names are unique ignoring case and surrounding whitespace. Add Variable preselects the active target and rejects an existing trimmed, case-sensitive key in that environment with a red error and disabled confirmation; it never silently overwrites the value.",
          "Import asks for a unique new name on conflict. Cancelling or closing imports nothing. Exporting a chosen environment preserves selection. Deleting the active one selects No Environment; deleting another preserves selection, after an irreversible-action confirmation.",
        ]),
        section(
          "Create an environment",
          [],
          [],
          [
            "Open Environments in the header or sidebar.",
            "Create a named environment, such as Development, Staging, or Production.",
            "Add variables with a key, value, and enabled state.",
            "Select the active environment in the header or footer.",
          ],
        ),
        section(
          "Use variables",
          [
            "Write {{key}} in URLs, queries, headers, authentication, bodies, and scripts. Enabled variables from the active environment are resolved before sending.",
          ],
          [],
          [],
          {
            kind: "warning",
            title: "Export values",
            content:
              "When saving a request, choose whether to preserve placeholders or replace them with current environment values.",
          },
        ),
        section("Scripts and .cenv files", [
          "Pre-request and test scripts can read or update environment variables. Importing or exporting .cenv files manages one environment; autosave is asked per imported source file.",
        ]),
      ],
    ),
    workspaces: page(
      "Workspaces and collection",
      "Data and organization",
      "Organize saved requests, folders, environments, and flows by project.",
      ["workspace", "collection", "folder", ".cwsk", "autosave"],
      [
        section("Workspace menu and selection", [
          "Use the header Workspace menu to create, import, navigate, export or delete. Desktop also supports cloning from Git; macOS and Windows provide the native menu.",
          "Names must be unique, ignoring case and surrounding whitespace. Git clone validates the parent directory, platform-specific folder name and nonempty destinations before allowing creation.",
          "No Workspace is a persisted empty selection. Next selects the first workspace from this state; next/previous never wrap. Deleting the active workspace selects No Workspace, while deleting another preserves selection. The last workspace cannot be deleted.",
          "Export workspace... includes the chosen workspace's own environments without changing selection. Escape or outside click closes the menu; full names remain available at narrow widths.",
        ]),
        section(
          "Workspace structure",
          [
            "A workspace groups saved requests, folders, related environments, and flows. Use the left collection panel to create, open, move, and organize requests and folders.",
          ],
          [
            "Use context menus for folder and request actions.",
            "Drag items to reorder them or move them between folders.",
            "Save a tab to the collection to reuse it in flows.",
            "Edits to an open saved request synchronize with its collection item.",
          ],
        ),
        section(
          "Import and export .cwsk",
          [
            "Import creates a workspace copy in Carteiro. You choose whether changes should autosave to the source file or remain only in application memory.",
          ],
          [
            "With autosave enabled, edits to requests, folders, environments, or flows write the full workspace file.",
            "A short debounce batches rapid changes.",
            "Export creates a separate workspace snapshot.",
            "The cookie jar is never included in workspace exports.",
          ],
          [],
          {
            kind: "warning",
            title: "Direct file updates",
            content:
              "Enable autosave only when you want the original file updated. Keep a backup of important workspace files.",
          },
        ),
        section("Local persistence", [
          "Application workspaces are stored locally and their project files are maintained in a local folder. Ordinary imported .cwsk files still use the source-file autosave choice.",
        ]),
        section(
          "Git and workspace files",
          [
            "Open Git in the sidebar to see changes, the current branch, and recent commits. Each workspace has its own project folder and Git repository configuration. If that folder is not yet a Git repository, the sidebar shows this state and offers a button to initialize one; a repository in an ancestor folder is not treated as the workspace repository.",
          ],
          [
            "The project contains workspace.cwsk as a manifest, one .creq per request, one .cenv per environment, and one .cflow per flow.",
            "Carteiro synchronizes workspace edits to these files and reloads data after Git operations that may update the working tree.",
            "When a Git repository is connected, use the sidebar Explorer to create, copy, cut, paste, rename, and delete files. Opening a file starts an editor with autosave; changes to workspace.cwsk, .creq, .cenv, and .cflow files are reloaded into the workspace.",
            "Choose Workspaces → Create Workspace from Git... to clone a repository into a selected folder. If there is no workspace.cwsk, Carteiro creates a manifest and preserves the other cloned files.",
            "Use the controls to stage/unstage individual files, commit, fetch, pull, and push. View the commit graph and ahead/behind status, switch between local/remote branches, and browse repository files. Additional Git commands run inside the workspace folder.",
            "When a remote is configured, Carteiro fetches when the Git tab opens/refreshes and every two minutes while it remains open.",
            "In a Workspace synchronized with a Git repository, CARTEIRO-README.md is generated and kept up to date with the public Carteiro repository link and workspace file list. It appears at the Collection root only when Git is configured, project synchronization has completed, and the file exists; an existing README.md is preserved.",
            ".cenv files are stored locally and ignored by Git by default; the manifest references them without containing variable values.",
          ],
          [],
          {
            kind: "warning",
            title: "Environments and credentials",
            content:
              "Git ignores .cenv files by default. Explicit commands such as git add -f can include them; review staged files before committing.",
          },
        ),
      ],
    ),
    flows: page(
      "Flows and automation",
      "Automation",
      "Chain collection requests, add delays and repeats, and inspect each result.",
      ["flow", "steps", "repeat", "delay", "pre-request", "tests", ".cflw"],
      [
        section(
          "Build and run a flow",
          [],
          [],
          [
            "Open Flows and create a flow in the active workspace.",
            "Add steps and associate each with a saved collection request.",
            "Set per-step delay, global delay, or repeat count as needed.",
            "Run the flow; use Hold/Resume or Stop during execution.",
            "Inspect status, duration, tests, and response files per step.",
          ],
        ),
        section("Scripts per step", [
          "Each step can define a pre-request script and a test script. The pre-request script runs before sending; tests receive that step's response.",
        ]),
        section(
          "Responses and files",
          [
            "Flow responses retain binary payloads. Images and PDFs can preview inline where supported, and each step has its own download button.",
          ],
          [],
          [],
          {
            kind: "note",
            title: "Shared cookies",
            content:
              "The application cookie jar is shared. A step can capture Set-Cookie for a compatible later step.",
          },
        ),
        section(
          "Flow files and results",
          [],
          [
            "Import and export flows as .cflw files.",
            "Exports can preserve environment placeholders or replace them with current values.",
            "Save run results separately as JSON.",
            "An imported flow file updates only when autosave was enabled for it.",
          ],
        ),
      ],
    ),
    history: page(
      "Request history",
      "Automation",
      "Reopen previous calls and remove entries you no longer need.",
      ["history", "reopen", "status", "duration", "clear"],
      [
        section("Recorded information", [
          "After a send, history stores method, URL, title, timestamp, status and duration when available, plus request data needed to reopen the call.",
        ]),
        section(
          "Reopen and manage",
          [],
          [
            "Select an item in the History panel to reopen its request.",
            "Remove individual entries with their item action.",
            "Clear the full history from the History menu.",
            "Recent history can also appear in the native application menu.",
          ],
          [],
          {
            kind: "warning",
            title: "Sensitive data",
            content:
              "History is local storage and may contain URLs, headers, or request values. Avoid real secrets in profiles or shared logs.",
          },
        ),
      ],
    ),
    files: page(
      "Files, autosave, and downloads",
      "Data and organization",
      "Understand supported file formats, autosave choices, and response downloads.",
      ["file", ".creq", ".cwsk", ".cenv", ".cflw", "autosave", "download"],
      [
        section(
          "Carteiro formats",
          [],
          [
            ".creq: one or more HTTP requests.",
            ".cwsk: workspace, folders, requests, environments, and flows.",
            ".cenv: one environment and its variables.",
            ".cflw: a flow and its steps.",
          ],
        ),
        section(
          "Autosave for opened files",
          [
            "Opening a supported file prompts you to enable autosave to that source or keep edits in memory only.",
          ],
          [
            "The footer lists open files and their current save state.",
            "It shows the last successful save time.",
            "Editing any request, environment, or flow in an autosaved workspace writes the whole .cwsk.",
            "Exporting through a Save dialog creates a new file; it does not silently replace another open file.",
          ],
        ),
        section(
          "Download responses",
          [
            "Binary response bytes are preserved. Desktop downloads use a save dialog; browser preview downloads use the browser download mechanism.",
          ],
          [
            "Content-Disposition filename is preferred.",
            "If absent, the extension is derived from Content-Type.",
            "Text responses can also be downloaded.",
            "Flow results provide downloads per step.",
          ],
        ),
        section(
          "Import APIs and document them with OpenAPI",
          [
            "Use File > Import OpenAPI contract to import JSON or YAML files using OpenAPI 3.0 or 3.1. Operations are organized by tags in a new workspace.",
            "The request panel's Documentation tab displays the OpenAPI operation's description, parameters, body, and responses. Validate contract in that tab checks required parameters and parameter/body schemas. Requests without a contract also have a Documentation tab summarizing their current settings without parameter or authentication values. When you import a contract with the same title again, you can update matching operations while preserving local values and scripts.",
          ],
          [
            "Path parameters appear under Params and are substituted into the URL before sending.",
            "Use File > Export OpenAPI documentation to save the active workspace contract. The format follows the selected filename extension: .json for JSON, .yaml or .yml for YAML. Desktop, including macOS, uses native file dialogs; cancelling does not change the workspace or write files.",
            "If examples look like credentials, Carteiro asks before importing or exporting them; without consent, detected sensitive values are removed.",
          ],
        ),
      ],
    ),
    "code-snippets": page(
      "Code snippets",
      "Tools",
      "Generate integration examples from the active request.",
      ["code", "snippet", "cURL", "Fetch", "Axios", "Python"],
      [
        section(
          "Generate a snippet",
          [],
          [],
          [
            "Open a request.",
            "Open the Code panel on the right.",
            "Choose cURL, JavaScript Fetch, JavaScript Axios, or Python Requests.",
            "Copy the generated example into your client or documentation.",
          ],
        ),
        section(
          "Placeholders and resolved values",
          [
            "Replace Variables with its values controls whether snippets keep {{placeholders}} or use values from the active environment.",
          ],
          [],
          [],
          {
            kind: "warning",
            title: "Review secrets",
            content:
              "Snippets can contain tokens, API keys, or environment data. Inspect them before sharing or committing.",
          },
        ),
        section(
          "Limitations",
          [],
          [
            "Snippets include supported request URL, method, headers, authentication, and body.",
            "The local cookie jar is not exported as browser credentials.",
            "Review client-specific body serialization and options before production use.",
          ],
        ),
      ],
    ),
    preferences: page(
      "Interface and preferences",
      "Reference",
      "Customize appearance, language, and menus without changing open requests.",
      ["preferences", "theme", "dark", "light", "language", "fullscreen"],
      [
        section(
          "Themes and language",
          [
            "Use View in the header or the footer controls to choose a theme and change the interface language. Preferences are stored locally.",
          ],
          [
            "Light themes: Light Mode default, Light Monochrome, Light Pastel, Catppuccin Latte, and VS Code Light.",
            "Dark themes: Dark Mode default, Dark Monochrome, Dark Pastel, Catppuccin Frappe, Catppuccin Macchiato, Catppuccin Mocha, Nord, and VS Code Dark.",
            "System follows the operating system's appearance preference.",
            "In Settings > Appearance, choose an interface icon package from the selector and see examples alongside it. It applies immediately and is stored locally; flags and brand images are unchanged.",
            "For a retro look, try Pixelarticons or with icons Retro. Some symbols use the closest available equivalent in the package.",
            "Tango Icon Theme, Oxygen (KDE), and GNOME Icon Theme use original icons from their respective projects; where no equivalent exists, Carteiro retains the Phosphor icon.",
            "Windows 95 Classic + Pixelarticons combines Windows 95-inspired icons with pixel-art alternatives for other actions.",
          ],
        ),
        section(
          "Menus and commands",
          [],
          [
            "The Carteiro menu contains About and Documentation.",
            "Domain menus group request, workspace, environment, flow, and history commands.",
            "On desktop, supported commands show Cmd/Ctrl shortcuts.",
            "The native Window menu includes Documentation, minimize, and close-window commands.",
          ],
        ),
        section("Panels", [
          "Collapse the left sidebar when you need room. The Code panel generates snippets for the active request. The status bar includes a Dev Tools button that opens Terminal, Performance, and Console.",
        ]),
        section("Terminal, Performance, and Console", [
          "Open Dev Tools from the status bar. Its tabs provide interactive Terminal sessions, application Performance metrics, and the Console for Post-response script logs. Filter messages or clear the session log history.",
          "Terminal can start multiple interactive operating-system shell sessions, switch between them, and close them; closing a session terminates its process. Commands run with the current account's permissions. The feature is available in the desktop app, and in-memory sessions are not restored after restarting the app.",
        ]),
      ],
    ),
    "scripts-overview": page(
      "Request scripts",
      "HTTP calls",
      "Understand the Script tab, execution timing, and how scripts differ from Tests.",
      ["scripts", "pre-request", "post-response", "post-request", "tests", "assertions"],
      [
        section("One tab, two execution phases", [
          "The Request Panel's Script tab groups two independent scripts. Select Pre-request or Post-response; each keeps its own source code.",
        ], [
          "Pre-request runs before the HTTP request is prepared and sent.",
          "Post-response runs when an HTTP response arrives, including error statuses such as 404 or 500.",
          "Tests remains a separate tab for named test() and expect() assertions.",
        ]),
        section("Choose by timing and purpose", [], [], [
          "Use Pre-request to prepare values or update environment variables before sending.",
          "Use Post-response to inspect a response, make direct assertions, update variables, and write logs.",
          "Use Tests to group named checks and see each test's pass/fail result.",
        ]),
        section("Persistence", [
          "All three scripts are saved with the request in .creq files, tabs, and collection items. Execution results are not persisted.",
        ]),
      ],
    ),
    "pre-request-scripts": page(
      "Pre-request scripts",
      "HTTP calls",
      "Prepare a request and update variables before sending with ct.env.",
      ["pre-request", "ct.env", "variables", "request preparation"],
      [
        section("Run before sending", [
          "Open Request Panel > Script and select Pre-request. The script runs before variables are resolved in the URL, parameters, headers, authentication, and body.",
          "The ct.env object provides get(key) and set(key, value) for the active environment. Updated values are available to the current request and later requests.",
        ]),
        {
          title: "Example",
          code: [
            {
              language: "JavaScript",
              content:
                'ct.env.set("postId", "1");\nct.env.set("requestSource", "carteiro-docs");',
            },
            {
              language: "Request URL",
              content:
                "https://jsonplaceholder.typicode.com/posts/{{postId}}?source={{requestSource}}",
            },
          ],
        },
        section("Failures and scope", [], [
          "If the script throws an exception, the request is not sent and the error is shown.",
          "The script is synchronous and does not receive response because no response exists yet.",
          "Scripts execute JavaScript inside the application; only run code you trust.",
        ]),
      ],
    ),
    "post-response-and-tests": page(
      "Post-response scripts, Tests, and logs",
      "HTTP calls",
      "Validate responses with post-response scripts or Tests, then inspect logs in Dev Tools Console.",
      ["post-response", "post-request", "tests", "response.json", "assert", "expect", "console", "logs"],
      [
        section("Post-response script", [
          "In Request Panel > Script, select Post-response. The context includes response, ct.env, assert(), expect(), and console. Use response.json() to parse a JSON body.",
        ], [
          "Runs after an HTTP response regardless of whether its status is 2xx.",
          "Run script executes the script again against the current response.",
          "Assertions, duration, errors, and logs appear in the Response Panel's Script Output tab.",
        ]),
        {
          title: "Example",
          code: [{
            language: "JavaScript",
            content:
              'const post = response.json();\nassert(response.status === 200, "HTTP status is 200");\nassert(post.id === 1, "Post ID is 1");\nconsole.log("Post title:", post.title);',
          }],
        },
        section("Tests is separate", [
          "The Tests tab uses test(name, callback) for independent named checks. expect(value) provides matchers; a failure in one test does not prevent the others from running.",
        ]),
        section("Inspect and clear logs", [], [], [
          "Open Dev Tools from the status bar.",
          "Select Console to see messages from Post-response scripts.",
          "Use the filter button to search message text or request name.",
          "Use Clear console to remove the session's log history.",
        ], {
          kind: "note",
          title: "Separate outputs",
          content:
            "Script Output shows assertions, errors, and duration for one execution. Dev Tools > Console aggregates log messages from multiple executions.",
        }),
      ],
    ),
    security: page(
      "Privacy and security",
      "Reference",
      "Understand where credentials and data are kept and how to reduce exposure.",
      [
        "privacy",
        "security",
        "credentials",
        "token",
        "cookie",
        "localStorage",
        "TLS",
      ],
      [
        section(
          "Local storage",
          [],
          [
            "Tabs, workspaces, environments, history, and the cookie jar are stored locally.",
            "Cookie data is not automatically exported into .cwsk.",
            "Files with autosave enabled are written directly to their selected source path.",
            "The web preview uses browser storage; the desktop app uses its WebView profile storage.",
          ],
        ),
        section(
          "Recommended practices",
          [],
          [],
          [
            "Use separate environments for development, staging, and production.",
            "Prefer short-lived credentials with the minimum required scope.",
            "Review .creq and .cwsk files before sharing them.",
            "Use HTTPS and a controlled sandbox for examples.",
            "Clear test cookies, history, and tokens when finished.",
          ],
        ),
        section("Client boundaries", [
          "Carteiro is an API client, not a secret vault or isolated browser. Security also depends on the local profile, exported files, and the endpoints you access.",
        ]),
      ],
    ),
    troubleshooting: page(
      "Troubleshooting",
      "Reference",
      "Diagnose transport, variable, file, cookie, and preview issues.",
      [
        "error",
        "troubleshooting",
        "TLS",
        "timeout",
        "variable",
        "cookie",
        "PDF",
        "preview",
        "autosave",
      ],
      [
        section(
          "A request fails before a status is returned",
          [],
          [
            "Check the URL scheme, hostname, and final URL after variable resolution.",
            "Confirm network access and a valid TLS certificate.",
            "Review manual Host, Accept-Encoding, or Content-Length headers; transport-managed conflicts are filtered.",
            "Inspect the response error and the method/URL used.",
          ],
        ),
        section(
          "A variable was not resolved",
          [],
          [
            "Confirm the correct environment is active.",
            "Check exact key spelling, enabled state, and {{variable}} syntax.",
            "Variables in headers, URL, body, and auth are resolved before sending.",
            "Review pre-request scripts that may update environment values.",
          ],
        ),
        section(
          "Cookies or previews are missing",
          [],
          [],
          [
            "Confirm the response contains Set-Cookie or the expected Content-Type.",
            "Check cookie domain, path, expiry, Secure, and enabled state.",
            "Secure cookies require HTTPS; expired cookies are removed.",
            "PDF preview depends on WebView support; use Download if needed.",
            "For binary responses, inspect MIME and byte size before downloading.",
          ],
        ),
        section(
          "Autosave did not update a file",
          [],
          [
            "Check the footer state: Auto-save or Memory only.",
            "Wait for pending/writing to finish and check the last-saved time.",
            "Confirm write permission and that the file is not read-only.",
            "An autosaved workspace is rewritten after edits to any child request, environment, or flow.",
          ],
        ),
      ],
    ),
  },
};
