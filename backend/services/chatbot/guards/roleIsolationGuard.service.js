/**
 * Expressions ou données réservées exclusivement aux rôles Partenaire et Administrateur.
 */
const RESTRICTED_PARTNER_PATTERNS = [
  /\bcommission_rate\b/gi,
  /\bpartner_margin\b/gi,
  /\bsubscription_tier\b/gi,
  /\badmin_dashboard\b/gi,
  /\bpartner_internal_id\b/gi,
  /\bca_chiffre_affaires\b/gi,
  /\brevenu_net\b/gi,
];

/**
 * Garantit l'isolation stricte des rôles : un utilisateur Explorateur ne doit
 * jamais recevoir de métriques ou secrets d'administration / partenariat.
 *
 * @param {string} text
 * @param {string} [role="explorer"] Rôle du demandeur ("explorer" | "partner" | "admin")
 * @returns {{ text: string, flagged: boolean }}
 */
export function roleIsolationGuard(text, role = "explorer") {
  if (typeof text !== "string") return { text: "", flagged: false };
  if (role === "admin" || role === "partner") {
    return { text, flagged: false };
  }

  let flagged = false;
  let cleaned = text;

  for (const pattern of RESTRICTED_PARTNER_PATTERNS) {
    if (pattern.test(cleaned)) {
      flagged = true;
      cleaned = cleaned.replace(pattern, "[information restreinte]");
    }
  }

  return { text: cleaned, flagged };
}

