# Amostras para importação de Workspaces, Ambientes, Flows e requisições de outros apps

Este diretório contém exemplos locais de arquivos exportados por outros clientes de API para testar o importador externo do Carteiro. Cada aplicação tem ao menos **3 exemplos por contexto**:

```text
<app>/
  requests/      (apps adicionados nesta etapa; os 8 originais estão em ../third-party-requests)
  workspaces/
  environments/
  flows/
```

Os exemplos são mínimos, sanitizados e sem dados pessoais, credenciais reais ou endpoints de produção; as URLs usam o domínio reservado `api.example.test`. Eles reproduzem a estrutura documentada publicamente por cada aplicação (links abaixo), mas não são cópias byte a byte de exports de terceiros. Quando a aplicação exporta coleção e ambientes em arquivos separados, o exemplo é um **diretório** com todos os arquivos que o usuário selecionaria juntos.

## Menus do Carteiro

Todas as opções detectam o formato automaticamente, sem perguntar qual é o programa de origem:

| Menu | Opção | Resultado |
|---|---|---|
| Requisições | **Importar requisições de outro app...** | Abre cada requisição encontrada em uma aba. |
| Workspace | **Importar Workspace de outro app...** | Cria um workspace com pastas, requisições e os ambientes encontrados (inclusive ambientes selecionados em arquivos separados). |
| Ambiente | **Importar Ambiente de outro app...** | Cria um ambiente de variáveis por ambiente encontrado; nomes repetidos recebem o sufixo ` (2)`, ` (3)`... |
| Flows | **Importar Flow de outro app...** | Cria flows a partir das coleções, pastas, test cases ou runners, mantendo a ordem dos passos. |

## Aplicações, formatos e fontes públicas

