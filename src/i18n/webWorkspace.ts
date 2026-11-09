const en = {
  "webWorkspace.title": "Web workspace storage",
  "webWorkspace.storage": "Data stays in this browser and origin. Quotas, private browsing or clearing site data can remove it, including recovery copies. Keep external .cwsk backups; credentials are not encrypted here.",
  "webWorkspace.files": "File access and autosave are available with permission in compatible browsers. Otherwise, import uploads a copy and export downloads .cwsk; reimport to resume on another browser or desktop.",
  "webWorkspace.desktop": "HTTP uses browser fetch directly, without a Carteiro backend or proxy. CORS, blocked headers, HTTPS mixed content and browser cookies apply. Native Git, shell, proxy, client certificates and raw TCP protocols require desktop.",
  "webWorkspace.recover": "Find recovery copies",
  "webWorkspace.restore": "Import a recovered copy",
  "webWorkspace.empty": "No local recovery copies found. Import an external .cwsk backup.",
  "webWorkspace.persistent": "Request persistent storage",
  "webWorkspace.granted": "Persistence granted. Export backups anyway: clearing site data still removes it.",
  "webWorkspace.denied": "Persistence unavailable or denied. Export .cwsk backups regularly.",
  "webWorkspace.saved": "Recovery copy saved: {date}",
  "webWorkspace.storageError": "Workspace storage failed: {error}. Keep this page open and export .cwsk. Local recovery copies may be available.",
  "webWorkspace.backupError": "Local recovery copy failed: {error}. Export an external .cwsk backup.",
};

export type WebWorkspaceMessageKey = keyof typeof en;
export function isWebWorkspaceMessageKey(key: string): key is WebWorkspaceMessageKey {
  return Object.prototype.hasOwnProperty.call(en, key);
}
type Messages = Record<WebWorkspaceMessageKey, string>;

