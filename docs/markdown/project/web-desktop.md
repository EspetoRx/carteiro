# Workspaces na Web e no desktop

## Sem backend próprio

O mesmo frontend Vue pode ser servido por qualquer hospedagem estática HTTPS, incluindo GitHub Pages. Não há serviço Carteiro para transportar requests, armazenar workspaces ou recuperar backups: HTTP usa `fetch` diretamente do navegador do usuário.

O build usa assets relativos, inclusive chunks, fontes e downloads incorporados, para funcionar na raiz ou em subdiretórios como `/carteiro/`. Execute:

```sh
pnpm build
pnpm preview
```

O site é publicado no repositório público **EspetoRx/carteiro_releases**, não no repositório do código-fonte:

1. No repositório de código, configure o secret `PUBLIC_REPO_TOKEN` com acesso de leitura/gravação de **Contents** a `EspetoRx/carteiro_releases` (o mesmo secret usado na sincronização de releases).
2. Execute manualmente **Publish static Web app** no repositório de código, usando a branch que deseja compilar. Após tipos, lint, build e testes passarem, o workflow grava somente o conteúdo de `dist` e `.nojekyll` na branch `gh-pages` do repositório público. A branch é criada na primeira publicação; atualizações mantêm seu histórico, sem force push.
3. Em **EspetoRx/carteiro_releases > Settings > Pages**, selecione **Deploy from a branch**, branch **gh-pages**, pasta **/ (root)**. Se ainda não existir, execute primeiro o workflow para criá-la. O token deve permitir que o push acione o build do Pages; o `GITHUB_TOKEN` do repositório privado não substitui esse acesso.

Sem domínio personalizado, a URL esperada é `https://espetorx.github.io/carteiro_releases/`. A `main` pública, seus instaladores, README e releases não são alterados pelo workflow Web; a sincronização de releases continua operando separadamente na `main`. O workflow não inicia servidor de APIs. Publicação efetiva exige configurar o token/Pages e executar o workflow; a implementação não significa que o site já foi publicado.

## Arquivos portáveis

No painel Collection da Web, expanda **Armazenamento de workspaces na Web**:

- **Importar Workspace (.cwsk)** usa o mesmo fluxo do menu Workspaces, incluindo renomeação de conflitos e preservação de pastas, requests, ambientes e flows.
- **Exportar Workspace Atual (.cwsk)** gera um snapshot independente compatível com desktop. A confirmação de inclusão de credenciais continua sendo usada; valores detectáveis são removidos por padrão.
- Navegadores com File System Access API podem abrir arquivos, autorizar gravação e usar autosave no arquivo de origem. Os handles são guardados em IndexedDB quando permitido; recuperar o acesso pode exigir reabrir o seletor e renovar permissões.
- Sem essa API, importar usa um seletor HTML e carrega uma cópia; exportar usa download. Não há autosave no arquivo original nem acesso persistente a um arquivo enviado. Reimporte um `.cwsk` para continuar em outro navegador, perfil, origem ou desktop.
- Manifests `workspace.cwsk` de projetos desktop referenciam arquivos separados: a importação pede também a pasta completa. Um snapshot `.cwsk` exportado é a alternativa de arquivo único. Leitura de pastas não equivale a integração Git nativa.

## Armazenamento e recuperação

O estado ativo continua no `localStorage`, preservando compatibilidade com dados existentes e com o desktop. Na Web, cada alteração também solicita uma cópia completa de recuperação em IndexedDB; mudanças rápidas são agrupadas enquanto há uma gravação pendente.

São mantidas duas posições, não um histórico ilimitado:

1. A última cópia gravada com sucesso.
2. A última cópia encontrada no início da sessão anterior à primeira gravação desta página. Ela não é substituída por cada edição da sessão atual.

