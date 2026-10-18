import { ref } from "vue";

export type HttpVersion = "1.1" | "2";
export type ProxyProtocol = "http" | "https" | "socks5";

export interface ProxyProfile {
  id: string;
  name: string;
  url: string;
  username: string;
  useAuthentication: boolean;
  hasSavedPassword: boolean;
}

export interface CertificateProfile {
  id: string;
  name: string;
  caCertificatePaths: string[];
  clientCertificatePath: string;
  clientPrivateKeyPath: string;
}

export interface RequestSettings {
  httpVersion: HttpVersion;
  requestTimeoutMs: number;
  maxResponseSizeMb: number;
  verifySslCertificate: boolean;
  proxyProfiles: ProxyProfile[];
  activeProxyId: string | null;
  certificateProfiles: CertificateProfile[];
  activeCertificateId: string | null;
}

const STORAGE_KEY = "carteiro-request-settings";

const defaults: RequestSettings = {
  httpVersion: "2",
  requestTimeoutMs: 30_000,
  maxResponseSizeMb: 0,
  verifySslCertificate: true,
  proxyProfiles: [],
  activeProxyId: null,
  certificateProfiles: [],
  activeCertificateId: null,
};

function isProxyProfile(value: unknown): value is ProxyProfile {
  if (!value || typeof value !== "object") return false;
  const profile = value as Partial<ProxyProfile>;
  return (
    typeof profile.id === "string" &&
    typeof profile.name === "string" &&
    typeof profile.url === "string" &&
    typeof profile.username === "string" &&
    typeof profile.useAuthentication === "boolean" &&
    typeof profile.hasSavedPassword === "boolean"
  );
}

function isCertificateProfile(value: unknown): value is CertificateProfile {
  if (!value || typeof value !== "object") return false;
  const profile = value as Partial<CertificateProfile>;
  return (
    typeof profile.id === "string" &&
    typeof profile.name === "string" &&
    Array.isArray(profile.caCertificatePaths) &&
    profile.caCertificatePaths.every((path) => typeof path === "string") &&
    typeof profile.clientCertificatePath === "string" &&
    typeof profile.clientPrivateKeyPath === "string"
  );
}

function readSettings(): RequestSettings {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return { ...defaults };

    const parsed: unknown = JSON.parse(stored);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      console.warn("Saved request settings have an invalid format; defaults were restored.");
      return { ...defaults };
    }

    const saved = parsed as Partial<RequestSettings>;
    const hasInvalidSavedValue =
      ("httpVersion" in saved &&
        saved.httpVersion !== "1.1" &&
        saved.httpVersion !== "2") ||
      ("requestTimeoutMs" in saved &&
        (typeof saved.requestTimeoutMs !== "number" ||
          !Number.isSafeInteger(saved.requestTimeoutMs) ||
          saved.requestTimeoutMs < 0)) ||
      ("maxResponseSizeMb" in saved &&
        (typeof saved.maxResponseSizeMb !== "number" ||
          !Number.isSafeInteger(saved.maxResponseSizeMb) ||
          saved.maxResponseSizeMb < 0)) ||
      ("verifySslCertificate" in saved &&
        typeof saved.verifySslCertificate !== "boolean");
    if (hasInvalidSavedValue) {
      console.warn("Saved request settings contain invalid values; defaults were restored for those values.");
    }

    const proxyProfiles = Array.isArray(saved.proxyProfiles)
      ? saved.proxyProfiles.filter(isProxyProfile)
      : [];
    const certificateProfiles = Array.isArray(saved.certificateProfiles)
      ? saved.certificateProfiles.filter(isCertificateProfile)
      : [];
    if (
      ("proxyProfiles" in saved &&
        (!Array.isArray(saved.proxyProfiles) ||
          saved.proxyProfiles.length !== proxyProfiles.length)) ||
      ("certificateProfiles" in saved &&
        (!Array.isArray(saved.certificateProfiles) ||
          saved.certificateProfiles.length !== certificateProfiles.length))
    ) {
      console.warn(
        "Saved proxy or certificate settings contain invalid profiles; invalid profiles were skipped.",
      );
    }
    const activeProxyId =
      typeof saved.activeProxyId === "string" &&
      proxyProfiles.some((profile) => profile.id === saved.activeProxyId)
        ? saved.activeProxyId
        : null;
    const activeCertificateId =
      typeof saved.activeCertificateId === "string" &&
      certificateProfiles.some((profile) => profile.id === saved.activeCertificateId)
        ? saved.activeCertificateId
        : null;
    if (
      (saved.activeProxyId && activeProxyId === null) ||
      (saved.activeCertificateId && activeCertificateId === null)
    ) {
      console.warn(
        "A saved proxy or certificate selection no longer exists; the selection was cleared.",
      );
    }

    return {
      httpVersion: saved.httpVersion === "1.1" ? "1.1" : defaults.httpVersion,
      requestTimeoutMs:
        typeof saved.requestTimeoutMs === "number" &&
        Number.isSafeInteger(saved.requestTimeoutMs) &&
        saved.requestTimeoutMs >= 0
          ? saved.requestTimeoutMs
          : defaults.requestTimeoutMs,
      maxResponseSizeMb:
        typeof saved.maxResponseSizeMb === "number" &&
        Number.isSafeInteger(saved.maxResponseSizeMb) &&
        saved.maxResponseSizeMb >= 0
          ? saved.maxResponseSizeMb
          : defaults.maxResponseSizeMb,
      verifySslCertificate:
        typeof saved.verifySslCertificate === "boolean"
          ? saved.verifySslCertificate
          : defaults.verifySslCertificate,
      proxyProfiles,
      activeProxyId,
      certificateProfiles,
      activeCertificateId,
    };
  } catch (error) {
    console.error("Unable to read request settings.", error);
    return { ...defaults };
  }
}

const settings = ref<RequestSettings>(readSettings());

function updateRequestSettings(changes: Partial<RequestSettings>) {
  const next = { ...settings.value, ...changes };

  if (next.httpVersion !== "1.1" && next.httpVersion !== "2") {
    throw new Error(`Unsupported HTTP version: ${next.httpVersion}`);
  }
  if (
    !Number.isSafeInteger(next.requestTimeoutMs) ||
    next.requestTimeoutMs < 0 ||
    !Number.isSafeInteger(next.maxResponseSizeMb) ||
    next.maxResponseSizeMb < 0
  ) {
    throw new Error("Request timeout and response size must be non-negative numbers.");
  }
  if (
    !next.proxyProfiles.every(isProxyProfile) ||
    !next.certificateProfiles.every(isCertificateProfile)
  ) {
    throw new Error("Invalid proxy or certificate profile.");
  }
  if (
    next.activeProxyId &&
    !next.proxyProfiles.some((profile) => profile.id === next.activeProxyId)
  ) {
    throw new Error("The selected proxy profile does not exist.");
  }
  if (
    next.activeCertificateId &&
    !next.certificateProfiles.some(
      (profile) => profile.id === next.activeCertificateId,
    )
  ) {
    throw new Error("The selected certificate profile does not exist.");
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch (error) {
    console.error("Unable to save request settings.", error);
    throw error;
  }
  settings.value = next;
}

export function useRequestSettings() {
  return {
    requestSettings: settings,
    updateRequestSettings,
  };
}
