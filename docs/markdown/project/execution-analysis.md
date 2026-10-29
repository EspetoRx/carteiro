# Grupos de editores e análise de execuções

## Dividir e reorganizar a área principal

Arraste uma aba para uma borda do conteúdo de outro editor. A prévia indica a
divisão à esquerda, direita, acima ou abaixo. As divisões podem ser aninhadas,
combinando linhas e colunas. Soltar no centro ou na barra de abas move a aba
para o grupo existente; soltar sobre uma aba de outro grupo insere antes dela.
Arrastar dentro da mesma barra continua reordenando as abas.

Os botões **Dividir editor à direita/abaixo** duplicam a aba ativa e abrem a
cópia em outro grupo. A cópia preserva os dados da aba; abas vinculadas à mesma
request ou flow continuam vinculadas ao item do workspace. Documentação não é duplicada.

Arraste o separador para redimensionar. Com foco no separador, use as setas do
eixo correspondente; **Home** ou duplo clique restaura 50%. Cada lado ocupa
entre 15% e 85% da divisão. A última aba removida de um grupo faz o grupo
desaparecer automaticamente. É possível devolvê-la a qualquer outro grupo.

Layout, proporções e abas ativas são restaurados localmente. Novas abas abrem
no grupo em foco. Fechar, fechar outras/à esquerda/à direita e fechar todas no
menu da aba afeta apenas aquele grupo; comandos globais continuam globais.
Ao fechar uma aba ativa, outra aba do mesmo grupo é preferida.

## Comparar respostas

Depois de duas execuções HTTP concluídas, **Comparar execuções** no painel de
resposta permite escolher a base e a execução atual entre as abas abertas.
Comparar não reenvia chamadas. Respostas HTTP 4xx/5xx também são execuções
concluídas; falhas de transporte e cancelamentos não substituem os snapshots.

- Status/código e duração aparecem lado a lado; alterações de status têm destaque.
- Headers são comparados sem distinguir maiúsculas de minúsculas nos nomes,
  com inclusão, remoção e alteração destacadas. Valores são comparados exatamente.
  O filtro inicial mostra apenas diferenças.
- O body textual tem diff realçado, lado a lado ou inline. JSON válido é
  indentado antes da comparação: espaços não geram diferenças, mas a ordem das
  chaves não é normalizada. Outros textos são comparados sem transformação.
- Binários são comparados pelo Base64 completo, sem tentar renderizar bytes
  como texto. O painel indica se o conteúdo mudou.

São retidas as duas últimas respostas concluídas de cada aba HTTP, incluindo
resultados dos testes/scripts. Elas acompanham a persistência local das abas;
fechar a aba remove esses snapshots da lista. Não é um histórico ilimitado e
não inclui snapshots automáticos dos protocolos realtime/RPC.

## Filtrar e revisar flows

Os filtros de resultados combinam busca textual, resultado (todos, sucesso,
falha ou testes com falha) e classe HTTP (1xx a 5xx ou sem resposta).
A busca considera nome/método/URL da request, etapa, erros, nomes e mensagens
das asserções e logs pós-resposta.

Falha inclui erro de transporte, status HTTP >= 400, erro de script e
asserções reprovadas. A revisão mostra asserções aprovadas/reprovadas,
mensagens, duração e erros de Tests e Post-response, além dos headers.
O contador mostra resultados encontrados/total; índices e repetições mantêm
a numeração da execução original mesmo após filtrar.

**Comparar execuções** nos resultados oferece respostas do run atual e do
anterior, quando disponível. Iniciar um novo run preserva o último run com
resultados como anterior. A execução continua única: abrir outros flows em
grupos não substitui nem pausa o flow que já está rodando.

## Exportar e proteger os dados

**Exportar filtrados JSON/CSV** exporta somente os resultados encontrados,
capturados antes de abrir o seletor de arquivo. Cancelar não grava nada;
erros de gravação são apresentados ao usuário. No desktop é usado o seletor
nativo; na Web, o seletor do navegador ou download, conforme suporte.
A ação original de salvar o run completo em JSON continua disponível.

O JSON filtrado tem `schemaVersion: 1`, identificação do flow/run, status,
data de exportação, filtros, contagens e resultados completos com resposta,
testes e logs. O CSV inclui índice, etapa/repetição, request, método/URL,
status, duração, resultado, contagens e detalhes das asserções/erros/logs.
Campos são escapados e fórmulas de planilha iniciadas por `=`, `+`, `-` ou `@`
(inclusive depois de espaços) recebem um apóstrofo de proteção.

**Snapshots, workspaces e relatórios não são cofres:** respostas, headers,
URLs, mensagens e logs podem conter tokens, cookies ou dados pessoais.
Revise os dados antes de compartilhar. Os relatórios não acrescentam os
campos de autenticação da request, mas não removem segredos da resposta.

## Validação privada

As suítes ficam no repositório irmão `scripts-testes-carteiro`, não no
repositório público da aplicação:

```sh
pnpm test:private:execution-analysis
pnpm test:private:execution-analysis:desktop
pnpm test:regression:execution-analysis --target=both
```

Cobrem invariantes da árvore, persistência/fechamento, comparação textual e
binária, filtros/relatórios e interface real com servidor HTTP local controlado.
O cenário Web verifica divisões aninhadas, redimensionamento, retorno de abas,
rascunhos e diff Monaco. `CARTEIRO_ANALYSIS_SCREENSHOTS=/caminho/privado`
salva capturas Web opcionais. O cenário macOS usa a aplicação Tauri isolada,
arraste real, importação e exportação por diálogos nativos.
Adaptadores WebDriver de Windows/Linux estão disponíveis, mas precisam ser
executados nesses sistemas; esta validação local foi realizada em macOS.
