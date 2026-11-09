# Acessibilidade: teclado e leitores de tela

A interface Vue compartilha os controles abaixo entre Web, macOS, Windows e Linux.
Atalhos configuraveis continuam usando Command no macOS e Ctrl no Windows/Linux;
consulte Configuracoes > Atalhos para as combinacoes ativas.

## Abas e editores

- Tab entra na aba selecionada; setas, Home e End selecionam e focam outra aba.
- Nas abas de editores, F2 inicia a renomeacao e Delete fecha a aba focada.
- Com foco na aba, Alt+Shift+Esquerda/Direita reordena dentro do grupo,
  sem circular nos limites. Alt+Shift+Cima/Baixo move para o grupo anterior/
  seguinte na ordem estrutural das divisoes (primeiro ramo antes do segundo).
  No macOS, Alt corresponde a Option. Grupos vazios sao removidos; foco,
  identidade, rascunhos e persistencia usam o mesmo mecanismo do arraste.
  Essas teclas nao agem dentro de campos ou editores e nao usam Ctrl/Command.
- Shift+F10 (ou a tecla de menu de contexto) abre o menu da aba/request/pasta;
  Escape restaura o controle de origem quando ele ainda existe.
- O botao de fechar anuncia tambem o nome da request.
- Em telas compactas, Enter abre o menu de overflow das secoes da request.
  Setas/Home/End navegam pelas opcoes; Enter seleciona; Escape retorna ao botao.
- Tab deixa o editor de codigo por padrao, sem inserir indentacao. O comando
  nativo do Monaco para alternar o modo de foco de Tab continua disponivel
  pela paleta de comandos. O fallback textual de body tambem permite sair com Tab.

## Dialogos

Ao abrir um dialogo, o foco vai para um campo ou uma acao segura. Tab e Shift+Tab
permanecem no dialogo. O restante da interface fica inerte enquanto ele esta
aberto, e os atalhos de menu da aplicacao nao alteram requests em segundo plano.
Escape fecha apenas o dialogo superior e o foco retorna ao controle de origem,
quando ele ainda existe. Enter confirma campos de formulario sem reaproveitar
o keyup da tecla que abriu o dialogo.

## Menus, arvore e listas

- Nos botoes de menu do header, Cima/Baixo abre e foca a ultima/primeira
  opcao. Esquerda/Direita percorre os botoes. Dentro do menu, Cima/Baixo,
  Home/End e digitacao por prefixo percorrem opcoes visiveis/habilitadas.
- Direita abre um submenu; Esquerda ou Escape fecha apenas esse nivel e
  restaura o botao. No nivel principal, Escape fecha e retorna ao header.
  Menus de contexto teletransportados usam a mesma navegacao.
- A arvore de collections tem um ponto de entrada por Tab e nomes de
  pastas/requests. Cima/Baixo e Home/End percorrem apenas linhas visiveis;
  Direita expande ou entra no primeiro filho; Esquerda recolhe ou vai ao pai.
  Enter/Espaco ativa. Botoes de acao internos continuam operaveis por Tab.
- A lista de flows usa a mesma navegacao linear e ativacao. Digitar procura
  prefixos sem distinguir maiusculas/acentos; letras repetidas circulam
  entre correspondencias. O buffer termina apos 700 ms de inatividade.
  Inputs, composicao de texto e combinacoes Alt/Ctrl/Command nao sao capturados.

## Redimensionamento

Os separadores possuem nome, orientacao, valor e limites acessiveis:

- Setas no eixo do separador ajustam o tamanho.
- Shift+setas usa um passo cinco vezes maior.
- Home e End atingem os limites minimo e maximo.
- Enter restaura o tamanho inicial; duplo clique continua disponivel onde existia.

## Testes

Execute pela raiz da aplicacao:

```sh
pnpm test:private:accessibility
pnpm test:private:accessibility:unit
pnpm test:regression:accessibility
pnpm test:private:navigation
pnpm test:private:navigation:unit
pnpm test:regression:navigation
```

As suites de navegacao executam Web e desktop sequencialmente. Para selecionar
um alvo diretamente, preservando os symlinks dos repositorios de testes:

```sh
node scripts/run-test-command.mjs --run scripts-testes-carteiro/accessibility-test/accessibility.test.mjs --target=web
node scripts/run-test-command.mjs --run scripts-testes-carteiro/accessibility-test/accessibility.test.mjs --target=desktop
```

