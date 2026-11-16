import mongoose from "mongoose";

const activityInteractionSchema = new mongoose.Schema(
  {
    activityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Activity",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ["view", "whatsapp_click", "phone_click", "maps_click"],
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    userHash: {
      type: String,
      default: "",
      index: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

// Index composé pour l'agrégation glissante des 30 jours
activityInteractionSchema.index({ activityId: 1, type: 1, createdAt: -1 });

// Index composé pour la déduplication anti-spam (cooldown)
activityInteractionSchema.index({ userHash: 1, activityId: 1, type: 1, createdAt: -1 });

// Index TTL de 90 jours (7 776 000 secondes) pour purger automatiquement les vieux logs
activityInteractionSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7776000 });

export const ActivityInteraction = mongoose.model("ActivityInteraction", activityInteractionSchema);
