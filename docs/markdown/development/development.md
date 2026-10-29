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

## Verificações de qualidade

Antes de abrir um pull request, execute:

```bash
pnpm check
```

O comando executa `pnpm typecheck` (vue-tsc), `pnpm lint` (ESLint com regras de Vue e TypeScript), `pnpm build` e `pnpm test:rust:http`, que testa o transporte HTTP desktop contra um servidor local. Avisos de lint marcam padrões existentes e não bloqueiam; erros bloqueiam. O workflow [quality.yml](../../../.github/workflows/quality.yml) executa as mesmas verificações sob demanda, disparado manualmente na aba Actions (não roda junto com a esteira de release). Os testes de integração da interface, com servidor local controlado, ficam no repositório de testes e rodam com `pnpm test:private:integration` e `pnpm test:regression:integration`.

## Versão do projeto

A única fonte da versão atual é o campo `version` do [package.json](./package.json).
Altere esse campo e execute `pnpm sync:version`, ou use `npm version patch --no-git-tag-version`
(também aceita `minor`, `major` ou uma versão explícita).

O [script de sincronização](./scripts/sync-version.mjs) atualiza:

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
