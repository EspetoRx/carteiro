# Progresso do Carteiro

## Estado atual

O Carteiro já oferece um fluxo desktop funcional para configurar e enviar requests HTTP, inspecionar respostas, organizar trabalho por projeto e automatizar sequências de chamadas. Dados de trabalho e preferências ficam no perfil local da aplicação; arquivos do Carteiro podem ser abertos e, quando autorizado, atualizados por autosave.

## Funcionalidades concluídas

### Cliente HTTP

- [x] Envio de `GET`, `POST`, `PUT`, `PATCH` e `DELETE` por backend Rust com `reqwest`.
- [x] Na versão Web, envio HTTP direto do navegador com `fetch` (sem backend ou proxy próprio do Carteiro), cancelamento e timeout por `AbortController`.
- [x] Tratamento das limitações do navegador na Web, incluindo CORS, headers bloqueados e opções de transporte incompatíveis; recursos como proxy, certificados de cliente e Digest permanecem disponíveis apenas no desktop quando suportados.
- [x] Configuração de URL, query params, headers, autenticação e body JSON, texto, URL-encoded ou multipart/form-data com campos e arquivos.
- [x] Validação de JSON após resolução de variáveis, interrompendo o envio de requests inválidas, inclusive em flows.
- [x] Resolução de variáveis `{{chave}}` do ambiente ativo na preparação de requests.
- [x] Scripts pre-request e scripts de teste com acesso controlado a variáveis e resposta.
- [x] Autenticação Bearer, JWT Bearer, OAuth 2.0 por token, Basic, API Key, Digest, OAuth 1.0, Hawk, AWS Signature v4 e Akamai EdgeGrid; NTLM é identificado como não suportado e não é enviado silenciosamente.
- [x] Headers automáticos e gerados pelo transporte, com controles para evitar overrides incompatíveis.

### Respostas e cookies

- [x] Exibição de status, duração, headers e body, com formatação, cópia e busca.
- [x] Formatação de respostas JSON válidas e indentação de XML válido; conteúdo malformado permanece disponível sem alterações.
- [x] Preview HTML e de imagens, além de viewer PDF conforme suporte do WebView.
- [x] Preservação de respostas binárias, identificação de MIME/tamanho e download de respostas.
- [x] Cookie jar local com captura de `Set-Cookie` e envio conforme domínio, path, segurança e expiração.

### Organização e automação

- [x] Workspaces com pastas, requests salvas, ambientes e flows.
- [x] Sincronização de alterações entre requests salvas e abas vinculadas.
- [x] Abas múltiplas, independentes e reordenáveis, com criação, duplicação, renomeação e ações de fechamento.
- [x] Histórico persistido localmente com reabertura e remoção individual ou total.
- [x] Ambientes persistidos localmente, seleção do ambiente ativo e edição de variáveis.
- [x] Flows sequenciais baseados em requests da coleção, com delay, repetição, pausa, retomada, parada e resultados por etapa.
- [x] Geração de snippets cURL, JavaScript Fetch, JavaScript Axios e Python Requests.

### Arquivos, desktop e preferências

- [x] Interface Vue compartilhada entre desktop e Web, com transporte HTTP por Tauri/Rust no desktop e pelo navegador na Web.
- [x] Formatos próprios `.creq`, `.cwsk`, `.cenv` e `.cflw` para requests, workspaces, ambientes e flows.
- [x] Autosave opcional no arquivo de origem importado, com estado de gravação indicado na interface.
- [x] Exportação de resultados de flows em JSON e download de respostas.
- [x] Preferências locais de tema claro, escuro ou do sistema e suporte de interface a seis idiomas.
- [x] Menus de aplicação e menus nativos, métricas disponíveis na barra de status e integração desktop com Tauri 2.

## Trabalho recente no repositório

