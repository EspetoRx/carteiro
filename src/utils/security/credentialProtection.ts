const SENSITIVE_NAME =
  /(?:password|passwd|secret|token|api[_-]?key|access[_-]?key|private[_-]?key|authorization|cookie|credential)/i;
const EMBEDDED_SECRET_ASSIGNMENT =
  /((?:["']?)(?:password|passwd|secret|token|api[_-]?key|authorization|cookie|credential)(?:["']?\s*[:=]\s*))("[^"]*"|'[^']*'|[^,\r\n;&}]+)/gi;
const XML_SECRET_ELEMENT =
  /(<((?:[\w.-]+:)?(?:password|passwd|secret|token|api[_-]?key|authorization|cookie|credential))\b[^>]*>)[^<]+(<\/\2\s*>)/gi;
const XML_SECRET_ATTRIBUTE =
  /((?:password|passwd|secret|token|api[_-]?key|authorization|cookie|credential)\s*=\s*)(["'])[^"']*\2/gi;
const REDACTED_VALUE = "";

function isSensitiveField(name: string) {
  return name !== "secretRef" && SENSITIVE_NAME.test(name);
}

export interface CredentialFinding {
  path: string;
  field: string;
}

function isSecretPairValue(
  key: string,
  parent: Record<string, unknown>,
): boolean {
  if (key !== "value") return false;
  const name = parent.key ?? parent.name;
  return (
    (typeof name === "string" && isSensitiveField(name)) ||
    parent.show === false ||
    parent.secret === true ||
    parent.isSecret === true
  );
}

function hasSecretUrlParts(value: string) {
  try {
    const url = new URL(value);
    return (
      Boolean(url.username || url.password) ||
      [...url.searchParams.keys()].some(
        (key) =>
          isSensitiveField(key) &&
          url.searchParams.getAll(key).some((part) => part.length > 0),
      )
    );
  } catch {
    return false;
  }
}

function isAbsoluteUrl(value: string) {
  try {
    const url = new URL(value);
    return Boolean(url.protocol && url.hostname);
  } catch {
    return false;
  }
}

function redactUrl(value: string): string {
  try {
    const url = new URL(value);
    if (url.username || url.password) {
      url.username = REDACTED_VALUE;
      url.password = REDACTED_VALUE;
    }
    for (const key of [...url.searchParams.keys()]) {
      if (isSensitiveField(key)) url.searchParams.set(key, REDACTED_VALUE);
    }
    return url.toString();
  } catch {
    return value;
  }
}

function redactEmbeddedCredentials(value: string) {
  return value
    .replace(XML_SECRET_ELEMENT, "$1$3")
    .replace(XML_SECRET_ATTRIBUTE, "$1$2$2")
    .replace(
    EMBEDDED_SECRET_ASSIGNMENT,
    (_match, prefix: string, credential: string) =>
      `${prefix}${credential.startsWith('"') ? '""' : credential.startsWith("'") ? "''" : ""}`,
    );
}

function embeddedCredentialFields(value: string) {
  const fields = new Set<string>();
  const assignmentPattern =
    /["']?((?:password|passwd|secret|token|api[_-]?key|authorization|cookie|credential))["']?\s*[:=]/gi;
  const elementPattern =
    /<((?:[\w.-]+:)?(?:password|passwd|secret|token|api[_-]?key|authorization|cookie|credential))\b/gi;
  const attributePattern =
    /\b((?:password|passwd|secret|token|api[_-]?key|authorization|cookie|credential))\s*=\s*["']/gi;
  for (const match of value.matchAll(assignmentPattern)) fields.add(match[1]);
  for (const match of value.matchAll(elementPattern)) fields.add(match[1]);
  for (const match of value.matchAll(attributePattern)) fields.add(match[1]);
  return [...fields];
}

function redactString(value: string): string {
  if (hasSecretUrlParts(value)) return redactUrl(value);

  const trimmed = value.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      return JSON.stringify(redactCredentialValues(JSON.parse(value)));
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
  }

  if (value.includes("=") && !/\s/.test(value)) {
    const params = new URLSearchParams(value);
    let changed = false;
    for (const key of [...params.keys()]) {
      if (!isSensitiveField(key)) continue;
      params.set(key, REDACTED_VALUE);
      changed = true;
    }
    if (changed) return params.toString();
  }

  return redactEmbeddedCredentials(value);
}

export function findCredentialValues(
  value: unknown,
  path = "$",
): CredentialFinding[] {
  const findings: CredentialFinding[] = [];

  function visit(current: unknown, currentPath: string) {
    if (typeof current === "string") {
      if (hasSecretUrlParts(current)) {
        findings.push({ path: currentPath, field: "URL credentials" });
      } else if (current.trim().startsWith("{") || current.trim().startsWith("[")) {
        try {
          findings.push(
            ...findCredentialValues(JSON.parse(current), currentPath),
          );
        } catch {
          for (const field of embeddedCredentialFields(current)) {
            findings.push({ path: currentPath, field });
          }
        }
      } else if (!isAbsoluteUrl(current)) {
        for (const field of embeddedCredentialFields(current)) {
          findings.push({ path: currentPath, field });
        }
      }
      return;
    }

    if (Array.isArray(current)) {
      current.forEach((item, index) => visit(item, `${currentPath}[${index}]`));
      return;
    }
    if (!current || typeof current !== "object") return;

    const record = current as Record<string, unknown>;
    for (const [key, child] of Object.entries(record)) {
      const childPath = `${currentPath}.${key}`;
      if (isSensitiveField(key) || isSecretPairValue(key, record)) {
        if (typeof child === "string" && child.length > 0) {
          findings.push({ path: childPath, field: key });
        } else if (child && typeof child === "object") {
          visit(child, childPath);
        }
        continue;
      }
      visit(child, childPath);
    }
  }

  visit(value, path);
  return findings;
}

export function redactCredentialValues<T>(value: T): T {
  function redact(current: unknown): unknown {
    if (typeof current === "string") return redactString(current);
    if (Array.isArray(current)) return current.map((item) => redact(item));
    if (!current || typeof current !== "object") return current;

    const record = current as Record<string, unknown>;
    const result: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(record)) {
      if (isSensitiveField(key) || isSecretPairValue(key, record)) {
        result[key] = typeof child === "string" ? REDACTED_VALUE : redact(child);
      } else {
        result[key] = redact(child);
      }
    }
    return result;
  }

  return redact(value) as T;
}