Web usa Chromium e teclas reais do Playwright. Windows/Linux usam o runtime
Tauri isolado e teclas WebDriver. macOS usa a arvore de acessibilidade e teclas
AppleScript reais, sem substituir o desktop por Chromium. O terminal/IDE precisa
de Automacao para System Events e Acessibilidade nas configuracoes de privacidade.
Se o preflight macOS nao responder, o alvo nativo informa SKIP, nunca PASS.
Os adaptadores ainda precisam ser executados nos respectivos sistemas; estes
testes nao substituem uma revisao manual com leitores de tela.

Os cenarios `navigation` usam uma collection artificial e nenhum endpoint real:
requests usam example.invalid e nao sao enviadas. Web e Windows/Linux validam
reordenacao, limites, movimentos, poda, foco, rascunhos e reload; macOS importa
uma fixture local via dialogo nativo, recusa autosave e verifica a arvore AX,
abas/grupos/menus e flows com teclas reais. O adaptador macOS nao mede reload/
conteudo de rascunhos; esses invariantes sao verificados na Web e nos helpers.
Fixtures e runtimes sao descartados ao terminar.

Depois do reload, Web e WebDriver Windows/Linux aguardam o botao da barra
lateral de collections, alem do header e do fim do carregamento. O painel so
e aberto se `aria-pressed` nao estiver ativo; a pasta da fixture e aguardada
em seguida. Isso evita fechar o painel durante a montagem assincrona no
Ubuntu/WSL, sem aumentar timeouts nem ignorar verificacoes.

Para selecionar o alvo com relatorio persistente:

```sh
node scripts/run-test-command.mjs --run scripts-testes-carteiro/test-report/run.mjs test:private:navigation -- scripts-testes-carteiro/navigation-test/navigation.test.mjs --target=web
node scripts/run-test-command.mjs --run scripts-testes-carteiro/test-report/run.mjs test:regression:navigation -- scripts-testes-carteiro/regression-test/regression.test.mjs --scenario=navigation,accessibility --target=desktop
```

## Validacao continua e estados dos relatorios

O workflow [Navigation accessibility](../../../.github/workflows/navigation.yml)
executa testes Web privados/regressivos e helpers nos runners hospedados de
macOS, Windows e Linux, somente manualmente e semanalmente. Nao ha gatilhos
de pull request ou push; esses testes nao adicionam checks aos merges de
`develop` para `release` ou de `release` para `main`.
Jobs nativos separados usam runners `self-hosted`, `carteiro-accessibility`
e o label de sistema `macOS`, `Windows` ou `Linux`.

O operador deve provisionar uma maquina/perfil exclusivo de testes:

| Sistema | Preparacao externa do runner |
| --- | --- |
| macOS | Sessao GUI desbloqueada; Xcode/CLI e Rust; Automacao de System Events e Acessibilidade autorizadas para o processo que executa Node/AppleScript. |
| Windows | Sessao interativa de usuario, nao um servico; Rust/MSVC/WebView2; tauri-driver e msedgedriver compativel com Edge no PATH (ou TAURI_DRIVER/TAURI_NATIVE_DRIVER explicitos). PowerShell e Git Bash para publicacao do resumo. |
| Linux | Sessao grafica dedicada com DISPLAY/Wayland, D-Bus e AT-SPI disponiveis; dependencias Tauri/WebKitGTK, Rust, tauri-driver e WebKitWebDriver no PATH (ou caminhos explicitos). |

As suites nao concedem permissoes nem ativam leitores de tela. A configuracao
precisa ser feita e validada pelo operador; a presenca de ferramentas nao
comprova escuta VoiceOver/NVDA/Orca. Habilite a variavel de repositorio
`CARTEIRO_NATIVE_RUNNERS_ENABLED=true` somente apos provisionar os tres runners.
Sem ela, o job nativo semanal e ignorado no GitHub, nao aprovado. Uma execucao
manual com `native=true` tambem o habilita, somente no branch padrao confiavel.
Codigo de pull requests nunca roda nesses runners com permissoes de desktop.

