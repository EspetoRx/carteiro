import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "git",
  title: "Git no desktop",
  category: "Dados e organização",
  summary: "Gerencie o repositório de cada Workspace: alterações, commits, histórico, branches, remotes, stash e tags.",
  keywords: ["git", "desktop", "commit", "branch", "remote", "stash", "tag", "clone", "diff", "push", "pull"],
  sections: [
    {
      title: "Preparação e repositório por Workspace",
      steps: [
        "Use a aplicação desktop e tenha Git instalado e disponível no PATH. Configure nome/e-mail de commit e autenticação SSH ou credential helper no Git do sistema.",
        "Selecione o Workspace e abra Git na sidebar. Escolha sua pasta de projeto; cada Workspace mantém uma pasta e um repositório independentes.",
        "Se a pasta ainda não for um repositório, use Inicializar. Para partir de um remoto, use Criar Workspace a partir do Git no menu Carteiro ou Workspaces e informe URL e destino do clone.",
        "Ao clonar sem workspace.cwsk, o Carteiro cria o manifesto preservando os demais arquivos. Use Atualizar para consultar o estado e Recarregar do disco para importar os dados da pasta; confira o Workspace antes de trocar sua pasta.",
      ],
      callout: { kind: "note", title: "Desktop", content: "Git e Explorer usam o sistema de arquivos e o Git local. Não estão disponíveis na versão web; exportar um Workspace não publica um repositório." },
    },
    {
      title: "Alterações, stage e diffs",
      bullets: [
        "A seção Alterações distingue arquivos novos, modificados, excluídos e staged. Selecione arquivos individualmente ou em grupo e use stage/unstage; também existem ações para todos.",
        "Stage escolhe o conteúdo que entrará no commit; unstage retira do índice sem apagar a edição local. Confirme os arquivos preparados antes de continuar.",
        "Abra um arquivo alterado para comparar original e modificado em uma aba de diff. Alterne entre lado a lado e em linha; abrir novamente reutiliza a aba.",
        "Descarte individual ou total exige confirmação e pode apagar alterações e arquivos novos, inclusive antes do primeiro commit. Não confunda descarte com unstage; faça uma cópia ou stash do que deseja preservar.",
      ],
    },
    {
      title: "Commits e sincronização",
      steps: [
        "Prepare os arquivos, escreva uma mensagem e escolha a ação do botão de commit: stage de tudo, commit, amend, commit e push ou sincronizar.",
        "Commit registra os arquivos staged. As opções de incluir todas as alterações fazem stage antes do commit; amend substitui o último commit, alterando seu hash.",
        "Fetch atualiza referências remotas sem integrar seu trabalho. Pull integra alterações; Pull com rebase reaplica commits locais. Push envia commits ao remoto.",
        "Sincronizar executa pull e, apenas se ele concluir, push. Publique uma branch sem upstream escolhendo o remoto; acompanhe branch e ahead/behind na interface.",
      ],
      callout: { kind: "warning", title: "Histórico e conflitos", content: "Amend e rebase reescrevem histórico: evite usá-los em commits compartilhados sem combinar com a equipe. Erros de autenticação/conflitos aparecem na saída; resolva-os pelo Git do sistema quando necessário. O menu permite abortar rebase, mas não oferece um resolvedor gráfico completo." },
    },
    {
      title: "Histórico e inspeção",
      bullets: [
        "Abra Histórico para consultar commits e grafo do repositório. Nas abas de histórico, filtre por branch, autor e palavras presentes no hash, mensagem ou identificação do autor.",
        "Selecione um commit para ver detalhes e arquivos alterados agrupados por pasta, com adições/exclusões. Filtre arquivos e abra o diff histórico entre o commit e seu pai.",
        "Use Histórico do arquivo para limitar a consulta a um caminho. As abas históricas não substituem o arquivo de trabalho; consulte o diff antes de editar ou descartar.",
        "Desfazer último commit usa reset soft: retira o commit mantendo o conteúdo preparado. É diferente de descartar alterações e requer atenção se o commit já foi publicado.",
      ],
    },
    {
      title: "Branches e remotes",
      bullets: [
        "No menu de ações, crie uma branch a partir de HEAD ou de outra referência, faça checkout de branches locais/remotas, renomeie ou exclua branches locais não atuais.",
        "Merge integra outra branch na atual; rebase reaplica a atual sobre a referência escolhida. Salve ou guarde alterações antes de trocar/integrar branches.",
        "Adicione/remova remotes, publique branches com upstream, escolha remoto/branch para pull ou push e remova branches remotas com confirmação.",
        "Fetch com prune limpa referências remotas obsoletas; Fetch de todos os remotes atualiza os remotos configurados. Remover um remote local não exclui o repositório hospedado.",
      ],
    },
    {
      title: "Stash, tags e comandos",
      bullets: [
        "Stash guarda alterações rastreadas, pode incluir arquivos não rastreados ou apenas staged. Liste stashes e selecione apply (mantém o stash), pop (aplica e remove quando possível) ou drop (exclui). Limpar todos os stashes é destrutivo.",
        "Crie uma tag apontando para HEAD ou outra referência, envie tags ao remoto ou exclua uma tag local/remota. Excluir localmente não remove automaticamente a tag publicada.",
        "O campo de comando permite executar comandos Git no repositório do Workspace. Confira pasta e argumentos; comandos destrutivos não se tornam seguros por serem executados dentro do Carteiro.",
        "Dev Tools → Saída do Git reúne comandos, resultados e erros, com níveis, busca, limpeza e rolagem automática. Consulte essa saída para diagnosticar falhas; não compartilhe logs com URLs ou credenciais sensíveis.",
      ],
    },
  ],
};

export default page;
