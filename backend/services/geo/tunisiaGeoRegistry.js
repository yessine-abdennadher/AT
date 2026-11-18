/**
 * Référentiel Géographique Centralisé et Hiérarchisé de Tunisie
 * Structure : Gouvernorat -> Délégation -> Localité
 * Intègre les alias bilingues (Arabe / Français / Translittéré) et les centroïdes GPS.
 */

export const TUNISIA_GOVERNORATES = {
  "TN-SFAX": {
    id: "TN-SFAX",
    name: "Sfax",
    nameAr: "صفاقس",
    coords: { latitude: 34.7406, longitude: 10.7603 },
    delegations: {
      "TN-SFAX-VILLE": {
        id: "TN-SFAX-VILLE",
        name: "Sfax Ville",
        nameAr: "صفاقس المدينة",
        coords: { latitude: 34.7406, longitude: 10.7603 },
        aliases: ["sfax", "sfax ville", "صفاقس", "صفاقس المدينة", "medina sfax", "bab bhar"],
      },
      "TN-SFAX-SAKIET_EZZIT": {
        id: "TN-SFAX-SAKIET_EZZIT",
        name: "Sakiet Ezzit",
        nameAr: "ساقية الزيت",
        coords: { latitude: 34.7972, longitude: 10.7711 },
        aliases: ["sakiet ezzit", "sakiet ezzite", "ساقية الزيت", "sakiyet ezzit", "ezzit"],
      },
      "TN-SFAX-SAKIET_EDDAIER": {
        id: "TN-SFAX-SAKIET_EDDAIER",
        name: "Sakiet Eddaïer",
        nameAr: "ساقية الدائر",
        coords: { latitude: 34.7833, longitude: 10.7833 },
        aliases: ["sakiet eddaier", "sakiet eddaïer", "sakiet eddayer", "ساقية الدائر", "eddaier"],
      },
      "TN-SFAX-THYNA": {
        id: "TN-SFAX-THYNA",
        name: "Thyna",
        nameAr: "طينة",
        coords: { latitude: 34.6506, longitude: 10.6689 },
        aliases: ["thyna", "tina", "طينة"],
      },
      "TN-SFAX-MAHRES": {
        id: "TN-SFAX-MAHRES",
        name: "Mahrès",
        nameAr: "المحرس",
        coords: { latitude: 34.5358, longitude: 10.5008 },
        aliases: ["mahres", "mahrès", "المحرس"],
      },
    },
  },
  "TN-TUNIS": {
    id: "TN-TUNIS",
    name: "Tunis",
    nameAr: "تونس",
    coords: { latitude: 36.8065, longitude: 10.1815 },
    delegations: {
      "TN-TUNIS-VILLE": {
        id: "TN-TUNIS-VILLE",
        name: "Tunis Centre",
        nameAr: "تونس المدينة",
        coords: { latitude: 36.8065, longitude: 10.1815 },
        aliases: ["tunis", "tunis centre", "تونس", "centre ville tunis", "medina tunis"],
      },
      "TN-TUNIS-MARSA": {
        id: "TN-TUNIS-MARSA",
        name: "La Marsa",
        nameAr: "المرسى",
        coords: { latitude: 36.8782, longitude: 10.3247 },
        aliases: ["la marsa", "marsa", "المرسى", "gammarth", "قمرت"],
      },
      "TN-TUNIS-CARTHAGE": {
        id: "TN-TUNIS-CARTHAGE",
        name: "Carthage",
        nameAr: "قرطاج",
        coords: { latitude: 36.8528, longitude: 10.3233 },
        aliases: ["carthage", "قرطاج", "sidi bou said", "سيدي بوسعيد"],
      },
      "TN-TUNIS-LAC": {
        id: "TN-TUNIS-LAC",
        name: "Les Berges du Lac",
        nameAr: "ضفاف البحيرة",
        coords: { latitude: 36.8333, longitude: 10.2333 },
        aliases: ["lac", "lac 1", "lac 2", "les berges du lac", "البحيرة"],
      },
    },
  },
  "TN-SOUSSE": {
    id: "TN-SOUSSE",
    name: "Sousse",
    nameAr: "سوسة",
    coords: { latitude: 35.8256, longitude: 10.6369 },
    delegations: {
      "TN-SOUSSE-VILLE": {
        id: "TN-SOUSSE-VILLE",
        name: "Sousse Ville",
        nameAr: "سوسة المدينة",
        coords: { latitude: 35.8256, longitude: 10.6369 },
        aliases: ["sousse", "سوسة", "sousse ville", "sousse centre"],
      },
      "TN-SOUSSE-KANTAOUI": {
        id: "TN-SOUSSE-KANTAOUI",
        name: "Port El Kantaoui",
        nameAr: "القنطاوي",
        coords: { latitude: 35.8936, longitude: 10.5978 },
        aliases: ["kantaoui", "port el kantaoui", "el kantaoui", "القنطاوي", "حمام سوسة"],
      },
    },
  },
  "TN-NABEUL": {
    id: "TN-NABEUL",
    name: "Nabeul",
    nameAr: "نابل",
    coords: { latitude: 36.4561, longitude: 10.7376 },
    delegations: {
      "TN-NABEUL-VILLE": {
        id: "TN-NABEUL-VILLE",
        name: "Nabeul Ville",
        nameAr: "نابل المدينة",
        coords: { latitude: 36.4561, longitude: 10.7376 },
        aliases: ["nabeul", "نابل"],
      },
      "TN-NABEUL-HAMMAMET": {
        id: "TN-NABEUL-HAMMAMET",
        name: "Hammamet",
        nameAr: "الحمامات",
        coords: { latitude: 36.4000, longitude: 10.6167 },
        aliases: ["hammamet", "الحمامات", "yasmine hammamet", "ياسمين الحمامات"],
      },
    },
  },
  "TN-BIZERTE": {
    id: "TN-BIZERTE",
    name: "Bizerte",
    nameAr: "بنزرت",
    coords: { latitude: 37.2744, longitude: 9.8739 },
    delegations: {
      "TN-BIZERTE-VILLE": {
        id: "TN-BIZERTE-VILLE",
        name: "Bizerte Ville",
        nameAr: "بنزرت المدينة",
        coords: { latitude: 37.2744, longitude: 9.8739 },
        aliases: ["bizerte", "بنزرت", "bizerte ville"],
      },
    },
  },
  "TN-MONASTIR": {
    id: "TN-MONASTIR",
    name: "Monastir",
    nameAr: "المنستير",
    coords: { latitude: 35.7780, longitude: 10.8262 },
    delegations: {
      "TN-MONASTIR-VILLE": {
        id: "TN-MONASTIR-VILLE",
        name: "Monastir Ville",
        nameAr: "المنستير المدينة",
        coords: { latitude: 35.7780, longitude: 10.8262 },
        aliases: ["monastir", "المنستير", "skanes", "صقانس"],
      },
    },
  },
  "TN-MAHDIA": {
    id: "TN-MAHDIA",
    name: "Mahdia",
    nameAr: "المهدية",
    coords: { latitude: 35.5047, longitude: 11.0622 },
    delegations: {
      "TN-MAHDIA-VILLE": {
        id: "TN-MAHDIA-VILLE",
        name: "Mahdia Ville",
        nameAr: "المهدية المدينة",
        coords: { latitude: 35.5047, longitude: 11.0622 },
        aliases: ["mahdia", "المهدية"],
      },
    },
  },
  "TN-GAFSA": {
    id: "TN-GAFSA",
    name: "Gafsa",
    nameAr: "قفصة",
    coords: { latitude: 34.4250, longitude: 8.7842 },
    delegations: {
      "TN-GAFSA-VILLE": {
        id: "TN-GAFSA-VILLE",
        name: "Gafsa Ville",
        nameAr: "قفصة المدينة",
        coords: { latitude: 34.4250, longitude: 8.7842 },
        aliases: ["gafsa", "قفصة", "gafsa ville", "el ksar", "القصر"],
      },
    },
  },
  "TN-GABES": {
    id: "TN-GABES",
    name: "Gabès",
    nameAr: "قابس",
    coords: { latitude: 33.8815, longitude: 10.0982 },
    delegations: {
      "TN-GABES-VILLE": {
        id: "TN-GABES-VILLE",
        name: "Gabès Ville",
        nameAr: "قابس المدينة",
        coords: { latitude: 33.8815, longitude: 10.0982 },
        aliases: ["gabes", "gabès", "قابس", "matmata", "مطماطة"],
      },
    },
  },
  "TN-SIDI_BOUZID": {
    id: "TN-SIDI_BOUZID",
    name: "Sidi Bouzid",
    nameAr: "سيدي بوزيد",
    coords: { latitude: 35.0382, longitude: 9.4849 },
    delegations: {
      "TN-SIDI_BOUZID-VILLE": {
        id: "TN-SIDI_BOUZID-VILLE",
        name: "Sidi Bouzid Ville",
        nameAr: "سيدي بوزيد المدينة",
        coords: { latitude: 35.0382, longitude: 9.4849 },
        aliases: ["sidi bouzid", "سيدي بوزيد"],
      },
    },
  },
  "TN-MEDENINE": {
    id: "TN-MEDENINE",
    name: "Médenine / Djerba",
    nameAr: "مدنين / جربة",
    coords: { latitude: 33.3549, longitude: 10.5055 },
    delegations: {
      "TN-MEDENINE-DJERBA": {
        id: "TN-MEDENINE-DJERBA",
        name: "Djerba",
        nameAr: "جربة",
        coords: { latitude: 33.8075, longitude: 10.8451 },
        aliases: ["djerba", "جربة", "houmt souk", "حومة السوق", "midoun", "ميدون"],
      },
      "TN-MEDENINE-ZARZIS": {
        id: "TN-MEDENINE-ZARZIS",
        name: "Zarzis",
        nameAr: "جرجيس",
        coords: { latitude: 33.5040, longitude: 11.1122 },
        aliases: ["zarzis", "جرجيس"],
      },
    },
  },
  "TN-TOZEUR": {
    id: "TN-TOZEUR",
    name: "Tozeur",
    nameAr: "توزر",
    coords: { latitude: 33.9197, longitude: 8.1335 },
    delegations: {
      "TN-TOZEUR-VILLE": {
        id: "TN-TOZEUR-VILLE",
        name: "Tozeur Ville",
        nameAr: "توزر المدينة",
        coords: { latitude: 33.9197, longitude: 8.1335 },
        aliases: ["tozeur", "توزر", "nefta", "نفطة"],
      },
    },
  },
};