const translations: Record<string, Messages> = {
  en,
  "pt-BR": {
    "webWorkspace.title": "Armazenamento de workspaces na Web",
    "webWorkspace.storage": "Os dados ficam neste navegador e origem. Quotas, navegação privada ou limpeza dos dados do site podem removê-los, inclusive as cópias de recuperação. Mantenha backups externos .cwsk; credenciais não são criptografadas aqui.",
    "webWorkspace.files": "Acesso a arquivos e autosave estão disponíveis com permissão em navegadores compatíveis. Nos demais, importar carrega uma cópia e exportar baixa .cwsk; reimporte para continuar em outro navegador ou no desktop.",
    "webWorkspace.desktop": "HTTP usa fetch direto do navegador, sem backend ou proxy do Carteiro. Aplicam-se CORS, headers bloqueados, conteúdo misto HTTPS e cookies do navegador. Git nativo, shell, proxy, certificados de cliente e protocolos TCP diretos exigem desktop.",
    "webWorkspace.recover": "Buscar cópias de recuperação",
    "webWorkspace.restore": "Importar uma cópia recuperada",
    "webWorkspace.empty": "Nenhuma cópia local de recuperação encontrada. Importe um backup externo .cwsk.",
    "webWorkspace.persistent": "Solicitar armazenamento persistente",
    "webWorkspace.granted": "Persistência concedida. Exporte backups mesmo assim: limpar os dados do site ainda os remove.",
    "webWorkspace.denied": "Persistência indisponível ou negada. Exporte backups .cwsk regularmente.",
    "webWorkspace.saved": "Cópia de recuperação salva: {date}",
    "webWorkspace.storageError": "Falha no armazenamento de workspaces: {error}. Mantenha esta página aberta e exporte .cwsk. Cópias locais de recuperação podem estar disponíveis.",
    "webWorkspace.backupError": "Falha na cópia local de recuperação: {error}. Exporte um backup externo .cwsk.",
  },
  es: {
    "webWorkspace.title": "Almacenamiento Web de workspaces",
    "webWorkspace.storage": "Los datos quedan en este navegador y origen. Las cuotas, navegación privada o borrar datos del sitio pueden eliminarlos, incluidas las copias de recuperación. Guarde backups externos .cwsk; las credenciales no están cifradas aquí.",
    "webWorkspace.files": "El acceso a archivos y autosave requieren permiso y un navegador compatible. En los demás, importar carga una copia y exportar descarga .cwsk; reimporte para continuar en otro navegador o escritorio.",
    "webWorkspace.desktop": "HTTP usa fetch directo del navegador, sin backend ni proxy de Carteiro. Se aplican CORS, headers bloqueados, contenido mixto HTTPS y cookies del navegador. Git nativo, shell, proxy, certificados de cliente y protocolos TCP directos requieren escritorio.",
    "webWorkspace.recover": "Buscar copias de recuperación",
    "webWorkspace.restore": "Importar una copia recuperada",
    "webWorkspace.empty": "No hay copias locales de recuperación. Importe un backup externo .cwsk.",
    "webWorkspace.persistent": "Solicitar almacenamiento persistente",
    "webWorkspace.granted": "Persistencia concedida. Exporte backups: borrar datos del sitio aún los elimina.",
    "webWorkspace.denied": "Persistencia no disponible o denegada. Exporte backups .cwsk regularmente.",
    "webWorkspace.saved": "Copia de recuperación guardada: {date}",
    "webWorkspace.storageError": "Error de almacenamiento: {error}. Mantenga esta página abierta y exporte .cwsk. Puede haber copias locales de recuperación.",
    "webWorkspace.backupError": "Error en la copia de recuperación: {error}. Exporte un backup externo .cwsk.",
  },
  fr: {
    "webWorkspace.title": "Stockage Web des workspaces",
    "webWorkspace.storage": "Les données restent dans ce navigateur et cette origine. Quotas, navigation privée ou effacement du site peuvent les supprimer, y compris les copies de récupération. Gardez des sauvegardes externes .cwsk ; les identifiants ne sont pas chiffrés ici.",
    "webWorkspace.files": "L'accès aux fichiers et l'autosave nécessitent une permission et un navigateur compatible. Sinon, importer charge une copie et exporter télécharge .cwsk ; réimportez pour continuer ailleurs ou sur desktop.",
    "webWorkspace.desktop": "HTTP utilise fetch directement, sans backend ni proxy Carteiro. CORS, headers bloqués, contenu mixte HTTPS et cookies du navigateur s'appliquent. Git natif, shell, proxy, certificats client et protocoles TCP directs nécessitent desktop.",
    "webWorkspace.recover": "Chercher les copies de récupération",
    "webWorkspace.restore": "Importer une copie récupérée",
    "webWorkspace.empty": "Aucune copie locale trouvée. Importez une sauvegarde externe .cwsk.",
    "webWorkspace.persistent": "Demander un stockage persistant",
    "webWorkspace.granted": "Persistance accordée. Exportez des sauvegardes : effacer le site supprime encore les données.",
    "webWorkspace.denied": "Persistance indisponible ou refusée. Exportez régulièrement des sauvegardes .cwsk.",
    "webWorkspace.saved": "Copie de récupération enregistrée : {date}",
    "webWorkspace.storageError": "Échec du stockage : {error}. Gardez cette page ouverte et exportez .cwsk. Des copies locales peuvent être disponibles.",
    "webWorkspace.backupError": "Échec de la copie de récupération : {error}. Exportez une sauvegarde externe .cwsk.",
  },
  "zh-CN": {
    "webWorkspace.title": "Web 工作区存储",
    "webWorkspace.storage": "数据保存在此浏览器和源中。配额、隐私浏览或清除站点数据可能删除数据及恢复副本。请保留外部 .cwsk 备份；此处凭据未加密。",
    "webWorkspace.files": "兼容浏览器授权后可访问文件并自动保存。否则，导入上传副本，导出下载 .cwsk；重新导入可在其他浏览器或桌面继续。",
    "webWorkspace.desktop": "HTTP 由浏览器直接 fetch，无 Carteiro 后端或代理。受 CORS、受限请求头、HTTPS 混合内容和浏览器 Cookie 限制。原生 Git、Shell、代理、客户端证书和直接 TCP 协议需要桌面版。",
    "webWorkspace.recover": "查找恢复副本",
    "webWorkspace.restore": "导入恢复副本",
    "webWorkspace.empty": "未找到本地恢复副本。请导入外部 .cwsk 备份。",
    "webWorkspace.persistent": "请求持久存储",
    "webWorkspace.granted": "已获持久存储。仍请导出备份：清除站点数据仍会删除数据。",
    "webWorkspace.denied": "持久存储不可用或被拒绝。请定期导出 .cwsk 备份。",
    "webWorkspace.saved": "恢复副本已保存：{date}",
    "webWorkspace.storageError": "工作区存储失败：{error}。请保持页面打开并导出 .cwsk。本地恢复副本可能可用。",
    "webWorkspace.backupError": "本地恢复副本失败：{error}。请导出外部 .cwsk 备份。",
  },
  ja: {
    "webWorkspace.title": "Web ワークスペースの保存",
    "webWorkspace.storage": "データはこのブラウザーとオリジンに保存されます。容量制限、プライベートモード、サイトデータ削除で復元コピーも失われます。外部 .cwsk バックアップを保管してください。認証情報は暗号化されません。",
    "webWorkspace.files": "対応ブラウザーで許可するとファイルアクセスと自動保存が使えます。それ以外はインポートでコピーを読み込み、エクスポートで .cwsk をダウンロードします。別のブラウザーやデスクトップでは再インポートしてください。",
    "webWorkspace.desktop": "HTTP はブラウザーの fetch から直接送信され、Carteiro のバックエンドやプロキシはありません。CORS、制限ヘッダー、HTTPS 混在コンテンツ、ブラウザー Cookie の制約があります。ネイティブ Git、シェル、プロキシ、クライアント証明書、直接 TCP はデスクトップ専用です。",
    "webWorkspace.recover": "復元コピーを検索",
    "webWorkspace.restore": "復元コピーをインポート",
    "webWorkspace.empty": "ローカル復元コピーがありません。外部 .cwsk バックアップをインポートしてください。",
    "webWorkspace.persistent": "永続ストレージを要求",
    "webWorkspace.granted": "永続化が許可されました。サイトデータ削除では消えるため、バックアップもエクスポートしてください。",
    "webWorkspace.denied": "永続化は利用不可または拒否されました。定期的に .cwsk をエクスポートしてください。",
    "webWorkspace.saved": "復元コピー保存日時：{date}",
    "webWorkspace.storageError": "保存に失敗しました：{error}。ページを開いたまま .cwsk をエクスポートしてください。復元コピーが利用できる場合があります。",
    "webWorkspace.backupError": "復元コピーの保存に失敗しました：{error}。外部 .cwsk バックアップをエクスポートしてください。",
  },
};

export function webWorkspaceMessage(locale: string, key: WebWorkspaceMessageKey) {
  return (translations[locale] ?? en)[key];
}
