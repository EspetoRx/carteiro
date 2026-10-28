import type { AuthConfig } from "../../types/requests/http";

type DigestAuth = { username: string; password: string } | null;
type LegacyAuthConfig = AuthConfig & {
  username?: string;
  password?: string;
  key?: string;
  value?: string;
  addTo?: "header" | "query" | "queryParams";
};

const encoder = new TextEncoder();

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function percentEncode(value: string) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function compareEncodedValues(left: string, right: string) {
  return left < right ? -1 : left > right ? 1 : 0;
}

async function digest(
  algorithm: "SHA-1" | "SHA-256",
  value: string | Uint8Array,
) {
  return new Uint8Array(
    await crypto.subtle.digest(
      algorithm,
      (typeof value === "string" ? encoder.encode(value) : new Uint8Array(value))
        .buffer,
    ),
  );
}

function concatenateBytes(...values: Uint8Array[]) {
  const length = values.reduce((total, value) => total + value.length, 0);
  const result = new Uint8Array(length);
  let offset = 0;
  for (const value of values) {
    result.set(value, offset);
    offset += value.length;
  }
  return result;
}

async function hmac(
  algorithm: "SHA-1" | "SHA-256",
  key: Uint8Array,
  value: string | Uint8Array,
) {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    new Uint8Array(key).buffer,
    { name: "HMAC", hash: algorithm },
    false,
    ["sign"],
  );
  return new Uint8Array(
    await crypto.subtle.sign(
      "HMAC",
      cryptoKey,
      (typeof value === "string" ? encoder.encode(value) : new Uint8Array(value))
        .buffer,
    ),
  );
}

function requireFields(provider: string, fields: [string, string][]) {
  const missing = fields.filter(([, value]) => !value.trim()).map(([label]) => label);
  if (missing.length) {
    throw new Error(`${provider} authentication requires: ${missing.join(", ")}.`);
  }
}

function headerValue(headers: Record<string, string>, name: string) {
  const key = Object.keys(headers).find(
    (candidate) => candidate.toLowerCase() === name,
  );
  return key ? headers[key] : "";
}

function setHeader(headers: Record<string, string>, name: string, value: string) {
  const existing = Object.keys(headers).find(
    (candidate) => candidate.toLowerCase() === name.toLowerCase(),
  );
  if (existing) delete headers[existing];
  headers[name] = value;
}

function randomHex(byteLength: number) {
  const bytes = crypto.getRandomValues(new Uint8Array(byteLength));
  return bytesToHex(bytes);
}

async function signOAuth1(
  auth: AuthConfig,
  url: string,
  method: string,
  body: string | Uint8Array | null,
  headers: Record<string, string>,
) {
  const consumerKey = auth.oauth1ConsumerKey || "";
  const consumerSecret = auth.oauth1ConsumerSecret || "";
  const token = auth.oauth1Token || "";
  const tokenSecret = auth.oauth1TokenSecret || "";
  requireFields("OAuth 1.0", [
    ["Consumer Key", consumerKey],
    ["Consumer Secret", consumerSecret],
    ...(token ? [["Token Secret", tokenSecret] as [string, string]] : []),
  ]);
  const signatureMethod = auth.oauth1SignatureMethod || "HMAC-SHA1";
  const algorithm = signatureMethod === "HMAC-SHA256" ? "SHA-256" : "SHA-1";
  const parsedUrl = new URL(url);
  const baseUrl = `${parsedUrl.protocol}//${parsedUrl.host}${parsedUrl.pathname}`;
  const nonce = randomHex(16);
  const oauth: Record<string, string> = {
    oauth_consumer_key: consumerKey,
    oauth_nonce: nonce,
    oauth_signature_method: signatureMethod,
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_version: "1.0",
  };
  if (token) oauth.oauth_token = token;

  const params: [string, string][] = [
    ...parsedUrl.searchParams.entries(),
    ...Object.entries(oauth),
  ];
  if (
    typeof body === "string" &&
    headerValue(headers, "content-type").split(";")[0].trim().toLowerCase() ===
      "application/x-www-form-urlencoded" &&
    body
  ) {
    params.push(...new URLSearchParams(body).entries());
  }
  const normalized = params
    .map(([key, value]) => [percentEncode(key), percentEncode(value)] as const)
    .sort(([keyA, valueA], [keyB, valueB]) =>
      keyA === keyB
        ? compareEncodedValues(valueA, valueB)
        : compareEncodedValues(keyA, keyB),
    )
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  const baseString = [
    method.toUpperCase(),
    percentEncode(baseUrl),
    percentEncode(normalized),
  ].join("&");
  const signingKey = `${percentEncode(consumerSecret)}&${percentEncode(tokenSecret)}`;
  oauth.oauth_signature = bytesToBase64(
    await hmac(algorithm, encoder.encode(signingKey), baseString),
  );
  const authorization = Object.entries(oauth)
    .map(([key, value]) => `${percentEncode(key)}="${percentEncode(value)}"`)
    .join(", ");
  setHeader(headers, "Authorization", `OAuth ${authorization}`);
}

