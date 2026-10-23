# Carteiro

<p align="center">
  <img src="carteiro-wordmark.png" alt="Carteiro" width="400" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Status-Em%20desenvolvimento-orange?logo=githubactions&logoColor=white" alt="Em desenvolvimento" />
  <img src="https://img.shields.io/badge/Version-1.4.0-blue?logo=semver&logoColor=white" alt="Versão 1.4.0" />
  <img src="https://img.shields.io/badge/Vue-3-4FC08D?logo=vue.js&logoColor=white" alt="Vue 3" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white" alt="Tauri 2" />
  <img src="https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white" alt="Vite" />
</p>

O Carteiro é um cliente de APIs com aplicação desktop para Windows, macOS e Linux e uma versão web inicial. A interface Vue 3 é compartilhada: no desktop, Tauri 2 e Rust fornecem transporte HTTP e integrações nativas; na web, as chamadas partem diretamente do navegador do usuário. O suporte completo a HTTP, WebSocket, Socket.IO, GraphQL, gRPC, MQTT e EventStream (SSE) continua na versão desktop, sujeito aos requisitos de cada protocolo.

<!-- test-dashboard:start -->
## Painel de testes automatizados

Atualizado em 2026-10-23T04:40:05.296Z. Gerado a partir dos relatórios JSON em `tests-carteiro/` e dos dados publicados para sistemas/plataformas sem relatórios locais (**207 relatórios**).

**Etapas aprovadas: 100.0%** (5865/5865) · **Execuções aprovadas: 100.0%** (207/207) · 0 execuções com falha · 0 interrompidas · 0 em andamento.

> A porcentagem de etapas mede somente os passos explicitamente registrados nos relatórios; não representa cobertura de código. A taxa de execuções considera apenas execuções concluídas (aprovadas ou com falha).
> Cada suíte/alvo/cenário aparece uma vez por sistema/plataforma, com o resultado mais recente; novas rodadas, tags ou versões atualizam o teste existente.

| Sistema / Plataforma | Relatórios | Aprovados | Com falha | Interrompidos | Em andamento | Etapas aprovadas | Etapas com falha | Detalhes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| macOS / nativo | 51 | 51 | 0 | 0 | 0 | 1177 | 0 | [resumos](docs/markdown/testing/coverage/macos/summary.md) · [passos](docs/markdown/testing/coverage/macos/steps.md) |
| Linux / nativo | 42 | 42 | 0 | 0 | 0 | 1101 | 0 | [resumos](docs/markdown/testing/coverage/linux/summary.md) · [passos](docs/markdown/testing/coverage/linux/steps.md) |
| Linux / WSL Ubuntu | 39 | 39 | 0 | 0 | 0 | 958 | 0 | [resumos](docs/markdown/testing/coverage/linux-wsl-ubuntu/summary.md) · [passos](docs/markdown/testing/coverage/linux-wsl-ubuntu/steps.md) |
| Linux / WSL Arch Linux | 29 | 29 | 0 | 0 | 0 | 938 | 0 | [resumos](docs/markdown/testing/coverage/linux-wsl-arch/summary.md) · [passos](docs/markdown/testing/coverage/linux-wsl-arch/steps.md) |
| Windows / nativo | 46 | 46 | 0 | 0 | 0 | 1691 | 0 | [resumos](docs/markdown/testing/coverage/windows/summary.md) · [passos](docs/markdown/testing/coverage/windows/steps.md) |
<!-- test-dashboard:end -->

## Novidades da versão 1.4.0

Consolidação das alterações após o commit `59926ef`, até a preparação desta versão em 17 de outubro de 2026:

- **Exemplos baixáveis revisados**: Workspaces autocontidos com requests, ambientes e Flows; correções de URLs, queries GraphQL, mensagens WebSocket/Socket.IO e configurações de MQTT/SSE. Exemplos HTTP usam valores concretos e removem headers automáticos obsoletos; o workspace de Flow Runner inclui ambos os Flows. Download e abertura validam o conteúdo; abrir uma cópia de Flow resolve suas dependências.
- **Importação de código de requisição**: parser ampliado para snippets cURL, Fetch, Axios, Python requests, PHP cURL e Go, incluindo variáveis, objetos de headers/body, JSON e formulários. Adicionado um Workspace com 20 exemplos de colagem e testes dos métodos, URLs, headers e corpos resultantes.
- **Abas mais robustas**: correções do dimensionamento e overflow da TabBar, apresentação dos badges por protocolo e tratamento defensivo dos tipos. Arraste, rolagem, renomeação, menus, progresso e proteção de abas auxiliares foram preservados e cobertos por testes.
- **Inicialização com identidade visual**: tela de carregamento desktop com progresso, texto localizado, wordmark apropriado ao tema e transição para a aplicação; coordenação da restauração de sessões e inicialização dos listeners. A web continua sem exigir o carregamento nativo.
- **Documentação ampliada**: artigos de Git e Explorer, guia das 13 paletas e modo Automático com ilustrações, documentação dos exemplos de colagem e instruções dos novos testes. Catálogo Downloadables mantém abertura de cópias, cancelamento e salvamento; notas de versão continuam na aba DOC reutilizável.
- **Menus e atalhos consistentes**: Sobre, Documentação e Notas da versão agrupados no menu Carteiro das plataformas desktop; Notas da versão recebe `Ctrl/Cmd+Shift+F4`. Atalhos correspondentes também funcionam na web; traduções de menus, testes e carregamento foram complementadas.
- **Estrutura da aplicação desacoplada**: responsabilidades do App distribuídas entre navegação, painéis, ações, inicialização e estado; cabeçalho, barra de abas e status divididos por função. Modais usam uma base compartilhada, com coordenação e especificações centralizadas, preservando conteúdos e fluxos especializados.
- **Painéis menores e focados**: terminal, documentação, editor de Flows, painéis Git, requisição, resposta e configurações foram divididos em componentes e composables. Corrigidos diagnósticos de IDE em terminal, Git, MQTT, exportação e itens de Workspace, além de bindings e referências DOM afetados pelas extrações.
- **Estilos e TypeScript por área**: CSS extraído dos componentes e do tratamento de nomes duplicados para arquivos próprios, mantendo escopo e temas. TypeScript avulso saiu de `components`; `composables`, `utils` e `types` seguem as áreas da aplicação, com imports, lazy loading, testes e mapa de fontes atualizados.
- **Módulos extensos divididos**: geração/parser de código, execução de Flows e transportes, sessões/importação/exportação de arquivos, persistência de Workspaces, navegação de abas e integração Git agora têm responsabilidades separadas. Nenhum módulo em `composables`, `utils` ou `types` ultrapassa 310 linhas nesta entrega; APIs públicas e estado singleton foram preservados.
- **Testes automatizados ampliados**: executores para Sobre, Documentação e Downloadables em web/desktop, incluindo automação nativa no macOS e WebDriver no Windows; regressão combinada, cenários sorteados, pesquisa e verificação de conteúdo. Testes Chromium cobrem painéis, temas, atalhos, arquivos, Flows e Git com IO simulado. Validação da entrega: 123 testes aprovados, regressão web e 1.464 saídas de geração de código idênticas às anteriores.
- **Versão centralizada**: `package.json` é a fonte da versão; `pnpm sync:version` sincroniza Cargo e indicadores atuais do README, Vite injeta a versão da interface e Tauri referencia o manifesto npm. O fluxo de publicação do README também executa a sincronização; TypeScript foi incluído nas ferramentas de desenvolvimento.

A versão web continua inicial, com as restrições de CORS e integrações nativas já documentadas. Esta atualização não implica publicação, tag, deploy ou release no GitHub.

## Novidades da versão 1.3.0

Apanhado dos commits e alterações locais após `99add34`, preservando as integrações desktop e especializando os recursos web:

- **Downloadables corrigidos**: todos os exemplos da pasta `docs` ficam disponíveis para download e abertura; Workspaces são autocontidos, com requests, ambientes e Flows. Corrigidos os antigos rascunhos GraphQL, URL WebSocket, payloads e headers automáticos obsoletos. Exemplos HTTP individuais usam valores concretos; abrir um Flow da documentação importa suas dependências quando necessário. CORS, serviços com autenticação e protocolos exclusivos do desktop continuam explicitamente documentados.
- **Arquivos no navegador**: adaptador compartilhado para abrir/importar e salvar/exportar requisições `.creq`, Workspaces `.cwsk`, ambientes `.cenv`, Flows `.cflw`/`.cflow`, resultados e exemplos da documentação. Desktop continua usando os diálogos e o sistema de arquivos do Tauri; web não depende de Rust.
- **Autosave e recuperação com permissão**: File System Access API permite gravar no arquivo original mediante autorização explícita. Handles são armazenados no IndexedDB para recuperar o vínculo; acesso expirado ou negado gera aviso de reabertura. Sem suporte à API, a importação cria uma cópia e o salvamento manual baixa um arquivo, sem prometer autosave na origem.
- **Exportação em lote e pastas de Workspace**: em navegadores compatíveis, exportação individual para uma pasta com nomes exclusivos; nos demais, download de um único `.creq` com várias requisições. Manifestos `projectVersion: 1` importam requests, ambientes e Flows ao selecionar a pasta completa. A web importa uma cópia e não sincroniza ou exclui arquivos da pasta original.
- **Limites e erros claros**: caminhos desktop não são usados na web, arquivos de requisição inválidos são rejeitados e referências ausentes em projetos web geram erro. Resultados/exportações de Flow notificam falhas. Git, clone e Explorer de repositórios informam que ainda são exclusivos do desktop, sem tentar executar comandos Rust.
- **Variáveis em todos os campos de requisição**: URL, params, headers, auth, body, scripts, Flows e editores de protocolos compartilham validação reativa. Referências habilitadas e preenchidas no ambiente selecionado ficam azuis; ausentes, desabilitadas, vazias ou só com espaços ficam vermelhas. Corrigidos o uso do ambiente selecionado no cabeçalho e os estilos dos temas que ocultavam a camada colorida; senhas permanecem mascaradas.
- **Editores combinando com o tema**: Monaco de requisições, Flows, protocolos, Markdown, arquivos Git e diffs acompanha as 13 paletas do app, incluindo fundo, texto, seleção, sugestões, tooltips e diferenças. Trocar o tema atualiza abas abertas sem modificar o código ou remover o destaque das variáveis.
- **Light Pastel legível**: corrigidos texto, ícones e atalhos no hover/foco dos menus claros. Contraste de hover verificado nos cinco temas claros; Light Pastel apresentou 9,53:1.
- **Logo como favicon**: PNG 32×32 da logo com uma única declaração de favicon e URL com hash no build; `.ico` disponibilizado na raiz e logo para dispositivos Apple. O Safari pode manter seu cache do favicon anterior; a atualização visual não foi confirmada nele.
- **Debug multiplataforma no VS Code**: formato de configuração corrigido e CodeLLDB recomendado; Windows e Linux/WSL usam binários e diretórios Cargo separados. Web/desktop usam `5173`/`1420` no macOS e Windows, `5174`/`1430` no Linux/WSL, com `TAURI_DEV_PORT` para configurar o Vite e configuração Tauri específica do Linux.
- **Ciclo de vida do Vite controlado**: tarefas executam o servidor em primeiro plano, aguardam o sinal de prontidão e encerram apenas sua própria instância por socket/pipe, substituindo inicialização desvinculada e encerramento genérico de processos. No Linux/WSL, shell interativo carrega o NVM; portas ocupadas continuam gerando erro explícito.
- **Metadados e manutenção**: `Cargo.lock` deixou de ser versionado e passou ao ignore; versão 1.3.0 em npm, Cargo, Tauri, Sobre, User-Agent desktop e notas acessíveis em Carteiro → Notas da versão, na aba DOC. Hospedagem permanece estática, sem proxy de APIs ou credenciais.

