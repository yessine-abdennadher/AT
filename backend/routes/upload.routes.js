import express from "express";
import multer from "multer";
import { uploadImage, deleteImage, getUploadSignature } from "../controllers/upload.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { uploadLimiter } from "../middlewares/rateLimit.middleware.js";

const router = express.Router();

// Configuration Multer en mémoire (5 Mo max, formats d'image JPG/PNG/WEBP stricts)
const uploadMultipart = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 Mo maximum
  },
  fileFilter: (req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/jpg"];
    if (allowed.includes(file.mimetype?.toLowerCase())) {
      cb(null, true);
    } else {
      const err = new Error("Format d'image non supporté (seuls JPG, PNG et WEBP sont acceptés).");
      err.statusCode = 400;
      cb(err, false);
    }
  },
});

const handleMultipartUpload = (req, res, next) => {
  if (req.is("multipart/form-data")) {
    return uploadMultipart.any()(req, res, (err) => {
      if (err) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(413).json({ success: false, message: "L’image doit faire 5 Mo maximum." });
        }
        return res.status(err.statusCode || 400).json({ success: false, message: err.message });
      }
      next();
    });
  }
  next();
};

// Route protégée : signature pour upload direct Cloudinary (Zéro transit RAM)
router.post("/sign", protect, uploadLimiter, getUploadSignature);

// Route protégée : upload via multipart/form-data direct OU JSON base64
router.post("/image", protect, uploadLimiter, handleMultipartUpload, uploadImage);

// Route protégée : suppression d'image (Cloudinary ou local)
router.delete("/image", protect, deleteImage);

export default router;