Scripts e relatorios vivem nos repositorios externos de testes. Publique as
alteracoes dos scripts em `develop` antes de ativar o workflow: o setup clona
essa branch e nao inclui arquivos locais ainda nao publicados. As execucoes
geram artefatos por OS/alvo e um dashboard no resumo do job, sem commit automatico.

Cada relatorio agora separa `passedSteps`, `failures` e `skippedSteps`:

- `passed`: processo concluido sem SKIP.
- `skipped`: processo sem falha, mas com SKIP e nenhum passo aprovado.
- `partial`: houve passos aprovados e SKIP; nao e aprovacao completa.
- `failed`/`interrupted`: falha/interrupcao tem precedencia sobre SKIP.

Uma linha SKIP contendo a palavra PASS nunca entra nos passos aprovados.
Dashboards mostram contagens, motivos e estados distintos por alvo/cenario;
porcentagens incluem os casos ignorados no denominador. Cache reutiliza apenas
execucoes completamente aprovadas. `CARTEIRO_REQUIRE_COMPLETE=1`, usado nos
jobs de navegacao, devolve erro para SKIP/parcial sem apagar o estado real do
relatorio. Localmente, SKIP nao causa codigo de erro por padrao.
Relatorios antigos sem `skippedSteps` continuam legiveis, mas nao sao
reclassificados retroativamente; reexecute-os para obter evidencia atual.

Na validacao local, as suites privadas/regressivas de navegacao passaram na
Web e no desktop macOS AX real, incluindo a suite existente de acessibilidade.
Os 53 testes focados de helpers, foco, relatorios/dashboard e cache passaram,
assim como typecheck/lint/build e a verificacao estrutural do YAML do workflow.
O adaptador AX ignora identificadores ausentes e usa uma unica travessia
estrutural, sem consultar repetidamente os ancestrais de cada aba; os timeouts
continuam limitados. Os runners GitHub e Windows/Linux nativos ainda nao foram
executados nesta validacao.

## Anuncios de execucao e privacidade

O painel de resposta tem uma regiao de status persistente, educada (`polite`)
e atomica. Ela informa inicio, conclusao com status HTTP e duracao arredondada
em milissegundos, cancelamento e falha. Respostas HTTP 4xx/5xx sao execucoes
concluidas com o respectivo status, nao sucessos. Assercoes e erros de scripts
de teste e pos-requisicao sao resumidos por contagem.

Flows anunciam execucao, pausa, retomada, conclusao, interrupcao e erro,
incluindo quantidade de resultados, falhas HTTP/transporte e falhas de
assercoes/scripts. O contador visual nao duplica os anuncios durante a execucao.
Reabrir resultados salvos nao anuncia uma nova execucao.

Os anuncios nao leem URL, nome da request/flow, headers, body, nomes de assercoes,
logs ou detalhes de erros, pois podem conter segredos. Esses detalhes continuam
disponiveis para revisao deliberada no painel. Os numeros de linha da resposta
sao decorativos para leitores de tela. A URL possui nome acessivel; as abas da
resposta usam setas/Home/End, e a busca possui botoes e nomes localizados;
Escape fecha a busca e devolve o foco ao controle de origem.
Em telas compactas, a ordem visual e de foco e metodo, URL, Enviar.

## Testes de leitores de tela, contraste e reflow

```sh
pnpm test:private:screen-reader
pnpm test:private:screen-reader:unit
pnpm test:regression:screen-reader
```

Para escolher um alvo:

```sh
node scripts/run-test-command.mjs --run scripts-testes-carteiro/screen-reader-test/screen-reader.test.mjs --target=web
node scripts/run-test-command.mjs --run scripts-testes-carteiro/screen-reader-test/screen-reader.test.mjs --target=desktop
```

As suites usam o padrao de runtimes isolados, relatorios e registro regressivo
do projeto. Somente um servidor HTTP local com fixtures artificiais e utilizado.
Os testes unitarios montam os componentes reais e cobrem estados, scripts,
privacidade e traducoes em ingles, portugues, espanhol, frances, japones e chines.

Na Web (Chromium) e nos desktops Windows/Linux (WebDriver), o cenario integrado
mede os controles renderizados dos paineis de request/resposta nos temas
`light-default` e `dark-default`, nos seis idiomas:

- Luminancia linear WCAG, composicao de fundos com alpha e contraste de texto
  normal >= 4.5:1 (>= 3:1 para texto grande). O menor valor medido aparece no log.