## Novidades da versão 1.2.0

Apanhado das alterações após o commit `3272edf`, incluindo as mudanças desta versão:

- **Web inicial, sem backend de API**: transporte HTTP por Fetch, compartilhado com o envio HTTP e HTTP/GraphQL dos Flows; no desktop, o adaptador usa Rust. Timeout, limite de resposta, respostas binárias e formato de resposta comum preservam o reaproveitamento da interface.
- **Limitações explícitas do navegador**: CORS e cookies com credenciais são respeitados; headers proibidos e opções nativas incompatíveis não são silenciosamente ignorados. O gerenciador de cookies web permanece visível com aviso, sem edição.
- **Identidade e menus web**: título e favicon do Carteiro, Documentação e Notas de versão no menu Carteiro; controles de janela, Sair e sua divisória ficam restritos ao desktop.
- **Dev Tools**: o menu Visualizar e o menu Tauri abrem o painel integrado, preservando a aba selecionada. Na web há Console, Saída do Git e Performance com armazenamento/cache e tempo da página; não há execução de shell ou métricas nativas.
- **Collection em lote**: salve todas as abas de requisição não vinculadas na raiz do workspace ativo, sem duplicar itens ou incluir Flows, configurações e editores Git. Protocolos e configurações são mantidos e IDs são únicos. A exportação desktop para pasta continua separada, com tradução corrigida.
- **Git desktop ampliado**: histórico geral e por arquivo em abas, filtros por branch/autor/texto, arquivos alterados agrupados com estatísticas e diffs entre commits; seleção múltipla para stage/unstage, ações de commit/amend/sincronização e menus para branches, remotes, stash e tags.
- **Saída Git e integração visual**: logs com níveis, busca, limpeza e rolagem automática em Dev Tools; indicação da branch na barra de status e melhorias de navegação entre arquivos, histórico e diffs.
- **Ajustes multiplataforma**: cabeçalho responsivo no Linux, arraste da janela pelo logo ao manter pressionado no macOS, correções de tipos/chaves Vue no Windows e avisos condicionais de Rust; exclusão de ambientes sincronizada com os Workspaces.
- **Organização e desempenho**: composable de redimensionamento, componentes pesados e idiomas carregados sob demanda, remoção de código/imports/CSS sem uso e da dependência/permissão Tauri opener. O bundle inicial foi reduzido e deixou de gerar o aviso de chunk acima do limite do Vite.
- **Desenvolvimento paralelo**: configurações VS Code para desktop, web e ambos juntos, com portas separadas (`1420` e `5173`).

## Versão web inicial: escopo e limitações

O serviço de hospedagem serve somente arquivos estáticos. Requisições e credenciais não passam por um proxy ou backend do Carteiro; vão do navegador ao destino indicado. Os dados do app continuam no perfil local do navegador.

| Recurso                                                | Desktop                         | Web 1.4.0                                              |
| ------------------------------------------------------ | ------------------------------- | ------------------------------------------------------ |
| HTTP e HTTP/GraphQL em Flows                           | Transporte Rust                 | Fetch direto, sujeito a CORS                           |
| Cookies                                                | Cookie jar editável             | Gerenciados pelo navegador, com `credentials: include` |
| Timeout, limite de resposta e binários                 | Disponíveis                     | Disponíveis no adaptador HTTP                          |
| Proxy, CA/mTLS, desligar SSL, Digest e forçar HTTP/1.1 | Disponíveis                     | Opções rejeitadas pelo adaptador; use desktop          |
| Terminal e controles de janela                         | Disponíveis                     | Ocultos; Console de logs no lugar do shell             |
| Performance                                            | RAM, CPU, PID e métricas locais | Armazenamento/cache estimado e tempo da página         |
| Collection em lote, documentação, temas e idiomas      | Disponíveis                     | Compartilhados                                         |
| Arquivos Carteiro e resultados                         | Seletores nativos e autosave    | Seletores web, autosave autorizado ou download         |
| Importação de pasta com manifesto Workspace            | Disponível                      | Seleção da pasta e importação de cópia                 |
| Git e Explorer de repositório                          | Disponíveis                     | Ainda exclusivos do desktop                            |
| gRPC                                                   | Cliente Rust                    | Não suportado; Flows informam a limitação              |

O destino deve permitir a origem da aplicação em CORS, inclusive credenciais quando usadas. Cookies continuam sujeitos a SameSite e bloqueios de cookies de terceiros. O navegador controla a versão HTTP, TLS e headers como Host e User-Agent; headers automáticos gerenciados pelo navegador não são enviados manualmente. Respostas só expõem os headers autorizados por CORS; `Set-Cookie` não pode ser lido pelo app.

Arquivos `.creq`, `.cwsk`, `.cenv`, `.cflw` e `.cflow` usam um adaptador compartilhado. Quando o navegador oferece File System Access API (em contexto seguro), o salvamento automático exige autorização explícita de escrita. Referências aos arquivos ficam no IndexedDB para recuperação; se o acesso expirar, a aplicação informa que é necessário reabrir o arquivo. Sem essa API, arquivos importados são cópias: alterações ficam no estado local do app e podem ser baixadas manualmente, sem autosave na origem ou recuperação do vínculo com o arquivo.

Um `.cwsk` com `projectVersion: 1` referencia outros arquivos: selecione também a pasta que contém `workspace.cwsk`. A web importa uma cópia do projeto, sem sincronizar ou excluir arquivos da pasta original. Git web para GitHub/GitLab e o Explorer de repositórios ainda **não foram implementados**; a interface informa essa limitação em vez de chamar Rust. Os painéis de protocolos baseados no navegador dependem das restrições do destino (CORS, WebSocket e conteúdo misto); esta versão não promete paridade completa com o desktop.

## Workspaces com arquivos e Git (desktop)

Cada Workspace possui uma pasta de projeto local e mantém um manifesto `.cwsk`, arquivos `.creq` individuais em `requests/`, ambientes `.cenv` em `environments/` e flows `.cflow` em `flows/`. A pasta e o repositório Git são configurados individualmente por Workspace. Se ainda não houver um repositório Git nessa pasta, a aba Git informa isso na sidebar e oferece o botão para inicializá-lo; um repositório em uma pasta ancestral não é tratado como o repositório do Workspace.

A aba Git exibe alterações com stage/unstage por arquivo, o grafo de commits e o estado ahead/behind da branch; também permite trocar entre branches locais e remotas, navegar pelos arquivos versionados e abrir arquivos no aplicativo padrão do sistema. Com um remote configurado, o Carteiro executa fetch ao abrir/atualizar a aba e a cada dois minutos enquanto ela estiver aberta. Para operações adicionais, o campo de comando executa argumentos Git dentro da pasta do Workspace, sem passar por um shell.

Em um Workspace sincronizado com um repositório Git, o Carteiro gera e atualiza `CARTEIRO-README.md` com link para este repositório público e a lista de arquivos do Workspace. O item só aparece na raiz da Collection quando o Git está configurado, a sincronização do projeto foi concluída e o arquivo existe; um `README.md` preexistente do usuário não é alterado. Arquivos `.cenv` permanecem no disco, mas são ignorados pelo Git por padrão para reduzir o risco de publicar credenciais; use `git add -f` somente se realmente quiser versioná-los.

Quando o Workspace está conectado a um repositório Git, a sidebar também oferece um Explorer de arquivos com árvore expansível, criação inline e menus de ações. Ele permite criar, copiar, recortar, colar, renomear e excluir arquivos e pastas; abrir um arquivo cria uma aba de editor com salvamento automático. Alterações em `workspace.cwsk`, `.creq`, `.cenv` e `.cflow` são recarregadas no estado da aplicação depois de salvas. Use **Workspaces → Criar Workspace a partir do Git...** (atalho `Ctrl/Cmd+Shift+G`) para clonar um repositório em uma pasta escolhida; se ele ainda não tiver `workspace.cwsk`, o Carteiro cria o manifesto sem remover os outros arquivos clonados.

O painel Git oferece descarte de alterações por arquivo ou em lote, sempre com confirmação; arquivos rastreados são restaurados e arquivos não rastreados removidos, inclusive em repositórios sem commit inicial. A aba GIT Diff pode alternar entre comparação lado a lado e em linha, e reutiliza uma aba já aberta. `CARTEIRO-README.md` abre em um editor Markdown com pré-visualização.

## Novidades da versão 1.1.0

- **Git por Workspace**: configure ou inicialize um repositório independentemente para cada Workspace. A aba Git exibe alterações, branch, grafo de commits e estado ahead/behind, e oferece stage/unstage, commit, fetch, pull, push, troca/criação de branches e comandos Git.
- **Explorer integrado**: nova aba na sidebar com árvore de arquivos expansível, criação de arquivos e pastas, seleção e indicação de arquivos abertos, além de copiar, recortar, colar, renomear e excluir por menus de ações.
- **Editor de arquivos do repositório**: arquivos abrem em um editor Monaco com salvamento automático. Alterações em `workspace.cwsk`, `.creq`, `.cenv` e `.cflow` são sincronizadas com o Workspace e atualizam o estado Git.
- **Diff e descarte**: comparação em linha ou lado a lado, reutilização da aba de diff existente e descarte individual ou total com confirmação, inclusive antes do primeiro commit.
- **Clone a partir do Git**: crie Workspaces clonando pelo menu Workspaces ou pelo menu Carteiro; quando o repositório não contém `workspace.cwsk`, o Carteiro cria o manifesto e preserva os outros arquivos clonados.
- **README do Workspace**: `CARTEIRO-README.md` permanece na raiz da Collection e abre no editor Markdown com pré-visualização.
- **Correção visual do modal de clone**: fundo opaco com cores do tema, em vez de transparência acidental.
- Versão atualizada para 1.1.0 nos metadados, na janela Sobre, nas notas integradas do menu Carteiro e no User-Agent HTTP.

## Novidades da versão 1.0.11

