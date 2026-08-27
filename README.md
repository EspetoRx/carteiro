# Carteiro

Aplicação desktop leve desenvolvida em Vue 3, TypeScript e Tauri para o envio e teste de requisições HTTP, servindo como uma alternativa minimalista inspirada em ferramentas como Postman e Insomnia.

## Funcionalidades Atuais

- **Barra de Requisições Dinâmica**: Suporte a diferentes métodos HTTP (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`) e gerenciamento reativo de URLs com sincronização de parâmetros.
- **Tabela de Parâmetros (Params & Headers)**: Interface modular baseada em tabelas (`ParamTable.vue`) que permite adicionar, editar, remover e ativar/desativar dinamicamente parâmetros de Query e cabeçalhos HTTP (`Headers`).
- **Contadores Reativos (Badges)**: Atualização automática da quantidade de parâmetros e headers ativos enviados na requisição.
- **Painel de Resposta Avançado**: Exibição detalhada do corpo do retorno (com formatação JSON automática e suporte a busca/destaque de termos), modo _Preview_ para renderização de HTML, além de métricas de tempo de resposta (`ms`) e status HTTP.
