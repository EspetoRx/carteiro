# PROGRESS.md

## Onde Estamos (Estado Atual do Projeto)

- [x] **Estrutura base do app desktop**: Aplicação criada com Vue 3 + Tauri, com shell principal, layout multi-panel e tema escuro consistente.
- [x] **Requisições HTTP funcionais**: suporte a métodos como `GET`, `POST`, `PUT`, `PATCH` e `DELETE`, com envio direto e tratamento de resposta/erro.
- [x] **Parâmetros e headers dinâmicos**: tabela reativa para query params, headers e autenticação, com atualização em tempo real no fluxo da requisição.
- [x] **Painel de resposta avançado**: status HTTP, tempo, preview HTML, body formatado e busca por conteúdo dentro da resposta.
- [x] **Autenticação por requisição**: suporte a `Bearer Token`, `Basic Auth` e `API Key` com injeção automática dos cabeçalhos corretos.
- [x] **Workspaces e organização local**: criação de workspaces, pastas, requests salvas e navegação por histórico e coleções.
- [x] **Ambientes e variáveis de ambiente**: gerenciamento de variáveis persistidas por contexto, com reaproveitamento em requisições e exportações.
- [x] **Histórico e reuso de cadastros**: seleção de requisições recentes e abertura de demandas salvas diretamente no fluxo principal do app.
- [x] **Exportação de código**: geração de snippets para cURL, JavaScript e Python, com painel lateral dedicado para cópia rápida.
- [x] **Gestão de abas rica**: adição, fechamento, duplicação, renomeação, rolagem e reordenação de abas por contexto menu.
- [x] **Menu de contexto com submenus**: suporte a ações de mover abas para `before` e `after` outras abas abertas, com indicadores visuais e scroll interno quando necessário.
- [x] **Menu contextual de workspaces e requests**: ações de mover, remover e reorganizar itens de request dentro de pastas ou entre elementos do workspace.
- [x] **Experiência desktop refinada**: ícones personalizados, branding do app e cabeçalho do app com logo do projeto.
- [x] **Ajustes de UX**: menus colapsáveis, overflow em contextos longos, layout responsivo e comportamento de fechamento mais consistente.

---

## O que foi adicionado recentemente

- **Reordenação de abas por contexto**: as abas agora podem ser movidas antes ou depois de outras abas abertas sem sair do menu de contexto.
- **Submenus expansíveis em menus de contexto**: a experiência passou a suportar navegação mais clara em listas longas, com expansão por clique e scroll interno quando necessário.
- **Workspaces e collection-like organization**: melhor organização de requests em estruturas de projeto e pastas.
- **Indicadores visuais de coleção**: abas e itens com marcação visual quando vinculados a uma origem de coleção/save.
- **Branding do app**: o logo do projeto foi incorporado ao cabeçalho e ao ícone do aplicativo.
- **README e documentação**: descrição mais completa da aplicação, stack tecnológica e instruções de uso/download de binários.

---

## Próximos Passos Planejados

1. **Persistência real do estado do app**
   - salvar workspaces, tabs, histórico e ambientes em disco
   - restaurar automaticamente o estado ao abrir o aplicativo

2. **Melhor gerenciamento de collections e imports**
   - exportação/serialização mais robusta de coleções
   - importação de JSON/collection formats externos
   - sincronização visual entre requisições salvas e abas ativas

3. **Expansão de autenticação e protocolos**
   - suporte a OAuth, client credentials e cookies por requisição
   - manutenção de sessões e tokens reutilizáveis

4. **Tipagem e editor de payloads mais avançados**
   - suporte a `multipart/form-data`, `x-www-form-urlencoded` e arquivos
   - validação visual e formatação para JSON/XML/Texto

5. **Resposta e desenvolvimento de preview**
   - download de arquivos retornados
   - preview de imagens, PDFs e respostas binárias
   - comparador de respostas e histórico de execução

6. **Qualidade de vida e produtividade**
   - atalhos de teclado para navegação entre abas e envio de requests
   - filtros por workspace, método, status e texto
   - melhorias nas ações de duplicação, organização e busca

7. **Entrega e distribuição**
   - preparação para releases mais estáveis
   - geração de binários por plataforma com notas de versão
   - revisão de compatibilidade e regressões antes do próximo release

---

## Resumo

O projeto já consolidou o fluxo principal de cliente HTTP desktop e passou a focar em organização, produtividade e estabilidade operacional. A próxima etapa é transformar a base funcional em uma ferramenta mais robusta, persistente e pronta para uso diário com melhor ergonomia, coleções e distribuição.