**Buscar cópias de recuperação** lista os snapshots com data e workspaces. **Importar uma cópia recuperada** passa pelo mesmo importador e cria uma cópia independente, com tratamento de conflitos, sem substituir o workspace existente ou religar arquivos de origem. Requests, flows e etapas recebem identidades novas, com referências das etapas e resultados preservadas, para não reutilizar abas do workspace original. É possível exportar a cópia recuperada para transportá-la ao desktop.

Falhas no `localStorage` (incluindo quota ou conteúdo inválido) e nas cópias de recuperação são notificadas explicitamente. Conteúdo inválido não é apagado nem substituído pela inicialização padrão. Se uma edição falhar no `localStorage`, o estado permanece na memória e a cópia IndexedDB ainda é tentada; ela não é anunciada como sucesso do armazenamento principal. Mantenha a página aberta, exporte `.cwsk` e use a recuperação explícita se necessário.

**Solicitar armazenamento persistente** usa `navigator.storage.persist()` quando disponível. O navegador decide se concede; recusa e API ausente são informadas. A concessão pode proteger contra despejo automático, mas não contra limpeza manual do site, perda do perfil/dispositivo ou todas as restrições da navegação privada.

As cópias compartilham a origem, o perfil e as quotas do navegador. IndexedDB e `localStorage` podem falhar juntos. São cópias locais **não criptografadas**, potencialmente com credenciais, e não substituem backups externos. Abas ainda não salvas na coleção, histórico, cookies e preferências não fazem parte desses snapshots de workspaces. Não há sincronização entre dispositivos nem garantia de preservação de edições feitas imediatamente antes de fechar a página.

## Limites que permanecem

| Recurso | Web estática | Desktop |
|---|---|---|
| HTTP e flows HTTP | Direto via `fetch`, sujeito a CORS e política do navegador | Transporte Rust/reqwest |
| Headers e cookies | Headers bloqueados; cookies e `Set-Cookie` limitados pelo navegador | Controle do transporte e cookie jar local |
| HTTPS para HTTP | Sujeito ao bloqueio de conteúdo misto | Não depende da política da página HTTPS |
| TLS, certificados de cliente e proxy de transporte | Não configuráveis pela página | Integrações nativas quando suportadas |
| Git, shell e protocolos TCP diretos | Não disponíveis | Implementações nativas |
| WebSocket, Socket.IO e SSE | Sujeitos às APIs e restrições do navegador | Conforme o transporte do protocolo |
| Arquivos e autosave | Permissões e APIs do navegador; upload/download como alternativa | Diálogos e filesystem nativos |

Não se usa `no-cors` para aparentar sucesso: respostas opacas não permitem inspecionar uma API. Para CORS, configure **a API de destino** para aceitar a origem da página e expor os headers necessários, ou use o desktop. Uma página HTTPS não pode contornar conteúdo misto, escolher certificados TLS, controlar o proxy do sistema ou implementar sockets TCP arbitrários sem outro componente. Não há proxy Carteiro escondido nem envio de dados para intermediários.

Os novos avisos usam o catálogo de localização do domínio Web, com traduções em inglês, português, espanhol, francês, chinês simplificado e japonês. Nos demais idiomas da interface, esses novos textos usam inglês como fallback explícito.

## Validação

```sh
pnpm typecheck
pnpm lint
pnpm build
pnpm test:web-workspaces
node --test scripts/web-pages.test.mjs
```

A suíte usa Chromium e valida quota, corrupção sem sobrescrita, erro/retry de IndexedDB, importação/download sem pickers, handles reais com autosave e recuperação, controles acessíveis e o build de produção em um subdiretório de hospedagem estática. Instale o navegador Playwright se ainda não estiver disponível (`pnpm exec playwright install chromium`). O teste de publicação executa o script do workflow com remotes Git locais: cobre criação/atualização da `gh-pages`, remoção de assets antigos, execução sem mudanças e preservação da `main`. Requer Bash (Git Bash no Windows). Isso não comprova permissão de arquivos em todos os navegadores, publicação efetiva no Pages ou validação nativa do desktop.
