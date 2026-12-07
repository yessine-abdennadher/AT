import express from "express";
import { trackEvent } from "../controllers/telemetry.controller.js";
import { optionalAuth } from "../middlewares/auth.middleware.js";
import { telemetryLimiter } from "../middlewares/rateLimit.middleware.js";

const router = express.Router();

router.post("/track", telemetryLimiter, optionalAuth, trackEvent);

export default router;
