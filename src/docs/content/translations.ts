import type { Locale } from "../../i18n";
import type { DocumentationPage } from "./types";

type LocalizedPage = Pick<
  DocumentationPage,
  "title" | "category" | "summary" | "keywords" | "sections"
>;

type PageTranslations = Partial<
  Record<string, Partial<Record<Locale, LocalizedPage>>>
>;

export const documentationTranslations: PageTranslations = {
  overview: {
    en: {
      title: "Carteiro end to end",
      category: "Start here",
      summary:
        "An overview of the workflow, locally stored data, and how the application areas fit together.",
      keywords: [
        "start",
        "interface",
        "request",
        "response",
        "workspace",
        "tabs",
        "layout",
      ],
      sections: [
        {
          title: "The workspace",
          paragraphs: [
            "The header groups Requests, Workspaces, Environments, Flows, History, and View menus. The tab bar keeps requests and flows open while you switch between them.",
            "The left sidebar switches between the workspace collection, environments, flows, and history. The Code panel on the right generates cURL, Fetch, Axios, and Python examples for the active request.",
          ],
          bullets: [
            "Request Bar: method, URL, and send action.",
            "Request Panel: Params, Headers, Body, Auth, Script (Pre-request or Post-response), and Tests.",
            "Response Panel: status, duration, headers, body, previews, Tests, and Script Output.",
            "Dev Tools: Terminal, Performance, and Console for post-response script logs.",
          ],
        },
        {
          title: "A request lifecycle",
          paragraphs: [
            "Carteiro resolves variables and authentication before sending HTTP through its Rust backend. The response returns to the panel, feeds tests, and can be recorded in history.",
          ],
          steps: [
            "Configure the URL, method, parameters, headers, body, and authentication.",
            "Variables such as {{key}} are resolved from the active environment.",
            "Pre-request scripts can prepare values before sending; compatible cookies are attached automatically.",
            "The backend sends HTTP and returns status, headers, and text or preserved bytes.",
            "Post-response scripts and Tests receive the response; post-response logs also appear in Dev Tools > Console.",
          ],
        },
        {
          title: "Where data lives",
          bullets: [
            "Requests and open tabs are stored locally so the application can restore them.",
            "Workspaces, environments, and history are also persisted locally.",
            "The cookie jar is local to this installation and is not included in workspace exports.",
            "Imported files are changed only when autosave is enabled for that file.",
          ],
          callout: {
            kind: "note",
            title: "Organization",
            content:
              "Use workspaces to separate projects and environments to vary URLs and credentials without duplicating requests.",
          },
        },
      ],
    },
    es: {
      title: "Carteiro de principio a fin",
      category: "Primeros pasos",
      summary:
        "Una visión general del flujo de trabajo, los datos locales y cómo se conectan las áreas de la aplicación.",
      keywords: [
        "inicio",
        "interfaz",
        "solicitud",
        "respuesta",
        "workspace",
        "pestañas",
        "diseño",
      ],
      sections: [
        {
          title: "El espacio de trabajo",
          paragraphs: [
            "El encabezado agrupa los menús Solicitudes, Workspaces, Entornos, Flujos, Historial y Ver. La barra de pestañas mantiene abiertas las solicitudes y los flujos mientras cambias entre ellos.",
            "La barra lateral izquierda cambia entre la colección, los entornos, los flujos y el historial. El panel Code de la derecha genera ejemplos cURL, Fetch, Axios y Python para la solicitud activa.",
          ],
          bullets: [
            "Request Bar: método, URL y envío.",
            "Request Panel: Params, Headers, Body, Auth, Pre-request y Tests.",
            "Response Panel: estado, duración, headers, body y vistas previas.",
            "Footer: estado de la solicitud, workspace, entorno, pestañas y herramientas.",
          ],
        },
        {
          title: "Ciclo de una solicitud",
          paragraphs: [
            "Carteiro resuelve variables y autenticación antes de enviar HTTP mediante el backend Rust. La respuesta vuelve al panel, alimenta las pruebas y puede guardarse en el historial.",
          ],
          steps: [
            "Configura URL, método, parámetros, headers, body y autenticación.",
            "Las variables {{clave}} se resuelven desde el entorno activo.",
            "Los scripts pre-request se ejecutan antes del envío; las cookies compatibles se adjuntan automáticamente.",
            "El backend envía HTTP y devuelve estado, headers y texto o bytes preservados.",
            "Los test scripts reciben la respuesta y el historial registra la llamada y el resultado.",
          ],
        },
        {
          title: "Dónde se guardan los datos",
          bullets: [
            "Las solicitudes y pestañas abiertas se guardan localmente para restaurarlas.",
            "Los workspaces, entornos e historial también se conservan localmente.",
            "El cookie jar es local a esta instalación y no se incluye en las exportaciones de workspaces.",
            "Los archivos importados solo cambian si activas el guardado automático para ese archivo.",
          ],
          callout: {
            kind: "note",
            title: "Organización",
            content:
              "Usa workspaces para separar proyectos y entornos para cambiar URLs y credenciales sin duplicar solicitudes.",
          },
        },
      ],
    },
    fr: {
      title: "Carteiro de bout en bout",
      category: "Bien démarrer",
      summary:
        "Vue d’ensemble du flux de travail, des données locales et des liens entre les espaces de l’application.",
      keywords: [
        "début",
        "interface",
        "requête",
        "réponse",
        "workspace",
        "onglets",
        "mise en page",
      ],
      sections: [
        {
          title: "L’espace de travail",
          paragraphs: [
            "L’en-tête regroupe les menus Requêtes, Workspaces, Environnements, Flux, Historique et Affichage. La barre d’onglets conserve les requêtes et les flux ouverts pendant la navigation.",
            "La barre latérale gauche donne accès à la collection, aux environnements, aux flux et à l’historique. Le panneau Code à droite génère des exemples cURL, Fetch, Axios et Python pour la requête active.",
          ],
          bullets: [
            "Request Bar : méthode, URL et envoi.",
            "Request Panel : Params, Headers, Body, Auth, Pre-request et Tests.",
            "Response Panel : statut, durée, headers, body et aperçus.",
            "Pied de page : état de la requête, workspace, environnement, onglets et outils.",
          ],
        },
        {
          title: "Cycle d’une requête",
          paragraphs: [
            "Carteiro résout les variables et l’authentification avant l’envoi HTTP par le backend Rust. La réponse revient au panneau, alimente les tests et peut être inscrite dans l’historique.",
          ],
          steps: [
            "Configurez URL, méthode, paramètres, headers, body et authentification.",
            "Les variables {{clé}} sont résolues depuis l’environnement actif.",
            "Les scripts pre-request s’exécutent avant l’envoi ; les cookies compatibles sont ajoutés automatiquement.",
            "Le backend envoie HTTP et renvoie le statut, les headers et le texte ou les octets préservés.",
            "Les scripts de test reçoivent la réponse et l’historique conserve l’appel et son résultat.",
          ],
        },
        {
          title: "Emplacement des données",
          bullets: [
            "Les requêtes et onglets ouverts sont enregistrés localement pour être restaurés.",
            "Les workspaces, environnements et l’historique sont également persistés localement.",
            "Le cookie jar est local à cette installation et n’est pas inclus dans les exports de workspace.",
            "Un fichier importé n’est modifié que si l’enregistrement automatique est activé pour ce fichier.",
          ],
          callout: {
            kind: "note",
            title: "Organisation",
            content:
              "Utilisez les workspaces pour séparer les projets et les environnements pour faire varier URLs et identifiants sans dupliquer les requêtes.",
          },
        },
      ],
    },
    ja: {
      title: "Carteiro の全体像",
      category: "はじめに",
      summary:
        "基本的なワークフロー、ローカルデータ、各画面のつながりを説明します。",
      keywords: [
        "開始",
        "画面",
        "リクエスト",
        "レスポンス",
        "workspace",
        "タブ",
        "レイアウト",
      ],
      sections: [
        {
          title: "ワークスペース",
          paragraphs: [
            "ヘッダーにはリクエスト、Workspace、環境、Flow、履歴、表示の各メニューがあります。タブバーではリクエストや Flow を開いたまま切り替えられます。",
            "左サイドバーから Workspace のコレクション、環境、Flow、履歴を切り替えます。右側の Code パネルは現在のリクエストから cURL、Fetch、Axios、Python の例を生成します。",
          ],
          bullets: [
            "Request Bar: メソッド、URL、送信。",
            "Request Panel: Params、Headers、Body、Auth、Pre-request、Tests。",
            "Response Panel: ステータス、時間、headers、body、プレビュー。",
            "フッター: リクエスト状態、Workspace、環境、タブ数、各種ツール。",
          ],
        },
        {
          title: "リクエストの流れ",
          paragraphs: [
            "Carteiro は Rust バックエンドで HTTP を送る前に変数と認証を解決します。レスポンスはパネルへ戻り、テストに渡され、履歴に記録できます。",
          ],
          steps: [
            "URL、メソッド、パラメーター、headers、body、認証を設定します。",
            "{{key}} のような変数は選択中の環境から解決されます。",
            "送信前に pre-request script が実行され、適合する Cookie が自動で追加されます。",
            "バックエンドが HTTP を送信し、ステータス、headers、テキストまたは保持したバイト列を返します。",
            "Test script がレスポンスを受け取り、履歴に呼び出しと結果が記録されます。",
          ],
        },
        {
          title: "データの保存場所",
          bullets: [
            "リクエストと開いているタブは復元用にローカル保存されます。",
            "Workspace、環境、履歴もローカルに保存されます。",
            "Cookie jar はこのインストール内に保存され、Workspace の export には含まれません。",
            "autosave を有効にしたファイルだけが、インポート後の変更で更新されます。",
          ],
          callout: {
            kind: "note",
            title: "整理方法",
            content:
              "Workspace でプロジェクトを分け、環境で URL や認証情報を切り替えると、リクエストを複製せずに運用できます。",
          },
        },
      ],
    },
    "zh-CN": {
      title: "Carteiro 端到端概览",
      category: "快速开始",
      summary: "了解工作流程、本地数据保存位置以及各个功能区之间的关系。",
      keywords: ["开始", "界面", "请求", "响应", "workspace", "标签页", "布局"],
      sections: [
        {
          title: "工作区",
          paragraphs: [
            "顶部菜单包含请求、Workspace、环境、Flow、历史和视图。标签栏可以保留多个打开的请求和 Flow，方便切换。",
            "左侧栏用于切换 Workspace 集合、环境、Flow 和历史。右侧 Code 面板可根据当前请求生成 cURL、Fetch、Axios 和 Python 示例。",
          ],
          bullets: [
            "Request Bar：方法、URL 和发送操作。",
            "Request Panel：Params、Headers、Body、Auth、Pre-request 和 Tests。",
            "Response Panel：状态、耗时、headers、body 和预览。",
            "底栏：请求状态、Workspace、环境、标签页数量及应用工具。",
          ],
        },
        {
          title: "请求生命周期",
          paragraphs: [
            "Carteiro 在通过 Rust 后端发送 HTTP 前解析变量和身份验证。响应会返回面板、传递给测试，也可以记录到历史中。",
          ],
          steps: [
            "配置 URL、方法、参数、headers、body 和身份验证。",
            "活动环境中的 {{key}} 变量会在发送前解析。",
            "发送前执行 pre-request script，并自动附加匹配的 Cookie。",
            "后端发送 HTTP 并返回状态、headers 以及文本或原始字节。",
            "Test script 接收响应，历史记录调用及其结果。",
          ],
        },
        {
          title: "数据保存位置",
          bullets: [
            "打开的请求和标签页保存在本地，以便恢复。",
            "Workspace、环境和历史记录也保存在本地。",
            "Cookie jar 仅保存在当前安装中，不包含在 Workspace 导出文件里。",
            "只有为导入文件启用自动保存后，后续更改才会写入该文件。",
          ],
          callout: {
            kind: "note",
            title: "组织方式",
            content:
              "使用 Workspace 分隔项目，并通过环境切换 URL 和凭据，无需复制请求。",
          },
        },
      ],
    },
  },
};

