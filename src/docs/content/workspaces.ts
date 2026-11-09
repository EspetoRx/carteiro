import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "workspaces",
  title: "Workspaces e coleção",
  category: "Dados e organização",
  summary: "Organize requests, pastas, ambientes e flows por projeto.",
  keywords: [
    "workspace",
    "collection",
    "coleção",
    "folder",
    "pasta",
    ".cwsk",
    "importar",
    "exportar",
    "autosave",
  ],
  sections: [
    {
      title: "Menu Workspaces e seleção",
      paragraphs: [
        "Abra Workspaces no cabeçalho para criar, importar, navegar, exportar e excluir. No desktop, Criar Workspace a partir do Git permite escolher a URL, o diretório pai e a pasta de destino. macOS e Windows também oferecem o menu nativo.",
        "O seletor oferece No Workspace para trabalhar sem um projeto ativo. Essa escolha é persistida; Próximo Workspace seleciona o primeiro projeto quando nenhum estiver ativo. Próximo e Anterior não dão a volta na lista.",
      ],
      bullets: [
        "Criar exige um nome único, ignorando espaços nas extremidades e diferenças entre maiúsculas e minúsculas. Um erro em vermelho bloqueia a confirmação de nomes duplicados.",
        "Clonar valida o nome do workspace, o acesso ao diretório pai e o nome da pasta conforme o sistema operacional. Um destino não vazio impede a criação.",
        "Exportar workspace atual usa a seleção ativa; Exportar workspace... permite escolher outro projeto sem trocar de workspace, incluindo seus próprios ambientes.",
        "Excluir pede confirmação irreversível. Excluir o workspace ativo muda para No Workspace; excluir outro preserva a seleção. A última workspace não pode ser excluída.",
        "Escape ou um clique fora fecha o menu. Os nomes completos ficam disponíveis no seletor e os menus se adaptam a telas estreitas.",
      ],
    },
    {
      title: "Estrutura",
      paragraphs: [
        "Um workspace agrupa requests salvas, pastas, ambientes associados e flows. A coleção no painel esquerdo permite criar, abrir, mover e organizar requests e pastas.",
      ],
      bullets: [
        "Use o menu de contexto para ações de pasta e request.",
        "Arraste itens para reordenar ou mover entre pastas.",
        "Salvar uma aba na coleção cria uma request reutilizável no workspace ativo.",
        "Requests salvas mantêm vínculo com a aba aberta; alterações na aba atualizam o item salvo.",
      ],
    },
    {
      title: "Importar e exportar .cwsk",
      paragraphs: [
        "Importar cria uma cópia do workspace dentro do Carteiro. Ao importar um arquivo, escolha habilitar autosave no arquivo de origem ou manter as mudanças somente na memória local.",
      ],
      bullets: [
        "Com autosave habilitado, mudanças em requests, pastas, ambientes e flows pertencentes ao workspace gravam o .cwsk.",
        "A gravação usa uma pequena pausa após a última alteração e atualiza o arquivo completo.",
        "Exportar gera um snapshot .cwsk independente.",
        "Os cookies do Cookie Manager não fazem parte do workspace.",
      ],
      callout: {
        kind: "warning",
        title: "Autosave direto no arquivo",
        content:
          "Habilite autosave apenas quando quiser que o arquivo de origem seja atualizado. Uma cópia de backup é recomendada para arquivos importantes.",
      },
    },
    {
      title: "Persistência local",
      paragraphs: [
        "Workspaces da aplicação são persistidos localmente e seus arquivos de projeto são mantidos em uma pasta local. Arquivos .cwsk comuns importados continuam usando a opção de autosave do arquivo de origem.",
      ],
    },
    {
      title: "Workspaces na Web sem backend",
      paragraphs: [
        "A versão Web funciona em hospedagem estática HTTPS, inclusive GitHub Pages. HTTP parte diretamente do navegador com fetch; não passa por backend ou proxy próprio do Carteiro.",
        "Expanda Armazenamento de workspaces na Web na Collection para importar/exportar .cwsk, buscar cópias locais de recuperação ou solicitar armazenamento persistente ao navegador.",
      ],
      bullets: [
        "Navegadores compatíveis permitem arquivos e autosave com autorização. Nos demais, importar carrega uma cópia e exportar baixa um snapshot; reimporte para continuar em outro navegador ou no desktop.",
        "As cópias IndexedDB preservam o último snapshot gravado e o snapshot encontrado antes da primeira gravação da sessão atual. Recuperar importa uma cópia independente com tratamento de nomes duplicados.",
        "Falhas de quota, conteúdo inválido ou IndexedDB são informadas. Se a gravação principal falhar, mantenha a página aberta e exporte .cwsk; a recuperação local pode estar disponível.",
        "CORS, conteúdo misto HTTPS, headers bloqueados e cookies continuam sujeitos ao navegador. Git nativo, shell, proxy de transporte, certificados de cliente e TCP direto exigem desktop.",
      ],
      callout: {
        kind: "warning",
        title: "Backups externos continuam necessários",
        content:
          "Limpar dados do site ou perder o perfil pode remover estado e recuperação juntos. Persistência depende do navegador e não impede limpeza manual. Cópias locais podem conter credenciais não criptografadas; não incluem abas não salvas, cookies, histórico ou preferências.",
      },
    },
    {
      title: "Git e arquivos do Workspace",
      paragraphs: [
        "Abra Git na barra lateral para ver alterações, branch atual e commits recentes. Cada Workspace tem uma pasta de projeto e configuração de repositório próprias. Se ainda não houver um repositório Git nessa pasta, a sidebar informa isso e oferece o botão para inicializá-lo; um repositório em uma pasta ancestral não é tratado como o repositório do Workspace.",
      ],
      bullets: [
        "O projeto contém workspace.cwsk como manifesto, um arquivo .creq por request, um .cenv por ambiente e um .cflow por flow.",
        "O Carteiro sincroniza mudanças do Workspace para esses arquivos e recarrega os dados após operações Git que possam atualizar a working tree.",
        "Quando houver um repositório Git conectado, use a aba Explorer da sidebar para criar, copiar, recortar, colar, renomear e excluir arquivos. Abrir um arquivo inicia um editor com salvamento automático; mudanças em workspace.cwsk, .creq, .cenv e .cflow são recarregadas no Workspace.",
        "Use Workspaces → Criar Workspace a partir do Git... para clonar um repositório em uma pasta escolhida. Se não houver workspace.cwsk, o Carteiro cria um manifesto e mantém os outros arquivos clonados.",
        "Use os controles para stage/unstage por arquivo, commit, fetch, pull e push. Veja o grafo de commits e o estado ahead/behind, troque entre branches locais/remotas e navegue pelos arquivos do repositório. Comandos Git adicionais são executados dentro da pasta do Workspace.",
        "Crie e troque de branch pelo seletor da sidebar. Clique em uma alteração para abrir uma aba GIT Diff com comparação lado a lado entre o último commit e o conteúdo atual da working tree.",
        "Com um remote configurado, o Carteiro faz fetch ao abrir/atualizar a aba Git e a cada dois minutos enquanto ela estiver aberta.",
        "Em um Workspace sincronizado com um repositório Git, CARTEIRO-README.md é gerado e atualizado automaticamente com o link público do Carteiro e a lista de arquivos enquanto não for editado manualmente. Ele só aparece na raiz da Collection quando o Git está configurado, a sincronização do projeto foi concluída e o arquivo existe; um README.md preexistente é preservado.",
        "Clique em CARTEIRO-README.md na Collection para abri-lo em uma aba com editor Markdown e pré-visualização. As alterações são gravadas pelo botão Salvar e preservadas pelo sincronizador Git.",
        "As abas GIT Diff abertas são reutilizadas ao selecionar novamente o mesmo arquivo; o botão no cabeçalho alterna entre comparação lado a lado e diff em linha.",
        "Arquivos .cenv são gravados localmente e ignorados pelo Git por padrão; o manifesto contém referências, não valores de variáveis.",
      ],
      callout: {
        kind: "warning",
        title: "Ambientes e credenciais",
        content:
          "O Git ignora .cenv por padrão. Comandos explícitos como git add -f podem incluí-los; revise os arquivos staged antes de criar um commit.",
      },
    },
  ],
};

export default page;
