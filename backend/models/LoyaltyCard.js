import mongoose from "mongoose";

const loyaltyCardSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    activity: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Activity",
      required: true,
    },
    stampsCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalVisits: {
      type: Number,
      default: 0,
      min: 0,
    },
    rewardsRedeemed: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastStampAt: {
      type: Date,
      default: null,
    },
    history: [
      {
        date: { type: Date, default: Date.now },
        action: { type: String, enum: ["stamp", "redeem"], required: true },
        note: { type: String, default: "" },
      },
    ],
  },
  { timestamps: true }
);

loyaltyCardSchema.index({ user: 1, activity: 1 }, { unique: true });

export const LoyaltyCard = mongoose.model("LoyaltyCard", loyaltyCardSchema);