- [x] Extraída de `App.vue` a responsabilidade de importar/exportar workspaces e registrar sessões de arquivo para `useWorkspaceFileHandler`.
- [x] Atualizado o contrato de `useFlowActions` para declarar o `workspaces` que já era usado na implementação.
- [x] Adicionado `docs/markdown/project/source-tree.md` com as árvores das pastas `src` e `src-tauri`, sem os artefatos gerados de `target`.
- [x] Ampliado o README para descrever funcionalidades atuais, formatos, armazenamento local, ressalvas de segurança e instruções de desenvolvimento.
- [x] Esclarecida a arquitetura Web: as chamadas HTTP são feitas pelo navegador do usuário, sem backend próprio do Carteiro, e ficam sujeitas às regras do navegador, como CORS.
- [x] Reorganizados scripts de teste e exemplos/documentação em `docs` por área e assunto; regressão desktop agora valida Quit Carteiro via clique ou atalho.
- [x] Regressão desktop valida minimizar, maximizar/restaurar, fechar, cursor de movimento, arraste/snap nas quatro bordas e duplo clique nas áreas de título da janela.
- [x] Painel de execução dos flows alterna entre etapas e respostas lado a lado ou empilhadas, salva a preferência localmente, inicia lado a lado e oculta o controle em telas estreitas.
- [x] Textos do Flow Runner, controles das etapas, resultados e erros próprios da execução internacionalizados nos seis idiomas disponíveis.
- [x] Alertas nativos substituídos por modais acessíveis com mensagens localizadas e exibição em fila nos seis idiomas.

## Distribuição e releases

- [x] Automatizar builds e empacotamento para macOS, Windows e Linux.
- [x] Publicar notas de versão, instruções de atualização e matriz de compatibilidade.

## Melhorias anteriores já realizadas

- [x] Criada uma suíte de testes automatizados com testes unitários, regressões de interface e cenários para desktop e Web, incluindo comandos agregados e por área.
- [x] Implementadas assinaturas OAuth 1.0 (HMAC-SHA1/SHA256), Hawk (SHA-1/SHA-256), AWS Signature v4 e Akamai EdgeGrid no envio HTTP e em flows, com validação de campos obrigatórios.
- [x] Documentado NTLM como não suportado: o transporte desktop não implementa a negociação e a Web não expõe o desafio necessário. O envio falha explicitamente em vez de omitir autenticação.
- [x] Adicionado multipart/form-data com campos habilitáveis, upload de arquivos e serialização binária comum aos transportes Web e desktop; boundary é criado no envio e o Content-Type gerado inclui esse boundary.
- [x] Adicionada validação do payload multipart, validação de JSON no painel e nos flows, e formatação de resposta XML sem alterar XML malformado.
- [x] Movidos os testes de referências de assinatura e de formatos de corpo/resposta para o repositório de testes; incluídos na suíte privada de requests e no cenário `npm run test:regression:request-formats`.
- [x] Adicionado filtro para localizar itens no histórico de requests.
- [x] Implementada importação e exportação para vários formatos de clientes de API, com documentação das limitações e perdas de conversão.
- [x] Integrado o armazenamento de credenciais do sistema operacional para senhas de perfis de proxy no desktop.
- [x] Extraída parte da coordenação de `App.vue` para composables e handlers por domínio e adicionada documentação da árvore do projeto.
- [x] Adicionados testes de integração com servidor local controlado para resolução de variáveis, autenticação, cookies, autosave e execução de flows na Web e no desktop (`pnpm test:private:integration`, `pnpm test:regression:integration`), além de testes do transporte HTTP Rust (`pnpm test:rust:http`).
- [x] Adicionadas verificações de tipos (`pnpm typecheck`) e lint (`pnpm lint`), agregadas em `pnpm check` e disponíveis no workflow manual `quality.yml`.

## Melhorias recentes implementadas

### Interoperabilidade
   - [x] Scripts de Postman, Insomnia, Bruno e Hoppscotch são traduzidos para a API `ct.*` na importação (com herança de coleção/pastas) e de volta na exportação para Postman, Apidog, Insomnia, Hoppscotch e Bruno; chamadas sem equivalente ficam comentadas.
   - [x] Autenticação OAuth 1.0, Hawk, EdgeGrid e JWT pronto, herança `inherit` e variáveis secretas (mascaradas no Carteiro) preservadas nos formatos que as suportam.
   - [x] Aviso pós-importação lista scripts parciais/comentados, autenticação não suportada, segredos sem valor e descrições descartadas; a matriz de conversão e as diferenças da Web estão em `docs/examples/third-party-imports/SOURCES.md`, com as suítes `external-import-fidelity` e `external-export-fidelity`.

