# PROGRESS.md

## Onde Estamos (Estado Atual do Projeto)

- [x] **Estrutura Base e Layout**: Configuração inicial do ambiente Tauri com tema escuro padrão e layout responsivo principal em `App.vue`.
- [x] **Sincronização de URL**: Implementação do composable `useUrlSync` para gerenciamento integrado de Query Params e rotas.
- [x] **Requisições HTTP Nativas**: Integração do comando `invoke` do Tauri com o backend Rust (`send_request`) para execução de chamadas HTTP.
- [x] **Componente de Parâmetros (`ParamTable.vue`)**: Criação da tabela reutilizável para manipulação de chaves, valores e ativação de itens.
- [x] **Suporte a Headers Dinâmicos**: Aba de Headers no `RequestPanel.vue` e mapeamento reativo dos cabeçalhos ativos na chamada principal do `App.vue`.
- [x] **Painel de Resposta (`ResponsePanel.vue`)**: Exibição de status, tempo, abas de Body/Preview e ferramenta de busca interna com contagem e navegação de ocorrências.
- [x] **Corpo da Requisição (Body)**: Editor dedicado para envio de payloads estruturados em formato JSON em métodos compatíveis (`POST`, `PUT`, `PATCH`).
- [x] **Autenticação Avançada**: Sistema de Auth (`Bearer Token`, `Basic Auth`, `API Key`) injetando os cabeçalhos apropriados dinamicamente na requisição (`AuthType` / `AuthConfig`).
- [x] **Exportação de Código & Sidebar (`ExportSidebar.vue` e `codeGenerators.ts`)**: Painel lateral retrátil à direita com geradores de trechos de código para **cURL**, **JavaScript (Fetch e Axios)** e **Python (Requests)** com suporte a cópia rápida.
- [x] **Gestão e UX de Abas Avançada (`TabBar.vue`)**:
  - Rolagem horizontal fluida com _mouse wheel_ e barra de rolagem estilizada no padrão dark theme.
  - Fixação do botão `+` (nova aba) e do botão `</> Code` sem sobreposição de layout.
  - Regra de fechamento: ocultação automática do botão `✕` quando resta apenas uma aba aberta.
- [x] **Inicialização Limpa de Abas**: Função `createEmptyTab` garantindo que novas abas iniciem com URL vazia, sem headers pré-definidos, auth zerado e painel de resposta limpo.
- [x] **Redimensionamento Fluido de Layout**: Transição CSS suave para expansão e recolhimento da barra lateral sem quebras no painel principal.

---

## Próximos Passos Sugeridos

1. **Persistência Local & Histórico**:
   - Salvar histórico de requisições executadas localmente (usando o sistema de arquivos do Tauri ou SQLite).
   - Salvar estado atual das abas ao fechar e reabrir o aplicativo.

2. **Gerenciador de Ambientes (Variables / Environments)**:
   - Criar suporte a variáveis globais e de ambiente (ex: `{{baseUrl}}`, `{{token}}`) para reaproveitamento em URLs, Headers e Payloads.

3. **Suporte a Novos Formatos de Body**:
   - Expandir a aba de Body para aceitar `multipart/form-data` e `x-www-form-urlencoded` além de JSON bruto.

4. **Gerenciamento de Cookies e Redirects**:
   - Visualização e armazenamento de cookies retornados pelas respostas.
   - Opções de configuração por requisição (ex: seguir redirecionamentos automaticamente, ignorar erros de SSL).

5. **Visualização Expandida de Respostas**:
   - Suporte para download direto do arquivo de resposta (ex: imagens, PDFs, ZIPs) e preview de imagens na aba de preview.