- **Socket.IO por versão de cliente**: a aba dedicada permite escolher Socket.IO v2, v3 ou v4 e negocia a geração Engine.IO correspondente. O status agora distingue transporte aberto, handshake e conexão do namespace, responde a ping/pong e informa erros de versão, namespace e desconexão. A aba continua sendo exclusivamente Socket.IO; WebSocket Echo permanece na aba WebSocket.
- **Testes públicos Socket.IO documentados com precisão**: os exemplos `.creq` e o workspace `.cwsk` estão disponíveis nos downloads da documentação, agrupados por formato e tema. O endpoint público de demonstração aceita Engine.IO 4, mas exige token para o namespace e rejeita Engine.IO 3; esses limites estão descritos junto aos exemplos.
- **Fluxos, métodos HTTP e exemplos de protocolo**: o Flow Runner atende métodos HTTP personalizados e protocolos realtime/RPC, com exemplos `.cflow` e `.cwsk` disponíveis na documentação.
- **Modais compartilhados**: componentes de modal compatíveis agora reutilizam uma estrutura-base com botão de fechar, mantendo o conteúdo especializado de cada diálogo.
- **Estilos organizados**: CSS scoped de componentes Vue foi extraído para arquivos de estilo dedicados; novos estilos e diretórios reduzem componentes Vue excessivamente grandes.
- **Controles de configurações dimensionados**: inputs e selects de General Inputs, HTTP version, proxy e certificados receberam dimensões mais adequadas, incluindo maior altura dos selects no macOS.
- **Cancelamento de salvamento protegido**: repetição do atalho ou acionamentos simultâneos não abrem vários diálogos de salvamento; cancelar ou falhar libera a proteção para a próxima ação.
- **Menu Carteiro e notas integradas**: o menu oferece acesso direto às notas da versão 1.0.11, além de Sobre e Documentação.
- Versão atualizada para 1.0.11 nos metadados do aplicativo, na janela Sobre, nas notas de versão e no User-Agent HTTP.

## Novidades da versão 1.0.10

- **Correção de overflow vertical nas abas (Windows)**: corrigida a ativação indevida de `overflow-y` e o aparecimento de barra de rolagem vertical na TabBar no Windows ao ajustar a altura das abas para `100%`, definir `box-sizing: border-box`, ocultar pseudo-elementos verticais de scrollbar e travar `overflow-y: hidden` na área de rolagem.
- **Execução e Runner de Flows para protocolos em tempo real e gRPC**: suporte completo nos Flows para chamadas de WebSocket, Socket.IO, GraphQL, gRPC, MQTT e EventStream (SSE), com cliente gRPC nativo em Rust no backend Tauri.
- **Novos workspaces e arquivos de teste de Flows**: inclusão de exemplos com métodos HTTP customizados e testes ponta a ponta com protocolos de streaming e RPC.
- Versão do aplicativo atualizada para 1.0.10 nos metadados, na janela Sobre, na documentação integrada e no User-Agent HTTP.

## Novidades da versão 1.0.9

- **Criação unificada de chamadas**: todos os pontos que iniciam uma nova chamada — menu Arquivo, atalho de teclado, botão `+` da TabBar, tela inicial e Collections — agora abrem um modal para informar o nome, o protocolo e, para HTTP, o método antes de criar a aba.
- **Seletores maiores e mais legíveis**: os seletores de protocolo e método HTTP no modal foram ampliados, com espaçamento, tipografia, foco e cores adaptados ao tema ativo.
- **Modais consistentes com todos os temas**: criação de chamadas e pastas, confirmações, importação por texto, ambientes, cookies e diálogos auxiliares usam as variáveis semânticas do tema para fundo, campos, bordas, textos e ações.
- **Exemplos públicos individuais por protocolo**: novos arquivos `.creq` em `docs/` para WebSocket, Socket.IO, GraphQL, gRPC, MQTT e EventStream (SSE), além do workspace público consolidado.
- **Persistência multi-protocolo em `.creq`**: abertura, salvamento e recuperação de arquivos preservam `protocol` e `protocolConfig`, mantendo as configurações específicas de cada chamada.
- Versão do aplicativo atualizada para 1.0.9 nos metadados, na interface e no User-Agent.

## Novidades da versão 1.0.8

- **Suporte a múltiplos protocolos nas Collections e Abas**: suporte nativo a requisições e conexões de **WebSocket**, **Socket.IO**, **GraphQL**, **gRPC**, **MQTT** e **EventStream (SSE)** com abas dedicadas e badges de protocolo exclusivas.
- **Painéis dedicados para cada protocolo**: interfaces especializadas para envio de mensagens, escuta contínua de streams, edição de queries GraphQL e mensagens protobuf de gRPC.
- **Coleção com chamadas públicas para testes**: inclusão do workspace `docs/workspaces/realtime/realtime-protocols-test-workspace.cwsk` com chamadas públicas funcionais prontas para teste.
- **Scripts unificados (Pre-request e Post-response)**: unificação das abas de script no painel de requisições sob uma única aba `Script` com seletor de fase (Pre-request ou Post-response) e editor Monaco dedicado.
- **Post-response Scripts e Script Output**: suporte completo à execução de scripts pós-resposta, com aba `Script Output` dedicada no painel de respostas e exibição em tempo real de logs de execução.
- **Dev Tools integrado (Terminal, Performance e Console)**: fusão dos atalhos da barra de status em um único botão `Dev Tools` alinhado e expansível, incluindo:
  - **Terminal**: sessões interativas de shell com suporte a navegação por abas com setas laterais para janelas estreitas.
  - **Performance**: métricas em tempo real de CPU, memória RAM, PID do processo da aplicação e tamanho total dos arquivos abertos juntos.
    Na web, mostra apenas a estimativa de armazenamento do site (ou o uso de armazenamento local quando a API não está disponível) e o tempo da sessão da página; indicadores exclusivos do desktop ficam ocultos.
  - **Console**: console centralizado com suporte a captura de `console.log` de scripts pós-resposta (tanto em requisições individuais quanto na execução de Flows), filtros por nível e botão de limpeza.
- **Suporte a Post-response Scripts e delays nos Flows**: execução de scripts de pós-resposta em cada passo de Flow com propagação dos logs para o Console, além de correção no comportamento de pré-delay e repetição (`repeat`).
- **Theming aprimorado para abas ativas, barras laterais e menus**:
  - Destaque temático reforçado para abas ativas na TabBar em temas claros e escuros usando a cor de destaque (`--accent-color`).
  - Indicador lateral de arquivo aberto/ativo nos Flows da barra lateral adaptado às cores do tema selecionado.
  - Menus dropdown do App Header e menus dropup do App Status Bar (Workspace, Environment, Temas, Idioma e Sessões de Arquivos) totalmente integrados às variáveis de tema.
- **Tela cheia no menu Visualizar do macOS**: o toggle nativo ocupa a área da mesa no modo _Full Screen_, sem maximizar a janela na área útil.
- **Exemplos e documentação completa de scripts**: novos arquivos de exemplo `.creq` na pasta `docs/` e tópicos detalhados sobre scripts de pré-requisição, scripts pós-resposta e asserções de testes na documentação integrada.
- Versão do aplicativo atualizada para 1.0.8 nos metadados, na interface e no User-Agent.

## Novidades da versão 1.0.6

- **Configurações gerais**: nova aba global com seções para aparência, idioma, atalhos, requisições HTTP, proxies e certificados. A navegação se adapta a janelas estreitas, permite rolagem horizontal com controles e redimensionamento da área lateral.
- **Aparência e idioma**: temas disponíveis com prévias visuais e seletor de idioma nas configurações.
- **Atalhos editáveis**: consulte e personalize combinações por sistema operacional, com captura guiada e persistência.
- **Opções HTTP persistentes**: escolha HTTP/1.1 ou HTTP/2, timeout, tamanho máximo da resposta e verificação de certificados SSL.
- **Perfis de proxy**: crie, edite e selecione perfis HTTP, HTTPS, SOCKS5 ou SOCKS5h para requisições manuais e Flows. Senhas de proxy são armazenadas no cofre de credenciais do sistema operacional.
- **Perfis de certificados**: configure autoridades certificadoras PEM/DER adicionais e autenticação mTLS com certificado de cliente e chave privada PEM não criptografada.
- **Abas refinadas**: removido o indicador colorido único à esquerda, preservando indicadores de requisições, Flows e variáveis; aprimorados o destaque da aba ativa, o botão de fechar e o comportamento ao arrastar. Requisições e Flows agora apresentam o indicador de cor de forma consistente.
- Versão do aplicativo atualizada para 1.0.6 nos metadados, na interface e no User-Agent.

## Instalação da aplicação

### macOS

#### Via Homebrew

```bash
# Adicione o repositório
brew tap EspetoRx/casks
# Confie na cask
brew trust --cask espetorx/casks/carteiro
# OU no repositório global
brew trust espetorx/casks
# Instale a aplicação
brew install --cask carteiro
```

#### Via DMG

Baixe o arquivo e o copie para dentro da pasta de Applications.

#### Após Instalar

Utilize o comando abaixo caso seja indicado que o APP não foi assinado ou que esteja corrompido.

```bash
xattr -cr /Applications/Carteiro.app
```

#### Para desinstalar

Para desinstalar use:

```bash
brew uninstall --cask carteiro
```

ou ainda se quiser fazê-lo removendo os arquivos de cache:

```bash
brew uninstall --cask --zap carteiro
```

ou ainda pela Interface Gráfica:

1. Abra o finder.
2. Vá na pasta aplicativos.
3. Encontre o ícone do carteiro.
4. Arraste-o para o Lixo ou clique com o botão direito e selelcione Mover para o Lixo.

### Windows

Não se esqueça de autorizar a execução da aplicação que foi baixada da internet.

## Funcionalidades

### Requests HTTP

- Envie `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`, `HEAD`, `TRACE`, `CONNECT` ou informe um método personalizado.
- `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS` e métodos personalizados podem enviar body; `GET`, `HEAD`, `TRACE` e `CONNECT` não enviam body pelo fluxo normal.
- Configure URL, query params, headers, autenticação e body.
- Edite bodies JSON, texto ou `application/x-www-form-urlencoded` com o Monaco Editor.
- Ative ou desative linhas de parâmetros e headers sem removê-las.
- Use variáveis `{{chave}}` em URLs, parâmetros, headers, autenticação, body e scripts.
- Execute scripts JavaScript pre-request antes da chamada e scripts de teste depois da resposta. Os scripts podem ler e atualizar variáveis de ambiente e verificar status e conteúdo da resposta.

### Autenticação e headers

- Configure Bearer Token, JWT Bearer, OAuth 2.0 por token, Basic Auth, API Key e Digest Auth.
- O formulário também apresenta opções de OAuth 1.0, Hawk, AWS Signature, NTLM e EdgeGrid; valide a compatibilidade com o esquema e o provedor usados antes de depender delas.
- Inspecione headers padrão e gerados pelo transporte, como `Host`, `User-Agent`, `Accept` e `Content-Type`.
- Use o Cookie Manager local para inspecionar cookies, capturar `Set-Cookie` e enviar cookies compatíveis com domínio, path, segurança e expiração.