### Análise e comparação de execuções
   - [x] Grupos de editores com divisões horizontais/verticais aninhadas por arraste, prévia de destino, redimensionamento, retorno de abas, fechamento por grupo e restauração local de layout/rascunhos.
   - [x] Comparação das duas últimas respostas HTTP concluídas por aba aberta e dos resultados atual/anterior de flows, com diferenças em status, headers e body; diff textual inline/lado a lado e comparação binária explícita.
   - [x] Filtros combináveis de texto, resultado e classe HTTP nos flows, revisão detalhada de asserções/erros/logs e exportação dos resultados filtrados em JSON/CSV com índices originais e proteção contra fórmulas de planilha.
   - [x] Guia em [grupos de editores e análise de execuções](docs/markdown/project/execution-analysis.md), documentação incorporada e suítes privadas/visuais com servidor local, além do cenário regressivo `pnpm test:regression:execution-analysis --target=both`.

### Proteção de credenciais
   - [x] Valores de variáveis marcadas como secretas usam o cofre do sistema no desktop; na Web permanecem no localStorage com aviso. A tela de autenticação também informa a persistência local das credenciais de requests.
   - [x] Novos itens do histórico removem credenciais detectáveis e registros antigos podem ser sanitizados. Exports mostram os locais identificados e removem os valores por padrão; em Configurações > Segurança, arquivos existentes podem ser revisados e uma cópia sanitizada pode ser salva sem sobrescrever o original.

### Arquitetura e tipos
   - [x] Extrair coordenação de menu, exportação, sincronização de workspace, fluxo ativo, árvore de workspaces e conexão Socket.IO para componentes e composables por domínio; `App.vue` permanece como raiz de composição.
   - [x] Substituir usos explícitos de `any` nos componentes, composables e contratos de requests, scripts e flows por tipos mais precisos.
   - [x] Atualizar a árvore e a documentação dos contratos compartilhados; componentes extensos foram reduzidos, restando `App.vue` como único SFC acima de 400 linhas.

### Contratos OpenAPI
   - [x] Importar especificações OpenAPI 3.0/3.1 em JSON ou YAML para criar requests organizadas por tags e operações.
   - [x] Exibir a documentação da operação e validar parâmetros e bodies contra o schema; reimportações atualizam operações correspondentes e preservam requests removidas como desatualizadas.
   - [x] Exportar a documentação da API em JSON ou YAML, com confirmação e sanitização de credenciais detectáveis.

### Acessibilidade e navegação por teclado

- [x] Diálogos compartilhados com foco inicial, contenção de Tab/Shift+Tab, fundo inerte, Escape e restauração do foco, inclusive em modais sobrepostos. Enter não confirma acidentalmente o modal que acabou de abrir.
- [x] Abas de editores e seções de requests com nomes localizados, semântica ARIA, seleção por setas/Home/End, foco itinerante e vínculo ao painel. Overflow compacto operável por teclado; F2 renomeia e Delete fecha a aba de editor focada.
- [x] Editores de código com nomes acessíveis e Tab liberado para navegação por padrão; indicação de foco visível, incluindo cores forçadas do sistema.
- [x] Separadores de painéis, grupos de editores, flows, barras laterais, configurações e terminal operáveis por setas, Shift+setas, Home/End e Enter para restaurar o tamanho inicial.
- [x] Suítes privadas `pnpm test:private:accessibility`, `pnpm test:private:accessibility:unit` e regressiva `pnpm test:regression:accessibility`, com adaptadores Web, macOS AX e desktop Windows/Linux WebDriver.

### Leitores de tela: semântica, contraste e reflow

- [x] Anúncios localizados nos seis idiomas para início/conclusão HTTP, erro, cancelamento, testes/scripts e estados/progresso de flows, sem ler conteúdo sensível. Resultados salvos não simulam uma nova execução.
- [x] Nome acessível da URL, abas da resposta com semântica e teclado, busca com botões nomeados, números de linha decorativos e ordem visual/DOM/foco consistente no modo compacto.
- [x] Testes privados `pnpm test:private:screen-reader`, `pnpm test:private:screen-reader:unit` e regressivos `pnpm test:regression:screen-reader`, com fixtures HTTP locais e adaptação nativa por plataforma.
- [x] Matriz automatizada dos seis idiomas e temas claro/escuro padrão: contraste de texto >= 4.5:1 (3:1 para texto grande), foco >= 3:1 e reflow equivalente a 200%/400% em 640/320 CSS px. Não equivale a escuta real nem a zoom nativo.
- [x] Protocolo documentado de VoiceOver/macOS, NVDA/Windows e Orca/Linux em [acessibilidade](docs/markdown/project/accessibility.md), distinguindo PASS, FAIL e SKIP.

