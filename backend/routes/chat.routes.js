import express from "express";
import { getOrCreateSession, sendMessage, getHistory, submitFeedback } from "../controllers/chat.controller.js";
import { chatLimiter, chatSessionLimiter } from "../middlewares/rateLimit.middleware.js";
import { optionalAuth } from "../middlewares/auth.middleware.js";

const router = express.Router();

router.post("/session", optionalAuth, chatSessionLimiter, getOrCreateSession);
router.post("/send", optionalAuth, chatLimiter, sendMessage);
router.get("/history/:sessionId", optionalAuth, chatLimiter, getHistory);
router.post("/feedback", optionalAuth, chatLimiter, submitFeedback);

export default router;