export const SFAX_DISCOVERY_DISTRICTS = [
  { slug: "route-aeroport", name: "Route de l’Aéroport", nameAr: "طريق المطار", aliases: ["route aeroport", "طريق المطار"] },
  { slug: "route-tunis", name: "Route de Tunis", nameAr: "طريق تونس", aliases: ["route tunis", "طريق تونس"] },
  { slug: "route-gremda", name: "Route de Gremda", nameAr: "طريق قرمدة", aliases: ["route gremda", "طريق قرمدة"] },
  { slug: "route-ain", name: "Route de l’Aïn", nameAr: "طريق العين", aliases: ["route ain", "طريق العين"] },
  { slug: "centre-bab-bhar", name: "Centre / Bab Bhar", nameAr: "وسط البلاد / باب بحر", aliases: ["centre", "bab bhar", "باب بحر"] },
  { slug: "sakiet-ezzit", name: "Sakiet Ezzit", nameAr: "ساقية الزيت", aliases: ["sakiet ezzit", "ساقية الزيت"] },
  { slug: "sakiet-eddaier", name: "Sakiet Eddaïer", nameAr: "ساقية الدائر", aliases: ["sakiet eddaier", "ساقية الدائر"] },
  { slug: "chott-thyna", name: "Chott / Thyna", nameAr: "الشط / طينة", aliases: ["chott", "thyna", "الشط", "طينة"] },
  { slug: "kerkennah", name: "Kerkennah", nameAr: "قرقنة", aliases: ["kerkennah", "قرقنة"] },
];

