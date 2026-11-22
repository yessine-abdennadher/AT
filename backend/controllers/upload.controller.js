import * as uploadService from "../services/upload.service.js";

// @desc    Obtenir les paramètres signés pour un upload direct (Zero-RAM Cloudinary Direct Upload)
// @route   POST /api/upload/sign
// @access  Private (Connecté)
export const getUploadSignature = async (req, res, next) => {
  try {
    const { folder = "activities" } = req.body || {};
    const signData = uploadService.generateUploadSignature(folder);
    res.json({
      success: true,
      ...signData,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Supprimer une image (Cloudinary ou local)
// @route   DELETE /api/upload/image
// @access  Private (Connecté)
export const deleteImage = async (req, res, next) => {
  try {
    const { url } = req.body;
    if (!url || typeof url !== "string") {
      return res.status(400).json({ success: false, message: "URL d'image requise." });
    }
    const success = await uploadService.deleteImageByUrl(url);
    res.json({
      success: true,
      message: success ? "Image supprimée avec succès." : "Image introuvable ou déjà supprimée.",
    });
  } catch (error) {
    next(error);
  }
};
// @route   POST /api/upload/image
// @access  Private (Connecté)
export const uploadImage = async (req, res, next) => {
  try {
    const host = req.get("host") || "localhost:5000";
    const file = req.file || (Array.isArray(req.files) ? req.files[0] : null);
    const result = await uploadService.processImageUpload(req.body, host, req.user, file);

    res.status(201).json({
      success: true,
      message: "Image uploadée avec succès.",
      url: result.url,
      provider: result.provider,
    });
  } catch (error) {
    next(error);
  }
};
