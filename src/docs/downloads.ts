import type { MessageKey } from "../i18n";

export interface DocumentationDownload {
  label?: MessageKey;
  title?: string;
  href: string;
  fileName: string;
}

export const documentationDownloads: DocumentationDownload[] = [
  {
    title: "Environment menus — automated testing guide",
    href: new URL("../../docs/markdown/testing/environments.md", import.meta.url).href,
    fileName: "environments.md",
  },
  {
    title: "Workspace menus — automated testing guide",
    href: new URL("../../docs/markdown/testing/workspaces.md", import.meta.url).href,
    fileName: "workspaces.md",
  },
  {
    label: "docs.testsDownloads.httpMethods",
    href: new URL(
      "../../docs/workspaces/http-methods/http-methods-test-workspace.cwsk",
      import.meta.url,
    ).href,
    fileName: "http-methods-test-workspace.cwsk",
  },
  {
    label: "docs.testsDownloads.additionalMethods",
    href: new URL(
      "../../docs/workspaces/http-methods/http-additional-methods-test-workspace.cwsk",
      import.meta.url,
    ).href,
    fileName: "http-additional-methods-test-workspace.cwsk",
  },
  {
    label: "docs.testsDownloads.environment",
    href: new URL(
      "../../docs/workspaces/http-methods/http-methods-environment-tests.cwsk",
      import.meta.url,
    ).href,
    fileName: "http-methods-environment-tests.cwsk",
  },
  {
    label: "docs.testsDownloads.cookieManager",
    href: new URL("../../docs/workspaces/cookies/cookie-manager-tests.cwsk", import.meta.url)
      .href,
    fileName: "cookie-manager-tests.cwsk",
  },
  {
    label: "docs.testsDownloads.responseFiles",
    href: new URL("../../docs/workspaces/response-files/response-file-tests.cwsk", import.meta.url)
      .href,
    fileName: "response-file-tests.cwsk",
  },
  {
    label: "docs.testsDownloads.socketioWorkspace",
    href: new URL(
      "../../docs/workspaces/realtime/socketio-public-connections.cwsk",
      import.meta.url,
    ).href,
    fileName: "socketio-public-connections.cwsk",
  },
  {
    title: "Realtime protocols — complete public workspace",
    href: new URL(
      "../../docs/workspaces/realtime/realtime-protocols-test-workspace.cwsk",
      import.meta.url,
    ).href,
    fileName: "realtime-protocols-test-workspace.cwsk",
  },
  {
    label: "docs.testsDownloads.pastedRequests",
    href: new URL(
      "../../docs/workspaces/requests/pasted-requests-test-workspace.cwsk",
      import.meta.url,
    ).href,
    fileName: "pasted-requests-test-workspace.cwsk",
  },
  {
    title: "Collections & Requests — Left Sidebar visual tests",
    href: new URL(
      "../../docs/workspaces/collections/left-sidebar-collections-requests-visual-tests.cwsk",
      import.meta.url,
    ).href,
    fileName: "left-sidebar-collections-requests-visual-tests.cwsk",
  },
  {
    label: "docs.testsDownloads.flowHttpCustomMethods",
    href: new URL(
      "../../docs/flows/http/flow-http-custom-methods.cflow",
      import.meta.url,
    ).href,
    fileName: "flow-http-custom-methods.cflow",
  },
  {
    label: "docs.testsDownloads.flowRealtimeRpc",
    href: new URL("../../docs/flows/realtime-rpc/flow-realtime-rpc.cflow", import.meta.url)
      .href,
    fileName: "flow-realtime-rpc.cflow",
  },
  {
    label: "docs.testsDownloads.flowWorkspace",
    href: new URL(
      "../../docs/workspaces/flows/flow-runner-protocol-tests.cwsk",
      import.meta.url,
    ).href,
    fileName: "flow-runner-protocol-tests.cwsk",
  },
  {
    label: "docs.downloads.jsonPlaceholder",
    href: new URL(
      "../../docs/requests/http/samples-jsonplaceholder-post.creq",
      import.meta.url,
    ).href,
    fileName: "samples-jsonplaceholder-post.creq",
  },
  {
    label: "docs.downloads.httpbin",
    href: new URL("../../docs/requests/http/samples-httpbin-get.creq", import.meta.url)
      .href,
    fileName: "samples-httpbin-get.creq",
  },
  {
    label: "docs.downloads.postmanEcho",
    href: new URL(
      "../../docs/requests/http/samples-postman-echo-post.creq",
      import.meta.url,
    ).href,
    fileName: "samples-postman-echo-post.creq",
  },
  {
    label: "docs.downloads.dummyJson",
    href: new URL(
      "../../docs/requests/http/samples-dummyjson-product.creq",
      import.meta.url,
    ).href,
    fileName: "samples-dummyjson-product.creq",
  },
  {
    label: "docs.downloads.github",
    href: new URL(
      "../../docs/requests/http/samples-github-repository.creq",
      import.meta.url,
    ).href,
    fileName: "samples-github-repository.creq",
  },
  {
    label: "docs.downloads.openMeteo",
    href: new URL(
      "../../docs/requests/http/samples-open-meteo-current.creq",
      import.meta.url,
    ).href,
    fileName: "samples-open-meteo-current.creq",
  },
  {
    label: "docs.downloads.dogCeo",
    href: new URL(
      "../../docs/requests/http/samples-dog-ceo-random-image.creq",
      import.meta.url,
    ).href,
    fileName: "samples-dog-ceo-random-image.creq",
  },
  {
    label: "docs.downloads.agify",
    href: new URL("../../docs/requests/http/samples-agify-name-age.creq", import.meta.url)
      .href,
    fileName: "samples-agify-name-age.creq",
  },
  {
    label: "docs.downloads.pokeApi",
    href: new URL("../../docs/requests/http/samples-pokeapi-pokemon.creq", import.meta.url)
      .href,
    fileName: "samples-pokeapi-pokemon.creq",
  },
  {
    label: "docs.downloads.catFact",
    href: new URL("../../docs/requests/http/samples-catfact-random.creq", import.meta.url)
      .href,
    fileName: "samples-catfact-random.creq",
  },
  {
    label: "docs.downloads.preRequestScript",
    href: new URL(
      "../../docs/requests/scripts/samples-script-pre-request.creq",
      import.meta.url,
    ).href,
    fileName: "samples-script-pre-request.creq",
  },
  {
    label: "docs.downloads.postResponseScript",
    href: new URL(
      "../../docs/requests/scripts/samples-script-post-response.creq",
      import.meta.url,
    ).href,
    fileName: "samples-script-post-response.creq",
  },
  {
    label: "docs.downloads.allScripts",
    href: new URL(
      "../../docs/requests/scripts/samples-script-all-phases.creq",
      import.meta.url,
    ).href,
    fileName: "samples-script-all-phases.creq",
  },
  {
    title: "WebSocket — public echo server",
    href: new URL("../../docs/requests/realtime/websocket/samples-websocket-echo.creq", import.meta.url)
      .href,
    fileName: "samples-websocket-echo.creq",
  },
  {
    title: "Socket.IO — group join (authentication required)",
    href: new URL("../../docs/requests/realtime/socketio/samples-socketio-chat.creq", import.meta.url)
      .href,
    fileName: "samples-socketio-chat.creq",
  },
  {
    title: "GraphQL — public Countries API",
    href: new URL(
      "../../docs/requests/graphql/samples-graphql-countries.creq",
      import.meta.url,
    ).href,
    fileName: "samples-graphql-countries.creq",
  },
  {
    title: "gRPC — public health check",
    href: new URL(
      "../../docs/requests/realtime/grpc/samples-grpc-health-check.creq",
      import.meta.url,
    ).href,
    fileName: "samples-grpc-health-check.creq",
  },
  {
    title: "MQTT — public EMQX broker",
    href: new URL("../../docs/requests/realtime/mqtt/samples-mqtt-emqx.creq", import.meta.url).href,
    fileName: "samples-mqtt-emqx.creq",
  },
  {
    title: "EventStream (SSE) — public event stream",
    href: new URL("../../docs/requests/realtime/eventstream/samples-eventstream-sse.creq", import.meta.url)
      .href,
    fileName: "samples-eventstream-sse.creq",
  },
  {
    label: "docs.downloads.environment",
    href: new URL("../../docs/envs/public-apis/samples-public-apis.cenv", import.meta.url)
      .href,
    fileName: "samples-public-apis.cenv",
  },
  {
    label: "docs.downloads.socketioNow",
    href: new URL(
      "../../docs/requests/realtime/socketio/samples-socketio-now-chat.creq",
      import.meta.url,
    ).href,
    fileName: "samples-socketio-now-chat.creq",
  },
  {
    label: "docs.downloads.socketioGlitch",
    href: new URL(
      "../../docs/requests/realtime/socketio/samples-socketio-glitch-chat.creq",
      import.meta.url,
    ).href,
    fileName: "samples-socketio-glitch-chat.creq",
  },
  {
    label: "docs.downloads.socketioHeroku",
    href: new URL(
      "../../docs/requests/realtime/socketio/samples-socketio-heroku-chat.creq",
      import.meta.url,
    ).href,
    fileName: "samples-socketio-heroku-chat.creq",
  },
  {
    label: "docs.downloads.socketioRender",
    href: new URL(
      "../../docs/requests/realtime/socketio/samples-socketio-render-chat.creq",
      import.meta.url,
    ).href,
    fileName: "samples-socketio-render-chat.creq",
  },
  {
    label: "docs.downloads.socketioBasic",
    href: new URL(
      "../../docs/requests/realtime/socketio/samples-socketio-basic-chat.creq",
      import.meta.url,
    ).href,
    fileName: "samples-socketio-basic-chat.creq",
  },
  {
    title: "GraphQL — GraphQLZero / users and posts",
    href: new URL(
      "../../docs/requests/graphql/Alternativa 1- API de Livros - Biblioteca (Space-Books).creq",
      import.meta.url,
    ).href,
    fileName: "Alternativa 1- API de Livros - Biblioteca (Space-Books).creq",
  },
  {
    title: "WebSocket — Postman Echo",
    href: new URL("../../docs/requests/realtime/websocket/Web Socket Echo Postman.creq", import.meta.url)
      .href,
    fileName: "Web Socket Echo Postman.creq",
  },
  {
    title: "GraphQL — Countries / South America",
    href: new URL(
      "../../docs/requests/graphql/counties_graphql_api__geografia_global_.creq",
      import.meta.url,
    ).href,
    fileName: "counties_graphql_api__geografia_global_.creq",
  },
  {
    title: "GraphQL — Rick and Morty / characters",
    href: new URL(
      "../../docs/requests/graphql/new_request_rick_and_moty_api__desenhos_animados__.creq",
      import.meta.url,
    ).href,
    fileName: "new_request_rick_and_moty_api__desenhos_animados__.creq",
  },
  {
    title: "GraphQL — Pokémon / first ten Pokémon",
    href: new URL(
      "../../docs/requests/graphql/poke_api_grapql__pokemon_.creq",
      import.meta.url,
    ).href,
    fileName: "poke_api_grapql__pokemon_.creq",
  },
  {
    title: "WebSocket — Postman Echo (WSS)",
    href: new URL("../../docs/requests/realtime/websocket/postman_echo__wss_.creq", import.meta.url)
      .href,
    fileName: "postman_echo__wss_.creq",
  },
  {
    title: "GraphQL — SpaceX / Launch schema",
    href: new URL(
      "../../docs/requests/graphql/space_x_land__dados_especiais_.creq",
      import.meta.url,
    ).href,
    fileName: "space_x_land__dados_especiais_.creq",
  },
  {
    title: "GraphQL — SWAPI / Star Wars films",
    href: new URL(
      "../../docs/requests/graphql/swapi_graphql__star_wars_.creq",
      import.meta.url,
    ).href,
    fileName: "swapi_graphql__star_wars_.creq",
  },
  {
    title: "MQTT — Mosquitto public broker",
    href: new URL("../../docs/requests/realtime/mqtt/test_mosquito_org.creq", import.meta.url).href,
    fileName: "test_mosquito_org.creq",
  },
  {
    title: "EventStream (SSE) — story events",
    href: new URL(
      "../../docs/requests/realtime/eventstream/serverside_events_tester.creq",
      import.meta.url,
    ).href,
    fileName: "serverside_events_tester.creq",
  },
  {
    title: "Authentication testing guide",
    href: new URL("../../docs/markdown/testing/authentication-testing.md", import.meta.url)
      .href,
    fileName: "authentication-testing.md",
  },
  {
    title: "Cookie Manager testing guide",
    href: new URL("../../docs/markdown/testing/cookie-manager-tests.md", import.meta.url)
      .href,
    fileName: "cookie-manager-tests.md",
  },
  {
    title: "Response file testing guide",
    href: new URL("../../docs/markdown/testing/response-file-tests.md", import.meta.url).href,
    fileName: "response-file-tests.md",
  },
  {
    title: "Source tree guide",
    href: new URL("../../docs/markdown/project/source-tree.md", import.meta.url).href,
    fileName: "source-tree.md",
  },
  {
    title: "Automated tests — index",
    href: new URL("../../docs/markdown/testing/index.md", import.meta.url).href,
    fileName: "index.md",
  },
  {
    title: "Automated tests — About and automation",
    href: new URL("../../docs/markdown/testing/about-and-automation.md", import.meta.url).href,
    fileName: "about-and-automation.md",
  },
  {
    title: "Automated tests — application",
    href: new URL("../../docs/markdown/testing/application.md", import.meta.url).href,
    fileName: "application.md",
  },
  {
    title: "Automated tests — documentation",
    href: new URL("../../docs/markdown/testing/documentation.md", import.meta.url).href,
    fileName: "documentation.md",
  },
  {
    title: "Automated tests — regression",
    href: new URL("../../docs/markdown/testing/regression.md", import.meta.url).href,
    fileName: "regression.md",
  },
  {
    title: "Automated tests — settings",
    href: new URL("../../docs/markdown/testing/settings.md", import.meta.url).href,
    fileName: "settings.md",
  },
  {
    title: "Automated tests — requests",
    href: new URL("../../docs/markdown/testing/requests.md", import.meta.url).href,
    fileName: "requests.md",
  },
  {
    title: "Automated tests — project",
    href: new URL("../../docs/markdown/testing/project.md", import.meta.url).href,
    fileName: "project.md",
  },
  {
    title: "Automated tests — flows",
    href: new URL("../../docs/markdown/testing/flows.md", import.meta.url).href,
    fileName: "flows.md",
  },
  {
    title: "Automated tests — Git",
    href: new URL("../../docs/markdown/testing/git.md", import.meta.url).href,
    fileName: "git.md",
  },
  {
    title: "Automated tests — visual and window",
    href: new URL("../../docs/markdown/testing/visual-and-window.md", import.meta.url).href,
    fileName: "visual-and-window.md",
  },
];