| Aplicação | Arquivos aceitos | Workspace | Ambientes | Flows | Referências públicas |
|---|---|---|---|---|---|
| Postman | Collection v2.0/v2.1 (`*.postman_collection.json`), `*.postman_environment.json`, globals, dump de dados | Coleção + ambientes selecionados | Environment/globals | Coleção e cada pasta | [Collection schema](https://schema.postman.com/), [exemplos do Newman](https://github.com/postmanlabs/newman/tree/develop/examples) |
| Insomnia | Export v4 (JSON/YAML, `_type`) e v5 (YAML `type: collection.insomnia.rest/5.0`) | Workspace com request groups | Base + sub-ambientes | Coleção e request groups | [Fixtures dos importers](https://github.com/Kong/insomnia/tree/develop/packages/insomnia/src/main/importers/importers/fixtures) |
| Insomnium | Mesmo formato v4 do Insomnia (fork) | Igual ao Insomnia | Igual ao Insomnia | Igual ao Insomnia | [Insomnium (fork do Insomnia)](https://github.com/yokomohoyo/insomnium), [import/export do Insomnia](https://developer.konghq.com/insomnia/import-export/) |
| Bruno | Coleção JSON exportada, `bruno.json` + `*.bru`, `environments/*.bru` | Coleção com pastas (`folder.bru` em caminhos reais) | `.bru` e JSON (`vars:secret` fica vazio) | Coleção e pastas, por `seq` | [Bru lang](https://docs.usebruno.com/bru-lang/overview), [bruno-collections](https://github.com/bruno-collections) |
| Apidog | Export compatível com Postman Collection v2.1 + ambientes Postman | Igual ao Postman | Igual ao Postman | Igual ao Postman | [export Apidog compatível com Postman](https://github.com/hamza-halawa2020/whats-app-boot-backend/blob/main/apidog-postman-collection.json) |
| Paw / RapidAPI Client | `.paw` XML (Core Data, `LMREQUEST`, `LMENVIRONMENT`) | Grupos e requisições | Domínios/ambientes de variáveis | Grupos de requisições | [awsbuddy api-client.paw](https://github.com/peh/awsbuddy/blob/master/api-client.paw), [vUp requests.paw](https://github.com/twoflowers/vUp/blob/master/requests.paw) |
| Firecamp | `*.firecamp_collection.json`, `*.firecamp_environment.json` | Coleção + ambientes | Ambientes Firecamp | Coleção e pastas | [restEchoServer collection](https://github.com/firecamp-dev/firecamp/blob/main/packages/firecamp-cli/test/data/restEchoServer.firecamp_collection.json) |
| Yaak | Export JSON (`yaakVersion`, `resources.workspaces/folders/httpRequests/environments`) | Workspace com pastas | Ambiente base e sub-ambientes | Workspace e pastas, por `sortPriority` | [mountain-loop/yaak](https://github.com/mountain-loop/yaak) |
| API Dash | HAR exportado pela coleção + ambientes JSON (`values`) | Coleção plana (HAR não tem pastas) | Modelo de ambiente do API Dash | Coleção HAR | [foss42/apidash](https://github.com/foss42/apidash) |
| Hoppscotch | Coleções JSON (`requests`/`folders`) e ambientes (`variables`) | Coleção + ambientes | Ambientes Hoppscotch | Coleção e pastas | [hoppscotch/hoppscotch](https://github.com/hoppscotch/hoppscotch), [docs](https://docs.hoppscotch.io/documentation/features/collections) |
| Thunder Client | Coleção (`clientName: "Thunder Client"`), ambientes `thunder-environment` | Coleção + ambientes | Ambientes Thunder | Coleção e pastas | [Thunder Client](https://github.com/thunderclient/thunder-client-support) |
| Advanced REST Client | Export `.arc`/JSON (`kind: "ARC#AllDataExport"`, projetos, requisições salvas, variáveis) | Projeto com requisições | Variáveis por ambiente | Projetos | [advanced-rest-client](https://github.com/advanced-rest-client/arc-electron) |
| Restfox | Export JSON (`exportedFrom: "Restfox-..."`, `collection` com `request_group`/`request`) | Workspace com pastas | `environments` das pastas/workspace | Workspace e pastas | [flawiddsouza/Restfox](https://github.com/flawiddsouza/Restfox) |
| HTTPie (Desktop/Web) | Export JSON (`meta.format: "httpie"`, coleções e requisições) | Coleções HTTPie | Ambientes/variáveis do export | Coleções | [HTTPie Desktop](https://httpie.io/docs/desktop) |
| Posting | Diretório com `*.posting.yaml` e arquivos dotenv (`.env`, `nome.env`) | Diretório como coleção | Cada dotenv vira um ambiente | Diretório, por nome do arquivo | [darrenburns/posting](https://github.com/darrenburns/posting), [docs](https://posting.sh/guide/collections/) |
| SoapUI / ReadyAPI | Projeto XML (`*-soapui-project.xml`), REST e SOAP | Interfaces e recursos como pastas | Propriedades do projeto e `con:environment` (ReadyAPI) | Test suites/test cases | [SoapUI project files](https://www.soapui.org/docs/soapui-projects/), [exemplos do SoapUI](https://github.com/SmartBear/soapui/tree/next/soapui/src/test/resources) |
| HAR | `.har` de navegador ou de qualquer cliente | Lista de requisições | — | Ordem das entradas | [HAR 1.2](http://www.softwareishard.com/blog/har-12-spec/) |

## Comportamentos e limitações

### Scripts

| Origem | Pré-request | Testes / pós-resposta | Herança de pasta/coleção |
|---|---|---|---|
| Postman (v1 e v2.x) e exports compatíveis | `event` `prerequest` | `event` `test` → testes | Coleção → pastas → requisição |
| Insomnia v4/v5 | `preRequestScript` / `scripts.preRequest` | `afterResponseScript` / `scripts.afterResponse` → testes | Pastas (`request_group`) |
| Bruno `.bru`, JSON e OpenCollection | `script:pre-request` / `before-request` | `tests` → testes; `script:post-response` / `after-response` → pós-request | `collection.bru`, `folder.bru` e `root` do JSON |
| Hoppscotch | `preRequestScript` | `testScript` → testes | — |
| Demais formatos | — | — | — |

- Os scripts são **traduzidos** para a API do Carteiro: variáveis de ambiente/coleção/globais (`pm.environment`, `pm.collectionVariables`, `insomnia.environment`, `bru.setEnvVar`, `bru.setVar`, `pw.env` etc.) viram `ct.env.get/set`; `pm.test`/`pm.expect`, `pm.response.json()/text()/code/responseTime/headers`, `res.getBody()/getStatus()` e `pw.response.*` viram `test`, `expect` e `response.*`; matchers Chai comuns (`to.equal`, `to.eql`, `to.include`, `to.be.above`…) viram os matchers do Carteiro.
- Linhas que ainda usam uma API sem equivalente (por exemplo `pm.sendRequest`, `pm.cookies`, `bru.runRequest`, `.not`, matchers Chai não mapeados) são mantidas como comentário `// [Carteiro] unsupported: ...` e o script recebe um cabeçalho explicando a origem.
- Se o resultado não compilar, o script inteiro é importado comentado, para nunca ser executado em um estado quebrado.
- Scripts das pastas e da coleção são concatenados antes do script da requisição, na ordem em que o app de origem os executa.

### Autenticação

- Suportadas: Basic, Bearer, API Key, Digest, NTLM, AWS Signature v4, OAuth 2.0, **OAuth 1.0**, **Hawk**, **Akamai EdgeGrid** e JWT pronto (`jwt`/`jwtBearer` com token).
- `inherit`/"herdar do pai" usa a autenticação da pasta ou coleção (Postman, Insomnia, Bruno, Hoppscotch e HTTPie).
- Tipos sem equivalente (por exemplo JWT que precisa ser **assinado** pelo Postman, Atlassian ASAP) são importados como "Sem autenticação" e listados no aviso pós-importação.
- Headers `Authorization: Bearer|Basic` sem autenticação explícita viram a autenticação correspondente.

### Variáveis secretas

- Variáveis marcadas como segredo (`type: "secret"` no Postman/API Dash, `kvPairData` `secret` no Insomnia, `secret: true` no Bruno/Hoppscotch/OpenCollection, `isSecret` no HTTPie) são importadas com o valor **mascarado** (olho fechado no editor de ambiente).
- Bruno e OpenCollection não salvam valores de segredos; essas variáveis são criadas vazias e o aviso pós-importação as lista.

### Dados não convertidos

- Descrições/documentação de coleções, pastas e requisições (`description`, `docs`, `meta.description`) não têm campo no Carteiro e são descartadas; o aviso pós-importação as lista.
- Scripts de passos de flow, runners, mocks, monitores, cookies salvos e certificados de cliente não são importados.
- Variáveis em sintaxes estrangeiras (`{{var}}` com prefixos, `<<var>>`, `${var}`, `$var`, `${{ var }}` etc.) são convertidas para a sintaxe do Carteiro.
- API Dash exporta coleções como HAR, então não há pastas; HTTPie e ARC exportam coleções planas.
- SoapUI open source só tem propriedades do projeto (viram um ambiente com o nome do projeto); ReadyAPI acrescenta `con:environment`.
- Requestly e Kreya não foram incluídos por não publicarem um formato de export de coleção estável.

Depois de cada importação (workspace, ambiente, requisição ou flow), o Carteiro mostra **Importação concluída com observações** com os itens acima agrupados por tipo — scripts parcialmente convertidos, scripts comentados, autenticação não suportada, segredos sem valor e descrições descartadas — somente quando algo não foi convertido.

### Diferenças da versão Web

- O seletor de arquivos do navegador não expõe diretórios nem caminhos. Coleções Bruno e Posting compostas por vários arquivos são importadas **sem a hierarquia de pastas** (no app desktop a hierarquia é preservada).
- Pelo mesmo motivo, autenticação e scripts de `folder.bru` não são associados às requisições na Web; os de `collection.bru` continuam sendo aplicados quando o arquivo é selecionado junto.
- Formatos de arquivo único (Postman, Insomnia, Hoppscotch, Bruno JSON/OpenCollection etc.) têm a mesma fidelidade na Web e no desktop.

## Testes

Os testes privados que usam estes exemplos estão documentados em `scripts-testes-carteiro/docs/testing/external-import.md` e rodam com:

```sh
pnpm test:private:external-import
```

Os exemplos são gerados de forma determinística; os testes abrem os arquivos localmente e verificam que nenhuma requisição é enviada para `api.example.test`.

## Exportações para outros apps

Os menus de Requisições, Workspace, Ambiente e Flows também oferecem **Exportar para outro app...**. O formato e a extensão são escolhidos automaticamente a partir do destino selecionado no modal:

| Contexto | O que é exportado |
|---|---|
| Requisições | As requisições abertas, na ordem das abas. |
| Workspace | O workspace selecionado, com requisições, pastas e ambientes suportados pelo destino. Se a exportação gerar vários arquivos, o Carteiro pede uma pasta. |
| Ambiente | O ambiente escolhido e suas variáveis. |
| Flow | O flow escolhido; destinos sem suporte nativo recebem uma coleção ordenada com as requisições dos passos. |

Os destinos são Postman, Insomnia, Bruno, Apidog, Paw, Firecamp, Yaak, API Dash, Hoppscotch, HTTPie, Thunder Client, Advanced REST Client, Restfox, Posting e SoapUI. HAR não é oferecido como destino porque é um formato de arquivo genérico, não um aplicativo.

Fidelidade da exportação:

| Dado | Destinos que preservam | Observações |
|---|---|---|
| Scripts de pré-request, testes e pós-request | Postman, Apidog, Insomnia, Hoppscotch, Bruno (OpenCollection) | `ct.env`, `response`, `test` e `expect` são traduzidos para a API do destino. Postman, Apidog, Insomnia e Hoppscotch têm uma única fase pós-resposta, que recebe os testes e o script pós-request juntos. Os demais destinos não recebem scripts. |
| OAuth 1.0, Hawk | Postman, Apidog, Insomnia | |
| Akamai EdgeGrid | Postman, Apidog | Insomnia não tem EdgeGrid; a requisição sai sem autenticação. |
| JWT pronto | Postman, Apidog, Insomnia (como Bearer) | O token já assinado é enviado como Bearer. |
| Variáveis secretas | Postman, Hoppscotch, API Dash, HTTPie, Bruno (ambiente JSON) e OpenCollection | OpenCollection grava o segredo **sem valor**, como o próprio Bruno. Insomnia v4 não tem marcador de segredo e exporta o valor como variável comum. |
| Scripts de passos de flow | — | Não existem nos outros apps e nunca são exportados. |

Os testes privados validam a serialização e a reabertura dos quatro contextos pelos importadores do Carteiro, além da seleção visual de destino e da extensão do arquivo. Execute `pnpm test:private:external-export`; detalhes em `scripts-testes-carteiro/docs/testing/external-export.md`.