### Navegação sem mouse e infraestrutura contínua

- [x] Alt+Shift+Esquerda/Direita reordena abas; Alt+Shift+Cima/Baixo move entre grupos na ordem estrutural, sem circular nos limites. Foco, rascunhos e persistência são preservados; grupos vazios são podados.
- [x] Menus do header/contexto com setas/Home/End e busca por prefixo; submenus devolvem o foco. Árvore de collections com expansão, pai/filho e foco itinerante; lista de flows com setas, prefixos e Enter/Espaço. Shift+F10 abre menus de contexto.
- [x] Suítes privadas `pnpm test:private:navigation`, `pnpm test:private:navigation:unit` e regressiva `pnpm test:regression:navigation`, com Web/Windows/Linux WebDriver e macOS AX especializado, usando fixtures isoladas.
- [x] Relatórios/dashboard separam passos ignorados, execução ignorada e parcial de aprovação completa; cache não reaproveita SKIP/parcial. Modo estrito de CI reprova execução incompleta sem ocultar o motivo.
- [x] Workflow de matriz Web em macOS/Windows/Linux e jobs nativos confiáveis, somente manuais/semanais, com artefatos/resumos por sistema; sem checks automáticos em PRs ou pushes. Provisionamento de GUI, drivers e permissões é externo e permanece pendente.

### Aproximação dos fluxos Web e desktop

- [x] Painel Web na Collection com importação/exportação `.cwsk`, recuperação explícita e solicitação de armazenamento persistente, sem backend próprio.
- [x] Cópias automáticas de recuperação em IndexedDB (último snapshot e snapshot anterior à primeira gravação da sessão), importadas como cópias independentes com tratamento de conflitos.
- [x] Falhas de quota, dados inválidos e IndexedDB notificadas; inicialização não sobrescreve conteúdo inválido. Upload/download continuam como alternativa a arquivos/autosave autorizados nos navegadores compatíveis.
- [x] Avisos sobre origem/perfil, limpeza de dados, credenciais não criptografadas e limites de APIs, CORS, HTTPS, cookies e recursos exclusivos do desktop; HTTP Web continua via `fetch` direto.
- [x] Build com assets relativos e workflow manual de publicação estática na branch `gh-pages` do repositório público `EspetoRx/carteiro_releases`, via `PUBLIC_REPO_TOKEN`, sem alterar a `main` de releases nem usar servidor de APIs. Publicação efetiva exige configurar Pages e executar o workflow.
- [x] Guia [Web e desktop](docs/markdown/project/web-desktop.md), documentação incorporada e suíte `pnpm test:web-workspaces` com quota, corrupção, recuperação, import/export, handles e hospedagem em subdiretório.

## Próximas melhorias propostas

Estas sugestões ainda não estão concluídas; devem ser priorizadas conforme as necessidades do produto.

1. **Concluir validação nativa com leitores de tela**
   - Executar e registrar a escuta real com VoiceOver no macOS, NVDA no Windows e Orca no Linux, incluindo anúncios de execução, erros e resultados. Semântica automatizada não substitui essa validação.
   - Validar zoom real de 200%/400% e contraste nativo, nos seis idiomas; a matriz automatizada atual cobre reflow equivalente e controles HTTP nos dois temas padrão, não todos os temas/editores/previews.

2. **Ativar e comprovar os runners nativos contínuos**
   - Provisionar runners GUI dedicados macOS/Windows/Linux com permissões e drivers documentados; publicar os novos scripts em `develop` e habilitar `CARTEIRO_NATIVE_RUNNERS_ENABLED`.
   - Executar e registrar as suítes privadas/regressivas nos três sistemas, verificando os motivos de SKIP/parcial e a execução semanal. Workflow configurado não equivale a runners já provisionados ou Windows/Linux aprovados.

3. **Expandir a navegação de listas e atalhos**
   - Estender a navegação por prefixo às outras listas extensas após revisar seus campos editáveis e ações internas.
   - Avaliar feedback localizado de posição/destino após movimentar abas e personalização dos atalhos de grupos sem conflitar com leitor de tela ou sistema.

## Pendências de validação das melhorias recentes

- A nova navegação privada e regressiva passou na Web e no macOS AX real, junto da acessibilidade existente. Os 53 testes focados de helpers, foco, relatórios/dashboard e cache passaram; typecheck/lint/build e a estrutura YAML da matriz também foram validados. Windows/Linux nativos e os runners contínuos ainda dependem de execução nas respectivas plataformas. Provisionamento/permissões não foram alterados pela aplicação.

