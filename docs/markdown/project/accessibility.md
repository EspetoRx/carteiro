# Navegacao por teclado

A interface Vue compartilha os controles abaixo entre Web, macOS, Windows e Linux.
Atalhos configuraveis continuam usando Command no macOS e Ctrl no Windows/Linux;
consulte Configuracoes > Atalhos para as combinacoes ativas.

## Abas e editores

- Tab entra na aba selecionada; setas, Home e End selecionam e focam outra aba.
- Nas abas de editores, F2 inicia a renomeacao e Delete fecha a aba focada.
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
