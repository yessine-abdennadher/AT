import express from "express";
import { protect, authorize } from "../middlewares/auth.middleware.js";
import { otpVerifyLimiter } from "../middlewares/rateLimit.middleware.js";
import {
  getMyCards,
  getActivityCard,
  stampCard,
  redeemReward,
  updateLoyaltyProgram,
  partnerStampCustomer,
} from "../controllers/loyalty.controller.js";

const router = express.Router();

// Client endpoints
router.get("/my-cards", protect, getMyCards);
router.get("/activity/:activityId", protect, getActivityCard);
router.post("/stamp", protect, otpVerifyLimiter, stampCard);
router.post("/redeem", protect, otpVerifyLimiter, redeemReward);

// Partner configuration & stamping endpoints
router.patch("/partner/:id", protect, authorize("admin", "partner"), updateLoyaltyProgram);
router.post("/partner/stamp-customer", protect, authorize("admin", "partner"), partnerStampCustomer);

export default router;
