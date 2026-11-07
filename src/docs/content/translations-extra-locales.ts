import type { Locale } from "../../i18n";
import type { DocumentationPage, DocumentationSection } from "./types";

type LocalizedDocPage = Pick<
  DocumentationPage,
  "title" | "category" | "summary" | "keywords" | "sections"
>;
const s = (
  title: string,
  paragraphs: string[] = [],
  bullets: string[] = [],
  steps: string[] = [],
  callout?: DocumentationSection["callout"],
): DocumentationSection => ({ title, paragraphs, bullets, steps, callout });
const p = (
  title: string,
  category: string,
  summary: string,
  keywords: string[],
  sections: DocumentationSection[],
): LocalizedDocPage => ({ title, category, summary, keywords, sections });

export const localizedAdditionalPages: Partial<
  Record<Locale, Record<string, LocalizedDocPage>>
> = {
  es: {
    responses: p(
      "Respuestas, vistas previas y archivos",
      "Llamadas HTTP",
      "Consulta estado, tiempo, headers y body; previsualiza imágenes/PDF y descarga archivos conservando sus bytes.",
      [
        "respuesta",
        "estado",
        "preview",
        "imagen",
        "PDF",
        "binario",
        "descarga",
      ],
      [
        s(
          "Estado y metadatos",
          [
            "Response muestra el estado HTTP y el tiempo transcurrido. Revisa Content-Type y Content-Disposition para conocer el MIME y el nombre sugerido.",
          ],
          [
            "JSON se formatea en Body y se puede copiar.",
            "La búsqueda funciona en Body y en la vista previa HTML.",
          ],
        ),
        s(
          "Texto y contenido binario",
          [
            "El backend clasifica el contenido por MIME y validez UTF-8. Los bytes binarios viajan en Base64 sin convertirse en texto con pérdida.",
          ],
          [
            "Texto, JSON y HTML siguen siendo legibles.",
            "Las imágenes se previsualizan en línea; los PDF usan el visor WebView si está disponible.",
            "Otros binarios muestran MIME y tamaño con una acción de descarga.",
            "Se prefiere el nombre de Content-Disposition; si falta, la extensión se deduce del MIME.",
          ],
          [],
          {
            kind: "warning",
            title: "Vista previa PDF",
            content:
              "La vista PDF depende del WebView del sistema. La descarga sigue disponible si no hay visor.",
          },
        ),
        s("Archivos en Flows", [
          "Cada paso muestra estado, duración, MIME, tamaño, vista previa compatible y su propio botón de descarga.",
        ]),
      ],
    ),
    auth: p(
      "Autenticación",
      "Llamadas HTTP",
      "Configura credenciales por solicitud sin repetir headers de autenticación.",
      ["auth", "bearer", "basic", "api key", "oauth", "digest", "jwt", "token"],
      [
        s(
          "Elegir un esquema",
          [
            "Abre Auth en Request Panel y selecciona un esquema. Las credenciales pertenecen a la solicitud y admiten {{variables de entorno}}.",
          ],
          [
            "Bearer, JWT Bearer y OAuth 2.0 envían Authorization: Bearer.",
            "Basic Auth codifica usuario y contraseña en Authorization: Basic.",
            "API Key puede agregarse a un header o a la query.",
            "Digest Auth responde al reto WWW-Authenticate: Digest y reintenta la solicitud.",
            "OAuth 1.0, Hawk, AWS Signature, NTLM y EdgeGrid exponen campos; valídalos en el sandbox del proveedor.",
          ],
        ),
        s("Precedencia y visibilidad", [
          "Auth genera Authorization o la API key antes del envío. Las filas creadas por Auth quedan bloqueadas en Headers para mantener la configuración coherente.",
        ]),
        s("Seguridad de credenciales", [], [], [], {
          kind: "warning",
          title: "Trata las credenciales como secretos",
          content:
            "Pueden quedar en solicitudes guardadas o en el historial. No compartas archivos con secretos reales.",
        }),
      ],
    ),
    "headers-cookies": p(
      "Headers automáticos y cookies",
      "Llamadas HTTP",
      "Inspecciona los valores predeterminados y administra el cookie jar local.",
      ["headers", "Host", "User-Agent", "Accept", "cookies", "Set-Cookie"],
      [
        s(
          "Headers generados",
          [
            "En Headers, pulsa Show generated headers para revelar valores ocultos. Los valores editables se guardan con la solicitud.",
          ],
          [
            "Host se calcula desde la URL y admite override; el valor generado sigue la URL hasta que lo edites.",
            "User-Agent, Accept y Accept-Encoding se pueden habilitar, editar o deshabilitar.",
            "Content-Type y Content-Length aparecen cuando hay body.",
            "Connection, Content-Length y Transfer-Encoding los administra el transporte y no se envían como overrides.",
            "El cliente negocia gzip, deflate y Brotli.",
          ],
          [],
          {
            kind: "note",
            title: "Control del transporte",
            content:
              "Host, Connection y Content-Length se muestran para inspección, pero el transporte prevalece al crear una solicitud válida.",
          },
        ),
        s(
          "Capturar y enviar cookies",
          [
            "Cookie Manager guarda cada Set-Cookie y adjunta cookies compatibles a llamadas posteriores según origen, dominio, ruta y seguridad.",
          ],
          [],
          [
            "Envía una solicitud que devuelva Set-Cookie.",
            "Abre Cookie Manager desde el icono de cookie o el menú Requests.",
            "Revisa dominio y atributos.",
            "Envía una solicitud coincidente y comprueba el header Cookie en el servidor.",
          ],
        ),
        s(
          "Atributos de cookies",
          [],
          [
            "Domain, Path, Expires y Max-Age definen alcance y duración.",
            "Secure solo se envía por HTTPS; HttpOnly y SameSite se conservan para inspección.",
            "Max-Age=0 y las cookies caducadas se eliminan.",
            "El cookie jar local no se exporta en archivos workspace, request ni environment.",
          ],
        ),
      ],
    ),
    environments: p(
      "Entornos y variables",
      "Datos y organización",
      "Mantén URLs base y valores por entorno sin duplicar solicitudes.",
      ["environment", "variables", "baseUrl", "placeholder"],
      [
        s("Menú y selección de entorno", [
          "Usa el menú del encabezado o los atajos para crear, añadir variables, navegar, importar, exportar y eliminar. macOS y Windows también ofrecen menús nativos. Escape o un clic fuera cierra el menú.",
          "Sin entorno conserva una selección vacía; Siguiente selecciona el primero y Anterior no hace nada. La navegación no es circular. Los nombres son únicos ignorando mayúsculas y espacios exteriores.",
          "Añadir variable preselecciona el entorno activo y bloquea las claves duplicadas en el destino con error rojo, sin sobrescribir valores. Las claves distinguen mayúsculas. Importar un nombre existente pide otro; cancelar no importa nada.",
        ]),
        s(
          "Crear un entorno",
          [],
          [],
          [
            "Abre Environments en el header o la barra lateral.",
            "Crea un entorno, por ejemplo Development, Staging o Production.",
            "Añade variables con clave, valor y estado activo.",
            "Selecciona el entorno activo en el header o el footer.",
          ],
        ),
        s(
          "Usar variables",
          [
            "Escribe {{key}} en URL, query, headers, auth, body y scripts. Las variables activas del entorno seleccionado se resuelven antes del envío.",
          ],
          [],
          [],
          {
            kind: "warning",
            title: "Valores al exportar",
            content:
              "Al guardar una request, elige conservar los placeholders o sustituirlos por valores actuales.",
          },
        ),
        s("Scripts y archivos .cenv", [
          "Los scripts pre-request y test pueden leer o actualizar variables. Los archivos .cenv importan o exportan un entorno; el autosave se pregunta para cada archivo de origen.",
        ]),
      ],
    ),
    workspaces: p(
      "Workspaces y colección",
      "Datos y organización",
      "Organiza solicitudes, carpetas, entornos y flows por proyecto.",
      ["workspace", "collection", "folder", ".cwsk", "autosave"],
      [
        s("Menú y selección de workspace", [
          "El menú del encabezado permite crear, importar, navegar, exportar y eliminar. En desktop también puedes clonar desde Git; macOS y Windows ofrecen un menú nativo.",
          "Los nombres deben ser únicos, sin distinguir mayúsculas ni espacios exteriores. Git valida el directorio padre, el nombre de carpeta según el sistema y los destinos no vacíos.",
          "No Workspace conserva una selección vacía. Siguiente elige el primer proyecto desde ese estado; la navegación no vuelve al inicio. Eliminar el activo selecciona No Workspace; eliminar otro conserva la selección. No se puede eliminar el último workspace.",
        ]),
        s(
          "Estructura",
          [
            "Un workspace agrupa solicitudes guardadas, carpetas, entornos asociados y flows. Usa el panel Collection para crear, abrir, mover y organizar elementos.",
          ],
          [
            "Los menús contextuales ofrecen acciones de carpeta y solicitud.",
            "Arrastra elementos para reordenarlos o moverlos entre carpetas.",
            "Guardar una pestaña en Collection permite reutilizarla en flows.",
            "Las ediciones de una solicitud guardada se sincronizan con su elemento de colección.",
          ],
        ),
        s(
          "Importar y exportar .cwsk",
          [
            "Importar crea una copia del workspace en Carteiro. Elige si los cambios se guardan automáticamente en el archivo original o solo en memoria.",
          ],
          [
            "Con autosave, editar solicitudes, carpetas, entornos o flows guarda el .cwsk completo.",
            "Una breve pausa agrupa cambios rápidos.",
            "Exportar crea una instantánea independiente.",
            "El cookie jar nunca se incluye en exports de workspace.",
          ],
          [],
          {
            kind: "warning",
            title: "Actualización directa",
            content:
              "Activa autosave solo si quieres modificar el archivo original. Conserva una copia de seguridad de archivos importantes.",
          },
        ),
        s("Persistencia local", [
          "Los workspaces de la aplicación se guardan localmente. Un .cwsk importado no queda vinculado al disco si no aceptas autosave.",
        ]),
      ],
    ),
    flows: p(
      "Flows y automatización",
      "Automatización",
      "Encadena requests de la colección, añade pausas y repeticiones e inspecciona cada resultado.",
      ["flow", "steps", "repeat", "delay", "tests", ".cflw"],
      [
        s(
          "Crear y ejecutar",
          [],
          [],
          [
            "Abre Flows y crea uno en el workspace activo.",
            "Añade pasos y asocia cada uno con una request guardada.",
            "Configura pausa por paso, pausa global o repeticiones.",
            "Pulsa Run flow; usa Hold/Resume o Stop durante la ejecución.",
            "Inspecciona estado, duración, pruebas y archivos por paso.",
          ],
        ),
        s("Scripts por paso", [
          "Cada paso puede tener pre-request y test scripts. El primero corre antes del envío; las pruebas reciben la respuesta de ese paso.",
        ]),
        s(
          "Respuestas y archivos",
          [
            "Los resultados conservan payloads binarios. Imágenes y PDF pueden verse en línea si el sistema lo permite; cada paso tiene su propio botón de descarga.",
          ],
          [],
          [],
          {
            kind: "note",
            title: "Cookies compartidas",
            content:
              "El cookie jar es común a la aplicación. Un paso puede capturar Set-Cookie para un paso posterior compatible.",
          },
        ),
        s(
          "Archivos y resultados",
          [],
          [
            "Importa y exporta flows como .cflw.",
            "Las exportaciones pueden conservar variables o reemplazarlas por valores actuales.",
            "Guarda resultados de ejecución aparte en JSON.",
            "Un flow importado solo actualiza el archivo si se habilitó autosave.",
          ],
        ),
      ],
    ),
    history: p(
      "Historial de solicitudes",
      "Automatización",
      "Reabre llamadas anteriores y elimina entradas que ya no necesitas.",
      ["history", "reopen", "status", "duration"],
      [
        s("Datos registrados", [
          "Después de cada envío, el historial guarda método, URL, título, hora, estado y duración si están disponibles, además de los datos necesarios para reabrir la llamada.",
        ]),
        s(
          "Reabrir y administrar",
          [],
          [
            "Selecciona una entrada del panel History para reabrirla.",
            "Elimina entradas individuales con su acción correspondiente.",
            "Vacía todo el historial desde el menú History.",
            "Las entradas recientes también pueden aparecer en el menú nativo.",
          ],
          [],
          {
            kind: "warning",
            title: "Datos sensibles",
            content:
              "El historial es local y puede incluir URLs, headers y valores. Evita secretos reales en perfiles o registros compartidos.",
          },
        ),
      ],
    ),
    files: p(
      "Archivos, autosave y descargas",
      "Datos y organización",
      "Conoce los formatos, las decisiones de autosave y las descargas de respuesta.",
      [".creq", ".cwsk", ".cenv", ".cflw", "autosave", "download"],
      [
        s(
          "Formatos",
          [],
          [
            ".creq: una o varias solicitudes HTTP.",
            ".cwsk: workspace, carpetas, solicitudes, entornos y flows.",
            ".cenv: un entorno y sus variables.",
            ".cflw: un flow y sus pasos.",
          ],
        ),
        s(
          "Autosave de archivos",
          [
            "Al abrir un archivo compatible, puedes activar autosave en el origen o mantener los cambios solo en memoria.",
          ],
          [
            "El footer lista los archivos abiertos y su estado de guardado.",
            "Muestra la hora del último guardado correcto.",
            "Editar una request, environment o flow de un workspace con autosave guarda el .cwsk completo.",
            "Exportar con el diálogo Save crea un archivo nuevo y no sustituye otro archivo abierto.",
          ],
        ),
        s(
          "Descargar respuestas",
          [
            "Los bytes binarios se conservan. En escritorio se abre un diálogo de guardado; en el navegador se usa la descarga del browser.",
          ],
          [
            "Se prefiere el filename de Content-Disposition.",
            "Si falta, la extensión se deduce de Content-Type.",
            "También se pueden descargar respuestas de texto.",
            "Los resultados de Flow ofrecen una descarga por paso.",
          ],
        ),
        s(
          "Importar y documentar APIs con OpenAPI",
          [
            "Usa Archivo > Importar contrato OpenAPI para importar JSON o YAML OpenAPI 3.0 o 3.1. Las operaciones se organizan por tags en un nuevo workspace.",
            "La pestaña Documentación del panel de request muestra la descripción, parámetros, cuerpo y respuestas de la operación. Allí, Validar contrato comprueba los parámetros obligatorios y los schemas. Las requests sin contrato también tienen esta pestaña, con un resumen de su configuración sin valores de parámetros ni autenticación. Al importar de nuevo un contrato con el mismo título, puedes actualizar las operaciones coincidentes y conservar valores y scripts locales.",
          ],
          [
            "Los parámetros de ruta aparecen en Params y se sustituyen en la URL antes del envío.",
            "Usa Archivo > Exportar documentación OpenAPI para guardar el contrato del workspace activo. La extensión del nombre determina el formato: .json para JSON, .yaml o .yml para YAML. En escritorio, incluido macOS, se usan los selectores nativos; cancelar no modifica el workspace ni escribe archivos.",
            "Si los ejemplos parecen contener credenciales, Carteiro pide confirmación; si no se autorizan, elimina los valores sensibles detectados.",
          ],
        ),
      ],
    ),
    "code-snippets": p(
      "Fragmentos de código",
      "Herramientas",
      "Genera ejemplos de integración desde la solicitud activa.",
      ["code", "snippet", "cURL", "Fetch", "Axios", "Python"],
      [
        s(
          "Generar un ejemplo",
          [],
          [],
          [
            "Abre una solicitud.",
            "Abre el panel Code a la derecha.",
            "Elige cURL, JavaScript Fetch, JavaScript Axios o Python Requests.",
            "Copia el ejemplo en tu cliente o documentación.",
          ],
        ),
        s(
          "Placeholders y valores",
          [
            "Replace Variables with its values choisit entre conserver {{placeholders}} et utiliser les valeurs de l’environnement actif.",
          ],
          [],
          [],
          {
            kind: "warning",
            title: "Vérifiez les secrets",
            content:
              "Les extraits peuvent contenir tokens, API keys ou données d’environnement. Vérifiez-les avant partage ou commit.",
          },
        ),
        s(
          "Limites",
          [],
          [
            "Les exemples incluent URL, méthode, headers, auth et body pris en charge.",
            "Le cookie jar local n’est pas exporté comme identifiants navigateur.",
            "Vérifiez la sérialisation du body et les options du client avant production.",
          ],
        ),
      ],
    ),
    preferences: p(
      "Interfaz y preferencias",
      "Referencia",
      "Personaliza apariencia, idioma y menús sin cambiar las solicitudes abiertas.",
      ["theme", "dark", "light", "language", "fullscreen"],
      [
        s(
          "Temas e idioma",
          [
            "Usa View en el header o los controles del footer para elegir un tema y cambiar el idioma. Las preferencias se guardan localmente.",
          ],
          [
            "Temas claros: Light Mode default, Light Monochrome, Light Pastel, Catppuccin Latte y VS Code Light.",
            "Temas oscuros: Dark Mode default, Dark Monochrome, Dark Pastel, Catppuccin Frappe, Catppuccin Macchiato, Catppuccin Mocha, Nord y VS Code Dark.",
            "System sigue la preferencia de apariencia del sistema operativo.",
          ],
        ),
        s(
          "Menús y comandos",
          [],
          [
            "El menú Carteiro incluye About y Documentation.",
            "Los menús agrupan comandos de requests, workspaces, environments, flows e history.",
            "En escritorio, los comandos compatibles muestran atajos Cmd/Ctrl.",
            "El menú nativo Window incluye Documentation, minimizar y cerrar ventana.",
          ],
        ),
        s("Paneles", [
          "Pliega la barra lateral para ganar espacio. Code genera snippets para la request activa. El footer muestra estado, workspace, ambiente y métricas disponibles.",
        ]),
        s("Consola (terminal)", [
          "Abre Ver > Terminal o usa el icono de terminal en la barra de estado. El panel acoplado inicia varias sesiones interactivas del shell del sistema operativo, permite alternar entre ellas y cerrarlas; cerrar una sesión termina su proceso. Los comandos se ejecutan con los permisos de la cuenta actual. La función está disponible en la aplicación de escritorio y las sesiones en memoria no se restauran al reiniciar la aplicación.",
        ]),
      ],
    ),
    security: p(
      "Privacidad y seguridad",
      "Referencia",
      "Conoce dónde se guardan las credenciales y cómo reducir su exposición.",
      ["privacy", "security", "credentials", "token", "cookie", "TLS"],
      [
        s(
          "Almacenamiento local",
          [],
          [
            "Las pestañas, workspaces, ambientes, historial y cookie jar se guardan localmente.",
            "Las cookies no se exportan automáticamente a .cwsk.",
            "Los archivos con autosave se escriben en su ruta de origen.",
            "La vista web usa el almacenamiento del navegador; escritorio usa el perfil de su WebView.",
          ],
        ),
        s(
          "Prácticas recomendadas",
          [],
          [],
          [
            "Usa entornos separados para desarrollo, staging y producción.",
            "Prefiere credenciales de corta duración y alcance mínimo.",
            "Revisa .creq y .cwsk antes de compartirlos.",
            "Usa HTTPS y sandboxes controlados para ejemplos.",
            "Al terminar, limpia cookies, historial y tokens de prueba.",
          ],
        ),
        s("Límites del cliente", [
          "Carteiro es un cliente de API, no una bóveda de secretos ni un navegador aislado. La seguridad también depende del perfil local, los archivos exportados y los endpoints usados.",
        ]),
      ],
    ),
    troubleshooting: p(
      "Solución de problemas",
      "Referencia",
      "Diagnostica problemas de transporte, variables, archivos, cookies y vistas previas.",
      [
        "error",
        "TLS",
        "timeout",
        "variable",
        "cookie",
        "PDF",
        "preview",
        "autosave",
      ],
      [
        s(
          "La solicitud falla antes de recibir estado",
          [],
          [
            "Comprueba esquema, host y URL final después de resolver variables.",
            "Confirma acceso de red y certificado TLS válido.",
            "Revisa Host, Accept-Encoding o Content-Length manuales; se filtran conflictos gestionados por el transporte.",
            "Inspecciona el error y el método/URL usados.",
          ],
        ),
        s(
          "No se resolvió una variable",
          [],
          [
            "Confirma el entorno activo.",
            "Revisa la clave exacta, su estado enabled y la sintaxis {{variable}}.",
            "Las variables de headers, URL, body y auth se resuelven antes del envío.",
            "Revisa scripts pre-request que modifiquen valores.",
          ],
        ),
        s(
          "Faltan cookies o vistas previas",
          [],
          [],
          [
            "Confirma que la respuesta contiene Set-Cookie o el Content-Type esperado.",
            "Revisa dominio, path, caducidad, Secure y enabled.",
            "Secure requiere HTTPS; las cookies caducadas se eliminan.",
            "La vista PDF depende del WebView; usa Download si hace falta.",
            "En binarios, revisa MIME y tamaño.",
          ],
        ),
        s(
          "Autosave no actualiza un archivo",
          [],
          [
            "Comprueba en el footer si indica Auto-save o Memory only.",
            "Espera que termine Pending/Writing y revisa la hora del último guardado.",
            "Confirma permiso de escritura y que el archivo no sea de solo lectura.",
            "Un workspace con autosave se reescribe al cambiar cualquier request, entorno o flow suyo.",
          ],
        ),
      ],
    ),
    "scripts-overview": p(
      "Scripts de solicitudes",
      "Llamadas HTTP",
      "Comprende la pestaña Script, los momentos de ejecución y la diferencia con Tests.",
      ["scripts", "pre-request", "post-response", "tests"],
      [
        s("Una pestaña, dos momentos", [
          "La pestaña Script de Request Panel reúne dos scripts independientes. Elige Pre-request o Post-response; cada uno conserva su propio código.",
        ], [
          "Pre-request se ejecuta antes de preparar y enviar la solicitud.",
          "Post-response se ejecuta al recibir cualquier respuesta HTTP, incluidos estados 404 y 500.",
          "Tests permanece en una pestaña separada para comprobaciones nombradas con test() y expect().",
        ]),
        s("Guardar scripts", [
          "Los tres códigos se guardan con la solicitud en archivos .creq, pestañas e items de colección. Los resultados no se guardan.",
        ]),
      ],
    ),
    "pre-request-scripts": p(
      "Scripts pre-request",
      "Llamadas HTTP",
      "Prepara la solicitud y actualiza variables del entorno antes del envío mediante ct.env.",
      ["pre-request", "ct.env", "variables"],
      [
        s("Ejecutar antes del envío", [
          "Abre Request Panel > Script y selecciona Pre-request. El script corre antes de resolver variables en URL, parámetros, headers, autenticación y body.",
          "ct.env ofrece get(clave) y set(clave, valor) para el entorno activo. Los valores actualizados pueden usarse en esta solicitud y en las siguientes.",
        ]),
        s("Errores y alcance", [], [
          "Si el script lanza una excepción, la solicitud no se envía y se muestra el error.",
          "Es síncrono y no recibe response, porque todavía no existe.",
        ]),
      ],
    ),
    "post-response-and-tests": p(
      "Post-response, Tests y logs",
      "Llamadas HTTP",
      "Valida respuestas con scripts y consulta sus logs en Dev Tools > Console.",
      ["post-response", "tests", "response.json", "assert", "expect", "console"],
      [
        s("Script Post-response", [
          "En Request Panel > Script, selecciona Post-response. Incluye response, ct.env, assert(), expect() y console; response.json() analiza el body JSON.",
        ], [
          "Se ejecuta tras recibir una respuesta HTTP, aunque su estado no sea 2xx.",
          "Run script lo vuelve a ejecutar con la respuesta actual.",
          "Assertions, duración, errores y logs aparecen en Script Output del Response Panel.",
        ]),
        s("Tests y consola", [
          "La pestaña Tests usa test(nombre, callback) y expect(valor) para mostrar cada comprobación por separado. Una prueba fallida no detiene las demás.",
        ], [], [
          "Abre Dev Tools desde la barra de estado y selecciona Console.",
          "Filtra por el texto del mensaje o el nombre de la solicitud, o limpia el historial de la sesión.",
        ]),
      ],
    ),
  },
  fr: {
    responses: p(
      "Réponses, aperçus et fichiers",
      "Appels HTTP",
      "Consultez statut, durée, headers et body ; prévisualisez images/PDF et téléchargez les fichiers sans altérer leurs octets.",
      [
        "réponse",
        "statut",
        "aperçu",
        "image",
        "PDF",
        "binaire",
        "téléchargement",
      ],
      [
        s(
          "Statut et métadonnées",
          [
            "Response affiche le statut HTTP et la durée. Content-Type et Content-Disposition indiquent le MIME et le nom suggéré.",
          ],
          [
            "JSON est formaté dans Body et peut être copié.",
            "La recherche fonctionne dans Body et l’aperçu HTML.",
          ],
        ),
        s(
          "Texte et binaire",
          [
            "Le backend classe le contenu selon le MIME et UTF-8. Les octets binaires transitent en Base64 sans conversion destructive.",
          ],
          [
            "Texte, JSON et HTML restent lisibles.",
            "Les images sont prévisualisées ; les PDF utilisent le WebView si disponible.",
            "Les autres binaires affichent MIME, taille et action de téléchargement.",
            "Le nom Content-Disposition est prioritaire, sinon l’extension vient du MIME.",
          ],
          [],
          {
            kind: "warning",
            title: "Aperçu PDF",
            content:
              "La prévisualisation PDF dépend du WebView. Le téléchargement reste disponible si le viewer manque.",
          },
        ),
        s("Fichiers dans les Flows", [
          "Chaque étape affiche statut, durée, MIME, taille, aperçu compatible et son propre bouton de téléchargement.",
        ]),
      ],
    ),
    auth: p(
      "Authentification",
      "Appels HTTP",
      "Configurez les identifiants par requête au lieu de répéter les headers d’authentification.",
      ["auth", "bearer", "basic", "api key", "oauth", "digest", "jwt", "token"],
      [
        s(
          "Choisir un schéma",
          [
            "Ouvrez Auth dans Request Panel et choisissez un schéma. Les identifiants appartiennent à la requête et acceptent {{variables d’environnement}}.",
          ],
          [
            "Bearer, JWT Bearer et OAuth 2.0 envoient Authorization: Bearer.",
            "Basic Auth encode utilisateur et mot de passe dans Authorization: Basic.",
            "API Key peut être ajoutée dans un header ou une query.",
            "Digest Auth répond au défi WWW-Authenticate: Digest puis relance la requête.",
            "OAuth 1.0, Hawk, AWS Signature, NTLM et EdgeGrid proposent des champs ; validez-les dans le sandbox fournisseur.",
          ],
        ),
        s("Priorité et visibilité", [
          "Auth génère Authorization ou API Key avant l’envoi. Les lignes générées sont verrouillées dans Headers pour garder le formulaire cohérent avec la requête.",
        ]),
        s("Sécurité des identifiants", [], [], [], {
          kind: "warning",
          title: "Traitez les identifiants comme secrets",
          content:
            "Ils peuvent apparaître dans les requêtes enregistrées ou l’historique. Ne partagez pas de fichiers contenant de vrais secrets.",
        }),
      ],
    ),
    "headers-cookies": p(
      "Headers générés et cookies",
      "Appels HTTP",
      "Inspectez les valeurs par défaut et gérez le cookie jar local.",
      ["headers", "Host", "User-Agent", "Accept", "cookies", "Set-Cookie"],
      [
        s(
          "Headers générés",
          [
            "Dans Headers, choisissez Show generated headers pour révéler les valeurs masquées. Les valeurs modifiables sont enregistrées avec la requête.",
          ],
          [
            "Host vient de l’URL et peut être remplacé ; la valeur générée suit l’URL tant qu’elle n’est pas modifiée.",
            "User-Agent, Accept et Accept-Encoding peuvent être activés, modifiés ou désactivés.",
            "Content-Type et Content-Length apparaissent si un body existe.",
            "Connection, Content-Length et Transfer-Encoding sont gérés par le transport, pas envoyés comme overrides.",
            "Le client négocie gzip, deflate et Brotli.",
          ],
          [],
          {
            kind: "note",
            title: "Contrôle du transport",
            content:
              "Host, Connection et Content-Length sont visibles, mais le transport prévaut pour construire une requête valide.",
          },
        ),
        s(
          "Capturer et envoyer les cookies",
          [
            "Cookie Manager stocke chaque Set-Cookie et joint les cookies compatibles aux appels suivants selon origine, domaine, chemin et sécurité.",
          ],
          [],
          [
            "Envoyez une requête qui retourne Set-Cookie.",
            "Ouvrez Cookie Manager depuis l’icône cookie ou le menu Requests.",
            "Vérifiez le domaine et les attributs.",
            "Envoyez une requête compatible et vérifiez son header Cookie côté serveur.",
          ],
        ),
        s(
          "Attributs des cookies",
          [],
          [
            "Domain, Path, Expires et Max-Age définissent portée et durée.",
            "Secure n’est envoyé qu’en HTTPS ; HttpOnly et SameSite restent consultables.",
            "Max-Age=0 et les cookies expirés sont supprimés.",
            "Le cookie jar local n’est inclus dans aucun export workspace, request ou environment.",
          ],
        ),
      ],
    ),
    environments: p(
      "Environnements et variables",
      "Données et organisation",
      "Gardez URLs de base et valeurs par environnement sans dupliquer les requêtes.",
      ["environment", "variables", "baseUrl", "placeholder"],
      [
        s("Menu et sélection de l’environnement", [
          "Le menu de l’en-tête et les raccourcis permettent de créer, ajouter des variables, parcourir, importer, exporter et supprimer. macOS et Windows proposent aussi des menus natifs. Échap ou un clic extérieur ferme le menu.",
          "Sans environnement mémorise une sélection vide ; Suivant choisit le premier et Précédent ne fait rien. La navigation ne boucle pas. Les noms sont uniques sans distinction de casse ni d’espaces extérieurs.",
          "Ajouter une variable présélectionne l’environnement actif et bloque une clé existante dans la cible avec une erreur rouge, sans écraser sa valeur. Les clés sont sensibles à la casse. Un import en conflit demande un autre nom ; annuler n’importe rien.",
        ]),
        s(
          "Créer un environnement",
          [],
          [],
          [
            "Ouvrez Environments dans l’en-tête ou la barre latérale.",
            "Créez un environnement : Development, Staging ou Production.",
            "Ajoutez des variables avec clé, valeur et état activé.",
            "Sélectionnez l’environnement actif dans l’en-tête ou le pied de page.",
          ],
        ),
        s(
          "Utiliser les variables",
          [
            "Écrivez {{key}} dans URL, query, headers, auth, body et scripts. Les variables activées de l’environnement actif sont résolues avant l’envoi.",
          ],
          [],
          [],
          {
            kind: "warning",
            title: "Valeurs exportées",
            content:
              "Lors de l’enregistrement, choisissez de conserver les placeholders ou de les remplacer par les valeurs actuelles.",
          },
        ),
        s("Scripts et fichiers .cenv", [
          "Les scripts pre-request et test peuvent lire ou modifier les variables. Les fichiers .cenv gèrent un environnement ; l’autosave est demandé à chaque import.",
        ]),
      ],
    ),
    workspaces: p(
      "Workspaces et collection",
      "Données et organisation",
      "Organisez requêtes, dossiers, environnements et flows par projet.",
      ["workspace", "collection", "folder", ".cwsk", "autosave"],
      [
        s("Menu et sélection du workspace", [
          "Le menu de l’en-tête permet de créer, importer, parcourir, exporter et supprimer. Sur desktop, il permet aussi de cloner depuis Git ; macOS et Windows proposent un menu natif.",
          "Les noms doivent être uniques, sans distinction de casse ni d’espaces aux extrémités. Le clonage valide le dossier parent, le nom selon le système et les destinations non vides.",
          "No Workspace mémorise une sélection vide. Suivant choisit alors le premier projet ; la navigation ne boucle pas. Supprimer le workspace actif sélectionne No Workspace ; supprimer un autre conserve la sélection. Le dernier workspace ne peut pas être supprimé.",
        ]),
        s(
          "Structure",
          [
            "Un workspace regroupe requêtes enregistrées, dossiers, environnements associés et flows. Le panneau Collection sert à créer, ouvrir, déplacer et organiser.",
          ],
          [
            "Les menus contextuels proposent les actions de dossier et requête.",
            "Glissez les éléments pour les réordonner ou les déplacer.",
            "Enregistrer dans la collection permet de réutiliser une requête dans les flows.",
            "Les modifications d’une requête enregistrée se synchronisent avec son élément.",
          ],
        ),
        s(
          "Importer et exporter .cwsk",
          [
            "L’import crée une copie dans Carteiro. Choisissez d’enregistrer automatiquement dans le fichier source ou de garder les changements en mémoire.",
          ],
          [
            "Avec autosave, modifier requête, dossier, environnement ou flow réécrit tout le .cwsk.",
            "Un bref délai regroupe les changements rapprochés.",
            "L’export crée un instantané séparé.",
            "Le cookie jar n’est jamais exporté dans le workspace.",
          ],
          [],
          {
            kind: "warning",
            title: "Mise à jour directe",
            content:
              "Activez autosave seulement si vous voulez modifier le fichier original. Gardez une sauvegarde des fichiers importants.",
          },
        ),
        s("Persistente locale", [
          "Les workspaces de l’application sont locaux. Un .cwsk importé reste indépendant du disque sans autosave accepté.",
        ]),
      ],
    ),
    flows: p(
      "Flows et automatisation",
      "Automatisation",
      "Enchaînez les requêtes de collection, ajoutez délais et répétitions, puis inspectez chaque résultat.",
      ["flow", "steps", "repeat", "delay", "tests", ".cflw"],
      [
        s(
          "Créer et exécuter",
          [],
          [],
          [
            "Ouvrez Flows et créez un flow dans le workspace actif.",
            "Ajoutez des étapes associées à des requêtes enregistrées.",
            "Réglez délai par étape, délai global ou répétitions.",
            "Lancez Run flow ; utilisez Hold/Resume ou Stop.",
            "Inspectez statut, durée, tests et fichiers par étape.",
          ],
        ),
        s("Scripts par étape", [
          "Chaque étape peut avoir un script pre-request et un script test. Le premier s’exécute avant l’envoi ; les tests reçoivent la réponse de l’étape.",
        ]),
        s(
          "Réponses et fichiers",
          [
            "Les réponses conservent les payloads binaires. Images et PDF peuvent être prévisualisés si le système le permet ; chaque étape a son téléchargement.",
          ],
          [],
          [],
          {
            kind: "note",
            title: "Cookies partagés",
            content:
              "Le cookie jar est partagé. Une étape peut capturer Set-Cookie pour une étape compatible suivante.",
          },
        ),
        s(
          "Fichiers et résultats",
          [],
          [
            "Importez/exportez les flows en .cflw.",
            "Les exports peuvent conserver les variables ou utiliser leurs valeurs actuelles.",
            "Enregistrez les résultats séparément en JSON.",
            "Un flow importé n’est écrit que si autosave est activé.",
          ],
        ),
      ],
    ),
    history: p(
      "Historique des requêtes",
      "Automatisation",
      "Rouvrez des appels précédents et supprimez les entrées inutiles.",
      ["history", "reopen", "status", "duration"],
      [
        s("Informations enregistrées", [
          "Après un envoi, l’historique conserve méthode, URL, titre, date, statut et durée si disponibles, ainsi que les données nécessaires pour rouvrir l’appel.",
        ]),
        s(
          "Rouvrir et gérer",
          [],
          [
            "Sélectionnez une entrée du panneau History pour rouvrir la requête.",
            "Supprimez une entrée avec son action dédiée.",
            "Videz tout l’historique depuis le menu History.",
            "Les entrées récentes peuvent apparaître dans le menu natif.",
          ],
          [],
          {
            kind: "warning",
            title: "Données sensibles",
            content:
              "L’historique local peut contenir URLs, headers et valeurs. Évitez les vrais secrets dans les profils ou journaux partagés.",
          },
        ),
      ],
    ),
    files: p(
      "Fichiers, autosave et téléchargements",
      "Données et organisation",
      "Comprenez les formats, les choix d’autosave et les téléchargements de réponse.",
      [".creq", ".cwsk", ".cenv", ".cflw", "autosave", "download"],
      [
        s(
          "Formats Carteiro",
          [],
          [
            ".creq : une ou plusieurs requêtes HTTP.",
            ".cwsk : workspace, dossiers, requêtes, environnements et flows.",
            ".cenv : un environnement et ses variables.",
            ".cflw : un flow et ses étapes.",
          ],
        ),
        s(
          "Autosave des fichiers",
          [
            "À l’ouverture d’un fichier compatible, vous pouvez activer l’autosave vers la source ou garder les changements en mémoire.",
          ],
          [
            "Le footer liste les fichiers ouverts et leur état.",
            "Il affiche l’heure du dernier enregistrement réussi.",
            "Toute modification d’un élément d’un workspace autosave réécrit le .cwsk complet.",
            "Exporter via Save crée un nouveau fichier et ne remplace pas un autre fichier ouvert.",
          ],
        ),
        s(
          "Télécharger les réponses",
          [
            "Les octets binaires sont préservés. Sur desktop, un dialogue de sauvegarde s’ouvre ; dans le navigateur, le mécanisme de téléchargement du navigateur est utilisé.",
          ],
          [
            "Le filename de Content-Disposition est prioritaire.",
            "Sinon, l’extension est déduite de Content-Type.",
            "Les réponses texte peuvent aussi être téléchargées.",
            "Les résultats de Flow offrent un téléchargement par étape.",
          ],
        ),
        s(
          "Importer et documenter des API avec OpenAPI",
          [
            "Utilisez Fichier > Importer un contrat OpenAPI pour importer des fichiers JSON ou YAML OpenAPI 3.0 ou 3.1. Les opérations sont organisées par tags dans un nouvel espace de travail.",
            "L’onglet Documentation du panneau de requête affiche la description, les paramètres, le corps et les réponses de l’opération. Valider le contrat y vérifie les paramètres obligatoires et les schémas. Les requêtes sans contrat disposent aussi de cet onglet, qui résume leur configuration sans les valeurs des paramètres ou de l’authentification. Lors d’un nouvel import portant le même titre, vous pouvez mettre à jour les opérations correspondantes tout en conservant les valeurs et scripts locaux.",
          ],
          [
            "Les paramètres de chemin apparaissent dans Params et sont substitués dans l’URL avant l’envoi.",
            "Utilisez Fichier > Exporter la documentation OpenAPI pour enregistrer le contrat du workspace actif. L'extension du nom détermine le format : .json pour JSON, .yaml ou .yml pour YAML. Sur ordinateur, y compris macOS, les sélecteurs natifs sont utilisés ; annuler ne modifie pas le workspace et n'écrit aucun fichier.",
            "Si des exemples ressemblent à des identifiants, Carteiro demande confirmation ; sans autorisation, les valeurs sensibles détectées sont supprimées.",
          ],
        ),
      ],
    ),
    "code-snippets": p(
      "Extraits de code",
      "Outils",
      "Générez des exemples d’intégration depuis la requête active.",
      ["code", "snippet", "cURL", "Fetch", "Axios", "Python"],
      [
        s(
          "Générer un extrait",
          [],
          [],
          [
            "Ouvrez une requête.",
            "Ouvrez le panneau Code à droite.",
            "Choisissez cURL, JavaScript Fetch, JavaScript Axios ou Python Requests.",
            "Copiez l’exemple dans votre client ou documentation.",
          ],
        ),
        s(
          "Placeholders et valeurs",
          [
            "Replace Variables with its values choisit entre conserver {{placeholders}} et utiliser les valeurs de l’environnement actif.",
          ],
          [],
          [],
          {
            kind: "warning",
            title: "Vérifiez les secrets",
            content:
              "Les extraits peuvent contenir tokens, API keys ou données d’environnement. Vérifiez-les avant partage ou commit.",
          },
        ),
        s(
          "Limites",
          [],
          [
            "Les exemples incluent URL, méthode, headers, auth et body pris en charge.",
            "Le cookie jar local n’est pas exporté comme identifiants navigateur.",
            "Vérifiez la sérialisation du body et les options du client avant production.",
          ],
        ),
      ],
    ),
    preferences: p(
      "Interface et préférences",
      "Référence",
      "Personnalisez apparence, langue et menus sans modifier les requêtes ouvertes.",
      ["theme", "dark", "light", "language", "fullscreen"],
      [
        s(
          "Thèmes et langue",
          [
            "Utilisez View dans l’en-tête ou les contrôles du footer pour choisir un thème et changer de langue. Les préférences sont locales.",
          ],
          [
            "Thèmes clairs : Light Mode default, Light Monochrome, Light Pastel, Catppuccin Latte et VS Code Light.",
            "Thèmes sombres : Dark Mode default, Dark Monochrome, Dark Pastel, Catppuccin Frappe, Catppuccin Macchiato, Catppuccin Mocha, Nord et VS Code Dark.",
            "System suit la préférence d’apparence du système d’exploitation.",
          ],
        ),
        s(
          "Menus et commandes",
          [],
          [
            "Le menu Carteiro contient About et Documentation.",
            "Les menus regroupent commandes de requêtes, workspaces, environnements, flows et historique.",
            "Sur desktop, les raccourcis Cmd/Ctrl sont affichés quand disponibles.",
            "Le menu Window natif contient Documentation, minimiser et fermer la fenêtre.",
          ],
        ),
        s("Panneaux", [
          "Repliez la barre latérale pour gagner de la place. Code génère des extraits pour la requête active. Le footer affiche état, workspace, environnement et métriques disponibles.",
        ]),
        s("Console (terminal)", [
          "Ouvrez Affichage > Terminal ou utilisez l’icône du terminal dans la barre d’état. Le panneau ancré peut démarrer plusieurs sessions interactives du shell du système, passer de l’une à l’autre et les fermer ; fermer une session arrête son processus. Les commandes s’exécutent avec les permissions du compte actuel. Cette fonction est disponible dans l’application de bureau et les sessions en mémoire ne sont pas restaurées au redémarrage de l’application.",
        ]),
      ],
    ),
    security: p(
      "Confidentialité et sécurité",
      "Référence",
      "Comprenez où sont conservés les identifiants et comment limiter leur exposition.",
      ["privacy", "security", "credentials", "token", "cookie", "TLS"],
      [
        s(
          "Stockage local",
          [],
          [
            "Onglets, workspaces, environnements, historique et cookie jar sont stockés localement.",
            "Les cookies ne sont pas exportés automatiquement dans .cwsk.",
            "Les fichiers autosave sont écrits dans leur chemin source.",
            "L’aperçu web utilise le stockage du navigateur ; desktop utilise le profil WebView.",
          ],
        ),
        s(
          "Bonnes pratiques",
          [],
          [],
          [
            "Séparez développement, staging et production par environnement.",
            "Préférez des identifiants courts et de portée minimale.",
            "Vérifiez les fichiers .creq et .cwsk avant partage.",
            "Utilisez HTTPS et un sandbox contrôlé pour les exemples.",
            "Effacez cookies, historique et tokens de test après usage.",
          ],
        ),
        s("Limites du client", [
          "Carteiro est un client API, pas un coffre-fort ni un navigateur isolé. La sécurité dépend aussi du profil local, des fichiers exportés et des endpoints utilisés.",
        ]),
      ],
    ),
    troubleshooting: p(
      "Dépannage",
      "Référence",
      "Diagnostiquez les problèmes de transport, variables, fichiers, cookies et aperçus.",
      [
        "error",
        "TLS",
        "timeout",
        "variable",
        "cookie",
        "PDF",
        "preview",
        "autosave",
      ],
      [
        s(
          "Échec avant réception d’un statut",
          [],
          [
            "Vérifiez schéma, hôte et URL finale après résolution des variables.",
            "Confirmez l’accès réseau et la validité du certificat TLS.",
            "Vérifiez Host, Accept-Encoding ou Content-Length manuels ; les conflits gérés par le transport sont filtrés.",
            "Inspectez l’erreur Response et la méthode/URL utilisées.",
          ],
        ),
        s(
          "Variable non résolue",
          [],
          [
            "Confirmez l’environnement actif.",
            "Vérifiez la clé exacte, son état activé et la syntaxe {{variable}}.",
            "Les variables de headers, URL, body et auth sont résolues avant l’envoi.",
            "Vérifiez les scripts pre-request qui modifient les valeurs.",
          ],
        ),
        s(
          "Cookies ou aperçus manquants",
          [],
          [],
          [
            "Confirmez que la réponse contient Set-Cookie ou le Content-Type attendu.",
            "Vérifiez domaine, path, expiration, Secure et activation.",
            "Secure exige HTTPS ; les cookies expirés sont supprimés.",
            "L’aperçu PDF dépend du WebView ; utilisez Download si nécessaire.",
            "Pour le binaire, vérifiez MIME et taille.",
          ],
        ),
        s(
          "Autosave ne met pas à jour le fichier",
          [],
          [
            "Vérifiez Auto-save ou Memory only dans le footer.",
            "Attendez la fin de Pending/Writing et vérifiez l’heure du dernier save.",
            "Confirmez le droit d’écriture et l’absence de mode lecture seule.",
            "Un workspace autosave est réécrit après modification d’une requête, d’un environnement ou d’un flow enfant.",
          ],
        ),
      ],
    ),
    "scripts-overview": p(
      "Scripts de requête",
      "Appels HTTP",
      "Découvrez l’onglet Script, les moments d’exécution et la différence avec Tests.",
      ["scripts", "pre-request", "post-response", "tests"],
      [
        s("Un onglet, deux moments", [
          "Script dans Request Panel regroupe deux scripts indépendants. Choisissez Pre-request ou Post-response ; chacun conserve son propre code.",
        ], [
          "Pre-request s’exécute avant la préparation et l’envoi.",
          "Post-response s’exécute à la réception de toute réponse HTTP, y compris les statuts 404 ou 500.",
          "Tests reste séparé et organise les vérifications nommées avec test() et expect().",
        ]),
        s("Enregistrement", [
          "Les trois codes sont enregistrés avec la requête dans les fichiers .creq, les onglets et la collection. Les résultats ne sont pas enregistrés.",
        ]),
      ],
    ),
    "pre-request-scripts": p(
      "Scripts Pre-request",
      "Appels HTTP",
      "Préparez une requête et modifiez les variables avant l’envoi avec ct.env.",
      ["pre-request", "ct.env", "variables"],
      [
        s("Avant l’envoi", [
          "Ouvrez Request Panel > Script et choisissez Pre-request. Le script s’exécute avant la résolution des variables dans l’URL, les paramètres, headers, l’authentification et le body.",
          "ct.env fournit get(clé) et set(clé, valeur) pour l’environnement actif. Les valeurs mises à jour sont disponibles pour cette requête et les suivantes.",
        ]),
        s("Erreurs et portée", [], [
          "Si le script déclenche une exception, la requête n’est pas envoyée et l’erreur est affichée.",
          "Le script est synchrone et ne reçoit pas response, qui n’existe pas encore.",
        ]),
      ],
    ),
    "post-response-and-tests": p(
      "Post-response, Tests et journaux",
      "Appels HTTP",
      "Validez les réponses et consultez les journaux dans Dev Tools > Console.",
      ["post-response", "tests", "response.json", "assert", "expect", "console"],
      [
        s("Script Post-response", [
          "Dans Request Panel > Script, choisissez Post-response. Le contexte inclut response, ct.env, assert(), expect() et console ; response.json() analyse le body JSON.",
        ], [
          "S’exécute après toute réponse HTTP, même si son statut n’est pas 2xx.",
          "Run script le relance sur la réponse actuelle.",
          "Assertions, durée, erreurs et journaux apparaissent dans Script Output du Response Panel.",
        ]),
        s("Tests et console", [
          "L’onglet Tests utilise test(nom, callback) et expect(valeur) pour afficher chaque vérification séparément. Un échec n’interrompt pas les autres tests.",
        ], [], [
          "Ouvrez Dev Tools depuis la barre d’état et sélectionnez Console.",
          "Filtrez par texte ou nom de requête, ou effacez l’historique de la session.",
        ]),
      ],
    ),
  },
  ja: {
    responses: p(
      "レスポンス、プレビュー、ファイル",
      "HTTP 呼び出し",
      "ステータスや本文を確認し、画像/PDFを表示して元のバイト列を保ったままダウンロードします。",
      ["レスポンス", "status", "preview", "image", "PDF", "binary", "download"],
      [
        s(
          "ステータスとメタデータ",
          [
            "Response ヘッダーには HTTP ステータスと所要時間が表示されます。Content-Type と Content-Disposition で MIME と推奨ファイル名を確認できます。",
          ],
          [
            "JSON は Body で整形され、コピーできます。",
            "Body と HTML Preview 内を検索できます。",
          ],
        ),
        s(
          "テキストとバイナリ",
          [
            "バックエンドは MIME と UTF-8 の妥当性で判定します。バイナリは Base64 で運ばれ、文字列変換による破損を防ぎます。",
          ],
          [
            "テキスト、JSON、HTML は読みやすい本文として表示されます。",
            "画像はインライン表示され、PDF は WebView が対応していれば表示されます。",
            "その他のバイナリは MIME とサイズを表示し、ダウンロードできます。",
            "Content-Disposition の名前を優先し、ない場合は MIME から拡張子を決めます。",
          ],
          [],
          {
            kind: "warning",
            title: "PDF プレビュー",
            content:
              "PDF のインライン表示は WebView の対応に依存します。表示できない場合もダウンロードできます。",
          },
        ),
        s("Flow 内のファイル", [
          "各 Flow ステップにはステータス、時間、MIME、サイズ、対応するプレビューと個別ダウンロードボタンが表示されます。",
        ]),
      ],
    ),
    auth: p(
      "認証",
      "HTTP 呼び出し",
      "認証ヘッダーを繰り返し入力せず、リクエストごとに認証情報を設定します。",
      ["auth", "bearer", "basic", "api key", "oauth", "digest", "jwt", "token"],
      [
        s(
          "方式を選ぶ",
          [
            "Request Panel の Auth を開き、方式を選びます。認証情報はリクエストごとに設定でき、{{環境変数}}も使用できます。",
          ],
          [
            "Bearer、JWT Bearer、OAuth 2.0 は Authorization: Bearer を送ります。",
            "Basic Auth はユーザー名とパスワードを Authorization: Basic に設定します。",
            "API Key は header または query に追加できます。",
            "Digest Auth は WWW-Authenticate: Digest の challenge に応答して再送します。",
            "OAuth 1.0、Hawk、AWS Signature、NTLM、EdgeGrid は設定欄を提供します。プロバイダーの sandbox で検証してください。",
          ],
        ),
        s("優先順位と表示", [
          "送信前に Auth が Authorization または API Key を生成します。生成された Auth 行はフォームとの不一致を防ぐため Headers でロックされます。",
        ]),
        s("認証情報の安全", [], [], [], {
          kind: "warning",
          title: "認証情報は秘密情報として扱う",
          content:
            "保存リクエストや履歴に残る場合があります。実際の秘密情報を含むファイルは共有しないでください。",
        }),
      ],
    ),
    "headers-cookies": p(
      "自動生成ヘッダーと Cookie",
      "HTTP 呼び出し",
      "リクエストごとの既定値を確認し、ローカル Cookie jar を管理します。",
      ["headers", "Host", "User-Agent", "Accept", "cookies", "Set-Cookie"],
      [
        s(
          "自動生成ヘッダー",
          [
            "Headers で Show generated headers を押すと非表示の既定値を確認できます。編集可能な値はリクエストに保存されます。",
          ],
          [
            "Host は URL から生成され、手動 override できます。未編集なら URL の変更に追従します。",
            "User-Agent、Accept、Accept-Encoding は有効化、編集、無効化できます。",
            "body がある場合は Content-Type と Content-Length が表示されます。",
            "Connection、Content-Length、Transfer-Encoding は transport が管理し、手動 override として送信されません。",
            "gzip、deflate、Brotli の圧縮をネゴシエートします。",
          ],
          [],
          {
            kind: "note",
            title: "Transport の管理",
            content:
              "Host、Connection、Content-Length は確認用に表示されますが、有効な HTTP を組み立てる際は transport が優先されます。",
          },
        ),
        s(
          "Cookie の取得と送信",
          [
            "Cookie Manager は Set-Cookie を保存し、origin、domain、path、安全属性が一致する後続リクエストに添付します。",
          ],
          [],
          [
            "Set-Cookie を返すリクエストを送信します。",
            "Cookie アイコンまたは Requests メニューから Cookie Manager を開きます。",
            "domain と属性を確認します。",
            "一致する URL に次のリクエストを送り、サーバー側の Cookie header を確認します。",
          ],
        ),
        s(
          "Cookie 属性",
          [],
          [
            "Domain、Path、Expires、Max-Age が範囲と有効期間を決めます。",
            "Secure は HTTPS でのみ送信されます。HttpOnly と SameSite は確認用に保持されます。",
            "Max-Age=0 または期限切れの Cookie は削除されます。",
            "ローカル Cookie jar は workspace、request、environment の export に含まれません。",
          ],
        ),
      ],
    ),
    environments: p(
      "環境と変数",
      "データと整理",
      "リクエストを複製せず、環境ごとに base URL と値を切り替えます。",
      ["environment", "variables", "baseUrl", "placeholder"],
      [
        s("環境メニューと選択", [
          "ヘッダーのメニューまたはショートカットで作成、変数追加、移動、Import、Export、削除を行います。macOS と Windows にはネイティブメニューもあります。Escape または外側のクリックで閉じます。",
          "環境なしは未選択状態を保存します。この状態で次へ進むと最初の環境を選び、前へは何もしません。移動は末尾から先頭に戻りません。環境名は前後の空白と大文字小文字を無視して一意です。",
          "変数追加では現在の環境が選択されます。同じ環境の既存キーは赤いエラーで拒否し、値を上書きしません。キーは大文字小文字を区別します。名前が重複する Import は新しい名前を求め、キャンセルでは追加しません。",
        ]),
        s(
          "環境を作成",
          [],
          [],
          [
            "ヘッダーまたはサイドバーで Environments を開きます。",
            "Development、Staging、Production などの環境を作成します。",
            "キー、値、有効状態を持つ変数を追加します。",
            "ヘッダーまたはフッターで使用する環境を選択します。",
          ],
        ),
        s(
          "変数を使う",
          [
            "URL、query、headers、auth、body、script に {{key}} を記述します。送信前に選択中の環境の有効な変数が解決されます。",
          ],
          [],
          [],
          {
            kind: "warning",
            title: "Export 時の値",
            content:
              "リクエスト保存時に placeholder を保持するか、現在の環境値に置換するか選べます。",
          },
        ),
        s("Script と .cenv", [
          "Pre-request と test script は環境変数を読み書きできます。.cenv は単一環境を扱い、import 時に元ファイルへの autosave を確認します。",
        ]),
      ],
    ),
    workspaces: p(
      "Workspace とコレクション",
      "データと整理",
      "プロジェクトごとに保存リクエスト、フォルダー、環境、Flow を整理します。",
      ["workspace", "collection", "folder", ".cwsk", "autosave"],
      [
        s("Workspace メニューと選択", [
          "ヘッダーのメニューで作成、Import、移動、Export、削除を行います。Desktop では Git clone も利用でき、macOS と Windows にはネイティブメニューがあります。",
          "名前は前後の空白と大文字小文字を無視して一意である必要があります。Git clone は親フォルダー、OS に適したフォルダー名、空でない保存先を検証します。",
          "No Workspace は未選択状態を保存します。この状態で次へ進むと最初の Workspace を選び、移動は末尾から先頭に戻りません。アクティブな Workspace を削除すると No Workspace に移り、別の Workspace の削除では選択を維持します。最後の Workspace は削除できません。",
        ]),
        s(
          "構成",
          [
            "Workspace は保存リクエスト、フォルダー、関連環境、Flow をまとめます。左の Collection パネルで作成、表示、移動、整理します。",
          ],
          [
            "コンテキストメニューからフォルダーとリクエストを操作できます。",
            "ドラッグで並べ替えやフォルダー移動ができます。",
            "Collection に保存したリクエストは Flow で再利用できます。",
            "保存済みリクエストの開いているタブを編集すると Collection と同期します。",
          ],
        ),
        s(
          ".cwsk の Import と Export",
          [
            "Import すると Carteiro 内に Workspace のコピーが作られます。元ファイルへ autosave するか、メモリ内だけにするか選びます。",
          ],
          [
            "Autosave 中はリクエスト、フォルダー、環境、Flow の変更で .cwsk 全体を書き込みます。",
            "短い待ち時間で連続した変更をまとめます。",
            "Export は独立した snapshot を作ります。",
            "Cookie jar は Workspace export に含まれません。",
          ],
          [],
          {
            kind: "warning",
            title: "元ファイルへの書き込み",
            content:
              "元ファイルを更新したい場合だけ autosave を有効にしてください。重要なファイルはバックアップを推奨します。",
          },
        ),
        s("ローカル保存", [
          "アプリ内の Workspace はローカルに保存されます。Import した .cwsk は autosave を許可しない限りディスクと同期されません。",
        ]),
      ],
    ),
    flows: p(
      "Flow と自動化",
      "自動化",
      "Collection のリクエストを連結し、待ち時間や繰り返しを設定して結果を確認します。",
      ["flow", "steps", "repeat", "delay", "tests", ".cflw"],
      [
        s(
          "Flow の作成と実行",
          [],
          [],
          [
            "Flows を開いて現在の Workspace に Flow を作成します。",
            "ステップを追加し、保存済みリクエストを割り当てます。",
            "ステップごとの delay、全体 delay、繰り返し数を設定します。",
            "Run flow を押し、必要なら Hold/Resume または Stop を使います。",
            "各ステップの status、時間、test、response file を確認します。",
          ],
        ),
        s("ステップの Script", [
          "各ステップに pre-request script と test script を設定できます。前者は送信前、後者はそのステップのレスポンスに対して実行されます。",
        ]),
        s(
          "レスポンスとファイル",
          [
            "Flow の結果は binary payload も保持します。画像と PDF は対応環境でプレビューでき、各ステップに独立したダウンロードボタンがあります。",
          ],
          [],
          [],
          {
            kind: "note",
            title: "共有 Cookie",
            content:
              "Cookie jar はアプリ全体で共有されます。あるステップの Set-Cookie を後続の一致するステップで利用できます。",
          },
        ),
        s(
          "Flow ファイルと結果",
          [],
          [
            ".cflw 形式で import/export します。",
            "Export では環境 placeholder の保持または現在値への置換を選べます。",
            "実行結果は別の JSON として保存できます。",
            "Import した Flow は autosave を許可した場合のみ元ファイルへ保存されます。",
          ],
        ),
      ],
    ),
    history: p(
      "リクエスト履歴",
      "自動化",
      "過去の呼び出しを再度開き、不要な記録を削除します。",
      ["history", "reopen", "status", "duration"],
      [
        s("記録される情報", [
          "送信後、履歴には method、URL、タイトル、時刻、status、可能な場合は時間と、再度開くためのリクエスト情報が保存されます。",
        ]),
        s(
          "再度開く・管理",
          [],
          [
            "History パネルの項目を選ぶとリクエストを再度開けます。",
            "各項目の操作で個別に削除できます。",
            "History メニューから全履歴を消去できます。",
            "最近の履歴は native menu に表示される場合があります。",
          ],
          [],
          {
            kind: "warning",
            title: "機密データ",
            content:
              "履歴はローカルに保存され、URL、headers、値を含む場合があります。実際の秘密情報を共有ログに残さないでください。",
          },
        ),
      ],
    ),
    files: p(
      "ファイル、Autosave、ダウンロード",
      "データと整理",
      "対応ファイル形式、Autosave の選択、レスポンスのダウンロード方法を説明します。",
      [".creq", ".cwsk", ".cenv", ".cflw", "autosave", "download"],
      [
        s(
          "Carteiro の形式",
          [],
          [
            ".creq: 1件以上の HTTP リクエスト。",
            ".cwsk: Workspace、フォルダー、リクエスト、環境、Flow。",
            ".cenv: 1つの環境と変数。",
            ".cflw: Flow とステップ。",
          ],
        ),
        s(
          "開いたファイルの Autosave",
          [
            "対応ファイルを開くと、元ファイルへ autosave するか、メモリだけに変更を残すか選べます。",
          ],
          [
            "フッターに開いているファイルと保存状態を一覧表示します。",
            "最後に正常保存した時刻も表示します。",
            "Autosave 中の Workspace では子リクエスト、環境、Flow の変更で .cwsk 全体を保存します。",
            "Save ダイアログの Export は別ファイルを作り、他の開いているファイルを置き換えません。",
          ],
        ),
        s(
          "レスポンスのダウンロード",
          [
            "Binary response のバイト列は保持されます。Desktop では保存ダイアログ、Browser preview ではブラウザーのダウンロード機能を使います。",
          ],
          [
            "Content-Disposition の filename を優先します。",
            "ない場合は Content-Type から拡張子を決めます。",
            "テキストレスポンスもダウンロードできます。",
            "Flow の結果はステップごとにダウンロードできます。",
          ],
        ),
        s(
          "OpenAPI による API のインポートとドキュメント",
          [
            "File > Import OpenAPI contract から OpenAPI 3.0 / 3.1 の JSON または YAML をインポートします。操作はタグごとに新しい Workspace へ整理されます。",
            "リクエストパネルのドキュメントタブには、操作の説明、パラメーター、ボディ、レスポンスが表示されます。このタブの Validate contract で必須パラメーターとスキーマを検証できます。契約のないリクエストにも同じタブがあり、パラメーターや認証の値を含めずに設定を要約します。同じタイトルの契約を再度インポートすると、ローカルの値とスクリプトを保ったまま一致する操作を更新できます。",
          ],
          [
            "パスパラメーターは Params に表示され、送信前に URL へ反映されます。",
            "File > Export OpenAPI documentation からアクティブなワークスペースの契約を保存します。ファイル名の拡張子で形式が決まります。.json は JSON、.yaml または .yml は YAML です。macOS を含むデスクトップではネイティブのファイル選択画面を使用し、キャンセルしてもワークスペースの変更やファイルの書き込みは行いません。",
            "例に認証情報らしい値がある場合、インポート/エクスポート前に確認します。許可しない場合、検出された機密値は削除されます。",
          ],
        ),
      ],
    ),
    "code-snippets": p(
      "コードスニペット",
      "ツール",
      "現在のリクエストから連携用コードを生成します。",
      ["code", "snippet", "cURL", "Fetch", "Axios", "Python"],
      [
        s(
          "コードを生成",
          [],
          [],
          [
            "リクエストを開きます。",
            "右側の Code パネルを開きます。",
            "cURL、JavaScript Fetch、JavaScript Axios、Python Requests を選びます。",
            "生成例をクライアントやドキュメントにコピーします。",
          ],
        ),
        s(
          "Placeholder と解決済みの値",
          [
            "Replace Variables with its values で {{placeholder}} を保持するか、現在の環境値を使うか選べます。",
          ],
          [],
          [],
          {
            kind: "warning",
            title: "秘密情報を確認",
            content:
              "スニペットに token、API key、環境データが含まれることがあります。共有や commit の前に確認してください。",
          },
        ),
        s(
          "制限",
          [],
          [
            "対応する URL、method、headers、auth、body を出力します。",
            "ローカル Cookie jar はブラウザー資格情報として export されません。",
            "本番利用の前に body のシリアライズとクライアント固有オプションを確認してください。",
          ],
        ),
      ],
    ),
    preferences: p(
      "画面と設定",
      "リファレンス",
      "開いているリクエストを変えずに外観、言語、メニューを設定します。",
      ["preferences", "theme", "dark", "light", "language", "fullscreen"],
      [
        s(
          "テーマと言語",
          [
            "ヘッダーの View またはフッターからテーマと言語を選べます。設定はローカル保存されます。",
          ],
          [
            "ライトテーマ: Light Mode default、Light Monochrome、Light Pastel、Catppuccin Latte、VS Code Light。",
            "ダークテーマ: Dark Mode default、Dark Monochrome、Dark Pastel、Catppuccin Frappe、Catppuccin Macchiato、Catppuccin Mocha、Nord、VS Code Dark。",
            "System は OS の外観設定に従います。",
          ],
        ),
        s(
          "メニューとコマンド",
          [],
          [
            "Carteiro メニューには About と Documentation があります。",
            "各メニューは request、workspace、environment、flow、history の操作をまとめます。",
            "Desktop では対応する Cmd/Ctrl ショートカットが表示されます。",
            "Native Window メニューには Documentation、最小化、ウィンドウを閉じる操作があります。",
          ],
        ),
        s("パネル", [
          "左サイドバーを閉じると作業領域が広がります。Code パネルは現在の request の snippet を生成します。フッターには request、workspace、環境状態と利用可能なメトリクスが表示されます。",
        ]),
        s("コンソール (ターミナル)", [
          "View > Terminal またはステータスバーのターミナルアイコンから開きます。ドッキングパネルでは OS の対話型シェルセッションを複数起動・切り替え・終了できます。セッションを閉じるとプロセスも終了します。コマンドは現在のアカウント権限で実行されます。この機能はデスクトップアプリで利用でき、メモリ上のセッションはアプリ再起動後に復元されません。",
        ]),
      ],
    ),
    security: p(
      "プライバシーとセキュリティ",
      "リファレンス",
      "認証情報の保存場所と露出を減らす方法を確認します。",
      ["privacy", "security", "credentials", "token", "cookie", "TLS"],
      [
        s(
          "ローカル保存",
          [],
          [
            "タブ、Workspace、環境、履歴、Cookie jar はローカル保存です。",
            "Cookie は .cwsk に自動 export されません。",
            "Autosave 有効のファイルは選択した元パスへ直接書き込まれます。",
            "Web preview はブラウザー保存領域、Desktop は WebView プロファイルを使います。",
          ],
        ),
        s(
          "推奨事項",
          [],
          [],
          [
            "development、staging、production の環境を分けます。",
            "短期間かつ最小権限の資格情報を使います。",
            "共有前に .creq と .cwsk を確認します。",
            "例では HTTPS と管理された sandbox を使います。",
            "テスト後に Cookie、履歴、token を消去します。",
          ],
        ),
        s("クライアントの範囲", [
          "Carteiro は API client であり、秘密情報保管庫や隔離ブラウザーではありません。安全性はローカルプロファイル、export ファイル、接続先にも依存します。",
        ]),
      ],
    ),
    troubleshooting: p(
      "トラブルシューティング",
      "リファレンス",
      "transport、変数、ファイル、Cookie、プレビューの問題を調べます。",
      [
        "error",
        "TLS",
        "timeout",
        "variable",
        "cookie",
        "PDF",
        "preview",
        "autosave",
      ],
      [
        s(
          "status が返る前に失敗する",
          [],
          [
            "URL scheme、host、変数解決後の URL を確認します。",
            "ネットワーク接続と TLS 証明書を確認します。",
            "手動 Host、Accept-Encoding、Content-Length を確認します。transport 管理の競合値は除外されます。",
            "Response のエラーと method/URL を確認します。",
          ],
        ),
        s(
          "変数が置換されない",
          [],
          [
            "正しい環境が active か確認します。",
            "キー名、enabled 状態、{{variable}} の構文を確認します。",
            "headers、URL、body、auth の変数は送信前に解決されます。",
            "環境値を更新する pre-request script を確認します。",
          ],
        ),
        s(
          "Cookie またはプレビューが表示されない",
          [],
          [],
          [
            "レスポンスに Set-Cookie または想定 Content-Type があるか確認します。",
            "Cookie の domain、path、期限、Secure、enabled を確認します。",
            "Secure は HTTPS が必要で、期限切れ Cookie は削除されます。",
            "PDF preview は WebView に依存します。必要なら Download を使います。",
            "Binary response は MIME とサイズを確認します。",
          ],
        ),
        s(
          "Autosave でファイルが更新されない",
          [],
          [
            "フッターに Auto-save と Memory only のどちらが表示されているか確認します。",
            "Pending/Writing が終わるまで待ち、最終保存時刻を確認します。",
            "書き込み権限と読み取り専用状態を確認します。",
            "Autosave Workspace は内部 request、environment、flow の変更で全体を書き直します。",
          ],
        ),
      ],
    ),
    "scripts-overview": p(
      "请求脚本",
      "HTTP 调用",
      "了解 Script 标签、执行时机以及脚本和 Tests 的区别。",
      ["scripts", "pre-request", "post-response", "tests"],
      [
        s("一个标签，两种时机", [
          "Request Panel 的 Script 标签包含两个独立脚本。选择 Pre-request 或 Post-response；两者代码分别保存。",
        ], [
          "Pre-request 在准备并发送请求之前执行。",
          "Post-response 在收到任何 HTTP 响应后执行，包括 404 或 500 状态。",
          "Tests 保持为单独标签，用 test() 和 expect() 组织命名检查。",
        ]),
        s("保存脚本", [
          "三个脚本都会随请求保存在 .creq 文件、标签页和集合项目中；执行结果不保存。",
        ]),
      ],
    ),
    "pre-request-scripts": p(
      "Pre-request 脚本",
      "HTTP 调用",
      "使用 ct.env 在发送之前准备请求并更新环境变量。",
      ["pre-request", "ct.env", "variables"],
      [
        s("发送前运行", [
          "打开 Request Panel > Script 并选择 Pre-request。脚本会在解析 URL、参数、headers、身份验证和 body 中的变量之前运行。",
          "ct.env 提供 get(键) 和 set(键, 值)，用于访问当前环境。更新后的值可用于当前和后续请求。",
        ]),
        s("错误和范围", [], [
          "脚本抛出异常时，请求不会发送，并显示错误。",
          "脚本同步运行，且不会收到尚不存在的 response。",
        ]),
      ],
    ),
    "post-response-and-tests": p(
      "Post-response、Tests 与日志",
      "HTTP 调用",
      "验证响应，并在 Dev Tools > Console 中查看脚本日志。",
      ["post-response", "tests", "response.json", "assert", "expect", "console"],
      [
        s("Post-response 脚本", [
          "在 Request Panel > Script 中选择 Post-response。上下文包含 response、ct.env、assert()、expect() 和 console；response.json() 可解析 JSON body。",
        ], [
          "收到任何 HTTP 响应后都会运行，不要求状态为 2xx。",
          "Run script 会针对当前响应重新运行脚本。",
          "断言、耗时、错误和日志显示在 Response Panel 的 Script Output 标签中。",
        ]),
        s("Tests 与控制台", [
          "Tests 标签使用 test(名称, callback) 和 expect(值) 分别显示命名检查；某项失败不会阻止其余测试。",
        ], [], [
          "从状态栏打开 Dev Tools，然后选择 Console。",
          "可按消息文本或请求名称筛选，也可清除本次会话的日志。",
        ]),
      ],
    ),
  },
  "zh-CN": {
    responses: p(
      "响应、预览与文件",
      "HTTP 调用",
      "查看状态、耗时、headers 和 body；预览图片/PDF，并在不改变字节的情况下下载文件。",
      ["响应", "状态", "预览", "图片", "PDF", "二进制", "下载"],
      [
        s(
          "状态与元数据",
          [
            "Response 顶部显示 HTTP 状态和耗时。检查 Content-Type 与 Content-Disposition 可查看 MIME 和建议文件名。",
          ],
          [
            "JSON 会在 Body 中格式化，也可以复制。",
            "Body 和 HTML Preview 支持搜索。",
          ],
        ),
        s(
          "文本与二进制内容",
          [
            "后端根据 MIME 和 UTF-8 有效性分类。二进制通过 Base64 传输，不会被有损转换成文本。",
          ],
          [
            "文本、JSON 和 HTML 保持可读。",
            "图片内嵌预览；PDF 在系统 WebView 支持时预览。",
            "其他二进制显示 MIME、大小和下载操作。",
            "优先使用 Content-Disposition 文件名，否则根据 MIME 推导扩展名。",
          ],
          [],
          {
            kind: "warning",
            title: "PDF 预览",
            content: "内嵌 PDF 预览取决于平台 WebView；不支持时仍可下载。",
          },
        ),
        s("Flow 内的文件", [
          "每个 Flow 步骤都会显示状态、耗时、MIME、大小、可用预览以及独立的下载按钮。",
        ]),
      ],
    ),
    auth: p(
      "身份验证",
      "HTTP 调用",
      "为每个请求配置凭据，避免重复填写身份验证 headers。",
      ["auth", "bearer", "basic", "api key", "oauth", "digest", "jwt", "token"],
      [
        s(
          "选择方案",
          [
            "在 Request Panel 打开 Auth 并选择方案。凭据属于当前请求，也可以引用 {{环境变量}}。",
          ],
          [
            "Bearer、JWT Bearer 和 OAuth 2.0 发送 Authorization: Bearer。",
            "Basic Auth 将用户名和密码编码到 Authorization: Basic。",
            "API Key 可以添加到 header 或 query。",
            "Digest Auth 响应 WWW-Authenticate: Digest challenge 后重试请求。",
            "OAuth 1.0、Hawk、AWS Signature、NTLM 和 EdgeGrid 提供配置字段；请在服务商 sandbox 中验证。",
          ],
        ),
        s("优先级和显示", [
          "发送前由 Auth 生成 Authorization 或 API key。生成的行在 Headers 中锁定，以保持表单与实际请求一致。",
        ]),
        s("凭据安全", [], [], [], {
          kind: "warning",
          title: "将凭据视为机密",
          content:
            "凭据可能出现在已保存请求或历史中。不要分享包含真实机密的文件。",
        }),
      ],
    ),
    "headers-cookies": p(
      "自动生成的 Headers 与 Cookie",
      "HTTP 调用",
      "检查每个请求的默认值并管理本地 Cookie jar。",
      ["headers", "Host", "User-Agent", "Accept", "cookies", "Set-Cookie"],
      [
        s(
          "自动生成的 headers",
          [
            "在 Headers 中选择 Show generated headers 可显示隐藏的默认值。可编辑值会随请求保存。",
          ],
          [
            "Host 根据 URL 生成，也可手动覆盖；未编辑时会随 URL 更新。",
            "User-Agent、Accept、Accept-Encoding 可以启用、编辑或禁用。",
            "请求包含 body 时显示 Content-Type 和 Content-Length。",
            "Connection、Content-Length、Transfer-Encoding 由传输层管理，不作为手动覆盖发送。",
            "客户端可协商 gzip、deflate 和 Brotli 解压。",
          ],
          [],
          {
            kind: "note",
            title: "Transport 的管理",
            content:
              "Host、Connection、Content-Length 可供查看；构造有效请求时以 HTTP 传输层为准。",
          },
        ),
        s(
          "捕获和发送 Cookie",
          [
            "Cookie Manager 保存每个 Set-Cookie，并根据 URL 来源、域、路径和安全属性在后续匹配请求中附加 Cookie。",
          ],
          [],
          [
            "发送一个返回 Set-Cookie 的请求。",
            "通过 Cookie 图标或 Requests 菜单打开 Cookie Manager。",
            "检查域和属性。",
            "发送匹配的后续请求，并在服务器端确认 Cookie header。",
          ],
        ),
        s(
          "Cookie 属性",
          [],
          [
            "Domain、Path、Expires、Max-Age 控制范围和有效期。",
            "Secure 仅通过 HTTPS 发送；HttpOnly 和 SameSite 会保留供查看。",
            "Max-Age=0 和过期 Cookie 会被删除。",
            "本地 Cookie jar 不会包含在 workspace、request 或 environment 导出中。",
          ],
        ),
      ],
    ),
    environments: p(
      "环境与变量",
      "数据与组织",
      "按环境管理 base URL 和变量，无需复制请求。",
      ["environment", "variables", "baseUrl", "placeholder"],
      [
        s("环境菜单与选择", [
          "使用标题栏菜单或快捷键创建、添加变量、切换、导入、导出和删除。macOS 和 Windows 还提供原生菜单。Escape 或点击外部关闭菜单。",
          "无环境会保存未选择状态，此时下一项选择第一个环境，上一项不执行操作，切换不会循环。环境名称忽略大小写和首尾空格后必须唯一。",
          "添加变量默认选中当前环境；目标环境中重复的键会显示红色错误并禁止确认，不会覆盖原值。键区分大小写。导入名称冲突时要求新名称，取消不导入。",
        ]),
        s(
          "创建环境",
          [],
          [],
          [
            "在顶部菜单或侧边栏打开 Environments。",
            "创建 Development、Staging 或 Production 等环境。",
            "添加包含键、值和启用状态的变量。",
            "在顶部或底栏选择当前环境。",
          ],
        ),
        s(
          "使用变量",
          [
            "在 URL、query、headers、auth、body 和脚本中写入 {{key}}。发送前会解析当前环境里已启用的变量。",
          ],
          [],
          [],
          {
            kind: "warning",
            title: "导出变量值",
            content: "保存请求时，可选择保留占位符或替换为当前环境值。",
          },
        ),
        s("脚本与 .cenv 文件", [
          "Pre-request 和 test 脚本可以读取或更新环境变量。.cenv 用于管理单个环境；导入时会询问是否自动保存回源文件。",
        ]),
      ],
    ),
    workspaces: p(
      "Workspaces 与集合",
      "数据与组织",
      "按项目整理已保存请求、文件夹、环境和 Flow。",
      ["workspace", "collection", "folder", ".cwsk", "autosave"],
      [
        s("Workspace 菜单与选择", [
          "使用标题栏菜单创建、导入、切换、导出和删除。桌面版还支持从 Git 克隆；macOS 和 Windows 提供原生菜单。",
          "名称必须唯一，忽略大小写和首尾空格。Git 克隆会验证父目录、符合操作系统规则的文件夹名称以及非空目标目录。",
          "No Workspace 会保存未选择状态，此时下一项会选择第一个项目；切换不会循环。删除当前 Workspace 会进入 No Workspace，删除其他项目保持当前选择，最后一个 Workspace 不可删除。",
        ]),
        s(
          "Workspace 结构",
          [
            "Workspace 汇总已保存请求、文件夹、相关环境和 Flow。使用左侧 Collection 面板创建、打开、移动和整理项目。",
          ],
          [
            "使用上下文菜单管理文件夹和请求。",
            "拖动项目可排序或移入其他文件夹。",
            "保存到集合后可在 Flow 中复用。",
            "编辑已打开的集合请求会同步到集合条目。",
          ],
        ),
        s(
          "导入和导出 .cwsk",
          [
            "导入会在 Carteiro 中创建一份 Workspace 副本。你可以选择自动写回源文件，或只保存在应用内存中。",
          ],
          [
            "启用 autosave 后，修改请求、文件夹、环境或 Flow 会写入整个 .cwsk。",
            "短暂延迟会合并连续修改。",
            "Export 会创建独立快照。",
            "Cookie jar 不会包含在 Workspace 导出中。",
          ],
          [],
          {
            kind: "warning",
            title: "直接更新文件",
            content:
              "只有希望更新原文件时才启用 autosave。重要文件请保留备份。",
          },
        ),
        s("本地持久化", [
          "应用内的 Workspace 保存在本地。导入的 .cwsk 除非启用了 autosave，否则不会与磁盘同步。",
        ]),
      ],
    ),
    flows: p(
      "Flow 与自动化",
      "自动化",
      "串联集合请求，添加延迟和重复次数，并检查每一步结果。",
      ["flow", "steps", "repeat", "delay", "tests", ".cflw"],
      [
        s(
          "创建并运行 Flow",
          [],
          [],
          [
            "打开 Flows，在当前 Workspace 创建 Flow。",
            "添加步骤并关联已保存的集合请求。",
            "按需设置步骤延迟、全局延迟或重复次数。",
            "点击 Run flow；运行时可 Hold/Resume 或 Stop。",
            "检查每一步的状态、耗时、测试和响应文件。",
          ],
        ),
        s("每步脚本", [
          "每个步骤都可以配置 pre-request 和 test 脚本。前者在发送前运行，测试读取该步骤的响应。",
        ]),
        s(
          "响应与文件",
          [
            "Flow 的结果保留二进制 payload。系统支持时可内嵌预览图片和 PDF，每个步骤也有独立下载按钮。",
          ],
          [],
          [],
          {
            kind: "note",
            title: "共享 Cookie",
            content:
              "应用中的 Cookie jar 是共享的。某一步捕获的 Set-Cookie 可供后续匹配步骤使用。",
          },
        ),
        s(
          "Flow 文件与结果",
          [],
          [
            "以 .cflw 导入和导出 Flow。",
            "导出时可保留环境占位符或替换为当前值。",
            "运行结果可以另存为 JSON。",
            "导入的 Flow 只有启用 autosave 后才会写回源文件。",
          ],
        ),
      ],
    ),
    history: p(
      "请求历史",
      "自动化",
      "重新打开之前的调用，并删除不再需要的记录。",
      ["history", "reopen", "status", "duration"],
      [
        s("记录内容", [
          "发送后，历史会保存方法、URL、标题、时间、状态、可用时的耗时，以及重新打开请求所需的数据。",
        ]),
        s(
          "重新打开和管理",
          [],
          [
            "在 History 面板选择记录即可重新打开请求。",
            "可通过单条记录的操作删除它。",
            "在 History 菜单中清空全部记录。",
            "最近记录也可能显示在原生应用菜单中。",
          ],
          [],
          {
            kind: "warning",
            title: "敏感数据",
            content:
              "历史记录保存在本地，可能包含 URL、headers 和参数值。不要在共享日志中暴露真实机密。",
          },
        ),
      ],
    ),
    files: p(
      "文件、自动保存与下载",
      "数据与组织",
      "了解支持的文件格式、自动保存选项和响应下载方式。",
      [".creq", ".cwsk", ".cenv", ".cflw", "autosave", "download"],
      [
        s(
          "Carteiro 文件格式",
          [],
          [
            ".creq: 一个或多个 HTTP 请求。",
            ".cwsk: Workspace、文件夹、请求、环境和 Flow。",
            ".cenv: 一个环境及其变量。",
            ".cflw: 一个 Flow 及其步骤。",
          ],
        ),
        s(
          "打开文件的 Autosave",
          [
            "打开支持的文件时，可选择自动保存回源文件，或仅将修改保留在内存中。",
          ],
          [
            "底栏列出已打开文件及保存状态。",
            "显示最近一次成功保存的时间。",
            "Autosave 中的 Workspace 中，任意请求、环境或 Flow 修改都会写入整个 .cwsk。",
            "通过 Save 对话框导出会创建新文件，不会静默覆盖其他已打开文件。",
          ],
        ),
        s(
          "下载响应",
          [
            "二进制响应会保留原始字节。桌面端使用保存对话框，浏览器预览使用浏览器下载机制。",
          ],
          [
            "优先使用 Content-Disposition 文件名。",
            "缺少文件名时根据 Content-Type 推导扩展名。",
            "文本响应也可以下载。",
            "Flow 结果可以按步骤单独下载。",
          ],
        ),
        s(
          "使用 OpenAPI 导入和记录 API",
          [
            "使用 File > Import OpenAPI contract 导入 OpenAPI 3.0 或 3.1 的 JSON/YAML 文件。操作会按标签整理到新的工作区。",
            "请求面板的文档选项卡显示操作描述、参数、请求体和响应。在此选项卡中使用 Validate contract 检查必填参数和 schema。没有契约的请求也有此选项卡，用于汇总当前设置，但不包含参数或身份验证的值。再次导入同名契约时，可以更新匹配的操作，同时保留本地值和脚本。",
          ],
          [
            "路径参数显示在 Params 中，并会在发送前替换到 URL。",
            "使用 File > Export OpenAPI documentation 保存当前工作区的契约。文件名扩展名决定格式：.json 为 JSON，.yaml 或 .yml 为 YAML。桌面端（包括 macOS）使用系统原生文件选择器；取消不会修改工作区或写入文件。",
            "如果示例看起来包含凭据，Carteiro 会在导入或导出前请求确认；未授权时会移除检测到的敏感值。",
          ],
        ),
      ],
    ),
    "code-snippets": p(
      "代码片段",
      "工具",
      "根据当前请求生成集成示例。",
      ["code", "snippet", "cURL", "Fetch", "Axios", "Python"],
      [
        s(
          "生成代码片段",
          [],
          [],
          [
            "打开一个请求。",
            "打开右侧的 Code 面板。",
            "选择 cURL、JavaScript Fetch、JavaScript Axios 或 Python Requests。",
            "将示例复制到客户端或文档中。",
          ],
        ),
        s(
          "占位符与解析值",
          ["选择是否保留 {{placeholder}}，或将其替换为当前环境中的变量值。"],
          [],
          [],
          {
            kind: "warning",
            title: "检查机密",
            content:
              "代码片段可能包含 token、API key 或环境数据。分享或提交前请先检查。",
          },
        ),
        s(
          "限制",
          [],
          [
            "示例包含受支持的 URL、method、headers、auth 和 body。",
            "本地 Cookie jar 不会作为浏览器凭据导出。",
            "用于生产前请检查 body 序列化和客户端专属选项。",
          ],
        ),
      ],
    ),
    preferences: p(
      "界面与偏好设置",
      "参考",
      "自定义外观、语言和菜单，不影响已打开的请求。",
      ["preferences", "theme", "dark", "light", "language", "fullscreen"],
      [
        s(
          "主题和语言",
          [
            "使用顶部 View 菜单或底栏控件选择主题及界面语言。偏好会保存在本地。",
          ],
          [
            "浅色主题：Light Mode default、Light Monochrome、Light Pastel、Catppuccin Latte、VS Code Light。",
            "深色主题：Dark Mode default、Dark Monochrome、Dark Pastel、Catppuccin Frappe、Catppuccin Macchiato、Catppuccin Mocha、Nord、VS Code Dark。",
            "System 遵循操作系统的外观偏好。",
          ],
        ),
        s(
          "菜单和命令",
          [],
          [
            "Carteiro 菜单包含 About 和 Documentation。",
            "各菜单按请求、Workspace、环境、Flow 和历史组织命令。",
            "桌面端会显示支持的 Cmd/Ctrl 快捷键。",
            "原生 Window 菜单包含 Documentation、最小化和关闭窗口。",
          ],
        ),
        s("面板", [
          "收起左侧栏可扩大工作区域。Code 面板会为当前请求生成代码片段。底栏显示请求、workspace、环境状态及可用的系统指标。",
        ]),
        s("控制台（终端）", [
          "从 View > Terminal 或状态栏的终端图标打开。停靠面板可以启动多个操作系统交互式 Shell 会话、在会话间切换并关闭会话；关闭会话会终止对应进程。命令以当前账户权限运行。此功能仅在桌面应用中提供，内存中的会话不会在应用重启后恢复。",
        ]),
      ],
    ),
    security: p(
      "隐私与安全",
      "参考",
      "了解凭据和数据的存储位置，并减少意外泄露。",
      ["privacy", "security", "credentials", "token", "cookie", "TLS"],
      [
        s(
          "本地存储",
          [],
          [
            "标签页、workspace、环境、历史记录和 Cookie jar 都保存在本地。",
            "Cookie 不会自动导出到 .cwsk 文件。",
            "启用 autosave 的文件会直接写入所选源路径。",
            "Web 预览使用浏览器存储；桌面版使用 WebView 配置文件。",
          ],
        ),
        s(
          "安全建议",
          [],
          [],
          [
            "为开发、预发布和生产环境分别创建环境。",
            "优先使用短期且权限最小的凭据。",
            "分享前检查 .creq 和 .cwsk 文件。",
            "示例使用 HTTPS 和受控 sandbox。",
            "测试完成后清除 Cookie、历史和 token。",
          ],
        ),
        s("客户端边界", [
          "Carteiro 是 API 客户端，不是机密管理器或隔离浏览器。安全性也取决于本地配置文件、导出文件和连接的服务。",
        ]),
      ],
    ),
    troubleshooting: p(
      "故障排查",
      "参考",
      "排查传输、变量、文件、Cookie 和预览问题。",
      [
        "error",
        "TLS",
        "timeout",
        "variable",
        "cookie",
        "PDF",
        "preview",
        "autosave",
      ],
      [
        s(
          "尚未返回状态就发生失败",
          [],
          [
            "检查 URL scheme、host，以及变量解析后的最终 URL。",
            "检查网络连接和 TLS 证书。",
            "检查手动设置的 Host、Accept-Encoding 和 Content-Length；传输层管理的冲突值会被排除。",
            "查看 Response 中的错误，以及请求 method 和 URL。",
          ],
        ),
        s(
          "变量未被替换",
          [],
          [
            "确认当前选择了正确的环境。",
            "检查变量名、启用状态和 {{variable}} 语法。",
            "headers、URL、body 和 auth 中的变量会在发送前解析。",
            "检查是否有 pre-request 脚本更新了环境变量值。",
          ],
        ),
        s(
          "Cookie 或预览未显示",
          [],
          [],
          [
            "确认响应中是否包含 Set-Cookie 或预期的 Content-Type。",
            "检查 Cookie 的 domain、path、过期时间、Secure 和启用状态。",
            "Secure Cookie 需要 HTTPS；过期 Cookie 会被删除。",
            "PDF 预览取决于 WebView；必要时使用 Download。",
            "对于二进制响应，请检查 MIME 类型和大小。",
          ],
        ),
        s(
          "Autosave 未更新文件",
          [],
          [
            "检查底栏显示的是 Auto-save 还是 Memory only。",
            "等待 Pending/Writing 状态结束，并检查最后保存时间。",
            "检查文件写入权限以及文件是否为只读。",
            "启用 autosave 的 workspace 会在内部请求、环境或 Flow 变更时重写整个文件。",
          ],
        ),
      ],
    ),
    "scripts-overview": p(
      "请求脚本",
      "HTTP 调用",
      "了解 Script 标签、执行时机以及脚本和 Tests 的区别。",
      ["scripts", "pre-request", "post-response", "tests"],
      [
        s("一个标签，两种时机", [
          "Request Panel 的 Script 标签包含两个独立脚本。选择 Pre-request 或 Post-response；两者代码分别保存。",
        ], [
          "Pre-request 在准备并发送请求之前执行。",
          "Post-response 在收到任何 HTTP 响应后执行，包括 404 或 500 状态。",
          "Tests 保持为单独标签，用 test() 和 expect() 组织命名检查。",
        ]),
        s("保存脚本", [
          "三个脚本都会随请求保存在 .creq 文件、标签页和集合项目中；执行结果不保存。",
        ]),
      ],
    ),
    "pre-request-scripts": p(
      "Pre-request 脚本",
      "HTTP 调用",
      "使用 ct.env 在发送之前准备请求并更新环境变量。",
      ["pre-request", "ct.env", "variables"],
      [
        s("发送前运行", [
          "打开 Request Panel > Script 并选择 Pre-request。脚本会在解析 URL、参数、headers、身份验证和 body 中的变量之前运行。",
          "ct.env 提供 get(键) 和 set(键, 值)，用于访问当前环境。更新后的值可用于当前和后续请求。",
        ]),
        s("错误和范围", [], [
          "脚本抛出异常时，请求不会发送，并显示错误。",
          "脚本同步运行，且不会收到尚不存在的 response。",
        ]),
      ],
    ),
    "post-response-and-tests": p(
      "Post-response、Tests 与日志",
      "HTTP 调用",
      "验证响应，并在 Dev Tools > Console 中查看脚本日志。",
      ["post-response", "tests", "response.json", "assert", "expect", "console"],
      [
        s("Post-response 脚本", [
          "在 Request Panel > Script 中选择 Post-response。上下文包含 response、ct.env、assert()、expect() 和 console；response.json() 可解析 JSON body。",
        ], [
          "收到任何 HTTP 响应后都会运行，不要求状态为 2xx。",
          "Run script 会针对当前响应重新运行脚本。",
          "断言、耗时、错误和日志显示在 Response Panel 的 Script Output 标签中。",
        ]),
        s("Tests 与控制台", [
          "Tests 标签使用 test(名称, callback) 和 expect(值) 分别显示命名检查；某项失败不会阻止其余测试。",
        ], [], [
          "从状态栏打开 Dev Tools，然后选择 Console。",
          "可按消息文本或请求名称筛选，也可清除本次会话的日志。",
        ]),
      ],
    ),
  },
};