async function signHawk(
  auth: AuthConfig,
  url: string,
  method: string,
  body: string | Uint8Array | null,
  headers: Record<string, string>,
) {
  const id = auth.hawkId || "";
  const key = auth.hawkKey || "";
  requireFields("Hawk", [
    ["Hawk ID", id],
    ["Hawk Key", key],
  ]);
  const algorithm = auth.hawkAlgorithm === "sha1" ? "SHA-1" : "SHA-256";
  const parsedUrl = new URL(url);
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const nonce = randomHex(6);
  const ext = auth.hawkExt || "";
  let hash = "";
  if (body !== null) {
    const contentType = headerValue(headers, "content-type").split(";")[0].trim().toLowerCase();
    const payload = concatenateBytes(
      encoder.encode(`hawk.1.payload\n${contentType}\n`),
      typeof body === "string" ? encoder.encode(body) : body,
      encoder.encode("\n"),
    );
    hash = bytesToBase64(await digest(algorithm, payload));
  }
  const normalized = [
    "hawk.1.header",
    timestamp,
    nonce,
    method.toUpperCase(),
    `${parsedUrl.pathname}${parsedUrl.search}`,
    parsedUrl.hostname.toLowerCase(),
    parsedUrl.port || (parsedUrl.protocol === "https:" ? "443" : "80"),
    hash,
    ext.replace(/\\/g, "\\\\").replace(/\n/g, "\\n"),
    "",
  ].join("\n");
  const mac = bytesToBase64(
    await hmac(algorithm, encoder.encode(key), normalized),
  );
  const attributes = [
    `id="${id}"`,
    `ts="${timestamp}"`,
    `nonce="${nonce}"`,
    ...(hash ? [`hash="${hash}"`] : []),
    ...(ext ? [`ext="${ext.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`] : []),
    `mac="${mac}"`,
  ];
  setHeader(headers, "Authorization", `Hawk ${attributes.join(", ")}`);
}

function canonicalAwsPath(pathname: string) {
  return pathname
    .split("/")
    .map((segment) => {
      try {
        return percentEncode(decodeURIComponent(segment));
      } catch {
        throw new Error("AWS Signature authentication received an invalid URL path.");
      }
    })
    .join("/") || "/";
}

