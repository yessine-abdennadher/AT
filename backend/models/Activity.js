import mongoose from "mongoose";

const HTTP_URL_REGEX = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;
const httpUrlValidator = {
  validator: (v) => !v || HTTP_URL_REGEX.test(v),
  message: "L'URL de l'image doit être une URL HTTP(S) valide.",
};

const activitySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Le nom de l'activité est obligatoire"],
      trim: true,
    },
    nameAr: { type: String, trim: true },
    nameFr: { type: String, trim: true },
    nameEn: { type: String, trim: true },
    category: {
      type: String,
      required: [true, "La catégorie est obligatoire"],
      enum: ["fun", "sport", "couple", "friends", "outdoor", "food", "creative"],
      default: "fun",
    },
    type: {
      type: String,
      enum: ["activity", "restaurant", "cafe", "other"],
      default: "activity",
    },
    city: {
      type: String,
      required: [true, "La ville est obligatoire"],
      trim: true,
    },
    cityAr: { type: String, trim: true },
    cityFr: { type: String, trim: true },
    cityEn: { type: String, trim: true },
    locationName: {
      type: String,
      required: true,
    },
    locationNameAr: { type: String, trim: true },
    locationNameFr: { type: String, trim: true },
    locationNameEn: { type: String, trim: true },
    address: {
      type: String,
      default: "",
    },
    phone: {
      type: String,
      default: "",
      trim: true,
    },
    whatsapp: {
      type: String,
      default: "",
      trim: true,
    },
    description: {
      type: String,
      required: true,
    },
    descriptionAr: { type: String, trim: true },
    descriptionFr: { type: String, trim: true },
    descriptionEn: { type: String, trim: true },
    badgeAr: { type: String, default: "" },
    badgeFr: { type: String, default: "" },
    badgeEn: { type: String, default: "" },
    translations: {
      ar: {
        name: { type: String },
        description: { type: String },
        locationName: { type: String },
        city: { type: String },
        badge: { type: String },
      },
      fr: {
        name: { type: String },
        description: { type: String },
        locationName: { type: String },
        city: { type: String },
        badge: { type: String },
      },
      en: {
        name: { type: String },
        description: { type: String },
        locationName: { type: String },
        city: { type: String },
        badge: { type: String },
      },
    },
    price: {
      type: Number,
      required: true,
      default: 0,
    },
    // Optional, explicit discovery attributes. Missing values stay unknown.
    district: {
      type: String,
      trim: true,
      lowercase: true,
      enum: ["route-aeroport", "route-tunis", "route-gremda", "route-ain", "centre-bab-bhar", "sakiet-ezzit", "sakiet-eddaier", "chott-thyna", "kerkennah"],
    },
    priceMin: { type: Number, min: 0 },
    priceMax: {
      type: Number,
      min: 0,
      validate: { validator(value) { return value == null || this.priceMin == null || value >= this.priceMin; }, message: "Le prix maximum doit être supérieur ou égal au prix minimum." },
    },
    priceUnit: { type: String, enum: ["person", "item", "activity"] },
    parkingAccess: { type: String, enum: ["easy", "limited", "none"] },
    wifiQuality: { type: String, enum: ["poor", "fair", "good", "excellent"] },
    powerOutlets: { type: Boolean },
    noiseLevel: { type: String, enum: ["low", "moderate", "high"] },
    familyFriendly: { type: Boolean },
    kidsArea: { type: Boolean },
    smokeFree: { type: Boolean },
    sportsBroadcast: { type: Boolean },
    liveMusic: { type: Boolean },
    sportTypes: { type: [String] },
    tiktok: { type: String, trim: true },
    geoPoint: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], default: undefined },
    },
    currency: {
      type: String,
      default: "TND",
    },
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    reviewsCount: {
      type: Number,
      default: 0,
    },
    distanceKm: {
      type: Number,
      default: 5.0,
    },
    imageUrl: {
      type: String,
      required: true,
      validate: httpUrlValidator,
    },
    photos: {
      type: [{ type: String, validate: httpUrlValidator }],
      default: [],
    },
    badge: {
      type: String,
      default: "",
    },
    coordinates: {
      latitude: { type: Number, min: -90, max: 90 },
      longitude: { type: Number, min: -180, max: 180 },
    },
    coordinatesVerified: { type: Boolean, default: false },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    isPopular: {
      type: Boolean,
      default: false,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    isApproved: {
      type: Boolean,
      default: true,
    },
    duration: {
      type: String,
      default: "1h 30",
    },
    durationMinutes: {
      type: Number,
      default: 90,
    },
    tags: {
      type: [String],
      default: ["نشاط", "ترفيه"],
    },
    suitableFor: {
      type: [String],
      default: ["صحاب", "عائلة"],
    },
    openingHours: {
      type: String,
      default: "10:00 - 22:00",
    },
    openingTime: {
      type: String,
      default: "09:00",
    },
    closingTime: {
      type: String,
      default: "23:00",
    },
    openDays: {
      type: [String],
      default: ["Tous les jours"],
    },
    hasPowerBackup: {
      type: Boolean,
      default: true,
    },
    powerBackupMode: {
      type: Boolean,
      default: true, // Mode Électricité & Lumière garantie en direct (affiche la lampe allumée 💡)
    },
    powerReports: {
      yesVotes: { type: Number, default: 0 },
      noVotes: { type: Number, default: 0 },
      lastReportAt: { type: Date, default: null },
      lastReportStatus: { type: String, enum: ["light_on", "light_off", null], default: null },
      reports: [
        {
          user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
          hasPower: { type: Boolean, required: true },
          reportedAt: { type: Date, default: Date.now },
        },
      ],
    },
    hasAirConditioning: {
      type: Boolean,
      default: true,
    },
    isOpenNow: {
      type: Boolean,
      default: true,
    },
    events: [
      {
        title: { type: String, required: true },
        image: { type: String, default: "", validate: httpUrlValidator },
        date: { type: String, default: "" },
        time: { type: String, default: "" },
        startDate: { type: Date },
        endDate: { type: Date },
        description: { type: String, default: "" },
        category: { type: String, default: "music" }, // music, food, party, art
        price: { type: Number, default: 0 },
        isArchived: { type: Boolean, default: false },
      },
    ],
    promotion: {
      isPromo: { type: Boolean, default: false },
      offerType: {
        type: String,
        enum: ["percentage", "bogo", "bundle", "gift", "custom"],
        default: "percentage",
      },
      promoType: { type: String, enum: ["all", "item"], default: "all" },
      discountPercent: { type: Number, default: 0 },
      targetItem: { type: String, default: "" },
      originalPrice: { type: Number },
      promoPrice: { type: Number },
      promoLabel: { type: String, default: "" },
      validUntil: { type: String, default: "" },
      validUntilDate: { type: Date },
      isExpired: { type: Boolean, default: false },
    },
    loyaltyProgram: {
      isActive: { type: Boolean, default: false },
      requiredStamps: { type: Number, default: 5, min: 2, max: 20 },
      rewardType: {
        type: String,
        enum: ["free", "discount", "gift"],
        default: "free",
      },
      rewardDiscountPercent: { type: Number, default: 100 },
      rewardLabel: { type: String, default: "6ème passage offert" },
      cashierPin: { type: String, default: "1234", select: false },
    },
    menu: {
      pdfUrl: { type: String, default: "" },
      images: [{ type: String }],
      currency: { type: String, default: "DT" },
      sections: [
        {
          id: { type: String },
          title: { type: String, required: true },
          titleAr: { type: String },
          icon: { type: String, default: "utensils" },
          items: [
            {
              id: { type: String },
              name: { type: String, required: true },
              nameAr: { type: String },
              description: { type: String, default: "" },
              descriptionAr: { type: String, default: "" },
              price: { type: Number, required: true },
              originalPrice: { type: Number },
              isPopular: { type: Boolean, default: false },
              isSpecialty: { type: Boolean, default: false },
              isSignature: { type: Boolean, default: false },
              badge: { type: String, default: "" },
              imageUrl: { type: String, default: "" },
            },
          ],
        },
      ],
    },
    analytics: {
      viewsCount: { type: Number, default: 0 },
      whatsappClicks: { type: Number, default: 0 },
      phoneClicks: { type: Number, default: 0 },
      mapsClicks: { type: Number, default: 0 },
      viewsCount30d: { type: Number, default: 0 },
      whatsappClicks30d: { type: Number, default: 0 },
      phoneClicks30d: { type: Number, default: 0 },
      mapsClicks30d: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

// Indexations pour optimiser les performances des requêtes fréquentes et filtres
activitySchema.index({ city: 1, category: 1, rating: -1 });
activitySchema.index({ price: 1, rating: -1 });
activitySchema.index({ durationMinutes: 1, rating: -1 });
activitySchema.index({ distanceKm: 1, rating: -1 });
activitySchema.index({ suitableFor: 1, rating: -1 });
activitySchema.index({ hasPowerBackup: 1, rating: -1 });
activitySchema.index({ isIndoor: 1, rating: -1 });
activitySchema.index({ hasAirConditioning: 1, rating: -1 });
activitySchema.index({ isOpenNow: 1, rating: -1 });
activitySchema.index({ priceTag: 1, rating: -1 });
activitySchema.index({ badge: 1, rating: -1 });
activitySchema.index({ duration: 1, rating: -1 });
activitySchema.index({ distance: 1, rating: -1 });
activitySchema.index({ type: 1, isPopular: -1, isFeatured: -1 });
activitySchema.index({ createdBy: 1 });
activitySchema.index({
  name: "text",
  description: "text",
  locationName: "text",
  tags: "text",
});

activitySchema.pre("save", function syncGeoPoint(next) {
  const lat = Number(this.coordinates?.latitude);
  const lng = Number(this.coordinates?.longitude);
  if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
    this.geoPoint = { type: "Point", coordinates: [lng, lat] };
  }
  next();
});

activitySchema.index({ geoPoint: "2dsphere" });
activitySchema.index({ isApproved: 1, city: 1, category: 1, rating: -1 });
activitySchema.index({ isApproved: 1, district: 1, rating: -1 });
activitySchema.index({ isApproved: 1, "promotion.isPromo": 1 });
activitySchema.index({ isApproved: 1, wifiQuality: 1, parkingAccess: 1, noiseLevel: 1, liveMusic: 1 });
activitySchema.index({ isApproved: 1, sportsBroadcast: 1, rating: -1 });
activitySchema.index({ isApproved: 1, smokeFree: 1, rating: -1 });
activitySchema.index({ isApproved: 1, kidsArea: 1, familyFriendly: 1, rating: -1 });
activitySchema.index({ isApproved: 1, powerOutlets: 1, wifiQuality: 1, noiseLevel: 1, rating: -1 });
activitySchema.index({ isApproved: 1, sportTypes: 1, rating: -1 });
activitySchema.index({ isApproved: 1, "loyaltyProgram.isActive": 1, rating: -1 });

export const Activity = mongoose.model("Activity", activitySchema);
