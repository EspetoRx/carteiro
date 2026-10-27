# Progresso do Carteiro

## Estado atual

O Carteiro já oferece um fluxo desktop funcional para configurar e enviar requests HTTP, inspecionar respostas, organizar trabalho por projeto e automatizar sequências de chamadas. Dados de trabalho e preferências ficam no perfil local da aplicação; arquivos do Carteiro podem ser abertos e, quando autorizado, atualizados por autosave.

## Funcionalidades concluídas

### Cliente HTTP

- [x] Envio de `GET`, `POST`, `PUT`, `PATCH` e `DELETE` por backend Rust com `reqwest`.
- [x] Configuração de URL, query params, headers, autenticação e body JSON, texto ou URL-encoded.
- [x] Resolução de variáveis `{{chave}}` do ambiente ativo na preparação de requests.
- [x] Scripts pre-request e scripts de teste com acesso controlado a variáveis e resposta.
- [x] Autenticação Bearer, JWT Bearer, OAuth 2.0 por token, Basic, API Key e Digest; há campos adicionais para outros esquemas que precisam ser validados contra os provedores de uso.
- [x] Headers automáticos e gerados pelo transporte, com controles para evitar overrides incompatíveis.

### Respostas e cookies

- [x] Exibição de status, duração, headers e body, com formatação, cópia e busca.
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
- [x] Reorganizados scripts de teste e exemplos/documentação em `docs` por área e assunto; regressão desktop agora valida Quit Carteiro via clique ou atalho.
- [x] Regressão desktop valida minimizar, maximizar/restaurar, fechar, cursor de movimento, arraste/snap nas quatro bordas e duplo clique nas áreas de título da janela.

## Distribuição e releases\*\*

- [x] Automatizar builds e empacotamento para macOS, Windows e Linux.
- [x] Publicar notas de versão, instruções de atualização e matriz de compatibilidade.

## Próximas melhorias propostas

Estas são sugestões para priorização, não funcionalidades já disponíveis.

1. **Testes automatizados de interface e integração**
   - Cobrir envio de requests, resolução de variáveis, autenticação, cookies, autosave e execução de flows.
   - Criar fixtures e um servidor HTTP local controlado para os cenários de integração.
   - Adicionar checagens de lint e tipos ao fluxo de contribuição.

2. **Completar e validar autenticações avançadas**
   - Verificar cobertura real de OAuth 1.0, Hawk, AWS Signature, NTLM e EdgeGrid contra implementações de referência.
   - Melhorar validação dos campos e mensagens de erro por provedor.

3. **Mais formatos de corpo e envio de arquivos**
   - Avaliar `multipart/form-data`, upload de arquivos e edição de formulários URL-encoded mais rica.
   - Adicionar validação de JSON e suporte de visualização para XML.

4. **Interoperabilidade de coleções**
   - Estudar importação e exportação de formatos externos populares, preservando scripts, ambientes e autenticação quando possível.
   - Documentar claramente diferenças e dados que não possam ser convertidos.

5. **Ferramentas de análise de respostas**
   - Comparar respostas de execuções diferentes.
   - Oferecer filtros adicionais para histórico e resultados de flows.
   - Facilitar a exportação e revisão de resultados de testes.

6. **Segurança e proteção de dados locais**
   - Avaliar integração com o armazenamento seguro do sistema operacional para segredos.
   - Oferecer avisos ou opções de limpeza de credenciais em histórico e arquivos exportados.

7. **Manutenção arquitetural**
   - Continuar reduzindo responsabilidades de `App.vue` e de componentes extensos, extraindo coordenação por domínio.
   - Melhorar a tipagem de modelos que ainda usam `any`, especialmente requests salvas, scripts e resultados de flows.
   - Manter a documentação da árvore e dos contratos atualizada com alterações estruturais.

## Observações

- Dados como requests, workspaces, ambientes, histórico e cookies são locais ao perfil da aplicação; não há sincronização em nuvem descrita como funcionalidade atual.
- Cookies não são incluídos nos arquivos exportados.
- Autosave altera diretamente o arquivo de origem quando habilitado; mantenha cópias de segurança de arquivos importantes.
- O Carteiro não é um cofre de segredos. Revise credenciais antes de compartilhar arquivos, snippets ou histórico.
- O projeto não declara atualmente uma suíte de testes automatizados de frontend ou um script dedicado de typecheck no `package.json`.