export function downloadFormat(download: DocumentationDownload) {
  return download.fileName.split(".").pop()?.toLowerCase() || "other";
}

function downloadTheme(download: DocumentationDownload) {
  const name = download.fileName.toLowerCase();
  if (download.title?.startsWith("Automated tests —")) return "Automated tests";
  if (name.includes("authentication")) return "Authentication";
  if (name.includes("response-file")) return "Response files";
  if (name === "source-tree.md") return "Project structure";
  if (name.includes("space-books")) return "GraphQL / users and posts";
  if (name.includes("swapi")) return "GraphQL / Star Wars";
  if (name.includes("socketio")) return "Socket.IO / realtime";
  if (
    name.includes("websocket") ||
    name.includes("web socket") ||
    name.includes("wss") ||
    name.includes("mqtt") ||
    name.includes("eventstream") ||
    name.includes("grpc") ||
    name.includes("graphql") ||
    name.includes("space_x") ||
    name.includes("rick_and") ||
    name.includes("mosquito") ||
    name.includes("serverside_events")
  ) {
    return "Realtime and RPC";
  }
  if (name.includes("script")) return "Scripts and automation";
  if (name.includes("http") || name.includes("method")) return "HTTP";
  if (name.includes("cookie")) return "Cookies";
  return "Public APIs and examples";
}

export function groupDocumentationDownloads() {
  const byFormat = new Map<
    string,
    Map<string, DocumentationDownload[]>
  >();
  for (const download of documentationDownloads) {
    const format = downloadFormat(download);
    const theme = downloadTheme(download);
    const themes = byFormat.get(format) || new Map<string, DocumentationDownload[]>();
    const items = themes.get(theme) || [];
    items.push(download);
    themes.set(theme, items);
    byFormat.set(format, themes);
  }

  const formatOrder = ["cwsk", "cflow", "creq", "cenv", "md"];
  return [...byFormat.entries()]
    .sort(
      ([formatA], [formatB]) =>
        (formatOrder.indexOf(formatA) === -1
          ? 99
          : formatOrder.indexOf(formatA)) -
        (formatOrder.indexOf(formatB) === -1
          ? 99
          : formatOrder.indexOf(formatB)),
    )
    .map(([format, themes]) => ({
      format,
      themes: [...themes.entries()],
    }));
}