- Leitores de tela: a matriz Web passou nos seis idiomas e temas padrão, com contraste mínimo medido de 5.13:1; anúncios HTTP via AX macOS também passaram nos seis idiomas, incluindo erro e cancelamento. Escuta VoiceOver/NVDA/Orca e zoom nativo permanecem pendentes; contraste/reflow CSS nativo macOS é SKIP nesse adaptador. Windows/Linux precisam executar suas suítes nos respectivos sistemas. SKIP não significa aprovação.
- A navegação por teclado passou os cenários privados/regressivos Web e macOS AX, os testes compartilhados de foco/redimensionamento e as regressões existentes de TabBar, Flow Editor e Git. O adaptador AX trata identificadores ausentes e usa leitura estrutural sem consultas repetidas de ancestrais para evitar o limite de System Events. Windows/Linux precisam executar seus adaptadores nos respectivos sistemas; a validação manual com leitores de tela permanece pendente.
- Tipos, lint e build passaram após as mudanças de acessibilidade. Os 12 testes HTTP Rust passaram isoladamente, mas `pnpm check` também apresentou falha intermitente no teste existente `enforces_request_timeout` (limite de tempo de parede de 3 segundos); o código Rust não foi alterado nesta melhoria.
- A análise de execuções passou 14 testes privados unitários/visuais e o cenário regressivo nos alvos Web e desktop macOS, incluindo arraste real e exportação JSON/CSV por diálogos nativos. Também passaram as regressões existentes de Flow Editor, TabBar e documentação; build e tipos passaram, com lint sem erros (avisos preexistentes). Os adaptadores Windows/Linux ainda precisam ser executados nesses sistemas.
- As assinaturas de OAuth 1.0, Hawk, AWS Signature v4 e EdgeGrid passaram testes locais comparados com cálculos independentes. Ainda falta validar chamadas contra sandboxes/provedores reais com credenciais de teste; esses testes não foram executados por não haver credenciais disponíveis.
- NTLM continua deliberadamente sem implementação: se for necessário suportá-lo, falta implementar a negociação no transporte desktop e definir uma estratégia para Web, cujas APIs não expõem o desafio NTLM genérico.
- Multipart mantém cobertura de serialização, bytes binários, validação e compilação dos transportes. A regressão `request-formats` executa os testes Web e, no desktop, abre o seletor nativo de arquivo por plataforma, envia o arquivo a um servidor HTTP local e compara os bytes recebidos. A execução integrada passou em macOS; os adaptadores existentes para Linux e Windows foram adicionados, mas ainda precisam ser executados nesses sistemas. Ainda falta a integração com servidor local no runtime Web; os arquivos continuam incorporados em Base64 ao estado salvo, sem limite de tamanho específico, e a conversão para formatos externos precisa ser verificada quanto à preservação dos arquivos.
- A validação atual `npm run test:regression:request-formats` passou em macOS nos alvos Web e desktop, incluindo os oito testes Web e o upload binário pelo diálogo nativo macOS. `npm run build` e `npx tsc --noEmit` também passaram após as mudanças. A suíte privada `npm run test:private:requests` anteriormente passou os oito testes movidos, mas o conjunto terminou com 10 falhas em testes existentes de importação/exportação por falta de fixtures `docs/examples/third-party-requests`; a regressão visual `request-settings-panels` também expirou aguardando o menu inicial em uma execução anterior. `cargo check --manifest-path src-tauri/Cargo.toml` havia passado antes desta mudança, que não alterou código Rust.

## Observações

- Dados como requests, workspaces, ambientes, histórico e cookies são locais ao perfil da aplicação; não há sincronização em nuvem descrita como funcionalidade atual.
- Cookies não são incluídos nos arquivos exportados.
- Autosave altera diretamente o arquivo de origem quando habilitado; mantenha cópias de segurança de arquivos importantes.
- O Carteiro não é um cofre de segredos. Revise credenciais antes de compartilhar arquivos, snippets ou histórico.
- Electron não é usado pela aplicação; as referências encontradas estão limitadas a dados de exemplo e documentação de importação do Advanced REST Client.
- O repositório possui testes automatizados unitários e de regressão; a cobertura de cenários de integração e as verificações de lint e tipos devem ser avaliadas continuamente.
