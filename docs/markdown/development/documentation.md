## Documentação

O guia de [grupos de editores e análise de execuções](../project/execution-analysis.md)
detalha divisões por arraste, comparação de respostas, filtros de flows,
relatórios JSON/CSV, retenção local e cuidados com dados sensíveis.

A documentação incorporada à aplicação detalha requests, respostas, autenticação, headers e cookies, ambientes, workspaces, flows, histórico, arquivos, snippets, preferências, segurança e solução de problemas. A árvore de código-fonte também está em [docs/markdown/project/source-tree.md](docs/markdown/project/source-tree.md).

No menu Carteiro → Documentação, os tópicos **Git no desktop** e **Explorador de arquivos no desktop** cobrem o uso das integrações locais: configuração por Workspace, commits, sincronização, histórico/diffs, branches/remotes/stash/tags e operações de arquivos com edição e salvamento automático.

**Carteiro → Documentação** abre uma aba única com prefixo **DOC**, título **Documentação** e sem renomeação. Acionar novamente seleciona a aba existente; **Notas da versão** reutiliza a mesma aba no tópico de versões. A aba pode ser fechada e não participa de exportação de requisições ou salvamento na Collection.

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