/**
 * Normalise une chaîne de recherche pour comparaison textuelle
 */
export const cleanGeoString = (str = "") =>
  String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

export const resolveSfaxDiscoveryDistrict = (value = "") => {
  const normalized = cleanGeoString(value);
  return SFAX_DISCOVERY_DISTRICTS.find((district) =>
    cleanGeoString(district.slug) === normalized || district.aliases.some((alias) => cleanGeoString(alias) === normalized)
  ) || null;
};

/**
 * Résout une chaîne géographique (nom de ville, délégation, alias, arabe/français)
 * vers son entité canonique structurée.
 */
export const resolveGeoLocation = (input = "") => {
  if (!input) return null;
  const cleanInput = cleanGeoString(input);

  // 1. Recherche par délégation spécifique
  for (const gov of Object.values(TUNISIA_GOVERNORATES)) {
    for (const del of Object.values(gov.delegations)) {
      if (cleanGeoString(del.name) === cleanInput || cleanGeoString(del.nameAr) === cleanInput) {
        return {
          governorateId: gov.id,
          governorateName: gov.name,
          delegationId: del.id,
          delegationName: del.name,
          coords: del.coords,
          isExactDelegation: true,
        };
      }
      for (const alias of del.aliases) {
        if (cleanInput === cleanGeoString(alias) || cleanInput.includes(cleanGeoString(alias))) {
          return {
            governorateId: gov.id,
            governorateName: gov.name,
            delegationId: del.id,
            delegationName: del.name,
            coords: del.coords,
            isExactDelegation: true,
          };
        }
      }
    }
  }

  // 2. Recherche par gouvernorat
  for (const gov of Object.values(TUNISIA_GOVERNORATES)) {
    if (
      cleanGeoString(gov.name) === cleanInput ||
      cleanGeoString(gov.nameAr) === cleanInput ||
      cleanInput.includes(cleanGeoString(gov.name))
    ) {
      // Retourne le gouvernorat avec son centroïde
      return {
        governorateId: gov.id,
        governorateName: gov.name,
        delegationId: null,
        delegationName: gov.name,
        coords: gov.coords,
        isExactDelegation: false,
      };
    }
  }

  return null;
};