### Respostas

- Consulte status HTTP, duração, headers e corpo da resposta.
- Formate e copie respostas textuais e JSON; pesquise conteúdo no body e no preview HTML.
- Visualize HTML e imagens no painel de preview. PDFs podem abrir em viewer inline conforme o suporte do WebView do sistema.
- Preserve respostas binárias sem convertê-las em texto e baixe respostas textuais ou arquivos, usando o nome informado pelo servidor quando disponível.

### Workspaces, abas e histórico

- Separe projetos em workspaces com pastas, requests salvas, ambientes e flows.
- Mantenha várias requests e flows em abas; crie, duplique, renomeie, mova, reordene e feche abas individualmente ou em grupo.
- Reordene e mova requests e pastas na coleção do workspace.
- Reabra chamadas do histórico, que registra os dados necessários para recuperar a request, além de status e duração quando disponíveis.
- Alterações em uma aba vinculada a uma request salva são sincronizadas com o item da coleção.
- No menu Requisições, **Salvar Todas as Requisições Não Vinculadas na Coleção** adiciona as abas de requisição ainda não vinculadas à raiz do workspace ativo, tanto no desktop quanto na web. Abas já salvas, flows, configurações e editores Git não são adicionados. **Salvar Várias Requisições em Pasta...** continua sendo a exportação de arquivos do desktop.

### Ambientes e flows

- Crie ambientes para desenvolvimento, staging, produção ou outros contextos, com variáveis habilitadas ou desabilitadas.
- Escolha o ambiente ativo e reutilize os valores em requests, scripts e snippets.
- Monte flows sequenciais a partir de requests da coleção. Configure delays e repetições; pause, retome ou interrompa uma execução.
- Inspecione resultados por etapa, incluindo status, duração, testes e downloads de resposta. Os resultados de execução podem ser exportados em JSON.
- O Cookie Manager é compartilhado entre requests manuais e etapas de flows.

### Arquivos e código

- Importe e exporte requests em `.creq`, workspaces em `.cwsk`, ambientes em `.cenv` e flows em `.cflw`.
- Abra arquivos na aplicação e escolha se deseja habilitar autosave no arquivo de origem. Com autosave desabilitado, as alterações permanecem apenas no estado local do aplicativo.
- Salve requests preservando variáveis ou substituindo-as pelos valores do ambiente atual.
- Gere e copie código para cURL, JavaScript Fetch, JavaScript Axios e Python Requests, preservando placeholders ou resolvendo variáveis.
- Baixe respostas para arquivos pelo diálogo nativo no desktop.

### Interface e armazenamento

- Redimensione livremente os blocos da interface: ajuste a proporção entre Requisição e Resposta (tanto no modo vertical quanto horizontal/lado a lado) e a altura do Terminal em relação ao bloco de conteúdo. Suporta teclado, duplo clique para redefinir e persistência das dimensões.
- Alterne entre tema claro, escuro e do sistema. Os temas disponíveis são Light Mode default, Light Monochrome, Light Pastel, Catppuccin Latte, VS Code Light, Dark Mode default, Dark Monochrome, Dark Pastel, Catppuccin Frappe, Catppuccin Macchiato, Catppuccin Mocha, Nord e VS Code Dark.
- Idiomas disponíveis: 🇺🇸 English, 🇧🇷 Português (Brasil), 🇪🇸 Español, 🇫🇷 Français, 🇨🇳 简体中文 e 🇯🇵 日本語.
- Use menus nativos e da aplicação para comandos de requests, workspaces, ambientes, flows e histórico.
- Consulte o estado da request e métricas disponíveis na barra de status.
- Requests, abas, workspaces, ambientes, histórico, preferências e cookie jar são mantidos localmente no perfil da aplicação. O cookie jar não é incluído nos arquivos exportados.

### Dev Tools e terminal

- Abra o painel em **Visualizar → Dev Tools** ou pelo botão Dev Tools na barra de status. O mesmo comando está no menu nativo Tauri.
- Inicie várias sessões interativas do shell do sistema, alterne entre elas e feche-as individualmente. Fechar uma sessão encerra o processo correspondente.
- Ajuste a altura do painel com a alça de redimensionamento superior, com duplo clique para retornar ao tamanho padrão.
- O fundo do terminal acompanha o tema do aplicativo, inclusive na área abaixo da última linha.
- Os comandos são executados com as permissões da conta atual. As sessões são mantidas em memória e não são restauradas ao reiniciar o aplicativo.
- O shell interativo está disponível apenas no desktop. Na web, use o Console de logs e a aba Performance com as métricas disponíveis do navegador.

> O Carteiro é um cliente de API, não um cofre de segredos. Revise credenciais antes de compartilhar arquivos `.creq`, `.cwsk`, snippets, histórico ou capturas de tela.

## Tecnologias