export const documentationPageTranslations: Record<
  string,
  Partial<Record<Locale, LocalizedPage>>
> = {
  overview: {
    en: {
      title: "Carteiro end to end",
      category: "Start here",
      summary:
        "An overview of the workflow, locally stored data, and how the application areas fit together.",
      keywords: [
        "start",
        "interface",
        "request",
        "response",
        "workspace",
        "tabs",
        "layout",
      ],
      sections: [
        {
          title: "The workspace",
          paragraphs: [
            "The header groups Requests, Workspaces, Environments, Flows, History, and View menus. The tab bar keeps requests and flows open while you switch between them.",
            "The left sidebar switches between the workspace collection, environments, flows, and history. The Code panel on the right generates cURL, Fetch, Axios, and Python examples for the active request.",
          ],
          bullets: [
            "Request Bar: method, URL, and send action.",
            "Request Panel: Params, Headers, Body, Auth, Pre-request, and Tests.",
            "Response Panel: status, duration, headers, body, and previews.",
            "Footer: request state, workspace, environment, tab count, and application tools.",
          ],
        },
        {
          title: "A request lifecycle",
          paragraphs: [
            "Carteiro resolves variables and authentication before sending HTTP through its Rust backend. The response returns to the panel, feeds tests, and can be recorded in history.",
          ],
          steps: [
            "Configure the URL, method, parameters, headers, body, and authentication.",
            "Variables such as {{key}} are resolved from the active environment.",
            "Pre-request scripts run before sending; compatible cookies are attached automatically.",
            "The backend sends HTTP and returns status, headers, and text or preserved bytes.",
            "Test scripts receive the response, and history records the call and result.",
          ],
        },
        {
          title: "Where data lives",
          bullets: [
            "Requests and open tabs are stored locally so the application can restore them.",
            "Workspaces, environments, and history are also persisted locally.",
            "The cookie jar is local to this installation and is not included in workspace exports.",
            "Imported files are changed only when autosave is enabled for that file.",
          ],
          callout: {
            kind: "note",
            title: "Organization",
            content:
              "Use workspaces to separate projects and environments to vary URLs and credentials without duplicating requests.",
          },
        },
      ],
    },
    es: {
      title: "Carteiro de principio a fin",
      category: "Primeros pasos",
      summary:
        "Una visión general del flujo de trabajo, los datos locales y cómo se conectan las áreas de la aplicación.",
      keywords: [
        "inicio",
        "interfaz",
        "solicitud",
        "respuesta",
        "workspace",
        "pestañas",
        "diseño",
      ],
      sections: [
        {
          title: "El espacio de trabajo",
          paragraphs: [
            "El encabezado agrupa los menús Solicitudes, Workspaces, Entornos, Flujos, Historial y Ver. La barra de pestañas mantiene abiertas las solicitudes y los flujos mientras cambias entre ellos.",
            "La barra lateral izquierda cambia entre la colección, los entornos, los flujos y el historial. El panel Code de la derecha genera ejemplos cURL, Fetch, Axios y Python para la solicitud activa.",
          ],
          bullets: [
            "Request Bar: método, URL y envío.",
            "Request Panel: Params, Headers, Body, Auth, Pre-request y Tests.",
            "Response Panel: estado, duración, headers, body y vistas previas.",
            "Footer: estado de la solicitud, workspace, entorno, pestañas y herramientas.",
          ],
        },
        {
          title: "Ciclo de una solicitud",
          paragraphs: [
            "Carteiro resuelve variables y autenticación antes de enviar HTTP mediante el backend Rust. La respuesta vuelve al panel, alimenta las pruebas y puede guardarse en el historial.",
          ],
          steps: [
            "Configura URL, método, parámetros, headers, body y autenticación.",
            "Las variables {{clave}} se resuelven desde el entorno activo.",
            "Los scripts pre-request se ejecutan antes del envío; las cookies compatibles se adjuntan automáticamente.",
            "El backend envía HTTP y devuelve estado, headers y texto o bytes preservados.",
            "Los test scripts reciben la respuesta y el historial registra la llamada y el resultado.",
          ],
        },
        {
          title: "Dónde se guardan los datos",
          bullets: [
            "Las solicitudes y pestañas abiertas se guardan localmente para restaurarlas.",
            "Los workspaces, entornos e historial también se conservan localmente.",
            "El cookie jar es local a esta instalación y no se incluye en las exportaciones de workspaces.",
            "Los archivos importados solo cambian si activas el guardado automático para ese archivo.",
          ],
          callout: {
            kind: "note",
            title: "Organización",
            content:
              "Usa workspaces para separar proyectos y entornos para cambiar URLs y credenciales sin duplicar solicitudes.",
          },
        },
      ],
    },
    fr: {
      title: "Carteiro de bout en bout",
      category: "Bien démarrer",
      summary:
        "Vue d’ensemble du flux de travail, des données locales et des liens entre les espaces de l’application.",
      keywords: [
        "début",
        "interface",
        "requête",
        "réponse",
        "workspace",
        "onglets",
        "mise en page",
      ],
      sections: [
        {
          title: "L’espace de travail",
          paragraphs: [
            "L’en-tête regroupe les menus Requêtes, Workspaces, Environnements, Flux, Historique et Affichage. La barre d’onglets conserve les requêtes et les flux ouverts pendant la navigation.",
            "La barre latérale gauche donne accès à la collection, aux environnements, aux flux et à l’historique. Le panneau Code à droite génère des exemples cURL, Fetch, Axios et Python pour la requête active.",
          ],
          bullets: [
            "Request Bar : méthode, URL et envoi.",
            "Request Panel : Params, Headers, Body, Auth, Pre-request et Tests.",
            "Response Panel : statut, durée, headers, body et aperçus.",
            "Pied de page : état de la requête, workspace, environnement, onglets et outils.",
          ],
        },
        {
          title: "Cycle d’une requête",
          paragraphs: [
            "Carteiro résout les variables et l’authentification avant l’envoi HTTP par le backend Rust. La réponse revient au panneau, alimente les tests et peut être inscrite dans l’historique.",
          ],
          steps: [
            "Configurez URL, méthode, paramètres, headers, body et authentification.",
            "Les variables {{clé}} sont résolues depuis l’environnement actif.",
            "Les scripts pre-request s’exécutent avant l’envoi ; les cookies compatibles sont ajoutés automatiquement.",
            "Le backend envoie HTTP et renvoie le statut, les headers et le texte ou les octets préservés.",
            "Les scripts de test reçoivent la réponse et l’historique conserve l’appel et son résultat.",
          ],
        },
        {
          title: "Emplacement des données",
          bullets: [
            "Les requêtes et onglets ouverts sont enregistrés localement pour être restaurés.",
            "Les workspaces, environnements et l’historique sont également persistés localement.",
            "Le cookie jar est local à cette installation et n’est pas inclus dans les exports de workspace.",
            "Un fichier importé n’est modifié que si l’enregistrement automatique est activé pour ce fichier.",
          ],
          callout: {
            kind: "note",
            title: "Organisation",
            content:
              "Utilisez les workspaces pour séparer les projets et les environnements pour faire varier URLs et identifiants sans dupliquer les requêtes.",
          },
        },
      ],
    },
    ja: {
      title: "Carteiro の全体像",
      category: "はじめに",
      summary:
        "基本的なワークフロー、ローカルデータ、各画面のつながりを説明します。",
      keywords: [
        "開始",
        "画面",
        "リクエスト",
        "レスポンス",
        "workspace",
        "タブ",
        "レイアウト",
      ],
      sections: [
        {
          title: "ワークスペース",
          paragraphs: [
            "ヘッダーにはリクエスト、Workspace、環境、Flow、履歴、表示の各メニューがあります。タブバーではリクエストや Flow を開いたまま切り替えられます。",
            "左サイドバーから Workspace のコレクション、環境、Flow、履歴を切り替えます。右側の Code パネルは現在のリクエストから cURL、Fetch、Axios、Python の例を生成します。",
          ],
          bullets: [
            "Request Bar: メソッド、URL、送信。",
            "Request Panel: Params、Headers、Body、Auth、Pre-request、Tests。",
            "Response Panel: ステータス、時間、headers、body、プレビュー。",
            "フッター: リクエスト状態、Workspace、環境、タブ数、各種ツール。",
          ],
        },
        {
          title: "リクエストの流れ",
          paragraphs: [
            "Carteiro は Rust バックエンドで HTTP を送る前に変数と認証を解決します。レスポンスはパネルへ戻り、テストに渡され、履歴に記録できます。",
          ],
          steps: [
            "URL、メソッド、パラメーター、headers、body、認証を設定します。",
            "{{key}} のような変数は選択中の環境から解決されます。",
            "送信前に pre-request script が実行され、適合する Cookie が自動で追加されます。",
            "バックエンドが HTTP を送信し、ステータス、headers、テキストまたは保持したバイト列を返します。",
            "Test script がレスポンスを受け取り、履歴に呼び出しと結果が記録されます。",
          ],
        },
        {
          title: "データの保存場所",
          bullets: [
            "リクエストと開いているタブは復元用にローカル保存されます。",
            "Workspace、環境、履歴もローカルに保存されます。",
            "Cookie jar はこのインストール内に保存され、Workspace の export には含まれません。",
            "autosave を有効にしたファイルだけが、インポート後の変更で更新されます。",
          ],
          callout: {
            kind: "note",
            title: "整理方法",
            content:
              "Workspace でプロジェクトを分け、環境で URL や認証情報を切り替えると、リクエストを複製せずに運用できます。",
          },
        },
      ],
    },
    "zh-CN": {
      title: "Carteiro 端到端概览",
      category: "快速开始",
      summary: "了解工作流程、本地数据保存位置以及各个功能区之间的关系。",
      keywords: ["开始", "界面", "请求", "响应", "workspace", "标签页", "布局"],
      sections: [
        {
          title: "工作区",
          paragraphs: [
            "顶部菜单包含请求、Workspace、环境、Flow、历史和视图。标签栏可以保留多个打开的请求和 Flow，方便切换。",
            "左侧栏用于切换 Workspace 集合、环境、Flow 和历史。右侧 Code 面板可根据当前请求生成 cURL、Fetch、Axios 和 Python 示例。",
          ],
          bullets: [
            "Request Bar：方法、URL 和发送操作。",
            "Request Panel：Params、Headers、Body、Auth、Pre-request 和 Tests。",
            "Response Panel：状态、耗时、headers、body 和预览。",
            "底栏：请求状态、Workspace、环境、标签页数量及应用工具。",
          ],
        },
        {
          title: "请求生命周期",
          paragraphs: [
            "Carteiro 在通过 Rust 后端发送 HTTP 前解析变量和身份验证。响应会返回面板、传递给测试，也可以记录到历史中。",
          ],
          steps: [
            "配置 URL、方法、参数、headers、body 和身份验证。",
            "活动环境中的 {{key}} 变量会在发送前解析。",
            "发送前执行 pre-request script，并自动附加匹配的 Cookie。",
            "后端发送 HTTP 并返回状态、headers 以及文本或原始字节。",
            "Test script 接收响应，历史记录调用及其结果。",
          ],
        },
        {
          title: "数据保存位置",
          bullets: [
            "打开的请求和标签页保存在本地，以便恢复。",
            "Workspace、环境和历史记录也保存在本地。",
            "Cookie jar 仅保存在当前安装中，不包含在 Workspace 导出文件里。",
            "只有为导入文件启用自动保存后，后续更改才会写入该文件。",
          ],
          callout: {
            kind: "note",
            title: "组织方式",
            content:
              "使用 Workspace 分隔项目，并通过环境切换 URL 和凭据，无需复制请求。",
          },
        },
      ],
    },
  },
  requests: {
    en: {
      title: "Requests and parameters",
      category: "HTTP calls",
      summary: "Create, configure, duplicate, send, and organize API requests.",
      keywords: [
        "request",
        "GET",
        "POST",
        "URL",
        "query",
        "params",
        "body",
        "tabs",
        "collection",
      ],
      sections: [
        {
          title: "Create and send",
          steps: [
            "Choose Requests > New Request or create a request from the empty state.",
            "Select GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD, TRACE, CONNECT, or enter a custom method and URL.",
            "Fill Params and Headers; enabled checkboxes control what is sent.",
            "Click Send. Progress and the Response panel show the result.",
          ],
          callout: {
            kind: "note",
            title: "Methods with a body",
            content:
              "POST, PUT, PATCH, DELETE, OPTIONS, and custom methods can send a body. GET, HEAD, TRACE, and CONNECT do not send a body through the normal request path.",
          },
        },
        {
          title: "Query Params",
          paragraphs: [
            "Each enabled row is serialized as a URL parameter. Keys and values are URL-encoded independently. Disable a row to keep it without sending it.",
          ],
          code: [
            {
              language: "URL",
              content: "https://api.example.com/items?limit=20&state=open",
            },
          ],
        },
        {
          title: "Body",
          paragraphs: [
            "The Monaco editor supports JSON, text, and URL-encoded bodies. Changing the type updates the matching Content-Type header. Environment variables can be used in the body.",
          ],
          code: [
            {
              language: "JSON",
              content: '{\n  "name": "{{customerName}}",\n  "active": true\n}',
            },
          ],
        },
        {
          title: "Tabs, duplicates, and collection",
          bullets: [
            "Open multiple independent tabs and switch without losing request settings.",
            "Use the tab context menu to duplicate, rename, move, or close tabs.",
            "Save to Collection links a request to the active workspace for reuse in flows.",
            "A saved collection request stays synchronized with edits made in its open tab.",
          ],
        },
      ],
    },
    es: {
      title: "Solicitudes y parámetros",
      category: "Llamadas HTTP",
      summary: "Crea, configura, duplica, envía y organiza solicitudes de API.",
      keywords: [
        "solicitud",
        "GET",
        "POST",
        "URL",
        "query",
        "params",
        "body",
        "pestañas",
        "colección",
      ],
      sections: [
        {
          title: "Crear y enviar",
          steps: [
            "Elige Solicitudes > Nueva solicitud o crea una desde el estado vacío.",
            "Selecciona GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD, TRACE, CONNECT o introduce un método personalizado y una URL.",
            "Completa Params y Headers; las casillas habilitadas controlan el envío.",
            "Pulsa Send. El progreso y Response muestran el resultado.",
          ],
          callout: {
            kind: "note",
            title: "Métodos con body",
            content:
              "POST, PUT, PATCH, DELETE, OPTIONS y los métodos personalizados pueden enviar body. GET, HEAD, TRACE y CONNECT no envían body por el flujo normal.",
          },
        },
        {
          title: "Query Params",
          paragraphs: [
            "Cada fila habilitada se serializa como parámetro URL. Las claves y valores se codifican por separado. Deshabilita una fila para conservarla sin enviarla.",
          ],
          code: [
            {
              language: "URL",
              content: "https://api.example.com/items?limit=20&state=open",
            },
          ],
        },
        {
          title: "Body",
          paragraphs: [
            "El editor Monaco admite JSON, texto y URL-encoded. Al cambiar el tipo se actualiza el Content-Type correspondiente. Puedes usar variables de entorno.",
          ],
          code: [
            {
              language: "JSON",
              content: '{\n  "name": "{{customerName}}",\n  "active": true\n}',
            },
          ],
        },
        {
          title: "Pestañas y colección",
          bullets: [
            "Abre varias pestañas independientes sin perder su configuración.",
            "El menú contextual permite duplicar, renombrar, mover o cerrar pestañas.",
            "Guardar en la colección vincula la solicitud al workspace activo para usarla en flows.",
            "Las solicitudes guardadas se sincronizan con los cambios de su pestaña abierta.",
          ],
        },
      ],
    },
    fr: {
      title: "Requêtes et paramètres",
      category: "Appels HTTP",
      summary:
        "Créez, configurez, dupliquez, envoyez et organisez des requêtes API.",
      keywords: [
        "requête",
        "GET",
        "POST",
        "URL",
        "query",
        "params",
        "body",
        "onglets",
        "collection",
      ],
      sections: [
        {
          title: "Créer et envoyer",
          steps: [
            "Choisissez Requêtes > Nouvelle requête ou créez-en une depuis l’écran vide.",
            "Sélectionnez GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD, TRACE, CONNECT ou saisissez une méthode personnalisée et une URL.",
            "Renseignez Params et Headers ; les cases activées définissent l’envoi.",
            "Cliquez sur Send. La progression et Response affichent le résultat.",
          ],
          callout: {
            kind: "note",
            title: "Méthodes avec body",
            content:
              "POST, PUT, PATCH, DELETE, OPTIONS et les méthodes personnalisées peuvent envoyer un body. GET, HEAD, TRACE et CONNECT n’envoient pas de body dans le flux normal.",
          },
        },
        {
          title: "Query Params",
          paragraphs: [
            "Chaque ligne activée est sérialisée comme paramètre URL. Clés et valeurs sont encodées séparément. Désactivez une ligne pour la conserver sans l’envoyer.",
          ],
          code: [
            {
              language: "URL",
              content: "https://api.example.com/items?limit=20&state=open",
            },
          ],
        },
        {
          title: "Body",
          paragraphs: [
            "L’éditeur Monaco prend en charge JSON, texte et URL-encoded. Le changement de type met à jour le Content-Type associé. Les variables d’environnement sont acceptées.",
          ],
          code: [
            {
              language: "JSON",
              content: '{\n  "name": "{{customerName}}",\n  "active": true\n}',
            },
          ],
        },
        {
          title: "Onglets et collection",
          bullets: [
            "Ouvrez plusieurs onglets indépendants sans perdre leur configuration.",
            "Le menu contextuel permet de dupliquer, renommer, déplacer ou fermer un onglet.",
            "Enregistrer dans la collection lie la requête au workspace actif pour les flows.",
            "Une requête enregistrée reste synchronisée avec son onglet ouvert.",
          ],
        },
      ],
    },
    ja: {
      title: "リクエストとパラメーター",
      category: "HTTP 呼び出し",
      summary: "API リクエストを作成、設定、複製、送信、整理します。",
      keywords: [
        "リクエスト",
        "GET",
        "POST",
        "URL",
        "query",
        "params",
        "body",
        "タブ",
        "コレクション",
      ],
      sections: [
        {
          title: "作成して送信",
          steps: [
            "リクエスト > 新規リクエストを選ぶか、空の画面から作成します。",
            "GET、POST、PUT、PATCH、DELETE、OPTIONS、HEAD、TRACE、CONNECT、またはカスタムメソッドを選び URL を入力します。",
            "Params と Headers を設定します。有効チェックが送信対象を決めます。",
            "Send を押すと、進行状況と Response に結果が表示されます。",
          ],
          callout: {
            kind: "note",
            title: "body を送るメソッド",
            content:
              "POST、PUT、PATCH、DELETE、OPTIONS、カスタムメソッドは body を送信できます。通常の GET、HEAD、TRACE、CONNECT は body を送信しません。",
          },
        },
        {
          title: "Query Params",
          paragraphs: [
            "有効な各行は URL パラメーターになります。キーと値は個別に URL エンコードされます。無効にすると保存したまま送信されません。",
          ],
          code: [
            {
              language: "URL",
              content: "https://api.example.com/items?limit=20&state=open",
            },
          ],
        },
        {
          title: "Body",
          paragraphs: [
            "Monaco エディターは JSON、テキスト、URL-encoded に対応します。種類を変えると対応する Content-Type が更新されます。環境変数も使用できます。",
          ],
          code: [
            {
              language: "JSON",
              content: '{\n  "name": "{{customerName}}",\n  "active": true\n}',
            },
          ],
        },
        {
          title: "タブとコレクション",
          bullets: [
            "複数の独立したタブを開いて切り替えられます。",
            "タブのコンテキストメニューから複製、名前変更、移動、終了ができます。",
            "コレクションに保存すると、現在の Workspace から Flow で再利用できます。",
            "保存済みリクエストは開いているタブの変更と同期されます。",
          ],
        },
      ],
    },
    "zh-CN": {
      title: "请求与参数",
      category: "HTTP 调用",
      summary: "创建、配置、复制、发送和整理 API 请求。",
      keywords: [
        "请求",
        "GET",
        "POST",
        "URL",
        "query",
        "params",
        "body",
        "标签页",
        "集合",
      ],
      sections: [
        {
          title: "创建并发送",
          steps: [
            "选择“请求 > 新建请求”，或在空白页创建请求。",
            "选择 GET、POST、PUT、PATCH、DELETE、OPTIONS、HEAD、TRACE、CONNECT 或输入自定义方法和 URL。",
            "配置 Params 和 Headers；复选框控制是否发送对应行。",
            "点击 Send，通过进度和 Response 查看结果。",
          ],
          callout: {
            kind: "note",
            title: "支持 body 的方法",
            content:
              "POST、PUT、PATCH、DELETE、OPTIONS 和自定义方法可以发送 body。正常请求流程不会为 GET、HEAD、TRACE、CONNECT 发送 body。",
          },
        },
        {
          title: "Query Params",
          paragraphs: [
            "每个启用的行都会序列化为 URL 参数，键和值分别进行 URL 编码。禁用某行可以保留它但不发送。",
          ],
          code: [
            {
              language: "URL",
              content: "https://api.example.com/items?limit=20&state=open",
            },
          ],
        },
        {
          title: "Body",
          paragraphs: [
            "Monaco 编辑器支持 JSON、文本和 URL-encoded。切换类型会更新对应的 Content-Type，也可以使用环境变量。",
          ],
          code: [
            {
              language: "JSON",
              content: '{\n  "name": "{{customerName}}",\n  "active": true\n}',
            },
          ],
        },
        {
          title: "标签页与集合",
          bullets: [
            "可以打开多个独立标签页并保留各自配置。",
            "使用标签页上下文菜单复制、重命名、移动或关闭请求。",
            "保存到集合会将请求关联到当前 Workspace，供 Flow 复用。",
            "已保存的集合请求会与其打开标签页的修改同步。",
          ],
        },
      ],
    },
  },
};