async function signAws(
  auth: AuthConfig,
  url: string,
  method: string,
  body: string | Uint8Array | null,
  headers: Record<string, string>,
) {
  const accessKey = auth.awsAccessKeyId || "";
  const secretKey = auth.awsSecretAccessKey || "";
  const region = auth.awsRegion || "";
  const service = auth.awsService || "";
  requireFields("AWS Signature", [
    ["Access Key ID", accessKey],
    ["Secret Access Key", secretKey],
    ["Region", region],
    ["Service", service],
  ]);

  const parsedUrl = new URL(url);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const date = amzDate.slice(0, 8);
  const payloadHash = bytesToHex(
    await digest("SHA-256", body || ""),
  );
  setHeader(headers, "x-amz-date", amzDate);
  setHeader(headers, "x-amz-content-sha256", payloadHash);
  if (auth.awsSessionToken) {
    setHeader(headers, "x-amz-security-token", auth.awsSessionToken);
  }

  const canonicalHeaders: [string, string][] = [
    ["host", parsedUrl.host.toLowerCase()],
    ...Object.entries(headers)
      .filter(([name]) => name.toLowerCase() !== "authorization")
      .map(
        ([name, value]) =>
          [name.toLowerCase(), value.trim().replace(/\s+/g, " ")] as [
            string,
            string,
          ],
      ),
  ];
  const deduplicated = new Map<string, string>();
  for (const [name, value] of canonicalHeaders) {
    deduplicated.set(name, deduplicated.has(name) ? `${deduplicated.get(name)},${value}` : value);
  }
  const sortedHeaders = [...deduplicated.entries()].sort(([a], [b]) =>
    compareEncodedValues(a, b),
  );
  const canonicalHeaderText = sortedHeaders
    .map(([name, value]) => `${name}:${value}\n`)
    .join("");
  const signedHeaders = sortedHeaders.map(([name]) => name).join(";");
  const canonicalQuery = [...parsedUrl.searchParams.entries()]
    .map(([key, value]) => [percentEncode(key), percentEncode(value)] as const)
    .sort(([keyA, valueA], [keyB, valueB]) =>
      keyA === keyB
        ? compareEncodedValues(valueA, valueB)
        : compareEncodedValues(keyA, keyB),
    )
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  const canonicalRequest = [
    method.toUpperCase(),
    canonicalAwsPath(parsedUrl.pathname),
    canonicalQuery,
    canonicalHeaderText,
    signedHeaders,
    payloadHash,
  ].join("\n");
  const scope = `${date}/${region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    bytesToHex(await digest("SHA-256", canonicalRequest)),
  ].join("\n");
  const dateKey = await hmac("SHA-256", encoder.encode(`AWS4${secretKey}`), date);
  const regionKey = await hmac("SHA-256", dateKey, region);
  const serviceKey = await hmac("SHA-256", regionKey, service);
  const signingKey = await hmac("SHA-256", serviceKey, "aws4_request");
  const signature = bytesToHex(await hmac("SHA-256", signingKey, stringToSign));
  setHeader(
    headers,
    "Authorization",
    `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  );
}

async function signEdgeGrid(
  auth: AuthConfig,
  url: string,
  method: string,
  headers: Record<string, string>,
) {
  const clientToken = auth.edgegridClientToken || "";
  const clientSecret = auth.edgegridClientSecret || "";
  const accessToken = auth.edgegridAccessToken || "";
  requireFields("Akamai EdgeGrid", [
    ["Client Token", clientToken],
    ["Client Secret", clientSecret],
    ["Access Token", accessToken],
  ]);
  let secret: Uint8Array;
  try {
    const binary = atob(clientSecret);
    secret = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  } catch {
    throw new Error("Akamai EdgeGrid Client Secret must be Base64 encoded.");
  }
  const parsedUrl = new URL(url);
  const timestamp = new Date().toISOString().replace(/[-]|\.\d{3}/g, "").replace("Z", "+0000");
  const nonce = crypto.randomUUID();
  const contentType = headerValue(headers, "content-type");
  const accept = headerValue(headers, "accept");
  const data = [
    method.toUpperCase(),
    contentType,
    accept,
    `${parsedUrl.pathname}${parsedUrl.search}`,
    timestamp,
    nonce,
    accessToken,
    "",
  ].join("\n");
  const signingKey = await hmac("SHA-256", secret, timestamp);
  const signature = bytesToBase64(
    await hmac("SHA-256", signingKey, data),
  );
  setHeader(
    headers,
    "Authorization",
    `EG1-HMAC-SHA256 client_token=${clientToken};access_token=${accessToken};timestamp=${timestamp};nonce=${nonce};signature=${signature}`,
  );
}