- [Vue 3](https://vuejs.org/) e TypeScript
- [Vite](https://vite.dev/)
- [Tauri 2](https://tauri.app/) e Rust
- [Monaco Editor](https://microsoft.github.io/monaco-editor/)
- `reqwest` para o transporte HTTP no backend

## Executar em desenvolvimento

Pré-requisitos para web: Node.js e pnpm. Para desktop, instale também Rust e as dependências de sistema exigidas pelo Tauri 2 para sua plataforma. No Ubuntu, instale as dependências nativas antes de iniciar o desktop:

```bash
sudo apt-get update
sudo apt-get install -y libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev librsvg2-dev
```

Consulte o [guia de pré-requisitos do Tauri](https://tauri.app/start/prerequisites/) para outras distribuições e plataformas.

```bash
pnpm install
pnpm exec vite --host 127.0.0.1 --port 5173 --open
```

Para abrir a aplicação desktop durante o desenvolvimento:

```bash
pnpm tauri dev
```

Os dois comandos podem rodar simultaneamente. No Windows e no macOS, a web usa `http://127.0.0.1:5173` e o Tauri `http://localhost:1420`; no Linux/WSL, usam `http://127.0.0.1:5174` e `http://localhost:1430`, respectivamente. No VS Code, selecione **Run Carteiro Desktop + Web** para iniciar ambos.

Para depurar somente o desktop, selecione **Debug Tauri App (Rust)** e instale a extensão recomendada **CodeLLDB**. No Windows nativo, use Node.js, pnpm e a toolchain Rust MSVC com os pré-requisitos do Tauri (Build Tools do Visual Studio e WebView2). No Linux/WSL, use as dependências nativas do Tauri e um ambiente gráfico disponível.

As tarefas do VS Code iniciam o Vite em primeiro plano e aguardam sua inicialização. No WSL, usam um shell interativo para carregar o Node.js do NVM; no Windows, usam o Node.js nativo. Windows e Linux/WSL usam portas e diretórios Cargo separados, permitindo depurar as duas instâncias simultaneamente, inclusive no mesmo checkout. Ao encerrar a depuração, `ui: stop` fecha somente o Vite iniciado por aquela instância. Se a porta de desenvolvimento da plataforma já estiver ocupada, encerre a instância anterior antes de depurar.

Para gerar a distribuição web:

```bash
pnpm build
pnpm preview --host 127.0.0.1
```

Publique o conteúdo de `dist/` em uma hospedagem estática, preferencialmente HTTPS. Não é necessário um servidor de API ou Rust para servir essa distribuição. A publicação não remove as restrições de CORS dos destinos.

Para compilar o backend Rust isoladamente:

```bash
cargo build --manifest-path src-tauri/Cargo.toml
```

Os comandos de empacotamento do aplicativo podem ser executados pelo CLI do Tauri, conforme a configuração e as dependências instaladas para cada plataforma.

## Versão do projeto

A única fonte da versão atual é o campo `version` do [package.json](./package.json).
Altere esse campo e execute `pnpm sync:version`, ou use `npm version patch --no-git-tag-version`
(também aceita `minor`, `major` ou uma versão explícita).

O [script de sincronização](https://github.com/EspetoRx/scripts-testes-carteiro/blob/develop/sync-version.mjs) atualiza:

- a versão do pacote Rust em [Cargo.toml](./src-tauri/Cargo.toml);
- somente a entrada `carteiro` em [Cargo.lock](./src-tauri/Cargo.lock), quando o arquivo existe, sem alterar dependências;
- a referência de versão do [Tauri](./src-tauri/tauri.conf.json) para `../package.json`;
- o badge de versão e a tabela de suporte atuais deste README;
- o título principal de [RELEASE_NOTES.md](./RELEASE_NOTES.md).

O [Vite](./vite.config.js) executa a sincronização e injeta o mesmo valor no
[modal Sobre](./src/components/app/AboutModal.vue) e no
[User-Agent gerado](./src/composables/requests/request/useRequestHeaders.ts).
Esses consumidores usam `__APP_VERSION__`, sem números fixos para o script substituir.
A sincronização também ocorre ao executar um build ou usar `pnpm tauri`.
Antes de compilar somente com Cargo, execute `pnpm sync:version`.

Os workflows de release e Homebrew já leem o `package.json`. As seções, datas, resumos e
conteúdos das notas de lançamento, inclusive as notas integradas em português/inglês,
são históricos: não são reescritos ao subir a versão. Redija a seção da nova versão
separadamente; o script atualiza apenas os indicadores atuais, sem inventar um changelog.
Todos os alvos são validados antes de gravar as alterações; alvos ausentes ou inválidos
geram erro, exceto o lockfile opcional.

## Documentação

A documentação incorporada à aplicação detalha requests, respostas, autenticação, headers e cookies, ambientes, workspaces, flows, histórico, arquivos, snippets, preferências, segurança e solução de problemas. A árvore de código-fonte também está em [docs/markdown/project/source-tree.md](docs/markdown/project/source-tree.md).

No menu Carteiro → Documentação, os tópicos **Git no desktop** e **Explorador de arquivos no desktop** cobrem o uso das integrações locais: configuração por Workspace, commits, sincronização, histórico/diffs, branches/remotes/stash/tags e operações de arquivos com edição e salvamento automático.

Para validar o catálogo de downloads, os formatos dos exemplos e as referências de requisições dos Flows:

```bash
pnpm test:private:documentation:unit
```

**Carteiro → Documentação** abre uma aba única com prefixo **DOC**, título **Documentação** e sem renomeação. Acionar novamente seleciona a aba existente; **Notas da versão** reutiliza a mesma aba no tópico de versões. A aba pode ser fechada e não participa de exportação de requisições ou salvamento na Collection.

## Teste da barra de abas

Com as dependências instaladas e o Chromium do Playwright disponível
(`pnpm exec playwright install chromium`), execute:

```bash
pnpm test:private:tab-bar
```

Verifica badges e proteção de nomes, seleção, renomeação por Enter/Escape/blur,
ações e submenus de contexto, eventos públicos, arraste real para reordenação,
rolagem horizontal, visibilidade da aba ativa, progresso e controles de exportação.
O teste usa uma instância isolada da barra no navegador e encerra o navegador
e o servidor Vite ao terminar.

## Teste das ferramentas de desenvolvimento

Com o Chromium do Playwright instalado:

```bash
pnpm test:private:application
```

Verifica Console, filtros de texto/nível Git, autoscroll, preservação de estado
entre visões, Performance, redimensionamento e persistência da altura.
As sessões usam xterm real com IPC Tauri simulado para verificar criação,
entrada/saída, seleção, redimensionamento, falhas, troca de tema e encerramento.
Esse teste não inicia shells nem substitui a validação de PTY no desktop.

## Preparação de testes no Arch Linux (WSL)

Esta seção reúne os pré-requisitos para executar testes web e desktop neste
projeto dentro do Arch Linux no WSL. Execute os comandos no terminal da
distribuição Linux, não no PowerShell nem usando Node/pnpm instalados no Windows.
O desktop exige uma sessão gráfica X11/XWayland funcional (por exemplo, WSLg).

Instale as ferramentas de build, Rust, Node/pnpm e dependências gráficas e de
acessibilidade:

```bash
sudo pacman -S --needed alsa-lib at-spi2-core atk base-devel cairo cups \
  dbus file fontconfig freetype2 gcc-libs glib2 gtk3 libappindicator \
  libdrm librsvg libx11 libxcb libxcomposite libxdamage libxext \
  libxfixes libxkbcommon libxrandr libxshmfence libxss libxtst mesa nodejs nss \
  nspr openssl pango pkgconf pnpm python-gobject rustup wayland webkitgtk-6.0 \
  wget xdotool xorg-xprop
rustup default stable
```

O pacote `webkitgtk-6.0` fornece o executável `/usr/bin/WebKitWebDriver`
necessário ao `tauri-driver`. O teste também usa `xdotool` e `xorg-xprop` para
encontrar e ativar diálogos GTK, e `python-gobject` com `at-spi2-core` para
controlá-los pela acessibilidade. Esses nomes são os pacotes do Arch; não use
os nomes Debian/Ubuntu `webkit2gtk-driver`, `python3-gi`, `gir1.2-atspi-2.0`
ou `x11-utils`.

Instale as dependências JavaScript e o driver Tauri:

```bash
pnpm install
cargo install tauri-driver --locked
```

Garanta que `node`, `pnpm`, `cargo` e os binários instalados por Cargo estejam
no `PATH`. Em especial, se `tauri-driver` não for encontrado, inclua
`$HOME/.cargo/bin` no `PATH`. Confirme as ferramentas e o driver nativo:

```bash
command -v node pnpm cargo tauri-driver WebKitWebDriver
tauri-driver --help
```

Para os testes web, instale o Chromium do Playwright:

```bash
pnpm exec playwright install chromium
```

As bibliotecas do Chromium necessárias já estão incluídas no comando
`pacman` acima. Não use `pnpm exec playwright install --with-deps` no Arch:
essa opção usa `apt-get` e é destinada a Debian/Ubuntu.

No WSL, confirme que a sessão gráfica está disponível antes dos testes desktop
(por exemplo, `printf '%s\n' "$DISPLAY"` deve mostrar um valor). O runner
configura `GDK_BACKEND=x11` e `GTK_USE_PORTAL=0` no processo do aplicativo; não
é necessário exportar essas variáveis globalmente.

Exemplos de validação:

```bash
pnpm test:private:about --target=desktop
pnpm test:private:downloadables --target=desktop --action=download
```

## Teste do modal About (web e desktop)

Instale as dependências e o navegador de teste:

```bash
pnpm install
pnpm exec playwright install chromium
```

No Linux/CI, caso faltem bibliotecas do Chromium, use
`pnpm exec playwright install --with-deps chromium` somente em Debian/Ubuntu.
No Arch Linux, siga a seção [Preparação de testes no Arch Linux (WSL)](#preparação-de-testes-no-arch-linux-wsl).

Execute o mesmo cenário nas duas versões:

```bash
pnpm test:private:about
```

Nas versões web, macOS e Linux, cada execução sorteia independentemente:

- **Abertura:** 50% pelo atalho padrão (`Cmd+Shift+F2` no macOS, `Ctrl+Shift+F2`
  no Windows/Linux); 50% clicando no menu **Carteiro do App Header** e depois em
  **Sobre o Carteiro**. Este teste não usa o clique no menu nativo do sistema.
  No desktop Windows, o atalho F2 é explicitamente ignorado porque o WebDriver
  não dispara aceleradores nativos de teclas de função; o App Header é usado.
- **Fechamento:** 1/3 pelo **X**, 1/3 pelo botão **Close**, 1/3 pelo **backdrop**.

Além das rodadas sorteadas, cada versão executa uma verificação obrigatória:
abre o About pelo menu do App Header e fecha pelo botão **Close do rodapé**.
Essa verificação adicional ocorre também ao usar `--open` ou `--close`.

O teste confirma que o About estava fechado, verifica o diálogo visível e seu título
depois da abertura e verifica seu desaparecimento depois do fechamento. Uma falha
encerra o comando com código diferente de zero. Os caminhos sorteados são impressos.
O navegador e a instância desktop iniciados pelo teste são encerrados ao terminar,
inclusive em caso de falha; não é necessário iniciar servidores manualmente.

Para repetir ou reproduzir um caminho específico:

```bash
pnpm test:private:about --target=web --runs=10
pnpm test:private:about --target=desktop --open=menu --close=backdrop
pnpm test:private:about --open=shortcut --close=x
```

`--target` aceita `both` (padrão), `web` ou `desktop`; `--close` aceita `x`, `close`
ou `backdrop`. Sem opções forçadas, o sorteio não garante que todos os caminhos
ocorram em uma amostra pequena.

### Requisitos do desktop

- **Todos:** pré-requisitos de build do Tauri e sessão gráfica disponível. O teste
  gera um binário debug com o frontend compilado (`tauri build --debug --no-bundle`).
  Para reutilizar um binário já compilado, defina `CARTEIRO_DESKTOP_BINARY` com seu
  caminho. Não use um binário de `tauri dev` que dependa de servidor externo.
  Mantenha o atalho padrão do About no perfil desktop.
- **macOS:** permita Acessibilidade para o terminal/IDE em **Ajustes do Sistema →
  Privacidade e Segurança → Acessibilidade**. O teste usa AppleScript e a árvore de
  acessibilidade da janela, identificando a instância pelo PID.
- **Windows:** instale `tauri-driver` (`cargo install tauri-driver --locked`) e
  `msedgedriver` compatível com a versão instalada do WebView2; disponibilize ambos
  no `PATH`.
  Confira a versão instalada do WebView2 no PowerShell:
  `(Get-ItemProperty -Path "HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}").pv`.
  Baixe a versão correspondente de
  [Microsoft Edge WebDriver](https://developer.microsoft.com/pt-br/microsoft-edge/tools/webdriver/),
  extraia `msedgedriver.exe` e adicione sua pasta ao `PATH` (por exemplo,
  `C:\WebDriver\`). Abra um terminal novo e confirme com `tauri-driver --help`
  e `msedgedriver --version`.
- **Linux:** instale `tauri-driver` (`cargo install tauri-driver --locked`) e o
  `WebKitWebDriver` correspondente ao WebKitGTK do Tauri (Ubuntu/Debian:
  `sudo apt install webkit2gtk-driver`). Em CI sem monitor, use
  `xvfb-run -a pnpm test:private:about`. No WSL, confirme que `node` e `pnpm` são os
  executáveis Linux (`command -v node` e `command -v pnpm`): o `pnpm` do Windows
  em `/mnt/c/...` não executa corretamente nesse contexto; instale Node.js e pnpm
  dentro da distribuição Linux. Nos testes desktop isolados, o WebKitGTK usa
  um diretório de dados temporário em vez do modo incognito, que não consegue
  criar o contexto WebDriver no WSL; a janela de teste também é limitada a
  1200 px para caber na resolução padrão do Xvfb.

No Windows/Linux, `TAURI_DRIVER` e `TAURI_NATIVE_DRIVER` permitem especificar os
caminhos dos executáveis fora do `PATH`. O teste usa WebDriver para cliques e teclas
reais, sem invocar diretamente a função que abre o modal.

Para validar o sorteio e a sequência de verificações sem abrir a interface:

```bash
pnpm test:private:about:unit
```

Os testes simulados dos painéis nativos do macOS também fazem parte dessa suíte.
No Windows, a pasta temporária usa um nome equivalente sem aspas, pois esse
caractere não é permitido em nomes de diretório nesse sistema; no macOS e Linux,
a fixture original com aspas é mantida.

No macOS, o teste aguarda o fim do loading antes de interagir. Referências de
acessibilidade removidas durante uma leitura (`-1728`) geram aviso e nova tentativa
até o timeout; nunca são consideradas confirmação de fechamento. Erros de permissão
ou sintaxe continuam interrompendo o teste.

## Teste do menu Documentação

Para validar todos os artigos, tipos de seção, navegação anterior/próxima,
troca entre os seis idiomas, pesquisa pelo nome de um arquivo e layout responsivo:

```bash
pnpm test:private:documentation:unit
```

Esse teste usa componentes reais em uma instância isolada no Chromium do Playwright.

Com os mesmos pré-requisitos do teste do About (Playwright para web e
Acessibilidade/`tauri-driver` para desktop), execute:

```bash
pnpm test:private:documentation
pnpm test:private:documentation --target=web --topics=8
pnpm test:private:documentation --target=desktop --topics=5
pnpm test:private:documentation --target=web --search-for-words=8
pnpm test:private:documentation --search-for-words="HTTP,autenticação,termo inexistente"
pnpm test:private:documentation --search-for-words='["release notes", "JSON", "palavra, com vírgula"]'
pnpm test:private:documentation --downloadables-action=both
```

O comando abre web e desktop por padrão e encerra somente as instâncias que iniciou.
Pode reutilizar um binário desktop compilado com `CARTEIRO_DESKTOP_BINARY`.
Verifica a criação de uma aba **DOC** pelo menu Carteiro do App Header, sorteia
cinco tópicos distintos e clica em cada um, conferindo a mudança do título e do
conteúdo do artigo. Também verifica criação e reutilização da aba pelos atalhos e,
no macOS, pelo clique no menu Carteiro nativo do Tauri. Windows/Linux usam o App
Header via WebDriver; o clique na barra nativa não é automatizado nesses sistemas
(Linux mantém sua barra nativa desativada). Linux também testa os atalhos via
WebDriver. No Windows, o
WebDriver não consegue disparar os aceleradores nativos F1/F4; os testes de
atalhos da documentação são explicitamente ignorados nessa plataforma.

Os atalhos padrão, exibidos no App Header e no menu nativo quando disponível, são:

| Ação            | macOS          | Windows/Linux   |
| --------------- | -------------- | --------------- |
| Documentação    | `Cmd+Shift+F1` | `Ctrl+Shift+F1` |
| Notas da versão | `Cmd+Shift+F4` | `Ctrl+Shift+F4` |

Notas da versão reutiliza a aba DOC, selecionando o tópico de versões; o teste
confere esse comportamento pelos menus e atalhos suportados. Mantenha os atalhos padrão no
perfil usado pelo teste. No macOS, uma cópia temporária com nome de processo único
evita ambiguidades na acessibilidade quando outra instância do Carteiro está aberta.
Não execute dois testes desktop ao mesmo tempo: cliques físicos e atalhos compartilham
o foco do sistema operacional.

### Pesquisa na documentação

`--search-for-words=N` sorteia **N termos distintos**, sem reposição, da lista
`searchWords` em [search.mjs](https://github.com/EspetoRx/scripts-testes-carteiro/blob/develop/documentation-test/search.mjs). A lista inclui
termos técnicos e palavras inexistentes; o padrão é cinco. Um número maior que a
lista disponível causa erro explícito. Para usar termos específicos, informe uma
lista separada por vírgulas ou um array JSON (permite vírgulas dentro de um termo).
Use aspas no shell para preservar espaços. Não há chamadas internas ao Vue: o teste
interage com o campo de pesquisa e lê a interface renderizada/acessível.

Para cada consulta, verifica contador, tópicos pertencentes à documentação, inclusão
dos títulos correspondentes, artigo selecionado, abertura de um resultado, estado
sem resultados e ausência de abas extras. Limpar o campo deve restaurar todos os
tópicos. Além dos termos solicitados, sempre executa duas consultas de controle:
um título existente e um termo sabidamente inexistente. Assim, um filtro que não
funciona não passa apenas porque foram sorteadas palavras sem resultados.
As buscas incluem o conteúdo e as palavras-chave, não apenas os títulos; termos
livres podem legitimamente retornar zero resultados.

### Testes de regressão

O inventário, a cobertura por arquivo, os comandos, os pré-requisitos e exemplos
de saída de todos os testes estão na [documentação de testes](docs/markdown/testing/index.md).

```bash
pnpm test:regression:all
pnpm test:regression:master
pnpm test:regression:master --target=web --runs=3
pnpm test:regression:master --search-for-words="HTTP,JSON,termo inexistente"
pnpm test:regression:requests-menu
```

`test:regression:all` executa uma vez cada suíte focada, com relatório e cache
independentes, sem acrescentar o master. `test:regression:master` executa o plano
completo em ordem aleatória como uma única suíte. `--target`, `--runs` e as
opções de cenário aplicam-se ao master e às suítes focadas individuais. Use
`--force` em `test:regression:all` para executar novamente todas as suítes,
mesmo que já tenham relatório aprovado.

Os testes web fixam o locale do Chromium em `en-US` para manter estáveis os
seletores de interface em sistemas Windows/Linux configurados em outros idiomas.
O master executa **About, Documentação, Configurações, menu Requisições** e os
demais cenários registrados em ambas as versões por padrão, compartilhando uma
instância por versão/rodada. `--runs=N` repete a suíte inteira.
Se um cenário falhar, o console mostra **NÃO PASSOU** em vermelho e o executor
interrompe somente as etapas restantes desse cenário, pois podem depender da ação
que falhou. A instância é descartada e o próximo cenário independente começa em
uma nova instância, evitando que modais abertos ou estado incompleto contaminem
outros testes. Falhas de inicialização e de limpeza também são registradas, sem
interromper os próximos cenários, alvos ou rodadas. Esse comportamento vale para
web e desktop no Linux (inclusive WSL), macOS e Windows, incluindo os cenários
finais de coleções, Quit e controles da janela. Ao final, um resumo lista todas
as falhas com rodada, alvo, plataforma, cenário, etapa e motivo; o comando termina
com código de saída `1` se houver qualquer falha. Cenários com `SKIP` não são
tratados como falhas.
Sorteia a ordem das versões e dos cenários, de uma a cinco rodadas do About,
de um a oito tópicos da documentação e de um até todos os termos da lista.
Os caminhos do About mantêm 50% por forma de abertura e 1/3 por fechamento,
além da verificação obrigatória do Close do rodapé. `--search-for-words` permite
fixar os termos ou sua quantidade também no master.
O fluxo visual de coleções e requisições é executado por último no alvo web.
`pnpm test:regression:requests-menu` executa o cenário determinístico do menu
Requisições em Web e Desktop: verifica todos os itens e atalhos apresentados,
as condições de disponibilidade com zero, uma e várias abas, e exercita ações
pelo menu do cabeçalho e por atalhos quando o alvo permite a automação do teclado.
No Desktop Windows, o cenário verifica os rótulos dos atalhos e registra `SKIP`
para acioná-los: a entrada automatizada não dispara os aceleradores nativos Tauri.
Também aciona o menu nativo Tauri em macOS/Windows; Web e Linux registram esse
caminho como não aplicável porque não possuem esse menu nativo.
`pnpm test:private:collections` inicia uma instância desktop isolada e verifica
pela interface visual os ícones da LeftSidebar, a criação de pastas e
requisições na raiz e em pastas aninhadas, além dos itens dos menus de contexto
de pastas, requisições e abas. Também valida os títulos contextuais dos modais,
a árvore completa de destinos de "Move to folder" e o fechamento dos menus por
Escape e clique externo esquerdo/direito. No Windows/Linux, cria duas cópias
pelas ações de colar na pasta e na requisição, move a segunda para uma pasta
aninhada, verifica que a pasta atual está desabilitada no menu de destinos
e confirma o retorno da cópia à raiz. Ele roda de forma independente da
regressão combinada e imprime cada ação executada no console.
`pnpm test:private:collections:drag-drop` roda separadamente o teste visual que arrasta
uma pasta e uma requisição para alterar suas posições na árvore de Coleção; use
`--target=web` ou `--target=desktop` para selecionar o alvo.
`pnpm test:private:collections:drag-drop --target=desktop` executa somente esse cenário na
aplicação desktop.
`pnpm test:private:responsive` mede visualmente os seletores de workspace e
environment no header e na status bar em viewports de telefone (390×844),
janela compacta (640×600), tablet (768×1000), limites do modo compacto
(1180×768 e 1181×768), notebook (1366×768) e monitor grande (1600×900), tanto na
web quanto na aplicação desktop. Também percorre cada largura entre 761 e 781 px
e as bordas de 760/782 px e 960/961 px para detectar regressões nos menus.
No desktop, o tamanho é limitado à área útil
do monitor disponível. Nomes longos verificam truncamento, limites de largura
e ausência de overflow. Use `--target=web` ou `--target=desktop` para executar
um único alvo; `pnpm test:private:responsive --target=desktop` executa apenas o
desktop. O adaptador seleciona automaticamente macOS, Windows ou Linux.
`pnpm test:private:responsive --target=desktop` executa esse mesmo cenário visual
em uma instância desktop isolada, imprimindo cada ação no console. No Windows
e Linux, também verifica se minimizar, maximizar e fechar estão dentro do
cabeçalho e sem elementos cobrindo seus pontos de clique, incluindo a janela
mínima de 320×480. O teste verifica visibilidade sem clicar nesses controles.
Valida todos os botões do header na mesma linha, sem sobreposição ou overflow,
e reprova aumentos de altura causados por quebra de linha. No Windows/Linux,
os menus usam apenas ícones até 960 px; acima disso, exibem também os textos.
Os pré-requisitos desktop são os mesmos do teste About.
O comando legado `pnpm test:private:collections` executa essa verificação visual de Collections
isoladamente, fora da suíte master.
No destino desktop, depois de todos os cenários, a regressão sorteia entre clicar
em **Sair do Carteiro** e usar `Cmd+Q` no macOS ou `Ctrl+Q` no Windows/Linux,
confirmando que a aplicação encerrou. No macOS, o clique usa o menu nativo; nos
outros sistemas, usa o menu Carteiro do cabeçalho. Em outra instância isolada,
também testa minimizar, maximizar/restaurar e fechar; move a janela pelos quatro
limites do monitor pelo menu Carteiro e pela área vazia do cabeçalho, verifica o
cursor de movimento e valida duplo clique para preencher/restaurar o monitor.
No Windows, o WebDriver não consegue mover a janela nativa durante um arraste,
restaurá-la após minimizar ou dar duplo clique confiável no botão da marca (que
também abre o menu). Esses casos são explicitamente ignorados; o duplo clique na
área vazia do cabeçalho, maximizar e fechar continuam cobertos.

O redimensionamento dos testes Windows usa PowerShell e `SetWindowPos` apenas no
PID da instância iniciada pelo teste. O comando `/window/rect` do Edge WebDriver
redimensiona a WebView, não a janela Tauri, e pode recortar o conteúdo à direita
e embaixo. O adaptador consulta os limites nativos, respeita a escala DPI,
mantém a janela inicial dentro da área útil do monitor e aguarda a WebView
acompanhar o tamanho real. O teste responsivo também verifica os limites
verticais dos seletores do cabeçalho e do rodapé.
Após cada recarga da tab-bar, o teste aguarda o cabeçalho e o fim do overlay
de carregamento antes de interagir ou passar ao próximo cenário. Isso evita
`element not interactable` ao abrir Documentação ou Configurações em seguida,
sem simular cliques por JavaScript nem ignorar a cobertura de menus.
Os helpers de prontidão e janela podem ser validados sem abrir a aplicação:

```bash
pnpm test:private:about:unit
```

Todos os cenários registrados são executados em ordem aleatória, incluindo
Collections Desktop no alvo desktop e drag-and-drop nos alvos web e desktop; os
sorteios e passos são impressos no console. Qualquer falha interrompe a suíte
com código diferente de zero; as instâncias iniciadas pelo teste são encerradas
inclusive em caso de erro.
No macOS, os cenários de Collections e drag-and-drop fecham a aba de documentação
após importar o fixture, evitando percorrer seus cartões em cada consulta de
acessibilidade. As verificações de ações e destinos de pastas são agrupadas em
uma única varredura por tentativa, sem remover cenários ou reduzir os tempos-limite.
Quando há conflito de nomes na importação, o adaptador renomeia os campos,
aguarda o botão **Importar** ficar habilitado e confirma pelo nome da ação,
inclusive quando o botão está dentro do rodapé do modal.
As listas de acessibilidade do modal são materializadas antes dos laços AppleScript,
evitando o erro de conversão `-1700` ao consultar os botões. Os cliques de
Collections combinam movimento e clique em uma única chamada ao `osascript`,
preservando a espera de hover. O preenchimento encontra diálogos em qualquer
profundidade da janela e busca os campos dentro deles, e o
drag-and-drop consulta origem e destino na mesma varredura. Os logs `DONE` de
Collections incluem a duração de cada passo em milissegundos para identificar
eventuais gargalos na máquina de execução.
No macOS, Collections e drag-and-drop verificam a presença do botão de nova pasta
antes de iniciar; se a sidebar estiver fechada ou mostrando outro painel, ativam
Collections pelo ícone. Isso mantém os cenários independentes da ordem sorteada.
Os botões de criação de pasta/requisição têm nomes acessíveis explícitos, sem
depender de como o macOS expõe o tooltip. A ativação de Collections usa o
identificador do botão da sidebar e `AXPress`, evitando selecionar por engano
o menu Workspaces do cabeçalho.
No WebKit do macOS, botões com `aria-pressed` são expostos como `AXCheckBox`.
O helper de Collections aceita esse papel e `AXButton`, e não clica novamente
quando Collections já está ativo, evitando recolher o painel.
O preenchimento dos modais de Collections seleciona o campo pelo nome acessível,
digita via teclado e verifica o texto resultante. A confirmação usa `AXPress`
somente no botão habilitado dentro do diálogo, sem buscar "Criar" na janela inteira.
A espera pelo fechamento dos menus compara os nomes exatos e diferencia
maiúsculas/minúsculas: "Delete request" do menu não deve ser confundido com
"Delete Request", botão de exclusão permanente na árvore. A espera é registrada
como um único passo, sem imprimir uma linha para cada tentativa de consulta.
Novos cenários podem ser adicionados ao objeto `scenarios` em
[regression.test.mjs](https://github.com/EspetoRx/scripts-testes-carteiro/blob/develop/regression-test/regression.test.mjs), sem alterar o executor.
Os pré-requisitos de desktop são os mesmos do About, com as exigências de
isolamento e os limites de plataforma de Downloadables descritos abaixo.

### Downloadables: baixar e abrir cópia

O teste de Documentação e o master agora visitam **Downloadables** obrigatoriamente.
Também executam a etapa quando o tópico é acessado durante a navegação sorteada ou
selecionado nos resultados da pesquisa. A cada visita, há **50% de chance de Download
e 50% de Open copy**, escolhendo um arquivo aleatório elegível para a ação.
Guias Markdown não oferecem Open copy; participam somente de Download.

- **Download:** abre o seletor, confere o nome sugerido, cancela e verifica ausência
  de alterações nas abas/importações. Depois repete confirmando o salvamento e
  compara o conteúdo completo com o arquivo de origem.
- **Open copy:** verifica a importação e a interface resultante: workspace ativo,
  abas das requests, ambiente e variáveis ou editor do flow. Na web também compara
  requests, pastas, variáveis e passos com os dados persistidos pelo estado da aplicação.
  Conflitos de nomes são resolvidos pela interface com nomes exclusivos de teste.
  Nenhuma request/flow é enviada ou executada pelo teste.

Para forçar um caminho na Documentação ou no master:

```bash
pnpm test:private:documentation --target=web --downloadables-action=download
pnpm test:private:documentation --target=desktop --downloadables-action=open
pnpm test:regression:documentation --downloadables-action=both
```

`--downloadables-action` aceita `random` (padrão), `download`, `open` e `both`.
Com `both`, o arquivo sorteado passa pelas duas ações quando oferece Open copy.

O comando dedicado percorre **todos os arquivos disponíveis na interface**:

```bash
pnpm test:private:downloadables
pnpm test:private:downloadables --target=web --action=both
pnpm test:private:downloadables --target=web --action=download
pnpm test:private:downloadables --target=web --action=open
```

`--target=both|web|desktop` usa `both` por padrão.
`--action=both|download|open|random` usa `both` por padrão:
`download` testa salvamento e cancelamento de todos; `open` importa todas as cópias
suportadas; `both` cobre ambos e baixa os guias Markdown; `random` sorteia uma das
duas ações para o catálogo inteiro. Arquivos sem Open copy são explicitamente
informados como somente download em `both`.

**Isolamento e limites da automação:**

- Web usa um contexto Chromium novo. Seu seletor de salvamento é um **test double**
  da File System Access API (valida nome, filtro e cancelamento), mas retorna
  handles reais do armazenamento privado do navegador (OPFS). A aplicação grava
  o arquivo normalmente e o teste lê seu conteúdo após a gravação. Isso não valida
  o diálogo nativo do navegador. As importações usam as ações reais da aplicação,
  sem mocks de importação.
- Desktop **macOS** usa o diálogo nativo real de salvar, via Acessibilidade, e
  confere os arquivos em uma pasta temporária exclusiva, removida ao terminar.
- Desktop **Windows** automatiza cenários que não dependem de diálogos nativos.
  Ações `random`/`both` usam Open copy; o salvamento não é suportado no desktop
  Windows. Para cobrir certificados e salvamento, rode o alvo web ou macOS.
- Os testes com Downloadables compilam uma configuração Tauri isolada, sem alterar
  a configuração normal do projeto. macOS e Windows usam WebView incognito; Linux
  usa um diretório de dados temporário porque o modo incognito do WebKitGTK não
  cria o contexto WebDriver no WSL. Os dados temporários são removidos após o teste.
- Ao reutilizar um binário, ele **deve ter sido compilado para testes isolados**.
  Confirme isso explicitamente com `CARTEIRO_DESKTOP_ISOLATED=1`; apenas definir
  essa variável não transforma um binário comum em isolado. Sem a confirmação,
  o teste recusa `CARTEIRO_DESKTOP_BINARY` para impedir alterações no perfil pessoal.
- Linux ainda **não automatiza diálogos nativos** de arquivos; nesse sistema, use
  `--target=web` para cenários que baixam ou selecionam arquivos. About permanece
  disponível via WebDriver. Não execute dois testes desktop simultaneamente.

## Teste do menu Configurações

```bash
pnpm test:private:settings --target=web
pnpm test:private:settings --target=desktop
pnpm test:private:settings --target=web --settings-actions=random
pnpm test:private:settings --target=web --settings-actions=8
pnpm test:private:settings --target=web --settings-actions=general-timeout,proxy-profile,certificates-ca
pnpm test:private:settings:unit
```

O comando dedicado executa **todas as 41 ações por padrão**, em perfis isolados
(38 no desktop Windows; três ações de seletor nativo são explicitamente ignoradas).
Abre Configurações pelo menu Carteiro do App Header na web e no desktop. No macOS
também clica no item do menu nativo Tauri; Windows/Linux usam seu acelerador
`Ctrl+,` via WebDriver, não o clique na barra nativa. Verifica a navegação entre
General, Proxy, Certificates, Appearance, Language e Keyboard Shortcuts e a
seleção/visibilidade de cada painel.

O [catálogo de ações](https://github.com/EspetoRx/scripts-testes-carteiro/blob/develop/settings-test/scenario.mjs) mantém casos separados:

| Seção              | Alterações verificadas                                                                                                                                                            |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| General            | HTTP/1.1 e HTTP/2; timeout e limite em MB, inclusive zero e rejeição de números inválidos; alternância de verificação SSL                                                         |
| Proxy              | Criar, editar, cancelar edição, selecionar, desativar e excluir perfil; HTTP/HTTPS/SOCKS5/SOCKS5h; validação de campos, protocolo, credenciais embutidas e autenticação           |
| Certificates       | Criar/editar/cancelar/selecionar/desativar/excluir perfil; selecionar/remover CA; par certificado/chave cliente obrigatório; limpar par e cancelar cada seletor                   |
| Appearance         | Cada uma das 13 paletas e Automático; seleção, persistência e aplicação no documento                                                                                              |
| Language           | Cada um dos seis idiomas; seleção, tradução da navegação, persistência assíncrona e atributo de idioma do documento, inclusive ao selecionar o idioma já detectado pelo navegador |
| Keyboard Shortcuts | Gravação e restauração em macOS/Windows/Linux; botões editar/cancelar, Escape, troca de plataforma durante gravação, conflitos e reset global                                     |

Os testes separados em [settings-test](https://github.com/EspetoRx/scripts-testes-carteiro/tree/develop/settings-test) também verificam
persistência após reload, mudança claro/escuro do sistema no modo Automático,
timeout e limite de resposta no transporte web real com respostas locais simuladas,
rejeição explícita de HTTP/1.1 forçado/SSL desativado/proxy/certificados na web,
encaminhamento das configurações para o transporte nativo, falhas do keyring e
execução do novo atalho de Sobre após gravação/restauração.
O IPC nativo e o keyring são simulados nesses testes de contrato: nenhuma senha
é gravada no cofre pessoal.

**Dados e isolamento:** proxies usam `proxy.example.com`, domínio reservado para
exemplos pela [RFC 2606](https://www.rfc-editor.org/rfc/rfc2606), e credenciais
sintéticas. Nenhuma request é encaminhada a um proxy público. A fixture de CA é o
[ISRG Root X1 público do Let's Encrypt](https://letsencrypt.org/certificates/),
obtido de `https://letsencrypt.org/certs/isrgrootx1.pem` e conferido por fingerprint.
Um arquivo de chave cliente sintético é gravado diretamente, sem OpenSSL, em uma
pasta temporária exclusiva; os arquivos são removidos no final, inclusive em falhas.

Os cenários de certificado verificam seleção, validação e persistência dos
caminhos, **não uma conexão TLS/mTLS ou confiança real de uma CA**. Na web,
Playwright controla o input convencional de arquivo; no macOS, Acessibilidade
controla o diálogo nativo. Windows/Linux não automatizam os seletores nativos;
use a web para o catálogo completo ou uma lista de ações sem seletores para desktop.
Na regressão desktop Windows, ações de certificado que abrem seletores são omitidas;
o alvo web executa essas mesmas ações. O restante dos controles usa WebDriver.

Cada ação restaura seus valores globais ou exclui seus perfis; as seções são
remontadas entre ações para não compartilhar formulários incompletos. Desktop
usa o mesmo binário **incognito** dos testes de Downloadables; reutilização exige
`CARTEIRO_DESKTOP_ISOLATED=1`. Não execute testes desktop simultaneamente.

### Configurações na regressão

`pnpm test:regression:all` inclui Configurações junto de Sobre e Documentação, em
ordem sorteada. A cada rodada/alvo sorteia de **1 a 41 ações distintas**, sem
reposição; os IDs sorteados e cada START/PASS aparecem no log para reprodução.

```bash
pnpm test:regression:settings --target=web --settings-actions=random
pnpm test:regression:settings --target=web --settings-actions=6
pnpm test:regression:settings --target=web --settings-actions=all
pnpm test:regression:settings --target=web --settings-actions=general-ssl,appearance-nord,language-fr
```

`--settings-actions` aceita `random`, `all`, quantidade entre 1 e 41 ou IDs
separados por vírgula. Valores inválidos, IDs duplicados/desconhecidos e
quantidades maiores que o catálogo geram erro antes de abrir a aplicação.
Sem a opção, a regressão usa `random`; o comando dedicado usa `all`.

### Referência dos comandos de teste

Prepare os repositórios independentes uma vez por checkout:

```bash
pnpm test:repositories:setup
```

Isso clona `scripts-testes-carteiro` e `tests-carteiro` como repositórios irmãos
e cria ligações locais ignoradas pelo Git. Os testes continuam sendo executados
na raiz do Carteiro.

| Comando                                                                     | Cobertura / opções                                                                                                     |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `pnpm test:private:about` / `pnpm test:private:about:unit`                  | Workflow About e helpers de automação                                                                                  |
| `pnpm test:private:application` / `pnpm test:private:tab-bar`               | Componentes, composables, Terminal e barra de abas                                                                     |
| `pnpm test:private:documentation` / `pnpm test:private:documentation:unit`  | Artigos, pesquisa, navegação e catálogos                                                                               |
| `pnpm test:private:downloadables`                                           | Catálogo completo de downloads                                                                                         |
| `pnpm test:private:settings` / `pnpm test:private:settings:unit`            | Configurações e ações por seção                                                                                        |
| `pnpm test:private:requests`                                                | Painéis, geração de código e parser de snippets                                                                        |
| `pnpm test:private:project`                                                 | Estrutura do projeto e sincronização de versão                                                                         |
| `pnpm test:private:flows`                                                   | Editor de Flows, resultados e exportação                                                                               |
| `pnpm test:private:git`                                                     | Painel Git, explorador e histórico com IPC simulado                                                                    |
| `pnpm test:private:regression-plan`                                         | Planejamento da suíte e adaptadores macOS                                                                              |
| `pnpm test:private:collections` / `pnpm test:private:collections:drag-drop` | Collections e reordenação visual                                                                                       |
| `pnpm test:private:responsive --target=web\|desktop`                        | Seletores responsivos e visibilidade dos controles                                                                     |
| `pnpm test:private:window-controls`                                         | Cenários e helpers de controles de janela                                                                              |
| `pnpm test:regression:all`                                                  | Agregado de suítes focadas; `--force` ignora o cache                                                                         |
| `pnpm test:regression:master`                                               | Plano completo aleatório; `--target`, `--runs`, `--scenario`, `--search-for-words`, `--downloadables-action`, `--settings-actions` |
| `pnpm test:regression:about` / `:documentation` / `:settings`               | Regressões master por área                                                                                             |
| `pnpm test:private:collections` / `test:regression:collections:drag-drop`   | Regressão visual de Collections e drag-and-drop                                                                        |
| `pnpm test:regression:responsive` / `:tab-bar` / `:requests-menu`           | Regressões master visuais e de menus                                                                                   |

Para validar o sorteio e as verificações de abas sem abrir a interface:

```bash
pnpm test:private:documentation:unit
```

## Organização dos componentes

Os componentes em [src/components](src/components) são agrupados por área funcional:

| Pasta              | Responsabilidade                                                                                                                                                              |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/`             | Estrutura da aplicação, cabeçalho, navegação, abas, status, loading, About e coordenação dos modais                                                                           |
| `common/`          | Componentes compartilhados entre áreas, incluindo a base de modal                                                                                                             |
| `requests/`        | Edição de requisições/respostas, autenticação, parâmetros e cookies; `request/` e `response/` separam os componentes dos painéis; `protocols/` reúne os painéis de protocolos |
| `workspaces/`      | Coleções, pastas, itens e modais de criação/importação de workspaces                                                                                                          |
| `environments/`    | Ambientes, variáveis e seus modais                                                                                                                                            |
| `flows/`           | Listagem e edição de Flows                                                                                                                                                    |
| `git/`             | Repositórios, clone, arquivos, histórico e diffs                                                                                                                              |
| `files/`           | Exportação, Markdown, autosave e recuperação de sessões de arquivos                                                                                                           |
| `history/`         | Histórico de requisições                                                                                                                                                      |
| `documentation/`   | Visualização da documentação e Downloadables                                                                                                                                  |
| `settings/`        | Seções de configurações gerais, proxy, certificados, aparência, idioma e atalhos                                                                                              |
| `developer-tools/` | Terminal e ferramentas de desenvolvimento                                                                                                                                     |

Componentes de uma funcionalidade ficam juntos, mesmo quando aparecem em regiões
distintas da interface (painel lateral, aba ou modal). O carregamento sob demanda
continua centralizado em [lazyAppComponents.ts](src/utils/app/lazyAppComponents.ts).
O cabeçalho é composto por menus, seletores e controles em
[app/header](src/components/app/header). `useHeaderController` concentra o estado
compartilhado dos menus; `useHeaderWindow` trata arraste e controles nativos.
Os estilos são compartilhados e limitados ao seletor `.app-header`, sem duplicar
o CSS em cada componente. Props e eventos públicos ficam em
[types/app/header.ts](src/types/app/header.ts).
A barra de status usa componentes em [app/status-bar](src/components/app/status-bar)
para indicadores, arquivos abertos, seletores de contexto e preferências.
`useStatusBarMenus` coordena os menus, enquanto `useFileSessionClose` controla
o fluxo de salvar e fechar arquivos. Os estilos compartilhados ficam limitados
ao seletor `.app-status-bar`.
A barra de abas é composta em [app/tab-bar](src/components/app/tab-bar):
itens, badges, menu de contexto, destinos de movimentação e progresso.
Composables separados cuidam de arraste, rolagem, renomeação e ações do menu,
mantendo os contratos públicos em [types/app/tabBar.ts](src/types/app/tabBar.ts).
Os estilos das abas são compartilhados e limitados à barra e à cópia visual
temporária criada no `body` durante o arraste.
O painel de desenvolvimento usa visões em
[developer-tools/terminal](src/components/developer-tools/terminal).
`useTerminalSessions` controla xterm/IPC e seu ciclo de vida;
`useSessionNavigation` controla a navegação entre sessões;
`useTerminalResize` trata altura, teclado e persistência.
[presets.ts](src/utils/developer-tools/terminal/presets.ts) reúne as opções de xterm, alturas, passo de redimensionamento e
níveis de log. Os tipos compartilhados com `useDeveloperTools` ficam em
`src/types/developer-tools/developerTools.ts`. Os estilos continuam em
`src/styles/developer-tools/terminal-panel.css`.
O mapa de arquivos está em [Source Structure](docs/markdown/project/source-tree.md).

A documentação é composta em [documentation](src/components/documentation):
toolbar de pesquisa, índice de tópicos, artigo, seções, navegação e Downloadables.
`useDocumentationNavigation` mantém busca, traduções e seleção da página;
`useDocumentationDownloads` trata carregamento, salvamento e abertura de cópias.
O catálogo de exemplos e seu agrupamento ficam em
[downloads.ts](src/docs/downloads.ts). O CSS compartilhado permanece limitado
ao seletor `.documentation-view`.

### Organização dos módulos TypeScript

[src/components](src/components) contém os componentes Vue; arquivos TypeScript
avulsos ficam separados conforme a responsabilidade:

| Diretório                          | Responsabilidade                                                              |
| ---------------------------------- | ----------------------------------------------------------------------------- |
| [src/composables](src/composables) | Estado reativo, watchers, eventos e ciclo de vida (`use...`)                  |
| [src/utils](src/utils)             | Funções auxiliares, integrações, catálogos, predefinições e carregamento lazy |
| [src/types](src/types)             | Modelos de domínio e contratos de props/eventos                               |

Os três diretórios usam as mesmas áreas funcionais dos componentes e estilos,
criando apenas as áreas necessárias. Subáreas como `app/header`, `app/status-bar`,
`app/tab-bar`, `developer-tools/terminal`, `flows/editor`, `git/files`,
`git/history`, `git/panel`, `requests/request` e `requests/response` mantêm
as responsabilidades específicas agrupadas, sem arquivos de reexportação nos
caminhos antigos.

Por exemplo, os componentes de requisição ficam em
[components/requests/request](src/components/requests/request), o estado em
[composables/requests/request](src/composables/requests/request) e os contratos em
[types/requests/request.ts](src/types/requests/request.ts).
Temas e atalhos ficam em [utils/settings](src/utils/settings).
Os tipos de histórico, ambientes e workspaces pertencem às respectivas áreas de
[src/types](src/types), enquanto navegação e abas pertencem a `app`.

Os módulos maiores mantêm suas entradas públicas e delegam responsabilidades
específicas aos seguintes arquivos e subdiretórios:

| Área                   | Divisão de responsabilidades                                                                                                                                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Geração de código      | [code-generators](src/utils/requests/code-generators) separa catálogo, preparação da requisição, helpers, flows e templates por família de linguagem                                                                                                         |
| Importação de snippets | [code-parser](src/utils/requests/code-parser) separa expressões, metadados, headers e corpo; [requestCodeParser.ts](src/utils/requests/requestCodeParser.ts) coordena a interpretação                                                                        |
| Execução de flows      | [runner](src/composables/flows/runner) executa passos/scripts e despacha requisições; [protocols](src/utils/flows/protocols) implementa os transportes; [useFlowRunner.ts](src/composables/flows/useFlowRunner.ts) mantém agendamento e estado compartilhado |
| Arquivos               | [sessions](src/composables/files/sessions) separa registro reativo, persistência/recuperação, autorização e autosave; [requests](src/composables/files/requests) separa importação e exportação                                                              |
| Estado da aplicação    | [state](src/composables/app/state) separa sincronização das coleções e navegação/reutilização das abas; [useAppState.ts](src/composables/app/useAppState.ts) compõe a API                                                                                    |
| Workspaces             | [useWorkspacePersistence.ts](src/composables/workspaces/useWorkspacePersistence.ts) concentra hidratação, normalização e persistência; [useWorkspaces.ts](src/composables/workspaces/useWorkspaces.ts) mantém as operações de domínio                        |
| Git                    | [workspace](src/composables/git/workspace) separa abas, clone e status; [panel](src/composables/git/panel) separa estado, comandos e atualização do repositório; [files](src/composables/git/files) separa árvore/listeners e ações de arquivos              |

Os contratos compartilhados permanecem nas áreas correspondentes de
[src/types](src/types). Estado singleton, watchers e APIs públicas continuam
centralizados nos módulos responsáveis, sem duplicação de instâncias.

### Organização dos estilos

[src/styles](src/styles) segue as mesmas áreas funcionais dos componentes:
`app`, `common`, `requests` (incluindo `protocols`), `workspaces`,
`environments`, `flows`, `files`, `history`, `documentation`, `settings`
e `developer-tools`. Arquivos CSS usam nomes em kebab-case.

Estilos da estrutura global ficam em `app/app-shell.css`; o realce de variáveis
compartilhado pelos editores permanece em `common/environment-variables.css`.
O CSS dos controles de redimensionamento está em `app/window-resize-handles.css`,
importado com `scoped` pelo componente. Os demais estilos também preservam
seu escopo original; estilos reutilizados são importados da área responsável.

## Contribuição

Contribuições são bem-vindas. Abra uma issue para discutir mudanças maiores ou envie um pull request com uma descrição objetiva do comportamento alterado e das verificações realizadas.
