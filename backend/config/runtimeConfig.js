const DEVELOPMENT_ORIGINS = [
  "http://localhost:5173", "http://localhost:4173", "http://localhost:8081", "http://localhost:8082",
];

export const parseAllowedOrigins = ({ nodeEnv = "development", corsOrigin = "" } = {}) => {
  const raw = String(corsOrigin || "").trim();
  if (!raw) {
    if (nodeEnv === "production") throw new Error("CORS_ORIGIN est obligatoire en production.");
    return DEVELOPMENT_ORIGINS;
  }
  const origins = raw.split(",").map((item) => item.trim());
  if (origins.some((origin) => !origin)) throw new Error("CORS_ORIGIN contient une origine vide.");
  return origins.map((origin) => {
    let parsed;
    try { parsed = new URL(origin); } catch { throw new Error(`Origine CORS invalide : ${origin}`); }
    if (nodeEnv === "production" && parsed.protocol !== "https:") {
      throw new Error(`CORS_ORIGIN doit utiliser HTTPS en production : ${origin}`);
    }
    if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password ||
      parsed.pathname !== "/" || parsed.search || parsed.hash || parsed.origin === "null") {
      throw new Error(`CORS_ORIGIN doit contenir uniquement des origines HTTP(S) : ${origin}`);
    }
    return parsed.origin;
  });
};

export const parseTrustProxyHops = (raw, nodeEnv = process.env.NODE_ENV) => {
  if (raw === undefined || raw === null || String(raw).trim() === "") {
    if (nodeEnv === "production") return 1;
    return undefined;
  }
  const value = String(raw).trim();
  const hops = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(hops) || hops > 5) {
    throw new Error("TRUST_PROXY_HOPS doit être un entier compris entre 0 et 5.");
  }
  return hops;
};

export const resolveMongoUri = ({ nodeEnv = "development", mongoUri = "" } = {}) => {
  const configured = String(mongoUri || "").trim();
  if (configured) return configured;
  if (nodeEnv === "production") throw new Error("MONGODB_URI est obligatoire en production.");
  return "mongodb://127.0.0.1:27017/activitytn_db";
};

/**
 * Résout de façon sécurisée l'URL de base publique du serveur.
 * Immunisé contre l'empoisonnement d'en-tête (Host Header Poisoning / Injection).
 */
export const resolveServerBaseUrl = (reqHost = "", env = process.env) => {
  // 1. Priorité absolue : URL canonique d'environnement explicite
  const configuredUrl = env.APP_URL?.trim() || env.SERVER_URL?.trim();
  if (configuredUrl) {
    return configuredUrl.replace(/\/+$/, "");
  }

  const defaultPort = env.PORT || "5000";
  const defaultHost = `localhost:${defaultPort}`;
  const rawHost = String(reqHost || "").trim().toLowerCase();

  const hostMatch = rawHost.match(/^([a-z0-9.-]+)(?::(\d{1,5}))?$/);
  const protocol = env.NODE_ENV === "production" ? "https" : "http";

  if (!hostMatch) {
    return `${protocol}://${defaultHost}`;
  }

  const hostname = hostMatch[1];
  const port = hostMatch[2];
  if (port && (Number(port) < 1 || Number(port) > 65535)) {
    return `${protocol}://${defaultHost}`;
  }

  const isLocalOrLan = (h) => {
    return (
      h === "localhost" ||
      h === "127.0.0.1" ||
      h === "::1" ||
      /^192\.168\.\d{1,3}\.\d{1,3}$/.test(h) ||
      /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h) ||
      /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(h)
    );
  };

  const allowedHosts = (env.ALLOWED_HOSTS || "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  const isExplicitlyAllowed = allowedHosts.includes(hostname) || allowedHosts.includes(rawHost);

  let trustedHost = defaultHost;
  const isProduction = env.NODE_ENV === "production";

  if (isProduction) {
    if (isExplicitlyAllowed) {
      trustedHost = rawHost;
    } else if (allowedHosts.length > 0) {
      trustedHost = allowedHosts[0];
    }
  } else {
    if (isLocalOrLan(hostname) || isExplicitlyAllowed) {
      trustedHost = rawHost;
    }
  }

  return `${protocol}://${trustedHost}`;
};
