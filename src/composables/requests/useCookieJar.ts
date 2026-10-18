import { computed, ref, watch } from "vue";

const STORAGE_KEY = "carteiro_cookie_jar";

export interface ManagedCookie {
  id: string;
  name: string;
  value: string;
  domain: string;
  path: string;
  expiresAt: number | null;
  secure: boolean;
  httpOnly: boolean;
  sameSite: "Strict" | "Lax" | "None" | "";
  hostOnly: boolean;
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
}

function loadCookies(): ManagedCookie[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const cookies = ref<ManagedCookie[]>(loadCookies());

watch(
  cookies,
  (value) => localStorage.setItem(STORAGE_KEY, JSON.stringify(value)),
  { deep: true },
);

function defaultCookiePath(requestPath: string) {
  if (!requestPath.startsWith("/") || requestPath === "/") return "/";
  const lastSlash = requestPath.lastIndexOf("/");
  return lastSlash <= 0 ? "/" : requestPath.slice(0, lastSlash);
}

function cookieId(name: string, domain: string, path: string) {
  return `${domain}|${path}|${name}`;
}

function normalizedCookie(cookie: Partial<ManagedCookie>): ManagedCookie {
  const now = Date.now();
  const domain = (cookie.domain || "").trim().replace(/^\./, "").toLowerCase();
  const path = cookie.path?.startsWith("/") ? cookie.path : "/";
  const name = cookie.name?.trim() || "";
  return {
    id: cookieId(name, domain, path),
    name,
    value: cookie.value ?? "",
    domain,
    path,
    expiresAt: cookie.expiresAt ?? null,
    secure: Boolean(cookie.secure),
    httpOnly: Boolean(cookie.httpOnly),
    sameSite: cookie.sameSite || "",
    hostOnly: cookie.hostOnly ?? true,
    enabled: cookie.enabled ?? true,
    createdAt: cookie.createdAt ?? now,
    updatedAt: now,
  };
}

function domainMatches(cookie: ManagedCookie, hostname: string) {
  return cookie.hostOnly
    ? hostname === cookie.domain
    : hostname === cookie.domain || hostname.endsWith(`.${cookie.domain}`);
}

function pathMatches(cookiePath: string, requestPath: string) {
  if (cookiePath === requestPath) return true;
  if (!requestPath.startsWith(cookiePath)) return false;
  return cookiePath.endsWith("/") || requestPath[cookiePath.length] === "/";
}

function parseSetCookie(header: string, requestUrl: URL) {
  const [pair, ...rawAttributes] = header.split(";");
  const delimiter = pair.indexOf("=");
  if (delimiter <= 0) return null;

  const name = pair.slice(0, delimiter).trim();
  if (!name) return null;
  const cookie: Partial<ManagedCookie> = {
    name,
    value: pair.slice(delimiter + 1).trim(),
    domain: requestUrl.hostname.toLowerCase(),
    path: defaultCookiePath(requestUrl.pathname),
    hostOnly: true,
    enabled: true,
    secure: false,
    httpOnly: false,
    sameSite: "",
    expiresAt: null,
  };
  let maxAge: number | null = null;

  for (const rawAttribute of rawAttributes) {
    const [rawName, ...rawValue] = rawAttribute.trim().split("=");
    const attribute = rawName.toLowerCase();
    const value = rawValue.join("=").trim();

    if (attribute === "domain" && value) {
      cookie.domain = value.replace(/^\./, "").toLowerCase();
      cookie.hostOnly = false;
    } else if (attribute === "path" && value.startsWith("/")) {
      cookie.path = value;
    } else if (attribute === "expires" && value) {
      const timestamp = Date.parse(value);
      if (!Number.isNaN(timestamp)) cookie.expiresAt = timestamp;
    } else if (attribute === "max-age" && /^-?\d+$/.test(value)) {
      maxAge = Number(value);
    } else if (attribute === "secure") {
      cookie.secure = true;
    } else if (attribute === "httponly") {
      cookie.httpOnly = true;
    } else if (attribute === "samesite") {
      const sameSite = value.toLowerCase();
      if (["strict", "lax", "none"].includes(sameSite)) {
        cookie.sameSite = (sameSite[0].toUpperCase() +
          sameSite.slice(1)) as ManagedCookie["sameSite"];
      }
    }
  }

  if (
    !domainMatches(normalizedCookie(cookie), requestUrl.hostname.toLowerCase())
  ) {
    return null;
  }

  if (maxAge !== null) {
    cookie.expiresAt = maxAge <= 0 ? 0 : Date.now() + maxAge * 1000;
  }

  return normalizedCookie(cookie);
}

export function useCookieJar() {
  const domains = computed(() =>
    [...new Set(cookies.value.map((cookie) => cookie.domain))].sort(),
  );

  function getCookiesForUrl(rawUrl: string) {
    let url: URL;
    try {
      url = new URL(rawUrl);
    } catch {
      return [] as ManagedCookie[];
    }

    const now = Date.now();
    return cookies.value
      .filter(
        (cookie) =>
          cookie.enabled &&
          (!cookie.expiresAt || cookie.expiresAt > now) &&
          (!cookie.secure || url.protocol === "https:") &&
          domainMatches(cookie, url.hostname.toLowerCase()) &&
          pathMatches(cookie.path, url.pathname || "/"),
      )
      .sort((left, right) => right.path.length - left.path.length);
  }

  function addOrUpdateCookie(input: Partial<ManagedCookie>) {
    const cookie = normalizedCookie(input);
    if (!cookie.name || !cookie.domain) return;
    const index = cookies.value.findIndex((item) => item.id === cookie.id);
    if (index === -1) cookies.value.push(cookie);
    else {
      cookie.createdAt = cookies.value[index].createdAt;
      cookies.value[index] = cookie;
    }
  }

  function removeCookie(id: string) {
    cookies.value = cookies.value.filter((cookie) => cookie.id !== id);
  }

  function removeDomain(domain: string) {
    cookies.value = cookies.value.filter((cookie) => cookie.domain !== domain);
  }

  function captureSetCookies(headers: string[], rawUrl: string) {
    let requestUrl: URL;
    try {
      requestUrl = new URL(rawUrl);
    } catch {
      return;
    }

    for (const header of headers) {
      const cookie = parseSetCookie(header, requestUrl);
      if (!cookie) continue;
      const existingIndex = cookies.value.findIndex(
        (item) => item.id === cookie.id,
      );
      if (cookie.expiresAt === 0) {
        if (existingIndex !== -1) cookies.value.splice(existingIndex, 1);
      } else if (existingIndex === -1) {
        cookies.value.push(cookie);
      } else {
        cookie.createdAt = cookies.value[existingIndex].createdAt;
        cookies.value[existingIndex] = cookie;
      }
    }
  }

  function captureResponseCookies(
    responseHeaders: Record<string, string>,
    setCookies: string[] | undefined,
    rawUrl: string,
  ) {
    const cookiesFromHeaders = Object.entries(responseHeaders || {})
      .filter(([name]) => name.toLowerCase() === "set-cookie")
      .map(([, value]) => value);
    captureSetCookies(
      setCookies?.length ? setCookies : cookiesFromHeaders,
      rawUrl,
    );
  }

  function addCookieHeader(rawUrl: string, headers: Record<string, string>) {
    const jarCookies = getCookiesForUrl(rawUrl);
    if (!jarCookies.length) return;

    const existingKey = Object.keys(headers).find(
      (key) => key.toLowerCase() === "cookie",
    );
    const explicit = (existingKey ? headers[existingKey] : "")
      .split(";")
      .map((pair) => pair.trim())
      .filter(Boolean);
    const explicitNames = new Set(
      explicit.map((pair) => pair.slice(0, pair.indexOf("=")).trim()),
    );
    const automatic = jarCookies
      .filter((cookie) => !explicitNames.has(cookie.name))
      .map((cookie) => `${cookie.name}=${cookie.value}`);
    const merged = [...explicit, ...automatic].join("; ");

    if (existingKey) delete headers[existingKey];
    if (merged) headers.Cookie = merged;
  }

  return {
    cookies,
    domains,
    getCookiesForUrl,
    addOrUpdateCookie,
    removeCookie,
    removeDomain,
    captureSetCookies,
    captureResponseCookies,
    addCookieHeader,
  };
}