export async function applyAuth(
  auth: LegacyAuthConfig | undefined,
  resolve: (value: string) => string,
  url: string,
  method: string,
  body: string | Uint8Array | null,
  headers: Record<string, string>,
): Promise<{ url: string; digest: DigestAuth }> {
  if (!auth || auth.type === "none") return { url, digest: null };

  if (auth.type === "bearer" && auth.bearerToken) {
    setHeader(headers, "Authorization", `Bearer ${resolve(auth.bearerToken)}`);
  } else if (auth.type === "jwtBearer" && auth.jwtToken) {
    setHeader(headers, "Authorization", `Bearer ${resolve(auth.jwtToken)}`);
  } else if (auth.type === "oauth2" && auth.oauth2Token) {
    setHeader(headers, "Authorization", `Bearer ${resolve(auth.oauth2Token)}`);
  } else if (auth.type === "basic") {
    const rawUser = auth.basicUsername ?? auth.username ?? "";
    const rawPass = auth.basicPassword ?? auth.password ?? "";
    if (rawUser || rawPass) {
      setHeader(
        headers,
        "Authorization",
        `Basic ${bytesToBase64(encoder.encode(`${resolve(rawUser)}:${resolve(rawPass)}`))}`,
      );
    }
  } else if (auth.type === "apiKey") {
    const rawKey = auth.apiKeyKey ?? auth.key ?? "";
    const rawValue = auth.apiKeyValue ?? auth.value ?? "";
    if (rawKey && rawValue) {
      const key = resolve(rawKey);
      const value = resolve(rawValue);
      if (auth.apiKeyAddTo === "query" || auth.addTo === "query" || auth.addTo === "queryParams") {
        const fragmentIndex = url.indexOf("#");
        const fragment = fragmentIndex === -1 ? "" : url.slice(fragmentIndex);
        const target = fragmentIndex === -1 ? url : url.slice(0, fragmentIndex);
        url = `${target}${target.includes("?") ? "&" : "?"}${encodeURIComponent(key)}=${encodeURIComponent(value)}${fragment}`;
      } else {
        setHeader(headers, key, value);
      }
    }
  } else if (auth.type === "digest") {
    return {
      url,
      digest: {
        username: resolve(auth.digestUsername || ""),
        password: resolve(auth.digestPassword || ""),
      },
    };
  } else if (auth.type === "oauth1") {
    await signOAuth1(
      {
        ...auth,
        oauth1ConsumerKey: resolve(auth.oauth1ConsumerKey || ""),
        oauth1ConsumerSecret: resolve(auth.oauth1ConsumerSecret || ""),
        oauth1Token: resolve(auth.oauth1Token || ""),
        oauth1TokenSecret: resolve(auth.oauth1TokenSecret || ""),
      },
      url,
      method,
      body,
      headers,
    );
  } else if (auth.type === "hawk") {
    await signHawk(
      {
        ...auth,
        hawkId: resolve(auth.hawkId || ""),
        hawkKey: resolve(auth.hawkKey || ""),
        hawkExt: resolve(auth.hawkExt || ""),
      },
      url,
      method,
      body,
      headers,
    );
  } else if (auth.type === "awsSignature") {
    await signAws(
      {
        ...auth,
        awsAccessKeyId: resolve(auth.awsAccessKeyId || ""),
        awsSecretAccessKey: resolve(auth.awsSecretAccessKey || ""),
        awsSessionToken: resolve(auth.awsSessionToken || ""),
        awsRegion: resolve(auth.awsRegion || ""),
        awsService: resolve(auth.awsService || ""),
      },
      url,
      method,
      body,
      headers,
    );
  } else if (auth.type === "ntlm") {
    const support = typeof window !== "undefined" && !("__TAURI_INTERNALS__" in window)
      ? " Browser requests cannot access the NTLM challenge required to negotiate credentials."
      : " The configured HTTP transport does not implement NTLM challenge negotiation.";
    throw new Error(`NTLM authentication is not supported.${support}`);
  } else if (auth.type === "edgegrid") {
    await signEdgeGrid(
      {
        ...auth,
        edgegridClientToken: resolve(auth.edgegridClientToken || ""),
        edgegridClientSecret: resolve(auth.edgegridClientSecret || ""),
        edgegridAccessToken: resolve(auth.edgegridAccessToken || ""),
      },
      url,
      method,
      headers,
    );
  }

  return { url, digest: null };
}
