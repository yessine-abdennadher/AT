import express from "express";
import {
  getNotifications,
  markAsRead,
  markAllRead,
  deleteNotif,
} from "../controllers/notification.controller.js";
import { protect } from "../middlewares/auth.middleware.js";

const router = express.Router();

// Récupérer les notifications selon le rôle et l'utilisateur
router.get("/", protect, getNotifications);

// Marquer une notification comme lue
router.patch("/:id/read", protect, markAsRead);

// Marquer toutes les notifications comme lues
router.patch("/read-all", protect, markAllRead);

// Supprimer une notification
router.delete("/:id", protect, deleteNotif);

export default router;
