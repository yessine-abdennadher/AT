import express from "express";
import { protect, authorize } from "../middlewares/auth.middleware.js";
import { getPushQuota, sendPartnerPushCampaign } from "../controllers/partnerPush.controller.js";

const router = express.Router();

// Toutes les routes partenaires nécessitent une authentification et un rôle 'partner' ou 'admin'
const requirePartnerOrAdmin = [protect, authorize("partner", "admin")];

// Consultation des quotas mensuels et de l'historique des campagnes push
router.get("/campaigns/push/quota", requirePartnerOrAdmin, getPushQuota);

// Diffusion d'une nouvelle notification push ciblée (2/mois Pro, 10/mois Premium)
router.post("/campaigns/push", requirePartnerOrAdmin, sendPartnerPushCampaign);

export default router;
