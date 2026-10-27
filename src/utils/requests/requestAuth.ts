// Aplica a autenticação de uma requisição salva nos headers/URL, espelhando o envio manual.
export function applyAuth(
  auth: any,
  resolve: (value: string) => string,
  url: string,
  headers: Record<string, string>,
): { url: string; digest: { username: string; password: string } | null } {
  let digest: { username: string; password: string } | null = null;
  if (!auth) return { url, digest };

  if (auth.type === "bearer" && auth.bearerToken) {
    headers.Authorization = `Bearer ${resolve(auth.bearerToken)}`;
  } else if (auth.type === "jwtBearer" && auth.jwtToken) {
    headers.Authorization = `Bearer ${resolve(auth.jwtToken)}`;
  } else if (auth.type === "oauth2" && auth.oauth2Token) {
    headers.Authorization = `Bearer ${resolve(auth.oauth2Token)}`;
  } else if (auth.type === "basic") {
    const rawUser = auth.basicUsername ?? auth.username ?? "";
    const rawPass = auth.basicPassword ?? auth.password ?? "";
    if (rawUser || rawPass) {
      headers.Authorization = `Basic ${btoa(`${resolve(rawUser)}:${resolve(rawPass)}`)}`;
    }
  } else if (auth.type === "apiKey") {
    const rawKey = auth.apiKeyKey ?? auth.key ?? "";
    const rawValue = auth.apiKeyValue ?? auth.value ?? "";
    const addTo = auth.apiKeyAddTo ?? auth.addTo ?? "header";
    if (rawKey && rawValue) {
      const key = resolve(rawKey);
      const value = resolve(rawValue);
      if (addTo === "query" || addTo === "queryParams") {
        url += `${url.includes("?") ? "&" : "?"}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
      } else {
        headers[key] = value;
      }
    }
  } else if (auth.type === "digest") {
    digest = {
      username: resolve(auth.digestUsername || ""),
      password: resolve(auth.digestPassword || ""),
    };
  }

  return { url, digest };
}
