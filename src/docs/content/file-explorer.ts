import type { DocumentationPage } from "./types";

const page: DocumentationPage = {
  id: "file-explorer",
  title: "Explorador de arquivos no desktop",
  category: "Dados e organização",
  summary: "Navegue e edite a pasta do Workspace, crie arquivos/pastas e gerencie cópia, movimentação e exclusão.",
  keywords: ["explorer", "explorador", "arquivos", "desktop", "pastas", "Monaco", "autosave", "Markdown"],
  sections: [
    {
      title: "Abrir e navegar",
      steps: [
        "Na aplicação desktop, selecione o Workspace e configure sua pasta de projeto pelo painel Git.",
        "Abra a aba de arquivos do repositório na sidebar. A árvore representa arquivos reais da pasta, não apenas requisições da Collection.",
        "Expanda/recolha pastas, clique para selecionar e clique duas vezes em um arquivo para abrir no editor. Arquivos abertos ficam indicados na árvore; use Atualizar para reler a pasta.",
      ],
      callout: { kind: "note", title: "Escopo", content: "O Explorer fica restrito à pasta do Workspace ativo e é exclusivo do desktop. Arquivos binários ou não legíveis como texto podem não abrir no editor; erros são exibidos no painel." },
    },
    {
      title: "Criar, copiar e mover",
      bullets: [
        "Use Novo arquivo/Nova pasta ou o menu de ações. A criação ocorre dentro da pasta selecionada ou na pasta do arquivo selecionado; sem seleção, na raiz.",
        "Digite o nome no campo inline e confirme; cancele para abandonar. Nomes vazios, ponto/ponto duplo e separadores de caminho não são aceitos.",
        "Copiar/Recortar marca o item; selecione a pasta de destino e use Colar. Ctrl/Cmd+C, X e V também funcionam quando o Explorer está ativo.",
        "Copiar preserva o original; recortar move quando a colagem conclui. Não cole no mesmo caminho. Falhas ou conflitos de destino aparecem no painel.",
        "Renomear altera o nome real no disco, não apenas o título da aba. Ao reorganizar arquivos referenciados pelo manifesto, confira os vínculos do Workspace.",
      ],
    },
    {
      title: "Editar e salvar",
      bullets: [
        "Arquivos textuais abrem no Monaco com linguagem identificada pela extensão e cores do tema atual. Estados Salvo, Salvando, Alterações não salvas e erros aparecem no cabeçalho.",
        "Edições são salvas automaticamente após uma breve pausa. Esse autosave do editor grava diretamente no disco e é diferente da autorização de autosave para importar um arquivo Carteiro.",
        "Conteúdo somente leitura não é gravado. Aguarde Salvo e confira erros antes de fechar ou realizar uma operação de arquivo.",
        "Salvar workspace.cwsk, .creq, .cenv ou .cflow pode recarregar os dados do Workspace no app. Preserve JSON válido e IDs/referências; alterações externas podem exigir Atualizar/Recarregar do disco.",
        "CARTEIRO-README.md também pode ser aberto pela Collection no editor Markdown com pré-visualização. O Explorer não substitui stage/commit: confira as alterações na aba Git.",
      ],
    },
    {
      title: "Excluir com segurança",
      bullets: [
        "Excluir atua no arquivo ou pasta real, incluindo todo o conteúdo de pastas, e solicita confirmação adicional de exclusão permanente.",
        "Faça backup ou commit antes de excluir; arquivos não rastreados não têm recuperação garantida pelo Git. Excluir no Explorer não equivale a remover uma request apenas da memória.",
        "Depois de criar, mover, renomear ou excluir, confira a árvore, as abas abertas, as referências do manifesto e o status Git antes de continuar.",
      ],
    },
  ],
};

export default page;
