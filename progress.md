# PROGRESS.md

## Onde Estamos (Estado Atual do Projeto)

- [x] **Estrutura Base e Layout**: Configuração inicial do ambiente Tauri com tema escuro padrão e layout responsivo principal em `App.vue`.
- [x] **Sincronização de URL**: Implementação do composable `useUrlSync` para gerenciamento integrado de Query Params e rotas.
- [x] **Requisições HTTP Nativas**: Integração do comando `invoke` do Tauri com o backend Rust (`send_request`) para execução de chamadas HTTP.
- [x] **Componente de Parâmetros (`ParamTable.vue`)**: Criação da tabela reutilizável para manipulação de chaves, valores e ativação de itens.
- [x] **Suporte a Headers Dinâmicos**: Implementação completa da aba de Headers no `RequestPanel.vue` e mapeamento reativo dos cabeçalhos ativos na chamada principal do `App.vue`.
- [x] **Painel de Resposta (`ResponsePanel.vue`)**: Exibição de status, tempo, abas de Body/Preview e ferramenta de busca interna com contagem e navegação de ocorrências.
- [x] **Corpo da Requisição (Body)**: Editor dedicado para envio de payloads estruturados em formato JSON em métodos compatíveis (`POST`, `PUT`, `PATCH`).

## Próximos Passos Sugeridos

1. **Persistência de Histórico**: Salvar requisições recentes ou favoritos localmente usando o armazenamento do Tauri ou SQLite.
2. **Autenticação Avançada**: Adicionar uma aba dedicada para tipos de autenticação (como _Bearer Token_, _Basic Auth_, _API Key_) gerando os headers automaticamente.
3. **Suporte a FormData/UrlEncoded**: Expandir o painel de Body para suportar diferentes tipos de envio de dados além de JSON bruto.
4. **Exportação de Código**: Adicionar funcionalidade para gerar o comando equivalente em cURL ou fetch da requisição configurada.
