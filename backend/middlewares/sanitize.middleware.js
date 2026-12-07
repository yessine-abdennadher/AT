/**
 * Middleware défensif anti-injection d'opérateurs NoSQL ($gt, $ne, $where, clés avec '.').
 * Nettoie récursivement req.body, req.query et req.params en place.
 */
const sanitizeObjectInPlace = (target) => {
  if (!target || typeof target !== "object") return;
  if (Array.isArray(target)) {
    for (const item of target) {
      sanitizeObjectInPlace(item);
    }
    return;
  }

  for (const key of Object.keys(target)) {
    if (key.startsWith("$") || key.includes(".") || key === "__proto__" || key === "constructor" || key === "prototype") {
      delete target[key];
      continue;
    }
    sanitizeObjectInPlace(target[key]);
  }
};

export const noSqlSanitize = (req, res, next) => {
  if (req.body && typeof req.body === "object") sanitizeObjectInPlace(req.body);
  if (req.query && typeof req.query === "object") sanitizeObjectInPlace(req.query);
  if (req.params && typeof req.params === "object") sanitizeObjectInPlace(req.params);
  next();
};