- Indicadores de foco >= 2 CSS px e contraste >= 3:1 nos campos de metodo/URL
  e na aba selecionada da resposta.
- Ordem DOM, posicoes visuais, Tab e rotulos sem recorte.
- Reflow equivalente a uma janela de 1280 CSS px com ampliacao de 200%/400%:
  viewports de 640/320 CSS px, paineis dentro da janela e sem scroll horizontal
  da pagina. Areas intrinsecamente bidimensionais, como tabelas e codigo,
  podem manter scroll interno.

**Isso nao mede zoom nativo nem fala sintetizada.** Reduzir a largura CSS testa
o reflow equivalente, nao a escala de texto do navegador; nao usamos DPR ou
`deviceScaleFactor` como substituto de zoom. Os outros temas, previews externos,
editores de codigo e todos os textos da aplicacao nao estao abrangidos pela
medicao de contraste desta matriz.

macOS usa AX/AppleScript de verdade para criacao, nomes acessiveis e anuncios
HTTP nos seis idiomas, incluindo erro e cancelamento. Sem permissao, o preflight
registra SKIP antes de iniciar o runtime. Esse adaptador nao expoe CSS computado:
a matriz visual nativa macOS e explicitamente SKIP, nao aprovada por Chromium.
Os adapters Windows/Linux precisam ser executados nos respectivos sistemas.

## Protocolo manual: VoiceOver, NVDA e Orca

Executar em uma sessao de teste, nunca em um perfil com credenciais reais.
Ativar/desativar um leitor ou alterar zoom do sistema requer autorizacao do
operador; as suites nao mudam configuracoes globais.

| Sistema | Leitor | Execucao manual |
| --- | --- | --- |
| macOS | VoiceOver | Safari na Web e Carteiro/Tauri no desktop; VO = Control+Option |
| Windows | NVDA | Navegador suportado e Carteiro/Tauri; alternar modo de navegacao/foco quando necessario |
| Linux | Orca | Navegador suportado e Carteiro/Tauri com sessao grafica e AT-SPI |

Para cada um dos seis idiomas e nos dois temas padrao:

1. Usar Tab/Shift+Tab para criar uma request por modal; confirmar titulo,
   descricao, foco contido e retorno ao controle de origem com Escape.
2. Percorrer metodo, URL, Enviar, abas da request e abas da resposta. Ouvir nomes,
   selecao e painel correspondente, sem numeros de linha nem leitura duplicada.
3. Executar uma chamada local lenta e ouvir inicio, HTTP/duracao, contagens de
   testes e script posterior. Repetir com HTTP 400, falha de transporte, falha de
   script e cancelamento. Confirmar que detalhes sensiveis nao sao pronunciados.
4. Executar um flow, pausar, retomar e interromper; repetir com erros HTTP,
   transporte e assercoes. Confirmar progresso e resultado final sem repetir
   todos os bodies/logs.
5. Usar o zoom real do navegador em 200% e 400% e, no desktop, as opcoes de
   ampliacao efetivamente suportadas pelo WebView ou pelo sistema. Registrar
   qual mecanismo foi usado: ampliacao do sistema nao equivale a reflow.
   Conferir recortes, controles, dialogos, editores e leitura em janela compacta.
6. Restaurar idioma, tema, zoom e leitor ao estado anterior. Registrar plataforma,
   versoes do leitor/runtime, idioma, tema, zoom, anuncios ouvidos e resultado
   PASS/FAIL/SKIP por caso, usando somente fixtures.

### Estado da validacao

Os cenarios Web privados/regressivos passaram a matriz de 24 combinacoes
(seis idiomas, dois temas, duas larguras), com contraste minimo medido de 5.13:1
nos alvos de texto. Anuncios HTTP privados/regressivos macOS via AX passaram nos seis idiomas,
com verificacao de erros e cancelamento. O startup nativo aguarda a inscricao do
processo em System Events, em vez de confundir um PID vivo com AX pronto.

Automacao de semantica/contraste/reflow nao comprova compatibilidade de fala.
A escuta real com VoiceOver, NVDA e Orca e o zoom nativo de 200%/400% permanecem
pendentes ate execucao e registro do protocolo acima. Indisponibilidade de
System Events ou ausencia de outra plataforma nao e um resultado aprovado.
